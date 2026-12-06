#!/usr/bin/env node
// Protocol 10 infrastructure qualification only; every provider response is local synthetic data.
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";
import { CLIENT } from "./utility-client.mjs";
import { SYSTEM, SOURCE_FILES, SOURCE_TREE, buildCorpus, hash, json } from "./utility-codemode-plan.mjs";
import { GENERATION_INSTRUCTION, FINAL_CONTEXT, generationPrompt, validateGenerationPrompt } from "./utility-codemode-generation-contract.mjs";
import { LIFECYCLE } from "./utility-client-lifecycle.mjs";
import { validateCurrentNode } from "./utility-codemode-v10-plan.mjs";
import { NATIVE_DEPENDENCIES_SPEC, validateNativeDependencies, validateNativeDependencyReceipt } from "./utility-client-dependencies.mjs";
import { validateNativeDependencyInstallation } from "./codemode-native-dependencies-install.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PARENT = "18649abdc95f48699a93992ac6063afa7f4ac5b2";
const run = promisify(execFile);
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
const CASES = [{ id: "normal-a", mode: "normal" }, { id: "normal-b", mode: "normal" },
  { id: "malformed", mode: "malformed" }, { id: "forced", mode: "forced" }];
const DISPOSABLE = new Set(["cache", "config", "cwd", "data", "state"]);

async function inventory(root, prefix = "") {
  const files = [], excluded = [];
  for (const item of await readdir(join(root, prefix), { withFileTypes: true })) {
    const file = prefix + item.name;
    if (item.isDirectory()) {
      if (CASES.some(row => prefix === row.id + "/") && DISPOSABLE.has(item.name)) { excluded.push(file + "/"); continue; }
      const nested = await inventory(root, file + "/"); files.push(...nested.files); excluded.push(...nested.excluded);
    } else {
      assert(item.isFile(), "Qualification evidence cannot contain special files");
      const bytes = await readFile(join(root, file)); files.push({ file, bytes: bytes.length, sha256: hash(bytes) });
    }
  }
  return { files: files.sort((a, b) => a.file.localeCompare(b.file)), excluded: excluded.sort() };
}

function checkOwnership(receipt) {
  assert.equal(receipt.mechanism, "linux-prctl-child-subreaper"); assert.equal(receipt.subreaper, true);
  assert.equal(receipt.workerReturnCode, 0); assert.equal(receipt.timedOut, false); assert.equal(receipt.requestedSignal, null);
  assert.equal(receipt.capMilliseconds, 75000); assert(receipt.elapsedMilliseconds <= receipt.capMilliseconds);
  assert.equal(receipt.cleanupComplete, true); assert.deepEqual(receipt.remainingChildren, []); assert.deepEqual(receipt.killedPids, []);
}

function checkCase(item, report, inputSHA256, promptSHA256) {
  assert.equal(report.schema, "native-lifecycle-qualification-1"); assert.equal(report.mode, item.mode);
  assert.equal(report.binarySHA256, CLIENT.binarySHA256); assert.deepEqual(report.lifecycle, LIFECYCLE);
  assert.equal(report.inputSHA256, inputSHA256); assert.equal(report.promptSHA256, promptSHA256);
  assert.equal(report.requests, 1); assert.deepEqual(report.failures, []); assert.equal(report.error, undefined);
  assert.equal(report.deliveredPromptMatches, true); assert.equal(report.deliveredExampleParserAccepted, true);
  const prepared = validateNativeDependencyReceipt(report.nativeDependencies?.preparation, { stage: "prepared" });
  const checked = validateNativeDependencyReceipt(report.nativeDependencies?.beforeBackend, { stage: "before-backend" });
  assert.equal(prepared.directory, checked.directory);
  assert(Date.parse(checked.validatedAt) <= Date.parse(report.observed.backendReceipt.readyAt), "Native dependencies were not checked before the backend");
  assert.equal(report.knownPhysicalSubtotal, 49); assert.equal(report.observed.analysis.observedModelCalls, 1);
  assert.equal(report.observed.analysis.attempts.length, 1);
  assert.equal(report.observed.analysis.attempts[0].usage.inputTokens, 42);
  assert.equal(report.observed.analysis.attempts[0].usage.outputTokens, 7);
  assert.equal(report.remainingProcessGroupObserved, false); assert.deepEqual(report.remainingOwnedIdentities, []);
  if (item.mode === "forced") {
    assert.equal(report.observation.complete, false); assert.equal(report.nextSubmissionBlocked, true);
    assert.equal(report.observed.backendReceipt.forced, true); assert.equal(report.observed.backendReceipt.signal, "SIGKILL");
    assert.equal(report.observed.backendReceipt.shutdownGraceMilliseconds, 5000);
    assert.equal(report.forcedControl.ownershipRechecked, true); assert.equal(report.forcedControl.productionObserverFaultHook, false);
    assert.equal(report.matrixControl.nativeDependencyGuards, 1);
  } else {
    assert.equal(report.observation.complete, true); assert.equal(report.generation.valid, item.mode === "normal");
    assert.equal(report.observed.backendReceipt.forced, false); assert.equal(report.observed.analysis.usage.primaryTokens, 49);
  }
}

export async function retainCaseEvidence(caseDirectory, supervisionDirectory, workerFailure) {
  const names = [join(caseDirectory, "report.json"), join(supervisionDirectory, "descendants.json")];
  const loaded = await Promise.allSettled(names.map(async file => JSON.parse(await readFile(file))));
  const evidenceErrors = loaded.flatMap((result, index) => result.status === "rejected" ?
    [{ artifact: index === 0 ? "report.json" : "descendants.json", message: result.reason.message }] : []);
  return { report: loaded[0].status === "fulfilled" ? loaded[0].value : null,
    ownership: loaded[1].status === "fulfilled" ? loaded[1].value : null,
    failure: workerFailure ?? (evidenceErrors.length ? { name: "EvidenceReadError", message: json(evidenceErrors) } : null), evidenceErrors };
}

export function qualificationAccounting(cases) {
  const attempted = cases.filter(item => item.attempted === true);
  const known = attempted.filter(item => Number.isSafeInteger(item.report?.requests) && item.report.requests >= 0);
  const knownSyntheticRequestSubtotal = known.reduce((n, item) => n + item.report.requests, 0);
  return { syntheticRequests: known.length === attempted.length ? knownSyntheticRequestSubtotal : null,
    knownSyntheticRequestSubtotal,
    knownSyntheticTokenSubtotal: attempted.reduce((n, item) => n + (Number.isSafeInteger(item.report?.knownPhysicalSubtotal) ? item.report.knownPhysicalSubtotal : 0), 0) };
}

export async function qualifyFollowup({ binary, descriptorFile, nativeDependenciesRoot, nativeDependencyInstallationFile, out }) {
  assert.equal(process.platform, "linux"); binary = resolve(binary); out = resolve(out);
  const nodeRuntime = await validateCurrentNode();
  nativeDependenciesRoot = resolve(nativeDependenciesRoot);
  const nativeDependencyInstallation = validateNativeDependencyInstallation(JSON.parse(await readFile(nativeDependencyInstallationFile)));
  const nativeDependenciesValidation = await validateNativeDependencies({ dependenciesRoot: nativeDependenciesRoot });
  assert.equal(nativeDependencyInstallation.directory, nativeDependenciesValidation.directory);
  assert.equal(hash(await readFile(binary)), CLIENT.binarySHA256, "Changed native binary");
  assert.equal(git("rev-parse", "HEAD:src"), SOURCE_TREE);
  assert.equal(git("diff", "--diff-filter=MDT", "--name-only", PARENT, "HEAD"), "", "Closed historical files changed");
  assert.equal(git("diff", "--name-only", "HEAD"), "", "Tracked source changes are not qualified");
  const descriptorBytes = await readFile(descriptorFile), descriptor = JSON.parse(descriptorBytes);
  assert.equal(hash(descriptorBytes), "17dce4c67fcc844b4ba369630ba38cddf6b71ebe7d90e1774033dfa8a08f1502");
  const sources = new Map();
  for (const file of SOURCE_FILES) sources.set(file, await readFile(join(ROOT, "fixtures/observed-output/multihop/native", file)));
  const oracle = JSON.parse(await readFile(join(ROOT, "fixtures/observed-output/multihop/oracle.json")));
  const rubric = JSON.parse(await readFile(join(ROOT, "docs/plans/observed-output/utility-grading.json")));
  const entry = buildCorpus(oracle, rubric, sources)[0], user = generationPrompt(entry, descriptor);
  const contract = validateGenerationPrompt(user);
  const input = json({ protocol: 10, scope: "Synthetic native delivery qualification; no real model inference",
    case: entry.id, descriptorSHA256: hash(descriptorBytes), generationContractSHA256: hash(GENERATION_INSTRUCTION),
    finalContextSHA256: hash(FINAL_CONTEXT), user, system: SYSTEM });
  await mkdir(out, { recursive: false });
  await writeFile(join(out, "generation-input.json"), input, { flag: "wx" });
  await writeFile(join(out, "generation-prompt.txt"), user, { flag: "wx" });
  const cases = [];
  for (const item of CASES) {
    const supervision = join(out, item.id + "-supervision"); await mkdir(supervision);
    const args = [join(ROOT, "scripts/observed-output/codemode-process-supervisor.py"), supervision, "75000", process.execPath,
      join(ROOT, "scripts/observed-output/utility-client-lifecycle-smoke.mjs"), binary, join(out, item.id),
      join(out, "generation-input.json"), item.mode, join(ROOT, "scripts/observed-output/utility-codemode-v10.mjs"), nativeDependenciesRoot];
    let result, failure = null;
    try { result = await run("python3", args, { cwd: ROOT, timeout: 85000, killSignal: "SIGTERM", maxBuffer: 2097152 }); }
    catch (error) { result = error; failure = { name: error.name, message: error.message, code: error.code, signal: error.signal }; }
    await writeFile(join(supervision, "stdout.log"), result.stdout ?? "", { flag: "wx" });
    await writeFile(join(supervision, "stderr.log"), result.stderr ?? "", { flag: "wx" });
    // A failed worker can already have saved complete known-usage evidence.
    // Load both receipts before judging its exit, retaining the failure itself.
    const retained = await retainCaseEvidence(join(out, item.id), supervision, failure);
    const { report, ownership, evidenceErrors } = retained; failure = retained.failure;
    try {
      assert.equal(failure, null, "Synthetic native worker failed");
      checkOwnership(ownership); checkCase(item, report, hash(input), hash(user));
      for (const [name, expected] of Object.entries(report.sourceSHA256)) {
        const file = name === "studyModule" ? "utility-codemode-v10.mjs" : name;
        assert(/^[a-z0-9-]+\.(?:mjs|py)$/.test(file));
        assert.equal(hash(await readFile(join(ROOT, "scripts/observed-output", file))), expected, `Changed qualification source: ${file}`);
      }
    } catch (error) { failure ??= { name: error.name, message: error.message }; }
    cases.push({ ...item, attempted: true, passed: failure === null, failure, report, ownership, evidenceErrors });
    console.log(JSON.stringify({ id: item.id, passed: failure === null, failure }));
    if (failure) break; // Retain the failure; do not retry or overlap owned native backends.
  }
  for (const item of CASES.slice(cases.length)) cases.push({ ...item, attempted: false, passed: false,
    failure: { name: "NotAttempted", message: "Not attempted after synthetic qualification block" }, report: null, ownership: null, evidenceErrors: [] });
  const report = { protocol: 10, phase: "codemode-followup-native-qualification-v1", status: cases.length === CASES.length && cases.every(x => x.passed) ? "qualified" : "failed",
    scope: "Infrastructure controls with local synthetic provider; no real model utility", modelRequests: 0, realProviderRequests: 0,
    ...qualificationAccounting(cases),
    kafkaProducerCalls: 0, candidateSHA: git("rev-parse", "HEAD"), sourceTree: SOURCE_TREE, platform: process.platform, node: process.version, nodeRuntime,
    nativeDependencies: NATIVE_DEPENDENCIES_SPEC, nativeDependencyInstallation, nativeDependenciesValidation,
    lifecycle: LIFECYCLE, binarySHA256: CLIENT.binarySHA256, inputSHA256: hash(input), promptSHA256: hash(user),
    generationContractSHA256: hash(GENERATION_INSTRUCTION), finalContextSHA256: hash(FINAL_CONTEXT), contract, cases };
  await writeFile(join(out, "report.json"), json(report), { flag: "wx" });
  await writeFile(join(out, "index.json"), json(await inventory(out)), { flag: "wx" });
  assert.equal(report.status, "qualified", "Native qualification failed; raw evidence retained"); return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { binary: { type: "string" }, descriptor: { type: "string" }, out: { type: "string" },
    "native-dependencies-root": { type: "string" }, "native-dependencies-install-report": { type: "string" } } });
  await qualifyFollowup({ binary: values.binary, descriptorFile: values.descriptor, out: values.out,
    nativeDependenciesRoot: values["native-dependencies-root"], nativeDependencyInstallationFile: values["native-dependencies-install-report"] });
}
