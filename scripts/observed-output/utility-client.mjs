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
import { setTimeout as delay } from "node:timers/promises";
import { selectSpans, uniqueSpans, accessBlock, nativeEventAccessBlock, cliAccessBlock, analyze, summarize } from "./utility-client-evidence.mjs";
import { nativeJSON, nativeTranscript, subscribeNativeEvents } from "./utility-client-native-events.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
export const SOURCE_MANIFEST = "e731d61208ec3944474e78747a030dc4d54def7f2d84b722053bd8d9f20b7f0d";
export const CLIENT = { version: "1.18.17", source: "02546dfc2e4515a4f90aaf9ceb3890df2ac2b479",
  binarySHA256: "2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2" };
export const MODEL_METADATA_SHA256 = "d06218b492ad6f775d0919fc9c0944490f3161a485eaab3580d3b4b7626e4431";
export const MODEL = { providerID: "openrouter", modelID: "nvidia/nemotron-3-ultra-550b-a55b:free", native: "openrouter/nvidia/nemotron-3-ultra-550b-a55b:free",
  allowedResponseModels: ["nvidia/nemotron-3-ultra-550b-a55b:free", "nvidia/nemotron-3-ultra-550b-a55b", "nvidia/nemotron-3-ultra-550b-a55b-20260604", "nvidia/nemotron-3-ultra-550b-a55b-20260604:free"],
  responseProvider: "Nvidia", sdk: { package: "@openrouter/ai-sdk-provider", version: "2.9.0", source: "5cef3c562b12c89c7ddbf1c88565e1219af6a302" } };
export const OPENROUTER_BODY = { provider: { only: ["nvidia"], allow_fallbacks: false, require_parameters: true,
  max_price: { prompt: 0, completion: 0, request: 0 } }, reasoning: { enabled: false } };
export const SESSION_INTERVAL = 4000;
export const BACKEND_SHUTDOWN_GRACE = 5000;
const DEADLINE = 300000, LIMIT = 16 * 1024 * 1024;
const json = x => JSON.stringify(x, null, 2) + "\n";
const hash = x => createHash("sha256").update(x).digest("hex");
const remaining = deadline => { const ms = deadline - performance.now(); assert(Number.isFinite(ms) && ms > 0, "Native session deadline exhausted"); return ms; };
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
  return { model: MODEL.native, enabled_providers: [MODEL.providerID], default_agent: "utility-replay",
    provider: { openrouter: { options: { extraBody: structuredClone(OPENROUTER_BODY) } } },
    agent: { "utility-replay": { mode: "primary", model: MODEL.native, prompt: system, temperature: 0, permission: { "*": "deny" } } },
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
export const SERVER_ARGV = ["serve", "--hostname", "127.0.0.1", "--port", "0", "--no-mdns"];
export const ARGV = ["run", "--format", "json", "--thinking", "--model", MODEL.native, "--agent", "utility-replay", "--title", "Utility replay", "--dir", "{neutral-cwd}", "--attach", "{native-server}", "--session", "{native-session}"];
export const LIFECYCLE = { serverArgv: SERVER_ARGV, server: "one owned native backend per session; URL from child readiness only",
  transcript: "native /event stream ready before fresh empty session creation; one attached CLI submission; no reconstructed CLI events",
  deadline: "one monotonic five-minute cap includes startup, attached client, export and evidence collection",
  cleanup: "stop backend after evidence or failure; owned backend SIGTERM grace 5000ms, other child grace 1500ms; record termination intent and force; retain receiver until backend closes; reanalyze final evidence" };
export function validateResponseIdentity(model, provider, required = true) {
  if (!required && model == null && provider == null) return;
  assert(MODEL.allowedResponseModels.includes(model), "Freeze an observed response identity of the selected Nemotron model before corpus execution");
  assert.equal(provider, MODEL.responseProvider, "Freeze the selected Nvidia response provider");
}
export async function prepare({ bundle, out, expectedResponseModel = null, expectedResponseProvider = null }) {
  validateResponseIdentity(expectedResponseModel, expectedResponseProvider, false);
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
  const modelBytes = await readFile(path.join(ROOT, "docs/plans/observed-output/client-model-nemotron.json")); assert.equal(hash(modelBytes), MODEL_METADATA_SHA256);
  const nativeModel = await save("client-model.json", modelBytes);
  const priorProtocol = await readFile(path.join(ROOT, "docs/plans/observed-output/CLIENT-UTILITY-OPENROUTER-PROTOCOL.md"));
  assert.equal(hash(priorProtocol), "b39c85aa91187680fbf893f06a523507f287adb5e3c2eb896cc08c448cafe1be", "Historical OpenRouter protocol changed");
  await save("historical/CLIENT-UTILITY-OPENROUTER-PROTOCOL.md", priorProtocol);
  await save("CLIENT-UTILITY-NEMOTRON-PROTOCOL.md", await readFile(path.join(ROOT, "docs/plans/observed-output/CLIENT-UTILITY-NEMOTRON-PROTOCOL.md")));
  for (const name of ["utility-client.mjs", "utility-client-evidence.mjs", "utility-client-native-events.mjs"]) await save("harness/" + name, await readFile(path.join(HERE, name)));
  const manifest = { protocol: 6, sourceManifestSHA256: SOURCE_MANIFEST, preparedAt: new Date().toISOString(), client: CLIENT,
    model: MODEL, historicalModel: source.model, expectedResponseModel, expectedResponseProvider, nativeModel,
    candidate: source.candidate, system, config, environment: ENVIRONMENT, argv: ARGV,
    lifecycle: LIFECYCLE, cap: { milliseconds: DEADLINE, minimumSessionIntervalMilliseconds: SESSION_INTERVAL,
      followupToolCalls: 0, nativeRetries: "unchanged pinned host policy; every attempt counts" },
    cases: source.cases, sessions, cells: source.cells, grading: "agent semantic grading, not human; original critical criteria unchanged",
    observation: "SDK prompts and inclusive usage from the pinned OpenRouter adapter, crosschecked against SDK-delivered provider metadata; not raw provider HTTP/SSE", files };
  await put(out, "manifest.json", json(manifest)); await put(out, "manifest.sha256", hash(json(manifest)) + "\n");
  await put(out, "report.json", json({ status: "prepared; no client or provider executed", sessions: 34, cells: 40, primaryTokens: null, promotion: "blocked" }));
  return manifest;
}
export async function receiver(onAccessBlock = () => {}) {
  const spans = [], errors = [], accessBlocks = [], listeners = new Set(); let bytes = 0, closing;
  const changed = () => { for (const listener of listeners) listener(); };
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
        for (const resource of logs.resourceLogs ?? []) for (const scope of resource.scopeLogs ?? []) for (const log of scope.logRecords ?? [])
          if (log.severityNumber >= 17 || /^(?:ERROR|FATAL)$/.test(log.severityText ?? "")) recordBlock(accessBlock(json(log.body ?? {})));
      }
      res.writeHead(200, { "Content-Type": "application/json" }).end("{}");
    } catch (e) { errors.push(e.message); res.writeHead(400).end(); }
    finally { changed(); }
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  return { spans, errors, accessBlocks, endpoint: `http://127.0.0.1:${server.address().port}`,
    waitFor: (predicate, { deadline, signal }) => new Promise((resolve, reject) => {
      let timer;
      const finish = (error, result) => { clearTimeout(timer); listeners.delete(update); signal?.removeEventListener("abort", update); error ? reject(error) : resolve(result); };
      const update = () => {
        try {
          assert(!signal?.aborted, "Native evidence collection aborted"); assert(!closing, "Native evidence receiver closed"); remaining(deadline);
          assert(!errors.length && !accessBlocks.length, "Native collector/access failure");
          const result = predicate(); assert(!result || typeof result.then !== "function", "Evidence predicate must be synchronous");
          if (result) finish(null, result);
          else { clearTimeout(timer); timer = setTimeout(update, Math.max(1, Math.ceil(deadline - performance.now()))); }
        } catch (e) { finish(e); }
      };
      listeners.add(update); signal?.addEventListener("abort", update, { once: true });
      timer = setTimeout(update, Math.max(0, deadline - performance.now())); update();
    }),
    close: () => { closing ??= new Promise(resolve => server.close(resolve)); changed(); return closing; } };
}
export async function execute(binary, argv, { cwd, env, input = "", timeout = DEADLINE, signal, onStdout, shutdownGrace = 1500 }) {
  assert(Number.isSafeInteger(shutdownGrace) && shutdownGrace > 0 && shutdownGrace <= 30000, "Child shutdown grace must be 1..30000ms");
  const started = performance.now(); let timedOut = false, truncated = false, forced = false, failure, killTimer;
  let terminationRequestedAt = null, terminationRequestedElapsedMilliseconds = null, forceRequestedAt = null;
  if (signal?.aborted) return { spawned: false, exitCode: null, signal: "ABORTED", stdout: "", stderr: "", timedOut: false, truncated: false, elapsedMilliseconds: 0 };
  const child = spawn(binary, argv, { cwd, env, stdio: ["pipe", "pipe", "pipe"], detached: process.platform !== "win32" });
  const chunks = [[], []], sizes = [0, 0];
  const kill = () => {
    if (terminationRequestedAt !== null) return;
    terminationRequestedAt = new Date().toISOString(); terminationRequestedElapsedMilliseconds = performance.now() - started;
    const send = s => { try { process.kill(process.platform === "win32" ? child.pid : -child.pid, s); } catch {} };
    send("SIGTERM"); killTimer = setTimeout(() => { forced = true; forceRequestedAt = new Date().toISOString(); send("SIGKILL"); }, shutdownGrace);
  };
  const timer = setTimeout(() => { timedOut = true; kill(); }, timeout);
  signal?.addEventListener("abort", kill, { once: true });
  for (const [i, stream] of [child.stdout, child.stderr].entries()) stream.on("data", data => {
    sizes[i] += data.length; if (sizes[i] <= LIMIT) chunks[i].push(data); else { truncated = true; kill(); }
    if (i === 0 && !truncated && onStdout) { try { onStdout(data.toString("utf8")); } catch (e) { failure = e.message; kill(); } }
  });
  child.stdin.on("error", e => { if (e.code !== "EPIPE") failure = e.message; }); child.stdin.end(input);
  const result = await new Promise(resolve => {
    child.once("error", e => { failure = e.message; });
    child.once("close", (exitCode, exitSignal) => resolve({ exitCode, signal: exitSignal }));
  });
  clearTimeout(timer); clearTimeout(killTimer); signal?.removeEventListener("abort", kill);
  return { ...result, spawned: Number.isInteger(child.pid), pid: child.pid, stdout: Buffer.concat(chunks[0]).toString("utf8"), stderr: Buffer.concat(chunks[1]).toString("utf8"),
    timedOut, truncated, forced, failure, shutdownGraceMilliseconds: shutdownGrace,
    terminationRequestedAt, terminationRequestedElapsedMilliseconds, forceRequestedAt, elapsedMilliseconds: performance.now() - started };
}
export async function startNativeServer(binary, { cwd, env, deadline, signal, argv = SERVER_ARGV }) {
  const stop = new AbortController(), ended = new AbortController(); let pending = "", url, readyAt, closing = false, resolveReady;
  const ready = new Promise(resolve => { resolveReady = resolve; });
  const result = execute(binary, argv, { cwd, env, timeout: remaining(deadline), shutdownGrace: BACKEND_SHUTDOWN_GRACE,
    signal: signal ? AbortSignal.any([signal, stop.signal]) : stop.signal,
    onStdout: chunk => {
      pending += chunk; const lines = pending.split(/\r?\n/); pending = lines.pop();
      for (const line of lines) {
        const match = /^opencode server listening on (\S+)$/.exec(line); if (!match) continue;
        assert(!url, "Ambiguous native backend readiness"); const parsed = new URL(match[1]);
        assert(parsed.protocol === "http:" && parsed.hostname === "127.0.0.1" && Number(parsed.port) > 0 && parsed.pathname === "/" &&
          !parsed.username && !parsed.password && !parsed.search && !parsed.hash, "Native backend readiness is not an owned loopback URL");
        url = parsed.origin; readyAt = new Date().toISOString(); resolveReady();
      }
    } }).then(receipt => {
      if (!closing) ended.abort(new Error("Native backend exited before evidence completion"));
      return { ...receipt, argv, url: url ?? null, readyAt: readyAt ?? null, closedAt: new Date().toISOString(), cleanupRequested: closing };
    });
  const close = () => { closing = true; stop.abort(); return result; };
  try {
    await Promise.race([ready, result.then(() => { throw new Error("Native backend closed before readiness"); })]);
    assert(!signal?.aborted && !ended.signal.aborted, "Native backend aborted during readiness"); remaining(deadline);
    return { url, readyAt, result, signal: ended.signal, close };
  } catch (e) { e.backend = await close(); throw e; }
}
export async function observeNativeSession({ opencode, cwd, env, user, system, model = MODEL.native, title = "Utility replay",
  expectedResponseModel = null, expectedResponseProvider = MODEL.responseProvider, allowedResponseModels = MODEL.allowedResponseModels,
  timeout = DEADLINE, signal, onAccessBlock = () => {}, save = async () => {} }) {
  const started = performance.now(), deadline = started + timeout, stop = new AbortController();
  const studySignal = AbortSignal.any([stop.signal, signal].filter(Boolean));
  const [providerID, ...modelParts] = model.split("/"), expectedModel = { providerID, modelID: modelParts.join("/") };
  let backend, backendReceipt, stream, nativeSessionID, sessionReceipt, execution, exportReceipt, exported, failure, evidenceReadyAt, finalAnalysis;
  assert(Number.isFinite(timeout) && timeout > 0, "Native session timeout must be positive");
  const config = JSON.parse(env.OPENCODE_CONFIG_CONTENT);
  const observer = await receiver(block => { onAccessBlock(block); stop.abort(); });
  const localEnv = { ...env, OTEL_EXPORTER_OTLP_ENDPOINT: "", OPENCODE_CONFIG_CONTENT:
    json({ ...config, experimental: { ...config.experimental, openTelemetry: false } }) };
  const headers = env.OPENCODE_SERVER_PASSWORD ? { Authorization: "Basic " + Buffer.from(
    (env.OPENCODE_SERVER_USERNAME ?? "opencode") + ":" + env.OPENCODE_SERVER_PASSWORD).toString("base64") } : {};
  const review = extra => analyze({ spans: observer.spans, nativeEvents: { records: stream?.records ?? [], sessionID: nativeSessionID },
    exported, user, system, cwd, expectedModel, expectedResponseModel, expectedResponseProvider, allowedResponseModels,
    exitCode: execution?.exitCode, signal: execution?.signal,
    collectorErrors: [...observer.errors, ...(stream?.errors ?? []), ...extra] });
  try {
    backend = await startNativeServer(opencode, { cwd, env: { ...env, OTEL_EXPORTER_OTLP_ENDPOINT: observer.endpoint }, deadline, signal: studySignal });
    const live = AbortSignal.any([studySignal, backend.signal]);
    await save("backend-ready.json", json({ argv: SERVER_ARGV, url: backend.url, readyAt: backend.readyAt, lifecycle: LIFECYCLE }));
    stream = await subscribeNativeEvents(backend.url, { cwd, deadline, signal: live, headers, onFailure: () => stop.abort(),
      onEvent: event => { const block = nativeEventAccessBlock(event); if (block) { onAccessBlock(block); stop.abort(); }
        if (event.type === "session.error") stop.abort(); } });
    const created = await nativeJSON(backend.url, "/session", { cwd, deadline, signal: live, headers,
      body: { title, permission: ["question", "plan_enter", "plan_exit"].map(permission => ({ permission, action: "deny", pattern: "*" })) } });
    assert(typeof created.id === "string" && /^ses_[A-Za-z0-9]+$/.test(created.id), "Missing native session identity");
    nativeSessionID = created.id;
    assert(created.directory === cwd && created.title === title && !created.parentID, "Native fresh session has unexpected scope/title/history");
    await stream.waitFor(() => stream.records.some(r => r.event.type === "session.created" && r.event.properties.info?.id === nativeSessionID));
    const empty = await nativeJSON(backend.url, `/session/${nativeSessionID}/message`, { cwd, deadline, signal: live, headers });
    assert.deepEqual(empty, [], "Native fresh session contains history");
    const argv = ARGV.map(a => a === "{neutral-cwd}" ? cwd : a === "{native-server}" ? backend.url : a === "{native-session}" ? nativeSessionID :
      a === MODEL.native ? model : a === "Utility replay" ? title : a);
    sessionReceipt = { sessionID: nativeSessionID, created, initialMessages: empty, subscriptionReady: true, argv,
      submitted: false, observation: "official native SSE stream; CLI stdout retained separately" };
    const initial = nativeTranscript({ records: stream.records, sessionID: nativeSessionID, requireComplete: false });
    assert.deepEqual(initial.problems, [], "Native session creation stream is inconsistent");
    execution = await execute(opencode, argv, { cwd, env: localEnv, input: user, timeout: remaining(deadline), signal: live });
    sessionReceipt.submitted = execution.spawned;
    const block = cliAccessBlock(execution.stdout, execution.stderr, execution.exitCode !== 0);
    if (block) { onAccessBlock(block); stop.abort(); }
    assert(execution.exitCode === 0 && !execution.signal && !execution.timedOut && !execution.truncated && !execution.failure, "Native attached client did not finish normally");
    await stream.waitFor(() => {
      const transcript = nativeTranscript({ records: stream.records, sessionID: nativeSessionID, requireComplete: false });
      assert.deepEqual(transcript.accountingProblems, [], "Native transcript stream is invalid"); return transcript.ready;
    });
    exportReceipt = await execute(opencode, ["export", nativeSessionID], { cwd, env: localEnv, timeout: remaining(deadline), signal: live });
    assert(exportReceipt.exitCode === 0 && !exportReceipt.signal && !exportReceipt.timedOut && !exportReceipt.truncated && !exportReceipt.failure, "Native read-only session export failed");
    exported = JSON.parse(exportReceipt.stdout);
    const transcript = nativeTranscript({ records: stream.records, sessionID: nativeSessionID, exported });
    assert.deepEqual(transcript.accountingProblems, [], "Native/export transcript inventory is incomplete");
    await observer.waitFor(() => {
      const result = review([]); return result.attempts.length && !result.accountingProblems.length ? result : false;
    }, { deadline, signal: live });
    evidenceReadyAt = new Date().toISOString();
  } catch (e) { failure = e.message; backendReceipt = e.backend; stream ??= e.nativeEvents; }
  finally {
    // Intentional EOF starts only once the observation barrier passed or the attempt failed.
    stream?.beginClose();
    if (backend) backendReceipt = await backend.close();
    await stream?.close(backendReceipt); await observer.close();
    const faults = [failure, studySignal.aborted && "native session interrupted", !evidenceReadyAt && "native evidence barrier incomplete",
      (!backendReceipt?.cleanupRequested || backendReceipt?.timedOut || backendReceipt?.truncated || backendReceipt?.forced || backendReceipt?.failure) &&
        "native backend cleanup failed or exceeded its bound"].filter(Boolean);
    if (execution) {
      await save("stdout.jsonl", execution.stdout); await save("stderr.txt", execution.stderr);
      await save("process.json", json({ ...execution, stdout: undefined, stderr: undefined }));
    }
    if (sessionReceipt) await save("native-session.json", json(sessionReceipt));
    if (stream) {
      await save("native-events.sse", stream.raw());
      await save("native-events.ndjson", stream.records.map(r => JSON.stringify(r)).join("\n") + "\n");
      await save("native-events-status.json", json(stream.status()));
    }
    if (exportReceipt) { await save("session.json", exportReceipt.stdout); await save("export.stderr", exportReceipt.stderr); }
    if (backendReceipt) {
      await save("backend.stdout", backendReceipt.stdout); await save("backend.stderr", backendReceipt.stderr);
      await save("backend-process.json", json({ ...backendReceipt, stdout: undefined, stderr: undefined, evidenceReadyAt }));
    }
    await save("sdk-spans.json", json(observer.spans));
    await save("telemetry-status.json", json({ errors: observer.errors, accessBlocks: observer.accessBlocks, evidenceReadyAt }));
    try { finalAnalysis = review(faults); }
    catch (e) { failure ??= e.message; finalAnalysis = { structuralSuccess: false, usage: { primaryTokens: null },
      problems: [...faults, "Analysis rejected malformed native evidence: " + e.message], accountingProblems: [...faults, e.message],
      observedModelCalls: null, providerRequestCount: null, attempts: [] }; }
  }
  return { attempted: !!execution?.spawned, execution, backendReceipt, nativeSessionID,
    nativeEventsStatus: stream?.status(), analysis: finalAnalysis, error: failure, evidenceReadyAt,
    elapsedMilliseconds: performance.now() - started };
}
export function clientEnvironment(root, config, endpoint = "") {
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
  assert.deepEqual(actual.provider, expected.provider, "Unexpected provider route or request override");
  const resolved = { ...actual.agent?.["utility-replay"] }; assert(Object.keys(resolved.options ?? {}).length === 0, "Unexpected agent options"); delete resolved.options;
  assert.deepEqual(resolved, expected.agent["utility-replay"]);
  assert.equal(agent.name, "utility-replay"); assert.equal(agent.mode, "primary"); assert.equal(agent.prompt, expected.agent["utility-replay"].prompt);
  assert.equal(agent.temperature, 0); assert.deepEqual(agent.model, { providerID: MODEL.providerID, modelID: MODEL.modelID });
  assert(agent.tools && Object.values(agent.tools).every(v => v === false), "Resolved agent exposes tools");
}
export function validateModel(stdout, expected) {
  const entries = [...stdout.matchAll(/^openrouter\/nvidia\/nemotron-3-ultra-550b-a55b:free\r?\n(\{[\s\S]*?^\})/gm)];
  assert.equal(entries.length, 1, "Missing or ambiguous native model metadata");
  const actual = JSON.parse(entries[0][1]); assert.deepEqual(actual, expected, "Native model metadata changed"); return actual;
}
export async function run({ bundle, out, opencode }) {
  assert.equal(process.platform, "linux", "This client qualification is pinned to Linux");
  bundle = path.resolve(bundle); out = path.resolve(out); opencode = path.resolve(opencode);
  const raw = await readFile(path.join(bundle, "manifest.json")); assert.equal(hash(raw), (await readFile(path.join(bundle, "manifest.sha256"), "utf8")).trim());
  const manifest = JSON.parse(raw); assert.equal(manifest.protocol, 6); assert.equal(manifest.sourceManifestSHA256, SOURCE_MANIFEST);
  assert.deepEqual(manifest.model, MODEL); validateResponseIdentity(manifest.expectedResponseModel, manifest.expectedResponseProvider);
  assert.deepEqual(manifest.cap, { milliseconds: DEADLINE, minimumSessionIntervalMilliseconds: SESSION_INTERVAL,
    followupToolCalls: 0, nativeRetries: "unchanged pinned host policy; every attempt counts" });
  assert.deepEqual(manifest.client, CLIENT); assert.deepEqual(manifest.argv, ARGV); assert.deepEqual(manifest.environment, ENVIRONMENT);
  assert.deepEqual(manifest.lifecycle, LIFECYCLE);
  for (const item of manifest.files) await verified(bundle, item);
  const historical = await readFile(path.join(bundle, "historical/manifest.json")); assert.equal(hash(historical), SOURCE_MANIFEST);
  const source = JSON.parse(historical); assert.deepEqual(manifest.cells, source.cells); assert.deepEqual(manifest.cases, source.cases);
  assert.deepEqual(manifest.historicalModel, source.model);
  assert.deepEqual(manifest.sessions.map(({ prompt, ...rest }) => rest), source.sessions);
  for (const item of manifest.sessions) {
    const original = JSON.parse(await verified(path.join(bundle, "historical"), item.request));
    assert.equal((await verified(bundle, item.prompt)).toString("utf8"), original.messages[1].content);
    assert.equal(manifest.system, original.messages[0].content);
  }
  for (const name of ["utility-client.mjs", "utility-client-evidence.mjs", "utility-client-native-events.mjs"]) assert.equal(hash(await readFile(path.join(HERE, name))), manifest.files.find(f => f.file === "harness/" + name)?.sha256, "Run the frozen harness");
  assert.equal(hash(await readFile(opencode)), CLIENT.binarySHA256, "Native client binary differs");
  const config = JSON.parse(await verified(bundle, manifest.config)); assert.deepEqual(config, clientConfig(manifest.system));
  const modelBytes = await verified(bundle, manifest.nativeModel); assert.equal(hash(modelBytes), MODEL_METADATA_SHA256);
  const model = JSON.parse(modelBytes);
  await mkdir(out); const runtime = path.join(out, "runtime"), cwd = path.join(runtime, "cwd");
  await mkdir(cwd, { recursive: true }); await mkdir(path.join(runtime, "config/opencode"), { recursive: true });
  const env = clientEnvironment(runtime, config), rows = [], usedSessions = new Set(), stop = new AbortController();
  let blocked = false, setupError, lastSessionStart;
  const interrupt = () => stop.abort(); process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt);
  await put(out, "manifest.json", raw);
  await put(out, "run.json", json({ startedAt: new Date().toISOString(), manifestSHA256: hash(raw), client: CLIENT, cwd,
    nativeAccess: "inherited default provider/data identity; no login, key rotation or provider endpoint override", observation: manifest.observation }));
  try {
    const version = await execute(opencode, ["--version"], { cwd, env, timeout: 30000, signal: stop.signal });
    assert.equal(version.exitCode, 0); assert.equal(version.stdout.trim(), CLIENT.version);
    const metadata = await execute(opencode, ["models", MODEL.providerID, "--verbose"], { cwd, env, timeout: 60000, signal: stop.signal });
    assert.equal(metadata.exitCode, 0, "Native model metadata check failed"); validateModel(metadata.stdout, model);
    await put(out, "client-model.json", modelBytes);
    const cfg = await execute(opencode, ["debug", "config"], { cwd, env, timeout: 60000, signal: stop.signal });
    const agent = await execute(opencode, ["debug", "agent", "utility-replay"], { cwd, env, timeout: 60000, signal: stop.signal });
    assert.equal(cfg.exitCode, 0, "Effective config check failed"); assert.equal(agent.exitCode, 0, "Effective agent check failed");
    validateConfiguration(JSON.parse(cfg.stdout), JSON.parse(agent.stdout), config);
    await put(out, "configuration-validation.json", json({ valid: true, expected: config, agentName: "utility-replay", model: MODEL.native, allToolsDisabled: true }));
  } catch (e) { setupError = e.message; blocked = true; }
  try { for (const planned of manifest.sessions) {
    let row = { id: planned.id, attempted: false, structuralSuccess: false, usage: { primaryTokens: null } };
    if (!blocked && !stop.signal.aborted && lastSessionStart !== undefined) {
      let wait;
      try { while ((wait = SESSION_INTERVAL - (performance.now() - lastSessionStart)) > 0) await delay(Math.ceil(wait), undefined, { signal: stop.signal }); }
      catch { blocked = true; }
    }
    if (blocked || stop.signal.aborted) row.error = setupError ?? "not attempted after access/instrumentation block or interruption";
    else {
      const user = (await verified(bundle, planned.prompt)).toString("utf8");
      row.startedAt = new Date().toISOString(); await put(out, `${planned.id}/started.json`, json(row));
      lastSessionStart = performance.now();
      const result = await observeNativeSession({ opencode, cwd, env, user, system: manifest.system, signal: stop.signal,
        expectedResponseModel: manifest.expectedResponseModel, expectedResponseProvider: manifest.expectedResponseProvider,
        onAccessBlock: () => { blocked = true; }, save: (name, bytes) => put(out, `${planned.id}/${name}`, bytes) });
      row = { ...row, ...result.analysis, attempted: result.attempted, error: result.error, elapsedMilliseconds: result.elapsedMilliseconds };
      if (result.nativeSessionID) {
        if (usedSessions.has(result.nativeSessionID)) { row.error = "Native session was reused"; row.usage.primaryTokens = null; row.structuralSuccess = false; }
        usedSessions.add(result.nativeSessionID);
      }
      if (result.error || row.policyViolation || row.usage.primaryTokens === null) blocked = true;
    }
    rows.push(row); await put(out, `${planned.id}/result.json`, json(row));
    console.log(`${planned.id}: ${row.structuralSuccess ? "awaiting agent semantic grading" : "unsuccessful/unattempted"}`);
  } } finally { process.removeListener("SIGINT", interrupt); process.removeListener("SIGTERM", interrupt); }
  await put(out, "grading-template.json", json(manifest.sessions.map(s => ({ session: s.id, reviewers: [], correctness: null,
    critical: manifest.cases.find(c => c.family === s.family && c.id === s.case).critical.map(criterion => ({ criterion, answered: null, correct: null, evidence: "" })), unsupportedClaims: [], notes: "" }))));
  await put(out, "report.json", json(summarize(manifest, rows))); return { manifest, rows };
}
export async function main(argv = process.argv.slice(2)) {
  const { values: options } = parseArgs({ args: argv, options: { bundle: { type: "string" }, out: { type: "string" }, opencode: { type: "string" },
    "response-model": { type: "string" }, "response-provider": { type: "string" }, run: { type: "boolean" }, help: { type: "boolean" } } });
  if (options.help) { console.log("Prepare offline: utility-client.mjs --bundle CI155_BUNDLE --out NEW_BUNDLE --response-model OBSERVED_NEMOTRON_ID --response-provider 'Nvidia'\nRun native client: utility-client.mjs --run --bundle REVIEWED_CLIENT_BUNDLE --out NEW_RUN --opencode PINNED_BINARY\nRead CLIENT-UTILITY-NEMOTRON-PROTOCOL.md. An unset response identity cannot run the corpus."); return; }
  assert(options.bundle && options.out, "--bundle and new --out are required");
  if (options.run) { assert(options.opencode, "--run requires --opencode");
    assert(!options["response-model"] && !options["response-provider"], "Response identity must be frozen during preparation"); await run(options); }
  else { assert(!options.opencode, "Client execution requires --run"); await prepare({ ...options,
    expectedResponseModel: options["response-model"], expectedResponseProvider: options["response-provider"] });
    console.log("Prepared 34 native-client sessions, 40 cells; no provider calls."); }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(e => { console.error(e.message); process.exitCode = 1; });
