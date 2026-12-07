// Prospective diagnostic only; never substitute this module into frozen P11/P12.
// Donor: gustavomhss/HuGR-Lean at 80c272530e37173669b3d5192e2d7b6d383e447d,
// byte-identical engine source at 3ca6ca31fd295cd8d313da84e31062392cf8b7be.
// License: MIT, Copyright (c) 2026 gmhelmold; see repository LICENSE at that commit.
// Donor path: scripts/observed-output/utility-client-lifecycle.mjs, observeNativeSession.
// Changes: diagnostic process import and fixed abort reasons only. All evidence/cleanup
// gates and bounds are reused directly from the immutable historical module below.
import assert from "node:assert/strict";
import { MODEL, ARGV, SERVER_ARGV } from "../utility-client.mjs";
import { execute, startNativeServer, OBSERVER_ABORT_REASONS } from "./process.mjs";
import { analyze, nativeEventAccessBlock, cliAccessBlock } from "../utility-client-evidence.mjs";
import { nativeJSON, nativeTranscript, subscribeNativeEvents } from "../utility-client-native-events.mjs";
import { lifecycleReceiver } from "../utility-client-lifecycle-receiver.mjs";
import { CLEANUP_BOUNDS, LIFECYCLE, closeNativeObservation, lifecycleProblems } from "../utility-client-lifecycle.mjs";
export { CLEANUP_BOUNDS, LIFECYCLE, closeNativeObservation, lifecycleProblems, normalBackendReceipt } from "../utility-client-lifecycle.mjs";
const DEADLINE = 300000, json = value => JSON.stringify(value, null, 2) + "\n";
const remaining = deadline => { const ms = deadline - performance.now(); assert(Number.isFinite(ms) && ms > 0, "Native session deadline exhausted"); return ms; };

export async function observeNativeSession({ opencode, cwd, env, user, system, model = MODEL.native, title = "Utility replay",
  expectedResponseModel = null, expectedResponseProvider = MODEL.responseProvider, allowedResponseModels = MODEL.allowedResponseModels,
  timeout = DEADLINE, signal, onAccessBlock = () => {}, save = async () => {} }) {
  const started = performance.now(), deadline = started + timeout, stop = new AbortController();
  const studySignal = AbortSignal.any([stop.signal, signal].filter(Boolean));
  const [providerID, ...modelParts] = model.split("/"), expectedModel = { providerID, modelID: modelParts.join("/") };
  let lifecycle, backend, backendReceipt, stream, nativeSessionID, sessionReceipt, execution, exportReceipt, exported, failure, evidenceReadyAt, finalAnalysis;
  assert(Number.isFinite(timeout) && timeout > 0, "Native session timeout must be positive");
  const config = JSON.parse(env.OPENCODE_CONFIG_CONTENT);
  const observer = await lifecycleReceiver(block => { onAccessBlock(block); stop.abort(OBSERVER_ABORT_REASONS.telemetryBlock); });
  const localEnv = { ...env, OTEL_EXPORTER_OTLP_ENDPOINT: "", OPENCODE_CONFIG_CONTENT:
    json({ ...config, experimental: { ...config.experimental, openTelemetry: false } }) };
  const headers = env.OPENCODE_SERVER_PASSWORD ? { Authorization: "Basic " + Buffer.from(
    (env.OPENCODE_SERVER_USERNAME ?? "opencode") + ":" + env.OPENCODE_SERVER_PASSWORD).toString("base64") } : {};
  const review = extra => analyze({ spans: observer.spans, nativeEvents: { records: stream?.records ?? [], sessionID: nativeSessionID },
    exported, user, system, cwd, expectedModel, expectedResponseModel, expectedResponseProvider, allowedResponseModels,
    exitCode: execution?.exitCode, signal: execution?.signal,
    collectorErrors: [...observer.errors, ...(stream?.errors ?? []), ...extra] });
  try {
    backend = await startNativeServer(opencode, { cwd, env: { ...env, OTEL_EXPORTER_OTLP_ENDPOINT: observer.endpoint }, deadline, signal: studySignal });
    const live = AbortSignal.any([studySignal, backend.signal]);
    await save("backend-ready.json", json({ argv: SERVER_ARGV, url: backend.url, readyAt: backend.readyAt, lifecycle: LIFECYCLE,
      pid: backend.pid, ownership: backend.ownership }));
    stream = await subscribeNativeEvents(backend.url, { cwd, deadline, signal: live, headers, onFailure: () => stop.abort(OBSERVER_ABORT_REASONS.sseFailure),
      onEvent: event => { const block = nativeEventAccessBlock(event); if (block) { onAccessBlock(block); stop.abort(OBSERVER_ABORT_REASONS.eventBlock); }
        if (event.type === "session.error") stop.abort(OBSERVER_ABORT_REASONS.sessionError); } });
    const created = await nativeJSON(backend.url, "/session", { cwd, deadline, signal: live, headers,
      body: { title, permission: ["question", "plan_enter", "plan_exit"].map(permission => ({ permission, action: "deny", pattern: "*" })) } });
    assert(typeof created.id === "string" && /^ses_[A-Za-z0-9]+$/.test(created.id), "Missing native session identity");
    nativeSessionID = created.id;
    assert(created.directory === cwd && created.title === title && !created.parentID, "Native fresh session has unexpected scope/title/history");
    await stream.waitFor(() => stream.records.some(r => r.event.type === "session.created" && r.event.properties.info?.id === nativeSessionID));
    const empty = await nativeJSON(backend.url, `/session/${nativeSessionID}/message`, { cwd, deadline, signal: live, headers });
    assert.deepEqual(empty, [], "Native fresh session contains history");
    const argv = ARGV.map(a => a === "{neutral-cwd}" ? cwd : a === "{native-server}" ? backend.url : a === "{native-session}" ? nativeSessionID :
      a === MODEL.native ? model : a === "Utility replay" ? title : a);
    sessionReceipt = { sessionID: nativeSessionID, created, initialMessages: empty, subscriptionReady: true, argv,
      submitted: false, observation: "official native SSE stream; CLI stdout retained separately" };
    const initial = nativeTranscript({ records: stream.records, sessionID: nativeSessionID, requireComplete: false });
    assert.deepEqual(initial.problems, [], "Native session creation stream is inconsistent");
    execution = await execute(opencode, argv, { cwd, env: localEnv, input: user, timeout: remaining(deadline), signal: live });
    sessionReceipt.submitted = execution.spawned;
    const block = cliAccessBlock(execution.stdout, execution.stderr, execution.exitCode !== 0);
    if (block) { onAccessBlock(block); stop.abort(OBSERVER_ABORT_REASONS.cliBlock); }
    assert(execution.exitCode === 0 && !execution.signal && !execution.timedOut && !execution.truncated && !execution.forced && execution.cleanupComplete === true && !execution.failure, "Native attached client did not finish normally");
    await stream.waitFor(() => {
      const transcript = nativeTranscript({ records: stream.records, sessionID: nativeSessionID, requireComplete: false });
      assert.deepEqual(transcript.accountingProblems, [], "Native transcript stream is invalid"); return transcript.ready;
    });
    exportReceipt = await execute(opencode, ["export", nativeSessionID], { cwd, env: localEnv, timeout: remaining(deadline), signal: live });
    assert(exportReceipt.exitCode === 0 && !exportReceipt.signal && !exportReceipt.timedOut && !exportReceipt.truncated && !exportReceipt.forced && exportReceipt.cleanupComplete === true && !exportReceipt.failure, "Native read-only session export failed");
    exported = JSON.parse(exportReceipt.stdout);
    const transcript = nativeTranscript({ records: stream.records, sessionID: nativeSessionID, exported });
    assert.deepEqual(transcript.accountingProblems, [], "Native/export transcript inventory is incomplete");
    await observer.waitFor(() => {
      const result = review([]); return result.attempts.length && !result.accountingProblems.length ? result : false;
    }, { deadline, signal: live });
    evidenceReadyAt = new Date().toISOString();
    await save("native-evidence-barrier.json", json({ evidenceReadyAt, nativeSessionID, backendURL: backend.url,
      nativeEvents: stream.records.length, sdkSpans: observer.spans.length, observation: "complete native transcript/export and independent SDK accounting barrier" }));
  } catch (e) { failure = e.message; backendReceipt = e.backend; stream ??= e.nativeEvents; }
  finally {
    const closed = await closeNativeObservation({ stream, backend, observer });
    backendReceipt = closed.backendReceipt ?? backendReceipt; lifecycle = closed.lifecycle;
    await save("native-lifecycle.json", json({ ...lifecycle, evidenceReadyAt: evidenceReadyAt ?? null }));
    const faults = [failure, studySignal.aborted && "native session interrupted", !evidenceReadyAt && "native evidence barrier incomplete",
      performance.now() > deadline + CLEANUP_BOUNDS.reserveMilliseconds && "native observer elapsed beyond deadline and cleanup reserve",
      ...lifecycleProblems({ backendReceipt, backendURL: backend?.url, eventsStatus: stream?.status(), lifecycle })].filter(Boolean);
    if (execution) {
      await save("stdout.jsonl", execution.stdout); await save("stderr.txt", execution.stderr);
      await save("process.json", json({ ...execution, stdout: undefined, stderr: undefined }));
    }
    if (sessionReceipt) await save("native-session.json", json(sessionReceipt));
    if (stream) {
      await save("native-events.sse", stream.raw());
      await save("native-events.ndjson", stream.records.map(r => JSON.stringify(r)).join("\n") + "\n");
      await save("native-events-status.json", json(stream.status()));
    }
    if (exportReceipt) { await save("session.json", exportReceipt.stdout); await save("export.stderr", exportReceipt.stderr);
      await save("export-process.json", json({ ...exportReceipt, stdout: undefined, stderr: undefined })); }
    if (backendReceipt) {
      await save("backend.stdout", backendReceipt.stdout); await save("backend.stderr", backendReceipt.stderr);
      await save("backend-process.json", json({ ...backendReceipt, stdout: undefined, stderr: undefined, evidenceReadyAt }));
    }
    await save("sdk-spans.json", json(observer.spans));
    await save("telemetry-status.json", json({ errors: observer.errors, accessBlocks: observer.accessBlocks, evidenceReadyAt }));
    try { finalAnalysis = review(faults); }
    catch (e) { failure ??= e.message; finalAnalysis = { structuralSuccess: false, usage: { primaryTokens: null },
      problems: [...faults, "Analysis rejected malformed native evidence: " + e.message], accountingProblems: [...faults, e.message],
      observedModelCalls: null, providerRequestCount: null, attempts: [] }; }
  }
  return { attempted: !!execution?.spawned, execution, backendReceipt, nativeSessionID,
    exportReceipt: exportReceipt && { ...exportReceipt, stdout: undefined, stderr: undefined },
    nativeEventsStatus: stream?.status(), lifecycle, analysis: finalAnalysis, error: failure, evidenceReadyAt,
    elapsedMilliseconds: performance.now() - started };
}
