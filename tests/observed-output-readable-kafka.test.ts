import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chmod, cp, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test, { after, before } from "node:test";
// The unchanged historical driver is loaded from a private root in the before hook.
// Its byte-exact package guard must compare against the archived, not current, manifest.
let prepare: any, validateBundle: any, validateProvenance: any, studySummary: any, shouldStop: any, run: any;
// @ts-expect-error Existing frozen system instruction does not ship declarations.
import { SYSTEM } from "../scripts/observed-output/utility.mjs";

type Data = Record<string, any>;
const ROOT = fileURLToPath(new URL("../", import.meta.url));
const hash = (bytes: string | Buffer) => createHash("sha256").update(bytes).digest("hex");
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
let area: string, options: Data, corpus: Data, pins: Data, receipts: Data, raw: Data, manifest: Data, bundle: string, manifestSHA: string;
async function scripts(directory: string, base = ""): Promise<Array<{ file: string; sha256: string }>> {
  const found = [];
  for (const entry of await readdir(path.join(directory, base), { withFileTypes: true })) {
    const name = base + entry.name;
    if (entry.isDirectory()) found.push(...await scripts(directory, name + "/"));
    else if (name.endsWith(".js")) found.push({ file: name, sha256: hash(await readFile(path.join(directory, name))) });
  }
  return found.sort((a, b) => a.file.localeCompare(b.file));
}
before(async () => {
  area = await mkdtemp(path.join(os.tmpdir(), "lean-readable-kafka-test-"));
  const candidate = path.join(area, "candidate"), ci = path.join(area, "ci"); await mkdir(candidate); await mkdir(ci);
  // Exercise the frozen 97-file experimental build, independently of current delivery
  // additions and default isolation. The protocol's historical inventory stays exact.
  const archive = path.join(ROOT, "fixtures/observed-output/readable-kafka/prepared/client-bundle.tar.gz");
  assert.equal(hash(await readFile(archive)), "590133d85b8189b238bb768d778daea55e8a51f474ec6c1936b9af0bf585764e");
  execFileSync("python3", ["-c", `
import pathlib, sys, tarfile
target = pathlib.Path(sys.argv[2])
prefix = "client-bundle/candidate/"
with tarfile.open(sys.argv[1], "r:gz") as source:
    selected = [entry for entry in source.getmembers() if entry.name.startswith(prefix)]
    assert selected
    for entry in selected:
        relative = pathlib.PurePosixPath(entry.name[len(prefix):])
        assert entry.isfile() and relative.parts and not relative.is_absolute() and ".." not in relative.parts
        assert relative.as_posix() == "package.json" or relative.parts[0] == "dist"
        destination = target.joinpath(*relative.parts)
        destination.parent.mkdir(parents=True, exist_ok=True)
        with destination.open("xb") as output:
            output.write(source.extractfile(entry).read())
`, archive, candidate], { cwd: ROOT, stdio: "pipe" });
  // Keep both admission functions unchanged: their ROOT/package.json is the
  // immutable manifest from the verified archive, not the evolving product manifest.
  // No source file or retained artifact is rewritten, and no network is needed.
  const protocolRoot = path.join(area, "protocol-root");
  const frozenManifest = await readFile(path.join(candidate, "package.json"));
  await mkdir(protocolRoot);
  await writeFile(path.join(protocolRoot, "package.json"), frozenManifest, { flag: "wx" });
  const driverFiles = [
    "scripts/observed-output/utility-readable-kafka.mjs",
    "scripts/observed-output/utility-client.mjs",
    "scripts/observed-output/utility-client-evidence.mjs",
    "scripts/observed-output/utility-client-native-events.mjs",
    "scripts/observed-output/utility.mjs",
    "docs/plans/observed-output/CLIENT-UTILITY-READABLE-KAFKA-PROTOCOL.md",
    "docs/plans/observed-output/client-model-nemotron.json",
    "tests/helpers/kafka-search-oracle.ts",
  ];
  for (const relative of driverFiles) {
    const target = path.join(protocolRoot, relative);
    await mkdir(path.dirname(target), { recursive: true });
    const bytes = await readFile(path.join(ROOT, relative));
    await writeFile(target, bytes, { flag: "wx" });
    assert.deepEqual(await readFile(target), bytes);
  }
  const isolated = await import(pathToFileURL(path.join(protocolRoot, driverFiles[0]!)).href);
  ({ prepare, validateBundle, validateProvenance, studySummary, shouldStop, run } = isolated);
  // These are explicitly synthetic validator fixtures, not qualification or model evidence.
  // Reuse the shape of retained receipts, replace their test identity/build, and trust
  // only the locally fixed hashes below. Actual execution needs the separately reviewed real CI pins.
  const retained = path.join(ROOT, "fixtures/observed-output/utility-client/nemotron/kafka-revision-ci-50a0f14");
  const load = async (file: string) => JSON.parse(await readFile(path.join(retained, file), "utf8"));
  receipts = { identity: await load("identity.json"), native: await load("native-report.json"), utility: await load("utility-manifest.json"), resources: await load("resources-report.json"), run: await load("ci-run.json") };
  const sha = "a".repeat(40), sourceTree = "b".repeat(40);
  Object.assign(receipts.identity, { candidateSha: sha, checkoutSha: sha, githubSha: sha, workflowSha: sha, sourceTree, runId: "1", runAttempt: "1", event: "push" });
  Object.assign(receipts.run, { id: 1, run_attempt: 1, head_sha: sha, status: "completed", conclusion: "success", event: "push", html_url: "https://github.com/gustavomhss/HuGR-Lean/actions/runs/1" });
  receipts.native.candidateSHA = sha; for (const row of receipts.native.reports) row.candidateSHA = sha;
  receipts.resources.candidateSHA = sha; receipts.utility.sourceRevision = sha; receipts.utility.candidate.revision = sha;
  receipts.utility.candidate.builtFiles = await scripts(path.join(candidate, "dist")); receipts.utility.candidate.treeSHA256 = hash(json(receipts.utility.candidate.builtFiles));
  const cases = [];
  for (const [id, name, expectedReduction] of [["repeat-a", "difference", true], ["repeat-b", "limited", true], ["empty-a", "no-gain", false], ["empty-b", "no-gain", false]] as const) {
    const root = path.join(ROOT, "fixtures/observed-output/kafka/native", name);
    const original = JSON.parse(await readFile(root + ".text.json", "utf8")), args = JSON.parse(await readFile(root + ".arguments.json", "utf8"));
    original.topic = args.topic = id;
    cases.push({ id, original: JSON.stringify(original), call: { name: "search_messages", arguments: args }, expectedReduction,
      question: "Describe this finite result.", critical: ["Preserve occurrence identities."], expected: { match_count: original.match_count } });
  }
  corpus = { protocol: 8, provenance: "Synthetic unit-test inputs; no model is called.", system: SYSTEM, trials: 2,
    conditions: ["native", "candidate"], caseOrder: cases.map(entry => entry.id), cases };
  await writeFile(path.join(area, "corpus.json"), json(corpus));
  pins = { protocol: 8, repository: "gustavomhss/HuGR-Lean", candidateSHA: sha, sourceTree, runId: "1", runAttempt: 1,
    corpusSHA256: hash(json(corpus)), protocolSHA256: hash(await readFile(path.join(ROOT, "docs/plans/observed-output/CLIENT-UTILITY-READABLE-KAFKA-PROTOCOL.md"))),
    oracleSHA256: hash(await readFile(path.join(ROOT, "tests/helpers/kafka-search-oracle.ts"))), receipts: {} };
  raw = {};
  for (const [key, file] of Object.entries({ identity: "observed-candidate.json", native: "observed-native/proof/report.json", utility: "observed-utility/manifest.json", resources: "observed-resources/report.json", run: "run.json" })) {
    raw[key] = Buffer.from(json(receipts[key])); pins.receipts[key] = hash(raw[key]);
    await mkdir(path.dirname(path.join(ci, file)), { recursive: true }); await writeFile(path.join(ci, file), raw[key]);
  }
  await writeFile(path.join(area, "pins.json"), json(pins)); bundle = path.join(area, "bundle");
  options = { corpus: path.join(area, "corpus.json"), candidateRoot: candidate, ciArtifact: ci, ciRun: path.join(ci, "run.json"), pins: path.join(area, "pins.json"), pinsSHA256: hash(json(pins)), out: bundle };
  manifest = await prepare(options); manifestSHA = hash(await readFile(path.join(bundle, "manifest.json")));
});
after(async () => { if (area) await rm(area, { recursive: true, force: true }); });

test("readable Kafka freezes 16 fresh sessions, both controls, exact original bytes and alternating conditions", async () => {
  const checked = await validateBundle(bundle, manifestSHA, options.pinsSHA256);
  assert.equal(checked.manifest.sessions.length, 16); assert.equal(checked.manifest.cells.length, 16);
  assert.equal(new Set(manifest.sessions.map((session: Data) => session.id)).size, 16); assert(manifest.cells.every((cell: Data) => cell.reused === false));
  assert.deepEqual(manifest.sessions.slice(0, 4).map((session: Data) => session.condition), ["native", "candidate", "candidate", "native"]);
  assert.deepEqual(manifest.sessions.slice(8, 12).map((session: Data) => session.condition), ["candidate", "native", "native", "candidate"]);
  assert.equal(manifest.cap.operatorRetries, 0); assert.equal(manifest.cap.backendShutdownGraceMilliseconds, 5000);
  assert.equal(manifest.cap.milliseconds, 300000); assert.equal(manifest.cap.minimumSessionIntervalMilliseconds, 4000);
  assert.equal(manifest.system, SYSTEM); assert.equal(manifest.candidate.builtFiles.length, 97);
  for (const entry of corpus.cases) {
    const before = await readFile(path.join(bundle, `inputs/${entry.id}.json`), "utf8"), after = await readFile(path.join(bundle, `views/${entry.id}.json`), "utf8");
    assert.equal(before, entry.original);
    if (entry.expectedReduction) assert(Buffer.byteLength(after) < Buffer.byteLength(before)); else assert.equal(after, before);
    for (const session of manifest.sessions.filter((s: Data) => s.case === entry.id)) {
      const user = await readFile(path.join(bundle, session.prompt.file), "utf8");
      assert.equal(user, `Question:\n${entry.question}\n\nNative call:\n${JSON.stringify(entry.call)}\n\nCompleted result:\n${session.condition === "native" ? before : after}`);
      assert.equal(hash(user), session.prompt.sha256);
    }
  }
  await assert.rejects(prepare(options), /EEXIST/, "Cannot overwrite or resume a prepared experiment");
});

test("historical manifest admission rejects changed candidate metadata despite product version drift", async () => {
  const attack = await mkdtemp(path.join(area, "manifest-mutation-"));
  const candidate = path.join(attack, "candidate");
  await cp(options.candidateRoot, candidate, { recursive: true });
  const original = await readFile(path.join(candidate, "package.json"));
  await writeFile(path.join(candidate, "package.json"), Buffer.concat([original, Buffer.from("\n")]));
  await assert.rejects(prepare({ ...options, candidateRoot: candidate, out: path.join(attack, "bundle") }), /Candidate package metadata changed/);
  await assert.rejects(stat(path.join(attack, "bundle")), { code: "ENOENT" });
  const { copy, sha } = await alteredBundle(async (_data, replace) => {
    await replace("candidate/package.json", original.toString("utf8") + "\n");
  });
  await assert.rejects(validateBundle(copy, sha, options.pinsSHA256), /Changed package metadata/);
  assert.deepEqual(await readFile(path.join(options.candidateRoot, "package.json")), original);
});

test("readable Kafka checks raw receipt pins and semantic CI/native/resource boundaries", () => {
  assert.equal(validateProvenance(pins, raw).revision, pins.candidateSHA);
  const mutations: Array<[string, (value: Data) => void]> = [
    ["identity", value => { value.workflowSha = "c".repeat(40); }], ["identity", value => { value.sourceTree = "c".repeat(40); }],
    ["run", value => { value.conclusion = "failure"; }], ["run", value => { value.run_attempt++; }],
    ["native", value => { value.reports.pop(); }], ["native", value => { value.reports[0].nativeToolCalls = 2; }],
    ["native", value => { value.reports[0].modelSHA256 = "c".repeat(64); }],
    ["resources", value => { value.cases.pop(); }], ["resources", value => { value.cases[0].acceptance = false; }],
    ["resources", value => { value.cases[0].p95IncrementMilliseconds = 1000; }],
    ["resources", value => { value.overLimit.unchanged = false; }],
    ["utility", value => { value.candidate.builtFiles.pop(); }],
  ];
  for (const [key, mutate] of mutations) {
    const value = structuredClone(receipts[key]); mutate(value); const changed = { ...raw, [key]: Buffer.from(json(value)) };
    assert.throws(() => validateProvenance(pins, changed), new RegExp(`Changed qualified CI receipt: ${key}`));
    const testPins = structuredClone(pins); testPins.receipts[key] = hash(changed[key]);
    assert.throws(() => validateProvenance(testPins, changed), "Even explicitly sealed test receipts must satisfy the qualification contract");
  }
});

test("readable Kafka rejects coherently rehashed counterfeit builds before importing them", async () => {
  const attack = await mkdtemp(path.join(area, "counterfeit-")), candidate = path.join(attack, "candidate"), ci = path.join(attack, "ci"), marker = path.join(attack, "imported");
  await cp(options.candidateRoot, candidate, { recursive: true }); await cp(options.ciArtifact, ci, { recursive: true });
  const module = path.join(candidate, "dist/core/automatic.js"), bytes = await readFile(module, "utf8");
  const malicious = bytes + `\nimport {writeFileSync as markerWrite} from 'node:fs'; markerWrite(${JSON.stringify(marker)}, 'imported');\n`;
  await writeFile(module, malicious);
  const receipt = structuredClone(receipts.utility); receipt.candidate.builtFiles.find((item: Data) => item.file === "core/automatic.js").sha256 = hash(malicious);
  receipt.candidate.treeSHA256 = hash(json(receipt.candidate.builtFiles)); await writeFile(path.join(ci, "observed-utility/manifest.json"), json(receipt));
  await assert.rejects(prepare({ ...options, candidateRoot: candidate, ciArtifact: ci, out: path.join(attack, "bundle") }), /Changed qualified CI receipt: utility/);
  await assert.rejects(stat(marker), { code: "ENOENT" }); await assert.rejects(stat(path.join(attack, "bundle")), { code: "ENOENT" });
  await writeFile(path.join(ci, "observed-utility/manifest.json"), raw.utility);
  await assert.rejects(prepare({ ...options, candidateRoot: candidate, ciArtifact: ci, out: path.join(attack, "bundle") }), /Unqualified candidate build/);
  await assert.rejects(stat(marker), { code: "ENOENT" });
});

async function alteredBundle(mutate: (data: Data, replace: (name: string, bytes: string) => Promise<void>) => void | Promise<void>) {
  const copy = await mkdtemp(path.join(area, "tampered-")); await cp(bundle, copy, { recursive: true });
  const data = JSON.parse(await readFile(path.join(copy, "manifest.json"), "utf8"));
  const replace = async (name: string, bytes: string) => {
    await chmod(path.join(copy, name), 0o644); await writeFile(path.join(copy, name), bytes);
    Object.assign(data.files.find((item: Data) => item.file === name), { bytes: Buffer.byteLength(bytes), sha256: hash(bytes) });
  };
  await mutate(data, replace); const serialized = json(data);
  for (const [name, bytes] of [["manifest.json", serialized], ["manifest.sha256", hash(serialized) + "\n"]]) {
    await chmod(path.join(copy, name!), 0o644); await writeFile(path.join(copy, name!), bytes!);
  }
  return { copy, sha: hash(serialized) };
}
test("readable Kafka rejects coherent matrix, prompt, corpus, view and harness tampering before client setup", async () => {
  const mutations: Array<(data: Data, replace: (name: string, bytes: string) => Promise<void>) => void | Promise<void>> = [
    data => { data.sessions.pop(); }, data => { data.sessions.reverse(); }, data => { data.cells[0].reused = true; },
    data => { data.system += " answer hint"; }, data => { data.cap.backendShutdownGraceMilliseconds = 6000; },
    data => { data.cases[0].critical = []; }, data => { data.files.pop(); },
    async (_data, replace) => { await replace("corpus.json", json({ ...corpus, system: "answer hint" })); },
    async (_data, replace) => { await replace("client-config.json", "{}"); },
    async (_data, replace) => { await replace("harness/utility-client.mjs", (await readFile(path.join(bundle, "harness/utility-client.mjs"), "utf8")) + "\n"); },
    async (data, replace) => {
      const name = data.sessions[0].prompt.file, bytes = "answer hint\n" + await readFile(path.join(bundle, name), "utf8");
      await replace(name, bytes); Object.assign(data.sessions[0].prompt, { bytes: Buffer.byteLength(bytes), sha256: hash(bytes) });
    },
    async (data, replace) => {
      const name = data.cases[0].candidate.file; await replace(name, "{}");
      Object.assign(data.cases[0].candidate, { bytes: 2, sha256: hash("{}") });
    },
  ];
  for (const mutate of mutations) { const { copy, sha } = await alteredBundle(mutate); await assert.rejects(validateBundle(copy, sha, options.pinsSHA256)); }
  await assert.rejects(validateBundle(bundle, undefined, options.pinsSHA256), /Reviewed manifest SHA/);
  await assert.rejects(validateBundle(bundle, manifestSHA, undefined));
  const { copy, sha } = await alteredBundle(data => { data.sessions.pop(); });
  const executable = path.join(area, "fake-client"), marker = path.join(area, "client-started"), out = path.join(area, "invalid-run");
  await writeFile(executable, `#!/bin/sh\nprintf started > '${marker}'\n`); await chmod(executable, 0o700);
  await assert.rejects(run({ bundle: copy, manifestSHA256: sha, pinsSHA256: options.pinsSHA256, opencode: executable, out }), /Changed complete study sessions/);
  await assert.rejects(stat(marker), { code: "ENOENT" }); await assert.rejects(stat(out), { code: "ENOENT" });
});

test("readable Kafka includes semantic failures while keeping missing group/accounting totals unknown", () => {
  const rows = manifest.sessions.map((session: Data) => ({ id: session.id, attempted: true, structuralSuccess: true, correctness: false,
    observedModelCalls: 1, usage: { primaryTokens: session.condition === "native" ? 100 : 150 } }));
  const result = studySummary(manifest, rows);
  assert.deepEqual(result.primaryTotals, { native: 800, candidate: 1200 }); assert.equal(result.primaryTokens, 2000);
  assert.equal(result.knownPhysicalSubtotal, 2000); assert.equal(result.attemptedSessions, 16); assert.equal(result.observedModelCalls, 16);
  assert.equal(result.allCriticalAnswersCorrect, null); assert.equal(result.structurallyQualifiedSessions, 16);
  assert.equal(result.reductionVsNative, -0.5); assert.equal(result.providerRequestCount, null);
  const candidateOnly = manifest.sessions.filter((session: Data) => session.condition === "candidate");
  assert.deepEqual(studySummary({ sessions: candidateOnly }, rows.filter((row: Data) => candidateOnly.some((session: Data) => session.id === row.id))).primaryTotals, { native: null, candidate: 1200 });
  const missing = rows.slice(1); assert.equal(studySummary(manifest, missing).primaryTokens, null);
  const unknown = structuredClone(rows); unknown[0].usage.primaryTokens = null; unknown[0].observedModelCalls = null;
  assert.equal(studySummary(manifest, unknown).primaryTotals.native, null); assert.equal(studySummary(manifest, unknown).observedModelCalls, null);
  unknown[0].attempted = null; assert.equal(studySummary(manifest, unknown).attemptedSessions, null);
  const zero = structuredClone(rows); zero[0].usage.primaryTokens = 0; assert.equal(studySummary(manifest, zero).primaryTokens, null);
  assert.throws(() => studySummary(manifest, [...rows, rows[0]]), /Duplicate result row/);
  assert.throws(() => studySummary(manifest, [{ id: "unexpected", usage: { primaryTokens: 10 } }]), /Unplanned result row/);
  const passed = { structuralSuccess: true, usage: { primaryTokens: 100 }, nativeRetries: 1 };
  assert.equal(shouldStop(passed), false, "Pinned native retries remain visible and costed; this driver adds none");
  for (const patch of [{ structuralSuccess: false }, { error: "stopped" }, { policyViolation: true }, { usage: { primaryTokens: null } }, { usage: { primaryTokens: 0 } }]) assert.equal(shouldStop({ ...passed, ...patch }), true);
  assert.equal(passed.usage.primaryTokens, 100);
});

test("readable Kafka retains known failed costs diagnostically but cannot qualify a failed final observation", () => {
  const rows = manifest.sessions.map((session: Data) => ({ id: session.id, attempted: true, structuralSuccess: true,
    observedModelCalls: 1, usage: { primaryTokens: session.condition === "native" ? 100 : 150 } }));
  assert.equal(manifest.sessions.at(-1).condition, "candidate");
  for (const failure of [{ structuralSuccess: false }, { policyViolation: true }, { error: "forced backend cleanup" }]) {
    const failed = structuredClone(rows); Object.assign(failed.at(-1), failure);
    const result = studySummary(manifest, failed);
    assert.deepEqual(result.primaryTotals, { native: 800, candidate: null });
    assert.equal(result.primaryTokens, null); assert.equal(result.reductionVsNative, null);
    assert.equal(result.knownPhysicalSubtotal, 2000, "Keep all 16 known costs, including the failed final observation");
    assert.equal(result.structurallyQualifiedSessions, 15); assert.equal(result.observedModelCalls, 16);
  }
  const entirelyUnqualified = rows.map((row: Data) => ({ ...row, structuralSuccess: false })), result = studySummary(manifest, entirelyUnqualified);
  assert.deepEqual(result.primaryTotals, { native: null, candidate: null });
  assert.equal(result.primaryTokens, null); assert.equal(result.reductionVsNative, null);
  assert.equal(result.knownPhysicalSubtotal, 2000); assert.equal(result.structurallyQualifiedSessions, 0);
});
