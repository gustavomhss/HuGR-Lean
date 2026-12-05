import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
// @ts-expect-error Developer-only experiment scripts do not ship declarations.
import { accessBlock, selectSpans, uniqueSpans, measureSpanUsage, parseEvents, analyze, summarize } from "../scripts/observed-output/utility-client-evidence.mjs";
// @ts-expect-error Developer-only experiment scripts do not ship declarations.
import { ARGV, clientConfig, validateConfiguration, validateModel, receiver, prepare, execute } from "../scripts/observed-output/utility-client.mjs";

type Data = Record<string, any>;
// Synthetic boundary fixtures exercise accounting guards; they are not native/client evidence.
const user = "Question:\nWhich?\n\nNative call:\n{}\n\nCompleted result:\n{\"value\":\"café 🧪\"}";
const system = "Answer only from this completed result.";
const text = '{"answer":"café 🧪","limitations":[]}';
const sid = "ses_fixture", cwd = "/neutral/utility";
const usage = () => ({ "ai.usage.inputTokens": 100, "ai.usage.outputTokens": 20, "ai.usage.totalTokens": 120,
  "ai.usage.inputTokenDetails.cacheReadTokens": 60, "ai.usage.outputTokenDetails.reasoningTokens": 12,
  "gen_ai.usage.input_tokens": 100, "gen_ai.usage.output_tokens": 20 });
function fixture(): Data {
  const root = { name: "ai.streamText", traceId: "trace", spanId: "root", parentSpanId: "outside", startTimeUnixNano: "100000000", endTimeUnixNano: "150000000",
    attributes: { "session.id": sid, ...usage() }, status: { code: 1 }, events: [], droppedAttributesCount: 0, droppedEventsCount: 0, droppedLinksCount: 0 };
  const leaf = { ...root, name: "ai.streamText.doStream", spanId: "call", parentSpanId: "root", startTimeUnixNano: "110000000", endTimeUnixNano: "140000000",
    attributes: { ...root.attributes, "ai.model.id": "big-pickle", "ai.model.provider": "opencode.chat",
      "gen_ai.request.max_tokens": 4096, "gen_ai.request.temperature": 0,
      "ai.prompt.messages": JSON.stringify([{ role: "system", content: system }, { role: "user", content: [{ type: "text", text: user }] }]),
      "ai.response.text": text, "ai.response.finishReason": "stop", "ai.response.model": "mutable-big-pickle-backend", "ai.response.id": "response_fixture" } };
  const parts = [
    { id: "prt_start", messageID: "msg_assistant", sessionID: sid, type: "step-start" },
    { id: "prt_text", messageID: "msg_assistant", sessionID: sid, type: "text", text, time: { start: 120, end: 130 } },
    { id: "prt_finish", messageID: "msg_assistant", sessionID: sid, type: "step-finish", reason: "stop",
      tokens: { total: 120, input: 40, output: 8, reasoning: 12, cache: { read: 60, write: 0 } }, cost: 0 },
  ];
  return { user, system, cwd, exitCode: 0, signal: null, collectorErrors: [], spans: [root, leaf],
    events: parts.map((part, i) => ({ type: part.type.replace("-", "_"), sessionID: sid, timestamp: 210 + i, part: structuredClone(part) })),
    exported: { info: { id: sid, directory: cwd }, messages: [
      { info: { role: "user", id: "msg_user", sessionID: sid },
        parts: [{ id: "prt_user", messageID: "msg_user", sessionID: sid, type: "text", text: user }] },
      { info: { role: "assistant", id: "msg_assistant", parentID: "msg_user", sessionID: sid, finish: "stop", time: { created: 1, completed: 200 },
        providerID: "opencode", modelID: "big-pickle", agent: "utility-replay" }, parts },
    ] } };
}
function envelope(attributes: Data): Data {
  const encode = (x: any): Data => typeof x === "string" ? { stringValue: x } : typeof x === "number" ? { intValue: String(x) } : { arrayValue: { values: x.map(encode) } };
  return { resourceSpans: [{ scopeSpans: [{ spans: [{ name: "ai.streamText.doStream", traceId: "trace", spanId: "call", parentSpanId: "root",
    startTimeUnixNano: "1", endTimeUnixNano: "2", attributes: Object.entries(attributes).map(([key, x]) => ({ key, value: encode(x) })), events: [] }] }] }] };
}

test("client usage retains inclusive counters without doubling aggregate/cache/reasoning", () => {
  assert.equal(measureSpanUsage(usage()).primaryTokens, 120);
  const data = fixture(), result = analyze(data);
  assert.equal(result.structuralSuccess, true, JSON.stringify(result.problems));
  assert.equal(result.usage.primaryTokens, 120);
  assert.equal(result.observedModelCalls, 1);
  assert.equal(result.attempts[0].responseModel, "mutable-big-pickle-backend");
});

test("client usage rejects adapter-masked zeros, missing counters and unsupported conventions", () => {
  for (const key of ["ai.usage.inputTokens", "ai.usage.outputTokens"]) {
    for (const value of [undefined, null, 0, -1, NaN, Infinity, "100"]) {
      const attributes: Data = { ...usage(), [key]: value };
      assert.equal(measureSpanUsage(attributes).primaryTokens, null, `${key}: ${String(value)}`);
    }
  }
  for (const [input, output] of [[0, 20], [100, 0]] as const)
    assert.equal(measureSpanUsage({ "ai.usage.inputTokens": input, "ai.usage.outputTokens": output,
      "ai.usage.totalTokens": input + output }).primaryTokens, null, "coherent SDK zeros may hide missing provider counters");
  for (const extra of [{ "ai.usage.totalTokens": 999 }, { "gen_ai.usage.input_tokens": 99 },
    { "ai.usage.outputTokenDetails.reasoningTokens": 21 }, { "ai.usage.newReasoningCount": 1 }])
    assert.equal(measureSpanUsage({ ...usage(), ...extra }).primaryTokens, null);
});

test("SDK artifact selection excludes request headers and unrelated telemetry", () => {
  const raw = envelope({ "session.id": sid, ...usage(), "ai.request.headers.Authorization": "Bearer SECRET", "ai.metadata.token": "SECRET", "ai.prompt.messages": "[]" });
  raw.resourceSpans[0].scopeSpans[0].spans.push({ name: "Auth.all", attributes: [{ key: "token", value: { stringValue: "SECRET" } }] });
  const selected = selectSpans(raw);
  assert.equal(selected.length, 1);
  assert(!JSON.stringify(selected).includes("SECRET"));
  assert.equal(selected[0].attributes["session.id"], sid);
  assert.throws(() => selectSpans(envelope({ "ai.usage.inputTokens": Number.MAX_SAFE_INTEGER + 1 })), /Unsafe/);
});

test("duplicate exporter retries are counted once; conflicting identities fail", () => {
  const data = fixture(); data.spans.push(structuredClone(data.spans[1]));
  assert.equal(analyze(data).usage.primaryTokens, 120);
  data.spans[2].attributes["ai.usage.inputTokens"] = 900;
  assert.throws(() => uniqueSpans(data.spans), /Conflicting duplicate/);
  assert.equal(analyze(data).usage.primaryTokens, null);
});

test("incomplete telemetry and session inventory cannot become a known token cost", () => {
  const mutations: Array<(d: Data) => void> = [
    d => { d.spans.pop(); }, d => { d.spans.shift(); },
    d => { d.spans[1].attributes["session.id"] = "foreign"; },
    d => { d.spans[1].droppedAttributesCount = 1; },
    d => { d.spans[1].events.push({ name: "event", droppedAttributesCount: 1 }); },
    d => { d.spans[1].attributes["ai.usage.inputTokens"] = 0; },
    d => { d.spans[1].startTimeUnixNano = "not-a-number"; },
    d => { d.events.pop(); }, d => { d.collectorErrors.push("invalid OTLP"); },
    d => { d.signal = "SIGTERM"; d.exitCode = null; },
  ];
  for (const mutate of mutations) { const data = fixture(); mutate(data); assert.equal(analyze(data).usage.primaryTokens, null); }
});

test("question, directory, tool and model guards preserve the frozen study", () => {
  const mutations: Array<(d: Data) => void> = [
    d => { d.exported.info.directory = "/inherited/workspace"; },
    d => { d.spans[1].attributes["ai.prompt.messages"] = JSON.stringify([{ role: "system", content: system }, { role: "user", content: user + " Oracle: secret." }]); },
    d => { d.spans[1].attributes["ai.prompt.tools"] = ["tool"]; },
    d => { d.spans[1].attributes["ai.model.id"] = "replacement"; },
    d => { d.spans[1].attributes["ai.model.provider"] = 42; },
    d => { d.exported.messages[1].info.agent = "build"; },
    d => { d.spans[1].attributes["gen_ai.request.max_tokens"] = 32000; },
  ];
  for (const mutate of mutations) { const data = fixture(); mutate(data); assert.equal(analyze(data).structuralSuccess, false); }
});

test("unsuccessful answer retains known actual attempt cost", () => {
  const data = fixture(); data.spans[1].attributes["ai.response.text"] = "not JSON";
  data.exported.messages[1].parts[1].text = "not JSON"; data.events[1].part.text = "not JSON";
  const result = analyze(data); assert.equal(result.structuralSuccess, false); assert.equal(result.usage.primaryTokens, 120);
});

test("a fully observed output-length cap is unsuccessful but its usage still counts", () => {
  const data = fixture(); data.spans[1].attributes["ai.response.finishReason"] = "length";
  data.exported.messages[1].info.finish = "length"; data.exported.messages[1].parts[2].reason = "length"; data.events[2].part.reason = "length";
  const result = analyze(data); assert.equal(result.structuralSuccess, false); assert.equal(result.usage.primaryTokens, 120);
});

test("native retry attempts count separately without summing outer spans again", () => {
  const data = fixture(), failed = structuredClone(data.spans);
  failed[0].spanId = "earlier-root"; failed[1].spanId = "earlier-call"; failed[1].parentSpanId = "earlier-root";
  failed[0].startTimeUnixNano = "10000000"; failed[0].endTimeUnixNano = "50000000";
  failed[1].startTimeUnixNano = "20000000"; failed[1].endTimeUnixNano = "40000000";
  failed[1].status.code = 2; delete failed[1].attributes["ai.response.finishReason"];
  data.spans.unshift(...failed);
  const result = analyze(data); assert.equal(result.usage.primaryTokens, 240); assert.equal(result.nativeRetries, 1);
  delete failed[1].attributes["ai.usage.outputTokens"];
  assert.equal(analyze(data).usage.primaryTokens, null);
});

test("divergent CLI answer fails the trial while complete SDK usage remains known", () => {
  const data = fixture(); data.events[1].part.text = '{"answer":"WRONG","limitations":[]}';
  const result = analyze(data); assert.equal(result.structuralSuccess, false); assert.equal(result.usage.primaryTokens, 120);
});

test("extra exported attempt without CLI or SDK evidence leaves accounting unknown", () => {
  const data = fixture(), previous = structuredClone(data.exported.messages[1]);
  previous.info.id = "msg_earlier"; previous.info.finish = "length";
  previous.parts.forEach((p: Data) => { p.id += "_earlier"; p.messageID = "msg_earlier"; });
  previous.parts[1].text = "earlier incomplete answer"; previous.parts[2].reason = "length";
  previous.parts[2].tokens = { total: 1100, input: 700, output: 400, reasoning: 0, cache: { write: 0, read: 0 } };
  data.exported.messages.splice(1, 0, previous);
  const result = analyze(data); assert.equal(result.structuralSuccess, false); assert.equal(result.usage.primaryTokens, null);
});

test("missing, duplicate, foreign or reordered transcript identities cannot close the inventory", () => {
  const mutations: Array<(d: Data) => void> = [
    d => { d.events.splice(1, 1); }, d => { delete d.events[1].sessionID; },
    d => { d.events[2].part.messageID = "msg_wrong"; }, d => { delete d.events[1].part.id; },
    d => { d.events.push(structuredClone(d.events[1])); }, d => { d.events.reverse(); },
    d => { d.exported.messages.reverse(); }, d => { d.exported.messages[1].parts.reverse(); },
    d => { d.exported.messages[1].info.id = "msg_user"; }, d => { delete d.exported.messages[1].info.parentID; },
    d => { d.exported.messages[1].parts[1].sessionID = "ses_foreign"; },
    d => { d.exported.messages[1].parts.push({ id: "prt_unrecognized", messageID: "msg_assistant", sessionID: sid, type: "unknown" }); },
    d => { d.events[2].part.reason = "length"; },
    d => { d.events[2].part.reason = "length"; d.exported.messages[1].parts[2].reason = "length"; d.exported.messages[1].info.finish = "length"; },
    d => { d.spans[1].startTimeUnixNano = "300000000"; d.spans[1].endTimeUnixNano = "400000000"; },
  ];
  for (const mutate of mutations) { const data = fixture(); mutate(data); const result = analyze(data);
    assert.equal(result.structuralSuccess, false); assert.equal(result.usage.primaryTokens, null); }
});

test("fully observed extra assistant remains unsuccessful but every attempt cost counts", () => {
  const data = fixture(), previous = structuredClone(data.exported.messages[1]), earlier = structuredClone(data.spans);
  data.exported.messages[1].info.time.created = 100;
  previous.info.id = "msg_earlier"; previous.info.finish = "length"; previous.info.time = { created: 1, completed: 60 };
  previous.parts.forEach((p: Data) => { p.id += "_earlier"; p.messageID = "msg_earlier"; });
  previous.parts[1].time = { start: 30, end: 35 }; previous.parts[1].text = "earlier answer"; previous.parts[2].reason = "length";
  earlier[0].spanId = "earlier-root"; earlier[0].startTimeUnixNano = "10000000"; earlier[0].endTimeUnixNano = "50000000";
  earlier[1].spanId = "earlier-call"; earlier[1].parentSpanId = "earlier-root";
  earlier[1].startTimeUnixNano = "20000000"; earlier[1].endTimeUnixNano = "40000000";
  earlier[1].attributes["ai.response.finishReason"] = "length"; earlier[1].attributes["ai.response.text"] = "earlier answer";
  data.exported.messages.splice(1, 0, previous); data.spans.unshift(...earlier);
  data.events.unshift(...previous.parts.map((part: Data, i: number) => ({ type: part.type.replace("-", "_"), sessionID: sid, timestamp: 70 + i, part: structuredClone(part) })));
  const result = analyze(data); assert.equal(result.structuralSuccess, false); assert.equal(result.usage.primaryTokens, 240);
});

test("native configuration validation rejects fallback agents and provider rewrites", () => {
  const expected = clientConfig(system), actual = structuredClone(expected);
  actual.agent["utility-replay"].options = {};
  const agent = { name: "utility-replay", mode: "primary", model: { providerID: "opencode", modelID: "big-pickle" }, prompt: system, temperature: 0, tools: { bash: false, read: false } };
  assert.doesNotThrow(() => validateConfiguration(actual, agent, expected));
  assert.throws(() => validateConfiguration(actual, { ...agent, name: "build" }, expected));
  assert.throws(() => validateConfiguration(actual, { ...agent, tools: { bash: true } }, expected));
  assert.throws(() => validateConfiguration({ ...actual, provider: { opencode: { baseURL: "other" } } }, agent, expected));
  assert(ARGV.includes("--dir") && !ARGV.includes("--continue") && ARGV.includes("--session") && ARGV.includes("--attach"));
});

test("native catalog validation freezes the actual adapter and temperature capability", () => {
  const model = { id: "big-pickle", api: { npm: "@ai-sdk/openai-compatible" }, capabilities: { temperature: true } };
  const output = "opencode/big-pickle\n" + JSON.stringify(model, null, 2) + "\nopencode/other\n{}\n";
  assert.deepEqual(validateModel(output, model), model);
  assert.throws(() => validateModel(output, { ...model, capabilities: { temperature: false } }), /metadata changed/);
  assert.throws(() => validateModel(output + output, model), /ambiguous/);
  assert.throws(() => validateModel("opencode/other\n{}\n", model), /Missing/);
});

test("local OTLP receiver catches quota logs even when CLI stdout is empty", async () => {
  const notifications: string[] = [], observer = await receiver((x: string) => notifications.push(x));
  try {
    const body = { resourceLogs: [{ scopeLogs: [{ logRecords: [{ severityNumber: 17, body: { stringValue: 'FreeUsageLimitError: Free usage limit reached; Authorization=SECRET' } }] }] }] };
    const response = await fetch(observer.endpoint + "/v1/logs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    assert.equal(response.status, 200); assert.deepEqual(notifications, ["free_usage_limit"]);
    assert.deepEqual(observer.accessBlocks, ["free_usage_limit"]); assert(!JSON.stringify(observer).includes("SECRET"));
    for (const statusCode of [401, 403, 429]) {
      const nested = { resourceLogs: [{ scopeLogs: [{ logRecords: [{ severityNumber: 17, body: { stringValue: JSON.stringify({ error: { statusCode, message: "SECRET" } }) } }] }] }] };
      assert.equal(accessBlock(JSON.stringify(nested)), statusCode === 429 ? "rate_limit" : "access_denied");
      assert.equal((await fetch(observer.endpoint + "/v1/logs", { method: "POST", body: JSON.stringify(nested) })).status, 200);
    }
    assert.deepEqual(notifications, ["free_usage_limit", "access_denied", "rate_limit"]);
    assert(!JSON.stringify(observer).includes("SECRET"));
    assert.equal((await fetch(observer.endpoint + "/v1/traces", { method: "POST", headers: { "Content-Type": "application/json" }, body: "broken" })).status, 400);
    assert.equal(observer.errors.length, 1);
  } finally { await observer.close(); }
  assert.equal(accessBlock("offset 403"), null);
});

test("offline prepare rejects an unreviewed bundle before a client can be started", async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), "lean-client-test-")); t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(path.join(root, "manifest.json"), "{}");
  await assert.rejects(prepare({ bundle: root, out: path.join(root, "out") }), /reviewed CI155/);
});

test("native process helper preserves stdin and reports time cap without inference", async () => {
  const child = await execute(process.execPath, ["-e", "process.stdin.pipe(process.stdout)"], { cwd: process.cwd(), env: process.env, input: user, timeout: 10000 });
  assert.equal(child.stdout, user); assert.equal(child.exitCode, 0);
  const capped = await execute(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { cwd: process.cwd(), env: process.env, timeout: 100 });
  assert.equal(capped.timedOut, true); assert.notEqual(capped.exitCode, 0);
  const stop = new AbortController(); stop.abort();
  const cancelled = await execute(process.execPath, ["-e", "console.log('should not run')"], { cwd: process.cwd(), env: process.env, signal: stop.signal });
  assert.equal(cancelled.spawned, false); assert.equal(cancelled.stdout, "");
});

test("matrix totals reuse declared logical cells and keep missing sessions unknown", () => {
  const manifest = { sessions: [{ id: "a" }, { id: "b" }], cells: [
    { family: "kafka", condition: "native", session: "a" }, { family: "kafka", condition: "task", session: "a", reused: true },
    { family: "kafka", condition: "candidate", session: "b" }] };
  const rows = [{ id: "a", attempted: true, usage: { primaryTokens: 100 }, observedModelCalls: 1 }, { id: "b", attempted: true, usage: { primaryTokens: 70 }, observedModelCalls: 1 }];
  const result = summarize(manifest, rows); assert.equal(result.families.kafka.reductionVsNative, 0.30000000000000004);
  assert.equal(result.observedModelCalls, 2); assert.equal(result.families.kafka.primaryTotals.task, 100);
  assert.equal(summarize(manifest, rows.slice(0, 1)).families.kafka.primaryTotals.candidate, null);
  assert.equal(summarize(manifest, [{ ...rows[0], observedModelCalls: null }]).observedModelCalls, null);
  assert.equal(summarize(manifest, [{ id: "a", attempted: false }]).observedModelCalls, 0);
  assert.throws(() => parseEvents("not JSON"));
});
