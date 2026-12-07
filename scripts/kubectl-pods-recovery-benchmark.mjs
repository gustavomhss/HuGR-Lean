// Pure codec measurement on captured inputs. This does not activate kubectl.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { prototypeKubectlPodsWithRecovery } from "../src/profiles/kubectl-pods-recovery.ts";

const [metricsArg, outputArg, dependenciesArg] = process.argv.slice(2);
assert.ok(metricsArg && outputArg && dependenciesArg && process.argv.length === 5,
  "Usage: node --import tsx scripts/kubectl-pods-recovery-benchmark.mjs METRICS OUTPUT TOKENIZER_DEPS");
const metricsPath = resolve(metricsArg), output = resolve(outputArg);
const root = fileURLToPath(new URL("../", import.meta.url));
const hash = data => createHash("sha256").update(data).digest("hex");
const metricsBytes = readFileSync(metricsPath), metrics = JSON.parse(metricsBytes);
const load = createRequire(join(resolve(dependenciesArg), "package.json"));
const tokenizer = JSON.parse(readFileSync(join(dirname(load.resolve("@dqbd/tiktoken")), "package.json"), "utf8"));
assert.equal(tokenizer.version, "1.0.22", "Pin the tokenizer");
assert.equal(metrics.schema, "hugr-lean/kubectl-prototype-metrics/1");
assert.ok(Array.isArray(metrics.inputs) && metrics.inputs.length > 0);
const candidateSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
assert.equal(metrics.candidateSha, candidateSha, "Measure the same source candidate");
for (const [path, expected] of Object.entries(metrics.prototypeSourceHashes)) {
  assert.ok(path.startsWith("src/profiles/kubectl-pods") && !path.includes(".."));
  assert.equal(hash(readFileSync(join(root, path))), expected, "Prototype changed since capture measurement");
}
const encoding = load("@dqbd/tiktoken").get_encoding("o200k_base");
const count = text => encoding.encode(text, [], []).length;
const inputs = [];
mkdirSync(output, { recursive: true, mode: 0o700 });
try {
  for (const input of metrics.inputs) {
    const id = input.id;
    assert.ok(typeof id === "string" && !isAbsolute(id) && !id.split(/[\\/]/u).includes(".."));
    const original = readFileSync(input.original.path);
    assert.equal(hash(original), input.original.sha256, "Capture differs from recorded original");
    const source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(original);
    assert.deepEqual(Buffer.from(source), original, "Decoding changed bytes");
    const nativeTokens = count(source);
    assert.equal(nativeTokens, input.original.tokens, "Native token count changed");
    const view = prototypeKubectlPodsWithRecovery(source);
    if (!view) {
      inputs.push({ id, admitted: false, originalSha256: hash(original), nativeTokens,
        tokenGate: false, reason: "No supported smaller self-contained view" });
      continue;
    }
    const target = join(output, id.replace(/\.txt$/u, ""));
    mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
    const viewPath = target + ".self-contained.txt";
    writeFileSync(viewPath, view.text, { mode: 0o600 });
    // This fresh process receives only serialized view bytes on stdin. It has
    // no original path or in-memory evidence model from the encoder.
    const recovered = execFileSync(process.execPath, [join(root, "scripts/kubectl-pods-recover.mjs")], {
      cwd: root, input: readFileSync(viewPath), maxBuffer: 2 * 1024 * 1024, timeout: 30_000,
      stdio: ["pipe", "pipe", "pipe"],
    });
    assert.deepEqual(recovered, original, "Independent CLI recovery changed original bytes");
    writeFileSync(target + ".recovered.bin", recovered, { mode: 0o600 });
    const viewTokens = count(view.text), reductionTokens = 1 - viewTokens / nativeTokens;
    const result = { id, admitted: true, nativeBytes: original.length, nativeTokens,
      viewBytes: Buffer.byteLength(view.text), viewTokens, reductionTokens,
      tokenGate: viewTokens <= nativeTokens * 0.6 && input.truth.status === "verified",
      originalSha256: hash(original), viewSha256: hash(view.text), recoveredSha256: hash(recovered),
      roundTripVerified: true, independentCliRecovery: true, selfContained: true,
      originalAccessByDecoder: false, recoveryInstructionIncluded: true,
      truth: input.truth.status, productionAdmission: false,
      answerQualityTiming: "NOT_RUN_FOR_SELF_CONTAINED_VIEW" };
    inputs.push(result);
    console.log(JSON.stringify(result));
  }
  const sourcePaths = ["src/profiles/kubectl-pods-recovery.ts", "src/profiles/kubectl-pods-recovery-decode.ts",
    "scripts/kubectl-pods-recover.mjs", "scripts/kubectl-pods-recovery-benchmark.mjs"];
  const report = { schema: "hugr-lean/kubectl-self-contained-metrics/1", candidateSha,
    workingTreeDirty: Boolean(execFileSync("git", ["status", "--porcelain", "--untracked-files=no"],
      { cwd: root, encoding: "utf8" }).trim()),
    measuredAt: new Date().toISOString(), inputMetricsSha256: hash(metricsBytes),
    sourceSha256: Object.fromEntries(sourcePaths.map(path => [path, hash(readFileSync(join(root, path)))])),
    tokenizer: { package: "@dqbd/tiktoken", version: "1.0.22", encoding: "o200k_base" },
    activation: false, prototypeOnly: true, allTokenGatesPassed: inputs.every(input => input.tokenGate),
    scope: "Self-contained codec over controlled captures, including the actual recovery command. No process admission or model timing proof.",
    inputs };
  writeFileSync(join(output, "metrics.json"), JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
} finally { encoding.free(); }
