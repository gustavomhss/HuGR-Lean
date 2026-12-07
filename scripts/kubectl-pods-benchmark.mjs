// Offline prototype measurement only. No command interception or production receipt.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { prototypeKubectlPods } from "../src/profiles/kubectl-pods.ts";
import { verifyVisibleObservations } from "./kubectl-pods-observations.mjs";

const [captureArg, outputArg, dependenciesArg] = process.argv.slice(2);
assert.ok(captureArg && outputArg && dependenciesArg && process.argv.length === 5,
  "Usage: node --import tsx scripts/kubectl-pods-benchmark.mjs CAPTURES OUTPUT TOKENIZER_DEPS");
const captures = resolve(captureArg), output = resolve(outputArg);
assert.notEqual(captures, output, "Never overwrite captured originals");
const load = createRequire(join(resolve(dependenciesArg), "package.json"));
const tokenizerPackage = JSON.parse(readFileSync(join(dirname(load.resolve("@dqbd/tiktoken")), "package.json"), "utf8"));
assert.equal(tokenizerPackage.version, "1.0.22", "Pin the benchmark tokenizer");
const encoding = load("@dqbd/tiktoken").get_encoding("o200k_base");
const hash = data => createHash("sha256").update(data).digest("hex");
const count = text => ({ bytes: Buffer.byteLength(text), tokens: encoding.encode(text, [], []).length });
const json = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
const sorted = values => [...values].sort((a, b) => a - b);
const median = values => { const s = sorted(values); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
const inputs = [];

function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    .flatMap(entry => entry.isDirectory() ? files(join(directory, entry.name))
      : entry.isFile() && /^(?:pods-(?:default|events|no-events)|.*-pods)\.txt$/.test(entry.name)
        ? [join(directory, entry.name)] : []);
}

function verifySource(source, evidence) {
  const [start, end] = evidence.span;
  assert.ok(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= source.length,
    "Invalid half-open UTF-16 source range");
  assert.equal(source.slice(start, end), evidence.text, "Source evidence differs from original");
  assert.equal(source.slice(0, start).split("\n").length, evidence.line, "Source line number differs");
  assert.ok(evidence.pod && evidence.namespace, "Every source span must have explicit pod ownership");
}

function verifyTruth(file, view) {
  const path = join(dirname(file), "truth.json");
  if (!existsSync(path)) return { status: "unavailable", reason: "No independent pod-status capture" };
  const truth = JSON.parse(readFileSync(path, "utf8"));
  assert.ok(Array.isArray(truth.items), "Expected kubectl get pods -o json list");
  const byName = new Map(truth.items.map(pod => [pod.metadata.namespace + "/" + pod.metadata.name, pod]));
  const mismatches = [];
  if (byName.size !== view.pods.length) mismatches.push("observed pod count differs from truth snapshot");
  for (const pod of view.pods) {
    const expected = byName.get(pod.namespace + "/" + pod.name);
    if (!expected) { mismatches.push("pod missing in truth: " + pod.name); continue; }
    const ready = expected.status?.conditions?.find(condition => condition.type === "Ready")?.status ?? "Unknown";
    if (pod.ready !== ready) mismatches.push(pod.name + ": pod Ready differs");
    const controller = expected.metadata.ownerReferences?.find(owner => owner.controller === true);
    const controllerName = controller ? controller.kind + "/" + controller.name : null;
    if (controllerName !== pod.controller) mismatches.push(pod.name + ": observed controller differs");
    for (const container of pod.containers) {
      const statuses = container.kind === "Init Containers" ? expected.status?.initContainerStatuses : expected.status?.containerStatuses;
      const expectedContainer = statuses?.find(status => status.name === container.name);
      const value = expectedContainer?.ready === undefined ? "Unknown" : expectedContainer.ready ? "True" : "False";
      if (container.ready !== value) mismatches.push(pod.name + "/" + container.name + ": container Ready differs");
    }
  }
  return { status: mismatches.length ? "mismatch" : "verified", path, sha256: hash(readFileSync(path)), mismatches };
}

try {
  mkdirSync(output, { recursive: true, mode: 0o700 });
  for (const file of files(captures)) {
    const id = relative(captures, file), raw = readFileSync(file), sha256 = hash(raw);
    const target = join(output, id.replace(/\.txt$/, ""));
    mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
    const recoveryPath = target + ".original.bin";
    writeFileSync(recoveryPath, raw, { mode: 0o600 });
    assert.deepEqual(readFileSync(recoveryPath), raw, "Recovery copy must be byte-identical before rendering");
    let source;
    try { source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw); }
    catch { inputs.push({ id, admitted: false, reason: "invalid-utf8", original: { path: file, bytes: raw.length, sha256 }, tokenGate: false }); continue; }
    assert.deepEqual(Buffer.from(source), raw, "Decoding must preserve original bytes");
    const times = [], views = [];
    for (let iteration = 0; iteration < 11; iteration++) {
      const start = performance.now(), candidate = prototypeKubectlPods(source);
      times.push(performance.now() - start); views.push(candidate);
    }
    const candidate = views[0];
    assert.ok(views.every(view => view?.text === candidate?.text), "Prototype is nondeterministic");
    if (candidate) {
      for (const evidence of candidate.evidence) verifySource(source, evidence);
      for (const shared of candidate.shared) {
        assert.ok(shared.sources.length >= 2, "Shared configuration needs at least two observed witnesses");
        const group = candidate.groups.find(group => group.id === shared.group);
        assert.ok(group, "Unknown shared configuration group");
        assert.deepEqual([...new Set(shared.sources.map(row => row.pod))].sort(), [...group.pods].sort(),
          "Equality must be proven for every member of the declared group");
        for (const evidence of shared.sources) {
          verifySource(source, evidence);
          assert.equal(evidence.text, shared.text, "Shared means exactly equal source bytes");
        }
      }
    }
    const hint = `\nOriginal: ${relative(output, recoveryPath)} (SHA-256 ${sha256}). Read this local file for complete evidence.\n`;
    const rendered = candidate ? candidate.text + hint : source;
    const viewPath = target + ".lean.txt", evidencePath = target + ".evidence.json";
    writeFileSync(viewPath, rendered, { mode: 0o600 });
    json(evidencePath, candidate ?? { admitted: false, reason: "unsupported-or-ambiguous-native-output" });
    const original = { path: file, sha256, ...count(source) };
    const view = { path: viewPath, sha256: hash(rendered), ...count(rendered) };
    const reductionTokens = original.tokens ? 1 - view.tokens / original.tokens : 0;
    const truth = candidate ? verifyTruth(file, candidate) : { status: "not_admitted" };
    const visibleObservations = candidate ? verifyVisibleObservations(source, candidate) : { status: "not_admitted" };
    const result = { id, original, view, admitted: Boolean(candidate), reductionTokens,
      tokenGate: Boolean(candidate) && reductionTokens >= 0.4 && truth.status === "verified", evidencePath,
      claimScope: "Controlled-capture token experiment; arbitrary native source ownership is not established",
      sourceSpansVerified: Boolean(candidate), truth, visibleObservations,
      recovery: { path: recoveryPath, sha256, verified: true, selfContained: false, productionReceipt: false },
      latencyMs: { samples: times.slice(1), median: median(times.slice(1)), min: Math.min(...times.slice(1)), max: Math.max(...times.slice(1)) } };
    inputs.push(result);
    console.log(JSON.stringify({ id, admitted: result.admitted, nativeTokens: original.tokens, viewTokens: view.tokens,
      reductionTokens, tokenGate: result.tokenGate, truth: truth.status, sha256 }));
  }
  assert.ok(inputs.length, "No native pod describe captures found");
  json(join(output, "metrics.json"), { schema: "hugr-lean/kubectl-prototype-metrics/1", candidateSha:
    execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    workingTreeDirty: Boolean(execFileSync("git", ["status", "--porcelain", "--untracked-files=no"], { encoding: "utf8" }).trim()),
    prototypeSourceHashes: Object.fromEntries(["kubectl-pods-model.ts", "kubectl-pods-parser.ts", "kubectl-pods.ts"]
      .map(name => ["src/profiles/" + name, hash(readFileSync(new URL("../src/profiles/" + name, import.meta.url)))])),
    tokenizer: { package: "@dqbd/tiktoken", version: "1.0.22", encoding: "o200k_base" },
    activation: false, prototypeOnly: true, measuredAt: new Date().toISOString(),
    timingScope: "Pure parser and renderer, one warmup excluded; not process or model latency",
    k3: "Controlled-capture token threshold only, requiring matching independent truth. Boundary safety and timed comparisons against native output and an external comparator are separate and required.", inputs });
} finally { encoding.free(); }
