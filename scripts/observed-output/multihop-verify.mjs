// Independent W0 fixture/oracle checks plus the existing offline lossless hook baseline.
// This does not prove an installed host or a prospective reducer.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { withRecovery } from "../with-recovery.mjs";
import { createAfterHook } from "../../dist/opencode/index.js";
import { filterAutomatic } from "../../dist/core/automatic.js";

const root = new URL("../../fixtures/observed-output/multihop/", import.meta.url);
const oracle = JSON.parse(await readFile(new URL("oracle.json", root), "utf8"));
const load = async name => readFile(new URL(`native/${name}`, root), "utf8");
const hash = value => createHash("sha256").update(value).digest("hex");
const address = result => [result.source_cluster, result.source_topic, result.source_partition, result.source_offset];
const destination = result => [result.destination_cluster, result.destination_topic, result.written_partition, result.written_offset];
const topic = suffix => `${oracle.topicPrefix}-${suffix}`;
const captures = new Map(), baseline = [];
for (const entry of oracle.cases) {
  const text = await load(`${entry.id}.txt`);
  assert.equal(Buffer.byteLength(text), entry.textBytes);
  assert.equal(hash(text), entry.sha256, `${entry.id}: the frozen native bytes changed`);
  const batch = JSON.parse(text), expected = entry.expected;
  const response = JSON.parse(await load(`${entry.id}.rpc.json`)).result;
  const request = JSON.parse(await load(`${entry.id}.request.json`));
  assert.deepEqual(Object.keys(response), ["content", "structuredContent"]);
  assert.equal(response.content.length, 1);
  assert.equal(response.content[0].text, text);
  assert.deepEqual(response.structuredContent, batch);
  assert.equal(batch.results.length, expected.resultCount);
  for (const field of ["succeeded", "failed", "applied", "atomic"]) assert.equal(batch[field], expected[field]);
  for (const [index, operation] of batch.results.entries()) {
    assert.equal(operation.index, index, "Operation identity and occurrence order are independent of payload equality");
    assert.equal(Object.hasOwn(operation, "result"), !Object.hasOwn(operation, "error"));
    if (operation.result) {
      const result = operation.result;
      assert.equal(result.source_cluster, oracle.producerClusterLabel);
      assert.equal(result.destination_cluster, oracle.producerClusterLabel);
      assert.equal(result.message.truncated, false);
      assert.equal(result.message.value_bytes, Buffer.byteLength(result.message.value));
      assert.equal(result.message.partition, result.source_partition);
      assert.equal(result.message.offset, result.source_offset);
    }
  }
  const before = structuredClone(response), calls = [];
  const input = { tool: "w0_multihop_copy_message", args: request.arguments };
  await createAfterHook({ mode: "lossless", automatic: true, raw: false })(input, response);
  assert.deepEqual(response, before, "Storage refusal must preserve the packet");
  // Compare current eligibility against the pinned observations with the filter enabled.
  await withRecovery(options => createAfterHook({ ...options, mode: "lossless", automatic: true }, { automaticFilter: (...args) => {
    const result = filterAutomatic(...args);
    calls.push({ status: result.status, reason: result.reason, ...(result.profile && { profile: result.profile }),
      inputBytes: result.inputBytes, outputBytes: result.outputBytes });
    return result;
  } })(input, response));
  assert.equal(calls.length, 1, "The existing guard admits exactly one producer text block");
  assert.deepEqual(response, before, "The frozen baseline is native/current Lean lossless equality");
  baseline.push({ case: entry.id, eligibleTextBlockCalls: calls.length, currentLean: calls,
    packetUnchanged: true, structuredContentUnchanged: true });
  captures.set(entry.id, batch);
}
const versions = captures.get("case-1-versions"), versionOracle = oracle.cases[0].expected;
assert.deepEqual(versions.results.filter(({ result }) => JSON.parse(result.message.value).version === 2)
  .map(({ index }) => index), versionOracle.version2Indices);
assert.deepEqual(versions.results.filter(({ result }) => JSON.parse(result.message.value).version === 1)
  .map(({ index }) => index), versionOracle.version1Indices);
for (const { index, result } of versions.results) {
  assert.deepEqual(address(result), ["w0-local", topic("stage"), 0, index]);
  assert.deepEqual(destination(result), ["w0-local", topic("versions"), 0, index]);
  assert.equal(result.applied, true);
  const headers = result.message.headers;
  assert.deepEqual([headers["kafka-mcp-copied-from-cluster"], headers["kafka-mcp-copied-from-topic"],
    headers["kafka-mcp-copied-from-partition"], headers["kafka-mcp-copied-from-offset"]],
  ["w0-local", topic("source-a"), "0", String(index)]);
  assert.equal(result.warnings.length, versionOracle.collisionWarningsPerResult);
  assert(result.warnings.every(value => value.includes("was kept and this copy's provenance for it was not recorded")));
  assert.equal(Object.hasOwn(result, "provenance_headers"), false, "All copy headers collided and remained the older headers");
}
const partial = captures.get("case-2-partial-fanout"), partialOracle = oracle.cases[1].expected;
assert.deepEqual(partial.results.filter(item => item.result).map(item => item.index), partialOracle.successfulIndices);
assert.deepEqual(partial.results.filter(item => item.error).map(item => item.index), partialOracle.failedIndices);
for (const [index, name, partition, offset] of partialOracle.destinationReceipts) {
  assert.deepEqual(destination(partial.results[index].result), ["w0-local", name, partition, offset]);
  assert.equal(partial.results[index].result.applied, true);
}
assert.equal(Object.hasOwn(partial.results[1], "result"), false);
assert(partial.results[1].error.includes(partialOracle.failedDestinationName));
assert(partial.results[1].error.includes("does not exist"));
const equal = captures.get("case-3-unrelated-equal"), equalOracle = oracle.cases[2].expected;
for (const [index, source, sourceOffset, dest, writtenOffset] of equalOracle.routes) {
  const result = equal.results[index].result;
  assert.deepEqual(address(result), ["w0-local", topic(source), 0, sourceOffset]);
  assert.deepEqual(destination(result), ["w0-local", topic(dest), 0, writtenOffset]);
  assert.equal(Object.hasOwn(result.message.headers, "kafka-mcp-copied-from-topic"), false);
}
assert.equal(new Set(equal.results.map(({ result }) => JSON.stringify(address(result)))).size, equalOracle.distinctSourceOccurrences);
assert.equal(new Set(equal.results.map(({ result }) => result.message.value)).size, equalOracle.distinctPayloadValues);
const preview = captures.get("case-4-no-gain").results[0].result;
assert.equal(preview.applied, false);
assert.equal(preview.source_offset, 9);
assert.equal(JSON.parse(preview.message.value).version, 2);
assert.equal(preview.written_offset, 0);
assert.equal(preview.written_partition, 0);
assert(preview.note.startsWith("nothing was written."));
const report = { kind: "offline-existing-hook-eligibility-only", nativeHostProof: false,
  leanCommit: "4be5942f1283781c70131cb5cc98d11be97e695c",
  options: { mode: "lossless", automatic: true, raw: false }, cases: baseline };
if (process.argv.includes("--write-baseline")) {
  await writeFile(new URL("current-lean-baseline.json", root), `${JSON.stringify(report, null, 2)}\n`);
} else assert.deepEqual(report, JSON.parse(await readFile(new URL("current-lean-baseline.json", root), "utf8")));
console.log("Four native multi-hop cases verified; existing offline lossless hook admits one text block and preserves each packet.");
