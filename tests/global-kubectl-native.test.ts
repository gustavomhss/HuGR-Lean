import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, lstat, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { kubectlNativeArgv, kubectlNativeSource } from "./kubectl-native-fixture.js";
import { linkCliRuntime } from "./cli-build-runtime.js";

const exec = promisify(execFile), project = fileURLToPath(new URL("..", import.meta.url));
const supported = process.platform === "linux" && "execve" in process && existsSync("/bin/bash");
const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const command = kubectlNativeArgv.join(" "), original = kubectlNativeSource(), diagnostic = "native kubectl diagnostic\n";
let build: string | undefined;
before(async () => {
  if (!supported) return;
  build = await mkdtemp(join(tmpdir(), "lean-kubectl-build-"));
  await writeFile(join(build, "package.json"), '{"type":"module"}\n');
  await exec(process.execPath, [join(project, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", build], { cwd: project });
  await linkCliRuntime(build);
});
after(async () => { if (build) await rm(build, { recursive: true, force: true }); });

type Outcome = { stdout: string; stderr: string; stdoutBytes: string; stderrBytes: string; status: number | null; signal: string | null };
type Call = { argv: string[]; cwd: string; environment: Record<string, string> };
async function sandbox(t: TestContext) {
  const work = await realpath(await mkdtemp(join(tmpdir(), "lean-kubectl-route '")));
  t.after(() => rm(work, { recursive: true, force: true }));
  // A literal ??/ across the directory separator must not become a C trigraph.
  const home = join(work, "home"), native = join(work, "native"), config = join(work, "config??"), callsFile = join(work, "calls.jsonl");
  await Promise.all([mkdir(home), mkdir(native)]);
  await writeFile(join(native, "kubectl"), `#!${process.execPath}
const { appendFileSync, writeSync } = require('node:fs');
appendFileSync(process.env.LEAN_KUBECTL_CALLS, JSON.stringify({ argv: process.argv.slice(2), cwd: process.cwd(), environment: process.env }) + '\\n');
let output = ${JSON.stringify(original)};
const mode = process.env.LEAN_KUBECTL_MODE;
if (mode === 'truncated') output = output.slice(0, -12);
if (mode === 'unknown') output += 'unknown trailing producer output\\n';
if (mode === 'binary') writeSync(1, Buffer.from([255, 195, 40]));
writeSync(1, output);
if (mode === 'diagnostic' || mode === 'failure') writeSync(2, ${JSON.stringify(diagnostic)});
if (mode === 'signal') process.kill(process.pid, 'SIGTERM');
if (mode === 'failure') process.exitCode = 17;
if (mode === 'silent-failure') process.exitCode = 18;
`, { mode: 0o700 });
  const path = [native, dirname(process.execPath), "/usr/bin", "/bin"].join(":");
  const env: NodeJS.ProcessEnv = { HOME: home, SHELL: "/bin/bash", XDG_CONFIG_HOME: config, PATH: path,
    LC_ALL: "C", TERM: "xterm-256color", LEAN_KUBECTL_CALLS: callsFile, LEAN_KUBECTL_MARKER: "preserve spaces  and 'quotes'" };
  await writeFile(join(home, ".profile"), "export PATH=" + quote(path) + "\n");
  const host = join(work, "host.cjs");
  // This ordinary host honors the SHELL advertised by startup. It does not call
  // internal admission or reducer APIs; each captured result is a real child.
  await writeFile(host, `const { spawnSync } = require('node:child_process');
const [control, command, extra] = process.argv.slice(2);
const env = { ...process.env, ...JSON.parse(extra) };
if (control === 'native') env.SHELL = '/bin/bash';
const result = spawnSync(command, [], { shell: env.SHELL, env, stdio: ['ignore', 'pipe', 'pipe'] });
if (result.error) throw result.error;
process.stdout.write(JSON.stringify({ stdout: result.stdout.toString('base64'), stderr: result.stderr.toString('base64'),
  status: result.status, signal: result.signal, shell: env.SHELL }));
`);
  const cli = (action: string, installed = build!) => exec(process.execPath, [join(installed, "cli/index.js"), action], { cwd: work, env });
  const login = (text: string) => spawnSync("/bin/bash", ["-lc", text], { cwd: work, env, encoding: "utf8", timeout: 15_000 });
  const call = (text = command, nativeControl = false, extra: Record<string, string> = {}): Outcome & { shell: string } => {
    const result = login("exec " + [process.execPath, host, nativeControl ? "native" : "managed", text, JSON.stringify(extra)].map(quote).join(" "));
    assert.ifError(result.error); assert.equal(result.status, 0, result.stderr); assert.equal(result.stderr, "");
    const value = JSON.parse(result.stdout) as Outcome & { shell: string };
    return { ...value, stdoutBytes: value.stdout, stderrBytes: value.stderr,
      stdout: Buffer.from(value.stdout, "base64").toString("utf8"), stderr: Buffer.from(value.stderr, "base64").toString("utf8") };
  };
  const calls = async (): Promise<Call[]> => {
    try { return (await readFile(callsFile, "utf8")).trim().split("\n").map(line => JSON.parse(line) as Call); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  };
  return { work, home, native, config, env, cli, login, call, calls };
}

function sameOutcome(actual: Outcome, expected: Outcome, message: string) {
  assert.deepEqual({ stdout: actual.stdoutBytes, stderr: actual.stderrBytes, status: actual.status, signal: actual.signal },
    { stdout: expected.stdoutBytes, stderr: expected.stderrBytes, status: expected.status, signal: expected.signal }, message);
}

test("one activation keeps generic Bash-tool hosts native with exact argv and environment", { skip: !supported }, async t => {
  const box = await sandbox(t);
  assert.equal(box.call().stdout, original);
  await box.cli("on");
  const startup = await readFile(join(box.home, ".profile"));
  await box.cli("on");
  assert.deepEqual(await readFile(join(box.home, ".profile")), startup, "activation is idempotent");
  for (const [text, argv] of [
    [command, kubectlNativeArgv.slice(1)],
    ["kubectl --namespace=checkout get 'po' --selector 'app=checkout' --output=json", ["--namespace=checkout", "get", "po", "--selector", "app=checkout", "--output=json"]],
    ["kubectl get pod -ncheckout -lapp=checkout -ojson", ["get", "pod", "-ncheckout", "-lapp=checkout", "-ojson"]],
  ] as const) {
    const count = (await box.calls()).length, result = box.call(text);
    assert.equal(result.status, 0); assert.equal(result.stderr, "");
    assert.equal(result.shell, join(box.config, "hugr-lean/global/shell/bash"));
    assert.equal(result.stdout, original, "a generic Node host is not the qualified OpenCode caller");
    const calls = await box.calls(); assert.equal(calls.length, count + 1);
    const call = calls.at(-1)!;
    assert.deepEqual(call.argv, argv);
    assert.equal(call.cwd, box.work); assert.equal(call.environment.SHELL, "/bin/bash");
    assert.equal(call.environment.LEAN_KUBECTL_MARKER, box.env.LEAN_KUBECTL_MARKER);
    assert.equal(call.environment.HUGR_LEAN_KUBECTL_CONTEXT, undefined);
  }
  await box.cli("off");
  assert.equal(box.call().stdout, original);
  assert.equal(box.call().shell, "/bin/bash");
});

test("nonzero, signalled, diagnostic, incomplete, unknown and binary output stays byte exact", { skip: !supported }, async t => {
  const box = await sandbox(t); await box.cli("on");
  for (const mode of ["failure", "silent-failure", "signal", "diagnostic", "truncated", "unknown", "binary"]) {
    const extra = { LEAN_KUBECTL_MODE: mode }, count = (await box.calls()).length;
    const baseline = box.call(command, true, extra), observed = box.call(command, false, extra);
    sameOutcome(observed, baseline, mode);
    const calls = await box.calls(); assert.equal(calls.length, count + 2);
    assert.deepEqual(calls.at(-1)!.argv, calls.at(-2)!.argv);
    assert.deepEqual(calls.at(-1)!.environment, calls.at(-2)!.environment);
  }
});

test("unsupported commands and nested shells retain native pipeline and redirect semantics", { skip: !supported }, async t => {
  const box = await sandbox(t); await box.cli("on");
  for (const text of [command + " --watch", command.replace("pods", "pods/service"), command + " pod-name",
    command.replace(" -n checkout", " -A"), command + " --context=another", command + " | cat", command + " && true",
    command + " 2>&1", "bash -c " + quote(command) + " | cat", '"$SHELL" -c ' + quote(command) + " | cat",
    "/bin/bash -lc " + quote(command), "kubectl() { command kubectl \"$@\"; }; " + command,
    quote(join(box.native, "kubectl")) + " " + kubectlNativeArgv.slice(1).join(" ")]) {
    const count = (await box.calls()).length;
    sameOutcome(box.call(text), box.call(text, true), text);
    assert.equal((await box.calls()).length, count + 2, text);
  }
  for (const text of [command + " >output 2>diagnostic", '"$SHELL" -c ' + quote(command) + " >output 2>diagnostic"]) {
    const result = box.call(text, false, { LEAN_KUBECTL_MODE: "failure" });
    assert.equal(result.status, 17); assert.equal(result.stdout, ""); assert.equal(result.stderr, "");
    assert.equal(await readFile(join(box.work, "output"), "utf8"), original);
    assert.equal(await readFile(join(box.work, "diagnostic"), "utf8"), diagnostic);
  }
});

test("the installed bootstrap preserves exported functions, shell options and unsafe runtime startup settings", { skip: !supported }, async t => {
  const box = await sandbox(t); await box.cli("on");
  const startup = join(box.work, "native-bash-startup");
  await writeFile(startup, "kubectl() { printf 'startup function\\n'; }\n");
  const cases: [string, Record<string, string>][] = [
    [command, { "BASH_FUNC_kubectl%%": "() { printf 'exported function\\n'; }" }],
    [command, { BASH_ENV: startup }],
    ["native_guard; shopt -q extglob; printf 'options\\n'; false; printf 'unreachable\\n'", {
      "BASH_FUNC_native_guard%%": "() { printf 'function\\n'; printf 'diagnostic\\n' >&2; }",
      SHELLOPTS: "errexit", BASHOPTS: "extglob", NODE_OPTIONS: "--deliberately-invalid-option",
    }],
    ["printf '%s\\n' \"$0\" \"$SHELL\"; exit 23", { NODE_CHANNEL_FD: "invalid" }],
  ];
  for (const [text, extra] of cases) sameOutcome(box.call(text, false, extra), box.call(text, true, extra), text);
  assert.equal(box.call(command, false, cases[0]![1]).stdout, "exported function\n");
  const combined = box.call(cases[2]![0], false, cases[2]![1]);
  assert.deepEqual([combined.stdout, combined.stderr, combined.status], ["function\noptions\n", "diagnostic\n", 1]);
});

test("native fallback preserves default and intentionally ignored SIGPIPE", { skip: !supported }, async t => {
  const box = await sandbox(t); await box.cli("on");
  for (const text of ["kill -PIPE $$; printf 'survived\\n'", "trap '' PIPE; kill -PIPE $$; printf 'survived\\n'"]) {
    sameOutcome(box.call(text), box.call(text, true), text);
  }
  const body = "kill -PIPE $$; printf 'survived\\n'", entry = join(box.config, "hugr-lean/global/shell/bash");
  sameOutcome(box.call("trap '' PIPE; exec " + quote(entry) + " -c " + quote(body)),
    box.call("trap '' PIPE; exec /bin/bash -c " + quote(body), true), "ignore inherited before the installed bootstrap");
});

test("the installed native bootstrap preserves closed standard FDs and a blocked signal mask", {
  skip: !supported || !existsSync("/usr/bin/python3"),
}, async t => {
  const box = await sandbox(t); await box.cli("on");
  const entry = join(box.config, "hugr-lean/global/shell/bash"), destination = join(box.work, "fd-observation");
  const probe = String.raw`
import json, os, pathlib, signal, subprocess, sys
entry, destination = sys.argv[1:]
results = []
for closed in [(0,), (1,), (2,), (0, 1, 2)]:
    pair = []
    for target in ['/bin/bash', entry]:
        def setup():
            for fd in closed: os.close(fd)
        env = dict(os.environ, SHELL=target, LEAN_FD_RESULT=destination)
        command = 'present=; for fd in 0 1 2; do if [ -e /proc/$$/fd/$fd ]; then present+=1; else present+=0; fi; done; printf "%s" "$present" >"$LEAN_FD_RESULT"'
        result = subprocess.run([target, '-c', command], env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, preexec_fn=setup)
        pair.append([result.returncode, result.stdout.hex(), result.stderr.hex(), pathlib.Path(destination).read_text()])
    assert pair[0] == pair[1], (closed, pair)
    results.append(pair[1][3])
pair = []
for target in ['/bin/bash', entry]:
    def setup():
        signal.signal(signal.SIGPIPE, signal.SIG_IGN)
        signal.pthread_sigmask(signal.SIG_BLOCK, {signal.SIGUSR1})
    result = subprocess.run([target, '-c', 'kill -PIPE $$; kill -USR1 $$; printf survived'], env=dict(os.environ, SHELL=target), stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, preexec_fn=setup)
    pair.append([result.returncode, result.stdout.hex(), result.stderr.hex()])
assert pair[0] == pair[1] == [0, b'survived'.hex(), ''], pair
print(json.dumps(results))
`;
  const result = await exec("/usr/bin/python3", ["-I", "-S", "-c", probe, entry, destination], { cwd: box.work, env: box.env });
  assert.equal(result.stderr, "");
  assert.deepEqual(JSON.parse(result.stdout), ["011", "101", "110", "000"]);
});

test("an unavailable or failing optional compiler removes only the new route and restores native SHELL", { skip: !supported }, async t => {
  const box = await sandbox(t), copy = join(box.work, "controlled-build");
  await cp(build!, copy, { recursive: true });
  const helper = join(copy, "cli/kubectl-bootstrap.js"), source = await readFile(helper, "utf8");
  assert.ok(source.includes('compiler = "/usr/bin/cc"'));
  for (const unavailable of ["/nonexistent/hugr-lean-test-cc", "/bin/false"]) {
    await box.cli("on");
    assert.ok((await lstat(join(box.config, "hugr-lean/global/shell/bash"))).isFile());
    assert.deepEqual((await readFile(join(box.config, "hugr-lean/global/bin/kubectl"))).subarray(0, 4), Buffer.from([127, 69, 76, 70]));
    await writeFile(helper, source.replace('compiler = "/usr/bin/cc"', "compiler = " + JSON.stringify(unavailable)));
    await box.cli("on", copy);
    await assert.rejects(lstat(join(box.config, "hugr-lean/global/bin/kubectl")), { code: "ENOENT" });
    assert.ok((await lstat(join(box.config, "hugr-lean/global/shell/bash"))).isSymbolicLink());
    assert.equal(box.call().shell, "/bin/bash");
    assert.equal(box.call().stdout, original);
    assert.equal(box.login("bash -c 'printf legacy'").stdout, "legacy");
    assert.equal(box.call(command, false, { "BASH_FUNC_kubectl%%": "() { printf 'function preserved\\n'; }" }).stdout, "function preserved\n");
  }
});

test("custom dynamic-loader settings reach only the native executable", { skip: !supported }, async t => {
  const box = await sandbox(t); await box.cli("on");
  sameOutcome(box.call("printf native; exit 23", false, { LD_PRELOAD: "/nonexistent/hugr-lean-loader-sentinel.so" }),
    box.call("printf native; exit 23", true, { LD_PRELOAD: "/nonexistent/hugr-lean-loader-sentinel.so" }), "no extra loader warning before native Bash");
});

test("unknown argv0 and login argv0 bypass Node before the native shell starts", {
  skip: !supported || !existsSync("/usr/bin/python3"),
}, async t => {
  const box = await sandbox(t); await box.cli("on");
  const entry = join(box.config, "hugr-lean/global/shell/bash");
  const probe = String.raw`
import json, os, subprocess, sys
rows = []
for name in ['synthetic-bash-name', '-bash', '']:
    pair = []
    for target in ['/bin/bash', sys.argv[1]]:
        # fork/exec permits the empty argv0 that Python's posix_spawn rejects.
        result = subprocess.run([name, '-c', 'printf "%s\\n" "$0"'], executable=target, env=dict(os.environ, SHELL=target), stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, preexec_fn=lambda: None)
        pair.append([result.returncode, result.stdout.hex(), result.stderr.hex()])
    assert pair[0] == pair[1], (name, pair)
    rows.append(pair[1])
print(json.dumps(rows))
`;
  const result = await exec("/usr/bin/python3", ["-I", "-S", "-c", probe, entry], { cwd: box.work, env: box.env });
  assert.equal(result.stderr, "");
  assert.equal(JSON.parse(result.stdout).length, 3);
});

test("native fallback keeps original blocking flags on merged and separate pipes", {
  skip: !supported || !existsSync("/usr/bin/python3") || !existsSync("/usr/bin/cc"),
}, async t => {
  const box = await sandbox(t);
  const source = join(box.work, "fd-flags.c");
  await writeFile(source, `#include <fcntl.h>
#include <stdio.h>
int main(void) {
  printf("[%d,%d,%d]\\n", fcntl(0, F_GETFL), fcntl(1, F_GETFL), fcntl(2, F_GETFL));
  return 0;
}
`);
  await exec("/usr/bin/cc", ["-std=c11", "-Wall", "-Wextra", "-Werror", source, "-o", join(box.native, "kubectl")]);
  await box.cli("on");
  const directory = join(box.config, "hugr-lean/global");
  assert.ok((await lstat(join(directory, "shell/bash"))).isFile(), "activation must still compile the optional entry");
  assert.ok((await lstat(join(directory, "bin/kubectl"))).isFile());
  const probe = String.raw`
import fcntl, json, os, subprocess, sys
directory, command = sys.argv[1:]
entry = os.path.join(directory, 'shell/bash')
paths = os.environ['PATH']
rows = []
for merged in [False, True]:
    for nonblocking in [False, True]:
        for route in ['configured-shell', 'bare-kubectl']:
            pair = []
            for active in [False, True]:
                target = entry if route == 'configured-shell' and active else '/bin/bash'
                env = dict(os.environ, SHELL=target)
                env['PATH'] = (os.path.join(directory, 'bin') + ':' if route == 'bare-kubectl' and active else '') + paths
                def setup():
                    if nonblocking:
                        for fd in [1, 2]:
                            fcntl.fcntl(fd, fcntl.F_SETFL, fcntl.fcntl(fd, fcntl.F_GETFL) | os.O_NONBLOCK)
                result = subprocess.run([target, '-c', command], env=env, stdin=subprocess.DEVNULL,
                    stdout=subprocess.PIPE, stderr=subprocess.STDOUT if merged else subprocess.PIPE, preexec_fn=setup)
                pair.append([result.returncode, result.stdout.hex(), (result.stderr or b'').hex()])
            assert pair[0] == pair[1], (route, merged, nonblocking, pair)
            flags = json.loads(bytes.fromhex(pair[1][1]))
            assert [bool(value & os.O_NONBLOCK) for value in flags[1:]] == [nonblocking, nonblocking], flags
            rows.append({'route': route, 'merged': merged, 'nonblocking': nonblocking, 'flags': flags})
print(json.dumps(rows))
`;
  const result = await exec("/usr/bin/python3", ["-I", "-S", "-c", probe, directory, command], { cwd: box.work, env: box.env });
  assert.equal(result.stderr, "");
  assert.equal(JSON.parse(result.stdout).length, 8);
});
