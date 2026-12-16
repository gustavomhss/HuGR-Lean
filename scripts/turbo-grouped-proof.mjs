// Installed replay of the retained PR #246 real Turbo grouped capture.
import { primeOmniCache } from "./omni-offline-cache.mjs";
import assert from "node:assert/strict";
import { verifySharedInventory } from "./turbo-shared-oracle.mjs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const evidence = resolve(process.argv[2] ?? "turbo-grouped-evidence");
const raw = readFileSync(join(root, "fixtures/profiles/turbo/grouped-32-native.stdout"));
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
assert.equal(sha(raw), "8c9955113b9d84f1a37b78b4ea4a8da42c10af2c60b18ad768b094594e0d286d");
const temp = mkdtempSync(join(tmpdir(), "lean-turbo-grouped-"));
const home = join(temp, "home"), consumer = join(temp, "consumer"), bin = join(temp, "bin");
const active = join(temp, "active"), calls = join(temp, "calls"), data = join(temp, "data");
const args = ["build", "--log-order=grouped", "--log-prefix=task"], command = "turbo " + args.join(" ");
const env = { HOME: home, XDG_CONFIG_HOME: join(temp, "config"), PATH: [bin, dirname(process.execPath), "/usr/bin", "/bin"].join(":"),
  SHELL: "/bin/bash", HUGR_LEAN_REAL_SHELL: "/bin/bash", TERM: "dumb", LANG: "C.UTF-8", npm_config_cache: join(temp, "npm-cache"),
  npm_config_update_notifier: "false" };
const call = (exe, argv, extra = {}) => {
  const r = spawnSync(exe, argv, { cwd: temp, env, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 8 * 1024 * 1024, timeout: 30000, ...extra });
  assert.ifError(r.error); return r;
};
const ok = (exe, argv, extra) => { const r = call(exe, argv, extra); assert.equal(r.status, 0, r.stderr?.toString()); return r; };
mkdirSync(evidence, { recursive: true });
try {
  for (const dir of [home, consumer, bin]) mkdirSync(dir);
  const suppliedArchive = process.argv[3];
  assert.ok(process.argv.length <= 4, "Unexpected proof arguments");
  let archive;
  if (suppliedArchive !== undefined) {
    assert.equal(suppliedArchive, resolve(suppliedArchive), "Use an absolute archive path");
    assert.match(process.env.ARCHIVE_SHA256 ?? "", /^[a-f0-9]{64}$/u);
    assert.equal(sha(readFileSync(suppliedArchive)), process.env.ARCHIVE_SHA256);
    archive = suppliedArchive;
  } else {
    const pack = ok("npm", ["pack", "--json", "--pack-destination", temp], { cwd: root });
    const json = pack.stdout.toString();
    archive = join(temp, JSON.parse(json.slice(json.lastIndexOf("\n[") + 1))[0].filename);
  }
  writeFileSync(join(consumer, "package.json"), '{"name":"turbo-proof","private":true}');
  primeOmniCache(env);
  ok("npm", ["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", archive], { cwd: consumer });
  const install = join(consumer, "node_modules/hugr-lean/dist/cli"), shell = join(install, "shell.js"), cli = join(install, "index.js");
  writeFileSync(join(bin, "turbo"), "#!" + process.execPath + "\n" + `const fs = require('node:fs');
fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(process.argv.slice(2)) + '\\n');
const mode = JSON.parse(fs.readFileSync(${JSON.stringify(active)}, 'utf8'));
process.stderr.write(mode.stderr); process.stdout.write(fs.readFileSync(${JSON.stringify(data)})); process.exitCode = mode.status;\n`, { mode: 0o700 });
  const results = [];
  function observe(label, input, status, transform, suffix = "", extra = {}) {
    writeFileSync(active, JSON.stringify({ status, stderr: "original stderr warning\n" })); writeFileSync(data, input);
    const before = existsSync(calls) ? readFileSync(calls, "utf8").trim().split("\n").length : 0;
    const r = call(process.execPath, [shell, "-c", command + suffix], extra);
    assert.equal(r.status, status); assert.equal(r.signal, null); assert.equal(r.stderr.toString(), "original stderr warning\n");
    const logged = readFileSync(calls, "utf8").trim().split("\n");
    assert.equal(logged.length, before + 1); assert.deepEqual(JSON.parse(logged.at(-1)), args);
    const view = r.stdout.toString("utf8");
    if (transform) {
      // Independent comparison expands only the shared artifact list in the
      // proof; the agent receives the literal list and task associations.
      const original = input.toString("utf8");
      const body = view.slice(0, view.lastIndexOf("# original "));
      assert.deepEqual(verifySharedInventory(original, body, true), { tasks: 32, sharedLists: 1 });
      assert.ok(r.stdout.length * 10 <= input.length * 3, "grouped fixture reduction floor missed");
      const id = /\[full output: hugr-lean recall ([0-9a-f]{32})\]\n$/u.exec(view)?.[1]; assert.ok(id);
      assert.ok(view.includes("# original " + input.length + " bytes SHA-256 " + sha(input)));
      const recovered = ok(process.execPath, [cli, "recall", id]).stdout;
      assert.deepEqual(recovered, input); writeFileSync(join(evidence, label + ".recall"), recovered);
    } else assert.deepEqual(r.stdout, input);
    writeFileSync(join(evidence, label + ".stdout"), r.stdout); writeFileSync(join(evidence, label + ".stderr"), r.stderr);
    results.push({ label, status, inputSha256: sha(input), inputBytes: input.length, visibleBytes: r.stdout.length, transformed: transform, recovered: transform });
  }
  observe("grouped", raw, 0, true);
  observe("different-inventory", Buffer.from(raw.toString().replace("@lean/service-10:build: artifact dist/file-00.js bytes=50", "@lean/service-10:build: artifact dist/file-00.js bytes=52")), 0, true);
  observe("failure", raw, 7, false);
  observe("truncated", raw.subarray(0, raw.length - 20), 0, false);
  observe("wrong-task", Buffer.from(raw.toString().replace("@lean/service-10:build: artifact", "@lean/service-14:build: artifact")), 0, false);
  observe("ordinary-pipe", raw, 0, false, " | cat");
  const blocked = join(temp, "blocked-home"); writeFileSync(blocked, "not a directory");
  observe("unavailable-storage", raw, 0, false, "", { env: { ...env, HOME: blocked, XDG_CONFIG_HOME: join(blocked, "config") } });
  if (suppliedArchive !== undefined) assert.equal(sha(readFileSync(archive)), process.env.ARCHIVE_SHA256);
  writeFileSync(join(evidence, "candidate.tgz"), readFileSync(archive));
  writeFileSync(join(evidence, "result.json"), JSON.stringify({ status: "PASS", candidate: process.env.CANDIDATE_SHA ?? null,
    packageSha256: sha(readFileSync(archive)), results }, null, 2) + "\n");
  console.log(JSON.stringify({ status: "PASS", results }));
} finally { rmSync(temp, { recursive: true, force: true }); }
