import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { appendFile, chmod, lstat, mkdir, mkdtemp, readFile, readdir, readlink, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test, type TestContext } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { RawStore } from "../src/raw/index.js";
import { linkCliRuntime } from "./cli-build-runtime.js";

const exec = promisify(execFile);
const root = fileURLToPath(new URL("../", import.meta.url));
const supported = ["linux", "darwin"].includes(process.platform) && "execve" in process;
const host = { skip: !supported };
let build: string;
let cli: string;

before(async () => {
  if (!supported) return;
  build = await mkdtemp(join(tmpdir(), "lean-lifecycle-"));
  await writeFile(join(build, "package.json"), '{"type":"module"}\n');
  await writeFile(join(build, "LICENSE"), await readFile(join(root, "LICENSE")));
  const out = join(build, "dist");
  await exec(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", out], { cwd: root });
  await linkCliRuntime(build);
  const { stageLaunchShims } = await import(pathToFileURL(join(out, "cli/launch.js")).href);
  await stageLaunchShims();
  cli = join(out, "cli/index.js");
});
after(async () => { if (build) await rm(build, { recursive: true, force: true }); });

async function sandbox(t: TestContext, shell = "/bin/bash") {
  const home = await mkdtemp(join(tmpdir(), "lean home '"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const config = join(home, "config"), state = join(config, "hugr-lean/global");
  const bin = join(home, "tools");
  await mkdir(bin);
  const env: NodeJS.ProcessEnv = { HOME: home, SHELL: shell, XDG_CONFIG_HOME: config, LC_ALL: "C",
    PATH: [bin, dirname(process.execPath), "/usr/bin", "/bin"].join(":") };
  const run = async (cwd: string, ...args: string[]) => (await exec(process.execPath, [cli, ...args], { cwd, env })).stdout;
  const git = (cwd: string, ...args: string[]) => exec("/usr/bin/git", args, { cwd, env });
  return { home, state, bin, env, run, git };
}

test("one process can group a child search with global activation off and no parent changes", host, async t => {
  const { home, bin, run } = await sandbox(t);
  await writeFile(join(bin, "rg"), '#!/bin/sh\nexec /usr/bin/grep -nH "$5" "$6"\n', { mode: 0o755 });
  const check = ["doctor", "--agent", "--json"];
  const before = await readdir(home);
  for (const prefix of [["launch"], ["on", "--process"]]) {
    const report = JSON.parse(await run(home, ...prefix, "--", process.execPath, cli, ...check));
    assert.equal(report.activation, "off");
    assert.equal(report.scope, "process");
    assert.equal(report.probeTarget, "child-shell");
    assert.equal(report.probe, "grouped");
    assert.equal(JSON.parse(await run(home, ...check)).route, null);
  }
  await assert.rejects(run(home, "on", "--process", "bad"), /Usage/);
  await assert.rejects(run(home, "on", "--process", "--", "/bin/sh", "-c", "exit 43"), { code: 43 });
  assert.deepEqual(await readdir(home), before);
});

test("process launch distinguishes selected shells from absolute bypass and preserves consumer bytes", host, async t => {
  const { home, bin, run } = await sandbox(t, "/bin/sh");
  const search = "rg -n --no-heading --with-filename --color=never needle example.txt";
  const lines = ["1:needle one\n", "2:needle two\n", "3:needle three\n", "4:needle four\n"];
  const original = lines.map(line => "example.txt:" + line).join("");
  const grouped = "example.txt:\n" + lines.join("");
  await writeFile(join(home, "example.txt"), lines.map(line => line.slice(2)).join(""));
  await writeFile(join(bin, "rg"), `#!/bin/sh
printf x >> calls
/usr/bin/grep -nH "$5" "$6" || exit 2
if test -f silent; then exit 7; fi
if test -f fail; then printf 'diagnostic\\n' >&2; exit 7; fi
`, { mode: 0o755 });
  const prefix = ["on", "--process", "--"];
  const inherited = ["/bin/sh", "-c", 'exec "$SHELL" -c "$1"', "-"];
  const explicit = [process.execPath, join(dirname(cli), "shell.js"), "-c"];
  const absolute = ["/bin/sh", "-c"];
  const invoke = (entry: string[], command = search) => run(home, ...prefix, ...entry, command);
  assert.equal(await invoke(absolute), original);
  for (const entry of [inherited, explicit]) {
    assert.equal(await invoke(entry), grouped);
    assert.equal(await invoke(entry, search + " | cat"), original);
    assert.equal(await invoke(entry, search + " > result"), "");
    assert.equal(await readFile(join(home, "result"), "utf8"), original);
  }
  await writeFile(join(home, "fail"), "");
  for (const entry of [absolute, inherited, explicit]) {
    await assert.rejects(invoke(entry), { code: 7, stdout: original, stderr: "diagnostic\n" });
  }
  await writeFile(join(home, "silent"), "");
  await assert.rejects(invoke(inherited), { code: 7, stdout: original, stderr: "" });
  assert.equal(await readFile(join(home, "calls"), "utf8"), "x".repeat(11));
});

test("Git rules follow worktrees, exact branches, repository changes and native output", host, async t => {
  const { home, state, bin, run, git, env } = await sandbox(t);
  const repo = join(home, "one"), linked = join(home, "linked"), clone = join(home, "another");
  await assert.rejects(run(home, "on", "--repo"), /Git repository/);
  await git(home, "init", "-b", "main", repo);
  await git(repo, "-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "--allow-empty", "-m", "initial");
  await git(repo, "worktree", "add", "-b", "task/a", linked);
  await git(home, "clone", repo, clone);
  const sub = join(repo, "nested");
  await mkdir(sub);
  const original = "   Compiling cli_fixture v0.1.0 (/tmp/test)\n    Finished `dev` profile [unoptimized + debuginfo] target(s) in 0.46s\n";
  const reduced = original.slice(original.indexOf("    Finished"));
  await writeFile(join(bin, "cargo"), "#!/bin/sh\nprintf '%s' '" + original + "'\n", { mode: 0o755 });
  // The Actions runner can pass an open FIFO at fd142. As in global-shell.test.ts,
  // establish an ordinary caller, then deliberately attach the extra FD for the decline control.
  const caller = process.platform === "linux" ? `
for path in /proc/$$/fd/[0-9]*; do
  fd=\${path##*/}
  case "$fd" in 0|1|2) continue ;; esac
  if [ -e "$path" ]; then exec {fd}>&-; fi
done
` : "";
  const capture = async (cwd: string, extra = false) => {
    const start = caller + (extra ? "exec 3>&1\n" : "") + 'exec "$@"';
    const result = await exec("/bin/bash", ["-c", start, "caller", join(state, "bin/bash"), "-c", "cargo build"], { cwd, env });
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  assert.equal(await run(sub, "on", "--repo", "--branch"), "on\n");
  assert.equal(await capture(sub), reduced);
  assert.equal(await capture(sub, true), original);
  for (const other of [home, linked, clone]) assert.equal(await capture(other), original);
  await git(repo, "switch", "-c", "main-extra");
  assert.equal(await capture(repo), original);
  assert.equal(await run(repo, "status"), "off\n");
  await git(repo, "switch", "--detach");
  assert.equal(await capture(sub), original);
  await assert.rejects(run(repo, "on", "--branch"), /branch/);
  await assert.rejects(run(repo, "on", "--branch", "task/*"), /branch/);
  await run(repo, "on", "--branch", "task/a");
  assert.equal(await capture(linked), reduced);
  await run(clone, "on", "--repo");
  assert.equal(await capture(clone), reduced);
  await run(repo, "on", "--repo");
  assert.equal(await capture(repo), reduced);
  assert.equal(await capture(linked), reduced);
  await assert.rejects(run(repo, "on"), /before enabling/);
  await run(repo, "off", "--repo");
  assert.equal(await capture(linked), original);
  assert.equal(await capture(clone), reduced);
  await run(home, "off");
  assert.equal(await capture(clone), original);
  await writeFile(join(state, "enabled"), "");
  assert.equal(await capture(clone), original);
  await writeFile(join(state, "enabled"), "{");
  assert.equal(await capture(clone), original);
  assert.equal(JSON.parse(await run(clone, "status", "--json")).active, false);
});

test("preview and removal preserve bytes, modes, symlinks, later edits and unrelated files", host, async t => {
  const { home, state, run } = await sandbox(t);
  const target = join(home, "my dotfiles"), profile = join(home, ".profile"), rc = join(home, ".bashrc");
  const original = Buffer.from([35, 255, 13, 10, 35, 65]);
  await writeFile(target, original);
  await chmod(target, 0o640);
  await symlink(target, profile);
  await run(home, "on");
  await run(home, "on");
  await appendFile(target, "\n# later edits\n");
  const foreign = join(state, "bin/mine");
  await writeFile(foreign, "my file");
  const deployed = await readFile(target);
  assert.match(await run(home, "uninstall", "--dry-run"), /Preview only/);
  assert.equal(await run(home, "status"), "on\n");
  assert.deepEqual(await readFile(target), deployed);
  await run(home, "off");
  await run(home, "uninstall");
  assert.equal(await readlink(profile), target);
  assert.equal((await lstat(target)).mode & 0o777, 0o640);
  assert.deepEqual(await readFile(target), Buffer.concat([original, Buffer.from("\n# later edits\n")]));
  await assert.rejects(lstat(rc), { code: "ENOENT" });
  assert.equal(await readFile(foreign, "utf8"), "my file");
  await run(home, "uninstall");
  assert.deepEqual(await readdir(state), ["bin"]);
});

test("edited or ambiguous installation stops cleanup before any change", host, async t => {
  const { home, state, run } = await sandbox(t);
  await run(home, "on");
  const rc = join(home, ".bashrc"), login = join(home, ".bash_profile");
  const before = await readFile(rc), second = await readFile(login, "utf8");
  await writeFile(login, second.replace("export PATH", "export CUSTOM"));
  await assert.rejects(run(home, "uninstall"), /Modified Lean startup block/);
  assert.deepEqual(await readFile(rc), before);
  assert.equal(await run(home, "status"), "on\n");
  await writeFile(login, second);
  await mkdir(join(state, "install.lock"));
  await assert.rejects(run(home, "uninstall"), /locked/);
  await rm(join(state, "install.lock"), { recursive: true });
  await appendFile(join(state, "bin/bash"), "\n# mine\n");
  await assert.rejects(run(home, "uninstall"), /Modified launcher/);
  assert.deepEqual(await readFile(rc), before);
  await assert.rejects(run(home, "uninstall", "--force"), /Usage/);
});

test("uninstall keeps raw by default, purges both built-in stores on request, and leaves custom data alone", host, async t => {
  const { home, state, run } = await sandbox(t);
  const cache = join(home, ".cache/hugr-lean");
  const stores = ["raw", "gh-actions", "custom"].map(name => new RawStore({ directory: join(cache, name) }));
  const ids = await Promise.all(stores.map(store => store.put("stored original")));
  const other = join(cache, "raw", "unrelated");
  await writeFile(other, "mine");
  await run(home, "on");
  await run(home, "uninstall");
  await assert.rejects(lstat(state), { code: "ENOENT" });
  await run(home, "uninstall", "--purge", "--dry-run");
  for (const [i, store] of stores.entries()) assert.equal(await store.get(ids[i]!), "stored original");
  await run(home, "uninstall", "--purge");
  assert.deepEqual(await readdir(join(cache, "raw")), ["unrelated"]);
  await assert.rejects(lstat(join(cache, "gh-actions")), { code: "ENOENT" });
  assert.equal(await stores[2]!.get(ids[2]!), "stored original");
  await run(home, "uninstall", "--purge");
});

test("Zsh remembers exported ZDOTDIR and does not remove pre-existing empty files", { skip: !supported || !existsSync("/bin/zsh") }, async t => {
  const { home, run, env } = await sandbox(t, "/bin/zsh");
  const dot = join(home, "zsh");
  await mkdir(dot);
  await writeFile(join(dot, ".zlogin"), "");
  env.ZDOTDIR = dot;
  await run(home, "on");
  delete env.ZDOTDIR;
  await run(home, "uninstall");
  assert.deepEqual(await readdir(dot), [".zlogin"]);
  assert.equal(await readFile(join(dot, ".zlogin"), "utf8"), "");
});


test("pre-receipt setup verifies generated files and preserves pre-existing startup bytes", host, async t => {
  const { home, state, run } = await sandbox(t);
  const rc = join(home, ".bashrc");
  await writeFile(rc, "# existing\n");
  await run(home, "on");
  await rm(join(state, "installation.json"));
  await writeFile(join(state, "enabled"), "");
  assert.equal(await run(home, "status"), "on\n");
  await run(home, "uninstall");
  assert.equal(await readFile(rc, "utf8"), "# existing\n");
  await assert.rejects(lstat(state), { code: "ENOENT" });
});
