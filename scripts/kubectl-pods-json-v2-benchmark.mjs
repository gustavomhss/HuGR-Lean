// Exposed-corpus feasibility only: whole view, independently checked witnesses and stdin recovery.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { prototypeKubectlPodsJsonV2 } from "../src/profiles/kubectl-pods-json-v2.ts";
import { indexSpans, verifyEvidence } from "./kubectl-pods-json-benchmark.mjs";
import { verifyV2Truth } from "./kubectl-pods-json-v2-checks.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
const args = process.argv.slice(2);
assert.equal(args.length, 3, "Usage: node --import tsx scripts/kubectl-pods-json-v2-benchmark.mjs CAPTURES OUTPUT TOKENIZER_DEPS");
const captures = resolve(args[0]), output = resolve(args[1]), dependencies = resolve(args[2]);
assert.ok(!existsSync(output), "Preserve every trial in a fresh output directory");
mkdirSync(output, { recursive: true, mode: 0o700 });
const load = createRequire(join(dependencies, "package.json"));
assert.equal(JSON.parse(readFileSync(join(dirname(load.resolve("@dqbd/tiktoken")), "package.json"))).version, "1.0.22");
const encoding = load("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens = text => encoding.encode(text, [], []).length;
const paths = ["src/core/structured-json.ts", "src/cli/index.ts", "src/cli/kubectl-pods-json-v2-recover.ts",
  "scripts/kubectl-pods-json-v2-benchmark.mjs", "scripts/kubectl-pods-json-v2-checks.mjs", "scripts/kubectl-pods-json-benchmark.mjs",
  ...readdirSync(join(root, "src/profiles")).filter(name => /^kubectl-pods-json.*\.ts$/u.test(name)).sort().map(name => "src/profiles/" + name)];
const sourceHashes = Object.fromEntries(paths.map(path => [path, hash(readFileSync(join(root, path)))]));
const rows = [];
try {
  const cases = readdirSync(captures, { withFileTypes: true }).filter(entry => entry.isDirectory()
    && existsSync(join(captures, entry.name, "pods.json"))).map(entry => entry.name).sort();
  assert.equal(cases.length, 2);
  for (const id of cases) {
    const originalPath = join(captures, id, "pods.json"), raw = readFileSync(originalPath);
    const source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
    assert.deepEqual(Buffer.from(source), raw);
    const receiptBytes = readFileSync(originalPath + ".receipt.json"), receipt = JSON.parse(receiptBytes);
    assert.equal(receipt.exitCode, 0);
    assert.equal(receipt.stdoutSha256, hash(raw));
    assert.equal(receipt.stdoutBytes, raw.length);
    assert.deepEqual(receipt.argv.slice(1), ["get", "pods", "-n", id, "-l", "app=" + id, "-o", "json"]);
    const validation = JSON.parse(readFileSync(join(captures, id, "capture-validation.json")));
    assert.equal(validation.expectedConditionsVerified, true);
    const document = JSON.parse(source), spans = indexSpans(source), timings = [];
    let candidate;
    for (let attempt = 0; attempt < 11; attempt++) {
      const start = performance.now(), result = prototypeKubectlPodsJsonV2(source);
      timings.push(performance.now() - start);
      if (attempt === 0) candidate = result;
      else assert.equal(result?.text, candidate?.text, "V2 view changed across repeated construction");
    }
    const row = { id, admitted: Boolean(candidate), original: { path: originalPath, bytes: raw.length,
      sha256: hash(raw), tokens: tokens(source) }, receiptSha256: hash(receiptBytes),
      qualification: "development/regression; original workload designs already exposed", K3: "NOT_QUALIFIED",
      modelRequests: 0, answerQualityTiming: "NOT_RUN", activation: false };
    if (candidate) {
      assert.equal(candidate.selfContained, true);
      assert.equal(candidate.originalSha256, hash(raw));
      assert.ok(candidate.text.includes("hugr-lean recover kubectl-pods-json-v2 < view.txt"));
      verifyV2Truth(document, candidate);
      for (const evidence of candidate.evidence) verifyEvidence(source, document, evidence, spans);
      for (const shared of candidate.shared) for (const evidence of shared.sources) {
        verifyEvidence(source, document, evidence, spans);
        assert.equal(evidence.text, shared.text);
      }
      const recovered = [];
      let exactRecovered;
      for (const [transport, view] of [["lf", candidate.text], ["crlf", candidate.text.replaceAll("\n", "\r\n")]]) {
        const bytes = execFileSync(process.execPath, [join(root, "dist/cli/index.js"), "recover", "kubectl-pods-json-v2"], {
          cwd: output, input: Buffer.from(view), maxBuffer: 2 * 1024 * 1024, timeout: 30_000,
          stdio: ["pipe", "pipe", "pipe"],
        });
        assert.deepEqual(bytes, raw, "Separate stdin decoder must recover every original byte");
        exactRecovered = bytes;
        recovered.push({ transport, bytes: bytes.length, sha256: hash(bytes), byteExact: true });
      }
      const viewPath = join(output, id + ".view.txt");
      writeFileSync(viewPath, candidate.text, { mode: 0o600 });
      writeFileSync(join(output, id + ".recovered.bin"), exactRecovered, { mode: 0o600 });
      save(join(output, id + ".evidence.json"), candidate);
      const viewTokens = tokens(candidate.text), boundary = candidate.text.indexOf("# Exact JSON v2 ");
      assert.ok(boundary > 0);
      const reconstructionTokens = tokens(candidate.text.slice(boundary));
      const warm = timings.slice(1).toSorted((a, b) => a - b);
      Object.assign(row, { view: { path: viewPath, bytes: Buffer.byteLength(candidate.text), sha256: hash(candidate.text), tokens: viewTokens },
        reductionTokens: 1 - viewTokens / row.original.tokens,
        floor40Passed: viewTokens <= Math.floor(row.original.tokens * 60 / 100),
        target70Passed: viewTokens <= Math.floor(row.original.tokens * 30 / 100),
        target90Passed: viewTokens <= Math.floor(row.original.tokens * 10 / 100),
        sectionTokens: { reconstruction: reconstructionTokens, indexMarginal: viewTokens - reconstructionTokens,
          note: "Marginal index cost uses whole-view count minus reconstruction-only count, including token-boundary effects" },
        evidence: { witnesses: candidate.evidence.length, shared: candidate.shared.length, spansPointersOwnersChecked: true },
        recovery: { independentCli: true, selfContained: true, instructionIncluded: true, observations: recovered },
        renderLatencyMs: { samples: timings, cold: timings[0], warmMedian: (warm[4] + warm[5]) / 2,
          worstObserved: Math.max(...timings), scope: "Pure build and internal recovery; excludes command/process/module startup; not answer latency" } });
    }
    rows.push(row);
    console.log(JSON.stringify({ id, nativeTokens: row.original.tokens, viewTokens: row.view?.tokens,
      reductionTokens: row.reductionTokens, target70Passed: row.target70Passed, K3: row.K3 }));
  }
  const provenanceBytes = readFileSync(join(captures, "provenance.json"));
  save(join(output, "metrics.json"), { schema: "hugr-lean/kubectl-pods-json-v2-feasibility/1", candidateSha: git("rev-parse", "HEAD"),
    candidateTree: git("rev-parse", "HEAD^{tree}"), workingTreeDirty: Boolean(git("status", "--porcelain")), sourceHashes,
    tokenizer: { package: "@dqbd/tiktoken", version: "1.0.22", encoding: "o200k_base" },
    captureProvenance: { sha256: hash(provenanceBytes), value: JSON.parse(provenanceBytes) },
    scope: "Full recoverable v2 view on already exposed workload designs; no unseen holdout or model qualification",
    admissionFloor: 0.4, productTarget: [0.7, 0.9], modelRequests: 0, activation: false, K3: "NOT_QUALIFIED",
    allTarget70Passed: rows.every(row => row.target70Passed === true), measuredAt: new Date().toISOString(), inputs: rows });
} finally { encoding.free(); }
