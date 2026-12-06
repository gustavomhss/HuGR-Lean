import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { prototypeKubectlPods } from "../src/profiles/kubectl-pods.js";
import { verifyK3Input } from "../scripts/kubectl-pods-k3-input.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const candidateSha = execFileSync("git", ["-C", root, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const hash = (bytes: string | Buffer): string => createHash("sha256").update(bytes).digest("hex");
const prototypeSourceHashes = Object.fromEntries(["kubectl-pods-model.ts", "kubectl-pods-parser.ts", "kubectl-pods.ts"]
  .map(name => {
    const path = "src/profiles/" + name;
    return [path, hash(execFileSync("git", ["-C", root, "show", `${candidateSha}:${path}`]))];
  }));

// Small ordinary layout fixtures, authored here; not native boundary controls.
const pod = (index: number, namespace: string): string => `Name:             worker-${index}
Namespace:        ${namespace}
Labels:           app=worker
Status:           Running
Controlled By:    ReplicaSet/worker-old
Containers:
  app:
    Image:         image:stable
    State:          Running
    Ready:          ${index === 1 ? "False" : "True"}
    Restart Count:  0
Conditions:
  Type               Status
  Ready              ${index === 1 ? "False" : "True"}
QoS Class:       BestEffort
Tolerations:     <none>
Events:             <none>
`;

function fixture(t: TestContext, namespace = "checkout") {
  const directory = mkdtempSync(join(tmpdir(), "lean-k3-input-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const captures = join(directory, "captures"), views = join(directory, "views"), id = "checkout/pods-default.txt";
  const raw = pod(1, namespace) + "\n\n" + pod(2, namespace), prototype = prototypeKubectlPods(raw);
  assert.ok(prototype, "The ordinary layout fixture must render");
  const recallId = id.replace(/\.txt$/u, ".original.bin");
  const hint = `\nOriginal: ${recallId} (SHA-256 ${hash(raw)}). Read this local file for complete evidence.\n`;
  const rendered = prototype.text + hint;
  const truth = JSON.stringify({ items: [1, 2].map(index => ({ metadata: { name: `worker-${index}`, namespace,
    ownerReferences: [{ kind: "ReplicaSet", name: "worker-old", controller: true }] },
    status: { conditions: [{ type: "Ready", status: index === 1 ? "False" : "True" }],
      containerStatuses: [{ name: "app", ready: index !== 1 }] } })) });
  const warnings = "LAST SEEN   TYPE      REASON      OBJECT         MESSAGE\n" +
    "4s          Warning   Unhealthy   pod/worker-1   Readiness probe failed\n";
  const warningReceipt = { argv: ["/offline/bin/kubectl", "events", "-n", "checkout", "--types=Warning"], exitCode: 0,
    stdoutBytes: Buffer.byteLength(warnings), stdoutSha256: hash(warnings), stderrBytes: 0, stderrSha256: hash("") };
  const paths = { raw: join(captures, id), view: join(views, id.replace(/\.txt$/u, ".lean.txt")),
    truth: join(captures, "checkout/truth.json"), recall: join(views, recallId), metrics: join(views, "metrics.json"),
    warnings: join(captures, "checkout/warnings.txt"), warningsReceipt: join(captures, "checkout/warnings.txt.receipt.json"),
    warningsStderr: join(captures, "checkout/warnings.txt.stderr") };
  for (const [path, content] of [[paths.raw, raw], [paths.view, rendered], [paths.truth, truth], [paths.recall, raw],
    [paths.warnings, warnings], [paths.warningsStderr, ""]]) {
    mkdirSync(dirname(path!), { recursive: true }); writeFileSync(path!, content!);
  }
  const item = { id, admitted: true,
    original: { path: "/old-host/input.txt", bytes: Buffer.byteLength(raw), sha256: hash(raw) },
    view: { path: "/old-host/view.txt", bytes: Buffer.byteLength(rendered), sha256: hash(rendered) },
    truth: { status: "verified", path: "/old-host/truth.json", sha256: hash(truth), mismatches: [] },
    recovery: { path: "/old-host/original.bin", sha256: hash(raw), verified: true } };
  const metrics = { schema: "hugr-lean/kubectl-prototype-metrics/1", candidateSha, workingTreeDirty: false,
    prototypeSourceHashes: { ...prototypeSourceHashes }, tokenizer: { package: "@dqbd/tiktoken", version: "1.0.22", encoding: "o200k_base" },
    activation: false, prototypeOnly: true, inputs: [item] };
  const save = () => writeFileSync(paths.metrics, JSON.stringify(metrics));
  const saveWarnings = () => writeFileSync(paths.warningsReceipt, JSON.stringify(warningReceipt));
  save(); saveWarnings();
  return { captures, views, id, raw, rendered, hint, paths, item, metrics, save, warningReceipt, saveWarnings,
    run: (sha = candidateSha) => verifyK3Input(captures, views, id, sha) };
}

test("preflight verifies relocated input, exact hint and every visible observation without writes", t => {
  const f = fixture(t), before = Object.values(f.paths).map(path => readFileSync(path));
  const result = f.run();
  assert.equal(result.status, "verified");
  assert.equal(result.candidateSha, candidateSha);
  assert.equal(result.runtimeCommit, candidateSha);
  assert.equal(typeof result.runtimeWorkingTreeDirty, "boolean");
  assert.equal(result.input.sha256, hash(f.raw));
  assert.equal(result.view.sha256, hash(f.rendered));
  assert.equal(result.truth.sha256, hash(readFileSync(f.paths.truth)));
  assert.equal(result.metrics.sha256, hash(readFileSync(f.paths.metrics)));
  assert.equal(result.hint.sha256, hash(f.hint));
  assert.equal(result.hint.relativePath, "checkout/pods-default.original.bin");
  assert.equal(result.recall.bytes, result.input.bytes);
  assert.equal(result.warnings.sha256, hash(readFileSync(f.paths.warnings)));
  assert.equal(result.warningsReceipt.sha256, hash(readFileSync(f.paths.warningsReceipt)));
  assert.deepEqual(result.warningsStderr, { path: f.paths.warningsStderr, sha256: hash(""), bytes: 0 });
  assert.equal(result.sourceMatching.status, "verified");
  assert.equal(result.visibleVerification.status, "verified");
  assert.equal(result.visibleVerification.identityEntries, 2);
  assert.ok(result.visibleVerification.observationLines > 0);
  assert.equal(result.visibleVerification.arbitraryNativeOwnershipVerified, false);
  assert.deepEqual(Object.values(f.paths).map(path => readFileSync(path)), before);
});

test("preflight requires the exact full candidate and exactly one case", t => {
  const f = fixture(t);
  assert.throws(() => f.run("1234567"), /full lowercase Git SHA/u);
  assert.throws(() => f.run("0".repeat(40)), /candidate differs/u);
  f.metrics.inputs.push(f.item); f.save();
  assert.throws(() => f.run(), /exactly one/u);
  f.metrics.inputs = []; f.save();
  assert.throws(() => f.run(), /exactly one/u);
});

test("preflight rejects dirty, activated and unpinned measurement metadata", t => {
  const f = fixture(t);
  f.metrics.workingTreeDirty = true; f.save();
  assert.throws(() => f.run(), /dirty working tree/u);
  f.metrics.workingTreeDirty = false; f.metrics.activation = true; f.save();
  assert.throws(() => f.run(), /Activation/u);
  f.metrics.activation = false; f.metrics.prototypeOnly = false; f.save();
  assert.throws(() => f.run(), /prototype-only/u);
  f.metrics.prototypeOnly = true; f.metrics.tokenizer.version = "1.0.21"; f.save();
  assert.throws(() => f.run(), /pinned tokenizer/u);
});

test("preflight rejects a source hash not belonging to the candidate Git blob", t => {
  const f = fixture(t);
  f.metrics.prototypeSourceHashes["src/profiles/kubectl-pods.ts"] = "0".repeat(64); f.save();
  assert.throws(() => f.run(), /source pin differs from candidate Git blob/u);
  delete f.metrics.prototypeSourceHashes["src/profiles/kubectl-pods.ts"]; f.save();
  assert.throws(() => f.run(), /all three prototype/u);
});

for (const [name, label] of [["raw", "Input"], ["view", "View"], ["truth", "Truth"], ["recall", "Recall"]] as const) {
  test(`preflight rejects altered ${name} bytes before inference`, t => {
    const f = fixture(t);
    writeFileSync(f.paths[name], readFileSync(f.paths[name], "utf8") + "\n");
    assert.throws(() => f.run(), new RegExp(`${label}: SHA-256 mismatch`, "u"));
  });
}

test("preflight checks byte counts independently of hashes", t => {
  const f = fixture(t);
  f.item.original.bytes++; f.save();
  assert.throws(() => f.run(), /Input: byte count mismatch/u);
  f.item.original.bytes--; f.item.view.bytes++; f.save();
  assert.throws(() => f.run(), /View: byte count mismatch/u);
});

test("updating a forged view's metrics cannot bypass regeneration or change the recall hint", t => {
  const f = fixture(t);
  for (const text of [f.rendered.replace("image:stable", "image:changed"),
    f.rendered.replace("Original: checkout/pods-default.original.bin", "Original: checkout/pods-events.original.bin")]) {
    writeFileSync(f.paths.view, text);
    f.item.view.sha256 = hash(text); f.item.view.bytes = Buffer.byteLength(text); f.save();
    assert.throws(() => f.run(), /Regenerated prototype plus exact recall hint differs/u);
  }
});

test("a rehashed recall file must still match the original bytes", t => {
  const f = fixture(t), changed = f.raw + "\n";
  writeFileSync(f.paths.recall, changed); f.item.recovery.sha256 = hash(changed); f.save();
  assert.throws(() => f.run(), /Recall copy differs byte for byte/u);
});

test("warnings stdout and its native receipt must exist and retain captured bytes", t => {
  const f = fixture(t), original = readFileSync(f.paths.warnings);
  writeFileSync(f.paths.warnings, original.toString() + "altered\n");
  assert.throws(() => f.run(), /Warnings: SHA-256 mismatch/u);
  writeFileSync(f.paths.warnings, original);
  f.warningReceipt.stdoutBytes++; f.saveWarnings();
  assert.throws(() => f.run(), /Warnings: byte count mismatch/u);
  f.warningReceipt.stdoutBytes--; f.saveWarnings();
  rmSync(f.paths.warnings);
  assert.throws(() => f.run(), /ENOENT/u);
  writeFileSync(f.paths.warnings, original); rmSync(f.paths.warningsReceipt);
  assert.throws(() => f.run(), /ENOENT/u);
});

test("warnings receipt must identify the literal command and this namespace with exit zero", t => {
  const f = fixture(t), argv = [...f.warningReceipt.argv];
  for (const invalid of [[...argv, "--all-namespaces"], [argv[0]!, "get", "events", "-n", "checkout"],
    [argv[0]!, "events", "-n", "billing", "--types=Warning"], ["", ...argv.slice(1)]]) {
    f.warningReceipt.argv = invalid; f.saveWarnings();
    assert.throws(() => f.run(), /Warnings receipt: (argv or namespace differs|missing kubectl executable path)/u);
  }
  f.warningReceipt.argv = argv; f.warningReceipt.exitCode = 1; f.saveWarnings();
  assert.throws(() => f.run(), /native command did not exit zero/u);
});

test("warnings case namespace must also match the described pods", t => {
  const f = fixture(t, "billing");
  assert.throws(() => f.run(), /case namespace differs from the described pods/u);
});

test("warnings stderr is hash-bound when present and cannot disappear if nonempty", t => {
  const f = fixture(t), stderr = "Warning: retained native diagnostic\n";
  writeFileSync(f.paths.warningsStderr, stderr);
  assert.throws(() => f.run(), /Warnings stderr: SHA-256 mismatch/u);
  f.warningReceipt.stderrBytes = Buffer.byteLength(stderr); f.warningReceipt.stderrSha256 = hash(stderr); f.saveWarnings();
  assert.equal(f.run().warningsStderr?.sha256, hash(stderr));
  f.warningReceipt.stderrBytes++; f.saveWarnings();
  assert.throws(() => f.run(), /Warnings stderr: byte count mismatch/u);
  rmSync(f.paths.warningsStderr);
  assert.throws(() => f.run(), /nonempty stderr file is missing/u);
  f.warningReceipt.stderrBytes = 0; f.saveWarnings();
  assert.throws(() => f.run(), /absent stderr must have the empty hash/u);
  f.warningReceipt.stderrSha256 = hash(""); f.saveWarnings();
  assert.equal(f.run().warningsStderr, null);
});

test("CLI emits a machine-readable receipt and fails closed on invalid input", t => {
  const f = fixture(t), script = join(root, "scripts/kubectl-pods-k3-input.mjs");
  const invoke = (...args: string[]) => spawnSync(process.execPath, ["--import", "tsx", script, ...args],
    { cwd: root, encoding: "utf8", timeout: 30_000 });
  const passed = invoke(f.captures, f.views, f.id, candidateSha);
  assert.equal(passed.status, 0, passed.stderr); assert.equal(passed.stderr, "");
  assert.equal(JSON.parse(passed.stdout).status, "verified");
  const rejected = invoke(f.captures, f.views, f.id, "0".repeat(40));
  assert.equal(rejected.status, 1); assert.equal(rejected.stdout, "");
  assert.match(rejected.stderr, /Metrics candidate differs/u);
  assert.equal(invoke(f.captures, f.views).status, 1);
});
