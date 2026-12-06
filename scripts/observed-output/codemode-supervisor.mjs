// Whole-process supervision and explicit lossless delivery for the research-only official replay.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serialize, deserialize } from "node:v8";
import { performance } from "node:perf_hooks";

const SELF = fileURLToPath(import.meta.url), json = value => JSON.stringify(value, null, 2) + "\n";
const errorRecord = error => ({ name: error?.name ?? "Error", message: error?.message ?? String(error) });

/** JSON Pointer side table preserves values JSON would silently alter. Other types fail explicitly. */
export function encodeReplayValue(input) {
  const specialValues = [], seen = new Set();
  const visit = (value, path) => {
    if (value === undefined) { specialValues.push({ path, type: "undefined" }); return null; }
    if (typeof value === "bigint") { specialValues.push({ path, type: "bigint", value: String(value) }); return String(value); }
    if (typeof value === "number") {
      if (!Number.isFinite(value) || Object.is(value, -0)) {
        specialValues.push({ path, type: "number", value: Object.is(value, -0) ? "-0" : String(value) }); return null;
      }
      return value;
    }
    if (value === null || typeof value === "string" || typeof value === "boolean") return value;
    assert(value && typeof value === "object" && !seen.has(value), "Non-JSON or cyclic output cannot be delivered as this frozen representation");
    assert(Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null, "Unsupported output object type");
    assert.equal(Object.getOwnPropertySymbols(value).length, 0, "Symbol output members cannot be delivered");
    if (Array.isArray(value)) assert.deepEqual(Object.keys(value), Array.from({ length: value.length }, (_, i) => String(i)), "Sparse/extended output array");
    seen.add(value);
    const result = Array.isArray(value) ? [] : Object.create(null);
    for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
      if (Array.isArray(value) && key === "length") continue;
      assert(descriptor.enumerable && Object.hasOwn(descriptor, "value"), "Output accessors/hidden fields cannot be delivered");
      const child = path + "/" + key.replaceAll("~", "~0").replaceAll("/", "~1");
      Object.defineProperty(result, key, { value: visit(descriptor.value, child), enumerable: true, configurable: true, writable: true });
    }
    seen.delete(value); return result;
  };
  return { encoding: "json-with-special-values-v1", value: visit(input, ""), specialValues };
}

/** Fresh child process group; the cap includes preparation, execution and all native shutdown. */
export async function runSupervisedReplay({ out, processTimeoutMilliseconds = 45000,
  executorTimeoutMilliseconds = 30000, wallTimeoutMilliseconds = 35000, shutdownGraceMilliseconds = 5000, ...options }) {
  assert(process.platform === "linux", "This research supervisor is qualified on Linux only");
  assert(Number.isSafeInteger(processTimeoutMilliseconds) && processTimeoutMilliseconds > 0 && processTimeoutMilliseconds <= 300000);
  out = resolve(out); await mkdir(out, { recursive: false });
  await writeFile(join(out, "input.json"), json({ ...options, executorTimeoutMilliseconds, wallTimeoutMilliseconds, shutdownGraceMilliseconds }), { flag: "wx", mode: 0o600 });
  const stdout = createWriteStream(join(out, "stdout.log"), { flags: "wx" }), stderr = createWriteStream(join(out, "stderr.log"), { flags: "wx" });
  const started = performance.now(), startedAt = new Date().toISOString();
  const child = spawn(process.execPath, [SELF, "--worker", join(out, "input.json"), out], {
    detached: true, stdio: ["ignore", "pipe", "pipe"], cwd: resolve(options.dependenciesRoot),
    env: { PATH: process.env.PATH ?? "/usr/bin:/bin", LANG: "C.UTF-8", LC_ALL: "C.UTF-8" },
  });
  child.stdout.pipe(stdout); child.stderr.pipe(stderr);
  let timedOut = false, forcedKill = false, spawnError = null;
  const killGroup = signal => { try { process.kill(-child.pid, signal); } catch (e) { if (e.code !== "ESRCH") throw e; } };
  const timer = setTimeout(() => { timedOut = true; forcedKill = true; killGroup("SIGKILL"); }, processTimeoutMilliseconds);
  const exited = await new Promise(resolve => {
    child.once("error", error => { spawnError = errorRecord(error); resolve({ exitCode: null, signalCode: null }); });
    child.once("close", (exitCode, signalCode) => resolve({ exitCode, signalCode }));
  });
  clearTimeout(timer);
  await Promise.all([stdout, stderr].map(stream => stream.writableFinished ? Promise.resolve() : new Promise((resolve, reject) => { stream.once("finish", resolve); stream.once("error", reject); })));
  let execution = null, transport = null, transportError = null;
  try {
    transport = JSON.parse(await readFile(join(out, "transport.json"), "utf8"));
    if (transport.ok) execution = deserialize(await readFile(join(out, "result.v8")));
    else transportError = transport.error;
  } catch (error) { transportError = errorRecord(error); }
  let groupAlive = false;
  try { process.kill(-child.pid, 0); groupAlive = true; } catch (error) { if (error.code !== "ESRCH") groupAlive = true; }
  if (groupAlive) { forcedKill = true; killGroup("SIGKILL"); }
  const processReceipt = { startedAt, finishedAt: new Date().toISOString(), elapsedMilliseconds: performance.now() - started,
    capMilliseconds: processTimeoutMilliseconds, pid: child.pid ?? null, ...exited, timedOut, forcedKill, spawnError,
    remainingProcessGroupObserved: groupAlive, cleanupComplete: !groupAlive && !spawnError && exited.exitCode === 0 };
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
