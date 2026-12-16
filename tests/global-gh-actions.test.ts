import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runDockerTerminal } from "./docker-terminal-helper.js";
import { linkCliRuntime } from "./cli-build-runtime.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const supported = ["darwin", "linux"].includes(process.platform) && "execve" in process && existsSync("/usr/bin/ruby");
const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const raw = ["linux", "windows", "macos"].map(job => Array.from({ length: 80 }, (_, i) =>
  `${job}\tUNKNOWN STEP\t2026-12-05T12:00:00.000Z ${i === 75 && job === "windows" ? "##[error] build failure" : "exact common matrix payload ".repeat(8)}\n`
).join("")).join("");
const hash = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");
const warning = "native gh warning before logs\n";
const failure = "native gh failed to fetch logs\n";

for (const shell of ["/bin/bash", "/bin/zsh"].filter(existsSync)) {
  test(`one activation preserves argv and native pipes while ${shell} PTY has verified matrix recovery`, { skip: !supported }, async t => {
    const work = await mkdtemp(join(tmpdir(), "hugr-lean-gh-"));
    t.after(() => rm(work, { recursive: true, force: true }));
    const home = join(work, "home"), native = join(work, "native"), build = join(work, "build");
    await Promise.all([mkdir(home), mkdir(native), mkdir(build)]);
    await writeFile(join(build, "package.json"), '{"type":"module"}');
    execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json", "--outDir", build], { cwd: root });
    await linkCliRuntime(build);
    const path = [native, dirname(process.execPath), "/usr/bin", "/bin"].join(":");
    const zsh = shell.endsWith("/zsh");
    const startup = "export PATH=" + quote(path) + "\nstty -echo\n" + (zsh
      ? "unsetopt zle promptsp\nPROMPT_EOL_MARK=''\nPS1=$'\\036LEAN_PROMPT %?\\037'\n"
      : "unset PROMPT_COMMAND\nset +o emacs\nset +o vi\nPS1=$'\\036LEAN_PROMPT ''$?'$'\\037'\n");
    await writeFile(join(home, zsh ? ".zshrc" : ".bash_profile"), startup);
    await writeFile(join(home, ".zshenv"), "skip_global_compinit=1\n");
    await writeFile(join(native, "gh"), `#!${process.execPath}
const { appendFileSync, writeSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync("calls.jsonl", JSON.stringify(args) + "\\n");
if (args.includes("owner/warning")) writeSync(2, ${JSON.stringify(warning)});
writeSync(1, ${JSON.stringify(raw)});
if (args.includes("owner/failure")) { writeSync(2, ${JSON.stringify(failure)}); process.exitCode = 27; }
`, { mode: 0o700 });
    const env = { HOME: home, XDG_CONFIG_HOME: join(work, "config"), SHELL: shell, PATH: path, TERM: "dumb" };
    const base = ["run", "view", "123", "--log", "-R", "owner/project"];
    const command = "gh " + base.join(" ");
    const terminal = (commands: string[]) => runDockerTerminal(shell, work, env, commands)
      .map(result => ({ ...result, output: result.output.replaceAll("\r\n", "\n") }));
    assert.deepEqual(terminal([command]), [{ output: raw, status: 0 }]);
    execFileSync(process.execPath, [join(build, "cli/index.js"), "on"], { cwd: work, env });
    const failed = command.replace("owner/project", "owner/failure");
    const warned = command.replace("owner/project", "owner/warning");
    const job = "gh run view --job=456 --attempt=2 --repo=owner/project --log-failed";
    const commands = [command, command + " | cat", command + " > raw.log", failed, warned,
      "gh run view 123 --job=456 --log", "gh run view --log", "gh run view 123 --json jobs", job,
      "set -o pipefail", failed + " 2> pipe.err | cat"];
    const [view, pipe, file, error, diagnostic, ambiguous, picker, json, jobView, , failedPipe] = terminal(commands);
    assert.equal(view?.status, 0);
    assert.ok(view!.output.length < raw.length);
    assert.ok(Buffer.byteLength(view!.output) <= 16 * 1024);
    const id = /\[full output: hugr-lean recall (gh-actions:[a-f0-9]{32})\]/u.exec(view!.output)?.[1];
    assert.ok(id, view!.output);
    const recalled = execFileSync(process.execPath, [join(build, "cli/index.js"), "recall", id], { cwd: work, env });
    assert.equal(hash(recalled), hash(raw));
    assert.equal(recalled.toString("utf8"), raw);
    assert.deepEqual(pipe, { output: raw, status: 0 });
    assert.deepEqual(file, { output: "", status: 0 });
    assert.equal(await readFile(join(work, "raw.log"), "utf8"), raw);
    assert.deepEqual(error, { output: raw + failure, status: 27 });
    assert.deepEqual(diagnostic, { output: warning + raw, status: 0 });
    assert.deepEqual(ambiguous, { output: raw, status: 0 });
    assert.deepEqual(picker, { output: raw, status: 0 });
    assert.deepEqual(json, { output: raw, status: 0 });
    assert.equal(jobView?.status, 0);
    assert.match(jobView!.output, /hugr-lean recall gh-actions:[a-f0-9]{32}/u);
    // A pipeline has independent stdout/stderr writers: their combined terminal
    // order is not a native guarantee. Verify each stream and pipefail separately.
    assert.deepEqual(failedPipe, { output: raw, status: 27 });
    assert.equal(await readFile(join(work, "pipe.err"), "utf8"), failure);
    // Exercise the installed process route itself: no TTY, separate host pipes.
    // Host-named environment markers must not change admission. Last-stage
    // pipelines, fd duplication and compound commands can share direct sinks.
    const nativeEnv = { ...env, PATH: join(env.XDG_CONFIG_HOME, "hugr-lean", "global", "bin") + ":" + path,
      CODEX_CI: "1", CODEX_THREAD_ID: "synthetic-fixture", CODEX_HOME: join(work, "unused-codex"),
      CLAUDECODE: "1", OPENCODE: "1" };
    const invoke = (script: string) => spawnSync(shell, ["-c", script], {
      cwd: work, env: nativeEnv, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 15_000 });
    const nonterminal = [command, "printf ignored | " + command, command + " >&1",
      command + " < /dev/null", command + "; :", command + " > native.log", failed];
    for (const [index, script] of nonterminal.entries()) {
      const observed = invoke(script);
      assert.ifError(observed.error);
      assert.equal(observed.signal, null);
      assert.equal(observed.status, index === 6 ? 27 : 0);
      assert.equal(observed.stdout, index === 5 ? "" : raw);
      assert.equal(observed.stderr, index === 6 ? failure : "");
    }
    assert.equal(await readFile(join(work, "native.log"), "utf8"), raw);
    const calls = (await readFile(join(work, "calls.jsonl"), "utf8")).trim().split("\n").map(line => JSON.parse(line));
    assert.deepEqual(calls, [base, base, base, base,
      base.map(arg => arg === "owner/project" ? "owner/failure" : arg),
      base.map(arg => arg === "owner/project" ? "owner/warning" : arg),
      ["run", "view", "123", "--job=456", "--log"], ["run", "view", "--log"],
      ["run", "view", "123", "--json", "jobs"], job.split(" ").slice(1),
      base.map(arg => arg === "owner/project" ? "owner/failure" : arg),
      base, base, base, base, base, base,
      base.map(arg => arg === "owner/project" ? "owner/failure" : arg)], "one native invocation per original argv");
  });
}
