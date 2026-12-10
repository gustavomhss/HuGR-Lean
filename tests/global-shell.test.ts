import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir, userInfo } from "node:os";
import { basename, dirname, join } from "node:path";
import { after, before, test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const project = fileURLToPath(new URL("../", import.meta.url));
const supported = ["linux", "darwin"].includes(process.platform) && "execve" in process;
const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const cells = [
  ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"],
  ["123456789abc", "image:latest", '"sleep  60"', "2 hours ago", "Up 2 hours", "8080/tcp", "running"],
  ["abcdef123456", "other:latest", '"sh -c exit"', "3 hours ago", "Exited (7) 2 hours ago", "", "stopped"],
];
const widths = cells[0]!.map((_, column) => Math.max(10, ...cells.map(row => row[column]!.length + 3)));
const original = cells.map(row => row.map((cell, column) => column === 6 ? cell : cell.padEnd(widths[column]!)).join("")).join("\n") + "\n";
const identify = "fd => { const s = fstatSync(fd, { bigint: true }); return `${s.dev}:${s.ino}:${s.mode}`; }";
// Ordinary-call fixtures start with only standard descriptors. CI can inherit a
// runner FIFO at fd142; explicit descriptor cases open theirs after this cleanup.
const closeExtraDescriptors = process.platform === "linux" ? `
for lean_shell_fd_path in /proc/$$/fd/[0-9]*; do
  lean_shell_fd=\${lean_shell_fd_path##*/}
  case "$lean_shell_fd" in 0|1|2) continue ;; esac
  [ -e "$lean_shell_fd_path" ] && exec {lean_shell_fd}>&-
done
` : "";
let build: string | undefined;

before(async () => {
  if (!supported) return;
  build = await mkdtemp(join(tmpdir(), "lean-global-shell-build-"));
  await writeFile(join(build, "package.json"), '{"type":"module"}\n');
  await exec(process.execPath, [join(project, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", build], { cwd: project });
  // No build staging here: exercise the native refusal path, not legacy TSV.
  assert.equal(existsSync(join(build, "cli/structural-tokenizer-assets/tokenizer.cjs")), false);
});
after(async () => { if (build) await rm(build, { recursive: true, force: true }); });

type Call = { argv: string[]; cwd: string; env: NodeJS.ProcessEnv; descriptors: string[] };
async function fixture(t: TestContext, shell = "/bin/bash") {
  const work = await realpath(await mkdtemp(join(tmpdir(), "lean-shell 'route-")));
  t.after(() => rm(work, { recursive: true, force: true }));
  const home = join(work, "home"), native = join(work, "native"), selected = join(work, "selected");
  await Promise.all([mkdir(home), mkdir(native), mkdir(selected)]);
  const nativeShell = join(selected, basename(shell));
  await symlink(shell, nativeShell);
  // The PATH winner intentionally differs from the configured absolute SHELL.
  await writeFile(join(native, basename(shell)), "#!/bin/sh\nprintf 'PATH shell\\n' >> \"$LEAN_PATH_CALLS\"\nexec " + quote(shell) + ' "$@"\n', { mode: 0o700 });
  const config = join(work, "config"), global = join(config, "hugr-lean/global");
  const entry = join(global, "shell", basename(shell));
  const nativePath = [native, dirname(process.execPath), "/usr/bin", "/bin"].join(":");
  const env: NodeJS.ProcessEnv = { HOME: home, SHELL: nativeShell, XDG_CONFIG_HOME: config,
    PATH: nativePath, LC_ALL: "C", LEAN_CALLS: join(work, "calls.jsonl"), LEAN_PATH_CALLS: join(work, "path-calls"),
    LEAN_MARKER: "keep spaces  and 'quotes'" };
  const profile = join(home, basename(shell) === "zsh" ? ".zlogin" : ".profile");
  await writeFile(profile, `export PATH=${quote(nativePath)}
case "\${LEAN_SHELL_STARTUP_MODE-}" in
  readonly) readonly SHELL ;;
  unexported) export -n SHELL ;;
  absent) unset SHELL ;;
  changed) export SHELL=/bin/sh ;;
esac
`);
  await writeFile(join(native, "docker"), `#!${process.execPath}
const { appendFileSync, fstatSync, writeSync } = require('node:fs');
appendFileSync(process.env.LEAN_CALLS, JSON.stringify({ argv: process.argv.slice(2), cwd: process.cwd(),
  env: process.env, descriptors: [0, 1, 2].map(${identify}) }) + '\\n');
let output = ${JSON.stringify(original)};
if (process.env.LEAN_MODE === 'unknown') output += 'unknown producer row\\n';
if (process.env.LEAN_MODE === 'truncated') output = output.slice(0, -8);
writeSync(1, output);
if (process.env.LEAN_MODE === 'failure') { writeSync(2, 'native diagnostic\\n'); process.exitCode = 17; }
if (process.env.LEAN_MODE === 'signal') process.kill(process.pid, 'SIGTERM');
`, { mode: 0o700 });
  const host = join(work, "host.cjs");
  // Controlled generic caller, not a native-harness receipt. It honors the SHELL
  // inherited from startup and passes the original command through spawn's shell option.
  await writeFile(host, `const { spawnSync } = require('node:child_process');
const { writeFileSync } = require('node:fs');
const [control, command, ...args] = process.argv.slice(2);
const env = { ...process.env };
writeFileSync('caller-env.json', JSON.stringify(env));
if (control === 'native') env.SHELL = ${JSON.stringify(nativeShell)};
const result = args.length
  ? spawnSync(env.SHELL, ['-c', command, ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  : spawnSync(command, [], { shell: env.SHELL, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
if (result.error) throw result.error;
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
if (result.signal) process.kill(process.pid, result.signal);
else process.exitCode = result.status;
`);
  const cli = (command: string, extra: NodeJS.ProcessEnv = {}) => exec(process.execPath,
    [join(build!, "cli/index.js"), command], { cwd: work, env: { ...env, ...extra } });
  const login = (command: string, extra: NodeJS.ProcessEnv = {}) => spawnSync(shell, ["-lc", closeExtraDescriptors + command],
    { cwd: work, env: { ...env, ...extra }, encoding: "utf8", timeout: 15_000 });
  const call = (command: string, control = false, mode?: string, args: string[] = []) => login(
    "exec " + [process.execPath, host, control ? "native" : "managed", command, ...args].map(quote).join(" "),
    { LEAN_MODE: mode });
  const calls = async (): Promise<Call[]> => {
    try { return (await readFile(env.LEAN_CALLS!, "utf8")).trim().split("\n").map(line => JSON.parse(line) as Call); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  };
  const callerEnv = async (): Promise<NodeJS.ProcessEnv> => JSON.parse(await readFile(join(work, "caller-env.json"), "utf8"));
  return { work, home, profile, nativeShell, shell, entry, global, env, host, cli, login, call, calls, callerEnv };
}

async function expectCaptured(box: Awaited<ReturnType<typeof fixture>>, result: ReturnType<typeof box.call>) {
  assert.ifError(result.error);
  const caller = await box.callerEnv(), producer = (await box.calls()).at(-1);
  assert.equal(caller.SHELL, box.entry, "normal startup must advertise the configured native shell entry");
  const guarded = ["SHELLOPTS", "BASHOPTS", "NODE_OPTIONS", "NODE_DEBUG", "NODE_DEBUG_NATIVE", "NODE_REDIRECT_WARNINGS",
    "NODE_V8_COVERAGE", "NODE_CHANNEL_FD", "NODE_UNIQUE_ID", "HUGR_LEAN_LAUNCH_SHELL"];
  const context = { status: result.status, signal: result.signal, stderr: result.stderr,
    callerShell: caller.SHELL, producerShell: producer?.env.SHELL, argv: producer?.argv,
    descriptors: producer?.descriptors, guardedCallerVariables: guarded.filter(key => caller[key]),
    guardedProducerVariables: guarded.filter(key => producer?.env[key]) };
  assert.equal(result.stdout, original, JSON.stringify(context));
  assert.equal(result.status, 0, JSON.stringify(context));
  assert.equal(result.stderr, "", JSON.stringify(context));
  assert.equal(result.signal, null, JSON.stringify(context));
}

test("global on advertises the exact native SHELL independently of the PATH shell and captures literal Docker calls", { skip: !supported }, async t => {
  const box = await fixture(t);
  assert.equal(box.call("docker ps -a").stdout, original);
  assert.equal((await box.callerEnv()).SHELL, box.nativeShell);
  await box.cli("on");
  for (const command of ["docker ps", "docker ps -a", "docker ps --all"]) {
    const count = (await box.calls()).length;
    const result = box.call(command);
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    await expectCaptured(box, result);
    assert.equal(result.stderr, "");
    const calls = await box.calls();
    assert.equal(calls.length, count + 1);
    assert.deepEqual(calls.at(-1)!.argv, command.split(" ").slice(1));
    assert.equal(calls.at(-1)!.cwd, box.work);
    assert.equal(calls.at(-1)!.env.SHELL, box.nativeShell);
    assert.equal(calls.at(-1)!.env.LEAN_MARKER, box.env.LEAN_MARKER);
    assert.deepEqual(Object.keys(calls.at(-1)!.env).filter(key => key.startsWith("HUGR_LEAN_")), []);
  }
  const native = box.call('printf "%s\\n" "$0" "$SHELL"', true);
  const observed = box.call('printf "%s\\n" "$0" "$SHELL"');
  assert.equal(observed.status, native.status);
  assert.equal(observed.stdout, native.stdout);
  assert.equal(observed.stderr, native.stderr);
  assert.equal(native.stdout, box.nativeShell + "\n" + box.nativeShell + "\n");
  const args = ["explicit argv0", "spaces  stay", "a'quote"];
  const forwarded = box.call('printf "%s\\n" "$0" "$1" "$2"', false, undefined, args);
  assert.equal(forwarded.status, 0, forwarded.stderr);
  assert.equal(forwarded.stdout, args.join("\n") + "\n");
  assert.equal(forwarded.stdout, box.call('printf "%s\\n" "$0" "$1" "$2"', true, undefined, args).stdout);
  await assert.rejects(readFile(box.env.LEAN_PATH_CALLS!), { code: "ENOENT" });
  assert.equal(box.login("bash -c 'printf path'").stdout, "path");
  assert.equal(await readFile(box.env.LEAN_PATH_CALLS!, "utf8"), "PATH shell\n");
});

test("configured-shell capture keeps failure, unknown, compound, nonliteral and redirected behavior native", { skip: !supported }, async t => {
  const box = await fixture(t);
  await box.cli("on");
  const cases: [string, string | undefined][] = [
    ["docker ps", "unknown"], ["docker ps", "truncated"], ["docker ps", "failure"], ["docker ps", "signal"],
    ["docker ps --format '{{json .}}'", undefined], ["docker 'ps'", undefined], ["docker  ps", undefined],
    ["docker ps && true", undefined], ["docker ps; true", undefined], ["(docker ps)", undefined],
    ["docker ps | cat", undefined], ["docker ps >output 2>diagnostic", "failure"], ["docker ps 2>&1", "failure"],
  ];
  for (const [command, mode] of cases) {
    const before = (await box.calls()).length;
    const native = box.call(command, true, mode), observed = box.call(command, false, mode);
    assert.ifError(native.error);
    assert.ifError(observed.error);
    assert.deepEqual({ out: observed.stdout, err: observed.stderr, status: observed.status, signal: observed.signal },
      { out: native.stdout, err: native.stderr, status: native.status, signal: native.signal }, command + " " + mode);
    const calls = await box.calls();
    assert.equal(calls.length, before + 2, "native control and managed invocation each execute once");
    assert.deepEqual(calls.at(-1)!.argv, calls.at(-2)!.argv);
    assert.deepEqual(calls.at(-1)!.env, calls.at(-2)!.env, command);
    assert.equal(calls.at(-1)!.cwd, calls.at(-2)!.cwd);
  }
  assert.equal(await readFile(join(box.work, "output"), "utf8"), original);
  assert.equal(await readFile(join(box.work, "diagnostic"), "utf8"), "native diagnostic\n");
});

test("configured-shell decline retains original descriptors including outer files, merged pipes, fd3 and fd142", { skip: !supported }, async t => {
  const box = await fixture(t);
  await box.cli("on");
  const probe = "const {fstatSync,writeFileSync}=require('node:fs'); writeFileSync('fds.json', JSON.stringify([3,4,5].map(" + identify + ")));";
  const probeCommand = [process.execPath, "-e", probe].map(quote).join(" ") + " 3<&0 4>&1 5>&2\n";
  for (const command of ["docker 'ps'", "docker  ps", "docker ps && true", "docker ps; true", "docker ps --no-trunc"]) {
    const result = box.login(probeCommand + 'exec "$SHELL" -c ' + quote(command));
    assert.ifError(result.error);
    assert.equal(result.stdout, original);
    assert.equal(result.status, 0);
    assert.deepEqual((await box.calls()).at(-1)!.descriptors, JSON.parse(await readFile(join(box.work, "fds.json"), "utf8")), command);
  }
  const outer = box.login('exec "$SHELL" -c \'docker ps\' >outer.out 2>outer.err');
  assert.equal(outer.status, 0);
  assert.equal(outer.stdout, "");
  assert.equal(await readFile(join(box.work, "outer.out"), "utf8"), original);
  assert.equal(await readFile(join(box.work, "outer.err"), "utf8"), "");
  const merged = box.login('( ' + probeCommand + 'exec "$SHELL" -c \'docker ps\' ) 2>&1');
  assert.equal(merged.stdout, original);
  const mergedCall = (await box.calls()).at(-1)!;
  assert.equal(mergedCall.descriptors[1], mergedCall.descriptors[2]);
  assert.deepEqual(mergedCall.descriptors, JSON.parse(await readFile(join(box.work, "fds.json"), "utf8")));
  await writeFile(join(box.work, "extra"), "inherited extra descriptor\n");
  for (const fd of [3, 142]) {
    const read = box.login(`exec "$SHELL" -c 'cat <&${fd}' ${fd}<extra`);
    assert.ifError(read.error);
    assert.equal(read.status, 0, read.stderr);
    assert.equal(read.stdout, "inherited extra descriptor\n");
    assert.equal(read.stderr, "");
    const before = (await box.calls()).length;
    const declined = box.login(`exec "$SHELL" -c 'docker ps' ${fd}<extra`);
    assert.ifError(declined.error);
    assert.equal(declined.status, 0, declined.stderr);
    assert.equal(declined.stdout, original);
    assert.equal(declined.stderr, "");
    const calls = await box.calls();
    assert.equal(calls.length, before + 1, `fd${fd} decline executes the producer once`);
    assert.deepEqual(calls.at(-1)!.argv, ["ps"]);
  }
});

test("on is idempotent from its advertised shell, while off covers existing processes and new logins", { skip: !supported }, async t => {
  const box = await fixture(t);
  await box.cli("on");
  await expectCaptured(box, box.call("docker ps"));
  const inherited = await box.callerEnv();
  const profile = await readFile(box.profile), record = await readFile(join(box.global, "shell.json"));
  const again = box.login([process.execPath, join(build!, "cli/index.js"), "on"].map(quote).join(" "));
  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(await readFile(box.profile), profile);
  assert.deepEqual(await readFile(join(box.global, "shell.json")), record);
  await box.cli("off");
  const existing = spawnSync(process.execPath, [box.host, "managed", "docker ps"],
    { cwd: box.work, env: inherited, encoding: "utf8", timeout: 15_000 });
  assert.equal(existing.status, 0, existing.stderr);
  assert.equal(existing.stdout, original);
  assert.equal((await box.calls()).at(-1)!.env.SHELL, box.nativeShell);
  assert.equal(box.call("docker ps").stdout, original);
  assert.equal((await box.callerEnv()).SHELL, box.nativeShell);
  const inheritedLogin = box.login([process.execPath, box.host, "managed", "docker ps"].map(quote).join(" "), { SHELL: box.entry });
  assert.equal(inheritedLogin.status, 0, inheritedLogin.stderr);
  assert.equal(inheritedLogin.stdout, original);
  assert.equal((await box.callerEnv()).SHELL, box.nativeShell);
  await box.cli("on", { SHELL: box.entry });
  await expectCaptured(box, box.call("docker ps"));
  assert.deepEqual(await readFile(box.profile), profile);
  assert.deepEqual(await readFile(join(box.global, "shell.json")), record);
});

test("SHELL routing leaves readonly, unexported, absent and overridden values intact", { skip: !supported }, async t => {
  const box = await fixture(t);
  await box.cli("on");
  const inspect = [process.execPath, "-e", "process.stdout.write(JSON.stringify({shell:process.env.SHELL}))"].map(quote).join(" ");
  for (const [mode, value] of [["readonly", box.nativeShell], ["unexported", undefined], ["absent", undefined], ["changed", "/bin/sh"]]) {
    const result = box.login(inspect, { LEAN_SHELL_STARTUP_MODE: mode });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.equal(JSON.parse(result.stdout).shell, value, mode);
  }
});

test("native shell state cannot be replaced by a different or recursive SHELL during reactivation", { skip: !supported }, async t => {
  const box = await fixture(t);
  await box.cli("on");
  await box.cli("off");
  const profile = await readFile(box.profile), record = await readFile(join(box.global, "shell.json"));
  await assert.rejects(box.cli("on", { SHELL: "/bin/bash" }), /different native SHELL/);
  assert.deepEqual(await readFile(box.profile), profile);
  assert.deepEqual(await readFile(join(box.global, "shell.json")), record);
  assert.equal((await box.cli("status")).stdout, "off\n");
  await writeFile(join(box.global, "shell.json"), JSON.stringify({ version: 1, native: box.entry, program: "bash" }));
  await assert.rejects(box.cli("on", { SHELL: box.entry }), /cannot be a managed global entry/);
  assert.deepEqual(await readFile(box.profile), profile);
  await writeFile(join(box.global, "shell.json"), record);
  await box.cli("on", { SHELL: box.entry });
  await expectCaptured(box, box.call("docker ps"));
});

test("installation without exported SHELL records the account's existing login shell", { skip: !supported }, async t => {
  const box = await fixture(t);
  const account = userInfo().shell;
  if (!account || !["bash", "zsh"].includes(basename(account))) return t.skip("account login shell is outside global activation");
  await box.cli("on", { SHELL: undefined });
  const record = JSON.parse(await readFile(join(box.global, "shell.json"), "utf8"));
  assert.equal(record.native, account);
  assert.equal(record.program, basename(account));
});

test("the configured Zsh entry keeps its absolute shell identity and native declines", {
  skip: !supported || !existsSync("/bin/zsh"),
}, async t => {
  const box = await fixture(t, "/bin/zsh");
  await box.cli("on");
  await expectCaptured(box, box.call("docker ps -a"));
  assert.equal((await box.calls()).at(-1)!.env.SHELL, box.nativeShell);
  const command = 'printf "%s\\n" "$0" "$SHELL"';
  const native = box.call(command, true), managed = box.call(command);
  assert.equal(managed.stdout, native.stdout);
  assert.equal(managed.stderr, native.stderr);
  assert.equal(managed.status, native.status);
  assert.equal(box.call("docker ps && true").stdout, original);
});
