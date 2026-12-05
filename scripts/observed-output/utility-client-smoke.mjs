#!/usr/bin/env node
// Official client, local deterministic HTTP fixture. No real model/provider calls.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawn, execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { promisify } from "node:util";
import { reconcileTranscript, selectSpans } from "./utility-client-evidence.mjs";

const [binaryArg, outArg] = process.argv.slice(2);
assert(binaryArg && outArg, "Usage: utility-client-smoke.mjs /absolute/opencode /new/output");
const binary = path.resolve(binaryArg), out = path.resolve(outArg);
const binarySHA256 = createHash("sha256").update(await readFile(binary)).digest("hex");
assert.equal(binarySHA256, "2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2");
await mkdir(out);
for (const dir of ["cwd", "config", "config-dir"]) await mkdir(path.join(out, dir));
const prompt = "Return the fixture answer.\n", answer = '{"answer":"OK","limitations":[]}';
const requests = [], spans = [], failures = []; let posts = 0, totalSpans = 0;
const server = createServer(async (req, res) => {
  try {
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    let bytes = Buffer.concat(chunks);
    if (req.headers["content-encoding"] === "gzip") bytes = gunzipSync(bytes);
    const body = JSON.parse(bytes.toString());
    if (req.url === "/v1/traces" || req.url === "/v1/logs") {
      posts++;
      for (const resource of body.resourceSpans ?? []) for (const scope of resource.scopeSpans ?? []) for (const span of scope.spans ?? []) {
        totalSpans++;
        if (span.name?.startsWith("ai.")) spans.push({ ...span,
          attributes: span.attributes.filter(a => !a.key.startsWith("ai.request.headers.") && a.key !== "ai.telemetry.metadata.userId") });
      }
      res.writeHead(200, { "content-type": "application/json" }); res.end("{}"); return;
    }
    assert.equal(req.url, "/v1/chat/completions"); assert.equal(body.model, "boundary");
    requests.push(body); assert.equal(requests.length, 1, "Unexpected extra fixture completion");
    assert.equal(body.temperature, 0); assert.equal(body.max_tokens, 4096);
    assert(!body.tools?.length, "Fixture must not present tools");
    assert.deepEqual(body.messages.filter(m => m.role === "user"), [{ role: "user", content: prompt }]);
    const chunk = (delta, finish_reason = null) => ({ id: "offline-fixture", object: "chat.completion.chunk", created: 1,
      model: "boundary", choices: [{ index: 0, delta, finish_reason }] });
    const done = chunk({}, "stop"); done.usage = { prompt_tokens: 42, completion_tokens: 7, total_tokens: 49 };
    res.writeHead(200, { "content-type": "text/event-stream", connection: "close" });
    res.end(`data: ${JSON.stringify(chunk({ role: "assistant", content: answer }))}\n\ndata: ${JSON.stringify(done)}\n\ndata: [DONE]\n\n`);
  } catch (error) { failures.push(error.message); res.writeHead(500); res.end(JSON.stringify({ error: { message: error.message } })); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`, cwd = path.join(out, "cwd");
const config = {
  model: "utility-fixture/boundary", small_model: "utility-fixture/boundary", enabled_providers: ["utility-fixture"],
  default_agent: "utility-replay", agent: { "utility-replay": { mode: "primary", prompt: "Return the fixture answer.", temperature: 0, permission: { "*": "deny" } } },
  permission: { "*": "deny" }, mcp: {}, plugin: [], instructions: [], share: "disabled", autoupdate: false,
  snapshot: false, compaction: { auto: false, prune: false }, lsp: false, formatter: false, experimental: { openTelemetry: true },
  provider: { "utility-fixture": { npm: "@ai-sdk/openai-compatible", options: { baseURL: base + "/v1", apiKey: "local-fixture-only" },
    models: { boundary: { name: "Offline transport fixture", temperature: true, limit: { context: 128000, output: 4096 } } } } },
};
const env = { ...process.env, PWD: cwd, XDG_CONFIG_HOME: path.join(out, "config"), OPENCODE_CONFIG_DIR: path.join(out, "config-dir"),
  OPENCODE_CONFIG_CONTENT: JSON.stringify(config), OPENCODE_CONFIG: "", OPENCODE_DISABLE_PROJECT_CONFIG: "1",
  OPENCODE_DISABLE_CLAUDE_CODE: "1", OPENCODE_DISABLE_CLAUDE_CODE_PROMPT: "1", OPENCODE_EXPERIMENTAL_NATIVE_LLM: "false",
  OPENCODE_DISABLE_AUTOUPDATE: "1", OPENCODE_DISABLE_AUTOCOMPACT: "1", OPENCODE_DISABLE_DEFAULT_PLUGINS: "true",
  OPENCODE_DISABLE_EXTERNAL_SKILLS: "true", OPENCODE_EXPERIMENTAL_OUTPUT_TOKEN_MAX: "4096",
  OTEL_EXPORTER_OTLP_ENDPOINT: base, OTEL_EXPORTER_OTLP_HEADERS: "", OTEL_RESOURCE_ATTRIBUTES: "",
  OTEL_BSP_MAX_EXPORT_BATCH_SIZE: "512", OTEL_BSP_MAX_QUEUE_SIZE: "65536", OTEL_BSP_SCHEDULE_DELAY: "1",
  OTEL_TRACES_SAMPLER: "always_on", OTEL_ATTRIBUTE_COUNT_LIMIT: "512", OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT: "1048576" };
const args = ["run", "--format", "json", "--thinking", "--model", "utility-fixture/boundary", "--agent", "utility-replay",
  "--title", "Utility observer fixture", "--dir", cwd];
await writeFile(path.join(out, "config.json"), JSON.stringify(config, null, 2) + "\n");
const child = spawn(binary, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"], detached: true });
const stdout = [], stderr = [];
child.stdout.on("data", chunk => stdout.push(chunk)); child.stderr.on("data", chunk => stderr.push(chunk));
child.stdin.on("error", error => failures.push(error.message)); child.stdin.end(prompt);
let killed;
const timer = setTimeout(() => { try { process.kill(-child.pid, "SIGTERM"); } catch {}
  killed = setTimeout(() => { try { process.kill(-child.pid, "SIGKILL"); } catch {} }, 5000); }, 60000);
const result = await new Promise(resolve => {
  child.once("error", error => resolve({ code: null, signal: null, error: error.message }));
  child.once("close", (code, signal) => resolve({ code, signal }));
});
clearTimeout(timer); clearTimeout(killed);
// Allow already-received local HTTP exports to finish; an exited client cannot emit missing spans.
await new Promise(resolve => setTimeout(resolve, 200));
server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
const attrs = span => Object.fromEntries(span.attributes.map(a => [a.key, Object.values(a.value)[0]]));
const leaves = spans.filter(s => s.name === "ai.streamText.doStream"), roots = spans.filter(s => s.name === "ai.streamText");
await writeFile(path.join(out, "stdout.jsonl"), Buffer.concat(stdout)); await writeFile(path.join(out, "stderr.txt"), Buffer.concat(stderr));
await writeFile(path.join(out, "requests.json"), JSON.stringify(requests, null, 2) + "\n");
await writeFile(path.join(out, "model-spans.json"), JSON.stringify(spans, null, 2) + "\n");
const report = { scope: "local deterministic fixture only; no real provider or utility result", binarySHA256,
  result, requests: requests.length, telemetryPosts: posts, totalSpans, modelSpans: spans.length, failures,
  syntheticUsage: { input: 42, output: 7, total: 49 }, omittedTelemetry: "non-model spans/logs/resources, request headers and userId" };
await writeFile(path.join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
assert.equal(result.code, 0); assert.equal(result.signal, null); assert.deepEqual(failures, []);
assert.equal(requests.length, 1); assert.equal(leaves.length, 1); assert.equal(roots.length, 1);
const leaf = leaves[0], root = roots[0], values = attrs(leaf);
assert.equal(leaf.traceId, root.traceId); assert.equal(leaf.parentSpanId, root.spanId);
for (const span of [leaf, root]) {
  assert(BigInt(span.endTimeUnixNano) >= BigInt(span.startTimeUnixNano)); assert.notEqual(span.status?.code, 2);
  assert.equal(span.droppedAttributesCount ?? 0, 0); assert.equal(span.droppedEventsCount ?? 0, 0); assert.equal(span.droppedLinksCount ?? 0, 0);
}
assert.equal(values["ai.usage.inputTokens"], 42); assert.equal(values["ai.usage.outputTokens"], 7); assert.equal(values["ai.usage.totalTokens"], 49);
assert.equal(values["ai.settings.temperature"], 0); assert.equal(values["ai.response.text"], answer); assert.equal(values["ai.response.finishReason"], "stop");
const messages = JSON.parse(values["ai.prompt.messages"]);
assert.deepEqual(messages.filter(m => m.role === "user"), [{ role: "user", content: [{ type: "text", text: prompt }] }]);
assert(messages[0].content.includes(`Working directory: ${cwd}`));
const events = Buffer.concat(stdout).toString().trim().split("\n").map(JSON.parse);
assert(events.every(event => event.sessionID === values["session.id"]));
assert.equal(events.filter(e => e.type === "text").map(e => e.part.text).join(""), answer);
// Export the already completed fixture session; this command performs no inference.
const exportedRun = await promisify(execFile)(binary, ["export", values["session.id"]], {
  cwd, env: { ...env, OPENCODE_CONFIG_CONTENT: JSON.stringify({ ...config, experimental: { openTelemetry: false } }) },
  timeout: 30000, maxBuffer: 4 * 1024 * 1024,
});
await writeFile(path.join(out, "session.json"), exportedRun.stdout);
await writeFile(path.join(out, "export.stderr"), exportedRun.stderr);
const exported = JSON.parse(exportedRun.stdout);
assert.equal(exported.info.id, values["session.id"]); assert.equal(exported.info.directory, cwd);
const selected = selectSpans({ resourceSpans: [{ scopeSpans: [{ spans }] }] });
const transcript = reconcileTranscript({ events, exported, spans: selected });
assert.deepEqual(transcript.problems, []); assert.deepEqual(transcript.accountingProblems, []);
assert.equal(transcript.answer, answer);
report.transcript = "complete CLI/export/SDK inventories and answer matched";
report.readOnlyExport = true;
await writeFile(path.join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ status: "passed", scope: report.scope, requests: 1, completeModelSpans: 2, syntheticUsage: report.syntheticUsage }));
