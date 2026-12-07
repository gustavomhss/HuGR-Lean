#!/usr/bin/env node
// Protocol 7: one complete Kafka-only replay. Preparation and validation are offline.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile, lstat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { CLIENT, MODEL, MODEL_METADATA_SHA256, SESSION_INTERVAL, clientConfig, clientEnvironment,
  validateResponseIdentity, validateConfiguration, validateModel, execute, observeNativeSession } from "./utility-client.mjs";
import { summarize } from "./utility-client-evidence.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
export const PRIOR_MANIFEST = "dee2a3dedfee0ae64b8607478da3de07480c795e63eb6aa0c8d1856fc5440e25";
export const PRIOR_REPORT = "62930906f95e3f53a7173b76d47d3a6b4949ff99c5ea38cfe6a585d688254872";
export const SOURCE_TREE = "cc96242d24a44fc9551daf9163ad0c600f330541";
export const VIEWS = {
  difference: [2280, "56b6e9a0076b5857492995e912bd35066b102d81e5cbf30007ee2d628226a6c4"],
  identities: [1135, "0ae3ab335de5b26382161dac08536388aeb94ad8491f4c2141cdc6bcccf790f9"],
  limited: [1256, "0bd7159bfb4297f66a2afcccdefebc763f2d0aaea9fe0ced73715ac3de6f4eff"],
  "no-gain": [154, "a581f0dce0820495069c8b6955d1d81a4ae42d0aa51f83d8c0fb60d0c5c2538f"],
};
const PEER = {
  "peer-adjudication.json": "c915af37fd209b69061cb78652de4566903555277a40fb50e49b54b0e29b6dcb",
  "PEER-ADJUDICATION.md": "8804123bf1c51d5f68e5ff8554a9865eea37bea5830d334741883b5ddf70ac43",
  "house-acceptance.json": "8ddf13b38cb49cb1c577aa82ea3358dc1b3fff9f9cdb4e70dcf660183cf49c31",
};
const PROTOCOL = "CLIENT-UTILITY-KAFKA-REVISION-PROTOCOL.md", ORACLE = "d3ae38604203dc7a80c45c6d657f7de1fd846c7fb2ef8163f4e58e501314ca4a";
const HARNESS = ["utility-client.mjs", "utility-client-evidence.mjs", "utility-client-native-events.mjs", "utility-kafka-revision.mjs"];
const COMMON = ["client", "model", "historicalModel", "system", "environment", "argv", "lifecycle", "cap", "grading", "observation", "expectedResponseModel", "expectedResponseProvider"];
const RECEIPTS = { identity: "observed-candidate.json", native: "observed-native/proof/report.json", utility: "observed-utility/manifest.json" };
const QUALIFIED_CI = {
  identity: "afca13d308f7c7fe2b690cc22322c2320aa88c459bfd3cf0d5baa3f12c0b0e0a",
  native: "2b377f657599169e471a311b992d2133ef29a4e59f3671915f4c38725da55efb",
  utility: "62f7eb7313df069c38950edfb363d7388963546c23efa192b0de2b6ff111ec52",
  run: "a87bebac8b3761beda1748f293de1bed7aeb06bfcad6a7c38f0a51454941e8fe",
};
const json = value => JSON.stringify(value, null, 2) + "\n", hash = bytes => createHash("sha256").update(bytes).digest("hex");
const safe = name => { assert(typeof name === "string" && !path.isAbsolute(name) && !name.includes("\\") && name.split("/").every(p => p && p !== "." && p !== ".."), "Unsafe frozen path"); return name; };
const artifact = (file, bytes) => ({ file: safe(file), bytes: Buffer.byteLength(bytes), sha256: hash(bytes) });
const prefix = (item, directory) => ({ ...item, file: directory + safe(item.file) });
async function put(root, name, bytes) { const item = artifact(name, bytes); await mkdir(path.dirname(path.join(root, name)), { recursive: true }); await writeFile(path.join(root, name), bytes, { flag: "wx", mode: 0o444 }); return item; }
async function verified(root, item) {
  const file = path.join(root, safe(item.file)); assert((await lstat(file)).isFile(), "Frozen artifact must be regular");
  const bytes = await readFile(file); assert.equal(bytes.length, item.bytes); assert.equal(hash(bytes), item.sha256, `Changed frozen file: ${item.file}`); return bytes;
}
async function names(root, base = "") {
  const result = [];
  for (const entry of await readdir(path.join(root, base), { withFileTypes: true })) {
    const name = safe(base + entry.name);
    if (entry.isDirectory()) result.push(...await names(root, name + "/"));
    else { assert(entry.isFile(), "No symlinks or special files in a frozen tree"); result.push(name); }
  }
  return result.sort();
}
async function indexed(root, manifest) {
  assert(Array.isArray(manifest.files)); assert.equal(new Set(manifest.files.map(f => safe(f.file))).size, manifest.files.length, "Duplicate indexed file");
  assert.deepEqual(await names(root), [...manifest.files.map(f => f.file), "manifest.json", "manifest.sha256", "report.json"].sort(), "Unindexed or missing bundle file");
  const files = new Map(); for (const item of manifest.files) files.set(item.file, await verified(root, item)); return files;
}
async function prior(root) {
  const raw = await readFile(path.join(root, "manifest.json")); assert.equal(hash(raw), PRIOR_MANIFEST, "Use the executed, frozen protocol 6 bundle");
  assert.equal((await readFile(path.join(root, "manifest.sha256"), "utf8")).trim(), PRIOR_MANIFEST);
  const source = JSON.parse(raw), files = await indexed(root, source);
  assert.equal(source.protocol, 6); assert.deepEqual(source.model, MODEL); assert.deepEqual(source.client, CLIENT);
  validateResponseIdentity(source.expectedResponseModel, source.expectedResponseProvider);
  assert.equal(source.expectedResponseModel, MODEL.modelID); assert.equal(source.expectedResponseProvider, "Nvidia");
  assert.deepEqual(JSON.parse(files.get(source.config.file)), clientConfig(source.system)); assert.equal(hash(files.get(source.nativeModel.file)), MODEL_METADATA_SHA256);
  for (const file of ["manifest.json", "manifest.sha256", "report.json"]) files.set(file, await readFile(path.join(root, file)));
  return { raw, source, files };
}
export function validateProvenance(...raw) {
  for (const [index, key] of Object.keys(QUALIFIED_CI).entries()) assert.equal(hash(raw[index]), QUALIFIED_CI[key], `Changed qualified CI receipt: ${key}`);
  const [identity, native, utility, run] = raw.map(bytes => JSON.parse(bytes));
  const sha = identity.candidateSha; assert(/^[0-9a-f]{40}$/.test(sha ?? ""), "Missing candidate SHA");
  for (const value of [identity.checkoutSha, identity.githubSha, identity.workflowSha, run.head_sha, native.candidateSHA, utility.sourceRevision, utility.candidate?.revision]) assert.equal(value, sha, "Candidate/CI SHA mismatch");
  assert.equal(identity.status, "verified"); assert.equal(identity.repository, "gustavomhss/HuGR-Lean");
  assert.equal(identity.sourceTree, SOURCE_TREE); assert.equal(identity.event, "push"); assert.equal(run.event, identity.event);
  assert.equal(String(identity.runId), String(run.id)); assert(/^[1-9]\d*$/.test(String(run.id)));
  assert(Number.isSafeInteger(run.run_attempt) && run.run_attempt > 0); assert.equal(Number(identity.runAttempt), run.run_attempt); assert.equal(run.status, "completed"); assert.equal(run.conclusion, "success");
  assert.equal(run.html_url, `https://github.com/gustavomhss/HuGR-Lean/actions/runs/${run.id}`);
  assert.equal(native.host, "OpenCode " + CLIENT.version); assert.equal(native.syscallTrace, true); assert(/^[0-9a-f]{64}$/.test(native.tarballSHA256 ?? ""));
  const ids = ["search-difference", "search-limited", "search-no-gain", "search-disabled", "copy-versions", "copy-partial", "copy-no-gain", "copy-disabled"];
  assert.deepEqual(native.reports.map(r => r.case), ids, "Complete native eight-case proof required");
  for (const row of native.reports) {
    const compact = ["search-difference", "search-limited", "copy-versions", "copy-partial"].includes(row.case);
    assert.equal(row.candidateSHA, sha); assert.equal(row.tarballSHA256, native.tarballSHA256);
    assert.equal(row.nativeToolCalls, 1); assert.equal(row.hostNativeCompletions, 1); assert.equal(row.modelRequests, 2); assert.equal(row.syscallTrace, true);
    assert.equal(row.fixtureModelController, true); assert.equal(row.realModelUtility, false);
    assert.deepEqual(row.configuration, { mode: "lossless", automatic: !row.case.endsWith("disabled"), raw: false });
    assert.equal(row.independentReconstruction, compact); assert.equal(row.untouchedControl, !compact);
    assert(Number.isSafeInteger(row.inputBytes) && row.inputBytes > 0 && Number.isSafeInteger(row.outputBytes) && row.outputBytes > 0);
    assert.equal(row.outputBytes, row.modelBytes); assert.equal(row.outputSHA256, row.modelSHA256);
    for (const value of [row.inputSHA256, row.outputSHA256]) assert(/^[0-9a-f]{64}$/.test(value ?? ""));
    if (compact) assert(row.outputBytes < row.inputBytes); else { assert.equal(row.outputBytes, row.inputBytes); assert.equal(row.outputSHA256, row.inputSHA256); }
  }
  assert.equal(utility.candidate.kind, "filterAutomatic"); const builtFiles = utility.candidate.builtFiles;
  assert(Array.isArray(builtFiles) && builtFiles.length > 0); assert.equal(new Set(builtFiles.map(f => safe(f.file))).size, builtFiles.length);
  assert(builtFiles.some(f => f.file === "core/automatic.js"));
  for (const item of builtFiles) assert(item.file.endsWith(".js") && /^[0-9a-f]{64}$/.test(item.sha256));
  assert.equal(utility.candidate.treeSHA256, hash(json(builtFiles)));
  return { revision: sha, sourceTree: SOURCE_TREE, runId: String(run.id), runURL: run.html_url,
    tarballSHA256: native.tarballSHA256, builtFiles, treeSHA256: utility.candidate.treeSHA256 };
}
export function revisionPlan(source, files, views) {
  const cases = source.cases.filter(c => c.family === "kafka"), selected = source.sessions.filter(s => s.family === "kafka"), cells = source.cells.filter(c => c.family === "kafka");
  assert.deepEqual(cases.map(c => c.id), Object.keys(VIEWS)); assert.equal(selected.length, 18); assert.equal(cells.length, 24);
  const prompts = new Map(), sessions = selected.map(({ request, prompt, ...session }) => {
    let user = files.get(prompt.file).toString("utf8");
    if (session.condition === "candidate") {
      const entry = cases.find(c => c.id === session.case), old = files.get(`historical/views/kafka/${entry.id}.txt`).toString("utf8");
      const head = `Question:\n${entry.question}\n\nNative call:\n${JSON.stringify(entry.call)}\n\nCompleted result:\n`;
      assert.equal(user, head + old, "Prior candidate prompt has unexpected framing"); user = head + views.get(entry.id).toString("utf8");
    }
    const name = `prompts/${session.id}.txt`; prompts.set(name, Buffer.from(user));
    return { ...session, historicalRequest: prefix(request, "prior/historical/"), prompt: artifact(name, user) };
  });
  for (const entry of cases) { const view = views.get(entry.id); assert.equal(view?.length, VIEWS[entry.id][0]); assert.equal(hash(view), VIEWS[entry.id][1], "Unreviewed candidate view"); }
  return { cases: cases.map(c => ({ ...c, historicalViewSHA256: c.viewSHA256, viewSHA256: VIEWS[c.id][1],
    transformation: { ...c.transformation, outputBytes: VIEWS[c.id][0] } })), cells, sessions, prompts };
}
const preparedReport = () => ({ status: "prepared; no client or provider executed", sessions: 18, cells: 24, primaryTokens: null, promotion: "blocked" });
export async function prepare({ bundle, out, candidateRoot, ciArtifact, ciRun, priorReport }) {
  const previous = await prior(path.resolve(bundle)), { source, files } = previous;
  const report = await readFile(priorReport); assert.equal(hash(report), PRIOR_REPORT, "First-round report changed");
  const receipts = {}; for (const [key, file] of Object.entries(RECEIPTS)) receipts[key] = await readFile(path.join(ciArtifact, file)); receipts.run = await readFile(ciRun);
  const candidate = validateProvenance(...["identity", "native", "utility", "run"].map(k => receipts[k]));
  const build = new Map(), dist = path.join(path.resolve(candidateRoot), "dist");
  assert.deepEqual((await names(dist)).filter(f => f.endsWith(".js")), candidate.builtFiles.map(f => f.file).sort(), "Build file inventory differs");
  for (const item of candidate.builtFiles) { const bytes = await readFile(path.join(dist, safe(item.file))); assert.equal(hash(bytes), item.sha256, "Unverified candidate build"); build.set(item.file, bytes); }
  const pkg = await readFile(path.join(candidateRoot, "package.json")); assert.equal(JSON.parse(pkg).name, "hugr-lean"); assert.equal(JSON.parse(pkg).type, "module");
  const oracleBytes = await readFile(path.join(ROOT, "tests/helpers/kafka-search-oracle.ts")); assert.equal(hash(oracleBytes), ORACLE);
  const { assertKafkaSearchExact, reconstructKafkaSearch } = await import(pathToFileURL(path.join(ROOT, "tests/helpers/kafka-search-oracle.ts")).href);
  const { filterAutomatic } = await import(pathToFileURL(path.join(dist, "core/automatic.js")).href); assert.equal(typeof filterAutomatic, "function");
  const views = new Map();
  for (const entry of source.cases.filter(c => c.family === "kafka")) {
    const original = files.get(`historical/inputs/fixtures/observed-output/kafka/native/${entry.id}.text.json`).toString("utf8"); assert.equal(hash(original), entry.originalSHA256);
    const result = filterAutomatic({ source: "mcp", tool: entry.call.name, args: entry.call.arguments, metadata: {}, output: original, status: "success", completeness: "complete" });
    const view = "replacement" in result ? result.replacement : original;
    assert.equal(result.status, entry.id === "no-gain" ? "passthrough" : "reduced");
    if (entry.id !== "no-gain") { assertKafkaSearchExact(original, view); assert.equal(reconstructKafkaSearch(view), original); } else assert.equal(view, original);
    views.set(entry.id, Buffer.from(view));
  }
  const plan = revisionPlan(source, files, views), indexedFiles = []; out = path.resolve(out); await mkdir(out);
  const save = async (name, bytes) => { const item = await put(out, name, bytes); indexedFiles.push(item); return item; };
  for (const [file, bytes] of files) await save("prior/" + file, bytes); await save("prior-result.json", report);
  for (const [key, bytes] of Object.entries(receipts)) await save(`ci/${key}.json`, bytes);
  await save("candidate/package.json", pkg); for (const [file, bytes] of build) await save("candidate/dist/" + file, bytes);
  await save(PROTOCOL, await readFile(path.join(ROOT, "docs/plans/observed-output", PROTOCOL)));
  for (const [file, expected] of Object.entries(PEER)) { const bytes = await readFile(path.join(ROOT, "fixtures/observed-output/utility-client/nemotron/corpus-v6/peer-review", file)); assert.equal(hash(bytes), expected, "Peer adjudication changed"); await save("peer-review/" + file, bytes); }
  for (const name of HARNESS) { const bytes = await readFile(path.join(HERE, name)); if (name !== "utility-kafka-revision.mjs") assert.equal(hash(bytes), hash(files.get("harness/" + name)), "Protocol 6 observer changed"); await save("harness/" + name, bytes); }
  await save("harness/kafka-search-oracle.ts", oracleBytes);
  for (const [id, bytes] of views) await save(`views/kafka/${id}.txt`, bytes);
  for (const [file, bytes] of plan.prompts) await save(file, bytes);
  const manifest = { protocol: 7, priorManifestSHA256: PRIOR_MANIFEST, priorReportSHA256: PRIOR_REPORT, preparedAt: new Date().toISOString(),
    ...Object.fromEntries(COMMON.map(key => [key, source[key]])), candidate, config: prefix(source.config, "prior/"), nativeModel: prefix(source.nativeModel, "prior/"),
    cases: plan.cases, sessions: plan.sessions, cells: plan.cells, files: indexedFiles };
  await put(out, "manifest.json", json(manifest)); await put(out, "manifest.sha256", hash(json(manifest)) + "\n"); await put(out, "report.json", json(preparedReport()));
  await validateBundle(out, hash(json(manifest))); return manifest;
}
export async function validateBundle(bundle, expectedManifestSHA256) {
  assert(/^[0-9a-f]{64}$/.test(expectedManifestSHA256 ?? ""), "The reviewed manifest SHA-256 is required");
  const raw = await readFile(path.join(bundle, "manifest.json")); assert.equal(hash(raw), expectedManifestSHA256, "Changed reviewed manifest");
  assert.equal((await readFile(path.join(bundle, "manifest.sha256"), "utf8")).trim(), expectedManifestSHA256);
  const manifest = JSON.parse(raw), files = await indexed(bundle, manifest), { source, files: old } = await prior(path.join(bundle, "prior"));
  assert.equal(manifest.protocol, 7); assert.equal(manifest.priorManifestSHA256, PRIOR_MANIFEST); assert.equal(manifest.priorReportSHA256, PRIOR_REPORT);
  assert.equal(hash(files.get("prior-result.json")), PRIOR_REPORT); assert.deepEqual(JSON.parse(await readFile(path.join(bundle, "report.json"))), preparedReport());
  for (const key of COMMON) assert.deepEqual(manifest[key], source[key], `Frozen common control changed: ${key}`);
  assert.deepEqual(manifest.config, prefix(source.config, "prior/")); assert.deepEqual(manifest.nativeModel, prefix(source.nativeModel, "prior/"));
  const candidate = validateProvenance(...["identity", "native", "utility", "run"].map(k => files.get(`ci/${k}.json`))); assert.deepEqual(manifest.candidate, candidate);
  const expected = [...old.keys()].map(f => "prior/" + f).concat(["prior-result.json", "candidate/package.json", PROTOCOL, "harness/kafka-search-oracle.ts"]);
  for (const key of ["identity", "native", "utility", "run"]) expected.push(`ci/${key}.json`);
  for (const item of candidate.builtFiles) { const name = "candidate/dist/" + item.file; expected.push(name); assert.equal(hash(files.get(name)), item.sha256, "Frozen build changed"); }
  const pkg = JSON.parse(files.get("candidate/package.json")); assert.equal(pkg.name, "hugr-lean"); assert.equal(pkg.type, "module");
  for (const name of HARNESS) {
    expected.push("harness/" + name); assert.equal(hash(files.get("harness/" + name)), hash(await readFile(path.join(HERE, name))), "Run the frozen harness");
    if (name !== "utility-kafka-revision.mjs") assert.equal(hash(files.get("harness/" + name)), hash(old.get("harness/" + name)), "Protocol 6 observer changed");
  }
  assert.equal(hash(files.get("harness/kafka-search-oracle.ts")), ORACLE);
  for (const [file, digest] of Object.entries(PEER)) { expected.push("peer-review/" + file); assert.equal(hash(files.get("peer-review/" + file)), digest, "Peer adjudication changed"); }
  const views = new Map(); for (const id of Object.keys(VIEWS)) { const name = `views/kafka/${id}.txt`; expected.push(name); views.set(id, files.get(name)); }
  const plan = revisionPlan(source, old, views);
  for (const key of ["cases", "sessions", "cells"]) assert.deepEqual(manifest[key], plan[key], `Changed complete Kafka ${key}`);
  for (const [name, bytes] of plan.prompts) { expected.push(name); assert(files.get(name).equals(bytes), "Changed frozen prompt"); }
  assert.deepEqual([...files.keys()].sort(), expected.sort(), "Unexpected active frozen artifact");
  return { raw, manifest, config: JSON.parse(files.get(manifest.config.file)), modelBytes: files.get(manifest.nativeModel.file) };
}
export function kafkaSummary(manifest, rows) { const result = summarize(manifest, rows); return { ...result, families: { kafka: result.families.kafka } }; }
export const shouldStop = row => row.structuralSuccess !== true || !!row.error || !!row.policyViolation || row.usage?.primaryTokens == null;
export async function run({ bundle, out, opencode, manifestSHA256 }) {
  assert.equal(process.platform, "linux"); bundle = path.resolve(bundle); out = path.resolve(out); opencode = path.resolve(opencode);
  const { raw, manifest, config, modelBytes } = await validateBundle(bundle, manifestSHA256);
  assert.equal(hash(await readFile(opencode)), CLIENT.binarySHA256); await mkdir(out);
  const runtime = path.join(out, "runtime"), cwd = path.join(runtime, "cwd"); await mkdir(cwd, { recursive: true }); await mkdir(path.join(runtime, "config/opencode"), { recursive: true });
  const env = clientEnvironment(runtime, config), stop = new AbortController(), rows = [], usedSessions = new Set(); let blocked = false, setupError, lastSessionStart;
  const interrupt = () => stop.abort(); process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt);
  await put(out, "manifest.json", raw); await put(out, "run.json", json({ startedAt: new Date().toISOString(), manifestSHA256, client: CLIENT, cwd,
    nativeAccess: "inherited default provider/data identity; no login, key rotation or provider endpoint override", observation: manifest.observation }));
  try {
    const version = await execute(opencode, ["--version"], { cwd, env, timeout: 30000, signal: stop.signal }); assert.equal(version.exitCode, 0); assert.equal(version.stdout.trim(), CLIENT.version);
    const metadata = await execute(opencode, ["models", MODEL.providerID, "--verbose"], { cwd, env, timeout: 60000, signal: stop.signal }); assert.equal(metadata.exitCode, 0); validateModel(metadata.stdout, JSON.parse(modelBytes));
    await put(out, "client-model.json", modelBytes);
    const cfg = await execute(opencode, ["debug", "config"], { cwd, env, timeout: 60000, signal: stop.signal });
    const agent = await execute(opencode, ["debug", "agent", "utility-replay"], { cwd, env, timeout: 60000, signal: stop.signal }); assert.equal(cfg.exitCode, 0); assert.equal(agent.exitCode, 0);
    validateConfiguration(JSON.parse(cfg.stdout), JSON.parse(agent.stdout), config);
    await put(out, "configuration-validation.json", json({ valid: true, expected: config, agentName: "utility-replay", model: MODEL.native, allToolsDisabled: true }));
  } catch (e) { setupError = e.message; blocked = true; }
  try { for (const planned of manifest.sessions) {
    let row = { id: planned.id, attempted: false, structuralSuccess: false, usage: { primaryTokens: null } };
    if (!blocked && !stop.signal.aborted && lastSessionStart !== undefined) {
      let wait; try { while ((wait = SESSION_INTERVAL - (performance.now() - lastSessionStart)) > 0) await delay(Math.ceil(wait), undefined, { signal: stop.signal }); } catch { blocked = true; }
    }
    if (blocked || stop.signal.aborted) row.error = setupError ?? "not attempted after access/instrumentation block or interruption";
    else {
      const user = (await verified(bundle, planned.prompt)).toString("utf8"); row.startedAt = new Date().toISOString(); await put(out, `${planned.id}/started.json`, json(row)); lastSessionStart = performance.now();
      const result = await observeNativeSession({ opencode, cwd, env, user, system: manifest.system, signal: stop.signal,
        expectedResponseModel: manifest.expectedResponseModel, expectedResponseProvider: manifest.expectedResponseProvider,
        onAccessBlock: () => { blocked = true; }, save: (name, bytes) => put(out, `${planned.id}/${name}`, bytes) });
      row = { ...row, ...result.analysis, attempted: result.attempted, error: result.error, elapsedMilliseconds: result.elapsedMilliseconds };
      if (result.nativeSessionID) { if (usedSessions.has(result.nativeSessionID)) { row.error = "Native session was reused"; row.usage.primaryTokens = null; row.structuralSuccess = false; } usedSessions.add(result.nativeSessionID); }
      if (shouldStop(row)) blocked = true;
    }
    rows.push(row); await put(out, `${planned.id}/result.json`, json(row)); console.log(`${planned.id}: ${row.structuralSuccess ? "awaiting agent semantic grading" : "unsuccessful/unattempted"}`);
  } } finally { process.removeListener("SIGINT", interrupt); process.removeListener("SIGTERM", interrupt); }
  await put(out, "grading-template.json", json(manifest.sessions.map(s => ({ session: s.id, reviewers: [], correctness: null,
    critical: manifest.cases.find(c => c.id === s.case).critical.map(criterion => ({ criterion, answered: null, correct: null, evidence: "" })), unsupportedClaims: [], notes: "" }))));
  await put(out, "report.json", json(kafkaSummary(manifest, rows))); return { manifest, rows };
}
export async function main(argv = process.argv.slice(2)) {
  const { values: options } = parseArgs({ args: argv, options: { ...Object.fromEntries(["bundle", "out", "candidate-root", "ci-artifact", "ci-run", "prior-report", "manifest-sha", "opencode"].map(k => [k, { type: "string" }])), run: { type: "boolean" }, help: { type: "boolean" } } });
  if (options.help) { console.log("Offline prepare (node --import tsx): utility-kafka-revision.mjs --bundle V6_BUNDLE --out NEW_BUNDLE --candidate-root INSTALLED_PACKAGE --ci-artifact NATIVE_CI_ARTIFACT --ci-run SUCCESSFUL_RUN_JSON --prior-report V6_REPORT\nNative replay: utility-kafka-revision.mjs --run --bundle REVIEWED_V7_BUNDLE --manifest-sha REVIEWED_SHA256 --out NEW_RUN --opencode PINNED_BINARY"); return; }
  assert(options.bundle && options.out, "--bundle and fresh --out are required");
  if (options.run) { assert(options.opencode && options["manifest-sha"]); for (const key of ["candidate-root", "ci-artifact", "ci-run", "prior-report"]) assert(!options[key], "Preparation arguments cannot alter a replay"); await run({ ...options, manifestSHA256: options["manifest-sha"] }); }
  else { assert(!options.opencode && !options["manifest-sha"], "Client execution requires --run"); for (const key of ["candidate-root", "ci-artifact", "ci-run", "prior-report"]) assert(options[key], `Missing --${key}`);
    await prepare({ ...options, candidateRoot: options["candidate-root"], ciArtifact: options["ci-artifact"], ciRun: options["ci-run"], priorReport: options["prior-report"] }); console.log("Prepared 18 physical sessions / 24 logical cells; no provider calls."); }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(e => { console.error(e.message); process.exitCode = 1; });
