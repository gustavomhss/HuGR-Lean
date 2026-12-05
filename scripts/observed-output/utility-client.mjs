#!/usr/bin/env node
// Offline preparation by default. Only --run starts the real native client.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile, lstat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { selectSpans, uniqueSpans, accessBlock, parseEvents, analyze, summarize } from "./utility-client-evidence.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
export const SOURCE_MANIFEST = "e731d61208ec3944474e78747a030dc4d54def7f2d84b722053bd8d9f20b7f0d";
export const CLIENT = { version: "1.18.17", source: "02546dfc2e4515a4f90aaf9ceb3890df2ac2b479",
  binarySHA256: "2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2" };
export const MODEL_METADATA_SHA256 = "2b16a69f18f6dc54b793f64ba4dc9ede1f55187ae3712ccf5b88deba3c76e929";
const DEADLINE = 300000, LIMIT = 16 * 1024 * 1024;
const json = x => JSON.stringify(x, null, 2) + "\n";
const hash = x => createHash("sha256").update(x).digest("hex");
const safe = name => { assert(typeof name === "string" && name && !path.isAbsolute(name) && !name.split(/[\\/]/).includes("..")); return name; };
async function put(root, name, bytes) {
  const file = path.join(root, safe(name)); await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes, { flag: "wx", mode: 0o444 });
  return { file: name, bytes: Buffer.byteLength(bytes), sha256: hash(bytes) };
}
async function verified(root, artifact) {
  const name = path.join(root, safe(artifact.file)); assert((await lstat(name)).isFile(), "Expected regular frozen file");
  const bytes = await readFile(name); assert.equal(bytes.length, artifact.bytes); assert.equal(hash(bytes), artifact.sha256, `Changed frozen artifact ${artifact.file}`); return bytes;
}
export function clientConfig(system) {
  return { model: "opencode/big-pickle", enabled_providers: ["opencode"], default_agent: "utility-replay",
    agent: { "utility-replay": { mode: "primary", model: "opencode/big-pickle", prompt: system, temperature: 0, permission: { "*": "deny" } } },
    permission: { "*": "deny" }, mcp: {}, plugin: [], instructions: [], share: "disabled", autoupdate: false,
    snapshot: false, compaction: { auto: false, prune: false }, experimental: { openTelemetry: true } };
}
export const ENVIRONMENT = {
  OPENCODE_DISABLE_PROJECT_CONFIG: "true", OPENCODE_DISABLE_CLAUDE_CODE: "true", OPENCODE_DISABLE_CLAUDE_CODE_PROMPT: "true",
  OPENCODE_DISABLE_EXTERNAL_SKILLS: "true", OPENCODE_DISABLE_DEFAULT_PLUGINS: "true", OPENCODE_DISABLE_AUTOUPDATE: "true",
  OPENCODE_DISABLE_MODELS_FETCH: "true",
  OPENCODE_DISABLE_AUTOCOMPACT: "true", OPENCODE_DISABLE_PRUNE: "true", OPENCODE_AUTO_SHARE: "false",
  OPENCODE_EXPERIMENTAL: "false", OPENCODE_EXPERIMENTAL_NATIVE_LLM: "false", OPENCODE_EXPERIMENTAL_OUTPUT_TOKEN_MAX: "4096",
  OPENCODE_PERMISSION: '{"*":"deny"}', OTEL_TRACES_SAMPLER: "always_on", OTEL_ATTRIBUTE_COUNT_LIMIT: "512",
  OTEL_SPAN_ATTRIBUTE_COUNT_LIMIT: "512", OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT: "1048576", OTEL_SPAN_ATTRIBUTE_VALUE_LENGTH_LIMIT: "1048576",
  OTEL_BSP_MAX_EXPORT_BATCH_SIZE: "512", OTEL_BSP_MAX_QUEUE_SIZE: "65536", OTEL_BSP_SCHEDULE_DELAY: "1", OTEL_BSP_EXPORT_TIMEOUT: "3000",
  OTEL_EXPORTER_OTLP_HEADERS: "", OTEL_RESOURCE_ATTRIBUTES: "",
};
export const ARGV = ["run", "--format", "json", "--thinking", "--model", "opencode/big-pickle", "--agent", "utility-replay", "--title", "Utility replay", "--dir", "{neutral-cwd}"];
export async function prepare({ bundle, out }) {
  bundle = path.resolve(bundle); out = path.resolve(out);
  const raw = await readFile(path.join(bundle, "manifest.json")); assert.equal(hash(raw), SOURCE_MANIFEST, "Use the reviewed CI155 bundle");
  const source = JSON.parse(raw); assert.equal(source.sessions.length, 34); assert.equal(source.cells.length, 40);
  assert.equal(source.nativeHost.binarySHA256, CLIENT.binarySHA256);
  const files = [], seen = new Set(); await mkdir(out);
  const save = async (name, bytes) => { const file = await put(out, name, bytes); files.push(file); return file; };
  await save("historical/manifest.json", raw);
  for (const item of source.files) { assert(!seen.has(item.file), "Duplicate frozen file"); seen.add(item.file); await save("historical/" + safe(item.file), await verified(bundle, item)); }
  const sessions = []; let system;
  for (const session of source.sessions) {
    const request = JSON.parse(await verified(bundle, session.request));
    assert.equal(request.model, "big-pickle"); assert.equal(request.temperature, 0); assert.equal(request.max_tokens, 4096);
    assert.equal(request.messages.length, 2); assert.equal(request.messages[0].role, "system"); assert.equal(request.messages[1].role, "user");
    system ??= request.messages[0].content; assert.equal(request.messages[0].content, system); assert.equal(typeof system, "string");
    const prompt = await save(`prompts/${safe(session.id)}.txt`, request.messages[1].content);
    sessions.push({ ...session, prompt });
  }
  const config = await save("client-config.json", json(clientConfig(system)));
  const modelBytes = await readFile(path.join(ROOT, "docs/plans/observed-output/client-model.json")); assert.equal(hash(modelBytes), MODEL_METADATA_SHA256);
  const nativeModel = await save("client-model.json", modelBytes);
  await save("CLIENT-UTILITY-PROTOCOL.md", await readFile(path.join(ROOT, "docs/plans/observed-output/CLIENT-UTILITY-PROTOCOL.md")));
  for (const name of ["utility-client.mjs", "utility-client-evidence.mjs"]) await save("harness/" + name, await readFile(path.join(HERE, name)));
  const manifest = { protocol: 2, sourceManifestSHA256: SOURCE_MANIFEST, preparedAt: new Date().toISOString(), client: CLIENT,
    model: source.model, nativeModel, candidate: source.candidate, system, config, environment: ENVIRONMENT, argv: ARGV,
    cap: { milliseconds: DEADLINE, followupToolCalls: 0, nativeRetries: "unchanged pinned host policy; every attempt counts" },
    cases: source.cases, sessions, cells: source.cells, grading: "agent semantic grading, not human; original critical criteria unchanged",
    observation: "SDK prompts and SDK-observed usage after compatible adapter, before OpenCode normalization; not raw HTTP/SSE", files };
  await put(out, "manifest.json", json(manifest)); await put(out, "manifest.sha256", hash(json(manifest)) + "\n");
  await put(out, "report.json", json({ status: "prepared; no client or provider executed", sessions: 34, cells: 40, primaryTokens: null, promotion: "blocked" }));
  return manifest;
}
export async function receiver(onAccessBlock = () => {}) {
  const spans = [], errors = [], accessBlocks = []; let bytes = 0, closing;
  const recordBlock = block => { if (block && !accessBlocks.includes(block)) { accessBlocks.push(block); onAccessBlock(block); } };
  const server = createServer(async (req, res) => {
    if (req.method !== "POST" || !["/v1/traces", "/v1/logs"].includes(req.url)) { res.writeHead(404).end(); return; }
    try {
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; assert(size <= LIMIT, "OTLP request too large"); chunks.push(chunk); }
      if (req.url === "/v1/traces") {
        assert(/^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? ""), "Expected JSON OTLP exporter");
        bytes += size; assert(bytes <= LIMIT * 4, "OTLP session limit exhausted");
        const added = selectSpans(JSON.parse(Buffer.concat(chunks).toString("utf8"))); spans.push(...added);
        for (const span of added) for (const event of span.events) recordBlock(event.accessBlock);
      } else {
        const logs = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        for (const resource of logs.resourceLogs ?? []) for (const scope of resource.scopeLogs ?? []) for (const log of scope.logRecords ?? []) recordBlock(accessBlock(json(log.body ?? {})));
      }
      res.writeHead(200, { "Content-Type": "application/json" }).end("{}");
    } catch (e) { errors.push(e.message); res.writeHead(400).end(); }
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  return { spans, errors, accessBlocks, endpoint: `http://127.0.0.1:${server.address().port}`,
    close: () => closing ??= new Promise(resolve => server.close(resolve)) };
}
export async function execute(binary, argv, { cwd, env, input = "", timeout = DEADLINE, signal }) {
  const started = performance.now(); let timedOut = false, truncated = false, failure, killTimer;
  if (signal?.aborted) return { spawned: false, exitCode: null, signal: "ABORTED", stdout: "", stderr: "", timedOut: false, truncated: false, elapsedMilliseconds: 0 };
  const child = spawn(binary, argv, { cwd, env, stdio: ["pipe", "pipe", "pipe"], detached: process.platform !== "win32" });
  const chunks = [[], []], sizes = [0, 0];
  const kill = () => {
    const send = s => { try { process.kill(process.platform === "win32" ? child.pid : -child.pid, s); } catch {} };
    send("SIGTERM"); killTimer ??= setTimeout(() => send("SIGKILL"), 1500);
  };
  const timer = setTimeout(() => { timedOut = true; kill(); }, timeout);
  signal?.addEventListener("abort", kill, { once: true });
  for (const [i, stream] of [child.stdout, child.stderr].entries()) stream.on("data", data => {
    sizes[i] += data.length; if (sizes[i] <= LIMIT) chunks[i].push(data); else { truncated = true; kill(); }
  });
  child.stdin.on("error", e => { if (e.code !== "EPIPE") failure = e.message; }); child.stdin.end(input);
  const result = await new Promise(resolve => {
    child.once("error", e => { failure = e.message; });
    child.once("close", (exitCode, exitSignal) => resolve({ exitCode, signal: exitSignal }));
  });
  clearTimeout(timer); clearTimeout(killTimer); signal?.removeEventListener("abort", kill);
  return { ...result, spawned: Number.isInteger(child.pid), stdout: Buffer.concat(chunks[0]).toString("utf8"), stderr: Buffer.concat(chunks[1]).toString("utf8"),
    timedOut, truncated, failure, elapsedMilliseconds: performance.now() - started };
}
function environment(root, config, endpoint = "") {
  const env = { ...process.env };
  // Isolate instructions/configuration, never rotate native credentials or the data identity.
  for (const key of Object.keys(env)) if (key.startsWith("OTEL_") || key.startsWith("OPENCODE_EXPERIMENTAL_")) delete env[key];
  for (const key of ["OPENCODE_CONFIG", "OPENCODE_CONFIG_CONTENT", "OPENCODE_CONFIG_DIR", "OPENCODE_MODELS_URL", "OPENCODE_MODELS_PATH", "OPENCODE_PLUGIN_META_FILE", "OPENCODE_WORKSPACE_ID"]) delete env[key];
  assert(!env.OPENCODE_CLIENT || env.OPENCODE_CLIENT === "cli", "Use the native CLI identity");
  return { ...env, ...ENVIRONMENT, PWD: path.join(root, "cwd"), XDG_CONFIG_HOME: path.join(root, "config"), OPENCODE_CONFIG_DIR: path.join(root, "config/opencode"),
    OPENCODE_CONFIG_CONTENT: json(config), OTEL_EXPORTER_OTLP_ENDPOINT: endpoint };
}
export function validateConfiguration(actual, agent, expected) {
  for (const key of ["model", "enabled_providers", "default_agent", "permission", "mcp", "plugin", "instructions", "share", "autoupdate", "snapshot", "compaction", "experimental"])
    assert.deepEqual(actual[key], expected[key], `Unexpected effective configuration: ${key}`);
  assert(!actual.provider || Object.keys(actual.provider).length === 0, "Unexpected provider override");
  const resolved = { ...actual.agent?.["utility-replay"] }; assert(Object.keys(resolved.options ?? {}).length === 0, "Unexpected agent options"); delete resolved.options;
  assert.deepEqual(resolved, expected.agent["utility-replay"]);
  assert.equal(agent.name, "utility-replay"); assert.equal(agent.mode, "primary"); assert.equal(agent.prompt, expected.agent["utility-replay"].prompt);
  assert.equal(agent.temperature, 0); assert.deepEqual(agent.model, { providerID: "opencode", modelID: "big-pickle" });
  assert(agent.tools && Object.values(agent.tools).every(v => v === false), "Resolved agent exposes tools");
}
export function validateModel(stdout, expected) {
  const entries = [...stdout.matchAll(/^opencode\/big-pickle\r?\n(\{[\s\S]*?^\})/gm)];
  assert.equal(entries.length, 1, "Missing or ambiguous native model metadata");
  const actual = JSON.parse(entries[0][1]); assert.deepEqual(actual, expected, "Native model metadata changed"); return actual;
}
export async function run({ bundle, out, opencode }) {
  assert.equal(process.platform, "linux", "This client qualification is pinned to Linux");
  bundle = path.resolve(bundle); out = path.resolve(out); opencode = path.resolve(opencode);
  const raw = await readFile(path.join(bundle, "manifest.json")); assert.equal(hash(raw), (await readFile(path.join(bundle, "manifest.sha256"), "utf8")).trim());
  const manifest = JSON.parse(raw); assert.equal(manifest.protocol, 2); assert.equal(manifest.sourceManifestSHA256, SOURCE_MANIFEST);
  assert.deepEqual(manifest.client, CLIENT); assert.deepEqual(manifest.argv, ARGV); assert.deepEqual(manifest.environment, ENVIRONMENT);
  for (const item of manifest.files) await verified(bundle, item);
  const historical = await readFile(path.join(bundle, "historical/manifest.json")); assert.equal(hash(historical), SOURCE_MANIFEST);
  const source = JSON.parse(historical); assert.deepEqual(manifest.cells, source.cells); assert.deepEqual(manifest.cases, source.cases);
  assert.deepEqual(manifest.sessions.map(({ prompt, ...rest }) => rest), source.sessions);
  for (const item of manifest.sessions) {
    const original = JSON.parse(await verified(path.join(bundle, "historical"), item.request));
    assert.equal((await verified(bundle, item.prompt)).toString("utf8"), original.messages[1].content);
    assert.equal(manifest.system, original.messages[0].content);
  }
  for (const name of ["utility-client.mjs", "utility-client-evidence.mjs"]) assert.equal(hash(await readFile(path.join(HERE, name))), manifest.files.find(f => f.file === "harness/" + name)?.sha256, "Run the frozen harness");
  assert.equal(hash(await readFile(opencode)), CLIENT.binarySHA256, "Native client binary differs");
  const config = JSON.parse(await verified(bundle, manifest.config)); assert.deepEqual(config, clientConfig(manifest.system));
  const modelBytes = await verified(bundle, manifest.nativeModel); assert.equal(hash(modelBytes), MODEL_METADATA_SHA256);
  const model = JSON.parse(modelBytes);
  await mkdir(out); const runtime = path.join(out, "runtime"), cwd = path.join(runtime, "cwd");
  await mkdir(cwd, { recursive: true }); await mkdir(path.join(runtime, "config/opencode"), { recursive: true });
  const env = environment(runtime, config), rows = [], usedSessions = new Set(), stop = new AbortController();
  let blocked = false, setupError;
  const interrupt = () => stop.abort(); process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt);
  await put(out, "manifest.json", raw);
  await put(out, "run.json", json({ startedAt: new Date().toISOString(), manifestSHA256: hash(raw), client: CLIENT, cwd,
    nativeAccess: "inherited default provider/data identity; no login, key rotation or provider endpoint override", observation: manifest.observation }));
  try {
    const version = await execute(opencode, ["--version"], { cwd, env, timeout: 30000, signal: stop.signal });
    assert.equal(version.exitCode, 0); assert.equal(version.stdout.trim(), CLIENT.version);
    const metadata = await execute(opencode, ["models", "opencode", "--verbose"], { cwd, env, timeout: 60000, signal: stop.signal });
    assert.equal(metadata.exitCode, 0, "Native model metadata check failed"); validateModel(metadata.stdout, model);
    await put(out, "client-model.json", modelBytes);
    const cfg = await execute(opencode, ["debug", "config"], { cwd, env, timeout: 60000, signal: stop.signal });
    const agent = await execute(opencode, ["debug", "agent", "utility-replay"], { cwd, env, timeout: 60000, signal: stop.signal });
    assert.equal(cfg.exitCode, 0, "Effective config check failed"); assert.equal(agent.exitCode, 0, "Effective agent check failed");
    validateConfiguration(JSON.parse(cfg.stdout), JSON.parse(agent.stdout), config);
    await put(out, "configuration-validation.json", json({ valid: true, expected: config, agentName: "utility-replay", model: "opencode/big-pickle", allToolsDisabled: true }));
  } catch (e) { setupError = e.message; blocked = true; }
  try { for (const planned of manifest.sessions) {
    let row = { id: planned.id, attempted: false, structuralSuccess: false, usage: { primaryTokens: null } };
    if (blocked || stop.signal.aborted) row.error = setupError ?? "not attempted after access/instrumentation block or interruption";
    else {
      const user = (await verified(bundle, planned.prompt)).toString("utf8"), sessionStop = new AbortController();
      const observer = await receiver(() => { blocked = true; sessionStop.abort(); });
      row.attempted = true; row.startedAt = new Date().toISOString();
      await put(out, `${planned.id}/started.json`, json(row));
      let execution;
      try {
        execution = await execute(opencode, ARGV.map(a => a === "{neutral-cwd}" ? cwd : a), { cwd, env: environment(runtime, config, observer.endpoint), input: user,
          signal: AbortSignal.any([stop.signal, sessionStop.signal]) });
        row.attempted = execution.spawned;
        await observer.close();
        await put(out, `${planned.id}/stdout.jsonl`, execution.stdout); await put(out, `${planned.id}/stderr.txt`, execution.stderr);
        await put(out, `${planned.id}/sdk-spans.json`, json(observer.spans));
        await put(out, `${planned.id}/telemetry-status.json`, json({ errors: observer.errors, accessBlocks: observer.accessBlocks }));
        row.observedModelCalls = uniqueSpans(observer.spans).filter(s => s.name === "ai.streamText.doStream").length;
        await put(out, `${planned.id}/process.json`, json({ ...execution, stdout: undefined, stderr: undefined }));
        const events = parseEvents(execution.stdout), ids = [...new Set(events.map(e => e.sessionID).filter(Boolean))];
        assert.equal(ids.length, 1, "Missing or ambiguous native session"); assert(!usedSessions.has(ids[0]), "Native session was reused"); usedSessions.add(ids[0]);
        const exported = await execute(opencode, ["export", ids[0]], { cwd, env, timeout: 60000, signal: stop.signal });
        await put(out, `${planned.id}/session.json`, exported.stdout); assert.equal(exported.exitCode, 0, "Native session export failed");
        const result = analyze({ spans: observer.spans, events, exported: JSON.parse(exported.stdout), user, system: manifest.system, cwd,
          exitCode: execution.exitCode, signal: execution.signal, collectorErrors: [...observer.errors,
            ...((execution.timedOut || execution.truncated || execution.failure) ? ["native process exceeded limit or failed"] : [])] });
        row = { ...row, ...result, elapsedMilliseconds: execution.elapsedMilliseconds };
        if (result.usage.primaryTokens === null) blocked = true;
        if (accessBlock(execution.stdout + execution.stderr)) blocked = true;
      } catch (e) { row.error = e.message; blocked = true; await observer.close(); }
    }
    rows.push(row); await put(out, `${planned.id}/result.json`, json(row));
    console.log(`${planned.id}: ${row.structuralSuccess ? "awaiting agent semantic grading" : "unsuccessful/unattempted"}`);
  } } finally { process.removeListener("SIGINT", interrupt); process.removeListener("SIGTERM", interrupt); }
  await put(out, "grading-template.json", json(manifest.sessions.map(s => ({ session: s.id, reviewers: [], correctness: null,
    critical: manifest.cases.find(c => c.family === s.family && c.id === s.case).critical.map(criterion => ({ criterion, answered: null, correct: null, evidence: "" })), unsupportedClaims: [], notes: "" }))));
  await put(out, "report.json", json(summarize(manifest, rows))); return { manifest, rows };
}
export async function main(argv = process.argv.slice(2)) {
  const { values: options } = parseArgs({ args: argv, options: { bundle: { type: "string" }, out: { type: "string" }, opencode: { type: "string" }, run: { type: "boolean" }, help: { type: "boolean" } } });
  if (options.help) { console.log("Prepare offline: utility-client.mjs --bundle CI155_BUNDLE --out NEW_BUNDLE\nRun native client: utility-client.mjs --run --bundle REVIEWED_CLIENT_BUNDLE --out NEW_RUN --opencode PINNED_BINARY\nRead CLIENT-UTILITY-PROTOCOL.md. Never use partial evidence as a utility pass."); return; }
  assert(options.bundle && options.out, "--bundle and new --out are required");
  if (options.run) { assert(options.opencode, "--run requires --opencode"); await run(options); }
  else { assert(!options.opencode, "Client execution requires --run"); await prepare(options); console.log("Prepared 34 native-client sessions, 40 cells; no provider calls."); }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(e => { console.error(e.message); process.exitCode = 1; });
