// Offline sealing and read-only pre-submission validation; no model calls.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { validateNativeDependencies } from "../utility-client-dependencies.mjs";
import { ROOT, SOURCE_TREE, CONTROLS, CONTRACT_SHA256, json, hash, safe, put, names, verified, readContracts, checkedContracts,
  readCorpus, buildCorpus, studyPlan, validateMatrix, validateCurrentNode, validateNativeDependencySource, checkedModelMetadata, checkedPublicEndpoints } from "./plan.mjs";
import { checkedPins, validateQualification, sourceHashes } from "./admission.mjs";
import { validateNativeCorpus } from "./corpus-admission.mjs";
import { applyTaskRevision, TASK_REVISION_FILE, TRIGGER_REVIEW_FILE } from "./task-revision.mjs";
const MODEL_FILE = "docs/plans/observed-output/client-model-nemotron-codemode.json";
export async function candidateViews({ candidateDirectory, oracleFile, corpus }) {
  const { filterAutomatic } = await import(pathToFileURL(path.join(candidateDirectory, "dist/core/automatic.js")).href);
  const { assertCopyEquivalent } = await import(pathToFileURL(oracleFile).href), views = new Map(), preservation = [];
  for (const entry of corpus) {
    const args = structuredClone(entry.call.arguments), result = filterAutomatic({ source: "mcp", tool: entry.call.name,
      args, metadata: {}, output: entry.original, status: "success", completeness: "complete" });
    assert.deepEqual(args, entry.call.arguments);
    const view = "replacement" in result ? result.replacement : entry.original;
    if (entry.expectedReduction) {
      assert.equal(result.status, "reduced"); assert.equal(result.profile, "auto-kafka-copy"); assertCopyEquivalent(entry.original, view);
      assert(Buffer.byteLength(view) < Buffer.byteLength(entry.original));
    } else assert.equal(view, entry.original, "Singleton no-gain control must remain byte-identical");
    views.set(entry.id, Buffer.from(view)); preservation.push({ id: entry.id, changed: view !== entry.original, roundtrip: true,
      originalSHA256: hash(entry.original), viewSHA256: hash(view), originalBytes: Buffer.byteLength(entry.original), viewBytes: Buffer.byteLength(view) });
  }
  return { views, preservation };
}
export async function builtFiles(candidateDirectory) {
  const root = path.join(candidateDirectory, "dist"), result = [];
  for (const file of (await names(root)).filter(file => file.endsWith(".js"))) {
    const bytes = await readFile(path.join(root, file)); result.push({ file, bytes: bytes.length, sha256: hash(bytes) });
  }
  return result;
}
export async function prepare({ candidateRoot, corpusDirectory, qualificationFile, pinsFile, pinsSHA256,
  nativeDependenciesRoot, nativeDependencyInstallationFile, out }) {
  await validateCurrentNode(); candidateRoot = path.resolve(candidateRoot); out = path.resolve(out);
  const pinBytes = await readFile(pinsFile), pins = checkedPins(pinBytes, pinsSHA256);
  const qualificationBytes = await readFile(qualificationFile), q = validateQualification(pins, qualificationBytes);
  const git = (...args) => execFileSync("git", args, { cwd: candidateRoot, encoding: "utf8" }).trim();
  assert.equal(git("rev-parse", "HEAD"), pins.candidateSHA, "Build the exact qualified study commit");
  assert.equal(git("rev-parse", "HEAD:src"), SOURCE_TREE); assert.equal(git("diff", "--name-only", "HEAD"), "", "Tracked candidate source changed");
  assert.deepEqual(await sourceHashes(), pins.sourcesSHA256); assert.deepEqual(await builtFiles(candidateRoot), q.builtFiles);
  const contracts = await readContracts(), captures = await readCorpus(corpusDirectory);
  assert.equal(hash(captures.raw), pins.corpusManifestSHA256); assert.equal(hash(contracts.contractBytes), CONTRACT_SHA256);
  assert.equal(captures.taskRevisionSHA256, pins.taskRevisionSHA256);
  const localInstallationBytes = await readFile(nativeDependencyInstallationFile), localDependencies = await validateNativeDependencies({ dependenciesRoot: nativeDependenciesRoot });
  validateNativeDependencySource(pins, JSON.parse(localInstallationBytes), localDependencies, nativeDependenciesRoot);
  const assets = new Map([["pins.json", pinBytes], ["qualification.json", qualificationBytes], ["corpus/manifest.json", captures.raw],
    ["contract/contract.json", contracts.contractBytes], ["contract/current.txt", Buffer.from(contracts.systems.current)], ["contract/explicit.txt", Buffer.from(contracts.systems.explicit)],
    ["native-dependencies/local-installation.json", localInstallationBytes], ["native-dependencies/local-validation.json", Buffer.from(json(localDependencies))]]);
  const add = (file, bytes, expected) => { if (expected) assert.equal(hash(bytes), expected, `Changed admitted artifact: ${file}`); assets.set(file, bytes); };
  for (const [file, sha256] of Object.entries(pins.sourcesSHA256)) add("sources/repo/" + file, await readFile(path.join(ROOT, file)), sha256);
  for (const [file, bytes] of captures.sources) add("corpus/" + file, bytes);
  for (const item of q.builtFiles) add("candidate/dist/" + item.file, await readFile(path.join(candidateRoot, "dist", safe(item.file))), item.sha256);
  add("candidate/package.json", await readFile(path.join(candidateRoot, "package.json")), pins.packageSHA256);
  assert.equal(JSON.parse(assets.get("candidate/package.json")).type, "module");
  const modelBytes = await readFile(path.join(ROOT, MODEL_FILE)); checkedModelMetadata(modelBytes, pins.modelMetadataSHA256); add("client-model.json", modelBytes, pins.modelMetadataSHA256);
  await mkdir(out); const files = [];
  for (const [file, bytes] of assets) files.push(await put(out, file, bytes));
  const { views, preservation } = await candidateViews({ candidateDirectory: path.join(out, "candidate"),
    oracleFile: path.join(out, "sources/repo/tests/helpers/kafka-copy-oracle.ts"), corpus: captures.corpus });
  assert.deepEqual(preservation, q.preservation);
  for (const entry of captures.corpus) files.push(await put(out, `sources/${entry.id}.txt`, entry.original));
  for (const [id, bytes] of views) files.push(await put(out, `views/${id}.txt`, bytes));
  files.push(await put(out, "preservation.json", json(preservation)));
  const { prompts, ...plan } = studyPlan(captures.corpus, views, contracts.systems);
  for (const [file, bytes] of prompts) files.push(await put(out, file, bytes));
  const manifest = { ...CONTROLS, ...plan, pinsSHA256, candidate: { revision: q.candidateSHA, sourceTree: SOURCE_TREE, treeSHA256: q.treeSHA256 },
    expectedResponseModel: pins.expectedResponseModel, expectedResponseProvider: pins.expectedResponseProvider, corpusManifestSHA256: pins.corpusManifestSHA256,
    contractSHA256: CONTRACT_SHA256, taskRevisionSHA256: captures.taskRevisionSHA256, preparedAt: new Date().toISOString(), files };
  validateMatrix(manifest); await put(out, "manifest.json", json(manifest)); await put(out, "manifest.sha256", hash(json(manifest)) + "\n");
  await put(out, "report.json", json({ protocol: 11, status: "prepared; no model calls", workflows: 32, plannedFreshRequests: 32, finalAnswers: 32, primaryTokens: null }));
  return manifest;
}
export async function validateBundle(bundle, manifestSHA256, pinsSHA256) {
  assert(/^[0-9a-f]{64}$/.test(manifestSHA256), "Reviewed manifest SHA-256 is required");
  const raw = await readFile(path.join(bundle, "manifest.json")); assert.equal(hash(raw), manifestSHA256);
  assert.equal((await readFile(path.join(bundle, "manifest.sha256"), "utf8")).trim(), manifestSHA256);
  const manifest = validateMatrix(JSON.parse(raw)); assert.equal(manifest.pinsSHA256, pinsSHA256); const files = new Map();
  for (const item of manifest.files) { assert(!files.has(item.file), "Duplicate frozen artifact"); files.set(item.file, await verified(bundle, item)); }
  assert.deepEqual(await names(bundle), [...files.keys(), "manifest.json", "manifest.sha256", "report.json"].sort(), "Unexpected frozen file");
  const pins = checkedPins(files.get("pins.json"), pinsSHA256), q = validateQualification(pins, files.get("qualification.json"));
  assert.deepEqual(await sourceHashes(), pins.sourcesSHA256, "Execute only the exact admitted harness/source");
  const expected = new Set(["pins.json", "qualification.json", "corpus/manifest.json", "contract/contract.json", "contract/current.txt", "contract/explicit.txt",
    "native-dependencies/local-installation.json", "native-dependencies/local-validation.json", "candidate/package.json", "client-model.json", "preservation.json"]);
  for (const [file, sha256] of Object.entries(pins.sourcesSHA256)) { expected.add("sources/repo/" + file); assert.equal(hash(files.get("sources/repo/" + file)), sha256); }
  for (const item of q.builtFiles) { expected.add("candidate/dist/" + item.file); assert.equal(hash(files.get("candidate/dist/" + item.file)), item.sha256); }
  assert.equal(hash(files.get("candidate/package.json")), pins.packageSHA256);
  assert.equal(manifest.expectedResponseModel, pins.expectedResponseModel); assert.equal(manifest.expectedResponseProvider, pins.expectedResponseProvider);
  assert.deepEqual(manifest.candidate, { revision: q.candidateSHA, sourceTree: SOURCE_TREE, treeSHA256: q.treeSHA256 });
  assert.equal(manifest.contractSHA256, CONTRACT_SHA256); assert.equal(manifest.corpusManifestSHA256, pins.corpusManifestSHA256);
  assert.equal(manifest.taskRevisionSHA256, pins.taskRevisionSHA256);
  const contract = checkedContracts(files.get("contract/contract.json"), manifest.systems);
  for (const key of ["current", "explicit"]) assert.equal(files.get(`contract/${key}.txt`).toString("utf8"), manifest.systems[key]);
  assert.equal(hash(files.get("corpus/manifest.json")), pins.corpusManifestSHA256);
  const captured = JSON.parse(files.get("corpus/manifest.json")), sources = new Map();
  assert.equal(captured.metadata.oracleScriptSHA256, pins.sourcesSHA256["tests/contract-v11-capture-oracle.mjs"]);
  for (const item of captured.files) { expected.add("corpus/" + item.file); sources.set(item.file, files.get("corpus/" + item.file)); }
  validateNativeCorpus(captured, sources, { contractSHA256: CONTRACT_SHA256, systems: { current: contract.current.sha256, explicit: contract.explicit.sha256 },
    contractFixedAt: contract.createdAt, sourceTree: SOURCE_TREE, nodeRuntime: manifest.nodeRuntime });
  const { corpus, taskRevisionSHA256 } = applyTaskRevision(files.get("corpus/manifest.json"), buildCorpus(captured, sources),
    files.get("sources/repo/" + TASK_REVISION_FILE), files.get("sources/repo/" + TRIGGER_REVIEW_FILE));
  assert.equal(taskRevisionSHA256, manifest.taskRevisionSHA256); const views = new Map();
  for (const entry of corpus) {
    for (const prefix of ["sources", "views"]) expected.add(`${prefix}/${entry.id}.txt`);
    assert.equal(files.get(`sources/${entry.id}.txt`).toString("utf8"), entry.original); views.set(entry.id, files.get(`views/${entry.id}.txt`));
  }
  const recomputed = await candidateViews({ candidateDirectory: path.join(bundle, "candidate"), oracleFile: path.join(bundle, "sources/repo/tests/helpers/kafka-copy-oracle.ts"), corpus });
  assert.deepEqual(recomputed.views, views); assert.deepEqual(recomputed.preservation, q.preservation);
  assert.deepEqual(JSON.parse(files.get("preservation.json")), q.preservation);
  const plan = studyPlan(corpus, views, manifest.systems);
  for (const key of ["cases", "workflows", "configs"]) assert.deepEqual(manifest[key], plan[key], `Changed frozen ${key}`);
  for (const [file, bytes] of plan.prompts) { expected.add(file); assert.deepEqual(files.get(file), bytes); }
  assert.deepEqual([...files.keys()].sort(), [...expected].sort(), "Frozen bundle inventory differs");
  const modelBytes = files.get("client-model.json"); checkedModelMetadata(modelBytes, pins.modelMetadataSHA256);
  checkedPublicEndpoints(files.get("sources/repo/fixtures/observed-output/contract-v11/planning/model-endpoints.json"),
    files.get("sources/repo/fixtures/observed-output/contract-v11/planning/model-endpoints-source.json"));
  const localInstallation = JSON.parse(files.get("native-dependencies/local-installation.json")), localDependencies = JSON.parse(files.get("native-dependencies/local-validation.json"));
  validateNativeDependencySource(pins, localInstallation, localDependencies);
  return { raw, manifest, pins, qualification: q, files, modelBytes, localInstallation, localDependencies };
}
