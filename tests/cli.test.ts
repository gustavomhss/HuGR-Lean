import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { chmod, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { before, test, type TestContext } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { profiles } from "../src/profiles/index.js";
import { RawStore } from "../src/raw/index.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = fileURLToPath(new URL("../dist/cli/index.js", import.meta.url));
const summary = "    Finished `dev` profile [unoptimized + debuginfo] target(s) in 0.46s\n";
const cargo = "   Compiling cli_fixture v0.1.0 (/tmp/🔥 café)\n" + summary;
const complete = ["filter", "--command", "cargo build", "--exit-code", "0", "--complete"];

before(async () => {
  // npm test also works on a clean checkout, where check builds only after tests.
  await promisify(execFile)(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json"], { cwd: root });
  const { stageLaunchShims } = await import(new URL("../dist/cli/launch.js", import.meta.url).href);
  await stageLaunchShims();
  assert.ok((await readFile(cli, "utf8")).startsWith("#!/usr/bin/env node\n"));
});

async function sandbox(t: TestContext, variables: NodeJS.ProcessEnv = {}) {
  const directory = await mkdtemp(join(tmpdir(), "hugr-lean-cli-"));
  const children: ReturnType<typeof spawn>[] = [];
  t.after(async () => {
    for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill();
    await rm(directory, { recursive: true, force: true });
  });
  function start(args: string[]) {
    const child = spawn(process.execPath, [cli, ...args], { cwd: directory,
      // node:test injects its own child-process protocol. Normal host proof must not inherit that test-only setting.
      env: { ...process.env, NODE_TEST_CONTEXT: undefined, HOME: directory, USERPROFILE: directory, ...variables }, stdio: ["pipe", "pipe", "pipe"], timeout: 15_000 });
    children.push(child);
    const out: Buffer[] = [], err: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => err.push(chunk));
    child.stdin.on("error", (error: NodeJS.ErrnoException) => { if (error.code !== "EPIPE") err.push(Buffer.from(error.message)); });
    const done = new Promise<{ code: number | null; stdout: Buffer; stderr: string }>((resolve, reject) => {
      child.once("error", reject);
      child.once("close", (code, signal) => {
        if (signal) reject(new Error(`CLI terminated by ${signal}: ${Buffer.concat(err)}`));
        else resolve({ code, stdout: Buffer.concat(out), stderr: Buffer.concat(err).toString("utf8") });
      });
    });
    return { child, done };
  }
  async function run(args: string[], input: string | Buffer = "") {
    const { child, done } = start(args);
    child.stdin.end(input);
    return await done;
  }
  return { directory, start, run };
}
function exact(result: { code: number | null; stdout: Buffer; stderr: string }, expected: string | Buffer): void {
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.deepEqual(result.stdout, Buffer.from(expected));
}

const launchHost = { skip: (process.platform !== "darwin" && process.platform !== "linux") || !("execve" in process) };

test("launch retains the process, cwd, descriptors, exit status and literal argv", launchHost, async (t) => {
  const { directory, start } = await sandbox(t, {
    SHELL: "/bin/sh", SHELLOPTS: "xtrace", PATH: [dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter),
  });
  const probe = `const data = require("node:fs").readFileSync(0, "utf8");
    const { pid, argv0, argv, env } = process;
    process.stdout.write(JSON.stringify({ pid, cwd: process.cwd(), argv0, argv: argv.slice(1), shellopts: env.SHELLOPTS, data }));
    process.stderr.write("diagnostic\\n"); process.exitCode = 29;`;
  const argv = ["--", "two words", "$(false)", "🔥"];
  const { child, done } = start(["launch", "--", "node", "-e", probe, "--", ...argv]);
  const data = "stdin café\r\n";
  child.stdin.end(data);
  const result = await done;
  assert.equal(result.code, 29);
  assert.equal(result.stderr, "diagnostic\n");
  assert.deepEqual(JSON.parse(result.stdout.toString()), {
    pid: child.pid, cwd: await realpath(directory), argv0: "node", argv, shellopts: "xtrace", data,
  });
});

test("launch keeps stdout blocking under backpressure and restores SIGPIPE", launchHost, async (t) => {
  const { start, run } = await sandbox(t, { SHELL: "/bin/sh" });
  const size = 1024 * 1024;
  const probe = `const { writeSync } = require("node:fs");
    const output = Buffer.alloc(${size}, 0x61);
    for (let offset = 0; offset < output.length;) offset += writeSync(1, output, offset, output.length - offset);`;
  const { child, done } = start(["launch", "--", process.execPath, "-e", probe]);
  child.stdin.end();
  child.stdout.pause();
  await new Promise((resolve) => setTimeout(resolve, 150));
  child.stdout.resume();
  exact(await done, Buffer.alloc(size, 0x61));
  await assert.rejects(run(["launch", "--", "/bin/sh", "-c", "kill -s PIPE $$; printf survived"]), /SIGPIPE/);
  await assert.rejects(run(["launch", "--", "/usr/bin/env", "sh", "-c", "kill -s PIPE $$; printf survived"]), /SIGPIPE/);
});

test("launch leaves cwd-dependent PATH lookup to the launched process", launchHost, async (t) => {
  const { directory, run } = await sandbox(t, { SHELL: "/bin/sh", PATH: "." });
  const onlyHere = join(directory, "sh");
  await writeFile(onlyHere, '#!/bin/sh\nprintf "%s" "$0"\n');
  await chmod(onlyHere, 0o700);
  await mkdir(join(directory, "elsewhere"));
  const result = await run(["launch", "--", "/bin/sh", "-c", "cd elsewhere && sh -c 'printf changed'"]);
  assert.equal(result.code, 127);
  assert.equal(result.stdout.length, 0);
  const relative = await run(["launch", "--", "./sh"]);
  exact(relative, "./sh");
  const invalid = await run(["launch", "--", "/bin/echo/", "survived"]);
  assert.equal(invalid.code, 1);
  assert.equal(invalid.stdout.length, 0);
});

test("launch activates both inherited SHELL and PATH shell lookup while retaining failures", launchHost, async (t) => {
  const variables: NodeJS.ProcessEnv = { LC_ALL: "C", SHELL: "/bin/sh", HUGR_LEAN_REAL_SHELL: undefined, NODE_OPTIONS: undefined,
    NODE_DEBUG: undefined, NODE_DEBUG_NATIVE: undefined, NODE_REDIRECT_WARNINGS: undefined, NODE_V8_COVERAGE: undefined };
  const { directory, run } = await sandbox(t, variables);
  variables.PATH = [directory, dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter);
  const fixture = join(directory, "cargo");
  await writeFile(fixture, `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(cargo)}); process.exitCode = Number(process.env.LEAN_FIXTURE_EXIT || 0);\n`);
  await chmod(fixture, 0o700);
  const driver = `const { spawnSync } = require("node:child_process");
    const shell = process.argv[1] === "SHELL" ? process.env.SHELL : process.argv[1];
    const result = spawnSync(shell, ["-c", process.argv[2]]);
    if (result.error) throw result.error;
    process.stdout.write(result.stdout); process.stderr.write(result.stderr); process.exitCode = result.status;`;
  for (const shell of ["SHELL", "bash", "sh"]) {
    exact(await run(["launch", "--", process.execPath, "-e", driver, shell, "cargo build"]), summary);
  }
  const store = new RawStore({ directory: join(directory, ".cache", "hugr-lean", "raw") });
  const saved = await store.list();
  assert.equal(saved.length, 3);
  for (const { id } of saved) assert.equal(await store.get(id), cargo);
  await rm(join(directory, ".cache"), { recursive: true });
  await writeFile(join(directory, ".cache"), "occupied");
  exact(await run(["launch", "--", process.execPath, "-e", driver, "SHELL", "cargo build"]), cargo);
  variables.LEAN_FIXTURE_EXIT = "41";
  assert.deepEqual(await run(["launch", "--", process.execPath, "-e", driver, "bash", "cargo build"]),
    { code: 41, stdout: Buffer.from(cargo), stderr: "" });
  const original = "unknown café 🔥\r\nlast";
  exact(await run(["launch", "--", process.execPath, "-e", driver, "sh", `printf '%s' '${original}'`]), original);
});

test("a PATH shell and nested launcher preserve the original SHELL selector", launchHost, async (t) => {
  const variables: NodeJS.ProcessEnv = { LC_ALL: "C", PATH: [dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter) };
  const { directory, run } = await sandbox(t, variables);
  const selected = join(directory, "original shell");
  await writeFile(selected, '#!/bin/sh\nprintf "%s:" "selected"\nexec /bin/sh "$@"\n');
  await chmod(selected, 0o700);
  variables.SHELL = selected;
  const inner = `const shell = require("node:child_process").spawnSync(process.env.SHELL, ["-c", "printf inner"]);
    process.stdout.write(shell.stdout); process.stderr.write(shell.stderr); process.exitCode = shell.status;`;
  const driver = `const nested = require("node:child_process").spawnSync("bash", ["-c", 'exec "$1" "$2" launch -- "$1" -e "$3"', "-", ...process.argv.slice(1)]);
    process.stdout.write(nested.stdout); process.stderr.write(nested.stderr); process.exitCode = nested.status;`;
  exact(await run(["launch", "--", process.execPath, "-e", driver, process.execPath, cli, inner]), "selected:inner");
});

test("PATH aliases still run the native shell when launch metadata is missing or Node cannot load the collector", launchHost, async (t) => {
  const { directory, run } = await sandbox(t, { LC_ALL: "C", SHELL: "/bin/sh", PATH: "/usr/bin:/bin" });
  exact(await run(["launch", "--", "sh", "-c", `printf '%s' "$0"`]), "sh");
  const scrub = `first=\${PATH%%:*}; rest=\${PATH#*:}; exec env -i PATH="$first//:$rest" bash -c 'printf native-shell'`;
  exact(await run(["launch", "--", "/bin/sh", "-c", scrub]), "native-shell");
  if (process.platform === "linux") {
    const alias = join(directory, "alias-directory");
    const symlinkScrub = 'first=${PATH%%:*}; rest=${PATH#*:}; ln -s "$first" "$1"; exec env -i PATH="$1//:$rest" bash -c "printf native-symlink"';
    exact(await run(["launch", "--", "/bin/sh", "-c", symlinkScrub, "-", alias]), "native-symlink");
    const distinct = join(directory, "unrelated", "bash");
    await mkdir(distinct, { recursive: true });
    await writeFile(join(distinct, "bash"), "#!/bin/sh\nprintf distinct-native\n", { mode: 0o700 });
    const distinctScrub = 'first=${PATH%%:*}; rest=${PATH#*:}; exec env -i PATH="$first:$1:$rest" bash -c "printf wrong"';
    exact(await run(["launch", "--", "/bin/sh", "-c", distinctScrub, "-", distinct]), "distinct-native");
  }
  exact(await run(["launch", "--", "/bin/sh", "-c", `NODE_CHANNEL_FD=bad exec sh -c 'printf native-shell'`]), "native-shell");
  exact(await run(["launch", "--", "/bin/sh", "-c", `NODE_OPTIONS=--no-warnings exec sh -c 'printf "%s" "$0"'`]), "sh");
});

test("launch preserves Bash startup options that affect execution", launchHost, async (t) => {
  const { run } = await sandbox(t, { SHELL: "/bin/bash", SHELLOPTS: "errexit", LC_ALL: "C", PATH: "/usr/bin:/bin" });
  const invoke = `const r = require("node:child_process").spawnSync("bash", ["-c", "false; printf survived"]);
    process.stdout.write(r.stdout); process.stderr.write(r.stderr); process.exitCode = r.status;`;
  assert.deepEqual(await run(["launch", "--", process.execPath, "-e", invoke]),
    { code: 1, stdout: Buffer.alloc(0), stderr: "" });
});

test("the Dash entry point preserves Bash startup options supplied by the harness", launchHost, async (t) => {
  try { await lstat("/bin/dash"); } catch { t.skip("requires /bin/dash"); return; }
  const { run } = await sandbox(t, { SHELL: "/bin/sh", SHELLOPTS: undefined, BASHOPTS: undefined, LC_ALL: "C", PATH: "/usr/bin:/bin" });
  const invoke = `const r = require("node:child_process").spawnSync("bash", ["-c", "false; printf survived"],
    { env: { ...process.env, SHELLOPTS: "errexit" } });
    process.stdout.write(r.stdout); process.stderr.write(r.stderr); process.exitCode = r.status;`;
  assert.deepEqual(await run(["launch", "--", process.execPath, "-e", invoke]),
    { code: 1, stdout: Buffer.alloc(0), stderr: "" });
  const identity = invoke.replace(JSON.stringify("false; printf survived"), JSON.stringify('printf "%s" "$0"'));
  exact(await run(["launch", "--", process.execPath, "-e", identity]), "bash");
});


// Linux launch aliases must decide native passthrough before a shell or Node
// bootstrap can consume exported functions, startup options or extra FDs.
test("launch exported functions remain native without a recovery receipt", { skip: process.platform !== "linux" || !("execve" in process) }, async t => {
  const variables: NodeJS.ProcessEnv = { SHELL: "/bin/bash", LC_ALL: "C", BASH_ENV: undefined,
    SHELLOPTS: undefined, BASHOPTS: undefined, NODE_OPTIONS: undefined };
  const { directory, run } = await sandbox(t, variables);
  variables.PATH = [directory, dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter);
  const functionDef = "lean_boundary_probe() { printf '%s' function-sentinel; }; export -f lean_boundary_probe; ";
  const command = "lean_boundary_probe; printf '%s' ':stdout'; printf '%s' diagnostic >&2; exit 23";
  for (const route of ["/usr/bin/env bash", '"$SHELL"']) {
    const body = functionDef + "exec " + route + " -c " + JSON.stringify(command);
    assert.deepEqual(await run(["launch", "--", "/bin/bash", "-c", body]),
      { code: 23, stdout: Buffer.from("function-sentinel:stdout"), stderr: "diagnostic" });
  }
  // The inherited function wins native Bash resolution over a same-named
  // executable. Its recognizable output must not be reduced through Node.
  const fake = join(directory, "cargo");
  await writeFile(fake, '#!/bin/sh\nprintf unexpected-executable\n', { mode: 0o700 });
  const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
  const overridden = "cargo() { printf '%s' " + quote(cargo) + "; }; export -f cargo; exec bash -c 'cargo build'";
  exact(await run(["launch", "--", "/bin/bash", "-c", overridden]), cargo);
  const store = new RawStore({ directory: join(directory, ".cache", "hugr-lean", "raw") });
  assert.deepEqual(await store.list(), []);
  const opts = functionDef + "set -e; export SHELLOPTS; exec bash -c 'lean_boundary_probe; false; printf accidental'";
  assert.deepEqual(await run(["launch", "--", "/bin/bash", "-c", opts]),
    { code: 1, stdout: Buffer.from("function-sentinel"), stderr: "" });
});

test("launch native fallback preserves extra descriptors and executes Bash startup only once", { skip: process.platform !== "linux" || !("execve" in process) }, async t => {
  const { directory, run } = await sandbox(t, { SHELL: "/bin/bash", LC_ALL: "C", BASH_ENV: undefined, SHELLOPTS: undefined,
    BASHOPTS: undefined, PATH: [dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter) });
  const fdfile = join(directory, "descriptor data");
  const body = "exec 3> \"$1\"; exec bash -c 'printf fd-data >&3; printf out; printf err >&2; exit 19'";
  assert.deepEqual(await run(["launch", "--", "/bin/bash", "-c", body, "-", fdfile]),
    { code: 19, stdout: Buffer.from("out"), stderr: "err" });
  assert.equal(await readFile(fdfile, "utf8"), "fd-data");
  const startup = join(directory, "startup.sh"), journal = join(directory, "startup-count");
  await writeFile(startup, "printf '%s\\n' once >> \"$LEAN_STARTUP_JOURNAL\"\n");
  const invoke = 'export LEAN_STARTUP_JOURNAL="$2"; BASH_ENV="$1" exec bash -c "printf child"';
  exact(await run(["launch", "--", "/bin/bash", "-c", invoke, "-", startup, journal]), "child");
  assert.equal(await readFile(journal, "utf8"), "once\n");
});

test("launch keeps an explicit Node runtime context native rather than capturing", { skip: process.platform !== "linux" || !("execve" in process) }, async t => {
  const variables: NodeJS.ProcessEnv = { SHELL: "/bin/bash", LC_ALL: "C", NODE_TEST_CONTEXT: "synthetic-context",
    SHELLOPTS: undefined, BASHOPTS: undefined, NODE_OPTIONS: undefined };
  const { directory, run } = await sandbox(t, variables);
  variables.PATH = [directory, dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter);
  await writeFile(join(directory, "cargo"), "#!/bin/sh\nprintf '%s' '" + cargo + "'\n", { mode: 0o700 });
  const driver = "const p=require('node:child_process').spawnSync('bash',['-c','cargo build']);process.stdout.write(p.stdout);process.stderr.write(p.stderr);process.exitCode=p.status";
  exact(await run(["launch", "--", process.execPath, "-e", driver]), cargo);
  const store = new RawStore({ directory: join(directory, ".cache", "hugr-lean", "raw") });
  assert.deepEqual(await store.list(), []);
});

test("launch preserves an inherited ignored signal at the native alias", { skip: process.platform !== "linux" || !("execve" in process) }, async t => {
  const { run } = await sandbox(t, { SHELL: "/bin/bash", LC_ALL: "C", SHELLOPTS: undefined, BASHOPTS: undefined,
    PATH: [dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter) });
  const command = "trap '' PIPE; exec bash -c 'kill -s PIPE $$; printf survived'";
  exact(await run(["launch", "--", "/bin/bash", "-c", command]), "survived");
});

test("launch does not select a different executable when its native target loses permission", { skip: process.platform !== "linux" || !("execve" in process) }, async t => {
  const variables: NodeJS.ProcessEnv = { SHELL: "/bin/bash", LC_ALL: "C", SHELLOPTS: undefined, BASHOPTS: undefined };
  const { directory, run } = await sandbox(t, variables);
  variables.PATH = [directory, dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter);
  const fake = join(directory, "bash"), marker = join(directory, "unexpected-execution");
  await writeFile(fake, "#!/bin/sh\nprintf unexpected > '" + marker + "'\n", { mode: 0o700 });
  const driver = `const fs=require("node:fs"); fs.chmodSync(process.argv[1],0o600);
    const p=require("node:child_process").spawnSync("bash",["-c","printf wrong"],{encoding:"utf8"});
    process.stdout.write(JSON.stringify({status:p.status,stdout:p.stdout,denied:/Permission denied/i.test(p.stderr||""),executed:fs.existsSync(process.argv[2])}));`;
  const result = await run(["launch", "--", process.execPath, "-e", driver, fake, marker]);
  assert.equal(result.code, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout.toString()), {status:126,stdout:"",denied:true,executed:false});
});

// Review fixtures inject POSIX bytes and custom argv0 only AFTER the Node
// launch command has replaced itself. The same fixture runs on installed tarballs.
const linuxReviewHost = { skip: process.platform !== "linux" || !("execve" in process) };
async function reviewSandbox(t: TestContext) {
  const variables: NodeJS.ProcessEnv = { SHELL: "/bin/bash", LC_ALL: "C.UTF-8", SHELLOPTS: undefined,
    BASHOPTS: undefined, BASH_ENV: undefined, NODE_OPTIONS: undefined, NODE_ENV: undefined };
  const { directory, run } = await sandbox(t, variables);
  variables.PATH = [directory, dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter);
  await writeFile(join(directory, "cargo"), "#!/usr/bin/python3\nimport os,sys\nopen(os.environb[b'LEAN_BYTE_RECORD'],'wb').write(os.environb[b'LEAN_BYTE_PROBE'])\nsys.stdout.buffer.write(" +
    JSON.stringify(cargo) + ".encode('utf-8'))\n", { mode: 0o700 });
  const store = new RawStore({ directory: join(directory, ".cache", "hugr-lean", "raw") });
  async function observe(which: string, arm = "launch") {
    const record = join(directory, "record");
    await rm(record, { force: true });
    const r = await run(["launch","--","/usr/bin/python3",join(root,"scripts/agent-tasks/lean-launch-bats/review-regressions.py"),
      "--inner",which,arm,directory]);
    assert.equal(r.code,0,r.stderr); assert.equal(r.stderr,"");
    const row = JSON.parse(r.stdout.toString()) as {status: number | "timeout", stdout: string, stderr: string};
    return { code: row.status, stdout: Buffer.from(row.stdout,"hex"), stderr: Buffer.from(row.stderr,"hex"),
      record: await readFile(record).catch(() => undefined) };
  }
  return { observe, store };
}

test("launch validates native environment bytes before Node", linuxReviewHost, async t => {
  const { observe, store } = await reviewSandbox(t);
  const invalid = [[0xff],[0xc0,0xaf],[0xed,0xa0,0x80],[0xf4,0x90,0x80,0x80],[0xe2,0x82]];
  for (const [i, bytes] of invalid.entries()) {
    const raw = await observe("invalid-"+i,"raw");
    assert.deepEqual(raw.record,Buffer.from(bytes));
    assert.deepEqual(await observe("invalid-"+i),raw);
    assert.deepEqual(raw.stdout,Buffer.from(cargo));
  }
  assert.deepEqual(await store.list(),[]);
  const valid = await observe("valid-utf8","raw");
  const reduced = await observe("valid-utf8");
  assert.equal(reduced.code,0); assert.deepEqual(reduced.stdout,Buffer.from(summary));
  assert.deepEqual(reduced.record,valid.record);
  const records = await store.list(); assert.equal(records.length,1);
  assert.equal(await store.get(records[0]!.id),cargo);
});

test("launch rejects duplicate native environment names before Node", linuxReviewHost, async t => {
  const { observe, store } = await reviewSandbox(t);
  const raw = await observe("duplicate-env","raw");
  assert.equal(raw.code,0);
  assert.deepEqual(await observe("duplicate-env"),raw);
  assert.deepEqual(raw.stdout,Buffer.from(cargo));
  assert.deepEqual(await store.list(),[]);
});

test("launch permits production data but keeps other Node startup settings native", linuxReviewHost, async t => {
  const { observe, store } = await reviewSandbox(t);
  for (const name of ["node-options","node-context"]) {
    assert.deepEqual(await observe(name),await observe(name,"raw"));
    assert.deepEqual(await store.list(),[]);
  }
  const raw = await observe("production","raw"), reduced = await observe("production");
  assert.equal(reduced.code,0); assert.deepEqual(reduced.stdout,Buffer.from(summary));
  assert.deepEqual(reduced.record,raw.record);
  const records = await store.list(); assert.equal(records.length,1);
  assert.equal(await store.get(records[0]!.id),cargo);
});

test("launch preserves custom SHELL argv0 and login identity", linuxReviewHost, async t => {
  const { observe, store } = await reviewSandbox(t);
  for (const name of ["custom-argv0","login-argv0","ordinary-argv0","invalid-argv"]) {
    const raw = await observe(name,"raw");
    assert.equal(raw.code,0); assert.equal(raw.stderr.length,0);
    assert.deepEqual(await observe(name),raw);
  }
  assert.deepEqual(await store.list(),[]);
});

test("metadata-free launch skips helper file aliases without dropping distinct PATH directories", linuxReviewHost, async t => {
  const { observe, store } = await reviewSandbox(t);
  for (const name of ["file-alias","distinct-target","empty-path-component","text-exec","long-path-component","long-path-with-file-alias","long-path-no-cwd","long-path-with-file-alias-no-cwd","denied-then-genuine"]) {
    const raw = await observe(name,"raw");
    assert.equal(raw.code,0);
    assert.deepEqual(await observe(name),raw);
  }
  const deniedRaw = await observe("denied-path","raw"), denied = await observe("denied-path");
  assert.equal(deniedRaw.code,126); assert.equal(denied.code,126); assert.equal(denied.stdout.length,0);
  assert.match(deniedRaw.stderr.toString(),/Permission denied/); assert.match(denied.stderr.toString(),/Permission denied/);
  const none = await observe("aliases-only");
  assert.equal(none.code,127); assert.equal(none.stdout.length,0);
  assert.deepEqual(await store.list(),[]);
});

test("compiled version and doctor report package facts from an isolated cwd", async (t) => {
  const { directory, run } = await sandbox(t);
  const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  for (const command of ["version", "--version"]) exact(await run([command]), `${version}\n`);
  const result = await run(["doctor"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.deepEqual(JSON.parse(result.stdout.toString()), { version, node: process.version,
    profiles: profiles.map((profile) => profile.id), defaultRawDirectory: join(directory, ".cache", "hugr-lean", "raw"), pluginURL: new URL("../dist/index.js", import.meta.url).href });
  assert.deepEqual(await readdir(directory), [], "doctor must not create the raw directory");
});

test("agent check distinguishes a real grouped shell search from enablement alone", launchHost, async t => {
  const env = { SHELL: "/bin/bash", NODE_OPTIONS: "", RIPGREP_CONFIG_PATH: "",
    XDG_CONFIG_HOME: "", SHELLOPTS: "", BASHOPTS: "", BASH_ENV: "", NODE_V8_COVERAGE: "" };
  const { directory, run } = await sandbox(t, env);
  const check = ["doctor", "--agent", "--json"];
  const sample = fileURLToPath(new URL("../LICENSE", import.meta.url));
  const fake = join(directory, "rg");
  // This fixture only emits real numbered matches. The compiled native collector must do the grouping.
  await writeFile(fake, '#!/bin/sh\nexec /usr/bin/grep -nH "$5" "$6"\n', { mode: 0o755 });
  const { run: probe } = await sandbox(t, { ...env, XDG_CONFIG_HOME: directory,
    PATH: [directory, dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter) });
  const marker = join(directory, "hugr-lean", "global");
  await mkdir(marker, { recursive: true });
  await writeFile(join(marker, "enabled"), "");
  const stale = JSON.parse((await probe(check)).stdout.toString());
  assert.equal(stale.activation, "on");
  assert.equal(stale.probe, "unavailable");
  assert.equal(stale.route, null);
  const launched = ["launch", "--", process.execPath, cli, ...check];
  const measured = JSON.parse((await probe(launched)).stdout.toString());
  assert.equal(measured.route, "SHELL");
  assert.equal(measured.probe, "grouped");
  assert.equal(measured.verify, "rg -n --no-heading --with-filename --color=never Software '" + sample + "'");
  assert.equal(measured.direct, "non-interactive");
  const text = (await probe(launched.slice(0, -1))).stdout.toString();
  assert.match(text, /Child shell search: grouped/);
  assert.match(text, /Agent tool unverified/);
  // Node bootstrap settings make launch shims delegate to the original shell.
  const native = await sandbox(t, { ...env, NODE_REDIRECT_WARNINGS: join(directory, "warnings.log"),
    PATH: [directory, dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter) });
  const unchanged = JSON.parse((await native.run(launched)).stdout.toString());
  assert.equal(unchanged.probe, "unchanged");
  await writeFile(fake, '#!/bin/sh\nprintf "unexpected-private-output\\n"\nexit 1\n');
  const failure = (await probe(launched)).stdout.toString();
  assert.equal(JSON.parse(failure).probe, "inconclusive");
  assert.doesNotMatch(failure, /unexpected-private-output/);
  assert.equal((await run([...check, "--json"])).code, 1);
  assert.equal((await run(["doctor", "--agent", "--other"])).code, 1);
});

test("agent check does not change state or disclose configuration values", launchHost, async t => {
  const { directory, run } = await sandbox(t, { PATH: "", XDG_CONFIG_HOME: "", SHELL: "/bin/bash" });
  const missing = JSON.parse((await run(["doctor", "--agent", "--json"])).stdout.toString());
  assert.equal(missing.activation, "off");
  assert.match(missing.reason, /ripgrep/);
  assert.equal(missing.verify, null);
  assert.deepEqual(await readdir(directory), []);
  const path = join(directory, "rg");
  await writeFile(path, "#!/bin/sh\nexit 42\n", { mode: 0o755 });
  for (const settings of [{ RIPGREP_CONFIG_PATH: "private-value" }, { NODE_OPTIONS: "--title=private-value", RIPGREP_CONFIG_PATH: "" }]) {
    const other = await sandbox(t, { ...settings, PATH: directory, XDG_CONFIG_HOME: "", SHELL: "/bin/bash" });
    const output = await other.run(["doctor", "--agent"]);
    assert.equal(output.code, 0, output.stderr);
    assert.match(output.stdout.toString(), /RIPGREP_CONFIG_PATH|NODE_OPTIONS/);
    assert.doesNotMatch(output.stdout.toString(), /private-value/);
    assert.deepEqual(await readdir(other.directory), []);
  }
});

test("filter emits only exact admitted replacement, including unterminated output and CRLF", async (t) => {
  const { run } = await sandbox(t);
  exact(await run(complete, cargo), summary);
  exact(await run(complete, cargo.trimEnd()), summary.trimEnd());
  exact(await run(complete, cargo.replaceAll("\n", "\r\n")), summary.replaceAll("\n", "\r\n"));
});

test("filter verifies the original before emitting even a small replacement", async t => {
  const { run, directory } = await sandbox(t);
  const original = cargo.replaceAll("\n", "\r\n");
  exact(await run(complete, original), summary.replaceAll("\n", "\r\n"));
  const saved = JSON.parse((await run(["raw", "list"])).stdout.toString());
  assert.equal(saved.length, 1);
  exact(await run(["raw", "get", saved[0].id]), original);
  const blocked = await sandbox(t);
  await writeFile(join(blocked.directory, ".cache"), "occupied");
  exact(await blocked.run(complete, original), original);
  assert.equal(await readFile(join(blocked.directory, ".cache"), "utf8"), "occupied");
  const probe = join(directory, "reject.mjs");
  const rawURL = new URL("../dist/raw/index.js", import.meta.url).href;
  await writeFile(probe, 'import { RawStore } from ' + JSON.stringify(rawURL) +
    '; RawStore.prototype.putVerified = async () => {throw Error("readback failed")};');
  const rejected = await sandbox(t, { NODE_OPTIONS: "--import=" + pathToFileURL(probe).href });
  exact(await rejected.run(complete, original), original);
});

test("missing execution metadata and failed exit never infer success", async (t) => {
  const { run } = await sandbox(t);
  for (const flags of [[], ["--complete"], ["--exit-code", "0"], ["--exit-code", "1", "--complete"], ["--exit-code", "137", "--complete", "--terminal-rendered"]]) {
    exact(await run(["filter", "--command", "cargo build", ...flags], cargo), cargo);
  }
});

test("unknown commands, shell pipelines, warnings and invalid UTF-8 retain original bytes", async (t) => {
  const { directory, run, start } = await sandbox(t);
  const literal = `${JSON.stringify(process.execPath)} -e ${JSON.stringify("require('node:fs').writeFileSync('executed', 'bad')")}`;
  for (const command of ["unknown", "cargo build | tee executed", literal]) {
    exact(await run(["filter", "--command", command, "--complete", "--exit-code", "0"], cargo), cargo);
  }
  for (const input of ["warning: café 🔥\n" + cargo, "\ufeff" + cargo, "", "\x1b[31mFAIL\x1b[0m\r\n🔥\0last", Buffer.from([0xff, 0xc3, 0x28, 0xe2, 0x82])]) {
    exact(await run([...complete, "--terminal-rendered"], input), input);
  }
  const unicode = Buffer.from("unknown 🔥 café 漢字\r\nlast");
  const { child, done } = start(complete);
  for (const byte of unicode) child.stdin.write(Buffer.from([byte]));
  child.stdin.end();
  exact(await done, unicode);
  assert.deepEqual(await readdir(directory), [], "literal command must never execute");
});

test("SGR removal requires explicit terminal presentation and admitted grammar", async (t) => {
  const { run } = await sandbox(t);
  const colored = `\x1b[32m${cargo}\x1b[0m`;
  exact(await run(complete, colored), colored);
  exact(await run([...complete, "--terminal-rendered"], colored), summary);
  exact(await run([...complete, "--terminal-rendered"], `\x1b[32m${summary}\x1b[0m`), summary);
});

test("4 MiB admission boundary uses bytes and larger input stays exact", async (t) => {
  const { run } = await sandbox(t);
  const head = "   Compiling cli_fixture v0.1.0 (", tail = ")\n" + summary;
  const limit = 4 * 1024 * 1024;
  const input = head + "é".repeat((limit - Buffer.byteLength(head + tail) - 1) / 2) + "x" + tail;
  assert.equal(Buffer.byteLength(input), limit);
  exact(await run(complete, input), summary);
  const larger = input.replace(")\n", "x)\n");
  exact(await run(complete, larger), larger);
});

test("oversized stdin streams before EOF and preserves bytes beyond 16 MiB", async (t) => {
  const { start } = await sandbox(t);
  const { child, done } = start(complete);
  const prefix = Buffer.alloc(4 * 1024 * 1024 + 1, 0x61), suffix = Buffer.alloc(12 * 1024 * 1024 + 1, 0xff);
  const first = once(child.stdout, "data");
  child.stdin.write(prefix);
  await Promise.race([first, done.then(() => { throw new Error("CLI did not stream before EOF"); })]);
  assert.equal(child.exitCode, null);
  child.stdin.end(suffix);
  exact(await done, Buffer.concat([prefix, suffix]));
});

test("strict syntax rejects unknown, duplicate, missing and malformed options", async (t) => {
  const { directory, run } = await sandbox(t);
  const cases = [[], ["unknown"], ["--version", "extra"], ["doctor", "--unknown"], ["launch"], ["launch", "echo"], ["launch", "--"], ["filter"],
    ["filter", "--command"], ["filter", "--command", ""], [...complete, "--unknown"], [...complete, "extra"],
    [...complete, "--complete"], [...complete, "--command", "cargo build"], [...complete, "--exit-code", "0"],
    ["filter", "--command", "--complete"], ["raw"], ["raw", "get"], ["raw", "list", "extra"],
    ["raw", "list", "--directory"], ["raw", "purge", "--unknown"], ["raw", "list", "--directory", "raw", "--directory", "raw"]];
  for (const value of ["-1", "1.5", "NaN", "Infinity", "1e2", "9007199254740992"]) cases.push(["filter", "--command", "cargo build", "--exit-code", value]);
  for (const args of cases) {
    const result = await run(args);
    assert.equal(result.code, 1, JSON.stringify(args));
    assert.equal(result.stdout.length, 0);
    assert.ok(result.stderr.length > 0);
  }
  assert.deepEqual(await readdir(directory), [], "option failures must not access raw storage");
});

test("raw list/get/purge recover exact text, empty records, permissions and unavailable status", async (t) => {
  const { directory, run } = await sandbox(t);
  const raw = join(directory, "raw space"), store = new RawStore({ directory: raw });
  const text = "🔥 café\r\n\0last", id = await store.put(text), empty = await store.put("");
  const list = await run(["raw", "list", "--directory", raw]);
  assert.equal(list.code, 0, list.stderr);
  assert.equal(list.stderr, "");
  const entries = JSON.parse(list.stdout.toString()) as { id: string; bytes: number; createdAt: number }[];
  assert.deepEqual(entries.map((entry) => entry.id).sort(), [id, empty].sort());
  for (const entry of entries) {
    assert.deepEqual(Object.keys(entry).sort(), ["bytes", "createdAt", "id"]);
    assert.ok(Number.isSafeInteger(entry.createdAt));
    const stat = await lstat(join(raw, `${entry.id}.json`));
    assert.equal(entry.bytes, stat.size);
    if (process.platform !== "win32") assert.equal(stat.mode & 0o777, 0o600);
  }
  if (process.platform !== "win32") assert.equal((await lstat(raw)).mode & 0o777, 0o700);
  exact(await run(["raw", "get", id, "--directory", raw]), text);
  exact(await run(["raw", "get", empty, "--directory", raw]), "");
  await writeFile(join(raw, "notes.txt"), "keep");
  exact(await run(["raw", "purge", "--directory", raw]), "");
  exact(await run(["raw", "list", "--directory", raw]), "[]\n");
  assert.equal(await readFile(join(raw, "notes.txt"), "utf8"), "keep");
  const missing = await run(["raw", "get", id, "--directory", raw]);
  assert.deepEqual(missing, { code: 2, stdout: Buffer.alloc(0), stderr: "unavailable\n" });
});

test("raw bad identifiers and corrupt record errors preserve files", async (t) => {
  const { directory, run } = await sandbox(t);
  const raw = join(directory, "raw"), id = await new RawStore({ directory: raw }).put("evidence");
  const file = join(raw, `${id}.json`), corrupt = Buffer.from("{broken record\n");
  await writeFile(file, corrupt);
  for (const args of [["get", "../escape"], ["get", "F".repeat(32)], ["get", id], ["list"], ["purge"]]) {
    const result = await run(["raw", ...args, "--directory", raw]);
    assert.equal(result.code, 1);
    assert.equal(result.stdout.length, 0);
    assert.ok(result.stderr.length > 0);
    assert.deepEqual(await readFile(file), corrupt);
  }
});

test("raw unsafe POSIX permissions fail loudly without modifying records", { skip: process.platform === "win32" ? "POSIX mode checks do not establish Windows ACL isolation" : false }, async (t) => {
  const { directory, run } = await sandbox(t);
  const raw = join(directory, "raw"), id = await new RawStore({ directory: raw }).put("evidence");
  const file = join(raw, `${id}.json`), before = await readFile(file);
  for (const [path, mode, message] of [[file, 0o644, /0600/], [raw, 0o755, /0700/]] as const) {
    await chmod(path, mode);
    const result = await run(["raw", "get", id, "--directory", raw]);
    assert.equal(result.code, 1);
    assert.equal(result.stdout.length, 0);
    assert.match(result.stderr, message);
    assert.deepEqual(await readFile(file), before);
    await chmod(path, path === file ? 0o600 : 0o700);
  }
});

test("selective CLI reads leave the verified log intact and invalid TTL returns all bytes", async t => {
  const { run, directory } = await sandbox(t, { HUGR_LEAN_RAW_TTL_HOURS: "96" });
  const original = Array.from({ length: 300 }, (_, i) =>
    `   Compiling cli_fixture_${i} v0.1.0 (/tmp/🔥 café)\r\n`).join("") + summary.replace("\n", "\r\n");
  exact(await run(complete, original), summary.replace("\n", "\r\n"));
  const [{ id }] = JSON.parse((await run(["raw", "list"])).stdout.toString());
  const file = join(directory, ".cache", "hugr-lean", "raw", id + ".json");
  const disk = await readFile(file), record = JSON.parse(disk.toString());
  assert.equal(record.expiresAt - record.createdAt, 96 * 3_600_000);
  const found = await run(["recall", id, "--find", "cli_fixture_241 "]);
  assert.equal(found.code, 0);
  assert.ok(found.stdout.length <= 8192 && found.stdout.length < Buffer.byteLength(original));
  const [range] = JSON.parse(found.stdout.toString()).ranges;
  assert.deepEqual([range.startLine, range.endLine], [240, 244]);
  exact(await run(["recall", id, "--lines", "240-244"]), original.split("\n").slice(239, 244).join("\n"));
  exact(await run(["raw", "get", id]), original);
  assert.deepEqual(await readFile(file), disk);
  const invalid = await sandbox(t, { HUGR_LEAN_RAW_TTL_HOURS: "oops" });
  exact(await invalid.run(complete, original), original);
  exact(await invalid.run(["raw", "list"]), "[]\n");
});
