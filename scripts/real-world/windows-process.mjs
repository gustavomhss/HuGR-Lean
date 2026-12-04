import { spawn } from "node:child_process";
import { win32 } from "node:path";

/** Default Windows setup: native ChildProcess handles, never retained PID/taskkill authority.
 * Node has no authenticated tree capability here. Timeout always reports that missing capability;
 * killing a live leader handle is only a fallback. POSIX native capture uses the group guardian. */
export function runWindowsProcess(file, args, { cwd, env, timeout, onStdout, onStderr, onSpawn, onExit }) {
  if (process.env.HUGR_LEAN_WINDOWS_OMNI === "1" && win32.isAbsolute(file) && /\.exe$/i.test(file)) {
    return runOmniProcess(file, args, { cwd, env, timeout, onStdout, onStderr, onSpawn, onExit });
  }
  return new Promise((resolve) => {
    const started = process.hrtime.bigint(), child = spawn(file, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    let nativeSpawned = false, nativeExitObserved = false, timedOut = false, finished = false, failedSpawn = false, pipes = 0;
    let code = null, signal = null, spawnError, exitDurationMs, settlement;
    const killErrors = [], elapsed = () => Number(process.hrtime.bigint() - started) / 1e6;
    const finish = (durationBoundary) => {
      if (finished) return;
      finished = true;
      const durationMs = elapsed(); // Before log drain and decoding.
      clearTimeout(timer); clearTimeout(settlement);
      resolve({ code, signal, nativeSpawned, nativeExitObserved, timedOut, spawnError, killErrors, durationMs, durationBoundary, exitDurationMs });
    };
    const maybeFinish = () => {
      if (pipes === 2 && (nativeExitObserved || failedSpawn)) finish(timedOut ? "timeout-cleanup" : failedSpawn ? "launch-error" : "pipe-close");
    };
    const beginTimeout = () => {
      timedOut = true;
      killErrors.push("SETUP_TREE_CLEANUP_UNSUPPORTED: authenticated Windows tree identity unavailable");
      if (nativeSpawned && !nativeExitObserved) {
        try { child.kill("SIGKILL"); } // Uses live Windows process handle, not a numeric tree lookup.
        catch (error) { killErrors.push(`SIGKILL: ${error.code}: ${error.message}`); }
      }
      child.stdout.destroy(); child.stderr.destroy();
      settlement = setTimeout(() => finish("bounded-timeout-settlement"), 250);
      maybeFinish();
    };
    const timer = setTimeout(beginTimeout, timeout);
    child.stdout.on("data", (chunk) => onStdout?.(chunk));
    child.stderr.on("data", (chunk) => onStderr?.(chunk));
    for (const stream of [child.stdout, child.stderr]) stream.once("close", () => { pipes++; maybeFinish(); });
    child.once("spawn", () => { nativeSpawned = true; onSpawn?.(child.pid); });
    child.on("error", (error) => {
      if (nativeSpawned) killErrors.push(`${error.code}: ${error.message}`);
      else { failedSpawn = true; spawnError = `${error.code}: ${error.message}`; maybeFinish(); }
    });
    child.once("exit", (value, valueSignal) => {
      if (finished) return;
      nativeExitObserved = true; code = value; signal = valueSignal; exitDurationMs = elapsed();
      onExit?.(code, signal); maybeFinish();
    });
  });
}

async function runOmniProcess(file, args, { cwd, env, timeout, onStdout, onStderr, onSpawn, onExit }) {
  let start = performance.now();
  const elapsed = () => performance.now() - start;
  const killErrors = [];
  let child;
  try {
    const { spawn: omniSpawn } = await import("hugr-omni");
    start = performance.now();
    child = omniSpawn(file, args, {
      cwd, env: env && Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined)),
      inheritEnv: env === undefined, text: false, backpressure: true,
    });
  } catch (error) {
    return { code: null, signal: null, nativeSpawned: false, nativeExitObserved: false, timedOut: false,
      spawnError: `${error.code}: ${error.message}`, killErrors, durationMs: elapsed(), durationBoundary: "launch-error" };
  }
  let exit, exitDurationMs, timer, settled = false;
  const completed = Promise.all([
    child.wait().then((status) => {
      exit = status;
      exitDurationMs = elapsed();
      if (!settled) onExit?.(status.exitCode, status.signal);
    }),
    (async () => {
      for await (const chunk of child.output) {
        if (chunk.lostBefore) throw new Error("OMNI_OUTPUT_LOST");
        const consume = chunk.stream === "stdout" ? onStdout : onStderr;
        if (!settled) consume?.(Buffer.from(chunk.data));
      }
      if (child.droppedBytes.stdout || child.droppedBytes.stderr) throw new Error("OMNI_OUTPUT_LOST");
    })(),
  ]).then(() => "pipe-close", (error) => {
    if (!settled) killErrors.push(`OMNI_CAPTURE_FAILED: ${error.message}`);
    return "omni-capture-error";
  });
  let durationBoundary, cleanupTimer;
  try {
    onSpawn?.(child.pid);
    durationBoundary = await Promise.race([completed, new Promise((resolve) => {
      timer = setTimeout(() => resolve("timeout-cleanup"), Math.max(0, timeout - elapsed()));
    })]);
  } catch (error) {
    durationBoundary = "omni-capture-error";
    killErrors.push(`OMNI_CAPTURE_FAILED: ${error.message}`);
  } finally {
    clearTimeout(timer);
  }
  const timedOut = durationBoundary === "timeout-cleanup";
  if (durationBoundary !== "pipe-close") {
    try {
      const cleaned = child.stop({ graceMs: 0 }).then(async () => {
        await completed;
        if ((await child.processes()).length) throw new Error("owned processes remain");
      });
      await Promise.race([cleaned, new Promise((_, reject) => {
        cleanupTimer = setTimeout(() => reject(new Error("cleanup settlement exceeded 5 s")), 5_000);
      })]);
    } catch (error) {
      killErrors.push(`OMNI_TREE_CLEANUP_UNCONFIRMED: ${error.message}`);
    } finally {
      clearTimeout(cleanupTimer);
    }
  }
  settled = true;
  return { code: exit?.exitCode ?? null, signal: exit?.signal ?? null, nativeSpawned: true,
    nativeExitObserved: exit !== undefined, timedOut, killErrors, durationMs: elapsed(), durationBoundary, exitDurationMs };
}
