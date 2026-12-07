// Offline measurement of explicit native pod JSON. No activation or inference.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { prototypeKubectlPodsJson } from "../src/profiles/kubectl-pods-json.ts";
import { parseJson } from "../src/core/structured-json.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }).trim();
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
const sourcePaths = () => readdirSync(join(root, "src/profiles")).filter(name => /^kubectl-pods-json.*\.ts$/u.test(name) && !name.startsWith("kubectl-pods-json-v2"))
  .sort().map(name => "src/profiles/" + name);
const sourceHashes = () => Object.fromEntries([...sourcePaths(), "scripts/kubectl-pods-json-benchmark.mjs"]
  .map(path => [path, hash(readFileSync(join(root, path)))]));
const decodeUtf8 = bytes => {
  const source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  assert.deepEqual(Buffer.from(source), bytes, "UTF-8 decoding changed native bytes");
  return source;
};
const pointer = (document, path) => {
  assert.ok(typeof path === "string" && path.startsWith("/"));
  return path.slice(1).split("/").reduce((node, key) => {
    const decoded = key.replaceAll("~1", "/").replaceAll("~0", "~");
    assert.ok(Object.hasOwn(node, decoded), "Unknown original JSON pointer");
    return node[decoded];
  }, document);
};

export function indexSpans(source) {
  const ast = parseJson(source), positions = new Map();
  assert.ok(ast, "Independent span scanner rejected original JSON");
  function visit(node, path) {
    positions.set(path, node.span);
    if (node.kind === "array") node.items.forEach((item, index) => visit(item, path + "/" + index));
    if (node.kind === "object") for (const entry of node.entries)
      visit(entry.value, path + "/" + entry.name.replaceAll("~", "~0").replaceAll("/", "~1"));
  }
  visit(ast, "");
  return positions;
}

export function verifyEvidence(source, document, evidence, spans = indexSpans(source)) {
  const [start, end] = evidence.span;
  assert.deepEqual(spans.get(evidence.pointer), evidence.span, "Evidence span belongs to another JSON value");
  assert.ok(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= source.length);
  assert.equal(source.slice(start, end), evidence.text, "Witness differs from literal value lexeme");
  assert.equal(source.slice(0, start).split("\n").length, evidence.line, "Source line mismatch");
  assert.deepEqual(pointer(document, evidence.pointer), JSON.parse(evidence.text), "Pointer does not identify witness value");
  const match = /^\/items\/(0|[1-9]\d*)\//u.exec(evidence.pointer);
  assert.ok(match, "Evidence needs an original item index");
  const pod = document.items[Number(match[1])];
  assert.equal(pod.metadata.name, evidence.pod);
  assert.equal(pod.metadata.namespace, evidence.namespace);
  if (evidence.container !== null) {
    const path = /^\/items\/\d+\/(spec|status)\/(containers|initContainers|containerStatuses|initContainerStatuses)\/(\d+)(?:\/|$)/u.exec(evidence.pointer);
    assert.ok(path, "Container witness needs exact container-index ownership");
    assert.equal(pod[path[1]][path[2]][Number(path[3])].name, evidence.container);
    assert.equal(path[2].startsWith("init") ? "initContainers" : "containers", evidence.containerKind);
  }
}

export function verifyTruth(document, candidate) {
  const rows = new Map(document.items.map(pod => [pod.metadata.namespace + "/" + pod.metadata.name, pod]));
  assert.equal(candidate.pods.length, rows.size);
  const visited = new Set();
  for (const pod of candidate.pods) {
    const key = pod.namespace + "/" + pod.name, expected = rows.get(key);
    assert.ok(expected && !visited.has(key), "Missing or repeated pod identity"); visited.add(key);
    assert.equal(pod.ready, expected.status?.conditions?.find(c => c.type === "Ready")?.status ?? "Unknown");
    assert.equal(pod.phase, expected.status?.phase ?? null);
    assert.equal(pod.events, "unavailable");
    const controller = expected.metadata.ownerReferences?.find(owner => owner.controller === true);
    assert.equal(pod.controller, controller?.kind === "ReplicaSet" && controller?.apiVersion === "apps/v1" ? controller.name : null);
    assert.equal(pod.controllerUid, controller?.uid ?? null);
    for (const container of pod.containers) {
      const statuses = expected.status?.[container.kind === "containers" ? "containerStatuses" : "initContainerStatuses"];
      const status = statuses?.find(row => row.name === container.name);
      assert.equal(container.ready, status?.ready === true ? "True" : status?.ready === false ? "False" : "Unknown");
      assert.equal(container.state, Object.keys(status?.state ?? {})[0] ?? "unknown");
    }
  }
  for (const group of candidate.groups) {
    const members = group.pods.map(name => rows.get(group.namespace + "/" + name));
    assert.ok(members.length && members.every(Boolean));
    if (members.length > 1) {
      const owner = pod => pod.metadata.ownerReferences?.find(value => value.controller === true);
      const first = owner(members[0]);
      assert.ok(first?.kind === "ReplicaSet" && first?.apiVersion === "apps/v1" && first?.uid);
      const identities = pod => ["containers", "initContainers"].flatMap(kind =>
        (pod.spec[kind] ?? []).map(container => kind + "/" + container.name)).sort();
      for (const member of members) {
        assert.equal(member.metadata.namespace, group.namespace);
        assert.equal(owner(member)?.name, first.name);
        assert.equal(owner(member)?.uid, first.uid);
        assert.deepEqual(member.metadata.labels ?? null, members[0].metadata.labels ?? null);
        assert.deepEqual(identities(member), identities(members[0]));
      }
      assert.equal(group.controller, first.name);
      assert.equal(group.controllerUid, first.uid);
    }
  }
  for (const shared of candidate.shared) {
    const group = candidate.groups.find(row => row.id === shared.group);
    assert.ok(group && shared.sources.length >= 2, "Equality needs an observed group");
    assert.deepEqual(shared.sources.map(row => row.pod).sort(), [...group.pods].sort(), "Every group member needs equality evidence");
    assert.ok(shared.sources.every(row => row.namespace === group.namespace), "Shared witness namespace differs");
  }
}

function recover(text) {
  return execFileSync(process.execPath, [join(root, "dist/cli/index.js"), "recover", "kubectl-pods-json"], {
    cwd: root, input: Buffer.from(text), maxBuffer: 2 * 1024 * 1024, timeout: 30_000, stdio: ["pipe", "pipe", "pipe"],
  });
}

function checkedFile(record) {
  const bytes = readFileSync(record.path);
  assert.equal(hash(bytes), record.sha256, "Recorded input changed");
  assert.equal(bytes.length, record.bytes, "Recorded byte count changed");
  return bytes;
}

function main() {
const args = process.argv.slice(2), verifying = args[0] === "--verify";
assert.ok(verifying ? args.length === 3 : args.length === 4,
  "Usage: node --import tsx scripts/kubectl-pods-json-benchmark.mjs CAPTURES OUTPUT TOKENIZER_DEPS FROZEN_CODEC_SHA | --verify METRICS TOKENIZER_DEPS");
const dependencies = resolve(args[2]);
const load = createRequire(join(dependencies, "package.json"));
const installed = JSON.parse(readFileSync(join(dirname(load.resolve("@dqbd/tiktoken")), "package.json"), "utf8"));
assert.equal(installed.version, "1.0.22", "Pinned tokenizer changed");
const encoding = load("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens = text => encoding.encode(text, [], []).length;
const candidateSha = git("rev-parse", "HEAD");
const dirty = Boolean(git("status", "--porcelain", "--untracked-files=no"));

try {
  if (verifying) {
    const metricsPath = resolve(args[1]), bytes = readFileSync(metricsPath), report = JSON.parse(bytes);
    assert.equal(report.schema, "hugr-lean/kubectl-pods-json-metrics/1");
    assert.equal(report.candidateSha, candidateSha);
    assert.equal(report.workingTreeDirty, false);
    assert.equal(dirty, false, "Timed input verification requires clean runtime sources");
    assert.deepEqual(report.sourceHashes, sourceHashes());
    assert.ok(/^[a-f0-9]{40}$/u.test(report.frozenCodecSha));
    const frozen = Object.fromEntries(sourcePaths().map(path => [path,
      hash(execFileSync("git", ["-C", root, "show", `${report.frozenCodecSha}:${path}`], { maxBuffer: 8 * 1024 * 1024 }))]));
    assert.deepEqual(report.frozenSourceHashes, frozen);
    assert.equal(report.unchangedFromFreeze, sourcePaths().every(path => frozen[path] === hash(readFileSync(join(root, path)))));
    assert.equal(report.allTokenGatesPassed, report.inputs.every(row => row.tokenGate));
    for (const row of report.inputs) {
      assert.equal(row.admitted, true);
      const original = checkedFile(row.original), viewBytes = checkedFile(row.view), warnings = checkedFile(row.warnings);
      const view = prototypeKubectlPodsJson(decodeUtf8(original));
      assert.ok(view);
      assert.equal(view.text, decodeUtf8(viewBytes), "Current renderer changed the measured input");
      assert.deepEqual(recover(view.text), original, "Standalone decoder differs");
      assert.equal(tokens(decodeUtf8(original)), row.original.tokens);
      assert.equal(tokens(view.text), row.view.tokens);
      assert.equal(tokens(decodeUtf8(warnings)), row.warnings.tokens);
      assert.equal(row.tokenGate, row.view.tokens <= row.original.tokens * 0.6);
      assert.equal(row.reductionTokens, 1 - row.view.tokens / row.original.tokens);
      const render = row.renderLatencyMs;
      assert.equal(render.samples.length, 11);
      assert.ok(render.samples.every(value => Number.isFinite(value) && value >= 0));
      assert.equal(render.cold, render.samples[0]);
      assert.deepEqual(render.warmSamples, render.samples.slice(1));
      assert.equal(render.gateBudget, Math.max(...render.samples));
      const sorted = render.warmSamples.toSorted((a, b) => a - b);
      assert.equal(render.warmMedian, (sorted[4] + sorted[5]) / 2);
    }
    console.log(JSON.stringify({ schema: "hugr-lean/kubectl-pods-json-input-verification/1", candidateSha,
      metricsSha256: hash(bytes), sourceHashes: sourceHashes(), inputs: report.inputs.map(row => ({ id: row.id,
        originalSha256: row.original.sha256, viewSha256: row.view.sha256, warningsSha256: row.warnings.sha256,
        freshReplay: true, independentRecovery: true })) }));
  } else {
    const captures = resolve(args[0]), output = resolve(args[1]), frozenSha = args[3];
    assert.ok(/^[a-f0-9]{40}$/u.test(frozenSha), "Expected first frozen codec commit");
    assert.notEqual(captures, output);
    assert.ok(!existsSync(output), "Use a fresh measurements directory");
    mkdirSync(output, { recursive: true, mode: 0o700 });
    const frozenSources = Object.fromEntries(sourcePaths().map(path => [path,
      hash(execFileSync("git", ["-C", root, "show", `${frozenSha}:${path}`], { maxBuffer: 8 * 1024 * 1024 }))]));
    const unchangedFromFreeze = sourcePaths().every(path => frozenSources[path] === hash(readFileSync(join(root, path))));
    const provenanceBytes = readFileSync(join(captures, "provenance.json"));
    const provenance = JSON.parse(provenanceBytes), inputs = [];
    const cases = readdirSync(captures, { withFileTypes: true }).filter(entry => entry.isDirectory()
      && existsSync(join(captures, entry.name, "pods.json"))).map(entry => entry.name).sort();
    assert.equal(cases.length, 2, "Exactly two predeclared native cases required");
    for (const id of cases) {
      const file = join(captures, id, "pods.json"), raw = readFileSync(file), source = decodeUtf8(raw), document = JSON.parse(source);
      const receipt = JSON.parse(readFileSync(file + ".receipt.json"));
      assert.equal(receipt.exitCode, 0);
      assert.equal(receipt.stdoutSha256, hash(raw));
      assert.equal(receipt.stdoutBytes, raw.length);
      assert.deepEqual(receipt.argv.slice(1), ["get", "pods", "-n", id, "-l", "app=" + id, "-o", "json"]);
      const validation = JSON.parse(readFileSync(join(captures, id, "capture-validation.json")));
      assert.equal(validation.expectedConditionsVerified, true);
      const warningsPath = join(captures, id, "warnings.txt"), warnings = readFileSync(warningsPath);
      const warningReceipt = JSON.parse(readFileSync(warningsPath + ".receipt.json"));
      assert.equal(warningReceipt.exitCode, 0);
      assert.equal(warningReceipt.stdoutSha256, hash(warnings));
      assert.equal(warningReceipt.stdoutBytes, warnings.length);
      assert.deepEqual(warningReceipt.argv.slice(1), ["events", "-n", id, "--types=Warning"]);
      const attempts = [], latency = [];
      for (let repeat = 0; repeat < 11; repeat++) {
        const start = performance.now(); attempts.push(prototypeKubectlPodsJson(source)); latency.push(performance.now() - start);
      }
      const candidate = attempts[0];
      assert.ok(attempts.every(value => value?.text === candidate?.text), "Nondeterministic view");
      const row = { id, admitted: Boolean(candidate), tokenGate: false,
        original: { path: file, bytes: raw.length, sha256: hash(raw), tokens: tokens(source) },
        warnings: { path: warningsPath, bytes: warnings.length, sha256: hash(warnings), tokens: tokens(decodeUtf8(warnings)) },
        captureValidation: { path: join(captures, id, "capture-validation.json"), sha256: hash(readFileSync(join(captures, id, "capture-validation.json"))) },
        sourceReceiptSha256: hash(readFileSync(file + ".receipt.json")),
        warningsReceiptSha256: hash(readFileSync(warningsPath + ".receipt.json")),
        answerQualityTiming: "NOT_RUN_FOR_THIS_VIEW" };
      if (candidate) {
        assert.equal(candidate.selfContained, true);
        assert.equal(candidate.originalSha256, hash(raw));
        assert.ok(candidate.text.includes("hugr-lean recover kubectl-pods-json < view.txt"), "Actual recovery hint missing");
        verifyTruth(document, candidate);
        const spans = indexSpans(source);
        for (const evidence of candidate.evidence) verifyEvidence(source, document, evidence, spans);
        for (const shared of candidate.shared) {
          assert.ok(shared.sources.length >= 2, "Equality needs multiple witnesses");
          for (const evidence of shared.sources) {
            verifyEvidence(source, document, evidence, spans);
            assert.equal(evidence.text, shared.text, "Shared literal values differ");
          }
        }
        const recovered = recover(candidate.text);
        assert.deepEqual(recovered, raw, "Recovery process must receive only serialized view and return exact bytes");
        const viewPath = join(output, id + ".view.txt"), evidencePath = join(output, id + ".evidence.json");
        writeFileSync(viewPath, candidate.text, { mode: 0o600 });
        writeFileSync(join(output, id + ".recovered.bin"), recovered, { mode: 0o600 });
        save(evidencePath, candidate);
        row.view = { path: viewPath, bytes: Buffer.byteLength(candidate.text), sha256: hash(candidate.text), tokens: tokens(candidate.text) };
        row.reductionTokens = 1 - row.view.tokens / row.original.tokens;
        row.tokenGate = row.view.tokens <= row.original.tokens * 0.6;
        row.recovery = { selfContained: true, independentCli: true, originalAccessByDecoder: false,
          recoveredSha256: hash(recovered), command: "hugr-lean recover kubectl-pods-json < view.txt", instructionIncluded: true };
        row.evidence = { path: evidencePath, sourceSpansAndPointersVerified: true,
          witnessCount: candidate.evidence.length, sharedCount: candidate.shared.length };
        const ordered = latency.slice(1).sort((a, b) => a - b);
        row.renderLatencyMs = { samples: latency, cold: latency[0], warmSamples: latency.slice(1),
          warmMedian: (ordered[4] + ordered[5]) / 2, gateBudget: Math.max(...latency),
          scope: "Pure build+internal decode; gate uses worst observed cold/warm render. Native command and module startup excluded." };
      }
      inputs.push(row);
      console.log(JSON.stringify({ id, admitted: row.admitted, nativeTokens: row.original.tokens,
        viewTokens: row.view?.tokens, reductionTokens: row.reductionTokens, tokenGate: row.tokenGate }));
    }
    save(join(output, "metrics.json"), { schema: "hugr-lean/kubectl-pods-json-metrics/1", candidateSha,
      workingTreeDirty: dirty, sourceHashes: sourceHashes(), frozenCodecSha: frozenSha,
      frozenSourceHashes: frozenSources, unchangedFromFreeze,
      captureProvenance: { path: join(captures, "provenance.json"), sha256: hash(provenanceBytes), value: provenance },
      tokenizer: { package: "@dqbd/tiktoken", version: "1.0.22", encoding: "o200k_base" },
      measuredAt: new Date().toISOString(), activation: false, prototypeOnly: true,
      scope: "Whole self-contained first view; exact JSON witnesses and separate-process recovery. Model timing still required.",
      allTokenGatesPassed: inputs.every(row => row.tokenGate), inputs });
  }
} finally { encoding.free(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
