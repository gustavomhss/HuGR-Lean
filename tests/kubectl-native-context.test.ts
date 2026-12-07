import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { dockerContextStartup } from "../src/cli/docker-context.js";
import { kubectlContextStartup, literalKubectlContext } from "../src/cli/kubectl-context.js";
import { dockerBashContextSupported, runDockerTerminal } from "./docker-terminal-helper.js";
import { kubectlNativeArgv } from "./kubectl-native-fixture.js";

const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const supported = ["linux", "darwin"].includes(process.platform);
const shells = supported ? ["/bin/bash", "/bin/zsh"].filter(existsSync) : [];
const command = kubectlNativeArgv.join(" ");

async function fixture(t: TestContext, shell: string, before = "", active = true) {
  const work = await mkdtemp(join(tmpdir(), "lean-kubectl-context-"));
  t.after(() => rm(work, { recursive: true, force: true }));
  const home = join(work, "home"), bin = join(work, "bin"), enabled = join(work, "enabled");
  await Promise.all([mkdir(home), mkdir(bin)]); await writeFile(enabled, "");
  for (const program of ["kubectl", "docker"]) await writeFile(join(bin, program), `#!${process.execPath}
process.stdout.write(JSON.stringify({ argv: process.argv.slice(2), parent: process.ppid,
  context: process.env.HUGR_LEAN_KUBECTL_CONTEXT ?? null,
  docker: process.env.HUGR_LEAN_DOCKER_CONTEXT ?? null }) + '\\n');
`, { mode: 0o700 });
  const path = [bin, dirname(process.execPath), "/usr/bin", "/bin"].join(":"), zsh = shell.endsWith("/zsh");
  const startup = "export PATH=" + quote(path) + "\nstty -echo\n" + (zsh
    ? "unsetopt zle promptsp\nPROMPT_EOL_MARK=''\nPS1=$'\\036LEAN_PROMPT %?\\037'\n"
    : "unset PROMPT_COMMAND\nPS0=\nset +o emacs\nset +o vi\nset -o history\nPS1=$'\\036LEAN_PROMPT ''$?'$'\\037'\n") + before + "\n";
  const docker = dockerContextStartup(enabled, join(bin, "docker"));
  const kubectl = kubectlContextStartup(enabled, join(bin, "kubectl"));
  await writeFile(join(home, ".zshenv"), "skip_global_compinit=1\n");
  await writeFile(join(home, zsh ? ".zshrc" : ".profile"), startup + (active ? docker + kubectl : ""));
  const env = { HOME: home, PATH: path, SHELL: shell, TERM: "xterm-256color", LC_ALL: "C" };
  return { work, bin, run: (commands: string[]) => runDockerTerminal(shell, work, env, commands) };
}

test("the shell context binds the whole literal line, immediate parent and exact received argv", () => {
  assert.equal(literalKubectlContext(`v1:${process.ppid}:${command}`, kubectlNativeArgv), true);
  const quoted = "kubectl get 'pods' -n 'checkout' -l 'app=checkout' -o 'json'";
  assert.equal(literalKubectlContext(`v1:${process.ppid}:${quoted}`, kubectlNativeArgv), true);
  for (const value of [undefined, "", `v1:0:${command}`, `v1:${process.ppid}:${command} | cat`,
    `v1:${process.ppid}:${command} && true`, `v1:${process.ppid}:${command} -w`, `v1:${process.ppid}:${command.replace("checkout", "another")}`]) {
    assert.equal(literalKubectlContext(value, kubectlNativeArgv), false, value);
  }
  assert.equal(literalKubectlContext(`v1:${process.ppid}:${command}`, [...kubectlNativeArgv, "--watch"]), false);
});

for (const shell of shells) {
  test(`${shell} shares one context dispatcher with Docker and refuses compound input`, async t => {
    const box = await fixture(t, shell), qualified = shell.endsWith("/zsh") || dockerBashContextSupported(shell);
    const valid = [command, "kubectl --namespace=checkout get 'po' --selector 'app=checkout' --output=json"];
    const rejected = [command + " && true", command + "; true", command + " | cat", "(" + command + ")",
      command + " 2>&1", "if true; then " + command + "; fi", command + " # comment", " " + command];
    const output = box.run([...valid, "docker ps", ...rejected, command + " >redirected", "cat redirected", command]);
    for (const [index, text] of valid.entries()) {
      const record = JSON.parse(output[index]!.output);
      assert.equal(record.context, qualified ? `v1:${record.parent}:${text}` : null, text);
      assert.equal(record.docker, null);
    }
    const docker = JSON.parse(output[2]!.output);
    assert.equal(docker.docker, qualified ? `v1:${docker.parent}:docker ps` : null);
    assert.equal(docker.context, null);
    for (const [index, text] of rejected.entries()) assert.equal(JSON.parse(output[index + 3]!.output).context, null, text);
    assert.equal(JSON.parse(await readFile(join(box.work, "redirected"), "utf8")).context, null);
    const last = JSON.parse(output.at(-1)!.output);
    assert.equal(last.context, qualified ? `v1:${last.parent}:${command}` : null, "context must recover after a refused line");
  });

  test(`${shell} preserves aliases, functions, statuses and native pipeline state`, async t => {
    const active = await fixture(t, shell), native = await fixture(t, shell, "", false);
    const state = ["false", 'printf "%s\\n" "$?"', "false | true", 'printf "%s\\n" "${PIPESTATUS[*]-}"'];
    assert.deepEqual(active.run(state), native.run(state));
    const alias = active.run(["alias kubectl=" + quote(join(active.bin, "kubectl")), command]);
    assert.equal(JSON.parse(alias[1]!.output).context, null);
    const fn = active.run(["kubectl() { " + quote(join(active.bin, "kubectl")) + ' "$@"; }', command]);
    assert.equal(JSON.parse(fn[1]!.output).context, null);
    const custom = active.run([quote(join(active.bin, "kubectl")) + " " + kubectlNativeArgv.slice(1).join(" ")]);
    assert.equal(JSON.parse(custom[0]!.output).context, null);
  });
}

test("Bash leaves foreign DEBUG hooks and altered prompt authorization native", { skip: !supported || !existsSync("/bin/bash") }, async t => {
  const foreign = await fixture(t, "/bin/bash", "trap ':' DEBUG\n");
  const output = foreign.run([command, "trap -p DEBUG"]);
  assert.equal(JSON.parse(output[0]!.output).context, null);
  assert.equal(output[1]!.output, "trap -- ':' DEBUG\r\n");
  const box = await fixture(t, "/bin/bash");
  const altered = box.run(["HISTCONTROL=ignoredups", command, command, "PROMPT_COMMAND=':'", command]);
  assert.equal(JSON.parse(altered[2]!.output).context, null);
  assert.equal(JSON.parse(altered[4]!.output).context, null);
});
