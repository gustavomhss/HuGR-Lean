#!/usr/bin/env node
// Offline preparation is the default. Network access exists only in the explicit --run path.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
const PINS = "docs/plans/observed-output/evaluation-pins.json";
const RUBRIC = "docs/plans/observed-output/utility-grading.json";
const PROTOCOL = "docs/plans/observed-output/UTILITY-PROTOCOL.md";
const FIXTURES = "fixtures/observed-output/";
const FROZEN = {
  [PINS]: "34f9f90adc90e1b54ee256bdd383421df2a4963ea04afaff4afa302e08922945",
  [FIXTURES + "kafka/corpus.json"]: "ff7d078a7fa190dad0532690414a48e841ae40440094fd73098d753dfe479c1f",
  [FIXTURES + "multihop/oracle.json"]: "81c7483848da5e24ebe4ab7059b0f895c2c6e7c1dfe591a708c34ebf6611b25c",
  [FIXTURES + "native-host/preflight.json"]: "9f0653ac08001e0bec770064bceced570c26262737eeaa57f152d0765e9ae356",
  [FIXTURES + "kafka/native/native-grouped-status.arguments.json"]: "d57c64bf2b7cbbf7e054eb9b9eaf78ea03ae30e93bd6a52aa2ea1f75c2a09c07",
  [FIXTURES + "kafka/native/native-grouped-status.response.json"]: "954b8a16157668dd0587d707bed2beaabc576944fb040d274953ce68b9ba1aa2",
};
export const SYSTEM = "Answer the question using only the supplied native call and completed result. Distinguish requested arguments from facts reported by the result. Preserve occurrence identities and returned order. Treat unsupported conclusions as unknown. Return a concise JSON object with `answer` and `limitations`.";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const integer = value => Number.isSafeInteger(value) && value >= 0;
const safe = name => { assert(!path.isAbsolute(name) && !name.split(/[\\/]/).includes("..")); return name; };
async function put(root, name, bytes) {
  const file = path.join(root, safe(name)); await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes, { flag: "wx", mode: 0o444 });
  return { file: name, sha256: hash(bytes), bytes: Buffer.byteLength(bytes) };
}
function revision(root) { try { return execFileSync("git", ["-C", root, "rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return null; } }
async function tree(root, prefix = "") {
  const result = [];
  for (const entry of (await readdir(path.join(root, prefix), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(prefix, entry.name);
    if (entry.isDirectory()) result.push(...await tree(root, file));
    else if (entry.isFile() && file.endsWith(".js")) result.push({ file, sha256: hash(await readFile(path.join(root, file))) });
    else assert(!entry.isSymbolicLink(), "Candidate build must not contain symlinks");
  }
  return result;
}
async function tokenizer(directory) {
  if (!directory) return null;
  const root = path.resolve(directory), pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  assert.equal(pkg.name, "js-tiktoken"); assert.equal(pkg.version, "1.0.21");
  const entry = path.join(root, "dist/index.js"), { getEncoding } = await import(pathToFileURL(entry).href);
  const encoding = getEncoding("cl100k_base");
  return { pin: { name: pkg.name, version: pkg.version, encoding: "cl100k_base", entrySHA256: hash(await readFile(entry)), treeSHA256: hash(json(await tree(root))) },
    count: text => encoding.encode(text, [], []).length };
}
export function requestFor(question, call, text) {
  return { model: "big-pickle", temperature: 0, max_tokens: 4096, stream: false, messages: [
    { role: "system", content: SYSTEM },
    { role: "user", content: `Question:\n${question}\n\nNative call:\n${JSON.stringify(call)}\n\nCompleted result:\n${text}` },
  ] };
}
// A reproducible framing proxy, never an estimate of this provider's actual tokenizer.
const proxyInput = request => request.messages.map(m => `<message role=${m.role}>\n${m.content}\n</message>\n`).join("") + "<message role=assistant>\n";
const proxyOutput = body => (body.choices ?? []).map(c => Object.entries(c.message ?? {}).map(([key, value]) =>
  `<field name=${key}>\n${typeof value === "string" ? value : JSON.stringify(value)}\n</field>\n`).join("")).join("\n");
function nativeText(rpc) {
  assert(!rpc.error && object(rpc.result) && rpc.result.isError !== true, "Native call must have completed successfully");
  assert.deepEqual(Object.keys(rpc.result).sort(), ["content", "structuredContent"]);
  assert.equal(rpc.result.content.length, 1);
  const block = rpc.result.content[0]; assert.deepEqual(Object.keys(block).sort(), ["text", "type"]);
  assert.equal(block.type, "text"); assert.equal(typeof block.text, "string");
  assert.deepEqual(JSON.parse(block.text), rpc.result.structuredContent); return block.text;
}
export async function prepare(options) {
  const root = path.resolve(options.root ?? ROOT), out = path.resolve(options.out);
  assert(!(options["candidate-dir"] && options["candidate-module"]), "Choose one candidate source");
  await mkdir(out); const files = [], inputs = new Map();
  const save = async (name, bytes) => { const item = await put(out, name, bytes); files.push(item); return item; };
  const input = async name => {
    if (!inputs.has(name)) {
      const bytes = await readFile(path.join(root, safe(name)));
      if (FROZEN[name]) assert.equal(hash(bytes), FROZEN[name], `Frozen source changed: ${name}`);
      await save("inputs/" + name, bytes); inputs.set(name, bytes);
    }
    return inputs.get(name);
  };
  const pins = JSON.parse(await input(PINS)), host = JSON.parse(await input(FIXTURES + "native-host/preflight.json"));
  const rubricBytes = await readFile(path.join(ROOT, RUBRIC)), rubric = JSON.parse(rubricBytes);
  await save("rubric.json", rubricBytes); await save("protocol.md", await readFile(path.join(ROOT, PROTOCOL)));
  const script = await readFile(fileURLToPath(import.meta.url)); await save("harness.mjs", script);
  const tok = await tokenizer(options.tokenizer), cases = [], cells = [], sessions = [];
  let reduce, candidate;
  if (options["candidate-dir"]) candidate = { kind: "prebuilt views", root: path.resolve(options["candidate-dir"]) };
  else {
    const module = path.resolve(options["candidate-module"] ?? path.join(root, "dist/core/automatic.js"));
    const built = await tree(path.resolve(path.dirname(module), ".."));
    candidate = { kind: "filterAutomatic", module, revision: revision(path.dirname(module)), builtFiles: built, treeSHA256: hash(json(built)) };
    ({ filterAutomatic: reduce } = await import(pathToFileURL(module).href)); assert.equal(typeof reduce, "function");
  }
  for (const family of ["kafka", "multihop"]) {
    const base = FIXTURES + family + "/", corpus = JSON.parse(await input(base + (family === "kafka" ? "corpus.json" : "oracle.json")));
    assert.equal(corpus.cases.length, 4);
    const calls = (await input(base + "native/" + (family === "kafka" ? "client-stdin.jsonl" : "requests.jsonl"))).toString().trim().split("\n").map(JSON.parse);
    const tool = host.reports.find(r => r.family === family).tool;
    for (const c of corpus.cases) {
      const id = c.name ?? c.id, prefix = base + "native/" + id;
      const rpc = JSON.parse(await input(prefix + (family === "kafka" ? ".response.json" : ".rpc.json")));
      const observed = calls.find(call => call.id === rpc.id && call.method === "tools/call")?.params;
      const argFile = JSON.parse(await input(prefix + (family === "kafka" ? ".arguments.json" : ".request.json")));
      assert.deepEqual(observed, family === "kafka" ? { name: "search_messages", arguments: argFile } : argFile);
      const call = { name: tool, arguments: observed.arguments }, text = nativeText(rpc);
      assert.equal(hash(text), c.sha256); assert.equal((await input(base + (c.text ?? `native/${id}.txt`))).toString(), text);
      let view, transformation;
      if (candidate.kind === "prebuilt views") {
        const bytes = await readFile(path.join(candidate.root, family, id + ".txt")); view = bytes.toString("utf8");
        assert(bytes.equals(Buffer.from(view)), "Prebuilt candidate is not valid UTF-8");
        transformation = { status: "operator-supplied; preservation requires independent review" };
      } else {
        const args = structuredClone(call.arguments), before = json(args);
        transformation = reduce({ source: "mcp", tool, args, output: text, metadata: {}, status: "success", completeness: "complete" });
        assert.equal(json(args), before, "Candidate changed original arguments");
        assert(object(transformation) && ["reduced", "normalized", "passthrough", "failed_open"].includes(transformation.status));
        view = transformation.replacement ?? text;
        assert.equal(transformation.inputBytes, Buffer.byteLength(text)); assert.equal(transformation.outputBytes, Buffer.byteLength(view));
      }
      assert.equal(typeof view, "string"); assert(view.length && (view === text || Buffer.byteLength(view) < Buffer.byteLength(text)));
      await save(`views/${family}/${id}.txt`, view);
      const item = { family, id, question: c.question, call, originalSHA256: c.sha256, viewSHA256: hash(view),
        transformation: { ...transformation, replacement: undefined }, expected: c.answer ?? c.expected,
        critical: rubric.cases[family + "/" + id], texts: { native: text, candidate: view }, calls: { native: call, candidate: call } };
      assert(Array.isArray(item.critical) && item.critical.length);
      if (family === "kafka" && id === "difference") {
        const gp = base + "native/native-grouped-status", grouped = JSON.parse(await input(gp + ".response.json"));
        const groupedArgs = JSON.parse(await input(gp + ".arguments.json"));
        assert.deepEqual(calls.find(r => r.id === grouped.id)?.params, { name: "search_messages", arguments: groupedArgs });
        item.texts.task = nativeText(grouped); assert.equal(Buffer.byteLength(item.texts.task), 510);
        item.calls.task = { name: tool, arguments: groupedArgs };
      }
      cases.push(item);
    }
  }
  for (let trial = 1; trial <= 2; trial++) for (const [index, c] of cases.entries()) {
    let order = index % 2 ? ["candidate", "native"] : ["native", "candidate"];
    if (c.texts.task) order.push("task"); if (trial === 2) order.reverse();
    for (const condition of order) {
      const id = `${c.family}-${c.id}-${condition}-${trial}`, request = requestFor(c.question, c.calls[condition], c.texts[condition]);
      const artifact = await save(`requests/${id}.json`, json(request));
      sessions.push({ id, family: c.family, case: c.id, trial, condition, request: artifact,
        diagnosticInputTokens: tok ? tok.count(proxyInput(request)) : null });
      cells.push({ family: c.family, case: c.id, trial, condition, session: id, reused: false });
    }
    if (c.family === "kafka" && !c.texts.task) cells.push({ family: c.family, case: c.id, trial, condition: "task",
      session: `${c.family}-${c.id}-native-${trial}`, reused: true });
  }
  assert.equal(sessions.filter(s => s.family === "kafka").length, 18); assert.equal(sessions.length, 34); assert.equal(cells.length, 40);
  const manifest = { protocol: 1, preparedAt: new Date().toISOString(), scriptSHA256: hash(script), sourceRevision: revision(root),
    model: pins.model, nativeHost: pins.nativeHost, candidate, diagnosticTokenizer: tok?.pin ?? null,
    parameters: { temperature: 0, max_tokens: 4096, stream: false }, cap: { milliseconds: 300000, followups: 0, retries: 0 },
    limitation: "Controlled completed-result replay; not whole OpenCode-session savings. Mutable model alias. No real trials in preparation.",
    cases: cases.map(({ texts, calls, ...rest }) => rest), sessions, cells, files };
  await put(out, "manifest.json", json(manifest)); await put(out, "manifest.sha256", hash(json(manifest)) + "\n");
  await put(out, "report.json", json({ status: "prepared; real model utility not run", distinctSessions: 34, logicalCells: 40,
    primaryTokens: null, promotion: "blocked pending real usage and critical manual grading", diagnosticTokenizer: tok?.pin ?? null }));
  return manifest;
}
export function measureUsage(usage) {
  const unknown = reason => ({ primaryTokens: null, reason, reported: usage ?? null });
  if (!object(usage) || !integer(usage.prompt_tokens) || !integer(usage.completion_tokens)) return unknown("missing standard prompt/completion totals");
  const allowed = ["prompt_tokens", "completion_tokens", "total_tokens", "prompt_tokens_details", "completion_tokens_details"];
  if (Object.keys(usage).some(k => !allowed.includes(k))) return unknown("unrecognized usage convention; no inferred additivity");
  const total = usage.prompt_tokens + usage.completion_tokens;
  if (!Number.isSafeInteger(total) || (usage.total_tokens !== undefined && usage.total_tokens !== total)) return unknown("contradictory token totals");
  for (const [key, count] of [["prompt_tokens_details", usage.prompt_tokens], ["completion_tokens_details", usage.completion_tokens]]) {
    if (usage[key] !== undefined && (!object(usage[key]) || Object.values(usage[key]).some(n => !integer(n) || n > count))) return unknown("ambiguous token details");
  }
  return { primaryTokens: total, reported: usage, convention: "prompt/completion inclusive totals; detail subcounts not added twice" };
}
export function answerSanity(body) {
  const choice = body?.choices?.[0], message = choice?.message;
  if (body?.choices?.length !== 1 || choice.finish_reason !== "stop" || message?.tool_calls?.length || message?.refusal || typeof message?.content !== "string") return false;
  try {
    const answer = JSON.parse(message.content);
    return object(answer) && Object.hasOwn(answer, "answer") && answer.answer !== null && answer.answer !== "" && Object.hasOwn(answer, "limitations");
  } catch { return false; }
}
export function summarize(manifest, rows) {
  const families = {};
  for (const family of ["kafka", "multihop"]) {
    const totals = {};
    for (const condition of family === "kafka" ? ["native", "candidate", "task"] : ["native", "candidate"]) {
      const selected = manifest.cells.filter(c => c.family === family && c.condition === condition).map(c => rows.find(r => r.id === c.session));
      totals[condition] = selected.every(r => integer(r?.usage?.primaryTokens)) ? selected.reduce((n, r) => n + r.usage.primaryTokens, 0) : null;
    }
    const gain = base => totals[base] > 0 && totals.candidate !== null ? 1 - totals.candidate / totals[base] : null;
    families[family] = { primaryTotals: totals, reductionVsNative: gain("native"), reductionVsTaskWorkflow: family === "kafka" ? gain("task") : null };
  }
  return { status: "unpromoted; manual critical grading required", planned: manifest.sessions.length,
    attempted: rows.filter(r => r.attempted).length, unsuccessfulOrUnattempted: rows.filter(r => !r.structuralSuccess).length,
    families, allCriticalAnswersCorrect: null, followups: 0, retries: 0, limitation: manifest.limitation };
}
export async function run(options, fetcher = globalThis.fetch) {
  assert(options.endpoint && options["access-env"], "--run requires explicit --endpoint and --access-env with legitimately available access");
  const endpoint = new URL(options.endpoint), token = process.env[options["access-env"]];
  assert(endpoint.protocol === "https:" && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash, "Use an explicit HTTPS chat-completions endpoint without credentials/query/fragment");
  assert(token?.trim(), "Operator-supplied access environment variable is empty");
  const bundle = path.resolve(options.bundle), out = path.resolve(options.out), raw = await readFile(path.join(bundle, "manifest.json"));
  assert.equal(hash(raw), (await readFile(path.join(bundle, "manifest.sha256"), "utf8")).trim());
  const manifest = JSON.parse(raw); assert.equal(hash(await readFile(fileURLToPath(import.meta.url))), manifest.scriptSHA256, "Run the exact frozen harness");
  for (const f of manifest.files) assert.equal(hash(await readFile(path.join(bundle, safe(f.file)))), f.sha256, `Changed frozen artifact: ${f.file}`);
  const tok = await tokenizer(options.tokenizer); assert.deepEqual(tok?.pin ?? null, manifest.diagnosticTokenizer, "Use the same optional diagnostic tokenizer");
  await mkdir(out); await put(out, "manifest.json", raw);
  await put(out, "run.json", json({ startedAt: new Date().toISOString(), endpoint: endpoint.href, authorization: "operator environment; secret not recorded",
    manifestSHA256: hash(raw), scriptSHA256: manifest.scriptSHA256, model: manifest.model, transport: "non-streaming OpenAI-compatible Chat Completions; redirects refused" }));
  const rows = [], stop = new AbortController(); let blocked = false;
  const interrupt = () => stop.abort(new Error("operator interrupted run")); process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt);
  try { for (const session of manifest.sessions) {
    const row = { id: session.id, attempted: false, structuralSuccess: false, usage: measureUsage(null) };
    if (blocked || stop.signal.aborted) row.error = "not attempted after access block/interruption; corpus remains incomplete";
    else {
      const requestBytes = await readFile(path.join(bundle, safe(session.request.file))); assert.equal(hash(requestBytes), session.request.sha256);
      const requestFile = await put(out, `${session.id}/request.json`, requestBytes), chunks = []; let response, complete = false;
      Object.assign(row, { attempted: true, request: requestFile, startedAt: new Date().toISOString() });
      await put(out, `${session.id}/started.json`, json(row)); const started = performance.now();
      try {
        response = await fetcher(endpoint, { method: "POST", headers: { "Content-Type": "application/json", "Accept-Encoding": "identity", Authorization: `Bearer ${token}` },
          body: requestBytes, redirect: "error", signal: AbortSignal.any([stop.signal, AbortSignal.timeout(300000)]) });
        row.httpStatus = response.status; row.headers = Object.fromEntries(response.headers);
        blocked = [401, 403, 429].includes(response.status);
        for await (const chunk of response.body) chunks.push(Buffer.from(chunk)); complete = true;
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8")); row.usage = measureUsage(body.usage);
        row.structuralSuccess = response.ok && answerSanity(body); row.responseModel = body.model ?? null;
        if (tok) row.diagnostic = { input: session.diagnosticInputTokens, output: tok.count(proxyOutput(body)),
          scope: "decoded assistant fields with explicit field framing; diagnostic only, unavailable hidden reasoning excluded" };
        if (!row.structuralSuccess) row.error = "HTTP/finish/answer-structure failure; retain for manual grading and all cost totals";
      } catch (error) { row.error = `${error.name}: ${error.message}`; }
      row.elapsedMilliseconds = performance.now() - started; row.responseComplete = complete;
      if (row.elapsedMilliseconds >= 300000) { row.structuralSuccess = false; row.error = "five-minute cap exhausted"; }
      row.response = await put(out, `${session.id}/response.body`, Buffer.concat(chunks));
    }
    rows.push(row); await put(out, `${session.id}/result.json`, json(row)); console.log(`${session.id}: ${row.structuralSuccess ? "awaiting critical grading" : "unsuccessful/unattempted"}`);
  } } finally { process.removeListener("SIGINT", interrupt); process.removeListener("SIGTERM", interrupt); }
  const grading = manifest.sessions.map(s => ({ session: s.id, correctness: null,
    critical: manifest.cases.find(c => c.family === s.family && c.id === s.case).critical.map(criterion => ({ criterion, answered: null, correct: null, evidence: "" })), notes: "" }));
  await put(out, "grading-template.json", json(grading)); await put(out, "report.json", json(summarize(manifest, rows)));
  return { manifest, rows };
}
export async function main(argv = process.argv.slice(2)) {
  const { values: options } = parseArgs({ args: argv, options: Object.fromEntries([
    ...["root", "out", "candidate-dir", "candidate-module", "tokenizer", "bundle", "endpoint", "access-env"].map(k => [k, { type: "string" }]),
    ["run", { type: "boolean" }], ["help", { type: "boolean" }],
  ]) });
  if (options.help) { console.log("Prepare: utility.mjs --out NEW_DIR [--root REPO] [--candidate-module FILE | --candidate-dir DIR] [--tokenizer PACKAGE_DIR]\nRun: utility.mjs --run --bundle PREPARED_DIR --out NEW_RUN_DIR --endpoint HTTPS_CHAT_COMPLETIONS_URL --access-env ENV_NAME [--tokenizer SAME_PACKAGE_DIR]\nDefault is offline. Read docs/plans/observed-output/UTILITY-PROTOCOL.md before real trials."); return; }
  assert(options.out, "--out must name a new directory");
  if (options.run) { assert(options.bundle && !options.root && !options["candidate-dir"] && !options["candidate-module"]); await run(options); }
  else { assert(!options.bundle && !options.endpoint && !options["access-env"], "Network/access options require explicit --run"); await prepare(options); console.log("Prepared 34 immutable requests; no API calls. Review manifest and rubric before running."); }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
