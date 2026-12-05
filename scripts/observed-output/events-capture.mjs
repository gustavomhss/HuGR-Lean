import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startFixture } from "./events-fixture.mjs";

const options = Object.fromEntries(process.argv.slice(2).map(argument => {
  const index = argument.indexOf("=");
  assert.ok(index > 2, "Use --name=value arguments");
  return [argument.slice(2, index), argument.slice(index + 1)];
}));
for (const name of ["producer", "entry", "browser", "ws-package-json", "out", "source-sha"]) {
  assert.ok(options[name], `Missing --${name}`);
}
assert.ok(["upstream", "fork"].includes(options.producer));
const outputDir = path.resolve(options.out);
await mkdir(outputDir, { recursive: true });
const fixture = await startFixture(path.resolve(options["ws-package-json"]));
const producerArgs = [path.resolve(options.entry), "--headless", "--isolated",
  `--executablePath=${path.resolve(options.browser)}`, "--chrome-arg=--no-sandbox",
  "--chrome-arg=--disable-dev-shm-usage", "--no-usage-statistics", "--no-performance-crux"];
if (options.producer === "fork") producerArgs.push("--experimental-page-id-routing");
const producer = spawn(process.execPath, producerArgs, {
  stdio: ["pipe", "pipe", "pipe"],
  env: { ...process.env, CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS: "1", CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS: "1" },
});
const rawStdout = [], rawStderr = [], rawStdin = [], calls = [], pending = new Map();
let nextId = 1, buffer = Buffer.alloc(0), exit;
const exited = new Promise(resolve => producer.once("exit", (code, signal) => {
  exit = { code, signal };
  for (const { reject, timer } of pending.values()) { clearTimeout(timer); reject(new Error(`Producer exited: ${JSON.stringify(exit)}`)); }
  resolve();
}));
producer.once("error", error => {
  for (const { reject, timer } of pending.values()) { clearTimeout(timer); reject(error); }
});
producer.stderr.on("data", bytes => rawStderr.push(bytes));
producer.stdout.on("data", bytes => {
  rawStdout.push(bytes);
  buffer = Buffer.concat([buffer, bytes]);
  for (let end; (end = buffer.indexOf(10)) !== -1;) {
    const line = buffer.subarray(0, end + 1);
    buffer = buffer.subarray(end + 1);
    let packet;
    try { packet = JSON.parse(line.toString("utf8")); }
    catch (error) {
      for (const { reject, timer } of pending.values()) { clearTimeout(timer); reject(error); }
      producer.kill("SIGTERM");
      return;
    }
    const job = pending.get(packet.id);
    if (job) { pending.delete(packet.id); clearTimeout(job.timer); job.resolve({ packet, line }); }
  }
});
function send(packet) {
  const bytes = Buffer.from(`${JSON.stringify(packet)}\n`);
  rawStdin.push(bytes);
  producer.stdin.write(bytes);
}
async function request(method, params, label) {
  const id = nextId++, startedAt = new Date().toISOString();
  const waiting = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timed out: ${label}`)); }, 30000);
    pending.set(id, { resolve, reject, timer });
  });
  send({ jsonrpc: "2.0", id, method, ...(params ? { params } : {}) });
  const { packet, line } = await waiting;
  const receipt = { label, id, method, ...(params ? { params } : {}), startedAt,
    endedAt: new Date().toISOString(), producerPid: producer.pid, producerAliveAfterResult: exit === undefined };
  calls.push(receipt);
  await writeFile(path.join(outputDir, `${label}.rpc.jsonl`), line);
  if (packet.result?.content) {
    const blocks = packet.result.content;
    for (let index = 0; index < blocks.length; index++) {
      if (blocks[index].type === "text") await writeFile(path.join(outputDir, `${label}.text-${index}.txt`), blocks[index].text);
    }
  }
  assert.equal(packet.error, undefined, `${label}: JSON-RPC error`);
  return packet.result;
}
const call = (label, name, args) => request("tools/call", { name, arguments: args }, label);
const text = result => result.content.filter(block => block.type === "text").map(block => block.text).join("\n\n");
const ready = result => { assert.notEqual(result.isError, true, text(result)); return result; };
const pause = () => new Promise(resolve => setTimeout(resolve, 150));
let pageId, failure;
try {
  const initialize = await request("initialize", { protocolVersion: "2024-11-05", capabilities: {},
    clientInfo: { name: "hugr-lean-w0-native-capture", version: "1.0.0" } }, "initialize");
  send({ jsonrpc: "2.0", method: "notifications/initialized" });
  const listed = await request("tools/list", {}, "tools-list");
  const available = new Set(listed.tools.map(tool => tool.name));
  const newPage = ready(await call("open-fixture", "new_page", { url: fixture.url }));
  const match = /(?:^|\n)(\d+): .*\[selected\]/.exec(text(newPage));
  assert.ok(match, `Page identity missing: ${text(newPage)}`);
  pageId = Number(match[1]);
  const evaluate = async (label, expression) => ready(await call(label, "evaluate_script", { pageId, function: expression }));
  if (options.producer === "upstream") {
    assert.equal(available.has("list_websocket_messages"), false);
    await evaluate("http-recovery-setup", "async () => await window.runHttp('recovery')");
    ready(await call("window-1-network", "list_network_requests", { pageId, pageSize: 50, resourceTypes: ["fetch"] }));
    await evaluate("http-pending-setup", "async () => await window.runHttp('pending')");
    ready(await call("window-2-network", "list_network_requests", { pageId, pageSize: 50, resourceTypes: ["fetch"] }));
    await evaluate("http-interrupt-setup", "async () => await window.runHttp('interrupt')");
    await pause();
    ready(await call("window-3-network-interrupted", "list_network_requests", { pageId, pageSize: 50, resourceTypes: ["fetch"] }));
    ready(await call("window-4-network-one-row", "list_network_requests", { pageId, pageSize: 1, pageIdx: 0, resourceTypes: ["fetch"] }));
    await evaluate("http-eventsource-setup", "async () => await window.openEventSource()");
    ready(await call("network-eventsource-scope", "list_network_requests", { pageId, resourceTypes: ["eventsource"] }));
  } else {
    assert.ok(available.has("list_websocket_messages"));
    await evaluate("ws-open-alpha", "async () => await window.openChannel('alpha')");
    const same = JSON.stringify({ kind: "state", source: "alpha", revision: 7, status: "ready", text: "café ☕" });
    const transient = JSON.stringify({ kind: "state", source: "alpha", revision: 7, status: "retry", code: "E_TRANSIENT" });
    await fixture.emit("alpha", [same, same, same, transient, same, same, same]);
    await pause();
    const connections = ready(await call("connections-1", "list_websocket_connections", { pageId }));
    const wsMatch = /wsId=(\d+) \[open\].*label=alpha/.exec(text(connections));
    assert.ok(wsMatch, "Native wsId missing");
    const wsId = Number(wsMatch[1]);
    ready(await call("window-1-ws-recovery", "list_websocket_messages", { pageId, wsId, pageSize: 50 }));
    await evaluate("ws-same-document-navigation", "() => { history.pushState({}, '', '/?phase=second'); return location.href; }");
    await evaluate("ws-open-beta", "async () => await window.openChannel('beta')");
    await fixture.emit("beta", [same]);
    await fixture.emit("alpha", [JSON.stringify({ source: "alpha", sequence: 12 }), JSON.stringify({ source: "alpha", sequence: 11 }), same]);
    await pause();
    ready(await call("window-2-ws-order", "list_websocket_messages", { pageId, wsId, pageSize: 50 }));
    ready(await call("connections-2", "list_websocket_connections", { pageId }));
    await fixture.disconnect("alpha");
    await pause();
    ready(await call("connections-3-interrupted", "list_websocket_connections", { pageId, includePreservedConnections: true }));
    ready(await call("window-3-ws-interrupted", "list_websocket_messages", { pageId, wsId, pageSize: 50 }));
    const betaId = Number(/wsId=(\d+) \[open\].*label=beta/.exec(text(await call("connections-beta", "list_websocket_connections", { pageId })))[1]);
    ready(await call("window-4-ws-one-row", "list_websocket_messages", { pageId, wsId: betaId, pageSize: 50 }));
    await fixture.emit("beta", Array.from({ length: 505 }, (_, index) => JSON.stringify({ kind: "retention", sequence: index })));
    await pause();
    ready(await call("control-ws-retention", "list_websocket_messages", { pageId, wsId: betaId, pageSize: 3 }));
    await fixture.emit("beta", ["long:" + "x".repeat(220), "line one\n  line two"]);
    await pause();
    ready(await call("control-ws-previews", "list_websocket_messages", { pageId, wsId: betaId, filter: "long:" }));
    ready(await call("control-ws-newlines", "list_websocket_messages", { pageId, wsId: betaId, filter: "line one" }));
  }
  const invalidPage = await call("control-invalid-page", "list_network_requests", { pageId: 999999, pageSize: 1 });
  assert.equal(invalidPage.isError, true, "Missing native failure control");
  await request("ping", {}, "producer-live-after-windows");
  await writeFile(path.join(outputDir, "server-info.json"), `${JSON.stringify(initialize.serverInfo, null, 2)}\n`);
} catch (error) {
  failure = String(error.stack ?? error);
} finally {
  producer.stdin.end();
  const cleanup = setTimeout(() => producer.kill("SIGTERM"), 3000);
  await exited;
  clearTimeout(cleanup);
  await fixture.close();
  await writeFile(path.join(outputDir, "producer.stdin.jsonl"), Buffer.concat(rawStdin));
  await writeFile(path.join(outputDir, "producer.stdout.jsonl"), Buffer.concat(rawStdout));
  await writeFile(path.join(outputDir, "producer.stderr.txt"), Buffer.concat(rawStderr));
  const metadata = { capturedAt: new Date().toISOString(), producer: options.producer,
    sourceSha: options["source-sha"], argv: [process.execPath, ...producerArgs], node: process.version,
    browser: execFileSync(options.browser, ["--version"], { encoding: "utf8" }).trim(),
    browserSha256: createHash("sha256").update(await readFile(options.browser)).digest("hex"),
    captureScriptSha256: createHash("sha256").update(await readFile(fileURLToPath(import.meta.url))).digest("hex"),
    fixtureScriptSha256: createHash("sha256").update(await readFile(new URL("./events-fixture.mjs", import.meta.url))).digest("hex"),
    host: { platform: process.platform, arch: process.arch, release: os.release() },
    fixtureUrl: fixture.url, pageId, calls, fixtureRequests: fixture.requests, producerExit: exit,
    newConsumerContext: "not established; one stdio capture client, fresh native harness/model proof pending",
    byteBoundary: "MCP stdio response line verbatim; text files are exact decoded text block bytes",
    ...(failure ? { failure } : {}) };
  await writeFile(path.join(outputDir, "capture-metadata.json"), `${JSON.stringify(metadata, null, 2)}\n`);
}
if (failure) { console.error(failure); process.exitCode = 1; }
else console.log(JSON.stringify({ outputDir, calls: calls.length, producer: options.producer }));
