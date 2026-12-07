// Prospective diagnostic only; never substitute this module into frozen P11/P12.
// Donor: gustavomhss/HuGR-Lean at 80c272530e37173669b3d5192e2d7b6d383e447d,
// byte-identical engine source at 3ca6ca31fd295cd8d313da84e31062392cf8b7be.
// License: MIT, Copyright (c) 2026 gmhelmold; see repository LICENSE at that commit.
// Donor path: scripts/observed-output/utility-client-lifecycle-process.mjs.
// Changes: relative imports, fixed abort reasons and separate JS stop-request metadata only.
// Original worker/supervisor receipts, signal behavior, deadlines and acceptance remain unchanged.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { BACKEND_SHUTDOWN_GRACE, SERVER_ARGV } from "../utility-client.mjs";

const SUPERVISOR = fileURLToPath(new URL("../utility-client-lifecycle-process.py", import.meta.url));
// Reason objects are recognized by identity; arbitrary caller reasons are never serialized.
const labels = { sseFailure: "native-sse-failure", telemetryBlock: "native-telemetry-access-block",
  eventBlock: "native-event-access-block", cliBlock: "native-cli-access-block", sessionError: "native-session-error",
  backendClose: "owned-backend-close", backendExit: "native-backend-exited" };
export const OBSERVER_ABORT_REASONS = Object.freeze(Object.fromEntries(Object.entries(labels).map(([key, label]) =>
  [key, key === "backendExit" ? new Error("Native backend exited before evidence completion") : new DOMException(label, "AbortError")])));
// fetch may annotate an abort error's stack; freeze the registry, not the errors.
const abortLabels = new Map(Object.entries(labels).map(([key, label]) => [OBSERVER_ABORT_REASONS[key], label]));
const killErrorCodes = new Set(["EACCES", "EINVAL", "EPERM", "ESRCH", "ERR_INVALID_ARG_TYPE", "ERR_UNKNOWN_SIGNAL"]);
const LIMIT = 16 * 1024 * 1024;
const remaining = deadline => { const ms = deadline - performance.now(); assert(Number.isFinite(ms) && ms > 0, "Native session deadline exhausted"); return ms; };

export async function execute(binary, argv, { cwd, env, input = "", timeout = 300000, signal, onStdout, onIdentity, shutdownGrace = 1500 }) {
  assert.equal(process.platform, "linux", "Bounded native process ownership requires Linux");
  assert([1500, 5000].includes(shutdownGrace), "Native child shutdown grace must remain 1500ms or 5000ms");
  assert(Number.isFinite(timeout) && timeout > 0 && timeout <= 300000, "Native process timeout must be 1..300000ms");
  if (signal?.aborted) return { spawned: false, exitCode: null, signal: "ABORTED", stdout: "", stderr: "", timedOut: false, truncated: false, elapsedMilliseconds: 0, stopRequest: null };
  const started = performance.now(), directory = await mkdtemp(path.join(os.tmpdir(), "native-owned-process-")), receiptFile = path.join(directory, "receipt.json");
  let timedOut = false, truncated = false, failure, abortRequested = false, exited = false, pipesForced = false, pipeTimer, stopRequest, supervisorExitObserved = false;
  const supervisor = spawn("python3", [SUPERVISOR, receiptFile, String(Math.ceil(timeout)), String(shutdownGrace), binary, ...argv],
    { cwd, env, stdio: ["pipe", "pipe", "pipe"], detached: true });
  const stop = reason => {
    if (abortRequested) return; abortRequested = true;
    stopRequest = { reason, requestedAt: new Date().toISOString(), requestedElapsedMilliseconds: performance.now() - started,
      supervisorPID: supervisor.pid ?? null, supervisorExitObserved, requestedSignal: "SIGTERM", killReturnValue: null, killErrorCode: null };
    // This is the return of kill(), not proof that the supervisor received a signal.
    try { stopRequest.killReturnValue = supervisor.kill("SIGTERM"); }
    catch (error) { stopRequest.killErrorCode = killErrorCodes.has(error?.code) ? error.code : "UNKNOWN"; }
  };
  const abort = () => stop(abortLabels.get(signal?.reason) ?? "abort-signal");
  const timer = setTimeout(() => { timedOut = true; stop("process-timeout"); }, timeout);
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) abort();
  const chunks = [[], []], sizes = [0, 0];
  for (const [i, stream] of [supervisor.stdout, supervisor.stderr].entries()) stream.on("data", data => {
    sizes[i] += data.length; if (sizes[i] <= LIMIT) chunks[i].push(data); else { truncated = true; stop("output-limit"); }
    if (i === 0 && !truncated && onStdout) try { onStdout(data.toString("utf8")); } catch (error) { failure = error.message; stop("stdout-handler-failure"); }
  });
  supervisor.stdin.on("error", error => { if (error.code !== "EPIPE") failure = error.message; }); supervisor.stdin.end(input);
  const identity = (async () => {
    while (!exited) {
      try { const ready = JSON.parse(await readFile(path.join(directory, "receipt.ready.json"), "utf8")); onIdentity?.(ready); return ready; }
      catch (error) { if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) { failure = error.message; stop("identity-failure"); return; } }
      await delay(5);
    }
  })();
  const supervisorExit = await new Promise(resolve => {
    supervisor.once("error", error => { failure = error.message; exited = true; });
    supervisor.once("exit", () => {
      exited = true; supervisorExitObserved = true;
      // If an unproven inherited pipe survives its supervisor, close our readers
      // and disqualify. The supervisor separately reports remaining descendants.
      pipeTimer = setTimeout(() => { pipesForced = true; supervisor.stdout.destroy(); supervisor.stderr.destroy(); supervisor.stdin.destroy(); }, 500);
    });
    supervisor.once("close", (exitCode, exitSignal) => resolve({ exitCode, signal: exitSignal }));
  });
  clearTimeout(timer); clearTimeout(pipeTimer); signal?.removeEventListener("abort", abort); await identity;
  let receipt;
  try { receipt = JSON.parse(await readFile(receiptFile, "utf8")); } catch { failure ??= "Native supervisor receipt missing or malformed"; }
  await rm(directory, { recursive: true, force: true });
  if (supervisorExit.exitCode !== 0 || supervisorExit.signal || pipesForced || receipt?.cleanupComplete !== true || receipt?.subreaper !== true)
    failure ??= "Native process ownership, supervisor or inherited-pipe cleanup failed";
  return { ...receipt, spawned: receipt?.spawned === true, pid: receipt?.pid,
    stdout: Buffer.concat(chunks[0]).toString("utf8"), stderr: Buffer.concat(chunks[1]).toString("utf8"),
    timedOut: timedOut || receipt?.timedOut === true, truncated, forced: pipesForced || receipt?.forced === true, failure,
    supervisor: { ...supervisorExit, pid: supervisor.pid, inheritedPipesForced: pipesForced },
    elapsedMilliseconds: performance.now() - started, stopRequest: stopRequest ?? null };
}

export async function startNativeServer(binary, { cwd, env, deadline, signal, argv = SERVER_ARGV }) {
  const stop = new AbortController(), ended = new AbortController(); let pending = "", url, readyAt, ownership, closing = false, resolveReady, resolveIdentity;
  const ready = new Promise(resolve => { resolveReady = resolve; }), identified = new Promise(resolve => { resolveIdentity = resolve; });
  const result = execute(binary, argv, { cwd, env, timeout: remaining(deadline), shutdownGrace: BACKEND_SHUTDOWN_GRACE,
    signal: signal ? AbortSignal.any([signal, stop.signal]) : stop.signal,
    onIdentity: receipt => { ownership = receipt; resolveIdentity(); },
    onStdout: chunk => {
      pending += chunk; const lines = pending.split(/\r?\n/); pending = lines.pop();
      for (const line of lines) {
        const match = /^opencode server listening on (\S+)$/.exec(line); if (!match) continue;
        assert(!url, "Ambiguous native backend readiness"); const parsed = new URL(match[1]);
        assert(parsed.protocol === "http:" && parsed.hostname === "127.0.0.1" && Number(parsed.port) > 0 && parsed.pathname === "/" &&
          !parsed.username && !parsed.password && !parsed.search && !parsed.hash, "Native backend readiness is not an owned loopback URL");
        url = parsed.origin; readyAt = new Date().toISOString(); resolveReady();
      }
    } }).then(receipt => {
      if (!closing) ended.abort(OBSERVER_ABORT_REASONS.backendExit);
      return { ...receipt, argv, url: url ?? null, readyAt: readyAt ?? null, closedAt: new Date().toISOString(), cleanupRequested: closing };
    });
  const close = () => { closing = true; stop.abort(OBSERVER_ABORT_REASONS.backendClose); return result; };
  try {
    await Promise.race([Promise.all([ready, identified]), result.then(() => { throw new Error("Native backend closed before readiness"); })]);
    assert(!signal?.aborted && !ended.signal.aborted, "Native backend aborted during readiness"); remaining(deadline);
    return { url, readyAt, pid: ownership.worker.pid, ownership, result, signal: ended.signal, close };
  } catch (error) { error.backend = await close(); throw error; }
}
