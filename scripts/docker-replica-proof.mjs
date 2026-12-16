// Reuse the exact retained #246 Docker corpus and its pinned tokenizer.
// This is installed captured-shell replay, NOT a fresh Docker daemon observation.
import { primeOmniCache } from "./omni-offline-cache.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { verifyReplicaSummary } from "./docker-replica-oracle.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const corpus = resolve(process.argv[2]), evidence = resolve(process.argv[3]);
const sha = b => createHash("sha256").update(b).digest("hex");
const historical = join(corpus, "pack/hugr-lean-0.8.0.tgz");
assert.equal(sha(readFileSync(historical)), "d4bcaaf772ed585721c05d719ead98809e97b514870cfe2427d37f4e4b503391");
const captures = join(corpus, "hybrid-real-docker");
const receipt = JSON.parse(readFileSync(join(captures, "receipt.json"), "utf8"));
assert.equal(receipt.source, "61c9aff1a2d5b361f7930fe179283941f92dde14");
assert.deepEqual(receipt.rows.map(r => r.name), ["docker-real-mixed-16", "docker-real-replicas-32", "docker-real-replicas-64", "docker-real-running-8", "docker-real-mixed-64", "docker-real-control-pipe", "docker-real-control-compound"]);
const temp = mkdtempSync(join(tmpdir(), "lean-docker-replica-"));
const home = join(temp, "home"), consumer = join(temp, "consumer"), bin = join(temp, "bin");
const active = join(temp, "active"), calls = join(temp, "calls"), data = join(temp, "data"), errors = join(temp, "errors");
const env = { HOME: home, XDG_CONFIG_HOME: join(temp, "config"), PATH: [bin, dirname(process.execPath), "/usr/bin", "/bin"].join(":"),
  SHELL: "/bin/bash", HUGR_LEAN_REAL_SHELL: "/bin/bash", TERM: "dumb", LANG: "C.UTF-8", npm_config_cache: join(temp, "npm-cache"), npm_config_update_notifier: "false" };
const call = (exe, argv, extra = {}) => {
  const r = spawnSync(exe, argv, { cwd: temp, env, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 8 * 1024 * 1024, timeout: 30000, ...extra });
  assert.ifError(r.error); return r;
};
const ok = (exe, argv, extra) => { const r = call(exe, argv, extra); assert.equal(r.status, 0, r.stderr?.toString()); return r; };
mkdirSync(evidence, { recursive: true });
try {
  for (const dir of [home, consumer, bin]) mkdirSync(dir);
  const member = "package/dist/cli/structural-tokenizer-assets/tokenizer.cjs";
  const tokenFile = join(temp, "tokenizer.cjs"), tokenSource = ok("tar", ["-xOzf", historical, member]).stdout;
  assert.equal(sha(tokenSource), "e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff");
  writeFileSync(tokenFile, tokenSource);
  const tokenizer = createRequire(import.meta.url)(tokenFile).open(), count = b => tokenizer.encode(b.toString("utf8"), [], []).length;
  const suppliedArchive = process.argv[4];
  assert.ok(process.argv.length <= 5, "Unexpected proof arguments");
  let archive;
  if (suppliedArchive !== undefined) {
    assert.equal(suppliedArchive, resolve(suppliedArchive), "Use an absolute archive path");
    assert.match(process.env.ARCHIVE_SHA256 ?? "", /^[a-f0-9]{64}$/u);
    assert.equal(sha(readFileSync(suppliedArchive)), process.env.ARCHIVE_SHA256);
    archive = suppliedArchive;
  } else {
    const pack = ok("npm", ["pack", "--json", "--pack-destination", temp], { cwd: root });
    const text = pack.stdout.toString();
    archive = join(temp, JSON.parse(text.slice(text.lastIndexOf("\n[") + 1))[0].filename);
  }
  writeFileSync(join(consumer, "package.json"), '{"name":"docker-replica-proof","private":true}');
  primeOmniCache(env);
  ok("npm", ["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", archive], { cwd: consumer });
  const install = join(consumer, "node_modules/hugr-lean/dist/cli"), shell = join(install, "shell.js"), cli = join(install, "index.js");
  writeFileSync(join(bin, "docker"), "#!" + process.execPath + "\n" + `const fs = require('node:fs');
fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(process.argv.slice(2)) + '\\n');
const mode = JSON.parse(fs.readFileSync(${JSON.stringify(active)}, 'utf8'));
process.stderr.write(fs.readFileSync(${JSON.stringify(errors)})); process.stdout.write(fs.readFileSync(${JSON.stringify(data)})); process.exitCode = mode.status;\n`, { mode: 0o700 });
  const expected = new Set(["docker-real-replicas-32", "docker-real-replicas-64", "docker-real-mixed-64"]);
  const results = [];
  function observe(label, command, argv, input, stderr, status, transform, cohort, extra = {}) {
    writeFileSync(active, JSON.stringify({ status })); writeFileSync(data, input); writeFileSync(errors, stderr);
    const before = existsSync(calls) ? readFileSync(calls, "utf8").trim().split("\n").length : 0;
    const r = call(process.execPath, [shell, "-c", command], extra);
    assert.equal(r.status, status); assert.equal(r.signal, null); assert.deepEqual(r.stderr, stderr);
    const logged = readFileSync(calls, "utf8").trim().split("\n");
    assert.equal(logged.length, before + 1); assert.deepEqual(JSON.parse(logged.at(-1)), argv);
    const view = r.stdout.toString("utf8"), inputTokens = count(input), outputTokens = count(r.stdout);
    let oracle;
    if (transform) {
      oracle = verifyReplicaSummary(input.toString("utf8"), view.slice(0, view.lastIndexOf("# original ")));
      const id = /\[full output: hugr-lean recall ([0-9a-f]{32})\]\n$/u.exec(view)?.[1]; assert.ok(id);
      assert.ok(view.includes("# original " + input.length + " bytes SHA-256 " + sha(input)));
      const recovered = ok(process.execPath, [cli, "recall", id]).stdout;
      assert.deepEqual(recovered, input); writeFileSync(join(evidence, label + ".recall"), recovered);
      assert.ok(10 * outputTokens <= 3 * inputTokens, "fixed cohort local token floor missed");
      assert.ok(10 * r.stdout.length <= 3 * input.length, "full receipt byte floor missed");
    } else assert.deepEqual(r.stdout, input);
    writeFileSync(join(evidence, label + ".stdout"), r.stdout); writeFileSync(join(evidence, label + ".stderr"), r.stderr);
    results.push({ label, status, inputSha256: sha(input), inputBytes: input.length, visibleBytes: r.stdout.length,
      inputTokens, outputTokens, transformed: transform, recovered: transform, cohort, oracle });
  }
  for (const row of receipt.rows) {
    const raw = readFileSync(join(captures, row.nativeFile)), stderr = readFileSync(join(captures, row.name + ".native.stderr"));
    assert.equal(sha(raw), row.nativeStdoutSHA256); assert.equal(sha(stderr), row.nativeStderrSHA256); assert.equal(raw.length, row.inputBytes);
    observe(row.name, row.command, row.nativeArgv.slice(1), raw, stderr, row.status, expected.has(row.name), !row.control);
  }
  const raw = readFileSync(join(captures, "docker-real-replicas-64.native.stdout")), argv = ["ps", "--all"], cmd = "docker " + argv.join(" ");
  observe("failure", cmd, argv, raw, Buffer.from("docker failure\n"), 17, false, false);
  observe("diagnostic", cmd, argv, raw, Buffer.from("original daemon warning\n"), 0, false, false);
  observe("unknown", cmd, argv, Buffer.concat([raw, Buffer.from("unknown producer row\n")]), Buffer.alloc(0), 0, false, false);
  const blocked = join(temp, "blocked-home"); writeFileSync(blocked, "not a directory");
  observe("unavailable-storage", cmd, argv, raw, Buffer.alloc(0), 0, false, false, { env: { ...env, HOME: blocked, XDG_CONFIG_HOME: join(blocked, "config") } });
  const cohort = results.filter(r => r.cohort), total = cohort.reduce((a, r) => ({ inputTokens: a.inputTokens + r.inputTokens, outputTokens: a.outputTokens + r.outputTokens, inputBytes: a.inputBytes + r.inputBytes, outputBytes: a.outputBytes + r.visibleBytes }), { inputTokens: 0, outputTokens: 0, inputBytes: 0, outputBytes: 0 });
  assert.equal(cohort.length, 5); assert.equal(cohort.filter(r => r.transformed).length, 3);
  assert.ok(total.outputTokens * 10 <= total.inputTokens * 3, "all five original workloads including fallbacks must meet the weighted token target");
  if (suppliedArchive !== undefined) assert.equal(sha(readFileSync(archive)), process.env.ARCHIVE_SHA256);
  writeFileSync(join(evidence, "candidate.tgz"), readFileSync(archive));
  const result = { status: "PASS", candidate: process.env.CANDIDATE_SHA ?? null, packageSha256: sha(readFileSync(archive)), historicalSource: receipt.source, total, results };
  writeFileSync(join(evidence, "result.json"), JSON.stringify(result, null, 2) + "\n"); console.log(JSON.stringify(result));
} finally { rmSync(temp, { recursive: true, force: true }); }
