import assert from "node:assert/strict";
import test from "node:test";
import { createBoundaryFetch, MAX_BODY_BYTES, PROBE_PREFIX, probeBody, type BoundaryRecord } from "../scripts/observed-output/request-context/boundary.js";
import plugin from "../scripts/observed-output/request-context/plugin.js";

const origin = "http://127.0.0.1:32109", endpoint = origin + "/v1/chat/completions";
const call = (id: string) => ({ id, type: "function", function: { name: "read", arguments: '{"path":"a","n":9007199254740993}' } });
const body = (id = "c1", content = "a\nline\\end") => JSON.stringify({ model: "boundary", stream: true, messages: [
  { role: "system", content }, { role: "user", content },
  { role: "assistant", content: null, tool_calls: [call(id)] }, { role: "tool", tool_call_id: id, content },
] });
const init = (text: string): RequestInit => ({ method: "POST", headers: { "content-type": "application/json", authorization: "Bearer local-fixture-only" }, body: text });

test("probe inserts only at literal tool-result tokens, preserving escapes, ordering and outer lexemes", () => {
  const original = '{ "model":"boundary", "n":-0,"big":9007199254740993,"messages":[' +
    '{"role":"system","content":"same"},{"role":"user","content":"same"},' +
    '{"role":"assistant","tool_calls":[{"id":"a","type":"function","function":{"name":"read","arguments":"{\\\"content\\\":\\\"same\\\"}"}}]},' +
    '{"role":"\\u0074ool","content":"\\u0041\\n😀\\ud800","tool_call_id":"a"}] }\n';
  const expected = original.replace('"content":"\\u0041', '"content":"~hugr-boundary/1~\\u0041');
  const result = probeBody(original, "probe");
  assert.equal(result.forwarded, expected);
  assert.equal(result.changed, true);
  assert.equal(result.slots.length, 1);
  assert.equal(Buffer.byteLength(result.forwarded) - Buffer.byteLength(original), 17);
});

test("equal occurrences with different call IDs remain distinct; an existing marker gains one layer", () => {
  const original = JSON.stringify({ model: "boundary", messages: [
    { role: "assistant", tool_calls: [call("a"), call("b")] },
    { role: "tool", tool_call_id: "b", content: PROBE_PREFIX + "same" },
    { role: "tool", tool_call_id: "a", content: PROBE_PREFIX + "same" },
  ] });
  const result = probeBody(original, "probe");
  assert.equal(result.forwarded, original.replaceAll('"content":"~hugr-boundary/1~', '"content":"~hugr-boundary/1~~hugr-boundary/1~'));
  assert.deepEqual(result.slots.map(slot => slot.toolCallID), ["b", "a"]);
});

test("identity and no-result controls remain exact", () => {
  const original = body();
  assert.equal(probeBody(original, "identity").forwarded, original);
  const first = '{"model":"boundary","messages":[{"role":"user","content":"hello"}]}';
  assert.deepEqual(probeBody(first, "probe"), { forwarded: first, changed: false, reason: "no-tool-results", slots: [] });
});

const malformed = {
  duplicateRoot: body().replace('"model":"boundary"', '"model":"boundary","\\u006dodel":"boundary"'),
  duplicateRole: body().replace('"role":"tool"', '"role":"tool","role":"tool"'),
  duplicateContent: body().replace('"role":"tool"', '"role":"tool","content":"hidden"'),
  unknownRole: body().replace('"role":"tool"', '"role":"future"'),
  missingCall: body().replace('"tool_call_id":"c1"', '"tool_call_id":"other"'),
  danglingCall: JSON.stringify({ model: "boundary", messages: [{ role: "assistant", tool_calls: [call("a")] }] }),
  duplicateCalls: JSON.stringify({ model: "boundary", messages: [{ role: "assistant", tool_calls: [call("a"), call("a")] }, { role: "tool", tool_call_id: "a", content: "x" }] }),
  duplicateResults: JSON.stringify({ model: "boundary", messages: [{ role: "assistant", tool_calls: [call("a")] }, ...[1, 2].map(() => ({ role: "tool", tool_call_id: "a", content: "x" }))] }),
  outOfOrder: JSON.stringify({ model: "boundary", messages: [{ role: "tool", tool_call_id: "a", content: "x" }, { role: "assistant", tool_calls: [call("a")] }] }),
  arrayToolContent: body().replace('"role":"tool","tool_call_id":"c1","content":"a\\nline\\\\end"', '"role":"tool","tool_call_id":"c1","content":[]'),
  nullToolContent: body().replace('"role":"tool","tool_call_id":"c1","content":"a\\nline\\\\end"', '"role":"tool","tool_call_id":"c1","content":null'),
  emptyMessages: '{"model":"boundary","messages":[]}',
  invalidJSON: body().slice(0, -1),
  literalLoneSurrogate: body("c1", "x").replace('"x"', '"\ud800"'),
};
for (const [name, original] of Object.entries(malformed)) test(`whole-body fallback: ${name}`, () => {
  const result = probeBody(original, "probe");
  assert.equal(result.changed, false);
  assert.equal(result.forwarded, original);
  assert.equal(result.reason, "unsupported-body");
});

test("byte, node, depth, message and output budgets preserve originals", () => {
  const tooMany = JSON.stringify({ model: "boundary", messages: Array.from({ length: 513 }, () => ({ role: "user", content: "x" })) });
  const wide = JSON.stringify({ model: "boundary", messages: [{ role: "user", content: "x" }], extra: Array(25_001).fill(0) });
  const deep = '{"model":"boundary","messages":[],"extra":' + "[".repeat(65) + "0" + "]".repeat(65) + "}";
  const original = body();
  const maximum = original + " ".repeat(MAX_BODY_BYTES - Buffer.byteLength(original));
  const calls = Array.from({ length: 65 }, (_, index) => call(String(index)));
  const tooManySlots = JSON.stringify({ model: "boundary", messages: [{ role: "assistant", tool_calls: calls },
    ...calls.map(item => ({ role: "tool", tool_call_id: item.id, content: "x" }))] });
  for (const input of [tooMany, wide, deep, maximum, maximum + "é", tooManySlots]) {
    const result = probeBody(input, "probe");
    assert.equal(result.changed, false);
    assert.equal(result.forwarded, input);
  }
});

test("fetch sends the recorded exact string once and returns the same unread response", async () => {
  const records: BoundaryRecord[] = [], sent: { input: unknown; init?: RequestInit }[] = [];
  const response = new Response("untouched-response");
  const wrapped = createBoundaryFetch({ origin, mode: "probe", record: entry => { records.push(entry); },
    fetch: async (input, options) => { sent.push({ input, ...(options ? { init: options } : {}) }); return response; } });
  const original = body(), options = init(original);
  assert.equal(await wrapped(endpoint, options), response);
  assert.equal(response.bodyUsed, false);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.init!.body, records[0]!.forwarded);
  assert.equal(records[0]!.original, original);
  assert.equal(records[0]!.changed, true);
  assert.equal(options.body, original);
  assert.deepEqual([...new Headers(sent[0]!.init!.headers)], [...new Headers(options.headers)]);
});

test("unsupported transport shapes are not consumed, recorded or rewritten", async () => {
  let recordings = 0;
  const sent: [unknown, RequestInit | undefined][] = [];
  const wrapped = createBoundaryFetch({ origin, mode: "probe", record: () => { recordings++; },
    fetch: async (input, options) => { sent.push([input, options]); return new Response(); } });
  const cases: [string | URL | Request, RequestInit | undefined][] = [
    ["https://example.invalid/v1/chat/completions", init(body())], [endpoint + "?x=1", init(body())],
    [origin + "/v1/responses", init(body())], [endpoint, { ...init(body()), method: "GET" }],
    [new Request(endpoint, init(body())), undefined], [endpoint, { ...init(body()), body: new Uint8Array([1, 2]) }],
    [endpoint, init("x".repeat(MAX_BODY_BYTES + 1))], [endpoint, init("é".repeat(MAX_BODY_BYTES / 2 + 1))],
    [endpoint, init("\ud800")],
    ...["content-length", "content-encoding", "digest", "signature", "x-amz-content-sha256"].map(name =>
      [endpoint, { ...init(body()), headers: { "content-type": "application/json", [name]: "fixture" } }] as [string, RequestInit]),
    [endpoint, { ...init(body()), headers: { "content-type": "text/plain" } }],
  ];
  for (const [input, options] of cases) {
    await wrapped(input, options);
    assert.equal(sent.at(-1)![0], input);
    assert.equal(sent.at(-1)![1], options);
    if (input instanceof Request) assert.equal(input.bodyUsed, false);
  }
  assert.equal(recordings, 0);
});

test("observer failure falls back once; transport rejection is not caught or retried", async () => {
  const original = body(); let calls = 0, received;
  const failure = new Error("transport refusal");
  const wrapped = createBoundaryFetch({ origin, mode: "probe", record: () => { throw new Error("local recorder failure"); },
    fetch: async (_input, options) => { calls++; received = options!.body; throw failure; } });
  await assert.rejects(wrapped(endpoint, init(original)), error => error === failure);
  assert.equal(calls, 1); assert.equal(received, original);
});

test("caller URL/init/headers and observer receipt mutation cannot change the captured send", async () => {
  const target = new URL(endpoint), original = body(), headers = new Headers({ "content-type": "application/json", "x-control": "original" });
  const options = { ...init(original), headers }, signal = new AbortController().signal;
  options.signal = signal;
  let received: RequestInit | undefined, destination: unknown;
  const wrapped = createBoundaryFetch({ origin, mode: "probe", record: entry => {
    target.hostname = "example.invalid"; options.body = "changed"; options.method = "GET"; headers.set("x-control", "changed");
    entry.forwarded = "observer-corruption";
  }, fetch: async (input, request) => { destination = String(input); received = request; return new Response(); } });
  await wrapped(target, options);
  assert.equal(destination, endpoint); assert.equal(received!.body, probeBody(original, "probe").forwarded);
  assert.equal(received!.method, "POST"); assert.equal(new Headers(received!.headers).get("x-control"), "original");
  assert.equal(received!.signal, signal);
});

test("concurrent snapshots cannot borrow each other's bodies or definitions", async () => {
  let unblock: (() => void) | undefined;
  const firstBlocked = new Promise<void>(resolve => { unblock = resolve; });
  const records: BoundaryRecord[] = [], sent: string[] = [];
  const wrapped = createBoundaryFetch({ origin, mode: "probe", record: async entry => {
    records.push(entry); if (entry.ordinal === 1) await firstBlocked;
  }, fetch: async (_input, request) => { sent.push(String(request!.body)); return new Response(); } });
  const first = wrapped(endpoint, init(body("first", "one")));
  await wrapped(endpoint, init(body("second", "two")));
  unblock!(); await first;
  assert.deepEqual(records.map(entry => entry.ordinal), [1, 2]);
  assert.deepEqual(sent, [probeBody(body("second", "two"), "probe").forwarded, probeBody(body("first", "one"), "probe").forwarded]);
});

test("header getters and custom iterators cannot run during admission or redirect the captured request", async () => {
  const target = new URL(endpoint), options = init(body()); let getterCalls = 0, records = 0, received: unknown;
  const headers = Object.defineProperty({}, "content-type", { enumerable: true, get() {
    getterCalls++; target.hostname = "example.invalid"; options.method = "DELETE"; options.body = "changed";
    return "application/json";
  } });
  options.headers = headers;
  const wrapped = createBoundaryFetch({ origin, mode: "probe", record: () => { records++; },
    fetch: async (input, request) => { received = [input, request]; return new Response(); } });
  await wrapped(target, options);
  assert.equal(getterCalls, 0); assert.equal(records, 0); assert.deepEqual(received, [target, options]);
  const nativeHeaders = new Headers({ "content-type": "application/json" });
  Object.defineProperty(nativeHeaders, Symbol.iterator, { value: () => { throw new Error("custom iterator invoked"); } });
  await wrapped(endpoint, { ...init(body()), headers: nativeHeaders });
  assert.equal(records, 1);
});

test("config installation is explicit, one-time, provider-scoped and preserves existing fetch", async () => {
  const options = { providerID: "hugr-boundary-probe", origin, mode: "probe", logFile: "/tmp/unused-boundary-proof-log" };
  const hook = await plugin({}, options);
  assert.equal(typeof hook.config, "function");
  const existing = async () => new Response();
  const protectedConfig = { provider: { [options.providerID]: { npm: "@ai-sdk/openai-compatible", options: { baseURL: origin + "/v1", fetch: existing } } } };
  await hook.config!(protectedConfig); assert.equal(protectedConfig.provider[options.providerID]!.options.fetch, existing);
  const target: Record<string, unknown> = { baseURL: origin + "/v1", apiKey: "local-fixture-only" };
  const config = { provider: { [options.providerID]: { npm: "@ai-sdk/openai-compatible", options: target }, other: { options: {} } } };
  await hook.config!(config); const installed = target.fetch;
  assert.equal(typeof installed, "function"); await hook.config!(config); assert.equal(target.fetch, installed);
  assert.deepEqual(config.provider.other.options, {});
  assert.deepEqual(await plugin({}, { ...options, origin: "https://example.invalid" }), {});
  assert.deepEqual(await plugin({}, { ...options, mode: "compress" }), {});
});
