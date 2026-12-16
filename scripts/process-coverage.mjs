// Opt-in qualification against real local binaries. No external provider or agent plugin.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir, userInfo } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import { runProcess, runScenario } from "./opencode-boundary.mjs";

const [, , prefix, host, option, candidate] = process.argv;
assert.ok(process.argv.length === 4 || (process.argv.length === 6 && option === "--candidate" && isAbsolute(candidate)),
  "Optional: --candidate /absolute/path/to/local/build");
assert.ok(prefix && ["codex", "opencode"].includes(host), "Pass an installed npm prefix and codex or opencode");
const bin = resolve(prefix, "node_modules/.bin");
const binaryPath = candidate ?? host;
const launch = { binary: join(bin, "hugr-lean"), binaryArgs: ["on", "--process", "--", binaryPath] };
const entry = join(bin, "hugr-lean-shell");
const interpreter = candidate && host === "codex" ? userInfo().shell : "/bin/sh";
if (candidate) assert.ok(isAbsolute(interpreter), "Expected an absolute native Unix shell");
const entryArgs = selected => selected ? ["--shell-entry", entry] : [];
const command = "rg -n --no-heading --with-filename --color=never needle example.txt";
const failure = command.replace("example.txt", "missing.txt");
const data = "needle one\nneedle two\nneedle three\nneedle four\n";
const rows = data.trimEnd().split("\n").map((line, i) => (i + 1) + ":" + line + "\n");
const original = rows.map(row => "example.txt:" + row).join("");
const grouped = "example.txt:\n" + rows.join("");
const setup = ({ cwd, env }) => {
  if (candidate) env.HUGR_LEAN_REAL_SHELL = interpreter;
  return writeFile(join(cwd, "example.txt"), data);
};

async function openCode(command, shell, enabled, selected) {
  const result = await runScenario({
    command, shell, setup, runArgs: entryArgs(selected), timeout: 120_000, toolTimeout: 30_000,
    dependencies: null, keep: false, ...(enabled ? launch : { binary: binaryPath }),
  });
  return { output: result.modelResult.content, code: result.tool.state.metadata.exit };
}

async function codex(command, enabled, selected) {
  const root = await mkdtemp(join(tmpdir(), "lean-coverage-"));
  const cwd = join(root, "project");
  const env = { HOME: root, CODEX_HOME: join(root, ".codex"), XDG_CONFIG_HOME: join(root, "config"),
    PATH: process.env.PATH, SHELL: "/bin/sh", CI: "true", LANG: "en_US.UTF-8" };
  let calls = 0, result, error;
  const server = createServer(async (req, res) => {
    if (!req.url.endsWith("/responses")) return res.writeHead(404).end();
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const buf = Buffer.concat(chunks);
      const body = JSON.parse(req.headers["content-encoding"] === "zstd" ? zstdDecompressSync(buf) : buf);
      assert.ok(++calls <= 2 && body.tools.some(t => t.name === "exec_command"));
      if (calls === 2) {
        const outputs = body.input.filter(i => i.type === "function_call_output" && i.call_id === "call_lean");
        assert.equal(outputs.length, 1);
        const match = outputs[0].output.match(/Process exited with code (\d+)\n[\s\S]*?\nOutput:\n([\s\S]*)$/);
        assert.ok(match, "Expected a completed command with exit status and output");
        result = { output: match[2], code: Number(match[1]) };
      }
      const item = calls === 1
        ? { type: "function_call", call_id: "call_lean", id: "fc_lean", name: "exec_command",
            arguments: JSON.stringify({ cmd: command }), status: "completed" }
        : { type: "message", role: "assistant", id: "msg_lean", status: "completed",
            content: [{ type: "output_text", text: "done", annotations: [] }] };
      res.writeHead(200, { "content-type": "text/event-stream" });
      const send = (type, fields) => res.write("event: " + type + "\ndata: " + JSON.stringify({ type, ...fields }) + "\n\n");
      const response = { id: "resp_" + calls, object: "response", created_at: Math.floor(Date.now() / 1000), model: body.model };
      send("response.created", { response: { ...response, status: "in_progress", output: [] } });
      send("response.output_item.added", { output_index: 0, item: { ...item, status: "in_progress" } });
      send("response.output_item.done", { output_index: 0, item });
      send("response.completed", { response: { ...response, status: "completed", output: [item],
        usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } } });
      res.end();
    } catch (cause) { error = cause; res.writeHead(400).end(); }
  });
  try {
    await mkdir(env.CODEX_HOME);
    assert.equal((await runProcess("git", ["init", "-q", cwd], { env })).code, 0);
    await setup({ cwd, env });
    await new Promise((ok, fail) => server.once("error", fail).listen(0, "127.0.0.1", ok));
    await writeFile(join(env.CODEX_HOME, "config.toml"),
      'model_provider="localtest"\nmodel="gpt-5.4"\n[model_providers.localtest]\nname="localtest"\n' +
      'base_url="http://127.0.0.1:' + server.address().port + '/v1"\nwire_api="responses"\nrequires_openai_auth=false\n');
    const { binary, binaryArgs } = enabled ? launch : { binary: binaryPath, binaryArgs: [] };
    const run = await runProcess(binary, [...binaryArgs, "exec", ...entryArgs(selected), "--ephemeral", "--json", "Run the search once and finish."],
      { cwd, env, timeout: 120_000 });
    if (error) throw error;
    assert.equal(run.code, 0, run.stderr);
    assert.equal(calls, 2);
    const items = run.stdout.trim().split("\n").map(line => JSON.parse(line))
      .filter(e => e.type === "item.completed" && e.item.type === "command_execution");
    assert.equal(items.length, 1);
    assert.equal(items[0].item.exit_code, result.code);
    assert.equal(items[0].item.aggregated_output, result.output);
    return result;
  } finally {
    server.close();
    // A host background task can briefly outlive its CLI while the temporary home drains.
    await rm(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 });
  }
}

const run = (cmd, enabled, shell = "/bin/sh", selected = false) => host === "codex"
  ? codex(cmd, enabled, selected) : openCode(cmd, shell, enabled, selected);
const baseline = await run(command, false);
assert.deepEqual(baseline, { output: original, code: 0 });
const failed = await run(failure, false);
assert.equal(failed.code, 2);
assert.match(failed.output, /missing\.txt/);
console.log(host, "baseline", baseline, "failure", failed);
if (candidate) {
  assert.deepEqual(await run(command, true), baseline, "Default path changed without operator opt-in");
  assert.deepEqual(await run(failure, true), failed);
  console.log(host, "candidate without opt-in HOLD", Buffer.byteLength(original), "bytes");
  for (const [probe, expected] of [
    ['printf "%s\\n" "$0"', interpreter + "\n"],
    [command + " | cat", original],
    // OpenCode renders its own placeholder for a successful empty stdout.
    [command + " > /dev/null", host === "opencode" ? "(no output)" : ""],
  ]) {
    const control = await run(probe, false);
    assert.deepEqual(control, { output: expected, code: 0 }, "Invalid native control for " + probe);
    assert.deepEqual(await run(probe, true, "/bin/sh", true), control);
    console.log(host, probe, "preserved", control);
  }
}
const routes = candidate ? [["operator-selected entry", "/bin/sh"]] : host === "codex" ? [["exec_command"]] :
  [["/bin/sh", "/bin/sh"], ["inherited", null], ["explicit generic entry", entry]];
for (const [label, shell] of routes) {
  const view = await run(command, true, shell, Boolean(candidate));
  assert.equal(view.code, 0);
  assert.ok(view.output === grouped || view.output === original, "Unexpected search result");
  if (candidate || label === "inherited" || label === "explicit generic entry") assert.equal(view.output, grouped);
  if (view.output === grouped) {
    const [path, ...matches] = view.output.trimEnd().split("\n");
    assert.equal(matches.map(line => path + line + "\n").join(""), baseline.output);
  }
  assert.deepEqual(await run(failure, true, shell, Boolean(candidate)), failed);
  console.log(host, label, view.output === grouped ? "GROUPED" : "HOLD",
    Buffer.byteLength(original), "->", Buffer.byteLength(view.output), "bytes", view, "failure preserved");
  if (view.output !== grouped) process.exitCode = 2;
}
