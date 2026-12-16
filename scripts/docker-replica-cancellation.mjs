// Test-only storage-owner barrier adapted from #246's MIT proof at
// 61c9aff1a2d5b361f7930fe179283941f92dde14, scripts/structural-hybrid-native-qualification.mjs.
// Exercise the actual installed shell/relay and RawStore publication, not a mock reducer.
import { primeOmniCache } from "./omni-offline-cache.mjs";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { verifyReplicaSummary } from "./docker-replica-oracle.mjs";

const [archive, inputFile, output] = process.argv.slice(2).map(x => resolve(x));
assert.ok(archive && inputFile && output);
const raw = readFileSync(inputFile), hash = b => createHash("sha256").update(b).digest("hex");
const work = mkdtempSync(join(tmpdir(), "lean-docker-cancel-"));
const consumer = join(work, "consumer"), bin = join(work, "bin"), hook = join(work, "pause-publication.mjs");
mkdirSync(consumer); mkdirSync(bin); mkdirSync(output, { recursive: true });
const data = join(work, "native.stdout"); writeFileSync(data, raw);
const envBase = { PATH: [bin, dirname(process.execPath), "/usr/bin", "/bin"].join(":"), SHELL: "/bin/bash",
  HUGR_LEAN_REAL_SHELL: "/bin/bash", TERM: "dumb", LC_ALL: "C", npm_config_cache: join(work, "npm-cache") };
function invoke(exe, args, env, input) {
  const r = spawnSync(exe, args, { cwd: work, env, input, timeout: 20000, maxBuffer: 1024 * 1024,
    ...(input === undefined && { stdio: ["ignore", "pipe", "pipe"] }) });
  assert.ifError(r.error); assert.equal(r.status, 0, r.stderr.toString()); assert.equal(r.stderr.length, 0);
  return r.stdout;
}
async function eventually(check, message, timeout = 10000) {
  const end = performance.now() + timeout;
  while (performance.now() < end) { if (check()) return; await sleep(10); }
  throw Error(message);
}
function exited(pid) {
  try { process.kill(pid, 0); return false; }
  catch (error) { if (error.code === "ESRCH") return true; throw error; }
}
const evidence = [];
try {
  writeFileSync(join(consumer, "package.json"), '{"name":"docker-cancel-proof","private":true}');
  const installEnv = { ...envBase, HOME: work };
  // npm installation diagnostics are not Docker producer stderr. Keep both
  // installer streams as evidence and require successful installation.
  primeOmniCache(installEnv);
  const setup = spawnSync("npm", ["install", "--prefix", consumer, "--offline", "--ignore-scripts", "--no-audit", "--no-fund", archive],
    { cwd: work, env: installEnv, timeout: 20000, stdio: ["ignore", "pipe", "pipe"] });
  assert.ifError(setup.error);
  writeFileSync(join(output, "cancellation-install.stdout"), setup.stdout);
  writeFileSync(join(output, "cancellation-install.stderr"), setup.stderr);
  assert.equal(setup.signal, null);
  assert.equal(setup.status, 0, setup.stderr.toString());
  const dist = join(consumer, "node_modules/hugr-lean/dist"), cli = join(dist, "cli/index.js"), shell = join(dist, "cli/shell.js");
  // Pause after real fs.link has published the complete new record but before
  // verification or lock removal. Install this instrumentation only in the
  // identified relay, never in the product or the replay producer.
  writeFileSync(hook, `import fs from "node:fs/promises";
import { statSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
if (process.argv[1] === ${JSON.stringify(join(dist, "cli/shell-relay.js"))} && process.argv[3] === "docker-replicas") {
  const link = fs.link.bind(fs);
  fs.link = async (source, target) => {
    await link(source, target);
    const lock = dirname(String(source));
    const owner = JSON.parse(readFileSync(join(lock, "owner.json"), "utf8"));
    const a = statSync(source), b = statSync(target);
    if (owner.pid !== process.pid || a.ino !== b.ino || a.dev !== b.dev || b.nlink !== 2) throw Error("real publication witness missing");
    writeFileSync(process.env.LEAN_TEST_WITNESS, JSON.stringify({ pid: process.pid, id: owner.id, target, lock }));
    await new Promise(resolve => setTimeout(resolve, 15000));
  };
}
`);
  writeFileSync(join(bin, "docker"), "#!" + process.execPath + "\n" + `const fs = require('node:fs');
fs.appendFileSync(process.env.LEAN_TEST_CALLS, JSON.stringify(process.argv.slice(2)) + '\\n');
process.stdout.write(fs.readFileSync(${JSON.stringify(data)}));\n`, { mode: 0o700 });
  const { RawStore } = await import(pathToFileURL(join(dist, "raw/index.js")).href);
  const prior = "preexisting exact diagnostic\n";
  for (const mode of ["cancel", "deadline"]) {
    const home = join(work, mode); mkdirSync(home);
    const directory = join(home, ".cache/hugr-lean/raw"), store = new RawStore({ directory });
    const priorId = await store.putVerified(prior), old = readFileSync(join(directory, priorId + ".json"));
    const witness = join(home, "witness.json"), calls = join(home, "calls.jsonl");
    const env = { ...envBase, HOME: home, XDG_CONFIG_HOME: join(home, "config"), LEAN_TEST_WITNESS: witness, LEAN_TEST_CALLS: calls,
      NODE_OPTIONS: "--import=" + pathToFileURL(hook).href };
    const start = performance.now();
    const child = spawn(process.execPath, [shell, "-c", "docker ps --all"], { cwd: work, env, stdio: ["ignore", "pipe", "pipe"] });
    const stdout = [], stderr = [];
    child.stdout.on("data", x => stdout.push(x)); child.stderr.on("data", x => stderr.push(x));
    const completed = new Promise((ok, fail) => { child.once("error", fail); child.once("close", (status, signal) => ok({ status, signal })); });
    let observed;
    try {
      await eventually(() => existsSync(witness), "relay did not enter real storage publication", 5000);
      observed = JSON.parse(readFileSync(witness, "utf8"));
      assert.ok(existsSync(join(directory, ".lock", "owner.json")));
      assert.equal(observed.lock, join(directory, ".lock"));
      assert.deepEqual(readFileSync(join(directory, priorId + ".json")), old);
      assert.equal(Buffer.concat(stdout).length, 0, "premature output before verified storage");
      if (mode === "cancel") assert.equal(child.kill("SIGTERM"), true);
      let timer;
      const result = await Promise.race([completed, new Promise((_, fail) => { timer = setTimeout(() => fail(Error("bounded relay exit failed")), 7000); })]).finally(() => clearTimeout(timer));
      assert.deepEqual(result, mode === "cancel" ? { status: null, signal: "SIGTERM" } : { status: 0, signal: null });
      const visible = Buffer.concat(stdout), diagnostics = Buffer.concat(stderr), elapsedMs = performance.now() - start;
      assert.deepEqual(visible, raw, "cancel/deadline must deliver the original, not an unverified view");
      assert.equal(diagnostics.length, 0);
      assert.deepEqual(readFileSync(calls, "utf8").trim().split("\n").map(JSON.parse), [["ps", "--all"]]);
      await eventually(() => exited(observed.pid), "abandoned relay storage owner still running", 5000);
      // The published record was complete; the ordinary RawStore recovery must
      // reclaim its dead owner's lock without removing prior or new evidence.
      assert.equal(await store.get(priorId), prior);
      assert.equal(await store.get(observed.id), raw.toString("utf8"));
      assert.deepEqual(readFileSync(join(directory, priorId + ".json")), old);
      assert.ok(!existsSync(join(directory, ".lock")) && !existsSync(join(directory, ".recovery")));
      assert.deepEqual(readdirSync(directory).sort(), [priorId + ".json", observed.id + ".json"].sort());
      // Normal admission after the interrupted operation must still work.
      const cleanEnv = { ...env }; delete cleanEnv.NODE_OPTIONS;
      const summary = invoke(process.execPath, [shell, "-c", "docker ps --all"], cleanEnv);
      const text = summary.toString(), id = /\[full output: hugr-lean recall ([a-f0-9]{32})\]\n$/u.exec(text)?.[1];
      assert.ok(id); verifyReplicaSummary(raw.toString(), text.slice(0, text.lastIndexOf("# original ")));
      assert.deepEqual(invoke(process.execPath, [cli, "recall", id], cleanEnv), raw);
      assert.equal(readFileSync(calls, "utf8").trim().split("\n").length, 2);
      writeFileSync(join(output, mode + ".stdout"), visible);
      evidence.push({ mode, ...result, rawSHA256: hash(raw), visibleSHA256: hash(visible), elapsedMs,
        publicationOwner: observed.pid, oneOriginalExecution: true, priorPreserved: true,
        deadOwnerRecovered: true, completePublishedRecordRecovered: true, normalAdmissionRecovered: true });
    } finally {
      if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
      if (observed && !exited(observed.pid)) { try { process.kill(observed.pid, "SIGKILL"); } catch {} }
      await completed.catch(() => {});
    }
  }
  const receipt = { status: "PASS", source: process.env.CANDIDATE_SHA ?? null, packageSHA256: hash(readFileSync(archive)), results: evidence };
  writeFileSync(join(output, "cancellation.json"), JSON.stringify(receipt, null, 2) + "\n"); console.log(JSON.stringify(receipt));
} finally { rmSync(work, { recursive: true, force: true }); }
