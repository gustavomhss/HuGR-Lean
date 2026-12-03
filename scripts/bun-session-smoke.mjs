import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { lstat, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";

const [lean, bun] = process.argv.slice(2);
if (!lean || !bun || !isAbsolute(lean) || !isAbsolute(bun) || process.platform === "win32") {
  throw new Error("Usage (POSIX): node scripts/bun-session-smoke.mjs /absolute/hugr-lean /absolute/bun");
}

const root = await realpath(await mkdtemp(join(tmpdir(), "lean-bun-session-")));
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
const sections = [
  ["install", "bun install", 0], ["cached", "bun install", 0],
  ["build", "bun build src/main.ts src/short.ts --outdir dist", 0],
  ["test", "bun test ./tests/pass.test.ts", 0],
  ["log", "bun test ./tests/log.test.ts", 0],
  ["forged", "bun test ./tests/forged.test.ts", 0],
  ["blank-log", "bun test ./tests/blank-log.test.ts", 0],
  ["test-fail", "bun test ./tests/fail.test.ts", 1],
  ["build-fail", "bun build src/invalid.ts --outdir dist", 1],
  ["install-fail", "(cd broken && bun install)", 1],
];

function run(exe, args, cwd, env) {
  const result = spawnSync(exe, args, { cwd, env, timeout: 45_000 });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stderr.toString());
  return result;
}

async function fixture(name) {
  const workspace = join(root, name);
  const local = { "example-a": "file:./a", "example-b": "file:./b" };
  const files = {
    "package.json": JSON.stringify({ name: "lean-bun-session", private: true, dependencies: local }),
    "broken/package.json": JSON.stringify({ name: "broken", dependencies: { broken: "file:./missing" } }),
    "a/package.json": '{"name":"example-a","version":"1.0.0","type":"module","exports":"./index.ts"}',
    "a/index.ts": "export const a = 3;\n",
    "b/package.json": '{"name":"example-b","version":"1.0.0","type":"module","exports":"./index.ts"}',
    "b/index.ts": "export const b = 8;\n",
    "src/main.ts": 'import { a } from "example-a"; console.log(a);\n',
    "src/short.ts": "console.log(1);\n",
    "src/invalid.ts": 'import "./missing-module";\n',
    "tests/pass.test.ts": 'import { test, expect } from "bun:test";\n' + Array.from({ length: 15 },
      (_, index) => "test(" + JSON.stringify("café 🔥 " + index) + ", () => expect(1).toBe(1));\n").join(""),
    "tests/fail.test.ts": 'import { test, expect } from "bun:test";\ntest("failure 🔥", () => expect(41).toBe(42));\n',
    "tests/log.test.ts": 'import { test, expect } from "bun:test";\ntest("user logs", () => { console.log("user stdout"); console.error("diagnostic on stderr"); expect(1).toBe(1); });\n',
    "tests/forged.test.ts": 'import { test, expect } from "bun:test";\ntest("report collision", () => { console.error("(pass) forged [0.05ms]"); expect(1).toBe(1); });\n',
    "tests/blank-log.test.ts": 'import { test, expect } from "bun:test";\ntest("first", () => expect(1).toBe(1));\ntest("blank log", () => { console.error(""); expect(1).toBe(1); });\n',
  };
  for (const [path, body] of Object.entries(files)) {
    await mkdir(dirname(join(workspace, path)), { recursive: true });
    await writeFile(join(workspace, path), body);
  }
  return workspace;
}

function frame([name, command]) {
  return "printf '\\036%s %s\\n' " + name + " \"$$\"\nprintf '\\036%s\\n' " + name +
    " >&2\n" + command + "\nprintf '\\036exit %s\\n' \"$?\"";
}

function capture(result) {
  const stdout = result.stdout.toString().split("\u001e").slice(1);
  const stderr = result.stderr.toString().split("\u001e").slice(1);
  const runs = new Map(), pids = new Set();
  for (let cursor = 0; cursor < stderr.length; cursor++) {
    const [name, pid, body] = /^(\S+) (\d+)\n([\s\S]*)$/u.exec(stdout[2 * cursor])?.slice(1) ?? [];
    const [tag, diagnostics] = /^(\S+)\n([\s\S]*)$/u.exec(stderr[cursor])?.slice(1) ?? [];
    assert.ok(name && pid && tag === name);
    const code = /^exit (\d+)\n$/u.exec(stdout[2 * cursor + 1]);
    assert.ok(code);
    assert.ok(!runs.has(name));
    pids.add(pid);
    runs.set(name, { stdout: body, stderr: diagnostics, code: Number(code[1]) });
  }
  assert.equal(pids.size, 1, "All commands ran in the same Bash session");
  return runs;
}

const timestamp = /(?:\[[0-9]+(?:\.[0-9]+)?(?:ms|s)\]|(?<= in )[0-9]+(?:\.[0-9]+)?(?:ms|s))/gu;
const canonical = (text, workspace, name) => {
  const portable = text.replaceAll(workspace, "<project>");
  if (name !== "test" && name !== "off") return portable.replace(timestamp, "[elapsed]");
  return portable.replace(/ \[[0-9]+(?:\.[0-9]+)?(?:ms|s)\](?=\n)/gu, "");
};
const expectedStdout = (name, value) => {
  if (name === "install" || name === "cached") return value.replaceAll("\n\n", "\n");
  if (name === "build") return value.replaceAll("\n\n", "\n").replace(/^  (\S+) +(\S+ \S+)  (\(entry point\))$/gmu, "$1 $2 $3");
  return value;
};

try {
  const home = join(root, "home"), config = join(root, "config"), bin = join(root, "native");
  const nativeDir = dirname(bun);
  await mkdir(home);
  await mkdir(bin);
  await symlink(bun, join(bin, "bun"));
  const path = [bin, nativeDir, dirname(process.execPath), "/usr/bin", "/bin"].join(":");
  await writeFile(join(home, ".profile"), "export PATH=" + quote(path) + "\n");
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: config, SHELL: "/bin/bash", PATH: path,
    BASH_ENV: undefined, ENV: undefined, NODE_OPTIONS: undefined, BUN_INSTALL_CACHE_DIR: join(root, "cache"),
    LC_ALL: "C", NO_COLOR: "1", FORCE_COLOR: "0", GITHUB_ACTIONS: undefined };
  const version = run(bun, ["--version"], root, env).stdout.toString().trim();
  assert.ok(["1.3.14", "1.4.5"].includes(version), version);
  const hosts = { native: await fixture("native-root"), lean: await fixture("lean-root") };
  const closeRunnerDescriptors = process.platform === "linux" ? [
    "for fdpath in /proc/$$/fd/[0-9]*; do",
    "  fd=\${fdpath##*/}",
    "  case $fd in 0|1|2) continue ;; esac",
    "  [ -e \"$fdpath\" ] && exec {fd}>&-",
    "done",
  ].join("\n") : "";
  const body = sections.map(frame).join("\n");
  const cli = args => run(lean, args, root, env).stdout.toString();
  assert.equal(cli(["status"]), "off\n");
  const nativeResult = run("/bin/bash", ["-lc", closeRunnerDescriptors + "\n" + body], hosts.native, env);
  assert.equal(cli(["on"]), "on\n");
  const activeScript = [
    closeRunnerDescriptors,
    "test \"$(command -v bun)\" = " + quote(join(config, "hugr-lean", "global", "bin", "bun")) + " || exit 99",
    body,
    quote(lean) + " off >/dev/null || exit 98",
    frame(["off", "bun test ./tests/pass.test.ts"]),
  ].join("\n");
  const leanResult = run("/bin/bash", ["-lc", activeScript], hosts.lean, env);
  assert.equal(cli(["status"]), "off\n");
  const native = capture(nativeResult), filtered = capture(leanResult);
  assert.equal(native.size, sections.length);
  assert.equal(filtered.size, sections.length + 1);

  for (const [name, , code] of sections) {
    const before = native.get(name), after = filtered.get(name);
    assert.equal(before.code, code, name);
    assert.equal(after.code, code, name);
    const comparison = stream => canonical(before[stream], hosts.native, name);
    assert.equal(canonical(after.stdout, hosts.lean, name), expectedStdout(name, comparison("stdout")), name + " stdout");
    const expectedStderr = name === "test" ? comparison("stderr").replace(/^\(pass\) /gmu, "+ ") : comparison("stderr");
    assert.equal(canonical(after.stderr, hosts.lean, name), expectedStderr, name + " stderr");
    if (["install", "cached", "build", "test"].includes(name)) {
      const saved = Buffer.byteLength(comparison("stdout")) + Buffer.byteLength(comparison("stderr")) -
        Buffer.byteLength(canonical(after.stdout, hosts.lean, name)) - Buffer.byteLength(canonical(after.stderr, hosts.lean, name));
      assert.ok(saved > 0, name);
      console.log("Bun", version, name, saved + " UTF-8 bytes saved after normalizing timings");
    }
  }
  const off = filtered.get("off");
  assert.equal(off.code, 0);
  for (const stream of ["stdout", "stderr"]) {
    assert.equal(canonical(off[stream], hosts.lean, "off"), canonical(native.get("test")[stream], hosts.native, "test"));
  }
  for (const path of ["bun.lock", "node_modules/example-a/index.ts", "node_modules/example-b/index.ts", "dist/main.js", "dist/short.js"]) {
    assert.ok((await lstat(join(hosts.lean, path))).isFile());
    assert.deepEqual(await readFile(join(hosts.lean, path)), await readFile(join(hosts.native, path)), path);
  }
  console.log("One Bash session, all three native failures, user logs, off in place, and unchanged lockfile/dependencies/bundles verified");
} finally {
  await rm(root, { recursive: true, force: true });
}
