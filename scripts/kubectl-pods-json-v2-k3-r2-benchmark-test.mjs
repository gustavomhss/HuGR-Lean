// Offline adversarial controls. Synthetic objects never count as native holdout observations.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { prototypeKubectlPodsJsonV2 } from "../src/profiles/kubectl-pods-json-v2.ts";
import { artifactPath, checkedRecord, FREEZE, CAMPAIGN, tokenMetrics, validateCandidate, validateProvenance,
  validateReceipt, validateTiming, validateFirstExposure, validateNativeRecords } from "./kubectl-pods-json-v2-k3-r2-benchmark.mjs";
import { validateRollout } from "./kubectl-pods-json-v2-k3-r2-native.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const hash = data => createHash("sha256").update(data).digest("hex");
const synthetic = () => ({ apiVersion: "v1", kind: "List", items: Array.from({ length: 6 }, (_, i) => ({
  apiVersion: "v1", kind: "Pod", metadata: { namespace: "test", name: `sample-${i}`, uid: `pod-${i}`,
    labels: { app: "sample" }, ownerReferences: [{ apiVersion: "apps/v1", kind: "ReplicaSet", name: "sample", uid: "rs-one", controller: true }] },
  spec: { nodeName: "node-a", serviceAccountName: "default", restartPolicy: "Always",
    containers: ["app", "metrics"].map(name => ({ name, image: "registry.invalid/test:v1", imagePullPolicy: "IfNotPresent",
      command: ["sleep", "3600"], env: [{ name: "WORKFLOW", value: "phase-a\nphase-b" }],
      resources: { limits: { memory: "32Mi" }, requests: { memory: "4Mi" } } })) },
  status: { phase: "Running", conditions: [{ type: "Ready", status: i < 2 ? "False" : "True" }],
    containerStatuses: ["app", "metrics"].map(name => ({ name, ready: i >= 2 || name === "metrics", restartCount: 0,
      image: "registry.invalid/test:v1", imageID: "registry.invalid/test@sha256:" + "a".repeat(64), started: true,
      state: { running: { startedAt: "2026-12-07T00:00:00Z" } }, lastState: {} })) }
})) });

test("native stdout, separate stderr and unchanged argv form one receipt", () => {
  const stdout = Buffer.from("{\"items\":[]}\n"), stderr = Buffer.from("Warning: native warning\n");
  const argv = ["get", "pods", "-n", "cart", "-l", "app=cart", "-o", "json"];
  const receipt = { exitCode: 0, stdoutBytes: stdout.length, stdoutSha256: hash(stdout),
    stderrBytes: stderr.length, stderrSha256: hash(stderr), elapsedMs: 2, argv: ["/pinned/kubectl", ...argv] };
  assert.doesNotThrow(() => validateReceipt(receipt, stdout, stderr, argv));
  assert.throws(() => validateReceipt({ ...receipt, exitCode: 1 }, stdout, stderr, argv), /failed/u);
  assert.throws(() => validateReceipt(receipt, stdout, Buffer.alloc(0), argv));
  assert.throws(() => validateReceipt({ ...receipt, argv: [...receipt.argv, "--request-timeout=9s"] }, stdout, stderr, argv), /argv changed/u);
  assert.throws(() => validateReceipt(receipt, Buffer.from("partial"), stderr, argv));
  const changed = Buffer.from(stdout); changed[2] ^= 1;
  assert.throws(() => validateReceipt(receipt, changed, stderr, argv));
});

test("artifact paths survive relocation and refuse escape or changed bytes", () => {
  const area = mkdtempSync(join(tmpdir(), "lean-v2-artifact-"));
  try {
    const output = join(area, "measurements"), captures = join(area, "captures");
    mkdirSync(output); mkdirSync(captures);
    const bytes = Buffer.from("native\r\n"), path = join(captures, "pods.json");
    writeFileSync(path, bytes);
    const entry = { path: "../captures/pods.json", bytes: bytes.length, sha256: hash(bytes) };
    assert.deepEqual(checkedRecord(entry, output), bytes);
    assert.throws(() => artifactPath(output, path), /portable/u);
    assert.throws(() => artifactPath(output, "../../elsewhere"), /escapes/u);
    assert.throws(() => artifactPath(output, "..\\captures\\pods.json"), /portable/u);
    writeFileSync(path, "native\n");
    assert.throws(() => checkedRecord(entry, output), /changed/u);
  } finally { rmSync(area, { recursive: true, force: true }); }
});

test("40 percent floor and 70/90 percent targets remain separate", () => {
  assert.deepEqual(tokenMetrics(1000, 600), { reductionTokens: 0.4, floor40Passed: true, target70Passed: false, target90Passed: false });
  assert.equal(tokenMetrics(1000, 601).floor40Passed, false);
  assert.equal(tokenMetrics(1000, 300).target70Passed, true);
  assert.equal(tokenMetrics(1000, 301).target70Passed, false);
  assert.equal(tokenMetrics(1000, 100).target90Passed, true);
  assert.throws(() => tokenMetrics(0, 1));
});

test("render budget includes cold worst sample and ten warm samples", () => {
  const samples = [500, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const render = { samples, cold: 500, warmSamples: samples.slice(1), warmMedian: 5.5, gateBudget: 500, worstObserved: 500 };
  assert.doesNotThrow(() => validateTiming(render));
  assert.throws(() => validateTiming({ ...render, gateBudget: 5.5 }));
  assert.throws(() => validateTiming({ ...render, samples: samples.slice(1) }), /eleven/u);
  assert.throws(() => validateTiming({ ...render, samples: [NaN, ...samples.slice(1)] }));
});

test("visible recovery instruction and exact original ownership are required", () => {
  const source = JSON.stringify(synthetic(), null, 4) + "\n", candidate = prototypeKubectlPodsJsonV2(source);
  assert.ok(candidate); assert.doesNotThrow(() => validateCandidate(source, candidate));
  assert.throws(() => validateCandidate(source, { ...candidate, text: candidate.text.replace("hugr-lean recover", "removed") }), /instruction/u);
  const corrupted = structuredClone(candidate);
  const witness = corrupted.evidence.find(evidence => evidence.pointer.includes("/items/0/status/containerStatuses/0/ready"));
  assert.ok(witness);
  witness.pointer = witness.pointer.replace("/items/0/", "/items/1/");
  assert.throws(() => validateCandidate(source, corrupted), /belongs to another|original|Pointer/u);
});

const design = JSON.parse(readFileSync(join(root, "docs/benchmark/kubectl-pods-json-v2-k3-r2-holdout.json")));
const fixture = id => JSON.parse(execFileSync("python3", ["-B", "scripts/kubectl-pods-json-v2-k3-r2-capture-test.py", "--fixture", id],
  { cwd: root, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }));
const validate = value => validateRollout(value.document, value.baseline, value.ownersBefore, value.ownersAfter, value.expected, value.rule);

test("both cases prove distinct old/new ReplicaSets under one unchanged Deployment UID", () => {
  for (const id of ["cart", "dispatch"]) {
    const proof = validate(fixture(id));
    assert.notEqual(proof.oldReplicaSetUid, proof.newReplicaSetUid);
    assert.ok(proof.newRevision > proof.oldRevision && proof.observedOldPods > 0);
    assert.equal(proof.observedNewPods, 1);
  }
});

test("rollout claims cannot substitute a foreign owner, reused UID, revision, hash or old pod", () => {
  const original = fixture("dispatch");
  const changes = [
    value => { value.ownersAfter.items.at(-1).metadata.ownerReferences[0].uid = "foreign-deployment"; },
    value => { value.ownersAfter.items.at(-1).metadata.uid = value.ownersAfter.items[1].metadata.uid; },
    value => { value.ownersAfter.items.at(-1).metadata.annotations["deployment.kubernetes.io/revision"] = "1"; },
    value => { value.document.items.at(-1).metadata.ownerReferences[0].uid = "foreign-rs"; },
    value => { value.document.items[0].metadata.uid = "replaced-baseline-pod"; },
    value => { value.document.items.at(-1).metadata.labels["pod-template-hash"] = "unknown"; },
    value => { value.baseline.items[0].status.conditions[0].status = "False"; },
    value => { value.ownersAfter.items.at(-1).spec.template.spec.containers[0].image = "unchanged-or-other-image"; },
    value => { value.expected.readinessPod = value.expected.baselineGroups.gateway[0]; },
  ];
  for (const change of changes) {
    const value = structuredClone(original); change(value); assert.throws(() => validate(value));
  }
});

test("frozen successful-init limitation is retained without relabeling native status", () => {
  const value = fixture("dispatch"); value.document.items.at(-1).status.initContainerStatuses[0].ready = false;
  assert.throws(() => validate(value), /Frozen judge/u);
});

test("r2 provenance binds campaign, question, capture helper and new workload", () => {
  const state = { candidateSha: "candidate", frozenSourceHashes: { codec: "fixed" },
    questionProtocolSha256: "question-hash", campaignRecordSha256: "campaign-hash",
    freezeRecord: { path: "freeze", sha256: "freeze-hash" }, holdoutRecord: { path: "design", sha256: "design-hash" },
    design, sourceHashes: { "scripts/kubectl-pods-json-v2-k3-r2-capture.py": "capture",
      "scripts/kubectl-pods-json-v2-k3-r2-native.py": "native-check",
      "scripts/kubectl-pods-json-capture.py": "legacy-json", "scripts/kubectl-pods-capture.py": "legacy-base" } };
  const provenance = { schema: "hugr-lean/kubectl-pods-json-v2-k3-r2-provenance/1", campaignId: CAMPAIGN,
    questionProtocolSha256: state.questionProtocolSha256, campaignRecordSha256: state.campaignRecordSha256,
    candidateSha: "candidate", frozenCodecSha: FREEZE, unchangedFromFreeze: true, frozenSourceHashes: state.frozenSourceHashes,
    freezeRecord: state.freezeRecord, holdoutRecord: state.holdoutRecord, captureDesignSha256: "design-hash",
    cases: ["cart", "dispatch"], holdoutId: "dispatch", holdoutDesignedAtFreeze: false,
    designedAt: design.designedAt, captureStartedAt: "2026-12-07T14:10:00Z", captureSourceSha256: "capture",
    nativeValidatorSourceSha256: "native-check", modelRequests: 0, kubectl: { clientVersion: { gitVersion: "v1.37.0" } },
    captureDependencySourceHashes: { "scripts/kubectl-pods-json-capture.py": "legacy-json", "scripts/kubectl-pods-capture.py": "legacy-base" } };
  assert.doesNotThrow(() => validateProvenance(provenance, state));
  for (const changed of [{ cases: ["cart", "inventory"] }, { campaignId: "old-campaign" },
    { questionProtocolSha256: "different" }, { campaignRecordSha256: "different" }, { nativeValidatorSourceSha256: "different" },
    { captureDesignSha256: "other" }, { frozenCodecSha: "other" }, { captureStartedAt: "1900-01-01T00:00:00Z" }])
    assert.throws(() => validateProvenance({ ...provenance, ...changed }, state));
});

test("first fixed observation binds the active design, exact candidate and chronology", () => {
  const original = Buffer.from("offline synthetic observation\n"), state = { candidateSha: "a".repeat(40), design };
  const provenance = { candidateSha: state.candidateSha, designedAt: design.designedAt, captureStartedAt: "2026-12-07T14:10:00Z" };
  const exposure = { schema: "hugr-lean/kubectl-v2-r2-first-capture/1", campaignId: CAMPAIGN,
    setupQueriesBeforeFixedObservation: true, candidateSha: state.candidateSha, observedAt: "2026-12-07T14:10:01Z",
    frozenCodecSha: FREEZE, originalSha256: hash(original),
    captureDesignSha256: "dcf803d60b07b8a161f1d26522b5f73f8233d4ef86e8801df3d80cb1c7394db6",
    rendererExecutedByCapture: false, modelRequests: 0 };
  const check = (value = exposure, capture = provenance) => validateFirstExposure(value, { observedAt: value.observedAt }, original, capture, state);
  assert.doesNotThrow(() => check());
  for (const changed of [{ candidateSha: "0".repeat(40) }, { observedAt: "1900-01-01T00:00:00Z" },
    { observedAt: "2026-12-07T14:09:59Z" }, { observedAt: "bad-dateZ" }, { observedAt: "2026-12-07T14:10:01" },
    { campaignId: "old-campaign" }, { captureDesignSha256: design.supersedes.sha256 }])
    assert.throws(() => check({ ...exposure, ...changed }));
  assert.throws(() => check(exposure, { ...provenance, candidateSha: "0".repeat(40) }));
  assert.throws(() => check(exposure, { ...provenance, captureStartedAt: "1900-01-01T00:00:00Z" }));
});

test("native records reprove rollout instead of trusting declared true flags", () => {
  const directory = mkdtempSync(join(tmpdir(), "lean-r2-native-")), base = join(directory, "measurements"); mkdirSync(base);
  try {
    const f = fixture("dispatch"), state = { candidateSha: "a".repeat(40), design };
    const provenance = { candidateSha: state.candidateSha, designedAt: design.designedAt,
      captureStartedAt: "2026-12-07T14:10:00Z", kubectl: { clientVersion: { gitVersion: "v1.37.0" } } };
    const file = (name, value) => {
      const bytes = Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value)); writeFileSync(join(base, name), bytes);
      return { path: name, bytes: bytes.length, sha256: hash(bytes) };
    };
    const receipt = (bytes, argv) => ({ exitCode: 0, stdoutBytes: bytes.length, stdoutSha256: hash(bytes),
      stderrBytes: 0, stderrSha256: hash(Buffer.alloc(0)), argv: ["/pinned/kubectl", ...argv], elapsedMs: 1 });
    const original = Buffer.from(JSON.stringify(f.document)), warnings = Buffer.from("Warning " + f.expected.nowReadyWithOldWarning + "\n");
    const validation = { schema: "hugr-lean/kubectl-pods-json-capture/1", campaignId: CAMPAIGN,
      expectedConditionsVerified: true, sameDeploymentRolloutVerified: true, ownershipVerified: true,
      frozenJudgeCompatible: true, retainedWarningVerified: true, rolloutProof: validate(f),
      clientVersion: "v1.37.0", expected: f.expected, observedAt: "2026-12-07T14:10:01Z" };
    const exposure = { schema: "hugr-lean/kubectl-v2-r2-first-capture/1", campaignId: CAMPAIGN,
      caseId: "dispatch", independentHoldout: true, setupQueriesBeforeFixedObservation: true, candidateSha: state.candidateSha,
      observedAt: validation.observedAt, originalSha256: hash(original), frozenCodecSha: FREEZE,
      captureDesignSha256: "dcf803d60b07b8a161f1d26522b5f73f8233d4ef86e8801df3d80cb1c7394db6",
      rendererExecutedByCapture: false, modelRequests: 0 };
    const row = { original: file("pods.json", original), warnings: file("warnings.txt", warnings),
      originalStderr: file("pods.stderr", Buffer.alloc(0)), warningsStderr: file("warnings.stderr", Buffer.alloc(0)),
      sourceReceipt: file("pods.receipt.json", receipt(original, ["get", "pods", "-n", "dispatch", "-l", "app=dispatch", "-o", "json"])),
      warningsReceipt: file("warnings.receipt.json", receipt(warnings, ["events", "-n", "dispatch", "--types=Warning"])),
      captureValidation: file("validation.json", validation), firstExposure: file("exposure.json", exposure) };
    const add = (key, value, argv) => {
      const bytes = Buffer.from(JSON.stringify(value)); row[key] = file(key + ".json", bytes);
      row[key + "Receipt"] = file(key + ".receipt.json", receipt(bytes, argv));
      row[key + "Stderr"] = file(key + ".stderr", Buffer.alloc(0));
    };
    const ownerArgv = ["get", "deployments,replicasets", "-n", "dispatch", "-l", "app=dispatch", "-o", "json"];
    add("baselinePods", f.baseline, ["get", "pods", "-n", "dispatch", "-l", "app=dispatch", "-o", "json"]);
    add("ownerBaseline", f.ownersBefore, ownerArgv); add("ownerTruth", f.ownersAfter, ownerArgv);
    add("eventsTruth", f.events, ["get", "events", "-n", "dispatch", "-o", "json"]);
    const check = () => validateNativeRecords(row, "dispatch", base, provenance, state);
    assert.doesNotThrow(check);
    const forged = structuredClone(f.ownersAfter); forged.items.at(-1).metadata.ownerReferences[0].uid = "foreign-deployment";
    add("ownerTruth", forged, ownerArgv); assert.throws(check);
    add("ownerTruth", f.ownersAfter, ownerArgv);
    row.firstExposure = file("exposure.json", { ...exposure, candidateSha: "0".repeat(40) });
    assert.throws(check, /another candidate/u);
    row.firstExposure = file("exposure.json", exposure);
    add("eventsTruth", { kind: "EventList", items: [] }, ["get", "events", "-n", "dispatch", "-o", "json"]);
    assert.throws(check, /historical Warning/u);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
