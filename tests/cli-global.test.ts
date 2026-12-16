import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, rmdir, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { linkCliRuntime } from "./cli-build-runtime.js";

const exec = promisify(execFile);
const root = fileURLToPath(new URL("..", import.meta.url));
const supported = ["darwin", "linux"].includes(process.platform) && "execve" in process;
const command = "rg -n --no-heading --with-filename --color=never match file-with-many-matches.txt";
const original = "file-with-many-matches.txt:1:match first\nfile-with-many-matches.txt:2:match second\n";
const reduced = "file-with-many-matches.txt:\n1:match first\n2:match second\n";
const diagnostic = "rg: error from filesystem\n";
const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";

// The hosted Linux test process may carry runner descriptors. Close those before
// the ordinary invocation. The FD-3 test then explicitly attaches its own descriptor.
const standardDescriptors = process.platform === "linux" ? `
for lean_descriptor_path in /proc/$$/fd/[0-9]*; do
  lean_descriptor=\${lean_descriptor_path##*/}
  case "$lean_descriptor" in 0|1|2) continue ;; esac
  [ -e "$lean_descriptor_path" ] && exec {lean_descriptor}>&-
done
` : "";

test("global on covers login-shell tools and a TTY, while off and failed or redirected output remain exact", { skip: !supported }, async (t) => {
  const home = await mkdtemp(join(tmpdir(), "hugr-lean global '"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const build = join(home, "build"), fixtures = join(home, "fixtures"), config = join(home, "config");
  await Promise.all([mkdir(build), mkdir(fixtures)]);
  await writeFile(join(build, "package.json"), '{"type":"module"}\n');
  await exec(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", build], { cwd: root });
  await linkCliRuntime(build);
  await writeFile(join(fixtures, "rg"), `#!/bin/sh
if [ "$LEAN_FIXTURE_MODE" = fd ]; then
  if [ -e /dev/fd/0 ]; then printf 'open\\n'; else printf 'closed\\n'; fi
  exit 0
fi
if [ "$LEAN_FIXTURE_MODE" = signal ]; then
  kill -PIPE $$
  printf 'survived\\n'
  exit 0
fi
if [ "$2" = -- ]; then
  if [ -t 1 ]; then printf 'native tty\\n'; else printf 'pipe\\n'; fi
  exit 0
fi
printf '%s' '${original}'
if [ "$LEAN_FIXTURE_FAIL" = yes ]; then
  printf '%s' '${diagnostic}' >&2
  exit 2
fi
if [ "$LEAN_FIXTURE_FAIL" = silent ]; then exit 2; fi
`, { mode: 0o700 });
  const env = { ...process.env, HOME: home, SHELL: "/bin/bash", XDG_CONFIG_HOME: config,
    PATH: fixtures + ":/usr/bin:/bin", LC_ALL: "C", BASH_ENV: undefined, ENV: undefined,
    NODE_OPTIONS: undefined, RIPGREP_CONFIG_PATH: undefined };
  const bin = join(config, "hugr-lean", "global", "bin");
  const activationRoot = join(config, "hugr-lean", "global");
  const existingProfile = `# Existing profile\nexport PATH=${quote(fixtures)}:"$PATH"\n`;
  await writeFile(join(home, ".profile"), existingProfile);
  const cli = (...args: string[]) => exec(process.execPath, [join(build, "cli/index.js"), ...args], { cwd: home, env });
  const login = (invocation: string) => exec("/bin/bash", ["-lc", standardDescriptors + invocation], { cwd: home, env, timeout: 15_000 });
  const terminal = (failure?: "yes" | "silent", script = command) => {
    const invocation = standardDescriptors + script + '; printf "LEAN_TEST_STATUS=%s\\n" "$?"';
    const scripts = process.platform === "darwin"
      ? ["-q", "/dev/null", "/bin/bash", "-lic", invocation]
      : ["-q", "-e", "-c", "/bin/bash -lic " + quote(invocation), "/dev/null"];
    const result = spawnSync("script", scripts, { cwd: home, env: { ...env, LEAN_FIXTURE_FAIL: failure },
      stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", timeout: 12_000 });
    assert.ifError(result.error);
    assert.equal(result.stderr, "");
    assert.equal(result.status, 0);
    const output = result.stdout.replace(/^\^D\x08\x08/, "").replaceAll("\r\n", "\n");
    const footer = `LEAN_TEST_STATUS=${failure ? 2 : 0}\n`;
    assert.ok(output.endsWith(footer), output);
    return output.slice(0, -footer.length);
  };
  const withOptions = (options: string, ...args: string[]) => exec(process.execPath,
    [join(build, "cli/index.js"), ...args], { cwd: home, env: { ...env, NODE_OPTIONS: options } });
  const nodeOption = "--no-warnings";
  assert.deepEqual(await withOptions(nodeOption, "status"), { stdout: "off\n", stderr: "" });
  assert.equal((await cli("status")).stdout, "off\n");
  assert.equal(terminal(), original);
  assert.equal((await login("bash -c '" + command + "'")).stdout, original);
  await writeFile(join(home, ".profile"), existingProfile + "# >>> hugr-lean PATH >>>\n");
  await assert.rejects(cli("on"), /already has a different Hugr Lean PATH block/);
  await assert.rejects(stat(join(home, ".bashrc")), { code: "ENOENT" });
  await assert.rejects(stat(bin), { code: "ENOENT" });
  await writeFile(join(home, ".profile"), existingProfile);
  const lock = join(activationRoot, "install.lock");
  await mkdir(lock);
  await assert.rejects(cli("on"), /setup is locked/);
  await rmdir(lock);
  for (const action of ["on", "status"]) {
    const result = await withOptions(nodeOption, action);
    assert.equal(result.stdout, "on\n");
    assert.match(result.stderr, /NODE_OPTIONS.*rg.*original output.*shell without NODE_OPTIONS/);
    assert.ok(!result.stderr.includes(nodeOption));
  }
  assert.deepEqual(await withOptions("", "status"), { stdout: "on\n", stderr: "" });
  assert.deepEqual(await cli("status"), { stdout: "on\n", stderr: "" });
  assert.equal(terminal(undefined, "NODE_OPTIONS=" + nodeOption + " " + command), original);
  assert.equal(terminal("yes", "NODE_OPTIONS=" + nodeOption + " " + command), original + diagnostic);
  assert.deepEqual(await withOptions(nodeOption, "off"), { stdout: "off\n", stderr: "" });
  assert.equal((await cli("on")).stdout, "on\n");
  assert.equal((await login("command -v rg")).stdout.trim(), join(bin, "rg"));
  assert.equal((await login("bash -c '" + command + "'")).stdout, reduced);
  assert.equal(terminal(), reduced);
  assert.equal(terminal("yes"), original + diagnostic);
  assert.equal(terminal("silent"), original);
  assert.equal(terminal(undefined, "rg -n -- --color=never --with-filename --no-heading"), "native tty\n");
  const terminalLeader = process.platform === "darwin"
    ? ["-q", "/dev/null", join(bin, "rg"), ...command.split(" ").slice(1)]
    : ["-q", "-e", "-c", standardDescriptors + "exec " + quote(join(bin, "rg")) + " " + command.split(" ").slice(1).join(" "), "/dev/null"];
  const leaderResult = spawnSync("script", terminalLeader, { cwd: home, env,
    stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", timeout: 12_000 });
  assert.ifError(leaderResult.error);
  assert.equal(leaderResult.status, 0, leaderResult.stderr);
  assert.equal(leaderResult.stdout.replace(/^\^D\x08\x08/, "").replaceAll("\r\n", "\n"), original);
  assert.equal((await login("LEAN_FIXTURE_MODE=fd rg probe 0<&-")).stdout, "closed\n");
  assert.equal((await login(command + " | cat")).stdout, original);
  assert.equal((await login("bash -c '" + command + " | cat'")).stdout, original);
  await assert.rejects(login("LEAN_FIXTURE_FAIL=yes bash -c '" + command + "'"), { code: 2, stdout: original, stderr: diagnostic });
  await writeFile(join(home, "fd"), "inherited data\n");
  assert.equal((await login(`bash -c 'printf "%s\\n" "$0"; cat <&3' 3<fd`)).stdout, "bash\ninherited data\n");
  const alias = join(home, "aliases");
  await symlink(bin, alias);
  const aliasPrefix = `PATH=${quote(alias)}:"$PATH"; export PATH; `;
  assert.equal((await login(aliasPrefix + "bash -c '" + command + "'")).stdout, reduced);
  const profile = await readFile(join(home, ".profile"));
  assert.ok(profile.toString().startsWith(existingProfile));
  await assert.rejects(stat(join(home, ".bash_profile")), { code: "ENOENT" });
  assert.equal((await cli("on")).stdout, "on\n");
  assert.deepEqual(await readFile(join(home, ".profile")), profile);
  assert.equal((await cli("off")).stdout, "off\n");
  assert.equal((await cli("status")).stdout, "off\n");
  assert.equal((await login("command -v rg")).stdout.trim(), join(bin, "rg"));
  assert.equal(terminal(), original);
  assert.equal((await login("bash -c '" + command + "'")).stdout, original);
  assert.equal((await login(aliasPrefix + "bash -c '" + command + "'")).stdout, original);
  assert.equal((await login(aliasPrefix + "NODE_CHANNEL_FD=bad bash -c 'printf native'")).stdout, "native");
  assert.equal((await login("LEAN_FIXTURE_MODE=fd rg probe 0<&-")).stdout, "closed\n");
  assert.equal((await login("trap '' PIPE; LEAN_FIXTURE_MODE=signal rg probe")).stdout, "survived\n");
  const fixture = join(fixtures, "rg");
  await writeFile(fixture, "printf 'native text fallback\\n'; exit 23\n");
  await assert.rejects(login("rg probe"), { code: 23, stdout: "native text fallback\n", stderr: "" });
  assert.equal((await cli("on")).stdout, "on\n");
  await assert.rejects(login("rg probe"), { code: 23, stdout: "native text fallback\n", stderr: "" });
  await writeFile(fixture, '#!/bin/sh\nprintf "%s" "$1"\n');
  assert.equal((await login(`rg "$(printf '\\377')" | od -An -tx1`)).stdout.trim(), "ff");
  assert.equal((await cli("off")).stdout, "off\n");
  assert.equal((await login(`rg "$(printf '\\377')" | od -An -tx1`)).stdout.trim(), "ff");
  await writeFile(fixture, "#!/nonexistent/hugr-lean-fixture-interpreter\n");
  // The shim's native Bash fallback uses one command line. Keep the control in
  // that same diagnostic context; the descriptor-cleanup prelude adds lines.
  const badNative = await exec("/bin/bash", ["-lc", `PATH=${quote(fixtures + ":/usr/bin:/bin")}; rg probe`],
    { cwd: home, env, timeout: 15_000 }).catch((error: { code: number; stderr: string }) => error);
  const badShim = await login("rg probe").catch((error: { code: number; stderr: string }) => error);
  assert.ok("code" in badNative && "code" in badShim);
  assert.ok(badNative.code === 126 || badNative.code === 127);
  assert.equal(badShim.code, badNative.code);
  assert.equal(badShim.stderr, badNative.stderr);
  await chmod(fixture, 0o600);
  const permissionCheck = `PATH=${quote(bin + ":" + fixtures)}; exec rg probe`;
  await assert.rejects(login(permissionCheck), (error: Error) => (error as Error & { code?: number }).code === 126 && /permission denied/i.test(error.message));
});
