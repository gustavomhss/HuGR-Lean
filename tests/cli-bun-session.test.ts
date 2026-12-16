import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { linkCliRuntime } from "./cli-build-runtime.js";

const supported = ["darwin", "linux"].includes(process.platform) && "execve" in process;
const project = fileURLToPath(new URL("../", import.meta.url));
const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const captures = new URL("../fixtures/bun-session/captures.json", import.meta.url);

test("global Bun forwards both streams on failed, interrupted, incomplete, over-limit or invalid capture", { skip: !supported }, async context => {
  const data = JSON.parse(await readFile(captures, "utf8"));
  const record = data.find((item: { version: string; name: string }) => item.version === "1.4.5" && item.name === "test");
  const base = await mkdtemp(join(tmpdir(), "lean-global-bun-"));
  context.after(() => rm(base, { recursive: true, force: true }));
  const config = join(base, "config"), build = join(base, "build"), bin = join(base, "native");
  await Promise.all([mkdir(build), mkdir(bin)]);
  await writeFile(join(build, "package.json"), '{"type":"module"}\n');
  execFileSync(process.execPath, [join(project, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json",
    "--outDir", build], { cwd: project });
  await linkCliRuntime(build);
  await writeFile(join(bin, "bun"), `#!/usr/bin/env node
const { writeSync } = require("node:fs");
const { spawn } = require("node:child_process");
const mode = process.env.LEAN_BUN_FIXTURE;
writeSync(1, ${JSON.stringify(record.stdout)});
if (mode === "input" || mode === "partial") {
  writeSync(2, mode === "input" ? "READY_FOR_STDIN\\n" : "READY_FOR_STDIN");
  setTimeout(() => process.exit(21), 2000).unref();
  process.stdin.once("data", () => { writeSync(2, " sent input\\n"); process.stdin.destroy(); });
} else writeSync(2, ${JSON.stringify(record.stderr)});
if (mode === "failed") process.exitCode = 19;
if (mode === "signal") process.kill(process.pid, "SIGTERM");
if (mode === "invalid") writeSync(2, Buffer.from([0xff, 0xe2]));
// A nonblocking pipe may accept only part of one writeSync call. The stream
// retains the full oversize payload and completes it as the reader drains.
if (mode === "oversize") process.stderr.write(Buffer.alloc(4 * 1024 * 1024, 113), error => {
  if (error) throw error;
});
if (mode === "incomplete") {
  spawn(process.execPath, ["-e", "setTimeout(() => process.stderr.write('late diagnostic'), 425)"],
    { stdio: ["ignore", "ignore", "inherit"] }).unref();
}
`, { mode: 0o700 });
  const env = { ...process.env, HOME: base, SHELL: "/bin/bash", XDG_CONFIG_HOME: config,
    PATH: [bin, dirname(process.execPath), "/usr/bin", "/bin"].join(":"), NODE_OPTIONS: undefined, BASH_ENV: undefined };
  await writeFile(join(base, ".profile"), "export PATH=" + quote(env.PATH) + "\n");
  const cli = (name: string) => execFileSync(process.execPath, [join(build, "cli/index.js"), name], { env });
  assert.equal(cli("on").toString(), "on\n");
  const close = process.platform === "linux" ? [
    "for lean_fd_path in /proc/$$/fd/[0-9]*; do",
    "  lean_fd=\${lean_fd_path##*/}",
    "  case $lean_fd in 0|1|2) continue ;; esac",
    "  [ -e \"$lean_fd_path\" ] && exec {lean_fd}>&-",
    "done",
  ].join("\n") : "";
  function invoke(mode: string, merge = false) {
    const result = spawnSync("/bin/bash", ["-lc", close + "\nexec bun test ./tests/pass.test.ts" + (merge ? " 2>&1" : "")],
      { env: { ...env, LEAN_BUN_FIXTURE: mode }, timeout: 12_000, maxBuffer: 8 * 1024 * 1024 });
    assert.ifError(result.error);
    return result;
  }

  const success = invoke("success");
  assert.equal(success.status, 0);
  assert.equal(success.stdout.toString(), record.stdout);
  assert.equal(success.stderr.toString(), record.expected.stderr);
  for (const [mode, code, signal, extra] of [
    ["failed", 19, null, Buffer.alloc(0)],
    ["signal", null, "SIGTERM", Buffer.alloc(0)],
    ["invalid", 0, null, Buffer.from([0xff, 0xe2])],
    ["oversize", 0, null, Buffer.alloc(4 * 1024 * 1024, 113)],
    ["incomplete", 0, null, Buffer.from("late diagnostic")],
  ] as const) {
    const result = invoke(mode);
    assert.equal(result.status, code, mode);
    assert.equal(result.signal, signal, mode);
    assert.deepEqual(result.stdout, Buffer.from(record.stdout), mode);
    assert.deepEqual(result.stderr, Buffer.concat([Buffer.from(record.stderr), extra]), mode);
  }
  for (const mode of ["input", "partial"]) {
    const child = spawn("/bin/bash", ["-lc", close + "\nexec bun test ./tests/pass.test.ts"], {
      env: { ...env, LEAN_BUN_FIXTURE: mode }, stdio: ["pipe", "pipe", "pipe"],
    });
    const stdout: Buffer[] = [], stderr: Buffer[] = [];
    let sent = false;
    child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => {
      stderr.push(chunk);
      if (!sent && Buffer.concat(stderr).includes("READY_FOR_STDIN")) {
        sent = true;
        child.stdin.end("input\n");
      }
    });
    child.stdin.on("error", () => {});
    const timer = setTimeout(() => child.kill("SIGKILL"), 5000).unref();
    try {
      assert.deepEqual(await once(child, "close"), [0, null], mode);
      assert.ok(sent, mode);
      assert.equal(Buffer.concat(stdout).toString(), record.stdout, mode);
      assert.equal(Buffer.concat(stderr).toString(),
        "READY_FOR_STDIN" + (mode === "input" ? "\n" : "") + " sent input\n", mode);
    } finally { clearTimeout(timer); }
  }
  const merged = invoke("success", true);
  assert.equal(merged.status, 0);
  assert.equal(merged.stdout.toString(), record.stdout + record.stderr);
  assert.equal(merged.stderr.length, 0);
});
