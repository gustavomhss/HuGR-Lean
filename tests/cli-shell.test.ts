import assert from "node:assert/strict";
import { execFileSync, spawn, type StdioOptions } from "node:child_process";
import { once } from "node:events";
import { access, chmod, mkdtemp, open, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test, type TestContext } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { linkCliRuntime } from "./cli-build-runtime.js";

const posixOnly = { skip: process.platform === "win32" };
const root = fileURLToPath(new URL("../", import.meta.url));
const summary = "    Finished `dev` profile [unoptimized + debuginfo] target(s) in 0.46s\n";
const cargo = "   Compiling shell_fixture v0.1.0 (/tmp/café)\n" + summary;
let build: string | undefined;

before(async () => {
  if (posixOnly.skip) return;
  build = await mkdtemp(join(tmpdir(), "hugr-lean-shell-build-"));
  await writeFile(join(build, "package.json"), '{"type":"module"}\n');
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json",
    "--outDir", build], { cwd: root });
  await linkCliRuntime(build);
});
after(async () => {
  if (build) await rm(build, { recursive: true, force: true });
});

type Mode = "hold" | "stderr" | "binary" | "large" | "background" | "merged" | "closed-stderr" | "backpressure" | "ordered";

async function sandbox(t: TestContext, options: { code?: number; mode?: Mode } = {}) {
  const cwd = await mkdtemp(join(tmpdir(), "hugr-lean-shell-test-"));
  const cargoPath = join(cwd, "cargo");
  await writeFile(cargoPath, `#!/usr/bin/env node
const { writeSync, writeFileSync } = require("node:fs");
const { spawn } = require("node:child_process");
const mode = process.env.FIXTURE_MODE;
if (mode === "merged") {
  for (let n = 0; n < 400; n++) {
    writeSync(2, "E");
    writeSync(1, "O");
  }
  process.exit(101);
}
if (mode === "backpressure") {
  spawn("/bin/sh", ["-c", "sleep 0.2; printf ready >&2"], { stdio: "inherit" }).unref();
  writeFileSync("emitted", String(process.pid));
  writeSync(1, Buffer.alloc(5 * 1024 * 1024, 0x78));
  process.exit(101);
}
if (mode === "closed-stderr") {
  try { writeSync(2, "diagnostic"); } catch (error) { if (error.code !== "EPIPE") throw error; }
}
if (mode === "binary") writeSync(1, Buffer.from([0xff, 0xc3, 0x28]));
if (mode === "large") writeSync(1, Buffer.alloc(4 * 1024 * 1024 + 1, 0x78));
writeSync(1, ${JSON.stringify(cargo)});
if (mode === "stderr") writeSync(2, "compiler stderr 🔥\\r\\n");
if (mode === "ordered") {
  setTimeout(() => writeSync(2, "stderr-after\\n"), 100);
}
if (mode === "hold") {
  writeFileSync("emitted", String(process.pid));
  setInterval(() => {}, 10_000);
} else if (mode === "background") {
  const writer = spawn(process.execPath, ["-e", "setInterval(() => {}, 10000)"], { stdio: "inherit" });
  writeFileSync("emitted", String(writer.pid));
  writer.unref();
} else {
  process.exitCode = Number(process.env.FIXTURE_EXIT);
}
`);
  await chmod(cargoPath, 0o700);
  const children = new Set<ReturnType<typeof spawn>>();
  t.after(async () => {
    for (const child of children) if (child.pid) {
      try { process.kill(-child.pid, "SIGKILL"); } catch { /* The group already exited. */ }
    }
    await rm(cwd, { recursive: true, force: true });
  });
  function start(args: string[], stdio: StdioOptions = ["ignore", "pipe", "pipe"], native = false) {
    const child = spawn(native ? "/bin/sh" : process.execPath, native ? args : [join(build!, "cli/shell.js"), ...args], {
      cwd, detached: true, stdio,
      env: { ...process.env, PATH: `${cwd}:${dirname(process.execPath)}:/usr/bin:/bin`, HUGR_LEAN_REAL_SHELL: "/bin/sh",
        FIXTURE_EXIT: String(options.code ?? 0), FIXTURE_MODE: options.mode ?? "" },
    });
    const stdout: Buffer[] = [], stderr: Buffer[] = [];
    children.add(child);
    child.stdout?.on("data", (chunk: Buffer) => stdout.push(chunk));
    child.stderr?.on("data", (chunk: Buffer) => stderr.push(chunk));
    const timer = setTimeout(() => {
      if (child.pid) try { process.kill(-child.pid, "SIGKILL"); } catch { /* Already exited. */ }
      child.stdout?.destroy();
      child.stderr?.destroy();
    }, 45_000).unref();
    const done = once(child, "close").then(([code, signal]) => {
      clearTimeout(timer);
      children.delete(child);
      return { code, signal, stdout: Buffer.concat(stdout), stderr: Buffer.concat(stderr) };
    });
    return { child, done };
  }
  return { cwd, start };
}

test("selected shell filters a complete success and forwards unknown invocations and argv", posixOnly, async (t) => {
  const { start } = await sandbox(t);
  assert.deepEqual(await start(["-c", "cargo build"]).done,
    { code: 0, signal: null, stdout: Buffer.from(summary), stderr: Buffer.alloc(0) });
  assert.deepEqual(await start(["-c", 'printf "%s" "$1"', "name", "café🔥\r\n"]).done,
    { code: 0, signal: null, stdout: Buffer.from("café🔥\r\n"), stderr: Buffer.alloc(0) });
});

test("nonzero exit and stderr preserve the complete original", posixOnly, async (t) => {
  const failure = await sandbox(t, { code: 101 });
  assert.deepEqual(await failure.start(["-c", "cargo build"]).done,
    { code: 101, signal: null, stdout: Buffer.from(cargo), stderr: Buffer.alloc(0) });
  const diagnostics = await sandbox(t, { mode: "stderr" });
  assert.deepEqual(await diagnostics.start(["-c", "cargo build"]).done,
    { code: 0, signal: null, stdout: Buffer.from(cargo), stderr: Buffer.from("compiler stderr 🔥\r\n") });
});

test("invalid UTF-8 and output above the byte limit are passed through exactly", posixOnly, async (t) => {
  const binary = await sandbox(t, { mode: "binary" });
  const large = await sandbox(t, { mode: "large" });
  assert.deepEqual((await binary.start(["-c", "cargo build"]).done).stdout,
    Buffer.concat([Buffer.from([0xff, 0xc3, 0x28]), Buffer.from(cargo)]));
  assert.deepEqual((await large.start(["-c", "cargo build"]).done).stdout,
    Buffer.concat([Buffer.alloc(4 * 1024 * 1024 + 1, 0x78), Buffer.from(cargo)]));
});

test("Turbo shell capture leaves stderr native and declines failures, unknown stdout, and file sinks", posixOnly, async (t) => {
  const { cwd, start } = await sandbox(t);
  const corpus = JSON.parse(await readFile(join(root, "fixtures/profiles/turbo/cases.json"), "utf8"));
  const { output, expected } = corpus.cases[0] as { output: string; expected: string };
  const executable = join(cwd, "turbo");
  const banner = "• turbo 2.9.6\n";
  const command = ["-c", "turbo run lint build --log-order=stream --log-prefix=task"];
  const writeTurbo = async (stderr: string, code: number) => {
    await writeFile(executable, `#!/usr/bin/env node\nprocess.stderr.write(${JSON.stringify(stderr)});` +
      `\nprocess.stdout.write(${JSON.stringify(output)});\nprocess.exitCode = ${code};\n`, { mode: 0o700 });
  };
  await writeTurbo(banner, 0);
  assert.deepEqual(await start(command).done,
    { code: 0, signal: null, stdout: Buffer.from(expected), stderr: Buffer.from(banner) });
  const out = await open(join(cwd, "stdout"), "w");
  const err = await open(join(cwd, "stderr"), "w");
  try { assert.equal((await start(command, ["ignore", out.fd, err.fd]).done).code, 0); }
  finally { await Promise.all([out.close(), err.close()]); }
  assert.equal(await readFile(join(cwd, "stdout"), "utf8"), output);
  assert.equal(await readFile(join(cwd, "stderr"), "utf8"), banner);
  for (const [stderr, code] of [[banner + "diagnostic\n", 0], [banner.slice(0, -1), 0], [banner, 1]] as const) {
    await writeTurbo(stderr, code);
    assert.deepEqual(await start(command).done,
      { code, signal: null, stdout: Buffer.from(code === 0 ? expected : output), stderr: Buffer.from(stderr) });
  }
  await writeFile(executable, `#!/usr/bin/env node\nprocess.stderr.write(${JSON.stringify(banner)});` +
    `\nprocess.stdout.write("prompt before completion\\n"); process.stdin.once("data", () => process.exit(0));\n`);
  const prompt = start(command, ["pipe", "pipe", "pipe"]);
  const chunk = await Promise.race([once(prompt.child.stdout!, "data"), sleep(3000, [], { ref: false })]);
  assert.equal(String(chunk[0]), "prompt before completion\n");
  prompt.child.stdin!.end("answer\n");
  assert.equal((await prompt.done).code, 0);
});

test("Turbo preserves the native exit code when the stderr reader closes", posixOnly, async (t) => {
  const { cwd, start } = await sandbox(t);
  const corpus = JSON.parse(await readFile(join(root, "fixtures/profiles/turbo/cases.json"), "utf8"));
  const { output } = corpus.cases[0] as { output: string };
  const banner = "• turbo 2.9.6\n";
  const args = ["-c", "turbo run lint build --log-order=stream --log-prefix=task"];
  for (const afterBanner of [false, true]) {
    await writeFile(join(cwd, "turbo"), `#!/usr/bin/env node
const { readSync, writeSync } = require("node:fs");
const banner = ${JSON.stringify(banner)};
if (${afterBanner}) writeSync(2, banner);
readSync(0, Buffer.alloc(1), 0, 1, null);
try {
  writeSync(2, ${afterBanner} ? "later diagnostic\\n" : banner);
} catch (error) {
  if (error.code !== "EPIPE") throw error;
  process.exitCode = 73;
}
writeSync(1, ${JSON.stringify(output)});
`, { mode: 0o700 });
    const observe = async (native: boolean) => {
      const { child, done } = start(args, ["pipe", "pipe", "pipe"], native);
      assert.ok(child.stdin && child.stderr);
      if (afterBanner) {
        const chunk = await Promise.race([once(child.stderr, "data"), sleep(4000, [], { ref: false })]);
        assert.equal(String(chunk[0]), banner);
      }
      const closed = once(child.stderr, "close");
      child.stderr.destroy();
      await closed;
      child.stdin.end("1");
      return done;
    };
    const native = await observe(true);
    assert.equal(native.code, 73);
    assert.deepEqual(native.stdout, Buffer.from(output));
    assert.deepEqual(await observe(false), native);
  }
});

test("foreground Turbo keeps native output and PID, including when that PID receives SIGKILL", {
  skip: !["darwin", "linux"].includes(process.platform) || !("execve" in process),
  timeout: 45_000,
}, async (t) => {
  try { await access("/usr/bin/ruby"); }
  catch { t.skip("The system Ruby PTY is unavailable"); return; }
  const { cwd } = await sandbox(t);
  const corpus = JSON.parse(await readFile(join(root, "fixtures/profiles/turbo/cases.json"), "utf8"));
  const { output } = corpus.cases[0] as { output: string };
  const preamble = output.split("\n").slice(0, 5).join("\n") + "\n";
  const banner = "• turbo 2.9.6\n";
  const executable = join(cwd, "turbo");
  const config = join(cwd, "config");
  const shim = join(config, "hugr-lean", "global", "bin", "turbo");
  const args = ["run", "lint", "build", "--log-order=stream", "--log-prefix=task"];
  const env = { HOME: cwd, XDG_CONFIG_HOME: config, SHELL: "/bin/bash", TERM: "xterm", LC_ALL: "C",
    PATH: `${cwd}:${dirname(process.execPath)}:/usr/bin:/bin` };
  await writeFile(executable, `#!/usr/bin/env node
const { fstatSync, renameSync, writeFileSync, writeSync } = require("node:fs");
const marker = process.env.FIXTURE_MARKER;
writeSync(2, ${JSON.stringify(banner)});
writeSync(1, marker ? ${JSON.stringify(preamble)} : ${JSON.stringify(output)});
if (marker) {
  const tty = [0, 1, 2].map(fd => fstatSync(fd).rdev);
  writeFileSync(marker + ".tmp", JSON.stringify({ pid: process.pid, argv: process.argv.slice(2), tty }));
  renameSync(marker + ".tmp", marker);
  setTimeout(() => process.exit(99), 9_000);
}
`, { mode: 0o700 });
  execFileSync(process.execPath, [join(build!, "cli/index.js"), "on"], { cwd, env });
  const pty = String.raw`
require "json"
require "pty"
marker, program, *args = ARGV
reader, _, pid = PTY.spawn("/bin/sh", "-c", 'stty rows 37 cols 120 && exec "$@"', "sh", program, *args)
output = "".b
killed = false
deadline = Process.clock_gettime(Process::CLOCK_MONOTONIC) + 10
loop do
  if !marker.empty? && !killed && File.exist?(marker)
    Process.kill(:KILL, pid)
    killed = true
  end
  raise "Turbo PTY timed out" if Process.clock_gettime(Process::CLOCK_MONOTONIC) >= deadline
  next unless IO.select([reader], nil, nil, 0.02)
  output << reader.readpartial(16_384)
rescue EOFError, Errno::EIO
  break
end
_, status = Process.waitpid2(pid)
puts JSON.generate([status.exitstatus, status.termsig, pid, output.unpack1("H*")])
`;
  async function run(program: string, mode: "success" | "kill", markerName: string) {
    const marker = mode === "kill" ? join(cwd, markerName) : "";
    const result = execFileSync("/usr/bin/ruby", ["--disable=gems", "-e", pty, "--", marker, program, ...args], {
      cwd, env: { ...env, FIXTURE_MARKER: marker || undefined }, encoding: "utf8", timeout: 12_000,
    });
    const [code, signal, pid, hex] = JSON.parse(result) as [number | null, number | null, number, string];
    const producer = marker ? JSON.parse(await readFile(marker, "utf8")) as { pid: number; argv: string[]; tty: number[] } : undefined;
    return { code, signal, pid, output: Buffer.from(hex, "hex"), producer };
  }
  const native = await run(executable, "kill", "native-emitted");
  const active = await run(shim, "kill", "active-emitted");
  assert.equal(native.output.toString(), (banner + preamble).replaceAll("\n", "\r\n"));
  assert.ok(active.output.equals(native.output),
    `Activated Turbo emitted ${active.output.length} bytes, native Turbo emitted ${native.output.length}`);
  for (const result of [native, active]) {
    assert.equal(result.code, null);
    assert.equal(result.signal, 9);
    assert.equal(result.producer?.pid, result.pid);
    assert.deepEqual(result.producer?.argv, args);
    assert.ok(result.producer?.tty[0]);
    assert.deepEqual(result.producer.tty, Array(3).fill(result.producer.tty[0]));
  }
  for (const program of [executable, shim]) {
    const result = await run(program, "success", "");
    assert.equal(result.code, 0);
    assert.equal(result.signal, null);
    assert.equal(result.output.toString(), (banner + output).replaceAll("\n", "\r\n"));
  }
});

test("the shell collector indexes grouped Turbo warnings with the original command and banner", posixOnly, async (t) => {
  const { cwd, start } = await sandbox(t);
  const banner = "• turbo 2.8.21\n";
  const header = ["", "   • Packages in scope: @lean/app", "   • Running build in 1 packages", "   • Remote caching disabled", ""];
  const group = ["::group::@lean/app:build", "cache miss, executing 0123456789abcdef",
    "ℹ tsdown v0.22.14 powered by rolldown v1.1.2", "ℹ Build start"];
  const table = Array.from({ length: 40 }, (_, index) => `ℹ dist/bundle-${index}.js 1.00 kB`);
  const warning = "[SOURCEMAP_BROKEN] could not read input";
  const tail = ["ℹ 40 files, total: 40.00 kB", warning, "  ↳ /workspace/app.ts:15",
    "✔ Build complete in 10ms", "::endgroup::", "", " Tasks:    1 successful, 1 total", "Cached:    0 cached, 1 total",
    "  Time:    21ms", "", ""];
  const original = [...header, ...group, ...table, ...tail].join("\n");
  const expected = [...header, "Warnings by package (examples)", `@lean/app:build: ${warning}`, "",
    "Task output", ...group, ...tail].join("\n");
  await writeFile(join(cwd, "turbo"), `#!/usr/bin/env node
if (JSON.stringify(process.argv.slice(2)) !== '["build"]') process.exit(90);
process.stderr.write(${JSON.stringify(banner)});
process.stdout.write(${JSON.stringify(original)});
`, { mode: 0o700 });
  const result = await start(["-c", "turbo build"]).done;
  assert.equal(result.code, 0);
  assert.equal(result.signal, null);
  assert.equal(result.stdout.toString(), expected);
  assert.equal(result.stderr.toString(), banner);
});

async function expectOutputMarker(cwd: string) {
  for (let attempt = 0; ; attempt++) {
    try { await access(join(cwd, "emitted")); break; }
    catch (error) {
      assert.equal((error as NodeJS.ErrnoException).code, "ENOENT");
      if (attempt === 1_250) assert.fail("The real command did not reach the fixture boundary");
      await sleep(20);
    }
  }
}

test("SIGKILL of the entire command group preserves the buffered original", { ...posixOnly, timeout: 47_000 }, async (t) => {
  const { cwd, start } = await sandbox(t, { mode: "hold" });
  const { child, done } = start(["-c", "cargo build"]);
  await expectOutputMarker(cwd);
  assert.ok(child.pid);
  process.kill(-child.pid, "SIGKILL");
  assert.deepEqual(await done,
    { code: null, signal: "SIGKILL", stdout: Buffer.from(cargo), stderr: Buffer.alloc(0) });
});

test("a background writer cannot delay shell exit or turn an incomplete capture into a reduction", { ...posixOnly, timeout: 47_000 }, async (t) => {
  const { cwd, start } = await sandbox(t, { mode: "background" });
  const { child, done } = start(["-c", "cargo build"]);
  const shellExited = once(child, "exit");
  await expectOutputMarker(cwd);
  assert.deepEqual(await Promise.race([shellExited, sleep(4_000, "shell still running", { ref: false })]), [0, null]);
  assert.ok(child.pid);
  process.kill(-child.pid, "SIGKILL");
  assert.deepEqual(await done,
    { code: 0, signal: null, stdout: Buffer.from(cargo), stderr: Buffer.alloc(0) });
});

test("an already-merged sink keeps the command's cross-stream write order", posixOnly, async (t) => {
  const { cwd, start } = await sandbox(t, { mode: "merged" });
  const path = join(cwd, "merged.txt");
  const file = await open(path, "w");
  try {
    const { done } = start(["-c", "cargo build"], ["ignore", file.fd, file.fd]);
    assert.equal((await done).code, 101);
  } finally { await file.close(); }
  assert.equal(await readFile(path, "utf8"), "EO".repeat(400));
});

test("a closed downstream stderr leaves stdout intact", posixOnly, async (t) => {
  const { start } = await sandbox(t, { mode: "closed-stderr" });
  const { child, done } = start(["-c", "cargo build"]);
  child.stderr?.destroy();
  const result = await done;
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, Buffer.from(cargo));
});

test("stderr stays readable while the host applies backpressure to stdout", { ...posixOnly, timeout: 47_000 }, async (t) => {
  const { cwd, start } = await sandbox(t, { mode: "backpressure" });
  const { child, done } = start(["-c", "cargo build"]);
  assert.ok(child.stdout && child.stderr);
  child.stdout.pause();
  try {
    const diagnostic = once(child.stderr, "data").then(([chunk]) => chunk.toString());
    await expectOutputMarker(cwd);
    assert.equal(await Promise.race([diagnostic, sleep(4_000, "stderr is blocked", { ref: false })]), "ready");
  } finally { child.stdout.resume(); }
  const result = await done;
  assert.equal(result.code, 101);
  assert.deepEqual(result.stdout, Buffer.alloc(5 * 1024 * 1024, 0x78));
});

test("captured stdout arrives before later stderr while both pipes are readable", posixOnly, async (t) => {
  const { start } = await sandbox(t, { mode: "ordered", code: 101 });
  const { child, done } = start(["-c", "cargo build"]);
  const combined: Buffer[] = [];
  child.stdout?.on("data", (chunk: Buffer) => combined.push(chunk));
  child.stderr?.on("data", (chunk: Buffer) => combined.push(chunk));
  assert.equal((await done).code, 101);
  assert.deepEqual(Buffer.concat(combined), Buffer.from(cargo + "stderr-after\n"));
});
