#!/usr/bin/env node
// Official client and shared observer; deterministic local fixture, no real model.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { CLIENT, ENVIRONMENT, observeNativeSession } from "./utility-client.mjs";

const [binaryArg, outArg] = process.argv.slice(2);
assert(binaryArg && outArg, "Usage: utility-client-smoke.mjs /absolute/opencode /new/output");
const binary = path.resolve(binaryArg), out = path.resolve(outArg);
const binarySHA256 = createHash("sha256").update(await readFile(binary)).digest("hex");
assert.equal(binarySHA256, CLIENT.binarySHA256);
await mkdir(out);
for (const dir of ["cwd", "config", "config-dir"]) await mkdir(path.join(out, dir));
const save = async (name, bytes) => {
  assert(!path.isAbsolute(name) && !name.split(/[\\/]/).includes(".."));
  const file = path.join(out, name); await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes, { flag: "wx", mode: 0o444 });
};
const prompt = "Return the fixture answer.\n", system = "Return the fixture answer.";
const answer = '{"answer":"OK","limitations":[]}';
const requests = [], failures = [];
const server = createServer(async (req, res) => {
  try {
    assert.equal(req.method, "POST"); assert.equal(req.url, "/v1/chat/completions");
    const chunks = []; let size = 0;
    for await (const chunk of req) { size += chunk.length; assert(size <= 1024 * 1024); chunks.push(chunk); }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    requests.push(body); assert.equal(requests.length, 1, "Unexpected extra fixture completion");
    assert.equal(body.model, "boundary"); assert.equal(body.temperature, 0); assert.equal(body.max_tokens, 4096);
    assert(!body.tools?.length, "Fixture must not present tools");
    assert.deepEqual(body.messages.filter(m => m.role === "user"), [{ role: "user", content: prompt }]);
    const chunk = (delta, finish_reason = null) => ({ id: "offline-fixture", object: "chat.completion.chunk", created: 1,
      model: "boundary", choices: [{ index: 0, delta, finish_reason }] });
    const done = chunk({}, "stop"); done.usage = { prompt_tokens: 42, completion_tokens: 7, total_tokens: 49 };
    res.writeHead(200, { "content-type": "text/event-stream", connection: "close" });
    res.end("data: " + JSON.stringify(chunk({ role: "assistant", content: answer })) +
      "\n\ndata: " + JSON.stringify(done) + "\n\ndata: [DONE]\n\n");
  } catch (error) {
    failures.push(error.message); res.writeHead(500); res.end(JSON.stringify({ error: { message: error.message } }));
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port, cwd = path.join(out, "cwd");
const config = {
  model: "utility-fixture/boundary", small_model: "utility-fixture/boundary", enabled_providers: ["utility-fixture"],
  default_agent: "utility-replay", agent: { "utility-replay": { mode: "primary", prompt: system, temperature: 0, permission: { "*": "deny" } } },
  permission: { "*": "deny" }, mcp: {}, plugin: [], instructions: [], share: "disabled", autoupdate: false,
  snapshot: false, compaction: { auto: false, prune: false }, lsp: false, formatter: false, experimental: { openTelemetry: true },
  provider: { "utility-fixture": { npm: "@ai-sdk/openai-compatible", options: { baseURL: base + "/v1", apiKey: "local-fixture-only" },
    models: { boundary: { name: "Offline transport fixture", temperature: true, limit: { context: 128000, output: 4096 } } } } },
};
const env = { ...process.env };
for (const key of Object.keys(env)) if (key.startsWith("OTEL_") || key.startsWith("OPENCODE_EXPERIMENTAL_")) delete env[key];
for (const key of ["OPENCODE_CONFIG", "OPENCODE_MODELS_URL", "OPENCODE_MODELS_PATH", "OPENCODE_PLUGIN_META_FILE", "OPENCODE_WORKSPACE_ID"]) delete env[key];
Object.assign(env, ENVIRONMENT, { PWD: cwd, XDG_CONFIG_HOME: path.join(out, "config"),
  OPENCODE_CONFIG_DIR: path.join(out, "config-dir"), OPENCODE_CONFIG_CONTENT: JSON.stringify(config) });
await save("config.json", JSON.stringify(config, null, 2) + "\n");
let observed, error;
try {
  observed = await observeNativeSession({ opencode: binary, cwd, env, user: prompt, system,
    model: "utility-fixture/boundary", title: "Utility observer fixture", timeout: 60000, save });
} catch (failure) { error = failure.message; }
finally {
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
}
await save("requests.json", JSON.stringify(requests, null, 2) + "\n");
const report = { scope: "local deterministic fixture only; no real provider or utility result", binarySHA256,
  requests: requests.length, failures, error, observed,
  syntheticUsage: { input: 42, output: 7, total: 49 },
  observation: "official native server events and independent SDK spans; CLI output is literal, never reconstructed" };
await save("report.json", JSON.stringify(report, null, 2) + "\n");
assert.equal(error, undefined); assert.deepEqual(failures, []); assert.equal(requests.length, 1);
assert.equal(observed?.error, undefined); assert.equal(observed?.attempted, true);
assert.equal(observed?.execution?.exitCode, 0); assert.equal(observed?.execution?.signal, null);
assert.equal(observed?.analysis?.structuralSuccess, true, JSON.stringify(observed?.analysis?.problems));
assert.equal(observed.analysis.observedModelCalls, 1); assert.equal(observed.analysis.usage.primaryTokens, 49);
assert.equal(observed.analysis.attempts[0].usage.inputTokens, 42); assert.equal(observed.analysis.attempts[0].usage.outputTokens, 7);
assert.equal(observed.analysis.answer, answer);
console.log(JSON.stringify({ status: "passed", scope: report.scope, requests: 1,
  observedModelCalls: observed.analysis.observedModelCalls, syntheticUsage: report.syntheticUsage }));
