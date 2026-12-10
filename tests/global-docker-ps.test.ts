import assert from "node:assert/strict";
import { execFile, spawnSync, type SpawnSyncReturns } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { dockerBashContextSupported, runDockerTerminal } from "./docker-terminal-helper.js";

const exec = promisify(execFile);
const root = fileURLToPath(new URL("..", import.meta.url));
const supported = ["darwin", "linux"].includes(process.platform) && "execve" in process;
const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const header = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"];
const rows = [
  ["aa1122334455", "example/web:latest", '"sleep  60"', "2 hours ago", "Up 2 hours", "0.0.0.0:8080->80/tcp, [::]:8080->80/tcp", "web"],
  ["bb1122334455", "example/worker:latest", '"sh -c sleep"', "3 hours ago", "Up 3 hours", "", "worker"],
  ["cc1122334455", "example/stopped:latest", '"sh -c exit"', "4 hours ago", "Exited (7) 3 hours ago", "", "stopped"],
];
// Synthetic route oracle only; native Docker captures have their own provenance.
function table(all: boolean): string {
  const records = [header, ...rows.slice(0, all ? 3 : 2)];
  const widths = header.map((_, column) => Math.max(10, ...records.map(row => row[column]!.length + 3)));
  return records.map(row => row.map((cell, column) => column === 6 ? cell : cell.padEnd(widths[column]!)).join("")).join("\n") + "\n";
}
const diagnostic = "docker: controlled daemon diagnostic\n";
const closeExtraDescriptors = process.platform === "linux" ? `
for lean_fd_path in /proc/$$/fd/[0-9]*; do
  lean_fd=\${lean_fd_path##*/}
  case "$lean_fd" in 0|1|2) continue ;; esac
  [ -e "$lean_fd_path" ] && exec {lean_fd}>&-
done
` : "";
let build: string | undefined;

before(async () => {
  if (!supported) return;
  build = await mkdtemp(join(tmpdir(), "hugr-lean-docker-build-"));
  await writeFile(join(build, "package.json"), '{"type":"module"}\n');
  await exec(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", build], { cwd: root });
  // This tsc-only fixture intentionally has no staged tokenizer. It tests the
  // exact native refusal contract; installed positive admissions are separately qualified.
  assert.equal(existsSync(join(build, "cli/structural-tokenizer-assets/tokenizer.cjs")), false);
});
after(async () => { if (build) await rm(build, { recursive: true, force: true }); });

type Call = { argv: string[]; cwd: string; marker: string; tty: boolean[]; extra: string | null; kinds: string[]; environment: Record<string, string> };
type Outcome = Pick<SpawnSyncReturns<string>, "error" | "stdout" | "stderr" | "status" | "signal">;
async function sandbox(t: TestContext) {
  const work = await realpath(await mkdtemp(join(tmpdir(), "hugr-lean-docker-route-")));
  t.after(() => rm(work, { recursive: true, force: true }));
  const home = join(work, "user"), fixtures = join(work, "native"), config = join(work, "config");
  const callsFile = join(work, "calls.jsonl");
  await Promise.all([mkdir(home), mkdir(fixtures)]);
  await writeFile(join(fixtures, "docker"), `#!${process.execPath}
const { appendFileSync, fstatSync, readFileSync, writeSync } = require('node:fs');
const { isatty } = require('node:tty');
let extra = null;
try { extra = readFileSync(3, 'utf8'); } catch {}
const argv = process.argv.slice(2);
appendFileSync(process.env.LEAN_DOCKER_CALLS, JSON.stringify({ argv, cwd: process.cwd(),
  marker: process.env.LEAN_DOCKER_MARKER, tty: [0, 1, 2].map(isatty), extra, environment: process.env,
  kinds: [0, 1, 2].map(fd => { const stat = fstatSync(fd); return stat.isFile() ? 'file' : stat.isCharacterDevice() ? 'character' : stat.isFIFO() ? 'pipe' : stat.isSocket() ? 'socket' : 'other'; }) }) + '\\n');
let output = argv.length === 1 ? ${JSON.stringify(table(false))} : ${JSON.stringify(table(true))};
if (process.env.LEAN_DOCKER_MODE === 'unknown') output += 'unknown producer row\\n';
if (process.env.LEAN_DOCKER_MODE === 'truncated') output = output.slice(0, -8);
if (process.env.LEAN_DOCKER_MODE === 'binary') writeSync(1, Buffer.from([0xff, 0xc3, 0x28]));
writeSync(1, output);
if (process.env.LEAN_DOCKER_MODE === 'diagnostic' || process.env.LEAN_DOCKER_MODE === 'failure') writeSync(2, ${JSON.stringify(diagnostic)});
if (process.env.LEAN_DOCKER_MODE === 'signal') process.kill(process.pid, 'SIGTERM');
if (process.env.LEAN_DOCKER_MODE === 'failure') process.exitCode = 17;
if (process.env.LEAN_DOCKER_MODE === 'silent-failure') process.exitCode = 18;
`, { mode: 0o700 });
  const nativePath = [fixtures, dirname(process.execPath), "/usr/bin", "/bin"].join(":");
  const env: NodeJS.ProcessEnv = { HOME: home, SHELL: "/bin/bash", XDG_CONFIG_HOME: config, PATH: nativePath,
    TERM: "xterm-256color", LC_ALL: "C", LEAN_DOCKER_CALLS: callsFile, LEAN_DOCKER_MARKER: "preserve value  with spaces" };
  await writeFile(join(home, ".profile"), "export PATH=" + quote(nativePath) + "\n");
  const cli = (...args: string[]) => exec(process.execPath, [join(build!, "cli/index.js"), ...args], { cwd: work, env });
  const login = (command: string, extra: NodeJS.ProcessEnv = {}) => spawnSync("/bin/bash", ["-lc", closeExtraDescriptors + command],
    { cwd: work, env: { ...env, ...extra }, encoding: "utf8", timeout: 15_000 });
  const shell = (command: string, mode?: string) => login("exec bash -c " + quote(command), { LEAN_DOCKER_MODE: mode });
  const calls = async (): Promise<Call[]> => {
    try { return (await readFile(callsFile, "utf8")).trim().split("\n").map(line => JSON.parse(line) as Call); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  };
  const once = async (args: string[], run: () => Outcome) => {
    const before = (await calls()).length;
    const result = run();
    assert.ifError(result.error);
    const observed = await calls();
    assert.equal(observed.length, before + 1, "the producer must execute exactly once");
    const call = observed.at(-1)!;
    assert.deepEqual(call.argv, args);
    assert.equal(call.cwd, work);
    assert.equal(call.marker, env.LEAN_DOCKER_MARKER);
    assert.equal(call.environment.HUGR_LEAN_DOCKER_CONTEXT, undefined, "private shell context must not reach the producer");
    return { result, call };
  };
  return { work, cli, login, shell, once, env, home, config, nativeDocker: join(fixtures, "docker") };
}

test("one global activation preserves literal docker ps bytes without tokenizer and off restores native execution", { skip: !supported }, async t => {
  const box = await sandbox(t);
  for (const flag of ["", " -a", " --all"]) {
    const args = flag ? ["ps", flag.trim()] : ["ps"];
    const { result } = await box.once(args, () => box.shell("docker ps" + flag));
    assert.equal(result.status, 0);
    assert.equal(result.stdout, table(!!flag));
    assert.equal(result.stderr, "");
  }
  assert.equal((await box.cli("on")).stdout, "on\n");
  assert.equal(box.login("command -v docker").stdout.trim(), join(box.config, "hugr-lean/global/bin/docker"));
  for (const flag of ["", " -a", " --all"]) {
    const args = flag ? ["ps", flag.trim()] : ["ps"];
    const { result } = await box.once(args, () => box.shell("docker ps" + flag));
    assert.equal(result.status, 0);
    assert.equal(result.stdout, table(!!flag), "missing tokenizer must not trigger legacy compression");
    assert.equal(result.stderr, "");
  }
  assert.equal((await box.cli("off")).stdout, "off\n");
  const { result } = await box.once(["ps", "--all"], () => box.shell("docker ps --all"));
  assert.equal(result.stdout, table(true));
  assert.equal(result.status, 0);
});

test("Docker global capture preserves unknown, incomplete, binary, diagnostic, failed and signalled producers", { skip: !supported }, async t => {
  const box = await sandbox(t);
  const nativeSignal = await box.once(["ps", "-a"], () => box.shell("docker ps -a", "signal"));
  await box.cli("on");
  for (const mode of ["unknown", "truncated", "diagnostic", "failure", "silent-failure", "signal"]) {
    const { result } = await box.once(["ps", "-a"], () => box.shell("docker ps -a", mode));
    const expected = mode === "unknown" ? table(true) + "unknown producer row\n" : mode === "truncated" ? table(true).slice(0, -8) : table(true);
    assert.equal(result.stdout, expected, mode);
    assert.equal(result.stderr, mode === "failure" || mode === "diagnostic" ? diagnostic : "", mode);
    assert.equal(result.status, mode === "failure" ? 17 : mode === "silent-failure" ? 18 : mode === "signal" ? nativeSignal.result.status : 0, mode);
    assert.equal(result.signal, mode === "signal" ? nativeSignal.result.signal : null, mode);
  }
  const { result: binary } = await box.once(["ps", "-a"], () =>
    box.login("exec bash -c 'docker ps -a' | od -An -v -tx1", { LEAN_DOCKER_MODE: "binary" }));
  assert.equal(binary.status, 0);
  assert.equal(binary.stdout.replace(/\s/gu, ""), Buffer.concat([Buffer.from([0xff, 0xc3, 0x28]), Buffer.from(table(true))]).toString("hex"));
});

test("unsupported argv, composite commands, redirects and extra descriptors retain their native boundary", { skip: !supported }, async t => {
  const box = await sandbox(t);
  await box.cli("on");
  const unsupported = [
    { command: "docker ps -q", argv: ["ps", "-q"] },
    { command: "docker ps --no-trunc", argv: ["ps", "--no-trunc"] },
    { command: "docker ps --format '{{json .}}'", argv: ["ps", "--format", "{{json .}}"] },
    { command: "docker ps --filter 'name=web worker'", argv: ["ps", "--filter", "name=web worker"] },
    { command: "docker --context example ps", argv: ["--context", "example", "ps"] },
    { command: "docker ps && true", argv: ["ps"] },
    { command: "docker ps | cat", argv: ["ps"] },
  ];
  for (const { command, argv } of unsupported) {
    const { result } = await box.once(argv, () => box.shell(command));
    assert.equal(result.status, 0, command);
    assert.equal(result.stdout, table(argv.length > 1), command);
    assert.equal(result.stderr, "", command);
  }
  const redirected = await box.once(["ps", "-a"], () => box.shell("docker ps -a >capture.out 2>capture.err", "failure"));
  assert.equal(redirected.result.status, 17);
  assert.equal(redirected.result.stdout, "");
  assert.equal(redirected.result.stderr, "");
  assert.equal(await readFile(join(box.work, "capture.out"), "utf8"), table(true));
  assert.equal(await readFile(join(box.work, "capture.err"), "utf8"), diagnostic);
  assert.deepEqual(redirected.call.tty, [false, false, false]);
  const outer = await box.once(["ps", "-a"], () => box.login("exec bash -c 'docker ps -a' >outer.out 2>outer.err"));
  assert.equal(outer.result.status, 0);
  assert.equal(outer.result.stdout, "");
  assert.equal(outer.result.stderr, "");
  assert.equal(await readFile(join(box.work, "outer.out"), "utf8"), table(true));
  assert.equal(await readFile(join(box.work, "outer.err"), "utf8"), "");
  assert.deepEqual(outer.call.kinds.slice(1), ["file", "file"]);
  const device = await box.once(["ps"], () => box.login("exec bash -c 'docker ps' 2>/dev/null"));
  assert.equal(device.result.stdout, table(false));
  assert.equal(device.call.kinds[2], "character");
  await writeFile(join(box.work, "fd3"), "inherited descriptor\n");
  const inherited = await box.once(["ps"], () => box.login("exec docker ps 3<fd3"));
  assert.equal(inherited.call.extra, "inherited descriptor\n");
  assert.equal(inherited.result.stdout, table(false));
  assert.equal(inherited.result.status, 0);
  const native = await box.once(["ps", "--format", "{{json .}}"], () => box.login("exec " + quote(box.nativeDocker) + " ps --format '{{json .}}'"));
  const declined = await box.once(["ps", "--format", "{{json .}}"], () => box.login("exec docker ps --format '{{json .}}'"));
  assert.deepEqual(declined.call.environment, native.call.environment, "capture decline must retain the environment");
  assert.deepEqual(declined.call.kinds, native.call.kinds);
  assert.equal(declined.result.stdout, native.result.stdout);
  assert.equal(declined.result.stderr, native.result.stderr);
  assert.equal(declined.result.status, native.result.status);
  assert.equal(declined.result.signal, native.result.signal);
  for (const mode of ["failure", "signal"]) {
    const nativeExit = await box.once(["ps"], () => box.login("exec " + quote(box.nativeDocker) + " ps", { LEAN_DOCKER_MODE: mode }));
    const directExit = await box.once(["ps"], () => box.login("exec docker ps", { LEAN_DOCKER_MODE: mode }));
    assert.deepEqual(directExit.call.environment, nativeExit.call.environment);
    assert.deepEqual(directExit.call.kinds, nativeExit.call.kinds);
    assert.equal(directExit.result.stdout, nativeExit.result.stdout);
    assert.equal(directExit.result.stderr, nativeExit.result.stderr);
    assert.equal(directExit.result.status, nativeExit.result.status);
    assert.equal(directExit.result.signal, nativeExit.result.signal);
  }
});

test("the ordinary foreground terminal uses the same registry and preserves unsupported sinks and failures", {
  skip: !supported,
}, async t => {
  const box = await sandbox(t);
  const broker = existsSync("/usr/bin/ruby"), qualified = dockerBashContextSupported("/bin/bash");
  if (!broker || !qualified) t.diagnostic("Foreground broker/context unavailable: native boundaries still run");
  await writeFile(join(box.home, ".profile"), await readFile(join(box.home, ".profile"), "utf8") +
    "unset PROMPT_COMMAND\nPS0=\nset +o emacs\nset +o vi\nset -o history\nstty -echo\nPS1=$'\\036LEAN_PROMPT ''$?'$'\\037'\n");
  const terminal = (command: string, mode?: string) => {
    const report = runDockerTerminal("/bin/bash", box.work, { ...box.env, LEAN_DOCKER_MODE: mode }, [command])[0]!;
    return { stdout: report.output.replaceAll("\r\n", "\n"), stderr: "", status: report.status, signal: null };
  };
  const baseline = await box.once(["ps", "-a"], () => terminal("docker ps -a"));
  assert.equal(baseline.result.stdout, table(true));
  await box.cli("on");
  for (const flag of ["", " -a", " --all"]) {
    const { result, call } = await box.once(flag ? ["ps", flag.trim()] : ["ps"], () => terminal("docker ps" + flag));
    assert.equal(result.status, 0);
    assert.equal(result.stderr, "");
    assert.equal(result.stdout, table(!!flag), "foreground refusal must preserve native bytes");
    assert.deepEqual(call.tty, [true, true, true]);
  }
  for (const mode of ["unknown", "truncated", "failure", "silent-failure"]) {
    const { result } = await box.once(["ps", "-a"], () => terminal("docker ps -a", mode));
    const output = mode === "unknown" ? table(true) + "unknown producer row\n" : mode === "truncated" ? table(true).slice(0, -8) : table(true);
    const status = mode === "failure" ? 17 : mode === "silent-failure" ? 18 : 0;
    assert.equal(result.stdout, output + (mode === "failure" ? diagnostic : ""));
    assert.equal(result.status, status);
  }
  for (const command of ["docker ps && true", "docker ps; true", "docker ps | cat", "(docker ps)"]) {
    const { result } = await box.once(["ps"], () => terminal(command));
    assert.equal(result.stdout, table(false), command);
    assert.equal(result.status, 0);
  }
  const unsupported = await box.once(["ps", "-q"], () => terminal("docker ps -q"));
  assert.equal(unsupported.result.stdout, table(true));
  const redirect = await box.once(["ps"], () => terminal("docker ps >terminal.out"));
  assert.equal(redirect.result.stdout, "");
  assert.equal(await readFile(join(box.work, "terminal.out"), "utf8"), table(false));
  assert.deepEqual(redirect.call.tty, [true, false, true]);
  await box.cli("off");
  const off = await box.once(["ps", "-a"], () => terminal("docker ps -a"));
  assert.equal(off.result.stdout, baseline.result.stdout);
});
