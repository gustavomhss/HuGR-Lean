import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, readdir, rename, mkdir, rm } from "node:fs/promises";
import { createServer, request, type IncomingHttpHeaders, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
// @ts-expect-error Developer-only JavaScript has no declaration file.
import { FIXTURE_API_KEY, REAL_UPSTREAM, startGateway } from "../scripts/observed-output/contract-p13/gateway.mjs";
// @ts-expect-error Reuse the frozen request policy; never perform a provider call.
import { MODEL, OPENROUTER_BODY } from "../scripts/observed-output/utility-client.mjs";

const variants = { current: "Frozen current contract.", explicit: "Frozen explicit contract with answer and limitations." };
const prompt = "Read the controlled Kafka output and answer the fixed question.";
const sha = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const responseBytes = Buffer.from('data: {"choices":[{"delta":{"content":"synthetic π"}}]}\n\ndata: [DONE]\n\n');
const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; };
const slot = (index: number, system = variants.current) => ({ id: `slot-${index + 1}`, promptSHA256: sha(prompt), systemSHA256: sha(system) });
const body = (system = variants.current) => ({ model: MODEL.modelID, messages: [
  { role: "system", content: [{ type: "text", text: system + "\nNative environment wrapper." }] }, { role: "user", content: prompt },
], max_tokens: 4096, temperature: 0, stream: true, ...structuredClone(OPENROUTER_BODY), usage: { include: true } });
const encode = (value: unknown) => Buffer.from(JSON.stringify(value));
type Lease = { baseURL: string; apiKey: string; slotID: string };
type Reply = { status: number | undefined; headers: IncomingHttpHeaders; bytes: Buffer; complete: boolean };
type SendOptions = { method?: string; pathname?: string; auth?: string; headers?: Record<string, string>; onData?: () => void };
function send(lease: Lease, bytes = encode(body()), options: SendOptions = {}): Promise<Reply> {
  return new Promise(resolve => {
    const url = new URL(lease.baseURL + "/chat/completions"); if (options.pathname) url.pathname = options.pathname;
    const chunks: Buffer[] = []; let reply: Reply = { status: undefined, headers: {}, bytes: Buffer.alloc(0), complete: false }, finished = false;
    const finish = () => { if (!finished) { finished = true; clearTimeout(timer); resolve({ ...reply, bytes: Buffer.concat(chunks) }); } };
    const req = request(url, { method: options.method ?? "POST", agent: false, headers: { authorization: options.auth ?? "Bearer " + lease.apiKey,
      "content-type": "application/json", "content-length": bytes.length, ...options.headers } }, res => {
      reply = { ...reply, status: res.statusCode, headers: res.headers };
      res.on("data", chunk => { chunks.push(chunk); options.onData?.(); });
      res.once("end", () => { reply.complete = res.complete; finish(); }); res.once("error", finish); res.once("close", finish);
    });
    const timer = setTimeout(() => { req.destroy(); finish(); }, 5000);
    req.once("error", finish); req.end(bytes);
  });
}

type FixtureOptions = { count?: number; systems?: string[]; signal?: AbortSignal;
  handler?: (res: ServerResponse, ordinal: number) => void | Promise<void> };
async function fixture(t: TestContext, options: FixtureOptions = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), "p13-gateway-test-"));
  const requests: { bytes: Buffer; headers: IncomingHttpHeaders }[] = [];
  const server = createServer(async (req, res) => {
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    requests.push({ bytes: Buffer.concat(chunks), headers: req.headers });
    try {
      if (options.handler) await options.handler(res, requests.length);
      else { res.writeHead(200, { "content-type": "text/event-stream" }); res.end(responseBytes); }
    } catch { res.destroy(); }
  });
  let gateway: Awaited<ReturnType<typeof startGateway>> | undefined;
  t.after(async () => { await gateway?.close(); server.closeAllConnections(); await new Promise<void>(done => server.close(() => done())); await rm(directory, { recursive: true, force: true }); });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert(address && typeof address !== "string");
  const systems = options.systems ?? Array.from({ length: options.count ?? 1 }, () => variants.current);
  const slots = systems.map((system, index) => slot(index, system)), outDir = path.join(directory, "gateway");
  gateway = await startGateway({ mode: "fixture", slots, outDir, fixtureUpstream: `http://127.0.0.1:${address.port}/api/v1/chat/completions`, signal: options.signal });
  const reserve = (index = 0): Lease => gateway.reserveSlot(slots[index]!.id, { expectedSystem: systems[index], expectedPrompt: prompt, variants });
  return { gateway, requests, outDir, slots, reserve };
}
async function artifacts(directory: string): Promise<Buffer[]> {
  const result: Buffer[] = [];
  for (const name of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, name.name); result.push(...(name.isDirectory() ? await artifacts(file) : [await readFile(file)]));
  }
  return result;
}

test("P13 gateway preserves both native contracts, raw bytes and header boundaries", async t => {
  const f = await fixture(t, { systems: [variants.current, variants.explicit], handler: res => {
    res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "set-cookie": FIXTURE_API_KEY, "x-private": "drop" });
    res.write(responseBytes.subarray(0, 21)); res.end(responseBytes.subarray(21));
  } });
  for (const [index, system] of [variants.current, variants.explicit].entries()) {
    const raw = encode(body(system)), reply = await send(f.reserve(index), raw, { headers: { cookie: "local-only", "x-local-only": "drop" } });
    assert.equal(reply.status, 200); assert(reply.complete); assert.deepEqual(reply.bytes, responseBytes);
    assert.equal(reply.headers["set-cookie"], undefined); assert.equal(reply.headers["x-private"], undefined);
    assert.deepEqual(f.requests[index]!.bytes, raw); assert.equal(f.requests[index]!.headers.authorization, "Bearer " + FIXTURE_API_KEY);
    assert.equal(f.requests[index]!.headers.cookie, undefined); assert.equal(f.requests[index]!.headers["x-local-only"], undefined);
    const receipt = await f.gateway.closeSlot();
    assert.equal(receipt.dispatchAttempts, 1); assert.equal(receipt.forwardedRequests, 1); assert.equal(receipt.rejectedRequests, 0);
    assert(receipt.requestBodyComplete && receipt.upstreamHeadersReceived && receipt.upstreamComplete && receipt.upstreamTransportClosed && receipt.closed);
    assert(receipt.usageUnknown && receipt.response.complete && receipt.response.rawByteExact); assert.deepEqual(receipt.violations, []);
    assert.equal(receipt.request.sha256, sha(raw)); assert.equal(receipt.response.sha256, sha(responseBytes));
    const subdir = path.join(f.outDir, String(index + 1).padStart(2, "0") + "-" + receipt.slotID);
    assert.deepEqual(await readFile(path.join(subdir, "request-body.bin")), raw);
    assert.deepEqual(await readFile(path.join(subdir, "response-body.bin")), responseBytes);
  }
  const closed = await f.gateway.close(); assert(closed.closed); assert.equal(closed.stopped, false);
  assert.equal(closed.totals.dispatchAttempts, 2); assert.deepEqual(await f.gateway.close(), closed);
  for (const file of await artifacts(f.outDir)) assert(!file.includes(FIXTURE_API_KEY));
});

test("P13 gateway blocks non-Nvidia route before dispatch", async t => {
  const f = await fixture(t), invalid = body(); invalid.provider.only = ["other-provider"];
  assert.equal((await send(f.reserve(), encode(invalid))).status, 400);
  assert.equal(f.requests.length, 0); assert.equal(f.gateway.snapshot().totals.dispatchAttempts, 0);
  assert(f.gateway.snapshot().stopped); assert.equal(f.gateway.snapshot().slots[0].rejectedRequests, 1);
});

test("P13 gateway rejects altered payload, reasoning, tools, history and ambiguous JSON", async t => {
  const changes: [string, (value: ReturnType<typeof body>) => void][] = [
    ["fallback", value => { value.provider.allow_fallbacks = true; }],
    ["price", value => { value.provider.max_price.prompt = 1; }],
    ["reasoning", value => { value.reasoning.enabled = true; }],
    ["model", value => { value.model = "wrong-model"; }],
    ["output cap", value => { value.max_tokens = 4097; }],
    ["missing usage", value => { value.usage.include = false; }],
    ["tools", value => { Object.assign(value, { tools: [] }); }],
    ["history", value => { value.messages.push({ role: "assistant", content: "prior answer" }); }],
    ["user", value => { value.messages[1]!.content = "wrong question"; }],
    ["system", value => { value.messages[0]!.content = "wrong system"; }],
    ["instructions", value => { value.messages[0]!.content = variants.current + "\nInstructions from: injected"; }],
    ["explicit leak", value => { value.messages[0]!.content = variants.current + variants.explicit; }],
  ];
  for (const [name, change] of changes) await t.test(name, async child => {
    const f = await fixture(child), invalid = body(); change(invalid);
    assert.equal((await send(f.reserve(), encode(invalid))).status, 400); assert.equal(f.requests.length, 0);
    assert.equal(f.gateway.snapshot().totals.dispatchAttempts, 0); assert(f.gateway.snapshot().stopped);
  });
  for (const [name, raw] of [["duplicate key", encode(body()).toString().replace('"model":', '"model":"wrong-first-value","model":')],
    ["noncanonical whitespace", " " + encode(body()).toString()], ["malformed", "{" ]] as const) await t.test(name, async child => {
    const f = await fixture(child); assert.equal((await send(f.reserve(), Buffer.from(raw))).status, 400); assert.equal(f.requests.length, 0);
  });
});

test("P13 gateway rejects auth, method and route without forwarding or echoing input", async t => {
  for (const options of [{ auth: "Bearer wrong" }, { method: "GET" }, { pathname: "/" + FIXTURE_API_KEY },
    { headers: { "content-type": "text/plain" } }]) await t.test(JSON.stringify(options).replace(FIXTURE_API_KEY, "synthetic-secret"), async child => {
    const f = await fixture(child), reply = await send(f.reserve(), encode(body()), options);
    assert.equal(reply.status, 400); assert(!reply.bytes.includes(FIXTURE_API_KEY)); assert.equal(f.requests.length, 0);
    assert.equal(f.gateway.snapshot().totals.dispatchAttempts, 0); await f.gateway.close();
    for (const file of await artifacts(f.outDir)) assert(!file.includes(FIXTURE_API_KEY));
  });
});

test("P13 gateway consumes a concurrent slot once and blocks a second local attempt", async t => {
  const upstreamStarted = deferred(), release = deferred();
  const f = await fixture(t, { handler: async res => { upstreamStarted.resolve(); await release.promise; res.writeHead(200, { "content-type": "text/event-stream" }); res.end(responseBytes); } });
  const lease = f.reserve(), first = send(lease); await upstreamStarted.promise;
  assert.equal((await send(lease)).status, 400); release.resolve(); assert.equal((await first).status, 200);
  assert.equal(f.requests.length, 1); const receipt = await f.gateway.closeSlot();
  assert.equal(receipt.dispatchAttempts, 1); assert.equal(receipt.rejectedRequests, 1);
  assert(receipt.violations.some((item: { code: string }) => item.code === "slot_request_repeated")); assert(f.gateway.snapshot().stopped);
});

test("P13 gateway rejects a stale token even when the next slot repeats the prompt", async t => {
  const f = await fixture(t, { count: 2 }), old = f.reserve(); assert.equal((await send(old)).status, 200); await f.gateway.closeSlot();
  const next = f.reserve(1); assert.notEqual(next.apiKey, old.apiKey);
  assert.equal((await send({ ...next, apiKey: old.apiKey })).status, 400); assert.equal(f.requests.length, 1);
  assert.equal(f.gateway.snapshot().slots[1].dispatchAttempts, 0); assert(f.gateway.snapshot().stopped);
});

test("P13 gateway preserves retryable upstream errors and never retries them", async t => {
  const original = Buffer.from('{"error":{"message":"provider unavailable","code":429},"unchanged":true}\n');
  const f = await fixture(t, { handler: res => { res.writeHead(429, { "content-type": "application/json", "retry-after": "1" }); res.end(original); } });
  const lease = f.reserve(), reply = await send(lease); assert.equal(reply.status, 429); assert.deepEqual(reply.bytes, original); assert(reply.complete);
  assert.equal(reply.headers["retry-after"], undefined); assert.equal((await send(lease)).status, 400); assert.equal(f.requests.length, 1);
  const receipt = await f.gateway.closeSlot(); assert(receipt.response.rawByteExact); assert(receipt.response.complete); assert(receipt.usageUnknown);
  assert(receipt.violations.some((item: { code: string }) => item.code === "upstream_response_rejected"));
});

test("P13 gateway preserves redirect bodies but cannot follow or expose Location", async t => {
  const original = Buffer.from("synthetic redirect body"); let redirected = 0;
  const target = createServer((_req, res) => { redirected++; res.end(); }); target.listen(0, "127.0.0.1"); await once(target, "listening");
  t.after(() => new Promise<void>(done => target.close(() => done()))); const address = target.address(); assert(address && typeof address !== "string");
  const f = await fixture(t, { handler: res => { res.writeHead(302, { "content-type": "text/plain", location: `http://127.0.0.1:${address.port}/` }); res.end(original); } });
  const reply = await send(f.reserve()); assert.equal(reply.status, 302); assert.deepEqual(reply.bytes, original);
  assert.equal(reply.headers.location, undefined); assert.equal(redirected, 0); assert.equal(f.requests.length, 1); assert(f.gateway.snapshot().stopped);
});

test("P13 gateway redacts an exact credential reflected across response chunks", async t => {
  const partialDelivered = deferred(), prefix = Buffer.from("data: " + "a".repeat(100));
  const f = await fixture(t, { handler: async res => {
    res.writeHead(200, { "content-type": "text/event-stream" }); res.write(Buffer.concat([prefix, Buffer.from(FIXTURE_API_KEY.slice(0, 9))]));
    await partialDelivered.promise; res.end(FIXTURE_API_KEY.slice(9) + "\n\n");
  } });
  const reply = await send(f.reserve(), encode(body()), { onData: partialDelivered.resolve });
  assert(!reply.complete); assert(!reply.bytes.includes(FIXTURE_API_KEY));
  const receipt = await f.gateway.closeSlot(); assert.equal(receipt.dispatchAttempts, 1); assert(receipt.response.credentialRedacted);
  assert.equal(receipt.response.complete, false); assert.equal(receipt.response.rawByteExact, false); assert.equal(receipt.upstreamComplete, false);
  assert.equal(receipt.response.sha256, sha(reply.bytes)); assert(receipt.response.receivedBytes > receipt.response.bytes); assert(receipt.usageUnknown);
  assert(receipt.violations.some((item: { code: string }) => item.code === "credential_reflection")); await f.gateway.close();
  for (const file of await artifacts(f.outDir)) assert(!file.includes(FIXTURE_API_KEY));
});

test("P13 gateway stops an aborted in-flight transport with unknown usage and bounded cleanup", async t => {
  const controller = new AbortController(), upstreamStarted = deferred();
  const f = await fixture(t, { signal: controller.signal, handler: () => { upstreamStarted.resolve(); } });
  const pending = send(f.reserve()); await upstreamStarted.promise; controller.abort(); await pending;
  const result = await f.gateway.close(); assert(result.closed && result.stopped); assert(result.usageUnknown);
  assert.equal(f.requests.length, 1); assert.equal(result.totals.dispatchAttempts, 1); assert.equal(result.slots[0].upstreamComplete, false);
  assert(result.slots[0].closed && result.slots[0].upstreamTransportClosed); assert(result.slots[0].usageUnknown);
});

test("P13 gateway fails closed when its dispatch journal cannot be persisted", async t => {
  const f = await fixture(t), lease = f.reserve(), journal = path.join(f.outDir, "gateway-events.ndjson");
  await rename(journal, journal + ".retained"); await mkdir(journal);
  await send(lease); assert.equal(f.requests.length, 0); const result = f.gateway.snapshot();
  assert(result.stopped && result.storageFailed); assert.equal(result.totals.dispatchAttempts, 1); assert.equal(result.totals.forwardedRequests, 0);
  assert(result.usageUnknown); // A consumed intent is never refunded or represented as observed usage zero.
});

test("P13 gateway admits 32 sequential slots and rejects slot 33", async t => {
  const f = await fixture(t, { count: 32 });
  for (let index = 0; index < 32; index++) { assert.equal((await send(f.reserve(index))).status, 200); assert((await f.gateway.closeSlot()).closed); }
  assert.equal(f.requests.length, 32); assert.equal(f.gateway.snapshot().totals.dispatchAttempts, 32);
  assert.throws(() => f.gateway.reserveSlot("slot-33", { expectedSystem: variants.current, expectedPrompt: prompt, variants }), /slot_reservation_rejected/);
  assert.equal(f.requests.length, 32); assert(f.gateway.snapshot().stopped);
});

test("P13 gateway configuration cannot redirect a live credential or enable a nonloopback fixture", async t => {
  const directory = await mkdtemp(path.join(tmpdir(), "p13-gateway-config-test-")); t.after(() => rm(directory, { recursive: true, force: true }));
  const base = { slots: Array.from({ length: 32 }, (_, index) => slot(index)), outDir: path.join(directory, "must-not-exist") };
  for (const invalid of [
    { mode: "live", apiKey: "synthetic-never-dispatched-key", upstreamUrl: "https://invalid.example/api/v1/chat/completions" },
    { mode: "live", apiKey: "synthetic-never-dispatched-key", upstreamUrl: REAL_UPSTREAM, fixtureUpstream: "http://127.0.0.1:9/api/v1/chat/completions" },
    { mode: "fixture", apiKey: "synthetic-never-dispatched-key", fixtureUpstream: "http://127.0.0.1:9/api/v1/chat/completions" },
    { mode: "fixture", fixtureUpstream: "https://openrouter.ai/api/v1/chat/completions" },
    { mode: "fixture", fixtureUpstream: "http://localhost:9/api/v1/chat/completions" },
    { mode: "fixture", fixtureUpstream: "http://127.0.0.1:9/api/v1/chat/completions?extra=true" },
    { mode: "fixture", fixtureUpstream: "invalid URL with synthetic-secret" },
    { mode: "fixture", fixtureUpstream: "http://127.0.0.1:9/api/v1/chat/completions", slots: Array.from({ length: 33 }, (_, index) => slot(index)) },
  ]) await assert.rejects(startGateway({ ...base, ...invalid }), { message: "gateway_configuration" });
  assert.deepEqual(await readdir(directory), []);
});
