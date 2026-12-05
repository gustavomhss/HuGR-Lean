#!/usr/bin/env node
// Official client and shared observer; deterministic local fixture, no real model.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { CLIENT, MODEL, OPENROUTER_BODY, clientConfig, clientEnvironment, observeNativeSession } from "./utility-client.mjs";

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
const responseModel = "offline-fixture-response", responseProvider = "Offline fixture provider";
const requests = [], failures = [];
const server = createServer(async (req, res) => {
  try {
    assert.equal(req.method, "POST"); assert.equal(req.url, "/v1/chat/completions");
    const chunks = []; let size = 0;
    for await (const chunk of req) { size += chunk.length; assert(size <= 1024 * 1024); chunks.push(chunk); }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    requests.push(body); assert.equal(requests.length, 1, "Unexpected extra fixture completion");
    assert.equal(body.model, MODEL.modelID); assert.equal(body.temperature, 0); assert.equal(body.max_tokens, 4096);
    assert.deepEqual(body.provider, OPENROUTER_BODY.provider); assert.deepEqual(body.reasoning, OPENROUTER_BODY.reasoning);
    assert.deepEqual(body.usage, { include: true }); assert.equal(body.stream, true);
    assert.equal(body.models, undefined); assert.equal(body.route, undefined);
    assert(!body.tools?.length, "Fixture must not present tools");
    assert.deepEqual(body.messages.filter(m => m.role === "user"), [{ role: "user", content: prompt }]);
    const chunk = (delta, finish_reason = null) => ({ id: "offline-fixture", object: "chat.completion.chunk", created: 1,
      model: responseModel, provider: responseProvider, choices: [{ index: 0, delta, finish_reason }] });
    const done = chunk({}, "stop"); done.usage = { prompt_tokens: 42, completion_tokens: 7, total_tokens: 49, cost: 0,
      prompt_tokens_details: { cached_tokens: 12 }, completion_tokens_details: { reasoning_tokens: 2 } };
    res.writeHead(200, { "content-type": "text/event-stream", connection: "close" });
    res.end("data: " + JSON.stringify(chunk({ role: "assistant", content: answer })) +
      "\n\ndata: " + JSON.stringify(done) + "\n\ndata: [DONE]\n\n");
  } catch (error) {
    failures.push(error.message); res.writeHead(500); res.end(JSON.stringify({ error: { message: error.message } }));
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port, cwd = path.join(out, "cwd");
// The selected model's native transforms and bundled OpenRouter SDK run unchanged.
// Only this named deterministic fixture substitutes a loopback endpoint/key.
const config = { ...clientConfig(system), small_model: MODEL.native, lsp: false, formatter: false,
  provider: { openrouter: { options: { baseURL: base + "/v1", apiKey: "local-fixture-only", extraBody: structuredClone(OPENROUTER_BODY) } } } };
await mkdir(path.join(out, "config/opencode"));
const env = clientEnvironment(out, config);
await save("config.json", JSON.stringify(config, null, 2) + "\n");
let observed, error;
try {
  observed = await observeNativeSession({ opencode: binary, cwd, env, user: prompt, system,
    model: MODEL.native, title: "Utility OpenRouter observer fixture", timeout: 60000, save,
    expectedResponseModel: responseModel, expectedResponseProvider: responseProvider, allowedResponseModels: [responseModel] });
} catch (failure) { error = failure.message; }
finally {
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
}
await save("requests.json", JSON.stringify(requests, null, 2) + "\n");
const report = { scope: "local deterministic fixture only; no real provider or utility result", binarySHA256,
  adapter: MODEL.sdk, requestedModel: MODEL.modelID, syntheticResponseModel: responseModel, syntheticResponseProvider: responseProvider,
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
assert.equal(observed.analysis.attempts[0].responseModel, responseModel); assert.equal(observed.analysis.attempts[0].responseProvider, responseProvider);
assert.equal(observed.analysis.attempts[0].reportedCost, 0);
assert.deepEqual(observed.analysis.attempts[0].usage.providerMetadata.usage, { promptTokens: 42, completionTokens: 7, totalTokens: 49, cost: 0,
  promptTokensDetails: { cachedTokens: 12 }, completionTokensDetails: { reasoningTokens: 2 } });
const spans = JSON.parse(await readFile(path.join(out, "sdk-spans.json"), "utf8"));
assert(spans.filter(span => span.name === "ai.streamText.doStream").every(span => span.attributes["ai.model.provider"] === "openrouter.chat"));
assert.equal(observed.analysis.answer, answer);
console.log(JSON.stringify({ status: "passed", scope: report.scope, requests: 1,
  observedModelCalls: observed.analysis.observedModelCalls, syntheticUsage: report.syntheticUsage }));
