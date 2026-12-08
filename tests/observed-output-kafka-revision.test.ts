import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chmod, cp, mkdir, mkdtemp, readFile, rm, writeFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test, { after, before } from "node:test";
// @ts-expect-error Developer-only accounting helper does not ship declarations.
import { analyze } from "../scripts/observed-output/utility-client-evidence.mjs";

type Data = Record<string, any>;
const ROOT = fileURLToPath(new URL("../", import.meta.url));
const hash = (bytes: string | Buffer) => createHash("sha256").update(bytes).digest("hex");
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
let area: string, bundle: string, options: Data, manifest: Data, source: Data, receipts: Data, receiptBytes: Data;
let prepare: any, validateBundle: any, validateProvenance: any, kafkaSummary: any, shouldStop: any, VIEWS: Data;
let assertKafkaSearchExact: any, reconstructKafkaSearch: any;
before(async () => {
  area = await mkdtemp(path.join(os.tmpdir(), "lean-kafka-revision-test-"));
  // Protocol 7 is immutable history. Test its original executable and oracle from
  // the pinned archive, not a mixture of that experiment and today's formatter.
  const historical = path.join(area, "historical"), frozen = path.join(area, "frozen-v7");
  await mkdir(frozen);
  // Use stdin and a native process cwd: GNU tar on Windows otherwise interprets drive-letter paths as remote/MSYS paths.
  const v7 = path.join(ROOT, "fixtures/observed-output/utility-client/nemotron/kafka-revision-prepared/client-bundle.tar.gz");
  assert.equal(hash(await readFile(v7)), "54bb2d89662fd825e362d5a35f5a58685dcf23539c27d151f9164a925bc31c8f");
  execFileSync("tar", ["-xzf", "-", "--strip-components=1"], { cwd: frozen, input: await readFile(v7) });
  const scriptRoot = path.join(historical, "scripts/observed-output");
  await cp(path.join(frozen, "harness"), scriptRoot, { recursive: true });
  await mkdir(path.join(historical, "tests/helpers"), { recursive: true });
  await cp(path.join(frozen, "harness/kafka-search-oracle.ts"), path.join(historical, "tests/helpers/kafka-search-oracle.ts"));
  await mkdir(path.join(historical, "docs/plans/observed-output"), { recursive: true });
  await cp(path.join(frozen, "CLIENT-UTILITY-KAFKA-REVISION-PROTOCOL.md"), path.join(historical, "docs/plans/observed-output/CLIENT-UTILITY-KAFKA-REVISION-PROTOCOL.md"));
  await cp(path.join(frozen, "peer-review"), path.join(historical, "fixtures/observed-output/utility-client/nemotron/corpus-v6/peer-review"), { recursive: true });
  await writeFile(path.join(historical, "package.json"), '{"type":"module"}\n');
  ({ prepare, validateBundle, validateProvenance, kafkaSummary, shouldStop, VIEWS } = await import(pathToFileURL(path.join(scriptRoot, "utility-kafka-revision.mjs")).href));
  ({ assertKafkaSearchExact, reconstructKafkaSearch } = await import(pathToFileURL(path.join(historical, "tests/helpers/kafka-search-oracle.ts")).href));
  const prior = path.join(area, "prior"), candidate = path.join(area, "candidate"), ci = path.join(area, "ci");
  await mkdir(prior); await mkdir(candidate); await mkdir(ci);
  const archive = path.join(ROOT, "fixtures/observed-output/utility-client/nemotron/prepared/client-bundle.tar.gz");
  assert.equal(hash(await readFile(archive)), "188604f8e4e827823290c0293e8d2eff5a8e919685c19f8d29fb818f7173c311");
  execFileSync("tar", ["-xzf", "-", "--strip-components=1"], { cwd: prior, input: await readFile(archive) });
  source = JSON.parse(await readFile(path.join(prior, "manifest.json"), "utf8"));
  const evidence = path.join(ROOT, "fixtures/observed-output/utility-client/nemotron/kafka-revision-ci-fdc8252");
  const tarball = path.join(evidence, "candidate-package.tgz");
  assert.equal(hash(await readFile(tarball)), "0efcbbb0fb2902b73e892551338b3827614cf2560b46e4d54c93f09ce47d7cee");
  execFileSync("tar", ["-xzf", "-", "--strip-components=1"], { cwd: candidate, input: await readFile(tarball) });
  receiptBytes = {}; receipts = {};
  // Read actual retained CI receipts and package bytes; never execute the native proof or model.
  for (const [key, file, input] of [["identity", "observed-candidate.json", "identity.json"], ["native", "observed-native/proof/report.json", "native-report.json"],
    ["utility", "observed-utility/manifest.json", "utility-manifest.json"], ["run", "run.json", "ci-run.json"]] as const) {
    receiptBytes[key] = await readFile(path.join(evidence, input)); receipts[key] = JSON.parse(receiptBytes[key]);
    await mkdir(path.dirname(path.join(ci, file)), { recursive: true }); await writeFile(path.join(ci, file), receiptBytes[key]);
  }
  bundle = path.join(area, "bundle"); options = { bundle: prior, out: bundle, candidateRoot: candidate, ciArtifact: ci, ciRun: path.join(ci, "run.json"),
    priorReport: path.join(ROOT, "fixtures/observed-output/utility-client/nemotron/corpus-v6/report.json") };
  manifest = await prepare(options);
});
after(async () => { if (area) await rm(area, { recursive: true, force: true }); });

test("Kafka revision freezes the whole 18-session/24-cell matrix and changes only candidate completed-result bytes", async () => {
  const checked = await validateBundle(bundle, hash(await readFile(path.join(bundle, "manifest.json"))));
  assert.equal(checked.manifest.sessions.length, 18); assert.equal(checked.manifest.cells.length, 24);
  assert.deepEqual(manifest.sessions.map((s: Data) => s.id), source.sessions.filter((s: Data) => s.family === "kafka").map((s: Data) => s.id));
  assert.deepEqual(manifest.cells, source.cells.filter((c: Data) => c.family === "kafka"));
  assert.equal(manifest.cells.filter((c: Data) => c.reused).length, 6);
  assert.equal(manifest.system, source.system); assert.equal(manifest.expectedResponseModel, "nvidia/nemotron-3-ultra-550b-a55b:free");
  for (const session of manifest.sessions) {
    const old = source.sessions.find((s: Data) => s.id === session.id);
    const before = await readFile(path.join(options.bundle, old.prompt.file)), after = await readFile(path.join(bundle, session.prompt.file));
    if (session.condition !== "candidate" || session.case === "no-gain") assert(after.equals(before));
    else { assert.equal(after.length - before.length, 177); assert.equal(before.toString().split("\n\nCompleted result:\n")[0], after.toString().split("\n\nCompleted result:\n")[0]); }
  }
  for (const entry of manifest.cases) {
    const old = source.cases.find((c: Data) => c.family === "kafka" && c.id === entry.id);
    for (const key of ["question", "call", "expected", "critical", "originalSHA256"]) assert.deepEqual(entry[key], old[key]);
    const original = await readFile(path.join(options.bundle, `historical/inputs/fixtures/observed-output/kafka/native/${entry.id}.text.json`), "utf8");
    const view = await readFile(path.join(bundle, `views/kafka/${entry.id}.txt`), "utf8");
    assert.equal(Buffer.byteLength(view), VIEWS[entry.id][0]); assert.equal(hash(view), VIEWS[entry.id][1]);
    if (entry.id === "no-gain") assert.equal(view, original); else { assertKafkaSearchExact(original, view); assert.equal(reconstructKafkaSearch(view), original); }
  }
  await assert.rejects(prepare(options), /EEXIST/, "Existing preparation cannot be resumed or overwritten");
});

test("Kafka revision refuses incomplete native proof, wrong build identity and unsuccessful CI receipts", () => {
  const order = ["identity", "native", "utility", "run"];
  assert.equal(validateProvenance(...order.map(k => receiptBytes[k])).revision, "fdc8252ba9b10cbbada55083a9bbc90b30a32297");
  const bad: Array<[string, (data: Data) => void]> = [
    ["identity", d => { d.workflowSha = "f".repeat(40); }], ["identity", d => { d.sourceTree = "f".repeat(40); }],
    ["run", d => { d.conclusion = "failure"; }], ["run", d => { d.id = 2; }], ["run", d => { d.run_attempt = 2; }],
    ["native", d => { d.reports.pop(); }], ["native", d => { d.reports[0].nativeToolCalls = 2; }],
    ["native", d => { d.reports[0].modelSHA256 = "e".repeat(64); }], ["native", d => { d.reports[0].independentReconstruction = false; }],
    ["native", d => { d.reports[2].outputBytes--; }],
    ["utility", d => { d.candidate.builtFiles[0].sha256 = "e".repeat(64); d.candidate.treeSHA256 = hash(json(d.candidate.builtFiles)); }],
  ];
  for (const [key, change] of bad) {
    const data = structuredClone(receipts[key]); change(data); const raw = { ...receiptBytes, [key]: Buffer.from(json(data)) };
    assert.throws(() => validateProvenance(...order.map(k => raw[k])), new RegExp(`Changed qualified CI receipt: ${key}`));
  }
});

test("Kafka revision rejects a coherently rehashed unqualified build before importing its module", async () => {
  const attack = await mkdtemp(path.join(area, "unqualified-build-")), candidate = path.join(attack, "candidate"), ci = path.join(attack, "ci");
  await cp(options.candidateRoot, candidate, { recursive: true }); await cp(options.ciArtifact, ci, { recursive: true });
  const module = path.join(candidate, "dist/core/automatic.js"), marker = path.join(attack, "module-imported");
  const bytes = (await readFile(module, "utf8")) + `\nimport { writeFileSync as mutantWrite } from 'node:fs'; mutantWrite(${JSON.stringify(marker)}, 'executed');\n`;
  await chmod(module, 0o644); await writeFile(module, bytes);
  const changed = structuredClone(receipts.utility); changed.candidate.builtFiles.find((f: Data) => f.file === "core/automatic.js").sha256 = hash(bytes);
  changed.candidate.treeSHA256 = hash(json(changed.candidate.builtFiles));
  await writeFile(path.join(ci, "observed-utility/manifest.json"), json(changed));
  await assert.rejects(prepare({ ...options, out: path.join(attack, "out"), candidateRoot: candidate, ciArtifact: ci }), /Changed qualified CI receipt: utility/);
  await assert.rejects(stat(marker), { code: "ENOENT" });
});

async function changedBundle(change: (data: Data, replace: (name: string, value: string) => Promise<void>) => Promise<void> | void) {
  const copy = await mkdtemp(path.join(area, "tampered-")); await cp(bundle, copy, { recursive: true });
  const data = JSON.parse(await readFile(path.join(copy, "manifest.json"), "utf8"));
  const replace = async (name: string, value: string) => {
    await chmod(path.join(copy, name), 0o644); await writeFile(path.join(copy, name), value);
    Object.assign(data.files.find((f: Data) => f.file === name), { bytes: Buffer.byteLength(value), sha256: hash(value) });
  };
  await change(data, replace); const raw = json(data);
  for (const [file, value] of [["manifest.json", raw], ["manifest.sha256", hash(raw) + "\n"]] as const) { await chmod(path.join(copy, file), 0o644); await writeFile(path.join(copy, file), value); }
  return { copy, sha: hash(raw) };
}
test("Kafka revision rejects coherent matrix, prompt, observer, view and adjudication tampering before execution", async () => {
  const mutations: Array<(data: Data, replace: (name: string, value: string) => Promise<void>) => Promise<void> | void> = [
    d => { d.sessions.pop(); }, d => { d.sessions.reverse(); }, d => { d.cells.pop(); },
    d => { d.cases[0].question += " answer hint"; }, d => { d.system += " answer hint"; }, d => { d.expectedResponseModel = null; },
    async (d, replace) => { const item = d.sessions[0].prompt; const changed = "answer hint\n" + await readFile(path.join(bundle, item.file), "utf8"); await replace(item.file, changed); Object.assign(item, { bytes: Buffer.byteLength(changed), sha256: hash(changed) }); },
    async (_d, replace) => { const file = "harness/utility-client.mjs"; await replace(file, (await readFile(path.join(bundle, file), "utf8")) + "\n"); },
    async (_d, replace) => { await replace("views/kafka/difference.txt", "{}"); },
    async (_d, replace) => { await replace("peer-review/peer-adjudication.json", "{}"); },
    d => { d.files.pop(); },
  ];
  for (const mutate of mutations) { const { copy, sha } = await changedBundle(mutate); await assert.rejects(validateBundle(copy, sha)); }
  await assert.rejects(validateBundle(bundle, null), /reviewed manifest SHA/);
  const { copy } = await changedBundle(async (_d, replace) => { await replace("CLIENT-UTILITY-KAFKA-REVISION-PROTOCOL.md", "changed protocol"); });
  await assert.rejects(validateBundle(copy, hash(await readFile(path.join(bundle, "manifest.json")))), /Changed reviewed manifest/);
});

test("Kafka revision totals preserve failed known usage and unknowns without reporting empty multi-hop totals", () => {
  const rows = manifest.sessions.map((s: Data) => ({ id: s.id, attempted: true, structuralSuccess: false, observedModelCalls: 1, usage: { primaryTokens: 100 } }));
  const report = kafkaSummary(manifest, rows);
  assert.deepEqual(Object.keys(report.families), ["kafka"]); assert.equal(report.plannedSessions, 18); assert.equal(report.attemptedSessions, 18); assert.equal(report.observedModelCalls, 18);
  assert.deepEqual(report.families.kafka.primaryTotals, { native: 800, candidate: 800, task: 800 }); assert.equal(report.allCriticalAnswersCorrect, null);
  const candidate = manifest.sessions.findIndex((s: Data) => s.condition === "candidate"); rows[candidate].usage.primaryTokens = null;
  assert.equal(kafkaSummary(manifest, rows).families.kafka.primaryTotals.candidate, null);
  rows[candidate].observedModelCalls = null; assert.equal(kafkaSummary(manifest, rows).observedModelCalls, null);
});

test("Kafka revision stops structural observation drift while retaining its fully observed token cost", async () => {
  const root = path.join(ROOT, "fixtures/observed-output/utility-client/nemotron/native-fixture");
  const load = async (name: string) => JSON.parse(await readFile(path.join(root, name), "utf8"));
  const exported = await load("session.json"), config = await load("config.json"), report = await load("report.json"), spans = await load("sdk-spans.json");
  const records = (await readFile(path.join(root, "native-events.ndjson"), "utf8")).trim().split("\n").map(line => JSON.parse(line));
  const assistant = exported.messages.find((m: Data) => m.info.role === "assistant");
  const data = { exported, spans, nativeEvents: { records, sessionID: exported.info.id },
    user: exported.messages[0].parts[0].text, system: config.agent["utility-replay"].prompt, cwd: exported.info.directory, exitCode: 0, signal: null,
    expectedModel: { modelID: assistant.info.modelID, providerID: assistant.info.providerID },
    expectedResponseModel: report.syntheticResponseModel, expectedResponseProvider: report.syntheticResponseProvider,
    allowedResponseModels: [report.syntheticResponseModel] };
  const baseline = analyze(data); assert.equal(baseline.structuralSuccess, true); assert.equal(baseline.usage.primaryTokens, 49); assert.equal(shouldStop(baseline), false);
  const leaf = spans.find((s: Data) => s.name === "ai.streamText.doStream"), messages = JSON.parse(leaf.attributes["ai.prompt.messages"]);
  const user = messages.find((m: Data) => m.role === "user"); user.content = "changed frozen question"; leaf.attributes["ai.prompt.messages"] = JSON.stringify(messages);
  const changed = analyze(data);
  assert(changed.problems.includes("frozen user text changed or history present")); assert.equal(changed.policyViolation, false);
  assert.deepEqual(changed.accountingProblems, []); assert.equal(changed.usage.primaryTokens, 49); assert.equal(shouldStop(changed), true);
  assert.equal(changed.usage.primaryTokens, 49, "Stopping never changes known usage to unknown or zero");
  assert.equal(shouldStop({ ...baseline, structuralSuccess: false, problems: ["final model answer incomplete or differs from session export"] }), true);
});
