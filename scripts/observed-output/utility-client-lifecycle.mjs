// Prospective lifecycle observer. Historical Protocol 6/9 observer bytes stay frozen.
// Reuses repository helpers at 18649ab; only evidence/cleanup ordering changes.
import assert from "node:assert/strict";
import { MODEL, ARGV, SERVER_ARGV, BACKEND_SHUTDOWN_GRACE, LIFECYCLE as LEGACY_LIFECYCLE } from "./utility-client.mjs";
import { execute, startNativeServer } from "./utility-client-lifecycle-process.mjs";
import { analyze, nativeEventAccessBlock, cliAccessBlock } from "./utility-client-evidence.mjs";
import { nativeJSON, nativeTranscript, subscribeNativeEvents } from "./utility-client-native-events.mjs";
import { lifecycleReceiver, RECEIVER_DRAIN_MILLISECONDS } from "./utility-client-lifecycle-receiver.mjs";

const DEADLINE = 300000, json = value => JSON.stringify(value, null, 2) + "\n";
const remaining = deadline => { const ms = deadline - performance.now(); assert(Number.isFinite(ms) && ms > 0, "Native session deadline exhausted"); return ms; };
export const CLEANUP_BOUNDS = { eventsCloseMilliseconds: 1000, backendShutdownMilliseconds: BACKEND_SHUTDOWN_GRACE,
  otherChildShutdownMilliseconds: 1500, receiverDrainMilliseconds: RECEIVER_DRAIN_MILLISECONDS, reserveMilliseconds: 10000 };
export const LIFECYCLE = { ...LEGACY_LIFECYCLE, version: "owned-native-events-first-v1", bounds: CLEANUP_BOUNDS,
  processOwnership: "each actual native child runs under its own Linux child subreaper; retain actual worker/supervisor identities, reap detached descendants, bound inherited-pipe closure and reject every forced/unproven cleanup",
  cleanup: "after evidence barrier or failure, cancel owned SSE locally and await up to 1000ms; then backend SIGTERM grace 5000ms; other child grace 1500ms; descendant and inherited-pipe drains each at most 500ms; retain OTLP until backend closes, drain up to 1000ms then destroy owned active sockets and fail; reserve 10000ms within phase/workflow caps; reject every forced/abnormal cleanup; reanalyze final evidence" };

export function normalBackendReceipt(receipt, url) {
  return receipt?.cleanupRequested === true && receipt.spawned === true && Number.isSafeInteger(receipt.pid) && receipt.pid > 0 &&
    receipt.url === url && receipt.shutdownGraceMilliseconds === BACKEND_SHUTDOWN_GRACE &&
    Number.isFinite(Date.parse(receipt.terminationRequestedAt)) && Date.parse(receipt.closedAt) >= Date.parse(receipt.terminationRequestedAt) &&
    receipt.timedOut === false && receipt.truncated === false && receipt.forced === false && receipt.failure == null &&
    receipt.mechanism === "linux-prctl-child-subreaper" && receipt.subreaper === true && receipt.cleanupComplete === true &&
    receipt.remainingChildren?.length === 0 && receipt.remainingProcessGroupObserved === false && receipt.killedPids?.length === 0 &&
    receipt.supervisor?.exitCode === 0 && receipt.supervisor.signal === null && receipt.supervisor.inheritedPipesForced === false &&
    receipt.worker?.pid === receipt.pid && receipt.worker.pgid === receipt.pid && receipt.worker.ppid === receipt.supervisor.pid &&
    receipt.supervisorPID === receipt.supervisor.pid && /^\d+$/.test(receipt.worker.starttime) &&
    (receipt.signal === "SIGTERM" && receipt.exitCode === null || receipt.signal === null && receipt.exitCode === 0);
}
export function lifecycleProblems({ backendReceipt, backendURL, eventsStatus, lifecycle }) {
  const problems = [];
  if (!normalBackendReceipt(backendReceipt, backendURL)) problems.push("native backend cleanup failed or exceeded its bound");
  if (!eventsStatus?.ready || !eventsStatus.ended || eventsStatus.intentionalClose !== true ||
      eventsStatus.termination?.expected !== true || eventsStatus.termination?.frameComplete !== true || eventsStatus.errors?.length !== 0)
    problems.push("native SSE cleanup incomplete");
  const stamps = ["eventsCloseRequestedAt", "eventsClosedAt", "backendCloseRequestedAt", "backendClosedAt", "receiverCloseRequestedAt", "receiverClosedAt"].map(key => Date.parse(lifecycle?.[key]));
  if (stamps.some((stamp, i) => !Number.isFinite(stamp) || i > 0 && stamp < stamps[i - 1]) || lifecycle?.errors?.length !== 0)
    problems.push("native cleanup ordering or completion failed");
  return problems;
}
// No synthetic fault switch is accepted here. Qualification injects failure only
// in its own external process controller after the ordinary persisted barrier.
export async function closeNativeObservation({ stream, backend, observer }) {
  const started = performance.now(), lifecycle = { version: LIFECYCLE.version, errors: [] };
  let backendReceipt, timer, eventsClosed = false;
  lifecycle.eventsCloseRequestedAt = new Date().toISOString();
  try {
    // close() aborts its owned fetch synchronously before returning its promise.
    // A delayed completion is a fault; it cannot prevent owned backend cleanup.
    const closing = stream?.close();
    await Promise.race([closing, new Promise((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error("owned SSE cancellation did not settle within its bound")), CLEANUP_BOUNDS.eventsCloseMilliseconds);
    })]);
    eventsClosed = stream?.status?.().ended === true;
  } catch (error) { lifecycle.errors.push("SSE close: " + error.message); }
  finally { clearTimeout(timer); }
  lifecycle.eventsWaitFinishedAt = new Date().toISOString();
  lifecycle.eventsClosedAt = eventsClosed ? lifecycle.eventsWaitFinishedAt : null;
  lifecycle.backendCloseRequestedAt = new Date().toISOString();
  try { if (backend) backendReceipt = await backend.close(); } catch (error) { lifecycle.errors.push("backend close: " + error.message); }
  lifecycle.backendClosedAt = new Date().toISOString();
  lifecycle.receiverCloseRequestedAt = new Date().toISOString();
  try { lifecycle.receiver = await observer.close(); } catch (error) { lifecycle.errors.push("receiver close: " + error.message); }
  if (lifecycle.receiver?.forced) lifecycle.errors.push("receiver required forced socket cleanup");
  lifecycle.receiverClosedAt = new Date().toISOString();
  lifecycle.elapsedMilliseconds = performance.now() - started;
  if (lifecycle.elapsedMilliseconds > CLEANUP_BOUNDS.reserveMilliseconds) lifecycle.errors.push("native cleanup reserve exceeded");
  return { lifecycle, backendReceipt };
}
export async function observeNativeSession({ opencode, cwd, env, user, system, model = MODEL.native, title = "Utility replay",
  expectedResponseModel = null, expectedResponseProvider = MODEL.responseProvider, allowedResponseModels = MODEL.allowedResponseModels,
  timeout = DEADLINE, signal, onAccessBlock = () => {}, save = async () => {} }) {
  const started = performance.now(), deadline = started + timeout, stop = new AbortController();
  const studySignal = AbortSignal.any([stop.signal, signal].filter(Boolean));
  const [providerID, ...modelParts] = model.split("/"), expectedModel = { providerID, modelID: modelParts.join("/") };
  let lifecycle, backend, backendReceipt, stream, nativeSessionID, sessionReceipt, execution, exportReceipt, exported, failure, evidenceReadyAt, finalAnalysis;
  assert(Number.isFinite(timeout) && timeout > 0, "Native session timeout must be positive");
  const config = JSON.parse(env.OPENCODE_CONFIG_CONTENT);
  const observer = await lifecycleReceiver(block => { onAccessBlock(block); stop.abort(); });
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
    stream = await subscribeNativeEvents(backend.url, { cwd, deadline, signal: live, headers, onFailure: () => stop.abort(),
      onEvent: event => { const block = nativeEventAccessBlock(event); if (block) { onAccessBlock(block); stop.abort(); }
        if (event.type === "session.error") stop.abort(); } });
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
    if (block) { onAccessBlock(block); stop.abort(); }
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
