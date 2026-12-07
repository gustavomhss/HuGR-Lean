import assert from "node:assert/strict";
import { request } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
// @ts-expect-error Developer-only observer does not ship declarations.
import { CLEANUP_BOUNDS, closeNativeObservation, lifecycleProblems, normalBackendReceipt } from "../scripts/observed-output/utility-client-lifecycle.mjs";
// @ts-expect-error Developer-only receiver does not ship declarations.
import { lifecycleReceiver, RECEIVER_DRAIN_MILLISECONDS } from "../scripts/observed-output/utility-client-lifecycle-receiver.mjs";
// @ts-expect-error Unchanged developer-only SDK evidence reader.
import { measureSpanUsage } from "../scripts/observed-output/utility-client-evidence.mjs";
// @ts-expect-error Developer-only Linux process owner.
import { execute } from "../scripts/observed-output/utility-client-lifecycle-process.mjs";

type Data = Record<string, any>;
const url = "http://127.0.0.1:43657";
function backendReceipt(): Data {
  return { cleanupRequested: true, spawned: true, pid: 42, url, shutdownGraceMilliseconds: 5000,
    terminationRequestedAt: "2026-12-06T18:00:00.001Z", closedAt: "2026-12-06T18:00:00.002Z",
    timedOut: false, truncated: false, forced: false, signal: "SIGTERM", exitCode: null,
    mechanism: "linux-prctl-child-subreaper", subreaper: true, cleanupComplete: true, remainingChildren: [], remainingProcessGroupObserved: false,
    killedPids: [], supervisor: { pid: 40, exitCode: 0, signal: null, inheritedPipesForced: false }, supervisorPID: 40,
    worker: { pid: 42, pgid: 42, ppid: 40, starttime: "10000" } };
}
function fixture(): Data {
  return { backendReceipt: backendReceipt(), backendURL: url,
    eventsStatus: { ready: true, ended: true, intentionalClose: true, termination: { expected: true, frameComplete: true }, errors: [] },
    lifecycle: { eventsCloseRequestedAt: "2026-12-06T18:00:00.000Z", eventsClosedAt: "2026-12-06T18:00:00.001Z",
      backendCloseRequestedAt: "2026-12-06T18:00:00.001Z", backendClosedAt: "2026-12-06T18:00:00.002Z",
      receiverCloseRequestedAt: "2026-12-06T18:00:00.002Z", receiverClosedAt: "2026-12-06T18:00:00.003Z", errors: [] } };
}

test("local SSE cancellation never substitutes for a normal owned backend receipt", () => {
  assert.deepEqual(lifecycleProblems(fixture()), []);
  const mutations: ((row: Data) => void)[] = [
    row => { row.forced = true; }, row => { row.signal = "SIGKILL"; }, row => { row.exitCode = 1; row.signal = null; },
    row => { row.cleanupRequested = false; }, row => { row.spawned = false; }, row => { row.pid = 0; },
    row => { row.url = "http://127.0.0.1:43658"; }, row => { row.timedOut = true; }, row => { row.truncated = true; },
    row => { row.failure = "failed"; }, row => { row.shutdownGraceMilliseconds = 30000; },
    row => { row.terminationRequestedAt = null; }, row => { row.closedAt = "2026-12-06T17:59:59Z"; },
    row => { row.cleanupComplete = false; }, row => { row.remainingChildren.push({ pid: 43 }); },
    row => { row.remainingProcessGroupObserved = true; }, row => { row.supervisor.inheritedPipesForced = true; },
    row => { row.worker.ppid = 999; }, row => { row.killedPids.push(43); },
  ];
  for (const mutate of mutations) {
    const data = fixture(); mutate(data.backendReceipt);
    assert.equal(normalBackendReceipt(data.backendReceipt, url), false);
    assert(lifecycleProblems(data).includes("native backend cleanup failed or exceeded its bound"));
    assert.equal(data.eventsStatus.termination.frameComplete, true, "A complete frame must not release forced cleanup");
  }
  const normalExit = backendReceipt(); normalExit.signal = null; normalExit.exitCode = 0;
  assert.equal(normalBackendReceipt(normalExit, url), true);
});

test("complete frames also require a completed expected event termination and ordered cleanup", () => {
  const changes: ((data: Data) => void)[] = [
    data => { data.eventsStatus.ended = false; }, data => { data.eventsStatus.termination.expected = false; },
    data => { data.eventsStatus.termination.frameComplete = false; }, data => { data.eventsStatus.errors.push("lost event"); },
    data => { data.lifecycle.receiverCloseRequestedAt = "2026-12-06T17:59:59Z"; },
    data => { data.lifecycle.errors.push("OTLP sockets forced"); }, data => { delete data.lifecycle.eventsClosedAt; },
  ];
  for (const change of changes) { const data = fixture(); change(data); assert(lifecycleProblems(data).length > 0); }
});

test("close awaits the owned SSE, keeps telemetry through backend exit, then drains the receiver", async () => {
  const order: string[] = [], spans = ["known SDK attempt"];
  const closed = await closeNativeObservation({
    stream: { close: async () => { order.push("SSE cancel"); await delay(1); order.push("SSE ended"); }, status: () => ({ ended: true }) },
    backend: { close: async () => { order.push("backend SIGTERM"); await delay(1); spans.push("late SDK span"); order.push("backend closed"); return backendReceipt(); } },
    observer: { close: async () => { order.push("receiver closed"); assert.deepEqual(spans, ["known SDK attempt", "late SDK span"]); return { forced: false }; } },
  });
  assert.deepEqual(order, ["SSE cancel", "SSE ended", "backend SIGTERM", "backend closed", "receiver closed"]);
  assert.deepEqual(closed.lifecycle.errors, []); assert.equal(closed.backendReceipt.forced, false);
  assert.equal(typeof closed.lifecycle.eventsClosedAt, "string");
});

test("a delayed cancelled SSE completion cannot prevent backend and receiver cleanup", async () => {
  const order: string[] = [], started = performance.now();
  const closed = await closeNativeObservation({
    stream: { close: () => { order.push("owned fetch already aborted"); return new Promise(() => {}); } },
    backend: { close: async () => { order.push("backend closed"); return backendReceipt(); } },
    observer: { close: async () => { order.push("receiver closed"); return { forced: false }; } },
  });
  assert.deepEqual(order, ["owned fetch already aborted", "backend closed", "receiver closed"]);
  assert.match(closed.lifecycle.errors.join(";"), /SSE cancellation did not settle/);
  assert.equal(closed.lifecycle.eventsClosedAt, null, "A timed-out await is not proof of event stream closure");
  assert.equal(typeof closed.lifecycle.eventsWaitFinishedAt, "string");
  assert(performance.now() - started >= CLEANUP_BOUNDS.eventsCloseMilliseconds - 20);
  assert(performance.now() - started < CLEANUP_BOUNDS.eventsCloseMilliseconds + 1500);
});

test("an incomplete OTLP request is destroyed within the drain bound without erasing known usage", async () => {
  const receiver = await lifecycleReceiver();
  const attributes = { "ai.usage.inputTokens": 42, "ai.usage.outputTokens": 7, "ai.usage.totalTokens": 49 };
  const envelope = { resourceSpans: [{ scopeSpans: [{ spans: [{ name: "ai.streamText.doStream", traceId: "known", spanId: "attempt", attributes:
    Object.entries(attributes).map(([key, value]) => ({ key, value: { intValue: String(value) } })) }] }] }] };
  const response = await fetch(receiver.endpoint + "/v1/traces", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(envelope) });
  assert.equal(response.status, 200); await response.text();
  const partial = request(receiver.endpoint + "/v1/traces", { method: "POST", headers: { "content-type": "application/json", "content-length": "10000" } });
  partial.on("error", () => {}); partial.write('{"resourceSpans":');
  const waitUntil = performance.now() + 1000;
  while (receiver.status().pendingRequests === 0 && performance.now() < waitUntil) await delay(5);
  assert.equal(receiver.status().pendingRequests, 1);
  const started = performance.now(), closing = receiver.close(); assert.equal(receiver.close(), closing, "Close is idempotent");
  const receipt = await closing;
  assert.equal(receipt.forced, true); assert(receipt.destroyedConnections >= 1);
  assert(performance.now() - started >= RECEIVER_DRAIN_MILLISECONDS - 20); assert(performance.now() - started < RECEIVER_DRAIN_MILLISECONDS + 1500);
  assert.match(receiver.errors.join(";"), /drain exceeded its bound/);
  assert.equal(receiver.spans.length, 1); assert.equal(measureSpanUsage(receiver.spans[0].attributes, { openRouter: false }).primaryTokens, 49);
  assert.equal(receiver.status().pendingRequests, 0); partial.destroy();
});

test("the admitted process owner reaps a detached child that inherits stdout after its leader exits", { skip: process.platform !== "linux" }, async () => {
  const source = `
    const { spawn } = require('node:child_process');
    const child = spawn(process.execPath, ['-e', 'process.on("SIGTERM",()=>{});setInterval(()=>{},1000)'],
      { detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
    console.log('owned-detached=' + child.pid); child.unref();
  `;
  const started = performance.now();
  const receipt = await execute(process.execPath, ["-e", source], { cwd: process.cwd(), env: process.env, timeout: 5000 });
  assert.equal(receipt.exitCode, 0); assert.equal(receipt.signal, null); assert.equal(receipt.forced, true);
  assert.equal(receipt.cleanupComplete, true); assert.deepEqual(receipt.remainingChildren, []);
  assert.equal(receipt.remainingProcessGroupObserved, false); assert.equal(receipt.supervisor.inheritedPipesForced, false);
  const child = Number(/owned-detached=(\d+)/.exec(receipt.stdout)?.[1]);
  assert(Number.isSafeInteger(child) && child > 0); assert(receipt.killedPids.includes(child)); assert(receipt.reapedPids.includes(child));
  assert.throws(() => process.kill(child, 0), { code: "ESRCH" });
  assert(performance.now() - started < 2500, "Inherited stdout cannot hold completion until the work deadline");
});

test("the admitted process owner preserves literal output and records forced SIGTERM cleanup", { skip: process.platform !== "linux" }, async () => {
  const stop = new AbortController();
  const receipt = await execute(process.execPath, ["-e", `process.on('SIGTERM',()=>{});console.log('literal-ready');setInterval(()=>{},1000)`],
    { cwd: process.cwd(), env: process.env, signal: stop.signal, timeout: 6000, onStdout: () => stop.abort() });
  assert.equal(receipt.stdout, "literal-ready\n"); assert.equal(receipt.stderr, ""); assert.equal(receipt.forced, true);
  assert.equal(receipt.signal, "SIGKILL"); assert.equal(receipt.shutdownGraceMilliseconds, 1500);
  assert.equal(receipt.cleanupComplete, true); assert.deepEqual(receipt.remainingChildren, []);
  assert.equal(receipt.remainingProcessGroupObserved, false);
  assert(Date.parse(receipt.forceRequestedAt) - Date.parse(receipt.terminationRequestedAt) >= 1480);
});

test("the qualified Node 24 SSE cancellation remains effective after garbage collection", { skip: process.platform !== "linux" || !process.version.startsWith("v24.") }, async () => {
  const module = new URL("../scripts/observed-output/utility-client-native-events.mjs", import.meta.url).href;
  const source = `
    import { createServer } from 'node:http';
    import { setTimeout as delay } from 'node:timers/promises';
    import { subscribeNativeEvents } from ${JSON.stringify(module)};
    const server = createServer((_req,res) => {
      res.writeHead(200, {'content-type':'text/event-stream'});
      res.write('data: {"id":"evt_ready","type":"server.connected","properties":{}}\\n\\n');
    });
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    const study = new AbortController(), backend = new AbortController();
    const stream = await subscribeNativeEvents('http://127.0.0.1:'+server.address().port,
      {cwd:process.cwd(),deadline:performance.now()+5000,signal:AbortSignal.any([study.signal,backend.signal])});
    for(let index=0;index<8;index++){global.gc();await delay(5);}
    let ended = false; const closing = stream.close();
    await Promise.race([closing.then(()=>{ended=true}),delay(800)]);
    const beforeServerClosed=ended, statusBeforeServerClosed=stream.status();
    server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await closing;
    console.log(JSON.stringify({node:process.version,beforeServerClosed,statusBeforeServerClosed}));
    if(!beforeServerClosed)process.exitCode=1;
  `;
  const receipt = await execute(process.execPath, ["--expose-gc", "--input-type=module", "-e", source], { cwd: process.cwd(), env: process.env, timeout: 6000 });
  assert.equal(receipt.exitCode, 0, receipt.stdout); assert.equal(receipt.forced, false);
  const result = JSON.parse(receipt.stdout); assert.equal(result.beforeServerClosed, true);
  assert.equal(result.statusBeforeServerClosed.ended, true); assert.equal(result.statusBeforeServerClosed.termination.expected, true);
  assert.deepEqual(result.statusBeforeServerClosed.errors, []);
});
