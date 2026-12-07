// Independently admit capture provenance without using setup facts as answer evidence.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const PRODUCER = { commit: "0988c0c220d909d40643632ef875c4a568a0f089", tag: "v0.2.8",
  archive: "f679151efe8761f7716b945112b1a0aa0c1ad54a089a2eb52d9c5cfe52dd85bd",
  binary: "cb7d22ccc14dbf48e5a5635b6ae9dddda75aca8fcf865ba83774e987cb697332" };
export function validateNativeCorpus(manifest, files, { contractSHA256, systems, contractFixedAt, sourceTree, nodeRuntime }) {
  const read = file => { assert(files.has(file), `Missing native provenance: ${file}`); return JSON.parse(files.get(file)); };
  const meta = manifest.metadata, captured = read("native/capture.json"), supervision = read("capture-supervision.json"), runtime = read("runtime-identity.json");
  const source = read("ci/source-identity.json"), ci = read("ci/ci-run.json"), artifact = read("ci/artifact.json"), index = read("ci/index.json");
  assert.equal(meta.contractSHA256, contractSHA256); assert.equal(meta.currentContractSHA256, systems.current); assert.equal(meta.explicitContractSHA256, systems.explicit);
  assert.equal(meta.contractFixedAt, contractFixedAt); assert.equal(meta.nativeProducerModified, false); assert.equal(meta.modelCallsForConstruction, 0);
  assert.equal(meta.contractAndReducerTunedFromCorpus, false); assert.equal(meta.captureStartedAt, captured.startedAt); assert.equal(meta.captureEndedAt, captured.endedAt);
  const times = [meta.contractFixedAt, meta.captureStartedAt, meta.captureEndedAt, meta.oracleConstructedAt].map(Date.parse);
  assert(times.every((value, index) => Number.isFinite(value) && (!index || value >= times[index - 1])), "Frozen contract must precede native capture and oracle construction");
  assert.equal(meta.captureCommit, source.head); assert.equal(meta.workflowSHA, source.workflowSHA); assert.equal(source.head, source.workflowSHA);
  assert.equal(source.sourceTree, sourceTree); assert.equal(source.modelCalls, 0); assert.equal(source.runID, meta.runID); assert.equal(source.runAttempt, "1");
  assert.equal(ci.head_sha, source.head); assert.equal(ci.id, Number(source.runID)); assert.equal(ci.run_attempt, 1); assert.equal(ci.event, "push");
  assert.equal(ci.status, "completed"); assert.equal(ci.conclusion, "success"); assert.equal(ci.path, ".github/workflows/response-contract-capture.yml");
  assert.equal(artifact.workflow_run.id, ci.id); assert.equal(artifact.workflow_run.head_sha, source.head);
  assert.equal(artifact.digest, "sha256:" + index.sha256); assert.equal(index.sha256, hash(files.get("ci/artifact.zip")));
  assert.equal(index.bytes, files.get("ci/artifact.zip").length); assert.equal(artifact.size_in_bytes, index.bytes);
  const retained = [...manifest.cases.flatMap(entry => [entry.requestFile, entry.rpcFile, entry.textFile, entry.requestFile.replace(/\.request\.json$/, ".send.jsonl")]),
    "native/capture.json", "capture-supervision.json", "runtime-identity.json"];
  assert.equal(new Set(index.files.map(entry => entry.file)).size, index.files.length);
  for (const file of retained) {
    const record = index.files.find(entry => entry.file === "corpus/" + file); assert(record, `Missing native CI artifact member: ${file}`);
    assert.equal(record.sha256, hash(files.get(file)), `Native evidence differs from retained CI index: ${file}`); assert.equal(record.bytes, files.get(file).length);
  }
  assert.equal(captured.schema, "contract-v11-native-capture-1"); assert.equal(captured.contractSHA256, contractSHA256); assert.deepEqual(captured.contractVariants, systems);
  assert.equal(captured.platform, "linux"); assert.equal(captured.failure, null); assert.equal(captured.cleanupProved, true);
  assert.equal(captured.producer.commit, PRODUCER.commit); assert.equal(captured.producer.tag, PRODUCER.tag);
  assert.equal(captured.producer.archiveSha256, PRODUCER.archive); assert.equal(captured.producer.binarySha256, PRODUCER.binary); assert.equal(captured.producer.actualSHA256, PRODUCER.binary);
  assert.equal(runtime.producerBinarySHA256, PRODUCER.binary); assert.equal(runtime.producerArchiveSHA256, PRODUCER.archive);
  assert.equal(runtime.node, nodeRuntime.version); assert.equal(runtime.nodeExecutableSHA256, nodeRuntime.executableSHA256);
  assert.equal(runtime.frozenContractSHA256, contractSHA256); assert(runtime.platform.startsWith("Linux-"));
  assert.equal(captured.processes.length, 2); assert.equal(new Set(captured.processes.map(item => item.endpoint)).size, 2);
  for (const process of captured.processes) {
    assert.equal(process.exit.code, 0); assert.equal(process.exit.signal, null); assert.deepEqual(process.forcedSignals, []);
    assert.equal(process.spawnError, null); assert.equal(process.unparsedTailBytes, 0); assert.equal(process.streamClosed, true);
  }
  assert.equal(supervision.schema, "contract-v11-native-supervision-1"); assert.equal(supervision.failure, null); assert.equal(supervision.qualified, true); assert.equal(supervision.cleanupProved, true);
  assert.equal(supervision.nativeDriver.returncode, 0); assert.equal(supervision.nativeDriver.cleanup.groupGone, true);
  assert.equal(supervision.nativeDriver.cleanup.qualified, true); assert.deepEqual(supervision.nativeDriver.cleanup.signals, []);
  assert.equal(supervision.brokers.length, 2); assert.equal(new Set(supervision.brokers.map(broker => broker.clusterID)).size, 2);
  for (const broker of supervision.brokers) {
    assert.equal(broker.cleanup.qualified, true); assert.equal(broker.cleanup.groupGone, true); assert.deepEqual(broker.cleanup.signals, ["SIGTERM"]);
    assert([0, 143, -15].includes(broker.cleanup.returncode));
  }
  assert.deepEqual(meta.oracleInputs, manifest.cases.flatMap(entry => [entry.requestFile, entry.rpcFile, entry.textFile]));
  for (const entry of manifest.cases) {
    const request = read(entry.requestFile), rpc = read(entry.rpcFile), sent = read(entry.requestFile.replace(/\.request\.json$/, ".send.jsonl"));
    assert.equal(sent.method, "tools/call"); assert.deepEqual(sent.params, request); assert.equal(sent.id, rpc.id);
    const calls = captured.processes.flatMap(process => process.calls).filter(call => call.label === entry.id);
    assert.equal(calls.length, 1); assert.equal(calls[0].id, sent.id); assert.equal(calls[0].producerAliveAfterResult, true);
  }
  return { captureCommit: source.head, runID: source.runID, artifactSHA256: index.sha256, nativeProducerSHA256: PRODUCER.binary,
    contractPrecedesCapture: true, capturesMatchArchiveIndex: true, cleanupProved: true, modelCallsForConstruction: 0 };
}
