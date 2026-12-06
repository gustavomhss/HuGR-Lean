import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import test from "node:test";
// @ts-expect-error Developer-only observation tooling.
import { nativeTranscript, sseDecoder, subscribeNativeEvents } from "../scripts/observed-output/utility-client-native-events.mjs";
// @ts-expect-error Developer-only observation tooling.
import { analyze, nativeEventAccessBlock, cliAccessBlock } from "../scripts/observed-output/utility-client-evidence.mjs";
// @ts-expect-error Developer-only observation tooling.
import { receiver, startNativeServer } from "../scripts/observed-output/utility-client.mjs";

type Data = Record<string, any>;
const sid = "ses_fixture", cwd = "/neutral", user = "Original question café 🧪", system = "Original system instruction.";
const answer = '{"answer":"café 🧪","limitations":[]}';
function fixture(): Data {
  const ui = { id: "msg_u", sessionID: sid, role: "user" };
  const ai = { id: "msg_a", sessionID: sid, parentID: "msg_u", role: "assistant", agent: "utility-replay",
    providerID: "opencode", modelID: "big-pickle", time: { created: 1, completed: 200 }, finish: "stop" };
  const up = { id: "prt_u", messageID: "msg_u", sessionID: sid, type: "text", text: user };
  const parts = [
    { id: "prt_s", messageID: "msg_a", sessionID: sid, type: "step-start" },
    { id: "prt_t", messageID: "msg_a", sessionID: sid, type: "text", text: answer, time: { start: 120, end: 130 } },
    { id: "prt_f", messageID: "msg_a", sessionID: sid, type: "step-finish", reason: "stop" },
  ];
  const start = structuredClone(ai) as Data; delete start.time.completed; delete start.finish;
  const events = [
    { type: "server.connected", properties: {} },
    { type: "session.created", properties: { info: { id: sid, directory: cwd, title: "Utility replay" } } },
    { type: "message.updated", properties: { sessionID: sid, info: ui } },
    { type: "message.part.updated", properties: { part: up } },
    { type: "session.status", properties: { sessionID: sid, status: { type: "busy" } } },
    { type: "message.updated", properties: { sessionID: sid, info: start } },
    { type: "message.part.updated", properties: { part: parts[0] } },
    { type: "message.part.updated", properties: { part: { ...parts[1], text: "", time: { start: 120 } } } },
    { type: "message.part.delta", properties: { sessionID: sid, messageID: "msg_a", partID: "prt_t", field: "text", delta: answer } },
    { type: "message.part.updated", properties: { part: parts[1] } },
    { type: "message.part.updated", properties: { part: parts[2] } },
    { type: "message.updated", properties: { sessionID: sid, info: ai } },
    { type: "session.status", properties: { sessionID: sid, status: { type: "idle" } } },
    { type: "session.idle", properties: { sessionID: sid } },
  ];
  const root = { name: "ai.streamText", traceId: "trace", spanId: "root", startTimeUnixNano: "100000000", endTimeUnixNano: "150000000",
    attributes: { "session.id": sid }, status: { code: 1 }, events: [], droppedAttributesCount: 0, droppedEventsCount: 0, droppedLinksCount: 0 };
  const leaf = { ...root, name: "ai.streamText.doStream", spanId: "call", parentSpanId: "root", startTimeUnixNano: "110000000", endTimeUnixNano: "140000000",
    attributes: { ...root.attributes, "ai.model.id": "big-pickle", "ai.model.provider": "opencode.chat", "gen_ai.request.max_tokens": 4096,
      "gen_ai.request.temperature": 0, "ai.usage.inputTokens": 100, "ai.usage.outputTokens": 20,
      "ai.prompt.messages": JSON.stringify([{ role: "system", content: system }, { role: "user", content: user }]),
      "ai.response.text": answer, "ai.response.finishReason": "stop" } };
  return JSON.parse(JSON.stringify({ user, system, cwd, exitCode: 0, signal: null, spans: [root, leaf],
    nativeEvents: { sessionID: sid, records: events.map((event, sequence) => ({ sequence, receivedAt: 210 + sequence, event: { ...event, id: "opaque_" + sequence } })) },
    exported: { info: { id: sid, directory: cwd }, messages: [{ info: ui, parts: [up] }, { info: ai, parts }] } }));
}
function renumber(data: Data) { data.nativeEvents.records.forEach((r: Data, i: number) => { r.sequence = i; }); }

test("native SSE transcript uses native IDs/parts and independent SDK costs", () => {
  const data = fixture(), result = analyze(data);
  assert.equal(result.structuralSuccess, true, JSON.stringify(result.problems)); assert.equal(result.usage.primaryTokens, 120);
  assert.equal(result.transcriptMatches.length, 1); assert.equal(data.events, undefined);
  data.nativeEvents.records[4].event.id = "opaque_z"; data.nativeEvents.records[5].event.id = "opaque_a";
  assert.equal(analyze(data).structuralSuccess, true, "opaque event IDs are never sorted");
});

test("native SSE incomplete, foreign, reordered and mutable final records fail accounting", () => {
  const mutations: Array<(d: Data) => void> = [
    d => d.nativeEvents.records.splice(7, 1), d => d.nativeEvents.records.splice(9, 1),
    d => d.nativeEvents.records.splice(11, 1), d => d.nativeEvents.records.splice(12, 1),
    d => { d.nativeEvents.records[8].event.properties.partID = "unknown"; },
    d => { d.nativeEvents.records[5].event.properties.info.time.created = 999; },
    d => { d.nativeEvents.records[9].event.properties.part.sessionID = "foreign"; },
    d => { d.nativeEvents.records[9].event.id = d.nativeEvents.records[8].event.id; },
    d => { d.nativeEvents.records[8].event.properties.field = "tokens"; },
    d => { d.nativeEvents.records.splice(5, 0, { sequence: 0, receivedAt: 215, event: { id: "unknown", type: "llm.unknown-cost", properties: {} } }); },
    d => { const changed = structuredClone(d.nativeEvents.records[9]); changed.event.id += "changed"; changed.event.properties.part.text = "WRONG"; d.nativeEvents.records.splice(10, 0, changed); },
    d => { [d.nativeEvents.records[7], d.nativeEvents.records[9]] = [d.nativeEvents.records[9], d.nativeEvents.records[7]]; },
  ];
  for (const mutate of mutations) { const data = fixture(); mutate(data); renumber(data); const result = analyze(data);
    assert.equal(result.structuralSuccess, false); assert.equal(result.usage.primaryTokens, null, JSON.stringify(result.problems)); }
});

test("fully observed native invalid answer/cap retain cost; text disagreement stays unsuccessful", () => {
  for (const capped of [false, true]) {
    const data = fixture();
    if (capped) {
      data.spans[1].attributes["ai.response.finishReason"] = "length";
      data.exported.messages[1].info.finish = "length"; data.exported.messages[1].parts[2].reason = "length";
      data.nativeEvents.records[10].event.properties.part.reason = "length"; data.nativeEvents.records[11].event.properties.info.finish = "length";
    } else {
      data.spans[1].attributes["ai.response.text"] = "not JSON"; data.exported.messages[1].parts[1].text = "not JSON";
      data.nativeEvents.records[8].event.properties.delta = "not JSON"; data.nativeEvents.records[9].event.properties.part.text = "not JSON";
    }
    const result = analyze(data); assert.equal(result.structuralSuccess, false); assert.equal(result.usage.primaryTokens, 120);
  }
  const mismatched = fixture(); mismatched.nativeEvents.records[9].event.properties.part.text = "different final SSE text";
  assert.equal(analyze(mismatched).structuralSuccess, false); assert.equal(analyze(mismatched).usage.primaryTokens, 120);
  const data = fixture(); data.spans[1].attributes["ai.response.text"] = "different SDK text";
  const result = analyze(data); assert.equal(result.structuralSuccess, false); assert.equal(result.usage.primaryTokens, 120);
});

test("native busy repetitions are state, harmless empty summary/diff are not attempts", () => {
  const data = fixture();
  const extra = [
    { type: "session.status", properties: { sessionID: sid, status: { type: "busy" } } },
    { type: "session.updated", properties: { info: { id: sid, directory: cwd, title: "Utility replay", summary: { additions: 0, deletions: 0, files: 0 } } } },
    { type: "session.diff", properties: { sessionID: sid, diff: [] } },
  ].map((event, i) => ({ sequence: 0, receivedAt: 215, event: { ...event, id: "extra_" + i } }));
  data.nativeEvents.records.splice(5, 0, ...extra); renumber(data);
  const result = analyze(data); assert.equal(result.structuralSuccess, true, JSON.stringify(result.problems)); assert.equal(result.observedModelCalls, 1);
  data.nativeEvents.records[7].event.properties.diff.push({ before: "a", after: "b" }); assert.equal(analyze(data).usage.primaryTokens, null);
});

test("captured failed v4 streams replay native registry metadata without qualifying the attempts", () => {
  // Byte-exact failed native attempts. This only replays the SSE ledger; it supplies no export or SDK evidence.
  const captures = [
    { directory: "native-events-v4-failed", hash: "afa7f0d46ed5e90f553361cfa2042934e9b9665e263f3bd22f193138e95d07f8", events: 68, catalogs: 1, integrations: 0 },
    { directory: "native-events-v4-integration-failed", hash: "044b8bd8dd359cb660aebf7bf28956955150b6050633aabe02d051de8a816556", events: 72, catalogs: 2, integrations: 1 },
  ];
  for (const capture of captures) {
    const bytes = readFileSync(new URL(`../fixtures/observed-output/utility-client/${capture.directory}/native-events.sse`, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), capture.hash);
    const events: Data[] = [], decoder = sseDecoder((event: Data) => events.push(event)); decoder.push(bytes); decoder.finish();
    assert.equal(events.length, capture.events); assert.equal(events.filter(e => e.type === "plugin.added").length, 45);
    assert.equal(events.filter(e => e.type === "catalog.updated").length, capture.catalogs);
    assert.equal(events.filter(e => e.type === "reference.updated").length, 1);
    assert.equal(events.filter(e => e.type === "integration.updated").length, capture.integrations);
    const records = events.map((event, sequence) => ({ sequence, receivedAt: 0, event })); // Replay receipts, not native timestamps.
    const result = nativeTranscript({ records, sessionID: events.find(e => e.type === "session.created")!.properties.info.id });
    assert.equal(result.ready, true); assert.deepEqual(result.problems, []);
  }
});

test("only pinned registry metadata with exact payloads is admitted after readiness", () => {
  const allowed = [
    { type: "plugin.added", properties: { id: "core/config-reference" } },
    { type: "catalog.updated", properties: {} }, { type: "reference.updated", properties: {} }, { type: "integration.updated", properties: {} },
  ];
  for (const event of allowed) for (const at of [1, 8, 14]) {
    const data = fixture(); data.nativeEvents.records.splice(at, 0, { sequence: 0, receivedAt: 210, event: { id: "metadata", ...event } }); renumber(data);
    const result = analyze(data); assert.equal(result.structuralSuccess, true, JSON.stringify(result.problems)); assert.equal(result.usage.primaryTokens, 120);
  }
  const rejected = [
    { type: "plugin.added", properties: { id: "unrecognized-plugin" } }, { type: "plugin.added", properties: {} },
    { type: "plugin.added", properties: { id: "agent", sessionID: sid } },
    { type: "catalog.updated", properties: { messageID: "msg_a" } }, { type: "reference.updated", properties: { partID: "prt_s" } },
    { type: "catalog.updated", properties: null }, { type: "reference.updated", properties: [] },
    { type: "integration.updated", properties: { integrationID: "opencode" } },
    { type: "integration.updated", properties: { sessionID: sid } }, { type: "integration.updated", properties: [] },
    { type: "integration.connection.updated", properties: { integrationID: "opencode" } },
    { type: "integration.connection.updated", properties: {} },
    { type: "llm.unknown-cost", properties: {} },
  ];
  for (const event of rejected) {
    const data = fixture(); data.nativeEvents.records.splice(6, 0, { sequence: 0, receivedAt: 215, event: { id: "metadata", ...event } }); renumber(data);
    assert.equal(analyze(data).usage.primaryTokens, null, JSON.stringify(event));
  }
});

test("native retry evidence cannot disappear behind a fully observed final response", () => {
  const data = fixture(), retry = { sequence: 0, receivedAt: 60, event: { id: "retry", type: "session.status", properties: {
    sessionID: sid, status: { type: "retry", attempt: 1, next: 70, message: "transient" } } } };
  data.nativeEvents.records.splice(6, 0, retry); renumber(data);
  assert.equal(analyze(data).usage.primaryTokens, null);
  const failed = structuredClone(data.spans);
  failed[0].spanId = "earlier-root"; failed[0].startTimeUnixNano = "10000000"; failed[0].endTimeUnixNano = "50000000";
  failed[1].spanId = "earlier-call"; failed[1].parentSpanId = "earlier-root"; failed[1].startTimeUnixNano = "20000000"; failed[1].endTimeUnixNano = "40000000";
  failed[1].status.code = 2; delete failed[1].attributes["ai.response.finishReason"]; data.spans.unshift(...failed);
  assert.equal(analyze(data).usage.primaryTokens, 240);
  retry.event.properties.status.attempt = 5; assert.equal(analyze(data).usage.primaryTokens, null); retry.event.properties.status.attempt = 1;
  retry.event.properties.status.next = 400; assert.equal(analyze(data).usage.primaryTokens, null);
});

test("native event readiness needs a complete frame and preserves split UTF-8", () => {
  const values: Data[] = [], decoder = sseDecoder((x: Data) => values.push(x));
  const bytes = Buffer.from('event: message\r\ndata: {"text":"café 🧪"}\r\n\r\n');
  for (let i = 0; i < bytes.length - 1; i++) decoder.push(bytes.subarray(i, i + 1));
  assert.equal(values.length, 0); decoder.push(bytes.subarray(-1)); decoder.finish(); assert.deepEqual(values, [{ text: "café 🧪" }]);
  for (const input of ['data: {"x":1}\n', 'id: cursor\n\n', 'retry: 10\n\n', 'data: broken\n\n'])
    assert.throws(() => { const d = sseDecoder(() => {}); d.push(Buffer.from(input)); d.finish(); });
  assert.throws(() => sseDecoder(() => {}, 1).push(Buffer.from("xx")), /limit/);
});

test("native SSE EOF before intentional close fails instead of reconnecting", async () => {
  let requests = 0;
  const server = createServer((_, res) => { requests++; res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.end('data: {"id":"ready","type":"server.connected","properties":{}}\n\n'); });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const endpoint = `http://127.0.0.1:${(server.address() as any).port}`;
    const stream = await subscribeNativeEvents(endpoint, { cwd, deadline: performance.now() + 3000 });
    await assert.rejects(stream.waitFor(() => false), /ended|interrupted/); await stream.close();
    assert.equal(requests, 1); assert.equal(stream.status().reconnects, 0); assert(stream.errors.length > 0);
  } finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
});

test("native socket termination needs intentional cleanup, an intact frame and its normal owner receipt", async () => {
  for (const variant of ["normal", "missing-receipt", "forced", "foreign-owner", "early", "partial", "external-abort"]) {
    let response: any, stream: any;
    const abort = new AbortController();
    const server = createServer((_, res) => { response = res; res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.write('data: {"id":"ready","type":"server.connected","properties":{}}\n\n'); });
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const endpoint = `http://127.0.0.1:${(server.address() as any).port}`;
    try {
      stream = await subscribeNativeEvents(endpoint, { cwd, deadline: performance.now() + 3000, signal: abort.signal });
      if (variant !== "early") stream.beginClose();
      const ended = assert.rejects(stream.waitFor(() => false));
      if (variant === "partial") {
        const before = stream.status().bytes;
        response.write('data: {"id":"unfinished"}');
        while (stream.status().bytes === before && !stream.status().ended) await new Promise<void>(resolve => setImmediate(resolve));
      }
      if (variant === "external-abort") abort.abort(); else response.destroy();
      await ended;
      const receipt = { cleanupRequested: true, spawned: true, pid: process.pid, url: variant === "foreign-owner" ? "http://127.0.0.1:1" : endpoint,
        closedAt: new Date().toISOString(), timedOut: false, truncated: false, forced: variant === "forced", failure: undefined, signal: "SIGTERM", exitCode: null };
      await stream.close(variant === "missing-receipt" ? undefined : receipt);
      const status = stream.status();
      assert.equal(status.termination.expected, variant === "normal", variant);
      if (variant === "normal") {
        assert.deepEqual(status.errors, []); assert.equal(status.termination.causeCode, "UND_ERR_SOCKET");
        assert.equal(status.termination.message, "terminated"); assert.equal(status.termination.afterIntentionalClose, true);
      } else assert(status.errors.length > 0, variant);
      if (variant === "early") assert.equal(status.termination.afterIntentionalClose, false);
      if (variant === "partial") assert.equal(status.termination.frameComplete, false);
    } finally { await stream?.close(); server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
  }
});

test("native subscriber cannot become ready before its complete connected event", async () => {
  let response: any, received!: () => void, resolved = false;
  const request = new Promise<void>(resolve => { received = resolve; });
  const server = createServer((_, res) => { response = res; res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.write('data: {"id":"ready","type":"server.connected","properties":{}}\n'); received(); });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const pending = subscribeNativeEvents(`http://127.0.0.1:${(server.address() as any).port}`, { cwd, deadline: performance.now() + 3000 })
    .then((stream: any) => { resolved = true; return stream; });
  try {
    await request; await new Promise<void>(resolve => setImmediate(resolve)); assert.equal(resolved, false);
    response.write("\n"); const stream = await pending; assert.equal(stream.status().ready, true); await stream.close();
  } finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
});

test("owned native backend cleanup cancels the child and does not assume port zero", async () => {
  const stop = new AbortController();
  const backend = await startNativeServer(process.execPath, { cwd: process.cwd(), env: process.env, deadline: performance.now() + 5000, signal: stop.signal,
    argv: ["-e", "console.log('opencode server listening on http://127.0.0.1:4096'); setInterval(() => {}, 1000)"] });
  assert.equal(backend.url, "http://127.0.0.1:4096"); stop.abort();
  const result = await backend.close(); assert.equal(result.cleanupRequested, true); assert.equal(result.forced, false); assert.equal(result.timedOut, false);
});

test("evidence collector does not complete merely because some telemetry arrived", async () => {
  const observer = await receiver(), stop = new AbortController();
  try {
    const pending = observer.waitFor(() => false, { deadline: performance.now() + 3000, signal: stop.signal });
    stop.abort(); await assert.rejects(pending, /aborted/);
  } finally { await observer.close(); }
});


test("quota classification uses error channels, never prompt or answer vocabulary", async () => {
  for (const message of ["Rate limit exceeded", "google/gemma is temporarily rate-limited upstream"]) {
    assert.equal(nativeEventAccessBlock({ type: "session.status", properties: { status: { type: "retry", message } } }), "rate_limit");
    assert.equal(nativeEventAccessBlock({ type: "session.error", properties: { error: { message } } }), "rate_limit");
    assert.equal(nativeEventAccessBlock({ type: "message.part.delta", properties: { delta: message } }), null);
    assert.equal(cliAccessBlock(JSON.stringify({ type: "text", part: { text: message } }), "", false), null);
    assert.equal(cliAccessBlock(JSON.stringify({ type: "error", error: { message } }), "", false), "rate_limit");
  }
  const phrase = 'RateLimitError HTTP 429 statusCode:429';
  assert.equal(nativeEventAccessBlock({ type: "message.part.delta", properties: { delta: phrase } }), null);
  assert.equal(nativeEventAccessBlock({ type: "message.part.updated", properties: { part: { type: "text", text: phrase } } }), null);
  assert.equal(cliAccessBlock(JSON.stringify({ type: "text", part: { text: phrase } }), phrase, false), null);
  assert.equal(nativeEventAccessBlock({ type: "session.error", properties: { error: { message: phrase } } }), "rate_limit");
  assert.equal(cliAccessBlock(JSON.stringify({ type: "error", error: { message: phrase } }), "", false), "rate_limit");
  const observer = await receiver();
  try {
    const logRecord = { severityNumber: 9, body: { stringValue: phrase } };
    const log = { resourceLogs: [{ scopeLogs: [{ logRecords: [logRecord] }] }] };
    await fetch(observer.endpoint + "/v1/logs", { method: "POST", body: JSON.stringify(log) });
    assert.deepEqual(observer.accessBlocks, []);
    logRecord.severityNumber = 17;
    await fetch(observer.endpoint + "/v1/logs", { method: "POST", body: JSON.stringify(log) });
    assert.deepEqual(observer.accessBlocks, ["rate_limit"]);
  } finally { await observer.close(); }
});


test("native retry order must match the ordered SDK failure/resumption gaps", () => {
  const data = fixture();
  const failed = [structuredClone(data.spans), structuredClone(data.spans)];
  for (const [i, pair] of failed.entries()) {
    pair[0].spanId = `failed-root-${i}`; pair[1].spanId = `failed-call-${i}`; pair[1].parentSpanId = pair[0].spanId;
    pair[0].startTimeUnixNano = i === 0 ? "10000000" : "55000000"; pair[0].endTimeUnixNano = i === 0 ? "50000000" : "80000000";
    pair[1].startTimeUnixNano = i === 0 ? "20000000" : "60000000"; pair[1].endTimeUnixNano = i === 0 ? "40000000" : "70000000";
    pair[1].status.code = 2; delete pair[1].attributes["ai.response.finishReason"];
  }
  data.spans.unshift(...failed.flat());
  const retries = [50, 90].map((next, i) => ({ sequence: 0, receivedAt: next, event: { id: `retry-${i}`, type: "session.status",
    properties: { sessionID: sid, status: { type: "retry", attempt: i + 1, next, message: "transient" } } } }));
  data.nativeEvents.records.splice(6, 0, ...retries); renumber(data);
  assert.equal(analyze(data).usage.primaryTokens, 360);
  retries[0]!.event.properties.status.next = 90; retries[1]!.event.properties.status.next = 50;
  assert.equal(analyze(data).usage.primaryTokens, null);
});
