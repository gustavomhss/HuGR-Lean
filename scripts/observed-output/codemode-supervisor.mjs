// Whole-process supervision and explicit lossless delivery for the research-only official replay.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { serialize, deserialize } from "node:v8";
import { performance } from "node:perf_hooks";
import { encodeReplayValue } from "./codemode-delivery.mjs";
export { encodeReplayValue, decodeReplayValue } from "./codemode-delivery.mjs";

const SELF = fileURLToPath(import.meta.url), json = value => JSON.stringify(value, null, 2) + "\n";
const errorRecord = error => ({ name: error?.name ?? "Error", message: error?.message ?? String(error) });

/** Fresh child process group; the cap includes preparation, execution and all native shutdown. */
export async function runSupervisedReplay({ out, processTimeoutMilliseconds = 45000,
  executorTimeoutMilliseconds = 30000, wallTimeoutMilliseconds = 35000, shutdownGraceMilliseconds = 5000, ...options }) {
  assert(process.platform === "linux", "This research supervisor is qualified on Linux only");
  assert(Number.isSafeInteger(processTimeoutMilliseconds) && processTimeoutMilliseconds > 0 && processTimeoutMilliseconds <= 300000);
  out = resolve(out); await mkdir(out, { recursive: false });
  await writeFile(join(out, "input.json"), json({ ...options, executorTimeoutMilliseconds, wallTimeoutMilliseconds, shutdownGraceMilliseconds }), { flag: "wx", mode: 0o600 });
  const stdout = createWriteStream(join(out, "stdout.log"), { flags: "wx" }), stderr = createWriteStream(join(out, "stderr.log"), { flags: "wx" });
  const started = performance.now(), startedAt = new Date().toISOString();
  const child = spawn("/usr/bin/python3", [join(dirname(SELF), "codemode-process-supervisor.py"), out,
    String(processTimeoutMilliseconds), process.execPath, SELF, "--worker", join(out, "input.json"), out], {
    detached: true, stdio: ["ignore", "pipe", "pipe"], cwd: resolve(options.dependenciesRoot),
    env: { PATH: process.env.PATH ?? "/usr/bin:/bin", LANG: "C.UTF-8", LC_ALL: "C.UTF-8" },
  });
  child.stdout.pipe(stdout); child.stderr.pipe(stderr);
  let timedOut = false, forcedKill = false, spawnError = null, emergencyTimer;
  const killGroup = signal => { try { process.kill(-child.pid, signal); } catch (e) { if (e.code !== "ESRCH") throw e; } };
  const timer = setTimeout(() => {
    timedOut = true; forcedKill = true;
    try { child.kill("SIGTERM"); } catch {}
    emergencyTimer = setTimeout(() => killGroup("SIGKILL"), 5000);
  }, processTimeoutMilliseconds);
  const exited = await new Promise(resolve => {
    child.once("error", error => { spawnError = errorRecord(error); resolve({ exitCode: null, signalCode: null }); });
    child.once("close", (exitCode, signalCode) => resolve({ exitCode, signalCode }));
  });
  clearTimeout(timer); clearTimeout(emergencyTimer);
  await Promise.all([stdout, stderr].map(stream => stream.writableFinished ? Promise.resolve() : new Promise((resolve, reject) => { stream.once("finish", resolve); stream.once("error", reject); })));
  let execution = null, transport = null, transportError = null, descendants = null;
  const boundedRead = async file => { assert((await stat(join(out, file))).size <= 2097152, "Transport artifact exceeds frozen 2 MiB host ceiling"); return readFile(join(out, file)); };
  try { descendants = JSON.parse(await boundedRead("descendants.json")); }
  catch (error) { transportError = errorRecord(error); }
  try {
    transport = JSON.parse(await boundedRead("transport.json"));
    if (transport.ok) execution = deserialize(await boundedRead("result.v8"));
    else transportError = transport.error;
  } catch (error) { transportError = errorRecord(error); }
  let groupAlive = false;
  try { process.kill(-child.pid, 0); groupAlive = true; } catch (error) { if (error.code !== "ESRCH") groupAlive = true; }
  if (groupAlive) { forcedKill = true; killGroup("SIGKILL"); }
  const processReceipt = { startedAt, finishedAt: new Date().toISOString(), elapsedMilliseconds: performance.now() - started,
    capMilliseconds: processTimeoutMilliseconds, pid: child.pid ?? null, ...exited,
    timedOut: timedOut || !!descendants?.timedOut, forcedKill: forcedKill || !!descendants?.killedPids?.length, spawnError,
    remainingProcessGroupObserved: groupAlive, descendants,
    cleanupComplete: !groupAlive && !spawnError && descendants?.cleanupComplete === true };
  const receipt = { execution, process: processReceipt, transport: transport?.ok ? transport : null, transportError,
    artifacts: { input: "input.json", rawResult: "result.v8", transport: "transport.json", stdout: "stdout.log", stderr: "stderr.log" } };
  await writeFile(join(out, "process.json"), json(processReceipt), { flag: "wx" });
  return receipt;
}

if (process.argv[1] && resolve(process.argv[1]) === SELF && process.argv[2] === "--worker") {
  const [, , , inputFile, out] = process.argv;
  try {
    const { runCodeModeReplay } = await import("./codemode-runtime.mjs");
    const options = JSON.parse(await readFile(inputFile, "utf8"));
    const result = await runCodeModeReplay(options);
    await writeFile(join(out, "result.v8"), serialize(result), { flag: "wx" });
    const encoded = encodeReplayValue(result);
    await writeFile(join(out, "transport.json"), json({ ok: true, receipt: encoded }), { flag: "wx" });
  } catch (error) {
    await writeFile(join(out, "transport.json"), json({ ok: false, error: errorRecord(error) }), { flag: "wx" });
    process.exitCode = 1;
  }
}
