#!/usr/bin/env node
// Protocol 8: offline, sealed preparation; only --run invokes the pinned native client.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile, lstat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { CLIENT, MODEL, MODEL_METADATA_SHA256, SESSION_INTERVAL, BACKEND_SHUTDOWN_GRACE,
  ENVIRONMENT, ARGV, LIFECYCLE, clientConfig, clientEnvironment, validateResponseIdentity,
  validateConfiguration, validateModel, execute, observeNativeSession } from "./utility-client.mjs";
import { SYSTEM } from "./utility.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
const PROTOCOL = "CLIENT-UTILITY-READABLE-KAFKA-PROTOCOL.md";
const HARNESS = ["utility-readable-kafka.mjs", "utility-client.mjs", "utility-client-evidence.mjs", "utility-client-native-events.mjs", "utility.mjs"];
const RECEIPTS = { identity: "observed-candidate.json", native: "observed-native/proof/report.json",
  utility: "observed-utility/manifest.json", resources: "observed-resources/report.json" };
const NATIVE_CASES = ["search-difference", "search-limited", "search-no-gain", "search-disabled", "copy-versions", "copy-partial", "copy-no-gain", "copy-disabled"];
const RESOURCE_CASES = ["search", "copy"].flatMap(f => [4, 16].flatMap(m =>
  (f === "search" ? ["repetitive", "high-cardinality", "deep-json-decline"] : ["repetitive", "high-cardinality"]).map(s => `${f}-${m}MiB-${s}`)));
const CONTROLS = { client: CLIENT, model: MODEL, system: SYSTEM, environment: ENVIRONMENT, argv: ARGV, lifecycle: LIFECYCLE,
  cap: { milliseconds: 300000, minimumSessionIntervalMilliseconds: SESSION_INTERVAL, backendShutdownGraceMilliseconds: BACKEND_SHUTDOWN_GRACE,
    followupToolCalls: 0, operatorRetries: 0, nativeRetries: "pinned host policy; every SDK attempt counts; quota stops" },
  expectedResponseModel: MODEL.modelID, expectedResponseProvider: MODEL.responseProvider };
const json = value => JSON.stringify(value, null, 2) + "\n", hash = bytes => createHash("sha256").update(bytes).digest("hex");
const digest = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
const safe = name => { assert(typeof name === "string" && !path.isAbsolute(name) && !name.includes("\\") && name.split("/").every(p => p && p !== "." && p !== ".."), "Unsafe frozen path"); return name; };
const artifact = (file, bytes) => ({ file: safe(file), bytes: Buffer.byteLength(bytes), sha256: hash(bytes) });
async function put(root, name, bytes) { const item = artifact(name, bytes); await mkdir(path.dirname(path.join(root, name)), { recursive: true }); await writeFile(path.join(root, name), bytes, { flag: "wx", mode: 0o444 }); return item; }
async function names(root, base = "") {
  const found = [];
  for (const entry of await readdir(path.join(root, base), { withFileTypes: true })) {
    const name = safe(base + entry.name);
    if (entry.isDirectory()) found.push(...await names(root, name + "/"));
    else { assert(entry.isFile(), "No symlinks or special files in a frozen tree"); found.push(name); }
  }
  return found.sort();
}
async function verified(root, item) {
  const file = path.join(root, safe(item.file)); assert((await lstat(file)).isFile(), "Frozen artifact must be regular");
  const bytes = await readFile(file); assert.equal(bytes.length, item.bytes); assert.equal(hash(bytes), item.sha256, `Changed frozen file: ${item.file}`); return bytes;
}
function checkedPins(raw, expected) {
  assert(digest(expected), "Reviewed pins SHA-256 is required"); assert.equal(hash(raw), expected, "Changed reviewed pins");
  const pins = JSON.parse(raw); assert.equal(pins.protocol, 8); assert.equal(pins.repository, "gustavomhss/HuGR-Lean");
  for (const key of ["candidateSHA", "sourceTree"]) assert(/^[0-9a-f]{40}$/.test(pins[key] ?? ""), `Invalid ${key}`);
  assert(/^[1-9]\d*$/.test(String(pins.runId))); assert(Number.isSafeInteger(pins.runAttempt) && pins.runAttempt > 0);
  for (const key of ["corpusSHA256", "protocolSHA256", "oracleSHA256"]) assert(digest(pins[key]), `Missing ${key}`);
  assert.deepEqual(Object.keys(pins.receipts).sort(), [...Object.keys(RECEIPTS), "run"].sort());
  for (const value of Object.values(pins.receipts)) assert(digest(value), "Invalid receipt hash");
  return pins;
}
export function validateProvenance(pins, raw) {
  for (const key of [...Object.keys(RECEIPTS), "run"]) assert.equal(hash(raw[key]), pins.receipts[key], `Changed qualified CI receipt: ${key}`);
  const { identity, native, utility, resources, run } = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, JSON.parse(value)]));
  const sha = pins.candidateSHA;
  for (const value of [identity.candidateSha, identity.checkoutSha, identity.githubSha, identity.workflowSha, run.head_sha,
    native.candidateSHA, resources.candidateSHA, utility.sourceRevision, utility.candidate?.revision]) assert.equal(value, sha, "Candidate/CI SHA mismatch");
  assert.equal(identity.status, "verified"); assert.equal(identity.repository, pins.repository); assert.equal(identity.sourceTree, pins.sourceTree);
  assert.equal(identity.platform, "linux"); assert(["push", "workflow_dispatch"].includes(identity.event)); assert.equal(run.event, identity.event);
  assert.equal(String(identity.runId), String(pins.runId)); assert.equal(String(run.id), String(pins.runId));
  assert.equal(Number(identity.runAttempt), pins.runAttempt); assert.equal(run.run_attempt, pins.runAttempt);
  assert.equal(run.status, "completed"); assert.equal(run.conclusion, "success");
  assert.equal(run.html_url, `https://github.com/${pins.repository}/actions/runs/${pins.runId}`);
  assert.equal(native.host, "OpenCode " + CLIENT.version); assert.equal(native.syscallTrace, true); assert(digest(native.tarballSHA256));
  assert.deepEqual(native.reports.map(row => row.case), NATIVE_CASES, "Complete eight-case native proof required");
  for (const row of native.reports) {
    const compact = ["search-difference", "search-limited", "copy-versions", "copy-partial"].includes(row.case);
    assert.equal(row.candidateSHA, sha); assert.equal(row.tarballSHA256, native.tarballSHA256);
    assert.equal(row.nativeToolCalls, 1); assert.equal(row.hostNativeCompletions, 1); assert.equal(row.modelRequests, 2);
    assert.equal(row.syscallTrace, true); assert.equal(row.fixtureModelController, true); assert.equal(row.realModelUtility, false);
    assert.deepEqual(row.configuration, { mode: "lossless", automatic: !row.case.endsWith("disabled"), raw: false });
    assert.equal(row.independentReconstruction, compact); assert.equal(row.untouchedControl, !compact);
    for (const key of ["inputBytes", "outputBytes", "modelBytes"]) assert(Number.isSafeInteger(row[key]) && row[key] > 0);
    assert.equal(row.outputBytes, row.modelBytes); assert.equal(row.outputSHA256, row.modelSHA256);
    assert(digest(row.inputSHA256) && digest(row.outputSHA256));
    if (compact) assert(row.outputBytes < row.inputBytes); else { assert.equal(row.outputBytes, row.inputBytes); assert.equal(row.outputSHA256, row.inputSHA256); }
  }
  assert.equal(resources.platform, "linux"); assert.equal(resources.pass, true);
  assert.deepEqual(resources.cases.map(row => row.label), RESOURCE_CASES, "Complete ten-case resource proof required");
  for (const row of resources.cases) {
    const multiplier = row.label.includes("-16MiB-") ? 4 : 1;
    assert.equal(row.inputBytes, 4 * 1024 * 1024 * multiplier); assert(digest(row.inputSHA256));
    const paired = row.enabled.warmMilliseconds.map((time, i) => time - row.disabled.warmMilliseconds[i]);
    for (const sample of [row.enabled, row.disabled]) {
      assert.equal(sample.inputBytes, row.inputBytes); assert.equal(sample.warmMilliseconds.length, 30);
      assert(sample.warmMilliseconds.every(x => Number.isFinite(x) && x >= 0)); assert(Number.isSafeInteger(sample.peakRSSKiB) && sample.peakRSSKiB > 0);
    }
    assert.deepEqual(row.pairedWarmIncrements, paired);
    assert.equal(row.p95IncrementMilliseconds, [...paired].sort((a, b) => a - b)[28]);
    assert.equal(row.peakRSSIncrementMiB, (row.enabled.peakRSSKiB - row.disabled.peakRSSKiB) / 1024);
    assert(row.p95IncrementMilliseconds <= 250 * multiplier && row.peakRSSIncrementMiB <= 64 * multiplier, "Resource cap exceeded"); assert.equal(row.acceptance, true);
  }
  assert.deepEqual(resources.overLimit, { bytes: 16777217, reason: "input_limit", unchanged: true });
  const candidate = utility.candidate; assert.equal(candidate.kind, "filterAutomatic");
  assert.equal(candidate.builtFiles.length, 97, "Complete qualified JavaScript inventory required");
  assert.equal(new Set(candidate.builtFiles.map(item => safe(item.file))).size, 97);
  assert(candidate.builtFiles.some(item => item.file === "core/automatic.js"));
  for (const item of candidate.builtFiles) assert(item.file.endsWith(".js") && digest(item.sha256));
  assert.equal(candidate.treeSHA256, hash(json(candidate.builtFiles)));
  return { revision: sha, sourceTree: pins.sourceTree, runId: String(run.id), runAttempt: run.run_attempt, runURL: run.html_url,
    tarballSHA256: native.tarballSHA256, builtFiles: candidate.builtFiles, treeSHA256: candidate.treeSHA256 };
}
export function validateCorpus(corpus) {
  assert.equal(corpus.protocol, 8); assert.equal(corpus.system, SYSTEM); assert.equal(typeof corpus.provenance, "string"); assert(corpus.provenance.length);
  assert.equal(corpus.cases.length, 4); assert.equal(new Set(corpus.cases.map(entry => entry.id)).size, 4);
  assert.equal(corpus.trials, 2); assert.deepEqual(corpus.conditions, ["native", "candidate"]); assert.deepEqual(corpus.caseOrder, corpus.cases.map(entry => entry.id));
  assert.equal(corpus.cases.filter(entry => entry.expectedReduction === true).length, 2, "Keep both no-gain controls");
  for (const entry of corpus.cases) {
    assert(/^[a-z][a-z0-9-]*$/.test(entry.id)); assert.equal(typeof entry.expectedReduction, "boolean");
    assert.equal(typeof entry.original, "string"); assert(entry.original.length && typeof entry.question === "string" && entry.question.length);
    assert(entry.call && typeof entry.call.name === "string" && entry.call.arguments && typeof entry.call.arguments === "object");
    assert(Array.isArray(entry.critical) && entry.critical.length && entry.critical.every(x => typeof x === "string" && x.length));
    assert(entry.expected && typeof entry.expected === "object" && !Array.isArray(entry.expected));
  }
  return corpus;
}
export function studyPlan(corpus, views) {
  validateCorpus(corpus); const sessions = [], cells = [], prompts = new Map();
  const cases = corpus.cases.map(entry => ({ ...entry, original: artifact(`inputs/${entry.id}.json`, entry.original),
    candidate: artifact(`views/${entry.id}.json`, views.get(entry.id)) }));
  for (const trial of [1, 2]) for (const [index, entry] of corpus.cases.entries()) {
    for (const condition of (trial + index) % 2 ? ["native", "candidate"] : ["candidate", "native"]) {
      const id = `kafka-${entry.id}-${condition}-${trial}`, text = condition === "native" ? entry.original : views.get(entry.id).toString("utf8");
      const user = `Question:\n${entry.question}\n\nNative call:\n${JSON.stringify(entry.call)}\n\nCompleted result:\n${text}`;
      const prompt = artifact(`prompts/${id}.txt`, user); prompts.set(prompt.file, Buffer.from(user));
      sessions.push({ id, family: "kafka", case: entry.id, condition, trial, prompt });
      cells.push({ family: "kafka", case: entry.id, condition, trial, session: id, reused: false });
    }
  }
  return { cases, sessions, cells, prompts };
}
async function candidateViews(directory, corpus) {
  const { filterAutomatic } = await import(pathToFileURL(path.join(directory, "candidate/dist/core/automatic.js")).href);
  const { assertKafkaSearchExact } = await import(pathToFileURL(path.join(directory, "harness/kafka-search-oracle.ts")).href);
  const views = new Map();
  for (const entry of corpus.cases) {
    const result = filterAutomatic({ source: "mcp", tool: entry.call.name, args: entry.call.arguments, metadata: {},
      output: entry.original, status: "success", completeness: "complete" });
    assert.equal(result.status, entry.expectedReduction ? "reduced" : "passthrough", "Unexpected holdout admission");
    const view = "replacement" in result ? result.replacement : entry.original;
    if (entry.expectedReduction) { assert.equal(result.profile, "auto-kafka-search"); assertKafkaSearchExact(entry.original, view); }
    else assert.equal(view, entry.original, "No-gain control changed");
    views.set(entry.id, Buffer.from(view));
  }
  return views;
}
export async function prepare({ corpus, candidateRoot, ciArtifact, ciRun, pins, pinsSHA256, out }) {
  const pinBytes = await readFile(pins), trusted = checkedPins(pinBytes, pinsSHA256), corpusBytes = await readFile(corpus);
  assert.equal(hash(corpusBytes), trusted.corpusSHA256, "Changed reviewed corpus"); const source = validateCorpus(JSON.parse(corpusBytes));
  const receipts = {}; for (const [key, file] of Object.entries(RECEIPTS)) receipts[key] = await readFile(path.join(ciArtifact, file)); receipts.run = await readFile(ciRun);
  const candidate = validateProvenance(trusted, receipts), assets = new Map(), dist = path.join(path.resolve(candidateRoot), "dist");
  assert.deepEqual((await names(dist)).filter(file => file.endsWith(".js")), candidate.builtFiles.map(item => item.file).sort(), "Build inventory differs");
  for (const item of candidate.builtFiles) { const bytes = await readFile(path.join(dist, safe(item.file))); assert.equal(hash(bytes), item.sha256, "Unqualified candidate build"); assets.set("candidate/dist/" + item.file, bytes); }
  const pkg = await readFile(path.join(candidateRoot, "package.json")); assert(pkg.equals(await readFile(path.join(ROOT, "package.json"))), "Candidate package metadata changed");
  assert.equal(JSON.parse(pkg).name, "hugr-lean"); assert.equal(JSON.parse(pkg).type, "module"); assets.set("candidate/package.json", pkg);
  const protocol = await readFile(path.join(ROOT, "docs/plans/observed-output", PROTOCOL)); assert.equal(hash(protocol), trusted.protocolSHA256, "Changed reviewed protocol"); assets.set(PROTOCOL, protocol);
  const oracle = await readFile(path.join(ROOT, "tests/helpers/kafka-search-oracle.ts")); assert.equal(hash(oracle), trusted.oracleSHA256, "Changed reconstruction oracle"); assets.set("harness/kafka-search-oracle.ts", oracle);
  for (const name of HARNESS) assets.set("harness/" + name, await readFile(path.join(HERE, name)));
  const model = await readFile(path.join(ROOT, "docs/plans/observed-output/client-model-nemotron.json")); assert.equal(hash(model), MODEL_METADATA_SHA256);
  assets.set("client-model.json", model); assets.set("client-config.json", Buffer.from(json(clientConfig(SYSTEM))));
  assets.set("pins.json", pinBytes); assets.set("corpus.json", corpusBytes); for (const [key, bytes] of Object.entries(receipts)) assets.set(`ci/${key}.json`, bytes);
  out = path.resolve(out); await mkdir(out); const files = [], save = async (name, bytes) => { const item = await put(out, name, bytes); files.push(item); return item; };
  for (const [file, bytes] of assets) await save(file, bytes);
  // Import only the fully verified, privately copied build. No CI receipt may be self-authored by that import.
  const views = await candidateViews(out, source), plan = studyPlan(source, views);
  for (const entry of source.cases) { await save(`inputs/${entry.id}.json`, entry.original); await save(`views/${entry.id}.json`, views.get(entry.id)); }
  for (const [file, bytes] of plan.prompts) await save(file, bytes);
  const manifest = { protocol: 8, preparedAt: new Date().toISOString(), pinsSHA256, ...CONTROLS, candidate,
    corpus: artifact("corpus.json", corpusBytes), config: artifact("client-config.json", assets.get("client-config.json")),
    nativeModel: artifact("client-model.json", model), cases: plan.cases, sessions: plan.sessions, cells: plan.cells, files };
  await put(out, "manifest.json", json(manifest)); await put(out, "manifest.sha256", hash(json(manifest)) + "\n");
  await validateBundle(out, hash(json(manifest)), pinsSHA256); return manifest;
}
export async function validateBundle(bundle, manifestSHA256, pinsSHA256) {
  assert(digest(manifestSHA256), "Reviewed manifest SHA-256 is required"); const raw = await readFile(path.join(bundle, "manifest.json"));
  assert.equal(hash(raw), manifestSHA256, "Changed reviewed manifest"); assert.equal((await readFile(path.join(bundle, "manifest.sha256"), "utf8")).trim(), manifestSHA256);
  const manifest = JSON.parse(raw); assert.equal(manifest.protocol, 8); assert.equal(manifest.pinsSHA256, pinsSHA256);
  assert(Array.isArray(manifest.files)); assert.equal(new Set(manifest.files.map(item => safe(item.file))).size, manifest.files.length);
  assert.deepEqual(await names(bundle), [...manifest.files.map(item => item.file), "manifest.json", "manifest.sha256"].sort(), "Unindexed or missing frozen file");
  const files = new Map(); for (const item of manifest.files) files.set(item.file, await verified(bundle, item));
  const trusted = checkedPins(files.get("pins.json"), pinsSHA256), candidate = validateProvenance(trusted,
    Object.fromEntries([...Object.keys(RECEIPTS), "run"].map(key => [key, files.get(`ci/${key}.json`)])));
  assert.deepEqual(manifest.candidate, candidate); for (const [key, value] of Object.entries(CONTROLS)) assert.deepEqual(manifest[key], value, `Changed fixed control: ${key}`);
  validateResponseIdentity(manifest.expectedResponseModel, manifest.expectedResponseProvider);
  assert.equal(hash(files.get("corpus.json")), trusted.corpusSHA256); const corpus = validateCorpus(JSON.parse(files.get("corpus.json")));
  assert.deepEqual(manifest.corpus, artifact("corpus.json", files.get("corpus.json")));
  const fixed = ["pins.json", "corpus.json", "candidate/package.json", PROTOCOL, "harness/kafka-search-oracle.ts", "client-model.json", "client-config.json"];
  assert.equal(hash(files.get(PROTOCOL)), trusted.protocolSHA256); assert(files.get(PROTOCOL).equals(await readFile(path.join(ROOT, "docs/plans/observed-output", PROTOCOL))));
  assert.equal(hash(files.get("harness/kafka-search-oracle.ts")), trusted.oracleSHA256); assert(files.get("harness/kafka-search-oracle.ts").equals(await readFile(path.join(ROOT, "tests/helpers/kafka-search-oracle.ts"))));
  assert(files.get("candidate/package.json").equals(await readFile(path.join(ROOT, "package.json"))), "Changed package metadata");
  for (const item of candidate.builtFiles) { const file = "candidate/dist/" + item.file; fixed.push(file); assert.equal(hash(files.get(file)), item.sha256, "Changed qualified build"); }
  for (const name of HARNESS) { const file = "harness/" + name; fixed.push(file); assert(files.get(file).equals(await readFile(path.join(HERE, name))), "Run the frozen harness"); }
  for (const key of [...Object.keys(RECEIPTS), "run"]) fixed.push(`ci/${key}.json`);
  assert.equal(hash(files.get("client-model.json")), MODEL_METADATA_SHA256); const config = JSON.parse(files.get("client-config.json")); assert.deepEqual(config, clientConfig(SYSTEM));
  assert.deepEqual(manifest.config, artifact("client-config.json", files.get("client-config.json"))); assert.deepEqual(manifest.nativeModel, artifact("client-model.json", files.get("client-model.json")));
  const views = new Map(corpus.cases.map(entry => [entry.id, files.get(`views/${entry.id}.json`)])), plan = studyPlan(corpus, views);
  for (const key of ["cases", "sessions", "cells"]) assert.deepEqual(manifest[key], plan[key], `Changed complete study ${key}`);
  for (const entry of corpus.cases) {
    for (const [name, bytes] of [[`inputs/${entry.id}.json`, Buffer.from(entry.original)], [`views/${entry.id}.json`, views.get(entry.id)]]) { fixed.push(name); assert(files.get(name).equals(bytes), "Changed original/view bytes"); }
  }
  for (const [name, bytes] of plan.prompts) { fixed.push(name); assert(files.get(name).equals(bytes), "Changed frozen prompt"); }
  assert.deepEqual([...files.keys()].sort(), fixed.sort(), "Unexpected frozen artifact");
  for (const [id, bytes] of await candidateViews(bundle, corpus)) assert(bytes.equals(views.get(id)), "View differs from qualified candidate reconstruction");
  return { raw, manifest, config, modelBytes: files.get("client-model.json") };
}
export const shouldStop = row => row.structuralSuccess !== true || !!row.error || !!row.policyViolation || !Number.isSafeInteger(row.usage?.primaryTokens) || row.usage.primaryTokens <= 0;
export function studySummary(manifest, rows) {
  const ids = new Set(manifest.sessions.map(session => session.id)); assert.equal(new Set(rows.map(row => row.id)).size, rows.length, "Duplicate result row"); assert(rows.every(row => ids.has(row.id)), "Unplanned result row");
  const known = row => Number.isSafeInteger(row?.usage?.primaryTokens) && row.usage.primaryTokens > 0, primaryTotals = {};
  const qualified = row => known(row) && !shouldStop(row);
  for (const condition of ["native", "candidate"]) {
    const selected = manifest.sessions.filter(session => session.condition === condition).map(session => rows.find(row => row.id === session.id));
    primaryTotals[condition] = selected.length === 8 && selected.every(qualified) ? selected.reduce((n, row) => n + row.usage.primaryTokens, 0) : null;
  }
  return { status: "unpromoted; independent agent semantic grading required", protocol: 8, plannedSessions: manifest.sessions.length,
    attemptedSessions: rows.some(row => row.attempted == null) ? null : rows.filter(row => row.attempted).length,
    knownAttemptedSessions: rows.filter(row => row.attempted === true).length, structurallyQualifiedSessions: rows.filter(qualified).length,
    observedModelCalls: rows.some(row => row.attempted == null || (row.attempted && (!Number.isSafeInteger(row.observedModelCalls) || row.observedModelCalls < 0))) ? null : rows.reduce((n, row) => n + (row.observedModelCalls ?? 0), 0),
    providerRequestCount: null, knownPhysicalSubtotal: rows.filter(known).reduce((n, row) => n + row.usage.primaryTokens, 0),
    primaryTokens: Object.values(primaryTotals).every(value => value !== null) ? primaryTotals.native + primaryTotals.candidate : null,
    primaryTotals, reductionVsNative: primaryTotals.native > 0 && primaryTotals.candidate !== null ? 1 - primaryTotals.candidate / primaryTotals.native : null,
    allCriticalAnswersCorrect: null, limitation: "Synthetic fixed interpretation corpus; SDK usage includes all native attempts and unsuccessful answers, not provider HTTP request count." };
}
export async function run({ bundle, out, opencode, manifestSHA256, pinsSHA256 }) {
  bundle = path.resolve(bundle); out = path.resolve(out); opencode = path.resolve(opencode);
  const { raw, manifest, config, modelBytes } = await validateBundle(bundle, manifestSHA256, pinsSHA256);
  assert.equal(process.platform, "linux");
  assert.equal(hash(await readFile(opencode)), CLIENT.binarySHA256); await mkdir(out);
  const runtime = path.join(out, "runtime"), cwd = path.join(runtime, "cwd"); await mkdir(cwd, { recursive: true }); await mkdir(path.join(runtime, "config/opencode"), { recursive: true });
  const env = clientEnvironment(runtime, config), stop = new AbortController(), rows = [], usedSessions = new Set(); let blocked = false, setupError, lastSessionStart;
  const interrupt = () => stop.abort(); process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt);
  await put(out, "manifest.json", raw); await put(out, "run.json", json({ startedAt: new Date().toISOString(), manifestSHA256, pinsSHA256, client: CLIENT, cwd, retries: CONTROLS.cap.nativeRetries, operatorRetries: 0 }));
  try {
    try {
      const version = await execute(opencode, ["--version"], { cwd, env, timeout: 30000, signal: stop.signal }); assert.equal(version.exitCode, 0); assert.equal(version.stdout.trim(), CLIENT.version);
      const metadata = await execute(opencode, ["models", MODEL.providerID, "--verbose"], { cwd, env, timeout: 60000, signal: stop.signal }); assert.equal(metadata.exitCode, 0); validateModel(metadata.stdout, JSON.parse(modelBytes));
      await put(out, "client-model.json", modelBytes);
      const cfg = await execute(opencode, ["debug", "config"], { cwd, env, timeout: 60000, signal: stop.signal });
      const agent = await execute(opencode, ["debug", "agent", "utility-replay"], { cwd, env, timeout: 60000, signal: stop.signal }); assert.equal(cfg.exitCode, 0); assert.equal(agent.exitCode, 0);
      validateConfiguration(JSON.parse(cfg.stdout), JSON.parse(agent.stdout), config);
      await put(out, "configuration-validation.json", json({ valid: true, expected: config, allToolsDisabled: true }));
    } catch (error) { setupError = error.message; blocked = true; }
    for (const planned of manifest.sessions) {
      let row = { id: planned.id, attempted: false, structuralSuccess: false, usage: { primaryTokens: null } };
      let enteredObserver = false;
      if (!blocked && !stop.signal.aborted && lastSessionStart !== undefined) {
        try { const wait = SESSION_INTERVAL - (performance.now() - lastSessionStart); if (wait > 0) await delay(Math.ceil(wait), undefined, { signal: stop.signal }); } catch { blocked = true; }
      }
      if (blocked || stop.signal.aborted) row.error = setupError ?? "unattempted after observation/policy/access block or interruption";
      else try {
        const user = (await verified(bundle, planned.prompt)).toString("utf8"); row.startedAt = new Date().toISOString(); await put(out, `${planned.id}/started.json`, json(row)); lastSessionStart = performance.now();
        enteredObserver = true;
        const result = await observeNativeSession({ opencode, cwd, env, user, system: manifest.system, signal: stop.signal, timeout: 300000,
          expectedResponseModel: manifest.expectedResponseModel, expectedResponseProvider: manifest.expectedResponseProvider,
          onAccessBlock: () => { blocked = true; }, save: (name, bytes) => put(out, `${planned.id}/${name}`, bytes) });
        row = { ...row, ...result.analysis, attempted: result.attempted, error: result.error, elapsedMilliseconds: result.elapsedMilliseconds };
        if (result.nativeSessionID) {
          if (usedSessions.has(result.nativeSessionID)) { row.error = "Native session reused"; row.structuralSuccess = false; row.usage.primaryTokens = null; }
          usedSessions.add(result.nativeSessionID);
        }
        if (shouldStop(row)) blocked = true;
      } catch (error) { row.error = error.message; if (enteredObserver) row.attempted = null; blocked = true; }
      rows.push(row); await put(out, `${planned.id}/result.json`, json(row)); console.log(`${planned.id}: ${row.structuralSuccess ? "awaiting semantic grading" : "unsuccessful/unattempted"}`);
    }
  } finally { process.removeListener("SIGINT", interrupt); process.removeListener("SIGTERM", interrupt); }
  await put(out, "grading-template.json", json(manifest.sessions.map(session => ({ session: session.id, reviewers: [], correctness: null,
    critical: manifest.cases.find(entry => entry.id === session.case).critical.map(criterion => ({ criterion, answered: null, correct: null, evidence: "" })), unsupportedClaims: [], notes: "" }))));
  await put(out, "report.json", json(studySummary(manifest, rows))); return { manifest, rows };
}
export async function main(argv = process.argv.slice(2)) {
  const { values: options } = parseArgs({ args: argv, options: { ...Object.fromEntries(["corpus", "candidate-root", "ci-artifact", "ci-run", "pins", "pins-sha", "out", "bundle", "manifest-sha", "opencode"].map(key => [key, { type: "string" }])), run: { type: "boolean" }, help: { type: "boolean" } } });
  if (options.help) { console.log("Prepare offline with node --import tsx: --corpus FILE --candidate-root PACKAGE --ci-artifact DIR --ci-run FILE --pins FILE --pins-sha REVIEWED_SHA --out NEW_DIR\nRun: --run --bundle DIR --manifest-sha REVIEWED_SHA --pins-sha REVIEWED_SHA --out NEW_DIR --opencode PINNED_BINARY"); return; }
  assert(options.out && options["pins-sha"], "Fresh --out and reviewed --pins-sha are required");
  if (options.run) {
    assert(options.bundle && options["manifest-sha"] && options.opencode); for (const key of ["corpus", "candidate-root", "ci-artifact", "ci-run", "pins"]) assert(!options[key], "Preparation options cannot alter replay");
    await run({ ...options, manifestSHA256: options["manifest-sha"], pinsSHA256: options["pins-sha"] });
  } else {
    for (const key of ["bundle", "manifest-sha", "opencode"]) assert(!options[key], "Client execution requires --run");
    for (const key of ["corpus", "candidate-root", "ci-artifact", "ci-run", "pins"]) assert(options[key], `Missing --${key}`);
    await prepare({ ...options, candidateRoot: options["candidate-root"], ciArtifact: options["ci-artifact"], ciRun: options["ci-run"], pinsSHA256: options["pins-sha"] }); console.log("Prepared 16 fresh sessions; no client or provider executed.");
  }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(error => { console.error(error.message); process.exitCode = 1; });