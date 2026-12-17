import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test, type TestContext } from "node:test";
import { RawStore } from "../src/raw/index.js";
import { recallQuery } from "../src/raw/recall-query.js";

const entry = ["--import", "tsx", "src/cli/index.ts"];
const clientInfo = { name: "recall-test", version: "1" };
const modern = { "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": clientInfo, "io.modelcontextprotocol/clientCapabilities": {} };
const init = { protocolVersion: "2025-11-25", capabilities: {}, clientInfo };
const original = "ok 1 - alpha\r\n  ---\r\n  duration_ms: 2\r\n  ...\r\n✔ café 🔥 (100ms)\r\nerror: stopped\r\nlast";

async function fixture(t: TestContext) {
  const home = await mkdtemp(join(tmpdir(), "lean-mcp-"));
  const directory = join(home, ".cache", "hugr-lean", "raw");
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const store = new RawStore({ directory });
  const id = await store.putVerified(original);
  const child = spawn(process.execPath, [...entry, "mcp"], { env, timeout: 30_000 });
  const exit = once(child, "close");
  const stderr: Buffer[] = [];
  child.stderr.on("data", data => stderr.push(data));
  const responses = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    child.stdin.end();
    const [code, signal] = await exit;
    await rm(home, { recursive: true, force: true });
    assert.equal(code, 0, String(signal) + Buffer.concat(stderr).toString());
    assert.equal((await responses.next()).done, true, "unexpected stdout");
  });
  let sequence = 0;
  function notify(method: string) {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method }) + "\n");
  }
  async function request(method: string, params: object = {}) {
    const id = ++sequence;
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\r\n");
    const response = JSON.parse((await responses.next()).value);
    assert.equal(response.id, id);
    assert.equal(response.jsonrpc, "2.0");
    return response;
  }
  async function tool(args: object) {
    const response = await request("tools/call", { name: "lean_recall", arguments: args, _meta: modern });
    assert.ok(response.result, JSON.stringify(response.error));
    return response.result;
  }
  async function get(args: object) {
    const result = await tool(args);
    assert.equal(result.isError, false, JSON.stringify(result));
    return result.content[0].text as string;
  }
  return { home, directory, env, id, store, request, notify, tool, get };
}

test("legacy handshake and per-request discovery each expose only lean_recall", async t => {
  const { request, notify, id } = await fixture(t);
  assert.equal((await request("tools/list")).error.code, -32002);
  assert.deepEqual((await request("ping")).result, {});
  const unknown = await request("server/discover", { _meta: { ...modern, "io.modelcontextprotocol/protocolVersion": "future" } });
  assert.equal(unknown.error.code, -32022);
  const discovery = await request("server/discover", { _meta: modern });
  assert.deepEqual(discovery.result.supportedVersions, ["2026-07-28"]);
  assert.deepEqual(discovery.result.capabilities, { tools: {} });
  const listing = (await request("tools/list", { _meta: modern })).result.tools;
  assert.deepEqual(listing.map((x: {name: string}) => x.name), ["lean_recall"]);
  assert.equal(listing[0].inputSchema.additionalProperties, false);
  assert.deepEqual(listing[0].inputSchema.required, ["id"]);
  assert.deepEqual(Object.keys(listing[0].inputSchema.properties).sort(),
    ["around", "context", "errors", "find", "id", "limit", "lines", "offset", "ref", "slowest", "tail", "test"]);
  assert.equal((await request("initialize", init)).result.protocolVersion, init.protocolVersion);
  assert.ok((await request("tools/list")).error);
  notify("notifications/initialized");
  assert.deepEqual((await request("tools/list")).result.tools, listing);
  assert.equal((await request("tools/call", { name: "lean_recall", arguments: { id } })).result.content[0].text, original);
  assert.equal((await request("resources/list")).error.code, -32601);
  assert.equal((await request("tools/call", { name: "raw_list", arguments: {} })).error.code, -32602);
});

test("selectors reuse CLI semantics with exact rows and no accidental full fallback", async t => {
  const { id, get, store, tool, home } = await fixture(t);
  for (const args of [{ test: "café", context: 0 }, { test: "absent" }, { errors: true }, { find: "🔥" },
    { lines: "3-5" }, { lines: "6-" }, { slowest: 1 }, { around: 6, context: 1 }]) {
    assert.equal(await get({ id, ...args }), recallQuery(args)(original));
  }
  const actions = new RawStore({ directory: join(home, ".cache", "hugr-lean", "gh-actions") });
  const log = await actions.putVerified("job 1\njob 2\n");
  const receipt = { id: "gh-actions:" + log };
  assert.equal(await get({ ...receipt, lines: "2" }), "job 2");
  assert.equal(await get({ ...receipt, lines: "2-" }), "job 2\n");
  assert.equal(await get(receipt), "job 1\njob 2\n");
  assert.equal((await tool({ id: log })).isError, true);
  assert.equal((await tool({ id: "gh-actions:" + id })).isError, true);
  const long = await store.putVerified(("match\na\n").repeat(25));
  assert.equal(JSON.parse(await get({ id: long, find: "match", context: 0 })).status, "truncated");
  for (const args of [{ id: "../../" }, { directory: home }, { path: "report" }, { lines: "" }, { lines: "3-2" },
    { errors: false }, { errors: true, find: "x" }, { context: 0 }, { limit: 2 }, { offset: 0 }, { offset: 1, test: "x" },
    { ref: "unknown" }, { tail: 1, limit: 1 }, { tail: 2001 }, { slowest: "2" }, { test: null }, { find: "🔥".repeat(65) }]) {
    const failure = await tool({ id, ...args });
    assert.equal(failure.isError, true, JSON.stringify(args));
    assert.doesNotMatch(JSON.stringify(failure), /alpha|café/);
  }
  assert.equal(await get({ id }), original);
});

test("page and tail continuations preserve every character across byte and line limits", async t => {
  const { get, store, id } = await fixture(t);
  assert.equal(JSON.parse(await get({ id, tail: 2 })).content, "error: stopped\r\nlast");
  const report = "x".repeat(7799) + "🔥\r\n" + "\t\"".repeat(5000) + "\r\nend\n";
  const saved = await store.putVerified(report);
  assert.equal(JSON.parse(await get({ id: saved, tail: 1 })).content, "end\n");
  let args = { id: saved, offset: 1, limit: 1 }, output = "", pages = 0;
  while (true) {
    const raw = await get(args);
    assert.ok(Buffer.byteLength(raw) <= 8192);
    const page = JSON.parse(raw);
    assert.ok(page.content.length && page.content.isWellFormed() && !page.content.endsWith("\r"));
    assert.equal(page.truncated, !!page.next);
    output += page.content;
    if (!page.next) break;
    args = page.next;
    assert.ok(++pages < 12);
  }
  assert.ok(pages >= 3);
  assert.equal(output, report);
  assert.equal(await get({ id: saved }), report);
});

test("a cursor cannot cross IDs, change selectors or replay stale content", async t => {
  const { store, id, directory, get, tool } = await fixture(t);
  const { next } = JSON.parse(await get({ id, offset: 2, limit: 1 }));
  assert.equal(JSON.parse(await get(next)).content, "  duration_ms: 2\r\n");
  assert.equal((await tool({ ...next, id: await store.putVerified(original) })).isError, true);
  assert.equal((await tool({ ...next, tail: 1 })).isError, true);
  const path = join(directory, id + ".json");
  const record = JSON.parse(await readFile(path, "utf8"));
  await writeFile(path, JSON.stringify({ ...record, text: "changed" }));
  assert.equal((await tool(next)).isError, true);
  await writeFile(path, JSON.stringify({ ...record, createdAt: 1, expiresAt: 2 }));
  assert.equal((await tool(next)).isError, true);
  assert.equal((await tool({ id })).isError, true);
  assert.equal((await tool({ id: "a".repeat(32) })).isError, true);
});

test("filter receipts work over MCP and plain CLI recall still works independently", async t => {
  const { env, get } = await fixture(t);
  const run = (args: string[], input = "") => spawnSync(process.execPath, [...entry, ...args], { env, input, encoding: "utf8" });
  const data = "   Compiling cli_fixture v0.1.0 (/tmp/🔥 café)\n    Finished `dev` profile [unoptimized + debuginfo] target(s) in 0.46s\n";
  const filter = (code: string) => run(["filter", "--command", "cargo build", "--exit-code", code, "--complete", "--receipt"], data);
  const pass = filter("0");
  assert.equal(pass.status, 0, pass.stderr);
  assert.ok(pass.stdout.length < data.length);
  const { id } = JSON.parse(pass.stderr);
  assert.equal(await get({ id }), data);
  assert.equal(run(["recall", id]).stdout, data);
  const failed = filter("1");
  assert.equal(failed.stdout, data);
  assert.equal(failed.stderr, "");
  assert.notEqual(run(["mcp", "--directory", "/"]).status, 0);
});

test("stdio rejects malformed and oversized frames then resumes on the next line", () => {
  const input = Buffer.concat([Buffer.from("{\n"), Buffer.of(0xff, 10), Buffer.from("x".repeat(65537)),
    Buffer.from('\n{"jsonrpc":"2.0","id":"ok","method":"ping"}\n')]);
  const child = spawnSync(process.execPath, [...entry, "mcp"], { input, encoding: "utf8", timeout: 20000 });
  assert.equal(child.status, 0, child.stderr);
  const responses = child.stdout.trim().split("\n").map(line => JSON.parse(line));
  assert.deepEqual(responses.map(r => r.error?.code ?? r.id), [-32700, -32700, -32700, "ok"]);
});
