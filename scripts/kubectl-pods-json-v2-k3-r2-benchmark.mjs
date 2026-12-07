// R2 orchestration, adapted under MIT from HuGR-Lean@8579d242094a38892a64b6530d74515472cb8b50:
// scripts/kubectl-pods-json-v2-k3-benchmark.mjs. Product, source checkers and decoder remain frozen.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { prototypeKubectlPodsJsonV2 } from "../src/profiles/kubectl-pods-json-v2.ts";
import { indexSpans, verifyEvidence } from "./kubectl-pods-json-benchmark.mjs";
import { verifyV2Truth } from "./kubectl-pods-json-v2-checks.mjs";
import { validateRollout } from "./kubectl-pods-json-v2-k3-r2-native.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
export const FREEZE = "31ec4d88b5fcc3fda1934fd143bd13136ebda609";
export const SCHEMA = "hugr-lean/kubectl-pods-json-v2-k3-r2-metrics/1";
export const CAMPAIGN = "kubectl-pods-json-v2-k3-r2-20261207";
const FREEZE_PATH = "docs/benchmark/kubectl-pods-json-v2-k3-freeze.json";
const DESIGN_PATH = "docs/benchmark/kubectl-pods-json-v2-k3-r2-holdout.json";
const DESIGN_HASH = "dcf803d60b07b8a161f1d26522b5f73f8233d4ef86e8801df3d80cb1c7394db6";
const QUESTION_PATH = "docs/benchmark/kubectl-pods-json-v2-k3-r2-question.json";
const CAMPAIGN_PATH = "docs/benchmark/kubectl-pods-json-v2-k3-r2-campaign.json";
const HINT = "hugr-lean recover kubectl-pods-json-v2 < view.txt";
const TOKENIZER = { package: "@dqbd/tiktoken", version: "1.0.22", encoding: "o200k_base" };
const CAPTURE_DEPENDENCIES = ["scripts/kubectl-pods-json-capture.py", "scripts/kubectl-pods-capture.py"];
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }).trim();
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
const utf8 = bytes => {
  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  assert.deepEqual(Buffer.from(text), bytes, "UTF-8 decoding changed native bytes");
  return text;
};

export function artifactPath(base, path) {
  assert.equal(typeof path, "string");
  assert.ok(path && !isAbsolute(path) && !path.includes("\\"), "Use portable relative artifact paths");
  const resolved = resolve(base, path), boundary = dirname(resolve(base)) + sep;
  assert.ok(resolved.startsWith(boundary), "Artifact path escapes its client proof directory");
  return resolved;
}

export function checkedRecord(record, base) {
  const bytes = readFileSync(artifactPath(base, record.path));
  assert.equal(bytes.length, record.bytes, "Recorded byte count changed");
  assert.equal(hash(bytes), record.sha256, "Recorded artifact changed");
  return bytes;
}

function record(path, base, tokens) {
  const bytes = readFileSync(path), entry = { path: relative(base, path).split(sep).join("/"), bytes: bytes.length, sha256: hash(bytes) };
  assert.equal(artifactPath(base, entry.path), resolve(path));
  return tokens ? { ...entry, tokens: tokens(utf8(bytes)) } : entry;
}

export function tokenMetrics(original, view) {
  assert.ok(Number.isSafeInteger(original) && original > 0 && Number.isSafeInteger(view) && view > 0);
  return { reductionTokens: 1 - view / original, floor40Passed: view * 10 <= original * 6,
    target70Passed: view * 10 <= original * 3, target90Passed: view * 10 <= original };
}

export function validateTiming(render) {
  assert.equal(render.samples.length, 11, "Retain all eleven cold/warm samples");
  assert.ok(render.samples.every(value => Number.isFinite(value) && value >= 0));
  assert.equal(render.cold, render.samples[0]);
  assert.deepEqual(render.warmSamples, render.samples.slice(1));
  const warm = render.warmSamples.toSorted((a, b) => a - b);
  assert.equal(render.warmMedian, (warm[4] + warm[5]) / 2);
  assert.equal(render.gateBudget, Math.max(...render.samples));
  assert.equal(render.worstObserved, render.gateBudget);
}

function frozenState() {
  assert.equal(git("status", "--porcelain"), "", "Qualification requires a completely clean runtime checkout");
  const freezeBytes = readFileSync(join(root, FREEZE_PATH)), designBytes = readFileSync(join(root, DESIGN_PATH));
  const freeze = JSON.parse(freezeBytes), design = JSON.parse(designBytes);
  assert.equal(freeze.frozenCodecSha, FREEZE);
  assert.equal(design.frozenCodecSha, FREEZE);
  assert.equal(freeze.holdoutDesignedAtFreeze, false);
  assert.equal(freeze.modelRequestsAtFreeze, 0);
  assert.equal(hash(designBytes), DESIGN_HASH, "Independent workload design changed");
  assert.equal(design.designRevision, 2);
  assert.equal(hash(readFileSync(join(root, design.supersedes.record))), design.supersedes.sha256, "Superseded pre-observation proposal changed");
  const questionBytes = readFileSync(join(root, QUESTION_PATH)), campaignBytes = readFileSync(join(root, CAMPAIGN_PATH));
  for (const value of [design, JSON.parse(questionBytes), JSON.parse(campaignBytes)]) assert.equal(value.campaignId, CAMPAIGN);
  assert.deepEqual(freezeBytes, execFileSync("git", ["-C", root, "show", "504f910fae62af8df7916756a1c3d3d1682b8005:" + FREEZE_PATH]),
    "Original pre-holdout source freeze changed");
  assert.ok(Date.parse(design.designedAt) > Date.parse(freeze.recordedAt), "Design must follow the source freeze");
  assert.deepEqual(design.cases, ["cart", "dispatch"]);
  assert.equal(git("diff", FREEZE, "HEAD", "--", "src", "package.json", "package-lock.json", "scripts/build.mjs"), "",
    "Frozen production, decoder or build inputs changed");
  for (const [path, expected] of Object.entries(freeze.sourceHashes)) {
    assert.equal(hash(readFileSync(join(root, path))), expected, "Frozen source changed: " + path);
    assert.equal(hash(execFileSync("git", ["-C", root, "show", `${FREEZE}:${path}`])), expected);
  }
  for (const path of CAPTURE_DEPENDENCIES)
    assert.deepEqual(readFileSync(join(root, path)), execFileSync("git", ["-C", root, "show", `${FREEZE}:${path}`]), "Pinned capture dependency changed");
  assert.equal(hash(readFileSync(join(root, "scripts/kubectl-pods-json-judge.py"))), design.frozenJudgeSha256, "Frozen judge changed");
  const paths = [...Object.keys(freeze.sourceHashes), ...CAPTURE_DEPENDENCIES, FREEZE_PATH, DESIGN_PATH, design.supersedes.record, QUESTION_PATH, CAMPAIGN_PATH,
    "scripts/kubectl-pods-json-v2-k3-r2-capture.py", "scripts/kubectl-pods-json-v2-k3-r2-benchmark.mjs",
    "scripts/kubectl-pods-json-v2-k3-r2-native.py", "scripts/kubectl-pods-json-v2-k3-r2-native.mjs",
    "scripts/kubectl-pods-json-v2-k3-r2-capture-test.py", "scripts/kubectl-pods-json-v2-k3-r2-benchmark-test.mjs",
    "docs/benchmark/kubectl-pods-json-v2-k3-r2-design.md", "docs/benchmark/kubectl-pods-json-v2-k3-r2-protocol.md"];
  const sourceHashes = Object.fromEntries([...new Set(paths)].sort().map(path => {
    const bytes = readFileSync(join(root, path));
    assert.deepEqual(execFileSync("git", ["-C", root, "show", `HEAD:${path}`]), bytes, "Uncommitted source: " + path);
    return [path, hash(bytes)];
  }));
  return { candidateSha: git("rev-parse", "HEAD"), candidateTree: git("rev-parse", "HEAD^{tree}"),
    campaignId: CAMPAIGN, questionProtocolSha256: hash(questionBytes), campaignRecordSha256: hash(campaignBytes),
    sourceHashes, frozenCodecSha: FREEZE, frozenSourceHashes: freeze.sourceHashes, unchangedFromFreeze: true,
    freezeRecord: { path: FREEZE_PATH, sha256: hash(freezeBytes) },
    holdoutRecord: { path: DESIGN_PATH, sha256: hash(designBytes) }, design };
}

export function validateProvenance(provenance, state) {
  assert.equal(provenance.schema, "hugr-lean/kubectl-pods-json-v2-k3-r2-provenance/1");
  assert.equal(provenance.campaignId, CAMPAIGN);
  assert.equal(provenance.questionProtocolSha256, state.questionProtocolSha256);
  assert.equal(provenance.campaignRecordSha256, state.campaignRecordSha256);
  assert.equal(provenance.candidateSha, state.candidateSha);
  assert.equal(provenance.frozenCodecSha, FREEZE);
  assert.equal(provenance.unchangedFromFreeze, true);
  assert.deepEqual(provenance.frozenSourceHashes, state.frozenSourceHashes);
  assert.deepEqual(provenance.freezeRecord, state.freezeRecord);
  assert.deepEqual(provenance.holdoutRecord, state.holdoutRecord);
  assert.equal(provenance.captureDesignSha256, state.holdoutRecord.sha256);
  assert.deepEqual(provenance.cases, ["cart", "dispatch"]);
  assert.equal(provenance.holdoutId, "dispatch");
  assert.equal(provenance.holdoutDesignedAtFreeze, false);
  assert.equal(provenance.designedAt, state.design.designedAt);
  assert.ok(Date.parse(provenance.captureStartedAt) >= Date.parse(provenance.designedAt));
  assert.equal(provenance.captureSourceSha256, state.sourceHashes["scripts/kubectl-pods-json-v2-k3-r2-capture.py"]);
  assert.equal(provenance.nativeValidatorSourceSha256, state.sourceHashes["scripts/kubectl-pods-json-v2-k3-r2-native.py"]);
  assert.deepEqual(provenance.captureDependencySourceHashes, Object.fromEntries(CAPTURE_DEPENDENCIES.map(path => [path, state.sourceHashes[path]])));
  assert.equal(provenance.modelRequests, 0);
  assert.ok(["v1.32.2", "v1.37.0"].includes(provenance.kubectl.clientVersion.gitVersion));
}

export function validateReceipt(receipt, stdout, stderr, argv) {
  assert.equal(receipt.exitCode, 0, "Native observation failed");
  assert.equal(receipt.stdoutBytes, stdout.length);
  assert.equal(receipt.stdoutSha256, hash(stdout));
  assert.equal(receipt.stderrBytes, stderr.length);
  assert.equal(receipt.stderrSha256, hash(stderr));
  assert.deepEqual(receipt.argv.slice(1), argv, "Native argv changed");
  assert.ok(Number.isFinite(receipt.elapsedMs) && receipt.elapsedMs >= 0);
}

function nativeRecords(captures, id, base, tokens, provenance, state) {
  const native = join(captures, id, "pods.json"), warning = join(captures, id, "warnings.txt");
  const output = { original: record(native, base, tokens), warnings: record(warning, base, tokens),
    sourceReceipt: record(native + ".receipt.json", base), warningsReceipt: record(warning + ".receipt.json", base),
    originalStderr: record(native + ".stderr", base), warningsStderr: record(warning + ".stderr", base),
    captureValidation: record(join(captures, id, "capture-validation.json"), base) };
  output.firstExposure = record(join(captures, id, "first-exposure.json"), base);
  for (const [key, filename] of [["baselinePods", "baseline-pods.json"], ["ownerBaseline", "owner-baseline.json"],
    ["ownerTruth", "owner-truth.json"], ["eventsTruth", "events-truth.json"]]) {
    output[key] = record(join(captures, id, filename), base);
    output[key + "Receipt"] = record(join(captures, id, filename + ".receipt.json"), base);
    output[key + "Stderr"] = record(join(captures, id, filename + ".stderr"), base);
  }
  validateNativeRecords(output, id, base, provenance, state);
  return output;
}

export function validateFirstExposure(exposure, validation, original, provenance, state) {
  assert.equal(exposure.schema, "hugr-lean/kubectl-v2-r2-first-capture/1");
  assert.equal(exposure.campaignId, CAMPAIGN);
  assert.equal(exposure.setupQueriesBeforeFixedObservation, true);
  assert.equal(exposure.candidateSha, state.candidateSha, "First exposure belongs to another candidate");
  assert.equal(provenance.candidateSha, state.candidateSha, "Capture provenance belongs to another candidate");
  assert.equal(exposure.originalSha256, hash(original)); assert.equal(exposure.frozenCodecSha, FREEZE);
  assert.equal(exposure.captureDesignSha256, DESIGN_HASH); assert.equal(exposure.rendererExecutedByCapture, false);
  assert.equal(exposure.modelRequests, 0); assert.equal(exposure.observedAt, validation.observedAt);
  assert.equal(provenance.designedAt, state.design.designedAt, "Capture design time differs from the frozen design");
  const instant = value => {
    assert.equal(typeof value, "string", "Capture chronology requires explicit timestamp strings");
    assert.ok(/(?:Z|[+-]\d{2}:\d{2})$/u.test(value), "Capture chronology requires a timezone");
    const milliseconds = Date.parse(value);
    assert.ok(Number.isFinite(milliseconds), "Capture chronology requires finite timestamps");
    return milliseconds;
  };
  const designedAt = instant(state.design.designedAt), startedAt = instant(provenance.captureStartedAt);
  const observedAt = instant(exposure.observedAt);
  assert.ok(startedAt >= designedAt, "Capture predates the independent frozen design");
  assert.ok(observedAt >= startedAt, "First exposure predates the native capture");
}

export function validateNativeRecords(row, id, base, provenance, state) {
  const original = checkedRecord(row.original, base), warnings = checkedRecord(row.warnings, base);
  validateReceipt(JSON.parse(checkedRecord(row.sourceReceipt, base)), original, checkedRecord(row.originalStderr, base),
    ["get", "pods", "-n", id, "-l", "app=" + id, "-o", "json"]);
  validateReceipt(JSON.parse(checkedRecord(row.warningsReceipt, base)), warnings, checkedRecord(row.warningsStderr, base),
    ["events", "-n", id, "--types=Warning"]);
  const validation = JSON.parse(checkedRecord(row.captureValidation, base));
  assert.equal(validation.schema, "hugr-lean/kubectl-pods-json-capture/1");
  assert.equal(validation.expectedConditionsVerified, true);
  assert.equal(validation.clientVersion, provenance.kubectl.clientVersion.gitVersion);
  const document = JSON.parse(utf8(original)), expected = validation.expected;
  assert.equal(document.items.length, expected.observedPods);
  const unready = document.items.filter(pod => pod.status.conditions.find(c => c.type === "Ready")?.status === "False");
  assert.deepEqual(unready.map(pod => pod.metadata.name).sort(), expected.expectedUnreadyPods);
  assert.ok(document.items.every(pod => pod.metadata.namespace === id));
  assert.ok(["cart", "dispatch"].includes(id));
  assert.equal(validation.campaignId, CAMPAIGN);
  assert.equal(validation.ownershipVerified, true); assert.equal(validation.frozenJudgeCompatible, true);
  assert.equal(validation.retainedWarningVerified, true); assert.equal(validation.sameDeploymentRolloutVerified, true);
  const exposure = JSON.parse(checkedRecord(row.firstExposure, base));
  validateFirstExposure(exposure, validation, original, provenance, state);
  assert.equal(exposure.caseId, id); assert.equal(exposure.independentHoldout, id === "dispatch");
  const buffers = {};
  for (const [key, argv] of [
    ["baselinePods", ["get", "pods", "-n", id, "-l", "app=" + id, "-o", "json"]],
    ["ownerBaseline", ["get", "deployments,replicasets", "-n", id, "-l", "app=" + id, "-o", "json"]],
    ["ownerTruth", ["get", "deployments,replicasets", "-n", id, "-l", "app=" + id, "-o", "json"]],
    ["eventsTruth", ["get", "events", "-n", id, "-o", "json"]]]) {
    const bytes = checkedRecord(row[key], base);
    validateReceipt(JSON.parse(checkedRecord(row[key + "Receipt"], base)), bytes, checkedRecord(row[key + "Stderr"], base), argv);
    buffers[key] = JSON.parse(utf8(bytes));
  }
  const rule = id === "cart" ? state.design.control : state.design.holdout;
  const proof = validateRollout(document, buffers.baselinePods, buffers.ownerBaseline, buffers.ownerTruth, expected, rule);
  assert.deepEqual(validation.rolloutProof, proof, "Declared rollout proof differs from native owners");
  const recovered = document.items.find(pod => pod.metadata.name === expected.nowReadyWithOldWarning);
  assert.ok(buffers.eventsTruth.items.some(event => event.type === "Warning" && event.involvedObject?.uid === recovered.metadata.uid),
    "Recovered pod's historical Warning is absent from native events");
  assert.ok(utf8(warnings).includes(expected.nowReadyWithOldWarning));
  return { original, warnings, document };
}

export function validateCandidate(source, candidate) {
  const document = JSON.parse(source), spans = indexSpans(source);
  assert.equal(candidate.selfContained, true);
  assert.equal(candidate.originalSha256, hash(source));
  assert.ok(candidate.text.includes(HINT), "Actual installed recovery instruction missing");
  verifyV2Truth(document, candidate);
  for (const evidence of candidate.evidence) verifyEvidence(source, document, evidence, spans);
  for (const shared of candidate.shared) for (const evidence of shared.sources) {
    verifyEvidence(source, document, evidence, spans);
    assert.equal(evidence.text, shared.text);
  }
}

function recover(view, raw, base) {
  const receipts = [];
  for (const [transport, text] of [["lf", view], ["crlf", view.replaceAll("\n", "\r\n")]]) {
    const bytes = execFileSync(process.execPath, [join(root, "dist/cli/index.js"), "recover", "kubectl-pods-json-v2"], {
      cwd: base, input: Buffer.from(text), maxBuffer: 2 * 1024 * 1024, timeout: 30_000, stdio: ["pipe", "pipe", "pipe"] });
    assert.deepEqual(bytes, raw, "Separate stdin-only decoder must recover every original byte");
    receipts.push({ transport, bytes: bytes.length, sha256: hash(bytes), byteExact: true });
  }
  return receipts;
}

function measure(captures, output, tokens, state) {
  assert.equal(dirname(captures), dirname(output), "Keep captures and measurements beside one another in a client proof directory");
  assert.ok(!existsSync(output), "Preserve prior attempts; use a fresh measurement directory");
  mkdirSync(output, { recursive: true, mode: 0o700 });
  const provenanceRecord = record(join(captures, "provenance.json"), output);
  const provenance = JSON.parse(checkedRecord(provenanceRecord, output));
  validateProvenance(provenance, state);
  const cases = readdirSync(captures, { withFileTypes: true }).filter(entry => entry.isDirectory()
    && existsSync(join(captures, entry.name, "pods.json"))).map(entry => entry.name).sort();
  assert.deepEqual(cases, ["cart", "dispatch"], "Use the predeclared control and new workload exactly once");
  const inputs = cases.map(id => {
    const records = nativeRecords(captures, id, output, tokens, provenance, state);
    const raw = checkedRecord(records.original, output), source = utf8(raw), timings = [];
    let candidate;
    for (let attempt = 0; attempt < 11; attempt++) {
      const started = performance.now(), current = prototypeKubectlPodsJsonV2(source);
      timings.push(performance.now() - started);
      if (attempt === 0) candidate = current;
      else assert.equal(current?.text, candidate?.text, "Nondeterministic frozen renderer");
    }
    const row = { id, admitted: Boolean(candidate), ...records, floor40Passed: false, target70Passed: false, target90Passed: false,
      cohort: (id === "cart" ? state.design.control : state.design.holdout).cohort, sameDeploymentRolloutVerified: true,
      answerQualityTiming: "NOT_RUN_FOR_THIS_VIEW", activation: false };
    if (candidate) {
      validateCandidate(source, candidate);
      const observations = recover(candidate.text, raw, output);
      const viewPath = join(output, id + ".view.txt"), evidencePath = join(output, id + ".evidence.json");
      writeFileSync(viewPath, candidate.text, { mode: 0o600 }); save(evidencePath, candidate);
      const view = record(viewPath, output, tokens), warm = timings.slice(1).toSorted((a, b) => a - b);
      Object.assign(row, { view, ...tokenMetrics(records.original.tokens, view.tokens),
        evidence: { ...record(evidencePath, output), sourceSpansAndPointersVerified: true,
          witnessCount: candidate.evidence.length, sharedCount: candidate.shared.length },
        recovery: { independentCli: true, selfContained: true, instructionIncluded: true,
          originalAccessByDecoder: false, command: HINT, observations },
        renderLatencyMs: { samples: timings, cold: timings[0], warmSamples: timings.slice(1),
          warmMedian: (warm[4] + warm[5]) / 2, gateBudget: Math.max(...timings), worstObserved: Math.max(...timings),
          scope: "Pure renderer and internal recovery; excludes native command, module/process startup and external decoder" } });
      validateTiming(row.renderLatencyMs);
    }
    console.log(JSON.stringify({ id, admitted: row.admitted, nativeTokens: row.original.tokens,
      viewTokens: row.view?.tokens, reductionTokens: row.reductionTokens, floor40Passed: row.floor40Passed, target70Passed: row.target70Passed }));
    return row;
  });
  const { design, ...provenanceState } = state;
  assert.deepEqual(frozenState(), state, "Runtime changed during measurement");
  save(join(output, "metrics.json"), { schema: SCHEMA, ...provenanceState, artifactPathBase: "metrics-directory",
    workingTreeDirty: false, captureProvenance: { ...provenanceRecord, value: provenance }, tokenizer: TOKENIZER,
    admissionFloor: 0.4, productTarget: [0.7, 0.9], allFloor40Passed: inputs.every(row => row.floor40Passed),
    allTarget70Passed: inputs.every(row => row.target70Passed), measuredAt: new Date().toISOString(),
    modelRequests: 0, activation: false, K3: "NOT_QUALIFIED", inputs });
}

function verify(metricsPath, tokens, state) {
  const bytes = readFileSync(metricsPath), report = JSON.parse(bytes), base = dirname(metricsPath);
  assert.equal(report.schema, SCHEMA); assert.equal(report.artifactPathBase, "metrics-directory");
  for (const key of ["candidateSha", "candidateTree", "campaignId", "questionProtocolSha256", "campaignRecordSha256",
    "sourceHashes", "frozenCodecSha", "frozenSourceHashes", "unchangedFromFreeze", "freezeRecord", "holdoutRecord"])
    assert.deepEqual(report[key], state[key], "Recorded source identity differs: " + key);
  assert.equal(report.workingTreeDirty, false); assert.deepEqual(report.tokenizer, TOKENIZER);
  const provenance = JSON.parse(checkedRecord(report.captureProvenance, base));
  assert.deepEqual(provenance, report.captureProvenance.value); validateProvenance(provenance, state);
  assert.deepEqual(report.inputs.map(row => row.id).sort(), ["cart", "dispatch"]);
  for (const row of report.inputs) {
    assert.equal(row.admitted, true, "Unadmitted views cannot enter model qualification");
    const { original, warnings } = validateNativeRecords(row, row.id, base, provenance, state);
    const source = utf8(original), candidate = prototypeKubectlPodsJsonV2(source);
    assert.ok(candidate); validateCandidate(source, candidate);
    assert.equal(candidate.text, utf8(checkedRecord(row.view, base)), "Fresh replay changed the model-visible view");
    assert.deepEqual(JSON.parse(checkedRecord(row.evidence, base)), candidate, "Evidence sidecar changed");
    assert.deepEqual(recover(candidate.text, original, base), row.recovery.observations);
    assert.equal(row.original.tokens, tokens(source)); assert.equal(row.view.tokens, tokens(candidate.text));
    assert.equal(row.warnings.tokens, tokens(utf8(warnings)));
    const expected = tokenMetrics(row.original.tokens, row.view.tokens);
    for (const key of Object.keys(expected)) assert.equal(row[key], expected[key], "Token claim differs: " + key);
    assert.equal(row.cohort, (row.id === "cart" ? state.design.control : state.design.holdout).cohort);
    assert.equal(row.sameDeploymentRolloutVerified, true);
    validateTiming(row.renderLatencyMs);
  }
  assert.equal(report.allFloor40Passed, report.inputs.every(row => row.floor40Passed));
  assert.equal(report.allTarget70Passed, report.inputs.every(row => row.target70Passed));
  assert.deepEqual(frozenState(), state, "Runtime changed during verification");
  console.log(JSON.stringify({ schema: "hugr-lean/kubectl-pods-json-v2-k3-r2-input-verification/1", candidateSha: state.candidateSha,
    campaignId: CAMPAIGN, questionProtocolSha256: state.questionProtocolSha256, campaignRecordSha256: state.campaignRecordSha256,
    metricsSha256: hash(bytes), sourceHashes: state.sourceHashes, inputs: report.inputs.map(row => ({ id: row.id,
      originalSha256: row.original.sha256, viewSha256: row.view.sha256, warningsSha256: row.warnings.sha256,
      freshReplay: true, independentRecovery: true, sourceEvidenceVerified: true, sameDeploymentRolloutVerified: true })) }));
}

function main() {
  const args = process.argv.slice(2), verifying = args[0] === "--verify";
  assert.equal(args.length, 3, "Usage: CAPTURES OUTPUT TOKENIZER_DEPS | --verify METRICS TOKENIZER_DEPS");
  const dependencies = resolve(args[2]), load = createRequire(join(dependencies, "package.json"));
  assert.equal(JSON.parse(readFileSync(join(dirname(load.resolve(TOKENIZER.package)), "package.json"))).version, TOKENIZER.version);
  const encoding = load(TOKENIZER.package).get_encoding(TOKENIZER.encoding);
  try {
    const tokens = text => encoding.encode(text, [], []).length, state = frozenState();
    if (verifying) verify(resolve(args[1]), tokens, state);
    else measure(resolve(args[0]), resolve(args[1]), tokens, state);
  } finally { encoding.free(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
