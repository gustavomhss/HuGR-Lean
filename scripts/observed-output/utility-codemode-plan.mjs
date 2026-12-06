// Protocol 9 preparation/validation only. Importing this module never calls a model.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CLIENT, MODEL, ENVIRONMENT, ARGV, LIFECYCLE,
  clientConfig, validateResponseIdentity } from "./utility-client.mjs";
import { SYSTEM } from "./utility.mjs";
export { SYSTEM };

export const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
export const PROTOCOL = "CLIENT-UTILITY-CODEMODE-PROTOCOL.md";
export const MODEL_METADATA_FILE = "client-model-nemotron-codemode.json";
export const METADATA_ADDENDUM = "CLIENT-UTILITY-CODEMODE-METADATA-ADDENDUM.md";
export const SOURCE_TREE = "78ee9ba04ac329c27ca20937eb1373f949d84be1";
export const INPUT_MANIFEST_SHA256 = "25def239d391bcaa30c7260937949fbd9d0d222f61eed17a8fa556757c1b0935";
export const CASE_IDS = ["case-1-versions", "case-2-partial-fanout", "case-3-unrelated-equal", "case-4-no-gain"];
export const SOURCE_FILES = CASE_IDS.flatMap(id => ["request.json", "rpc.json", "txt"].map(suffix => `${id}.${suffix}`));
export const REQUIRED_HARNESS = ["utility-codemode.mjs", "utility-codemode-plan.mjs", "utility-client.mjs",
  "utility-client-evidence.mjs", "utility-client-native-events.mjs", "utility.mjs", "codemode-runtime.mjs", "codemode-replay.mjs", "codemode-supervisor.mjs", "codemode-delivery.mjs", "codemode-process-supervisor.py"];
export const CONTROLS = { protocol: 9, client: CLIENT, model: MODEL, system: SYSTEM, environment: ENVIRONMENT, argv: ARGV, lifecycle: LIFECYCLE,
  scope: "Benchmark orchestration of fresh native no-tools requests and official Code Mode execution; not native OpenCode Code Mode integration",
  methodChange: "Every condition uses the captured producer name copy_message; historical host alias kafka_copy_message is not used",
  cap: { workflowMilliseconds: 300000, generationMilliseconds: 120000, minimumSubmissionIntervalMilliseconds: 10000,
    observerCleanupReserveMilliseconds: 6500, executorMilliseconds: 30000, runtimeWallMilliseconds: 35000,
    runtimeShutdownMilliseconds: 5000, runtimeProcessMilliseconds: 45000, modelOutputTokens: 4096,
    encodedOfficialDeliveryBytes: 262144, supervisorReceiptFileBytes: 2097152,
    modelRepairs: 0, operatorRetries: 0, availabilityRequests: 0, nativeRetries: "unchanged pinned host policy; every SDK attempt counts" } };
export const json = value => JSON.stringify(value, null, 2) + "\n";
export const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const digest = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
export const safe = name => { assert(typeof name === "string" && !path.isAbsolute(name) && !name.includes("\\") && name.split("/").every(p => p && p !== "." && p !== ".."), "Unsafe artifact path"); return name; };
export const artifact = (file, bytes) => ({ file: safe(file), bytes: Buffer.byteLength(bytes), sha256: hash(bytes) });
export async function put(root, name, bytes) {
  const item = artifact(name, bytes); await mkdir(path.dirname(path.join(root, name)), { recursive: true });
  await writeFile(path.join(root, name), bytes, { flag: "wx", mode: 0o444 }); return item;
}
export async function names(root, base = "") {
  const found = [];
  for (const entry of await readdir(path.join(root, base), { withFileTypes: true })) {
    const name = safe(base + entry.name);
    if (entry.isDirectory()) found.push(...await names(root, name + "/"));
    else { assert(entry.isFile(), "Frozen tree cannot contain symlinks or special files"); found.push(name); }
  }
  return found.sort();
}
export async function verified(root, item) {
  const file = path.join(root, safe(item.file)); assert((await lstat(file)).isFile(), "Expected regular frozen artifact");
  const bytes = await readFile(file); assert.equal(bytes.length, item.bytes); assert.equal(hash(bytes), item.sha256, `Changed frozen artifact: ${item.file}`); return bytes;
}
export function checkedPins(raw, expected) {
  assert(digest(expected), "Reviewed pins SHA-256 is required"); assert.equal(hash(raw), expected, "Changed reviewed pins");
  const pins = JSON.parse(raw); assert.equal(pins.protocol, 9); assert.equal(pins.repository, "gustavomhss/HuGR-Lean");
  assert(/^[0-9a-f]{40}$/.test(pins.candidateSHA)); assert.equal(pins.sourceTree, SOURCE_TREE);
  for (const key of ["qualificationSHA256", "protocolSHA256", "oracleSHA256", "rubricSHA256", "reconstructionOracleSHA256", "packageSHA256", "runtimeDescriptorSHA256", "modelMetadataSHA256", "metadataAddendumSHA256"]) assert(digest(pins[key]), `Missing ${key}`);
  assert.deepEqual(Object.keys(pins.sourcesSHA256).sort(), [...SOURCE_FILES].sort());
  for (const [file, value] of Object.entries(pins.harnessSHA256)) { assert(/^[a-z0-9-]+\.(?:mjs|py)$/.test(file)); assert(digest(value)); }
  for (const file of REQUIRED_HARNESS) assert(digest(pins.harnessSHA256[file]), `Missing harness pin: ${file}`);
  for (const value of Object.values(pins.sourcesSHA256)) assert(digest(value));
  for (const key of ["packageLockSHA256", "officialEntrySha256", "bundleSha256", "browserExecutableSHA256"]) assert(digest(pins.runtime[key]), `Missing runtime ${key}`);
  assert(pins.runtime.versions && typeof pins.runtime.browserVersion === "string" && pins.runtime.browserVersion.length);
  validateResponseIdentity(pins.expectedResponseModel, pins.expectedResponseProvider); return pins;
}
export function checkedModelMetadata(bytes, expectedSHA256) {
  assert(digest(expectedSHA256), "Reviewed model metadata SHA-256 is required");
  assert.equal(hash(bytes), expectedSHA256, "Changed reviewed model metadata");
  const metadata = JSON.parse(bytes);
  assert(metadata !== null && typeof metadata === "object" && !Array.isArray(metadata), "Native model metadata must be a JSON object");
  assert.equal(metadata.id, MODEL.modelID); assert.equal(metadata.providerID, MODEL.providerID);
  assert(metadata.api !== null && typeof metadata.api === "object" && !Array.isArray(metadata.api), "Native model API metadata must be an object");
  assert.equal(metadata.api.id, MODEL.modelID);
  return metadata; // Preserve every field; the unchanged native client requires deep equality.
}
export async function validateMetadataSources({ pins, modelBytes, addendumBytes, sourceRoot = ROOT }) {
  const metadata = checkedModelMetadata(modelBytes, pins.modelMetadataSHA256);
  assert(digest(pins.metadataAddendumSHA256), "Reviewed metadata addendum SHA-256 is required");
  assert.equal(hash(addendumBytes), pins.metadataAddendumSHA256, "Changed reviewed metadata addendum");
  const directory = path.join(sourceRoot, "docs/plans/observed-output");
  checkedModelMetadata(await readFile(path.join(directory, MODEL_METADATA_FILE)), pins.modelMetadataSHA256);
  assert.equal(hash(await readFile(path.join(directory, METADATA_ADDENDUM))), pins.metadataAddendumSHA256, "Current metadata addendum differs from reviewed source");
  return metadata;
}
export function validateQualification(pins, bytes) {
  assert.equal(hash(bytes), pins.qualificationSHA256, "Changed reviewed qualification"); const q = JSON.parse(bytes);
  assert.equal(q.protocol, 9); assert.equal(q.status, "qualified"); assert.equal(q.candidateSHA, pins.candidateSHA); assert.equal(q.sourceTree, pins.sourceTree);
  const ci = q.ci; assert.equal(ci.head_sha, pins.candidateSHA); assert.equal(ci.workflow_sha, pins.candidateSHA);
  assert.equal(ci.status, "completed"); assert.equal(ci.conclusion, "success"); assert.equal(ci.event, "push"); assert.equal(ci.run_attempt, 1);
  assert(digest(q.artifactSHA256)); assert(q.replayReport && typeof q.replayReport === "object"); assert(q.ciRun && typeof q.ciRun === "object");
  for (const key of ["head_sha", "status", "conclusion", "event", "run_attempt"]) assert.deepEqual(q.ciRun[key], ci[key], `CI run mismatch: ${key}`);
  assert(Array.isArray(q.builtFiles) && q.builtFiles.length > 0); assert.equal(new Set(q.builtFiles.map(item => safe(item.file))).size, q.builtFiles.length);
  for (const item of q.builtFiles) assert(item.file.endsWith(".js") && digest(item.sha256));
  for (const file of ["core/automatic.js", "profiles/auto-kafka-copy.js"]) assert(q.builtFiles.some(item => item.file === file));
  assert.equal(q.treeSHA256, hash(json(q.builtFiles)));
  const report = q.replayReport; assert.equal(report.phase, "official-codemode-completed-receipt-qualification-v1"); assert.equal(report.status, "qualified");
  assert.equal(report.head, pins.candidateSHA); assert.equal(report.sourceTree, pins.sourceTree); assert.equal(report.platform, "linux");
  assert.equal(report.modelRequests, 0); assert.equal(report.kafkaProducerCalls, 0); assert.equal(report.manualProgramsOnly, true);
  assert.equal(report.inputManifestSHA256, INPUT_MANIFEST_SHA256); assert.equal(report.descriptorSHA256, pins.runtimeDescriptorSHA256);
  assert.deepEqual(report.builtFiles, q.builtFiles); assert.equal(report.treeSHA256, q.treeSHA256);
  for (const key of ["versions", "officialEntrySha256", "bundleSha256", "browserVersion"]) assert.deepEqual(report.runtime[key], pins.runtime[key]);
  for (const key of ["packageLockSHA256", "browserExecutableSHA256"]) assert.equal(report.browser[key], pins.runtime[key]);
  assert.equal(report.fourCompleteRoundTrips, 4); assert(Number.isSafeInteger(report.negativeControlsPassed) && report.negativeControlsPassed >= 9);
  assert(Number.isSafeInteger(report.deliveryControlsPassed) && report.deliveryControlsPassed >= 5);
  assert(Number.isSafeInteger(report.externalPreemptionPassed) && report.externalPreemptionPassed >= 1);
  assert(Array.isArray(report.outcomes) && new Set(report.outcomes.map(item => item.id)).size === report.outcomes.length);
  assert(report.outcomes.every(item => item.passed === true && item.failure === null));
  for (const id of CASE_IDS) assert(report.outcomes.some(item => item.id === id && item.expected === "identity"));
  for (const id of ["changed-argument", "extra-field", "changed-tool-name", "no-read", "caught-second-read", "unknown-tool", "runtime-error", "async-timeout", "extra-proto-argument",
    "delivery-roundtrip", "delivery-undefined", "delivery-map", "delivery-sparse", "delivery-limit", "supervisor-preemption"]) assert(report.outcomes.some(item => item.id === id), `Missing qualification control: ${id}`);
  return q;
}
export function buildCorpus(oracle, rubric, sources) {
  assert.deepEqual(oracle.cases.map(entry => entry.id), CASE_IDS);
  return oracle.cases.map(entry => {
    const original = sources.get(`${entry.id}.txt`).toString("utf8"), call = JSON.parse(sources.get(`${entry.id}.request.json`));
    const packet = JSON.parse(sources.get(`${entry.id}.rpc.json`)).result;
    assert.equal(call.name, "copy_message"); assert.deepEqual(Object.keys(call).sort(), ["arguments", "name"]); assert(call.arguments && !Array.isArray(call.arguments));
    assert.equal(Buffer.byteLength(original), entry.textBytes); assert.equal(hash(original), entry.sha256);
    assert.deepEqual(packet.content, [{ type: "text", text: original }]); assert.notEqual(packet.isError, true);
    assert.deepEqual(packet.structuredContent, JSON.parse(original));
    const critical = rubric.cases[`multihop/${entry.id}`]; assert(Array.isArray(critical) && critical.length && critical.every(x => typeof x === "string" && x.length));
    assert(typeof entry.question === "string" && entry.question.length);
    return { id: entry.id, question: entry.question, critical, expected: entry.expected, original, call, expectedReduction: entry.id !== "case-4-no-gain" };
  });
}
const prefix = entry => `Question:\n${entry.question}\n\nNative call:\n${JSON.stringify(entry.call)}`;
export const finalTemplate = entry => `${prefix(entry)}\n\nGenerated program or generation failure (JSON):\n{{GENERATION_JSON}}\n\nComplete official execution result or explicit failure (JSON):\n{{EXECUTION_JSON}}`;
export const finalPrompt = (entry, generation, execution) => {
  const values = { GENERATION_JSON: json(generation).trimEnd(), EXECUTION_JSON: json(execution) };
  return finalTemplate(entry).replace(/\{\{(GENERATION_JSON|EXECUTION_JSON)\}\}/g, (_match, key) => values[key]);
};
export function studyPlan(corpus, views, descriptor) {
  assert.deepEqual(corpus.map(entry => entry.id), CASE_IDS); const workflows = [], phases = [], prompts = new Map();
  const cases = corpus.map(entry => ({ ...entry, original: artifact(`sources/${entry.id}.txt`, entry.original), candidate: artifact(`views/${entry.id}.txt`, views.get(entry.id)) }));
  const order = ["native", "lean", "codemode"];
  for (const trial of [1, 2]) for (const [index, entry] of corpus.entries()) {
    const rotated = [...order.slice(index % 3), ...order.slice(0, index % 3)]; if (trial === 2) rotated.reverse();
    for (const condition of rotated) {
      const id = `multihop-${entry.id}-${condition}-${trial}`, phaseIds = [];
      for (const kind of condition === "codemode" ? ["generation", "final"] : ["final"]) {
        const phaseId = `${id}-${kind}`, dynamic = condition === "codemode" && kind === "final";
        const user = dynamic ? finalTemplate(entry) : kind === "generation" ?
          `${prefix(entry)}\n\nProduce one JavaScript program for the official tool below. Read the captured result of the supplied native call exactly once and return the evidence needed to answer the question. The program runs once; no repair or follow-up is available. Return exactly a JSON object with answer containing only a nonempty code string and limitations equal to [].\n\nOfficial full tool descriptor:\n${json(descriptor)}` :
          `${prefix(entry)}\n\nCompleted result:\n${condition === "native" ? entry.original : views.get(entry.id).toString("utf8")}`;
        const prompt = artifact(`prompts/${phaseId}${dynamic ? ".template" : ""}.txt`, user); prompts.set(prompt.file, Buffer.from(user));
        phases.push({ id: phaseId, workflow: id, case: entry.id, condition, trial, kind, dynamic, prompt }); phaseIds.push(phaseId);
      }
      workflows.push({ id, family: "multihop", case: entry.id, condition, trial, phases: phaseIds, reused: false });
    }
  }
  assert.equal(workflows.length, 24); assert.equal(phases.length, 32); return { cases, workflows, phases, prompts };
}
export async function validateRuntime({ dependenciesRoot, executablePath, pins, descriptor }) {
  assert.equal(hash(await readFile(path.join(dependenciesRoot, "package-lock.json"))), pins.runtime.packageLockSHA256, "Changed runtime dependency lock");
  const require = createRequire(path.join(path.resolve(dependenciesRoot), "package.json"));
  assert.equal(hash(await readFile(require.resolve("@cloudflare/codemode/browser"))), pins.runtime.officialEntrySha256, "Changed official Code Mode entry");
  for (const [name, version] of Object.entries(pins.runtime.versions)) assert.equal(JSON.parse(await readFile(path.join(dependenciesRoot, "node_modules", name, "package.json"))).version, version);
  if (descriptor !== undefined) assert.equal(hash(json(descriptor)), pins.runtimeDescriptorSHA256, "Changed complete official descriptor");
  if (executablePath !== undefined) assert.equal(hash(await readFile(executablePath)), pins.runtime.browserExecutableSHA256, "Changed browser executable");
}
async function candidateViews(directory, corpus) {
  const { filterAutomatic } = await import(pathToFileURL(path.join(directory, "candidate/dist/core/automatic.js")).href);
  const { assertCopyEquivalent } = await import(pathToFileURL(path.join(directory, "harness/kafka-copy-oracle.ts")).href), views = new Map();
  for (const entry of corpus) {
    const args = structuredClone(entry.call.arguments), result = filterAutomatic({ source: "mcp", tool: entry.call.name, args, metadata: {}, output: entry.original, status: "success", completeness: "complete" });
    assert.deepEqual(args, entry.call.arguments); const view = "replacement" in result ? result.replacement : entry.original;
    if (entry.expectedReduction) { assert.equal(result.status, "reduced"); assert.equal(result.profile, "auto-kafka-copy"); assertCopyEquivalent(entry.original, view); }
    else assert.equal(view, entry.original, "No-gain control changed"); views.set(entry.id, Buffer.from(view));
  }
  return views;
}
export async function prepare({ candidateRoot, qualification, pins, pinsSHA256, dependenciesRoot, out }) {
  const pinBytes = await readFile(pins), trusted = checkedPins(pinBytes, pinsSHA256), qBytes = await readFile(qualification), q = validateQualification(trusted, qBytes);
  const assets = new Map([["pins.json", pinBytes], ["qualification.json", qBytes]]), add = (name, bytes, digest) => { assert.equal(hash(bytes), digest, `Changed reviewed source: ${name}`); assets.set(name, bytes); };
  add(PROTOCOL, await readFile(path.join(ROOT, "docs/plans/observed-output", PROTOCOL)), trusted.protocolSHA256);
  add("oracle.json", await readFile(path.join(ROOT, "fixtures/observed-output/multihop/oracle.json")), trusted.oracleSHA256);
  add("rubric.json", await readFile(path.join(ROOT, "docs/plans/observed-output/utility-grading.json")), trusted.rubricSHA256);
  add("harness/kafka-copy-oracle.ts", await readFile(path.join(ROOT, "tests/helpers/kafka-copy-oracle.ts")), trusted.reconstructionOracleSHA256);
  const sources = new Map(); for (const file of SOURCE_FILES) { const bytes = await readFile(path.join(ROOT, "fixtures/observed-output/multihop/native", file)); add("sources/" + file, bytes, trusted.sourcesSHA256[file]); sources.set(file, bytes); }
  for (const [file, sha256] of Object.entries(trusted.harnessSHA256)) add("harness/" + file, await readFile(path.join(HERE, file)), sha256);
  const dist = path.join(candidateRoot, "dist"); assert.deepEqual((await names(dist)).filter(file => file.endsWith(".js")), q.builtFiles.map(item => item.file).sort(), "Candidate build inventory differs");
  for (const item of q.builtFiles) add("candidate/dist/" + item.file, await readFile(path.join(dist, safe(item.file))), item.sha256);
  add("candidate/package.json", await readFile(path.join(candidateRoot, "package.json")), trusted.packageSHA256);
  assert.equal(JSON.parse(assets.get("candidate/package.json")).type, "module");
  await validateRuntime({ dependenciesRoot, pins: trusted });
  const { describeCodeMode } = await import(pathToFileURL(path.join(HERE, "codemode-runtime.mjs")).href), descriptor = await describeCodeMode({ dependenciesRoot, expectedRuntime: trusted.runtime });
  await validateRuntime({ dependenciesRoot, pins: trusted, descriptor }); assets.set("runtime-descriptor.json", Buffer.from(json(descriptor)));
  add("runtime-package-lock.json", await readFile(path.join(dependenciesRoot, "package-lock.json")), trusted.runtime.packageLockSHA256);
  const modelBytes = await readFile(path.join(ROOT, "docs/plans/observed-output", MODEL_METADATA_FILE));
  checkedModelMetadata(modelBytes, trusted.modelMetadataSHA256); add("client-model.json", modelBytes, trusted.modelMetadataSHA256);
  add(METADATA_ADDENDUM, await readFile(path.join(ROOT, "docs/plans/observed-output", METADATA_ADDENDUM)), trusted.metadataAddendumSHA256);
  assets.set("client-config.json", Buffer.from(json(clientConfig(SYSTEM))));
  const corpus = buildCorpus(JSON.parse(assets.get("oracle.json")), JSON.parse(assets.get("rubric.json")), sources);
  out = path.resolve(out); await mkdir(out); const files = []; for (const [file, bytes] of assets) files.push(await put(out, file, bytes));
  const views = await candidateViews(out, corpus); for (const [id, bytes] of views) files.push(await put(out, `views/${id}.txt`, bytes));
  const plan = studyPlan(corpus, views, descriptor); for (const [file, bytes] of plan.prompts) files.push(await put(out, file, bytes));
  const { prompts, ...fixed } = plan;
  const manifest = { ...CONTROLS, ...fixed, pinsSHA256, candidate: { revision: q.candidateSHA, sourceTree: q.sourceTree, treeSHA256: q.treeSHA256 },
    expectedResponseModel: trusted.expectedResponseModel, expectedResponseProvider: trusted.expectedResponseProvider, preparedAt: new Date().toISOString(), files };
  await put(out, "manifest.json", json(manifest)); await put(out, "manifest.sha256", hash(json(manifest)) + "\n");
  await put(out, "report.json", json({ status: "prepared; no model request or code execution", workflows: 24, plannedFreshRequests: 32, finalAnswers: 24, primaryTokens: null })); return manifest;
}
export async function validateBundle(bundle, manifestSHA256, pinsSHA256) {
  assert(digest(manifestSHA256), "Reviewed manifest SHA-256 is required"); const raw = await readFile(path.join(bundle, "manifest.json"));
  assert.equal(hash(raw), manifestSHA256); assert.equal((await readFile(path.join(bundle, "manifest.sha256"), "utf8")).trim(), manifestSHA256);
  const manifest = JSON.parse(raw); for (const [key, value] of Object.entries(CONTROLS)) assert.deepEqual(manifest[key], value, `Changed study control: ${key}`);
  assert.equal(manifest.pinsSHA256, pinsSHA256); const files = new Map(); for (const item of manifest.files) { assert(!files.has(item.file), "Duplicate artifact"); files.set(item.file, await verified(bundle, item)); }
  assert.deepEqual(await names(bundle), [...files.keys(), "manifest.json", "manifest.sha256", "report.json"].sort(), "Unexpected frozen file");
  const pins = checkedPins(files.get("pins.json"), pinsSHA256), q = validateQualification(pins, files.get("qualification.json"));
  assert.equal(manifest.expectedResponseModel, pins.expectedResponseModel); assert.equal(manifest.expectedResponseProvider, pins.expectedResponseProvider);
  assert.deepEqual(manifest.candidate, { revision: q.candidateSHA, sourceTree: q.sourceTree, treeSHA256: q.treeSHA256 });
  const fixed = ["pins.json", "qualification.json", PROTOCOL, METADATA_ADDENDUM, "oracle.json", "rubric.json", "runtime-descriptor.json", "runtime-package-lock.json", "client-model.json", "client-config.json", "candidate/package.json", "harness/kafka-copy-oracle.ts"];
  for (const [file, key] of [[PROTOCOL, "protocolSHA256"], ["oracle.json", "oracleSHA256"], ["rubric.json", "rubricSHA256"], ["harness/kafka-copy-oracle.ts", "reconstructionOracleSHA256"], ["candidate/package.json", "packageSHA256"], ["runtime-descriptor.json", "runtimeDescriptorSHA256"]]) assert.equal(hash(files.get(file)), pins[key], `Changed reviewed artifact: ${file}`);
  assert.equal(hash(files.get("runtime-package-lock.json")), pins.runtime.packageLockSHA256);
  await validateMetadataSources({ pins, modelBytes: files.get("client-model.json"), addendumBytes: files.get(METADATA_ADDENDUM) });
  const config = JSON.parse(files.get("client-config.json")); assert.deepEqual(config, clientConfig(SYSTEM));
  for (const [file, sha256] of Object.entries(pins.harnessSHA256)) { const name = "harness/" + file; fixed.push(name); assert.equal(hash(files.get(name)), sha256); assert.equal(hash(await readFile(path.join(HERE, file))), sha256, "Use the frozen harness"); }
  for (const item of q.builtFiles) { const name = "candidate/dist/" + item.file; fixed.push(name); assert.equal(hash(files.get(name)), item.sha256); }
  const sources = new Map(); for (const file of SOURCE_FILES) { fixed.push("sources/" + file); const bytes = files.get("sources/" + file); assert.equal(hash(bytes), pins.sourcesSHA256[file]); sources.set(file, bytes); }
  const corpus = buildCorpus(JSON.parse(files.get("oracle.json")), JSON.parse(files.get("rubric.json")), sources), views = new Map();
  for (const entry of corpus) { const name = `views/${entry.id}.txt`; fixed.push(name); views.set(entry.id, files.get(name)); }
  const descriptor = JSON.parse(files.get("runtime-descriptor.json")), plan = studyPlan(corpus, views, descriptor);
  for (const key of ["cases", "workflows", "phases"]) assert.deepEqual(manifest[key], plan[key], `Changed complete study ${key}`);
  for (const [name, bytes] of plan.prompts) { fixed.push(name); assert(files.get(name).equals(bytes), "Changed frozen prompt"); }
  assert.deepEqual([...files.keys()].sort(), fixed.sort(), "Unexpected study artifact");
  for (const [id, bytes] of await candidateViews(bundle, corpus)) assert(bytes.equals(views.get(id)), "View differs from qualified candidate");
  return { raw, manifest, pins, config, descriptor, modelBytes: files.get("client-model.json") };
}
