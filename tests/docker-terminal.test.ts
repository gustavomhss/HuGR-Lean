import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { dockerContextStartup, literalDockerContext } from "../src/cli/docker-context.js";
import { runDockerTerminal } from "./docker-terminal-helper.js";

const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const supported = ["darwin", "linux"].includes(process.platform);
const shells = ["/bin/bash", "/bin/zsh"].filter(existsSync);

async function hookFixture(t: TestContext, shell: string, before = "", enabled = true) {
  const work = await mkdtemp(join(tmpdir(), "lean-docker-context-"));
  t.after(() => rm(work, { recursive: true, force: true }));
  const user = join(work, "user"), bin = join(work, "bin"), state = join(work, "enabled");
  await Promise.all([mkdir(user), mkdir(bin)]);
  await writeFile(state, "");
  const docker = join(bin, "docker");
  // Observe the shell-to-shim context boundary. Production shims consume this
  // private value before launching Docker; the global-route suite checks that.
  await writeFile(docker, `#!${process.execPath}
process.stdout.write(JSON.stringify({ argv: process.argv.slice(2), parent: process.ppid,
  context: process.env.HUGR_LEAN_DOCKER_CONTEXT ?? null }) + '\\n');
`, { mode: 0o700 });
  const path = [bin, dirname(process.execPath), "/usr/bin", "/bin"].join(":");
  const zsh = shell.endsWith("/zsh");
  const startup = "export PATH=" + quote(path) + "\nstty -echo\n" + (zsh
    ? "unsetopt zle promptsp\nPROMPT_EOL_MARK=''\nPS1=$'\\036LEAN_PROMPT %?\\037'\n"
    : "set +o emacs\nset +o vi\nPS1=$'\\036LEAN_PROMPT ''$?'$'\\037'\n") + before + "\n";
  await writeFile(join(user, ".zshenv"), "skip_global_compinit=1\n");
  await writeFile(join(user, zsh ? ".zshrc" : ".profile"), startup + (enabled ? dockerContextStartup(state, docker) : ""));
  const env = { HOME: user, PATH: path, SHELL: shell, TERM: "xterm-256color", LC_ALL: "C" };
  const run = (commands: string[]) => runDockerTerminal(shell, work, env, commands);
  return { run, work };
}

test("foreground context is bound to the immediate interactive shell and exact command", () => {
  assert.equal(literalDockerContext(`v1:${process.ppid}:docker ps`, ["docker", "ps"]), true);
  assert.equal(literalDockerContext(`v1:${process.ppid}:docker ps -a`, ["docker", "ps", "-a"]), true);
  assert.equal(literalDockerContext(`v1:${process.ppid}:docker ps --all`, ["docker", "ps", "--all"]), true);
  for (const context of [undefined, "", "v1:0:docker ps", `v1:${process.ppid}:docker ps && true`, `v1:${process.ppid}:docker ps -a`]) {
    assert.equal(literalDockerContext(context, ["docker", "ps"]), false);
  }
});

for (const shell of shells) {
  test(`${shell} admits only complete literal input typed at a fresh prompt`, { skip: !supported }, async t => {
    const box = await hookFixture(t, shell);
    const literals = ["docker ps", "docker ps -a", "docker ps --all"];
    const rejected = ["docker ps && true", "docker ps; true", "docker ps | cat", "(docker ps)",
      "if true; then docker ps; fi", "docker ps -q", "docker ps --format '{{json .}}'", "'docker' ps", " docker ps"];
    const commands = [...literals, ...rejected, "docker ps >redirected", "cat redirected", "false", 'printf "%s\\n" "$?"',
      "false | true", 'printf "%s\\n" "${PIPESTATUS[*]-}"'];
    const output = box.run(commands);
    for (const [index, literal] of literals.entries()) {
      const record = JSON.parse(output[index]!.output) as { parent: number; context: string };
      assert.equal(record.context, `v1:${record.parent}:${literal}`, literal);
      assert.equal(output[index]!.status, 0);
    }
    for (const [index, command] of rejected.entries()) {
      assert.equal(JSON.parse(output[index + 3]!.output).context, null, command);
    }
    assert.equal(JSON.parse(await readFile(join(box.work, "redirected"), "utf8")).context, null);
    assert.equal(output.at(-4)!.status, 1, "a prior nonzero exit must survive prompt hooks");
    assert.equal(output.at(-3)!.output, "1\r\n");
    if (shell.endsWith("/bash")) assert.equal(output.at(-1)!.output, "1 0\r\n");
  });
}

test("Bash declines stale history, dynamic prompt changes and incompatible startup DEBUG hooks", { skip: !supported }, async t => {
  const box = await hookFixture(t, "/bin/bash");
  const output = box.run(["HISTCONTROL=ignoredups", "docker ps", "docker ps", "HISTCONTROL=ignorespace", " docker ps",
    "HISTIGNORE='docker ps'", "docker ps", "unset HISTIGNORE HISTCONTROL", "set +o history", "docker ps",
    "set -o history", "docker ps", "PROMPT_COMMAND=':'", "docker ps"]);
  for (const index of [2, 4, 6, 9, 13]) assert.equal(JSON.parse(output[index]!.output).context, null, String(index));
  assert.ok(JSON.parse(output[1]!.output).context);
  assert.ok(JSON.parse(output[11]!.output).context);
  const foreign = await hookFixture(t, "/bin/bash", "trap ':' DEBUG\n");
  const declined = foreign.run(["docker ps", "trap -p DEBUG"]);
  assert.equal(JSON.parse(declined[0]!.output).context, null);
  assert.equal(declined[1]!.output, "trap -- ':' DEBUG\r\n");
});

test("Bash keeps an existing prompt hook's status and receives no private Docker context", { skip: !supported }, async t => {
  const hook = "foreign_prompt() { local previous=$?; printf '%s:%s\\n' \"$previous\" \"${HUGR_LEAN_DOCKER_CONTEXT-unset}\" >>prompt.log; return \"$previous\"; }\nPROMPT_COMMAND=foreign_prompt\n";
  const native = await hookFixture(t, "/bin/bash", hook, false);
  const active = await hookFixture(t, "/bin/bash", hook);
  const commands = ["docker ps", "false", "true", "docker ps && true"];
  native.run(commands);
  active.run(commands);
  assert.equal(await readFile(join(active.work, "prompt.log"), "utf8"), await readFile(join(native.work, "prompt.log"), "utf8"));
});
