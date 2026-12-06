#!/usr/bin/env node
// Exact-source native-only qualification. All provider replies are local synthetic data.
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";
import { validateNativeDependencies } from "../utility-client-dependencies.mjs";
import { validateNativeDependencyInstallation } from "../codemode-native-dependencies-install.mjs";
import { retainCaseEvidence, qualificationAccounting } from "../codemode-followup-qualification.mjs";
import { ROOT, HERE, CLIENT, SOURCE_TREE, CONTROLS, CONTRACT_SHA256, json, hash, readContracts, readCorpus, checkedPublicEndpoints,
  studyPlan, validateCurrentNode, validateNativeDependencySource } from "./plan.mjs";
import { candidateViews, builtFiles } from "./bundle.mjs";
import { CONTROL_CASES, checkControl } from "./qualification-checks.mjs";
import { HARNESS_FILES, sourceHashes } from "./admission.mjs";
const execute = promisify(execFile), git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
const DISPOSABLE = new Set(["cache", "config", "cwd", "data", "state"]);
async function inventory(root, prefix = "") {
  const files = [], excluded = [];
  for (const item of await readdir(path.join(root, prefix), { withFileTypes: true })) {
    const file = prefix + item.name;
    if (item.isDirectory()) {
      if (CONTROL_CASES.some(row => prefix === row.id + "/") && DISPOSABLE.has(item.name)) { excluded.push(file + "/"); continue; }
      const nested = await inventory(root, file + "/"); files.push(...nested.files); excluded.push(...nested.excluded);
    } else { assert(item.isFile()); const bytes = await readFile(path.join(root, file)); files.push({ file, bytes: bytes.length, sha256: hash(bytes) }); }
  }
  return { files: files.sort((a, b) => a.file.localeCompare(b.file)), excluded: excluded.sort() };
}
export async function qualify({ binary, corpusDirectory, nativeDependenciesRoot, nativeDependencyInstallationFile, mutationReportFile, out }) {
  assert.equal(process.platform, "linux"); binary = path.resolve(binary); out = path.resolve(out); nativeDependenciesRoot = path.resolve(nativeDependenciesRoot);
  const nodeRuntime = await validateCurrentNode(), candidateSHA = git("rev-parse", "HEAD");
  assert.equal(git("rev-parse", "HEAD:src"), SOURCE_TREE); assert.equal(git("diff", "--name-only", "HEAD"), "", "Qualify only committed exact source");
  const identity = { head: candidateSHA, workflowSHA: process.env.WORKFLOW_SHA ?? candidateSHA,
    runId: process.env.GITHUB_RUN_ID ?? null, runAttempt: process.env.GITHUB_RUN_ATTEMPT ?? null };
  assert.equal(identity.workflowSHA, candidateSHA); if (process.env.GITHUB_SHA) assert.equal(process.env.GITHUB_SHA, candidateSHA);
  const sourceSHA256 = await sourceHashes();
  for (const [file, sha256] of Object.entries(sourceSHA256)) assert.equal(hash(execFileSync("git", ["show", `HEAD:${file}`], { cwd: ROOT })), sha256, `Untracked or changed qualification source: ${file}`);
  const installation = validateNativeDependencyInstallation(JSON.parse(await readFile(nativeDependencyInstallationFile)));
  const dependencies = await validateNativeDependencies({ dependenciesRoot: nativeDependenciesRoot });
  const harnessSHA256 = Object.fromEntries(HARNESS_FILES.map(file => [file, sourceSHA256[`scripts/observed-output/${file}`]]));
  validateNativeDependencySource({ nativeDependencies: CONTROLS.nativeDependencies, harnessSHA256 }, installation, dependencies, nativeDependenciesRoot);
  assert.equal(hash(await readFile(binary)), CLIENT.binarySHA256);
  const captures = await readCorpus(corpusDirectory), { systems } = await readContracts();
  assert.equal(captures.manifest.metadata.oracleScriptSHA256, sourceSHA256["tests/contract-v11-capture-oracle.mjs"]);
  const endpointBytes = await readFile(path.join(ROOT, "fixtures/observed-output/contract-v11/planning/model-endpoints.json"));
  checkedPublicEndpoints(endpointBytes, await readFile(path.join(ROOT, "fixtures/observed-output/contract-v11/planning/model-endpoints-source.json")));
  const built = await builtFiles(ROOT), { views, preservation } = await candidateViews({ candidateDirectory: ROOT,
    oracleFile: path.join(ROOT, "tests/helpers/kafka-copy-oracle.ts"), corpus: captures.corpus });
  const { prompts, ...plan } = studyPlan(captures.corpus, views, systems), manifest = { ...CONTROLS, ...plan, taskRevisionSHA256: captures.taskRevisionSHA256 };
  const user = prompts.get(manifest.workflows[0].prompt.file).toString("utf8");
  const mutation = JSON.parse(await readFile(mutationReportFile));
  assert.equal(mutation.sourceSHA256, harnessSHA256["contract-v11/runner.mjs"]);
  assert(mutation.mutationRejected && mutation.restoredByteExact && mutation.restoredTestsPassed);
  await mkdir(out); await writeFile(path.join(out, "manifest.json"), json(manifest), { flag: "wx" });
  await writeFile(path.join(out, "preservation.json"), json(preservation), { flag: "wx" }); const cases = [];
  for (const item of CONTROL_CASES) {
    const inputFile = path.join(out, item.id + "-input.json"), input = json({ protocol: 11, scope: "Synthetic native final-answer delivery only",
      contract: item.contract, user, system: systems[item.contract], variants: systems, manifest });
    await writeFile(inputFile, input, { flag: "wx" }); const supervision = path.join(out, item.id + "-supervision"); await mkdir(supervision);
    const args = [path.join(ROOT, "scripts/observed-output/codemode-process-supervisor.py"), supervision, "75000", process.execPath,
      path.join(HERE, "qualification-smoke.mjs"), binary, path.join(out, item.id), inputFile, item.mode, nativeDependenciesRoot];
    let result, failure = null;
    try { result = await execute("python3", args, { cwd: ROOT, timeout: 85000, killSignal: "SIGTERM", maxBuffer: 2 ** 21 }); }
    catch (error) { result = error; failure = { name: error.name, message: error.message, code: error.code, signal: error.signal }; }
    await writeFile(path.join(supervision, "stdout.log"), result.stdout ?? "", { flag: "wx" });
    await writeFile(path.join(supervision, "stderr.log"), result.stderr ?? "", { flag: "wx" });
    const retained = await retainCaseEvidence(path.join(out, item.id), supervision, failure); failure = retained.failure;
    try {
      assert.equal(failure, null); checkControl(item, retained.report, retained.ownership);
      assert.deepEqual(retained.report.sourceSHA256, sourceSHA256); assert.equal(retained.report.promptSHA256, hash(user));
      assert.equal(retained.report.inputSHA256, hash(input));
    } catch (error) { failure ??= { name: error.name, message: error.message }; }
    cases.push({ ...item, attempted: true, passed: failure === null, ...retained, failure });
    console.log(json({ id: item.id, passed: failure === null, failure }).trim()); if (failure) break;
  }
  for (const item of CONTROL_CASES.slice(cases.length)) cases.push({ ...item, attempted: false, passed: false,
    failure: { name: "NotAttempted", message: "Not attempted after qualification block" }, report: null, ownership: null, evidenceErrors: [] });
  const report = { protocol: 11, phase: "response-contract-native-qualification-v1", status: cases.every(item => item.passed) ? "qualified" : "failed",
    scope: "Exact-source Linux synthetic native delivery/cleanup qualification; no real model utility", candidateSHA, sourceTree: SOURCE_TREE, identity,
    platform: process.platform, nodeRuntime, binarySHA256: CLIENT.binarySHA256, sourceSHA256, contractSHA256: CONTRACT_SHA256,
    corpusManifestSHA256: hash(captures.raw), taskRevisionSHA256: captures.taskRevisionSHA256,
    nativePromptSHA256: hash(user), packageSHA256: hash(await readFile(path.join(ROOT, "package.json"))),
    modelMetadataSHA256: hash(await readFile(path.join(ROOT, "docs/plans/observed-output/client-model-nemotron-codemode.json"))), publicEndpointMetadataSHA256: hash(endpointBytes),
    builtFiles: built, treeSHA256: hash(json(built)), preservation, mutation, modelRequests: 0, realProviderRequests: 0,
    ...qualificationAccounting(cases), nativeDependencies: CONTROLS.nativeDependencies,
    nativeDependencyInstallation: installation, nativeDependenciesValidation: dependencies, cases };
  await writeFile(path.join(out, "report.json"), json(report), { flag: "wx" }); await writeFile(path.join(out, "index.json"), json(await inventory(out)), { flag: "wx" });
  assert.equal(report.status, "qualified", "Native qualification failed; raw receipts retained"); return report;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const keys = ["binary", "corpus", "native-dependencies-root", "native-dependencies-install-report", "mutation-report", "out"];
  const { values } = parseArgs({ options: Object.fromEntries(keys.map(key => [key, { type: "string" }])) });
  for (const key of keys) assert(values[key], `Missing --${key}`);
  await qualify({ binary: values.binary, corpusDirectory: values.corpus, nativeDependenciesRoot: values["native-dependencies-root"],
    nativeDependencyInstallationFile: values["native-dependencies-install-report"], mutationReportFile: values["mutation-report"], out: values.out });
}
