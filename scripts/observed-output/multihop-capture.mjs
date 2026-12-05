// W0 only: drive the unmodified, pinned kafka-mcp producer over its native stdio MCP transport.
// Setup and four observations stay separate. This is not a server, reducer, or runtime collector.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { resolve } from "node:path";

const binary = resolve(process.env.KAFKA_MCP_BIN ?? "../kafka-w0-runtime/kafka-mcp");
const broker = process.env.MULTIHOP_BOOTSTRAP ?? "127.0.0.1:19092";
const output = resolve(process.env.MULTIHOP_OUTPUT ?? "fixtures/observed-output/multihop/native");
const prefix = process.env.MULTIHOP_TOPIC_PREFIX ?? `lean-w0-mh-${Date.now()}`;
assert.match(broker, /^127\.0\.0\.1:\d+$/, "Only the disposable loopback broker is permitted");
assert.match(prefix, /^lean-w0-mh-[A-Za-z0-9-]+$/, "Keep all writes inside this capture's topic namespace");
await mkdir(output, { recursive: true });
assert.equal((await readdir(output)).length, 0, "Choose a new output directory; do not overwrite a capture");
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const config = { clusters: { "w0-local": { brokers: [broker] } }, endpoints: {
  "w0-multihop": { cluster: "w0-local", read_only: false, description: "Disposable W0 qualification only" },
} };
await writeFile(`${output}/kafka-mcp.json`, `${JSON.stringify(config, null, 2)}\n`);
const child = spawn(binary, ["--endpoint", "w0-multihop"], { stdio: ["pipe", "pipe", "pipe"],
  env: { ...process.env, CONFIG_FILE: `${output}/kafka-mcp.json`, LOG_LEVEL: "info", LOG_PRETTY: "false" } });
const waiting = new Map();
const requests = [], responses = [], nativeLogs = [];
let nextId = 0, producerExit;
child.stderr.on("data", bytes => nativeLogs.push(bytes));
child.on("error", error => { for (const pending of waiting.values()) pending.reject(error); });
const exited = new Promise(resolveExit => child.on("exit", (code, signal) => {
  producerExit = { code, signal };
  for (const pending of waiting.values()) pending.reject(new Error(`Producer exited: ${code}/${signal}`));
  resolveExit();
}));
createInterface({ input: child.stdout, crlfDelay: Infinity }).on("line", line => {
  responses.push(`${line}\n`);
  let packet;
  try { packet = JSON.parse(line); } catch (error) {
    for (const pending of waiting.values()) pending.reject(error);
    return;
  }
  const pending = waiting.get(packet.id);
  if (!pending) return;
  waiting.delete(packet.id);
  clearTimeout(pending.timer);
  pending.resolve({ packet, wire: `${line}\n` });
});
function request(method, params) {
  const packet = { jsonrpc: "2.0", id: ++nextId, method, params };
  const wire = `${JSON.stringify(packet)}\n`;
  requests.push(wire);
  return new Promise((resolveRequest, reject) => {
    const timer = setTimeout(() => {
      waiting.delete(packet.id);
      reject(new Error(`No response to ${method} in 45 seconds`));
    }, 45_000);
    waiting.set(packet.id, { resolve: resolveRequest, reject, timer });
    child.stdin.write(wire);
  });
}
function notify(method) {
  const wire = `${JSON.stringify({ jsonrpc: "2.0", method })}\n`;
  requests.push(wire); child.stdin.write(wire);
}
const tools = [];
async function call(name, args, label, expectedFailed = 0) {
  const response = await request("tools/call", { name, arguments: args });
  await writeFile(`${output}/${label}.request.json`, `${JSON.stringify({ name, arguments: args }, null, 2)}\n`);
  await writeFile(`${output}/${label}.rpc.json`, response.wire);
  assert.equal(response.packet.error, undefined, `${label}: JSON-RPC failure`);
  const packet = response.packet.result;
  assert.equal(packet.isError ?? false, false, `${label}: native MCP failure`);
  assert.equal(packet.content.length, 1, `${label}: requires one producer text block`);
  assert.equal(packet.content[0].type, "text", `${label}: requires native mutable text`);
  const text = packet.content[0].text;
  await writeFile(`${output}/${label}.txt`, text);
  const batch = JSON.parse(text);
  assert.equal(batch.results.length, args.items.length);
  assert.equal(batch.failed, expectedFailed);
  assert.equal(batch.succeeded + batch.failed, args.items.length);
  assert.equal(batch.atomic, false);
  for (let index = 0; index < batch.results.length; index++) assert.equal(batch.results[index].index, index);
  if (packet.structuredContent !== undefined) assert.deepEqual(packet.structuredContent, batch);
  const entry = { label, tool: name, jsonrpcId: response.packet.id, requestedItems: args.items.length,
    succeeded: batch.succeeded, failed: batch.failed, applied: batch.applied,
    nativeTextBlocks: 1, textBytes: Buffer.byteLength(text), textSha256: hash(text),
    rpcBytes: Buffer.byteLength(response.wire), rpcSha256: hash(response.wire) };
  tools.push(entry);
  return batch;
}
const topic = suffix => `${prefix}-${suffix}`;
const names = ["source-a", "source-b", "stage", "versions", "fanout-a", "fanout-b", "equal-a", "equal-b", "preview"];
const payload = version => JSON.stringify({ event: "order-42", version, status: "accepted", currency: "EUR",
  amount: "125.00", detail: "Qualification data only. Repeated business fields stay exact; distinct Kafka occurrences stay distinct.",
  unicode: "café 🚦", optional: null, tags: ["fixture", "not-production"] });
const item = (source, offset, destination) => ({ source_topic: topic(source), source_partition: 0,
  source_offset: offset, destination_topic: topic(destination) });
let failure;
try {
  const initialized = await request("initialize", { protocolVersion: "2024-11-05", capabilities: {},
    clientInfo: { name: "hugr-lean-w0-multihop", version: "1" } });
  assert.equal(initialized.packet.error, undefined);
  await writeFile(`${output}/initialize.rpc.json`, initialized.wire);
  notify("notifications/initialized");
  await call("create_topic", { confirm: true, items: names.map(name => ({ topic: topic(name), partitions: 1,
    replication_factor: 1, configs: { "retention.ms": "3600000" } })) }, "setup-create");
  const seeds = Array.from({ length: 12 }, (_, offset) => ({ topic: topic("source-a"), partition: 0,
    key: "order-42", value: payload(offset === 9 ? 2 : 1), headers: { purpose: "w0-qualification" } }));
  seeds.push({ topic: topic("source-b"), partition: 0, key: "order-42", value: payload(1),
    headers: { purpose: "w0-qualification" } });
  await call("produce_message", { confirm: true, items: seeds }, "setup-seed");
  await call("copy_message", { confirm: true,
    items: Array.from({ length: 12 }, (_, offset) => item("source-a", offset, "stage")) }, "setup-first-hop");
  await call("copy_message", { confirm: true,
    items: Array.from({ length: 12 }, (_, offset) => item("stage", offset, "versions")) }, "case-1-versions");
  await call("copy_message", { confirm: true, items: [item("stage", 0, "fanout-a"),
    item("stage", 0, "missing-destination"), item("stage", 0, "fanout-b")] }, "case-2-partial-fanout", 1);
  await call("copy_message", { confirm: true, items: [item("source-a", 0, "equal-a"),
    item("source-b", 0, "equal-b"), item("source-a", 1, "equal-b"), item("source-b", 0, "equal-a")] },
  "case-3-unrelated-equal");
  await call("copy_message", { confirm: false, items: [item("source-a", 9, "preview")] }, "case-4-no-gain");
} catch (error) { failure = error; }
finally {
  child.stdin.end();
  const grace = setTimeout(() => child.kill("SIGTERM"), 3_000);
  await exited; clearTimeout(grace);
  await writeFile(`${output}/producer.stderr.log`, Buffer.concat(nativeLogs));
  await writeFile(`${output}/requests.jsonl`, requests.join(""));
  if (failure) await writeFile(`${output}/failed-run.stdout.jsonl`, responses.join(""));
  // The per-call .rpc.json files contain unchanged native responses, not assembled receipts.
  await writeFile(`${output}/capture.json`, `${JSON.stringify({ capturedAt: new Date().toISOString(),
    leanBase: "4be5942f1283781c70131cb5cc98d11be97e695c", producerCommit: "0988c0c220d909d40643632ef875c4a568a0f089",
    binary, binarySha256: hash(await readFile(binary)), broker, prefix, node: process.version,
    platform: process.platform, arch: process.arch, producerExit, tools,
    toolCalls: requests.filter(line => JSON.parse(line).method === "tools/call").length,
    responseLines: responses.length, failure: failure?.message ?? null }, null, 2)}\n`);
}
if (failure) throw failure;
console.log(JSON.stringify({ output, toolCalls: tools.length, cases: tools.filter(entry => entry.label.startsWith("case-")) }, null, 2));
