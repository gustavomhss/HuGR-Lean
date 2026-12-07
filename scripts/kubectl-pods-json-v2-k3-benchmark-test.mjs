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
import { artifactPath, checkedRecord, FREEZE, tokenMetrics, validateCandidate, validateProvenance,
  validateReceipt, validateTiming, validateFirstExposure, validateNativeRecords } from "./kubectl-pods-json-v2-k3-benchmark.mjs";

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

test("provenance cannot substitute exposed fulfillment or a different freeze", () => {
  const state = { candidateSha: "candidate", frozenSourceHashes: { codec: "fixed" },
    freezeRecord: { path: "freeze", sha256: "freeze-hash" }, holdoutRecord: { path: "design", sha256: "design-hash" },
    design: { designedAt: "2026-12-07T12:07:54Z" }, sourceHashes: { "scripts/kubectl-pods-json-v2-capture.py": "capture",
      "scripts/kubectl-pods-json-capture.py": "legacy-json", "scripts/kubectl-pods-capture.py": "legacy-base" } };
  const provenance = { schema: "hugr-lean/kubectl-pods-json-v2-provenance/1", candidateSha: "candidate", frozenCodecSha: FREEZE,
    unchangedFromFreeze: true, frozenSourceHashes: state.frozenSourceHashes, freezeRecord: state.freezeRecord,
    holdoutRecord: state.holdoutRecord, captureDesignSha256: "design-hash", cases: ["cart", "inventory"], holdoutId: "inventory",
    holdoutDesignedAtFreeze: false, designedAt: state.design.designedAt, captureStartedAt: "2026-12-07T13:00:00Z",
    captureSourceSha256: "capture", modelRequests: 0, kubectl: { clientVersion: { gitVersion: "v1.37.0" } } };
  provenance.captureDependencySourceHashes = { "scripts/kubectl-pods-json-capture.py": "legacy-json", "scripts/kubectl-pods-capture.py": "legacy-base" };
  assert.doesNotThrow(() => validateProvenance(provenance, state));
  assert.throws(() => validateProvenance({ ...provenance, cases: ["cart", "fulfillment"] }, state));
  assert.throws(() => validateProvenance({ ...provenance, captureDesignSha256: "other" }, state));
  assert.throws(() => validateProvenance({ ...provenance, captureStartedAt: "2026-12-06T00:00:00Z" }, state));
  assert.throws(() => validateProvenance({ ...provenance, frozenCodecSha: "other" }, state));
});

test("first exposure binds exact candidate and ordered finite design/capture times", () => {
  const original = Buffer.from("synthetic offline observation\n");
  const state = { candidateSha: "a".repeat(40), design: { designedAt: "2026-12-07T12:07:54Z" } };
  const provenance = { candidateSha: state.candidateSha, designedAt: state.design.designedAt,
    captureStartedAt: "2026-12-07T13:00:00+00:00" };
  const exposure = { schema: "hugr-lean/kubectl-v2-first-capture/1", candidateSha: state.candidateSha,
    observedAt: "2026-12-07T13:00:01+00:00", frozenCodecSha: FREEZE, originalSha256: hash(original),
    captureDesignSha256: "db62ffdd095542498e656c603619fadd684e346dad4dd736292e014b92994151",
    rendererExecutedByCapture: false, modelRequests: 0 };
  const check = (current = exposure, recorded = provenance, validation = { observedAt: current.observedAt }) =>
    validateFirstExposure(current, validation, original, recorded, state);
  assert.doesNotThrow(() => check());
  assert.throws(() => check({ ...exposure, candidateSha: "0".repeat(40) }), /another candidate/u);
  assert.throws(() => check(exposure, { ...provenance, candidateSha: "0".repeat(40) }), /another candidate/u);
  assert.throws(() => check({ ...exposure, observedAt: "1900-01-01T00:00:00Z" }), /predates/u);
  assert.throws(() => check({ ...exposure, observedAt: "2026-12-07T12:59:59Z" }), /predates the native capture/u);
  assert.throws(() => check(exposure, { ...provenance, captureStartedAt: "1900-01-01T00:00:00Z" }), /predates the independent frozen design/u);
  assert.throws(() => check({ ...exposure, observedAt: "not-a-dateZ" }), /finite/u);
  assert.throws(() => check(exposure, { ...provenance, captureStartedAt: "invalidZ" }), /finite/u);
  assert.throws(() => check({ ...exposure, observedAt: "2026-12-07T13:00:01" }), /timezone/u);
  assert.throws(() => check(exposure, provenance, { observedAt: "2026-12-07T13:00:02Z" }));
  assert.doesNotThrow(() => check({ ...exposure, observedAt: provenance.captureStartedAt }));
});

test("native inventory verification rejects matching but false exposure metadata", () => {
  const directory = mkdtempSync(join(tmpdir(), "lean-v2-exposure-")), base = join(directory, "measurements");
  mkdirSync(base);
  try {
    const state = { candidateSha: "a".repeat(40), design: { designedAt: "2026-12-07T12:07:54Z" } };
    const provenance = { candidateSha: state.candidateSha, designedAt: state.design.designedAt,
      captureStartedAt: "2026-12-07T13:00:00Z", kubectl: { clientVersion: { gitVersion: "v1.37.0" } } };
    const pods = Array.from({ length: 10 }, (_, i) => ({ metadata: { namespace: "inventory", name: `pod-${i}` },
      status: { conditions: [{ type: "Ready", status: i < 2 ? "False" : "True" }] } }));
    const original = Buffer.from(JSON.stringify({ kind: "PodList", items: pods })), warnings = Buffer.from("Warning\n");
    const file = (name, value) => {
      const bytes = Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value));
      writeFileSync(join(base, name), bytes);
      return { path: name, bytes: bytes.length, sha256: hash(bytes) };
    };
    const receipt = (bytes, argv) => ({ exitCode: 0, stdoutBytes: bytes.length, stdoutSha256: hash(bytes),
      stderrBytes: 0, stderrSha256: hash(Buffer.alloc(0)), argv: ["/pinned/kubectl", ...argv], elapsedMs: 1 });
    const validation = { schema: "hugr-lean/kubectl-pods-json-capture/1", expectedConditionsVerified: true,
      clientVersion: "v1.37.0", expected: { observedPods: 10, expectedUnreadyPods: ["pod-0", "pod-1"] },
      observedAt: "2026-12-07T13:00:01Z" };
    const exposure = { schema: "hugr-lean/kubectl-v2-first-capture/1", candidateSha: state.candidateSha,
      observedAt: validation.observedAt, originalSha256: hash(original), frozenCodecSha: FREEZE,
      captureDesignSha256: "db62ffdd095542498e656c603619fadd684e346dad4dd736292e014b92994151",
      rendererExecutedByCapture: false, modelRequests: 0 };
    const row = { original: file("pods.json", original), warnings: file("warnings.txt", warnings),
      originalStderr: file("pods.stderr", Buffer.alloc(0)), warningsStderr: file("warnings.stderr", Buffer.alloc(0)),
      sourceReceipt: file("pods.receipt.json", receipt(original, ["get", "pods", "-n", "inventory", "-l", "app=inventory", "-o", "json"])),
      warningsReceipt: file("warnings.receipt.json", receipt(warnings, ["events", "-n", "inventory", "--types=Warning"])),
      captureValidation: file("validation.json", validation), firstExposure: file("exposure.json", exposure) };
    const check = () => validateNativeRecords(row, "inventory", base, provenance, state);
    assert.doesNotThrow(check);
    row.firstExposure = file("exposure.json", { ...exposure, candidateSha: "0".repeat(40) });
    assert.throws(check, /another candidate/u);
    row.firstExposure = file("exposure.json", { ...exposure, observedAt: "1900-01-01T00:00:00Z" });
    row.captureValidation = file("validation.json", { ...validation, observedAt: "1900-01-01T00:00:00Z" });
    assert.throws(check, /predates the native capture/u);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("inventory manifest follows the premeasurement design without running a cluster", () => {
  const script = ["import importlib.util,json,sys", "from pathlib import Path", "sys.dont_write_bytecode=True",
    "p=Path('scripts/kubectl-pods-json-v2-capture.py')",
    "s=importlib.util.spec_from_file_location('offline_capture_control',p)",
    "m=importlib.util.module_from_spec(s);s.loader.exec_module(m)",
    "design=json.loads(Path(m.DESIGN_PATH).read_text())", "print(json.dumps(m.inventory_deployment(design)))"].join("\n");
  const manifest = JSON.parse(execFileSync("python3", ["-"], { cwd: root, input: script, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }));
  const design = JSON.parse(readFileSync(join(root, "docs/benchmark/kubectl-pods-json-v2-k3-holdout.json")));
  assert.equal(manifest.spec.replicas, 8);
  assert.deepEqual(manifest.spec.strategy.rollingUpdate, { maxUnavailable: 0, maxSurge: 2 });
  const pod = manifest.spec.template.spec;
  assert.deepEqual(pod.containers.map(c => c.name), design.holdout.containers);
  assert.deepEqual(pod.initContainers.map(c => c.name), design.holdout.initContainers);
  assert.deepEqual(pod.containers[0].readinessProbe.exec.command, ["test", "-f", "/state/ready"]);
  assert.equal(pod.containers[0].env[1].value, "reserve\nreconcile");
  assert.deepEqual(pod.volumes, [{ name: "state", emptyDir: {} }]);
  assert.deepEqual(pod.initContainers[0].command, ["sh", "-c", "touch /state/ready"]);
});
