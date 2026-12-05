#!/usr/bin/env node
// Qualification client only: invokes the unmodified native MCP producer once per request.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { StringDecoder } from "node:string_decoder";
import { createAfterHook } from "../../dist/opencode/index.js";

const [binary, config, destination] = process.argv.slice(2);
assert.ok(binary && config && destination, "usage: kafka-capture.mjs BINARY CONFIG NEW_OUTPUT_DIRECTORY");
const directory = path.resolve(destination);
await mkdir(directory, { recursive: false });
const client = { name: "hugr-lean-w0-kafka", version: "1" };
const child = spawn(path.resolve(binary), ["--endpoint", "w0"], {
  env: { ...process.env, CONFIG_FILE: path.resolve(config) }, stdio: ["pipe", "pipe", "pipe"],
});
const pending = new Map();
const decoder = new StringDecoder("utf8");
let sequence = 0, fragment = "", writes = Promise.resolve(), closed = false;
const record = (file, bytes) => { writes = writes.then(() => appendFile(path.join(directory, file), bytes)); };
child.stderr.on("data", bytes => record("producer-stderr.log", bytes));
child.stdout.on("data", bytes => {
  record("producer-stdout.jsonl", bytes);
  fragment += decoder.write(bytes);
  let end;
  while ((end = fragment.indexOf("\n")) !== -1) {
    const line = fragment.slice(0, end + 1); fragment = fragment.slice(end + 1);
    try {
      const packet = JSON.parse(line), item = pending.get(packet.id);
      if (item) { pending.delete(packet.id); clearTimeout(item.timer); item.resolve({ packet, line }); }
    } catch (error) { for (const item of pending.values()) item.reject(error); }
  }
});
const exit = new Promise((resolve, reject) => {
  child.once("error", reject);
  child.once("close", (code, signal) => {
    closed = true;
    fragment += decoder.end();
    for (const item of pending.values()) { clearTimeout(item.timer); item.reject(new Error(`Producer closed: ${code}/${signal}`)); }
    resolve({ code, signal });
  });
});
async function request(method, params) {
  const id = ++sequence, line = JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n";
  const response = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`MCP request ${id} ${method} timed out`)); }, 30000);
    pending.set(id, { resolve, reject, timer });
  });
  record("client-stdin.jsonl", line); child.stdin.write(line);
  const observed = await response;
  assert.equal(observed.packet.error, undefined, `JSON-RPC failure for ${method}`);
  return observed;
}
async function call(name, args, label) {
  const observed = await request("tools/call", { name, arguments: args });
  if (label) {
    await writeFile(path.join(directory, `${label}.response.json`), observed.line);
    await writeFile(path.join(directory, `${label}.arguments.json`), JSON.stringify(args, null, 2) + "\n");
  }
  assert.notEqual(observed.packet.result.isError, true, `Tool failure ${name}: ${observed.line}`);
  return observed.packet.result;
}
function output(result) {
  assert.equal(result.content.length, 1, "One native text block required for selected cases");
  assert.equal(result.content[0].type, "text");
  const parsed = JSON.parse(result.content[0].text);
  assert.deepEqual(result.structuredContent, parsed, "SDK's structured/text values differ");
  return parsed;
}
const topics = {
  difference: "lean-w0-kafka-difference", identities: "lean-w0-kafka-identities",
  limited: "lean-w0-kafka-limited", noGain: "lean-w0-kafka-no-gain",
};
const manifest = { producer: "denizgursoy/kafka-mcp", commit: "0988c0c220d909d40643632ef875c4a568a0f089",
  binarySha256: createHash("sha256").update(await readFile(binary)).digest("hex"), client,
  transport: "stdio MCP newline JSON-RPC", sourceUnit: "partition", cases: [] };
try {
  const initialized = await request("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: client });
  await writeFile(path.join(directory, "initialize.response.json"), initialized.line);
  manifest.serverInfo = initialized.packet.result.serverInfo;
  assert.equal(manifest.serverInfo.version, "0.2.8");
  const notification = JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n";
  record("client-stdin.jsonl", notification); child.stdin.write(notification);
  const tools = await request("tools/list", {});
  const schema = tools.packet.result.tools.find(tool => tool.name === "search_messages");
  assert.ok(schema);
  await writeFile(path.join(directory, "search_messages.tool.json"), JSON.stringify(schema, null, 2) + "\n");
  const created = output(await call("create_topic", { items: Object.values(topics).map(topic => ({
    topic, partitions: topic === topics.noGain ? 1 : 3, replication_factor: 1,
  })), confirm: true }, "setup-create"));
  assert.equal(created.failed, 0); assert.equal(created.succeeded, 4);
  const common = { event_id: "evt-w0-1042", service: "billing-worker", status: "accepted", currency: "USD", amount: "125.00",
    note: "Qualification data only — αβ 🚀; preserve a literal \\n and \"quotes\"." };
  const produce = async (topic, partition, value) => {
    const written = output(await call("produce_message", { items: [{ topic, partition, key: "evt-w0", value }], confirm: true }));
    assert.equal(written.failed, 0); assert.equal(written.applied, 1);
    return written.results[0].result.written_offset;
  };
  for (let offset = 0; offset < 3; offset++) for (let partition = 0; partition < 3; partition++) {
    assert.equal(await produce(topics.difference, partition, JSON.stringify({ ...common,
      status: partition === 1 && offset === 2 ? "rejected" : "accepted" })), offset);
  }
  for (let offset = 0; offset < 2; offset++) for (const partition of [0, 1]) {
    assert.equal(await produce(topics.identities, partition, "identical payload — same event, separate occurrence"), offset);
  }
  for (let offset = 0; offset < 2; offset++) for (let partition = 0; partition < 3; partition++) {
    assert.equal(await produce(topics.limited, partition, JSON.stringify(common)), offset);
  }
  const defaults = { direction: "oldest_first", max_matches: 100, max_messages_scanned: 100,
    max_value_bytes: 4096, timeout_seconds: 10 };
  const cases = [
    ["difference", { topic: topics.difference, ...defaults }],
    ["identities", { topic: topics.identities, ...defaults }],
    ["limited", { topic: topics.limited, ...defaults, direction: "newest_first", max_matches: 2 }],
    ["no-gain", { topic: topics.noGain, ...defaults }],
  ];
  const hook = createAfterHook({ mode: "lossless", automatic: true, raw: false });
  const measureBaseline = process.env.HUGR_W0_SKIP_HOOK_BASELINE !== "1";
  for (const [label, args] of cases) {
    const result = await call("search_messages", args, label), parsed = output(result);
    const text = result.content[0].text;
    await writeFile(path.join(directory, `${label}.text.json`), text);
    if (measureBaseline) {
      const baseline = structuredClone(result);
      await hook({ tool: "kafka_search_messages", args }, baseline);
      assert.deepEqual(baseline, result, "Current lossless Lean baseline unexpectedly differs from native compact JSON");
    }
    manifest.cases.push({ name: label, textBytes: Buffer.byteLength(text),
      textSha256: createHash("sha256").update(text).digest("hex"),
      baseline: measureBaseline ? "native=current Lean lossless; byte-identical text" : "not measured; native capture only",
      matchCount: parsed.match_count, scannedMessages: parsed.scanned_messages, complete: parsed.complete, stoppedReason: parsed.stopped_reason });
  }
  // Existing task-level workflow; counts/examples are not a preservation-equivalent replacement.
  await call("search_messages", { topic: topics.difference, ...defaults, group_by: "return value.status;" }, "native-grouped-status");
  child.stdin.end();
  const ended = await exit;
  assert.equal(ended.code, 0); assert.equal(ended.signal, null); assert.equal(fragment, "");
  manifest.process = ended; manifest.requestCount = sequence;
  await writes;
  await writeFile(path.join(directory, "capture-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  process.stdout.write(JSON.stringify(manifest, null, 2) + "\n");
} finally {
  if (!closed) { child.stdin.end(); child.kill("SIGTERM"); }
  await writes;
}
