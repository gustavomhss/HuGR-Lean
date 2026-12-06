// Protocol 10 sealed preparation. Importing this module performs no model or
// native process calls. Preparation plumbing follows Protocol 9 at 18649ab;
// corpus, metadata/configuration and runtime validation remain unchanged.
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CLIENT, clientConfig, validateResponseIdentity } from "./utility-client.mjs";
import { SOURCE_TREE, INPUT_MANIFEST_SHA256, CASE_IDS, SOURCE_FILES, MODEL_METADATA_FILE, METADATA_ADDENDUM,
  REQUIRED_HARNESS as LEGACY_HARNESS, CONTROLS as LEGACY_CONTROLS, SYSTEM, json, hash, safe, put, names, verified,
  checkedModelMetadata, validateMetadataSources, buildCorpus, validateRuntime } from "./utility-codemode-plan.mjs";
import { GENERATION_INSTRUCTION, FINAL_CONTEXT, studyPlan } from "./utility-codemode-generation-contract.mjs";
import { NATIVE_DEPENDENCIES_SPEC, validateNativeDependencies, validateNativeDependencyReceipt } from "./utility-client-dependencies.mjs";
import { validateNativeDependencyInstallation } from "./codemode-native-dependencies-install.mjs";
import { observationStatus, parseGeneration, studySummary as legacySummary } from "./utility-codemode.mjs";
export { SOURCE_TREE, INPUT_MANIFEST_SHA256, CASE_IDS, SOURCE_FILES, MODEL_METADATA_FILE, METADATA_ADDENDUM,
  SYSTEM, json, hash, safe, put, names, verified, checkedModelMetadata, validateMetadataSources, buildCorpus, validateRuntime };
export { GENERATION_INSTRUCTION, FINAL_CONTEXT, studyPlan, finalPrompt } from "./utility-codemode-generation-contract.mjs";
export const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
export const PROTOCOL = "CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md";
export const REQUIRED_HARNESS = [...LEGACY_HARNESS, "utility-codemode-v10-plan.mjs", "utility-codemode-v10.mjs",
  "utility-codemode-generation-contract.mjs", "utility-client-lifecycle.mjs", "utility-client-lifecycle-receiver.mjs", "utility-client-lifecycle-smoke.mjs",
  "utility-client-lifecycle-process.mjs", "utility-client-lifecycle-process.py", "codemode-followup-qualification.mjs",
  "utility-client-dependencies.mjs", "codemode-native-dependencies-install.mjs"];
export const NATIVE_QUALIFICATION_SOURCES = ["utility-client-lifecycle.mjs", "utility-client-lifecycle-receiver.mjs", "utility-client-lifecycle-process.mjs",
  "utility-client-lifecycle-process.py", "utility-client-lifecycle-smoke.mjs", "utility-client.mjs", "utility-client-native-events.mjs", "utility-client-evidence.mjs",
  "utility-codemode-plan.mjs", "utility-codemode-v10-plan.mjs", "utility-codemode-generation-contract.mjs", "utility-codemode-v10.mjs",
  "utility-client-dependencies.mjs"];
export const CLEANUP_BOUNDS = { eventsCloseMilliseconds: 1000, backendShutdownMilliseconds: 5000,
  otherChildShutdownMilliseconds: 1500, receiverDrainMilliseconds: 1000, reserveMilliseconds: 10000 };
export const NODE_RUNTIME = Object.freeze({ version: "v24.22.3",
  executableSHA256: "a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01" });
const { lifecycle: legacyLifecycle, ...baseControls } = LEGACY_CONTROLS;
export const CONTROLS = { ...baseControls, protocol: 10, nodeRuntime: NODE_RUNTIME, nativeDependencies: NATIVE_DEPENDENCIES_SPEC,
  cap: { ...baseControls.cap, observerCleanupReserveMilliseconds: 10000 },
  interpretation: "Seen-data workflow diagnostic; changes from Protocol 9 are not causally isolated and establish no general superiority",
  changesFromProtocol9: ["Explicit nested generator JSON envelope; unchanged strict parser", "Separately qualified native observer lifecycle", "Uniform neutral earlier-capture context in Code Mode final prompts"],
  generationContractSHA256: hash(GENERATION_INSTRUCTION), finalContextSHA256: hash(FINAL_CONTEXT) };
const digest = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
export function validateNodeIdentity(actual, expected = NODE_RUNTIME) {
  assert.deepEqual(expected, NODE_RUNTIME, "Node runtime differs from the admitted version/executable");
  assert.deepEqual(actual, expected, "Current Node version/executable differs from qualification"); return actual;
}
export async function validateCurrentNode(expected = NODE_RUNTIME) {
  assert.deepEqual(expected, NODE_RUNTIME, "Reviewed Node runtime pin is required");
  assert.equal(process.version, expected.version, "Current Node version differs from qualification");
  return validateNodeIdentity({ version: process.version, executableSHA256: hash(await readFile(process.execPath)) }, expected);
}
function validateNativeProcessReceipt(receipt, mode, grace) {
  assert(receipt?.spawned === true && receipt.timedOut === false && receipt.truncated === false &&
    receipt.forced === (mode === "forced") && !receipt.failure, "Native child did not finish as qualified");
  assert(receipt.mechanism === "linux-prctl-child-subreaper" && receipt.subreaper === true && receipt.cleanupComplete === true &&
    receipt.remainingProcessGroupObserved === false && Array.isArray(receipt.remainingChildren) && receipt.remainingChildren.length === 0 &&
    Array.isArray(receipt.killedPids) && (mode === "forced" || receipt.killedPids.length === 0), "Native descendant ownership/cleanup incomplete");
  assert(Number.isSafeInteger(receipt.pid) && receipt.pid > 0 && Number.isSafeInteger(receipt.supervisorPID) && receipt.supervisorPID > 0 &&
    receipt.worker?.pid === receipt.pid && receipt.worker.ppid === receipt.supervisorPID && receipt.worker.pgid === receipt.pid &&
    receipt.supervisor?.pid === receipt.supervisorPID && receipt.supervisor.exitCode === 0 && receipt.supervisor.signal === null &&
    receipt.supervisor.inheritedPipesForced === false && receipt.shutdownGraceMilliseconds === grace, "Native supervisor or inherited-pipe cleanup failed");
  if (mode === "completed") assert(receipt.exitCode === 0 && receipt.signal === null && receipt.requestedSignal === null, "Native child did not exit normally");
  else {
    assert.equal(receipt.cleanupRequested, true); assert.equal(receipt.requestedSignal, 15, "Native backend receipt must record Linux SIGTERM");
    assert(Number.isFinite(Date.parse(receipt.terminationRequestedAt)) && Date.parse(receipt.closedAt) >= Date.parse(receipt.terminationRequestedAt), "Native backend close receipt incomplete");
    if (mode === "forced") assert(receipt.exitCode === null && receipt.signal === "SIGKILL", "Forced negative control did not exercise backend SIGKILL");
    else assert(receipt.exitCode === 0 && receipt.signal === null || receipt.exitCode === null && receipt.signal === "SIGTERM", "Native backend did not close normally");
  }
  return receipt;
}
export const validateSetupReceipt = receipt => validateNativeProcessReceipt(receipt, "completed", CLEANUP_BOUNDS.otherChildShutdownMilliseconds);
export function checkedPins(raw, expected) {
  assert(digest(expected), "Reviewed pins SHA-256 is required"); assert.equal(hash(raw), expected, "Changed reviewed pins");
  const pins = JSON.parse(raw); assert.equal(pins.protocol, 10); assert.equal(pins.repository, "gustavomhss/HuGR-Lean");
  assert(/^[0-9a-f]{40}$/.test(pins.candidateSHA)); assert.equal(pins.sourceTree, SOURCE_TREE);
  assert.deepEqual(pins.nodeRuntime, NODE_RUNTIME, "Missing or changed reviewed Node runtime");
  assert.deepEqual(pins.nativeDependencies, NATIVE_DEPENDENCIES_SPEC, "Missing or changed native dependency tree");
  assert.deepEqual(pins.nativeDependencies.nodeRuntime, pins.nodeRuntime, "Native dependency preparation used another Node runtime");
  for (const key of ["qualificationSHA256", "protocolSHA256", "oracleSHA256", "rubricSHA256", "reconstructionOracleSHA256", "packageSHA256", "runtimeDescriptorSHA256", "modelMetadataSHA256", "metadataAddendumSHA256", "nativeLifecycleQualificationSHA256", "generationContractSHA256", "finalContextSHA256"]) assert(digest(pins[key]), `Missing ${key}`);
  assert.deepEqual(Object.keys(pins.sourcesSHA256).sort(), [...SOURCE_FILES].sort());
  for (const [file, value] of Object.entries(pins.harnessSHA256)) { assert(/^[a-z0-9-]+\.(?:mjs|py)$/.test(file)); assert(digest(value)); }
  for (const file of REQUIRED_HARNESS) assert(digest(pins.harnessSHA256[file]), `Missing harness pin: ${file}`);
  for (const value of Object.values(pins.sourcesSHA256)) assert(digest(value));
  for (const key of ["packageLockSHA256", "officialEntrySha256", "bundleSha256", "browserExecutableSHA256"]) assert(digest(pins.runtime[key]), `Missing runtime ${key}`);
  assert(pins.runtime.versions && typeof pins.runtime.browserVersion === "string" && pins.runtime.browserVersion.length);
  assert.equal(pins.generationContractSHA256, hash(GENERATION_INSTRUCTION), "Changed generation contract");
  assert.equal(pins.finalContextSHA256, hash(FINAL_CONTEXT), "Changed final capture context");
  validateResponseIdentity(pins.expectedResponseModel, pins.expectedResponseProvider); return pins;
}
export function validateQualification(pins, bytes) {
  assert.equal(hash(bytes), pins.qualificationSHA256, "Changed reviewed qualification"); const q = JSON.parse(bytes);
  assert.equal(q.protocol, 10); assert.equal(q.status, "qualified"); assert.equal(q.candidateSHA, pins.candidateSHA); assert.equal(q.sourceTree, pins.sourceTree);
  const ci = q.ci; assert.equal(ci.head_sha, pins.candidateSHA); assert.equal(ci.workflow_sha, pins.candidateSHA);
  assert.equal(ci.status, "completed"); assert.equal(ci.conclusion, "success"); assert.equal(ci.event, "push"); assert.equal(ci.run_attempt, 1);
  assert(digest(q.artifactSHA256)); assert(q.replayReport && typeof q.replayReport === "object"); assert(q.ciRun && typeof q.ciRun === "object");
  for (const key of ["head_sha", "status", "conclusion", "event", "run_attempt"]) assert.deepEqual(q.ciRun[key], ci[key], `CI run mismatch: ${key}`);
  assert.deepEqual(pins.nodeRuntime, NODE_RUNTIME);
  const identity = q.identity; assert.equal(identity.head, pins.candidateSHA); assert.equal(identity.workflowSHA, pins.candidateSHA);
  assert.equal(identity.sourceTree, pins.sourceTree); assert.equal(identity.platform, "linux");
  assert(Number.isSafeInteger(q.ciRun.id) && q.ciRun.id > 0); assert.equal(identity.runId, String(q.ciRun.id)); assert.equal(identity.runAttempt, String(ci.run_attempt));
  validateNodeIdentity({ version: identity.node, executableSHA256: identity.nodeExecutableSHA256 }, pins.nodeRuntime);
  assert(Array.isArray(q.builtFiles) && q.builtFiles.length > 0); assert.equal(new Set(q.builtFiles.map(item => safe(item.file))).size, q.builtFiles.length);
  for (const item of q.builtFiles) assert(item.file.endsWith(".js") && digest(item.sha256));
  for (const file of ["core/automatic.js", "profiles/auto-kafka-copy.js"]) assert(q.builtFiles.some(item => item.file === file));
  assert.equal(q.treeSHA256, hash(json(q.builtFiles)));
  const report = q.replayReport; assert.equal(report.phase, "official-codemode-completed-receipt-qualification-v1"); assert.equal(report.status, "qualified");
  assert.equal(report.head, pins.candidateSHA); assert.equal(report.sourceTree, pins.sourceTree); assert.equal(report.platform, "linux");
  assert.equal(report.node, pins.nodeRuntime.version, "Official replay used a different Node version");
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
export function validateNativeDependencySource(pins, installation, dependencies, expectedDirectory) {
  validateNativeDependencyInstallation(installation);
  validateNativeDependencyReceipt(dependencies, { stage: "source" });
  assert.deepEqual(installation.spec, pins.nativeDependencies, "Installed native dependency specification differs from admission");
  assert.equal(installation.directory, dependencies.directory, "Native installation and qualified source directories differ");
  if (expectedDirectory !== undefined) assert.equal(dependencies.directory, path.resolve(expectedDirectory), "Native dependency source differs from the frozen local installation");
  assert(Date.parse(installation.finishedAt) <= Date.parse(dependencies.validatedAt), "Native source check must follow completed installation");
  for (const [key, file] of [["installer", "codemode-native-dependencies-install.mjs"], ["supervisor", "codemode-process-supervisor.py"], ["dependencyHelper", "utility-client-dependencies.mjs"]])
    assert.equal(installation.sourceSHA256[key], pins.harnessSHA256[file], `Unbound native installation source: ${file}`);
  return { installation, dependencies };
}
export function validateNativeQualification(pins, bytes, qualification) {
  assert.equal(hash(bytes), pins.nativeLifecycleQualificationSHA256, "Changed native lifecycle qualification");
  const q = JSON.parse(bytes); assert.equal(q.protocol, 10); assert.equal(q.phase, "codemode-followup-native-qualification-v1");
  assert.equal(q.status, "qualified"); assert.equal(q.candidateSHA, pins.candidateSHA); assert.equal(q.sourceTree, pins.sourceTree);
  assert.equal(qualification.candidateSHA, pins.candidateSHA); assert.equal(q.artifactSHA256, qualification.artifactSHA256);
  assert(digest(q.artifactSHA256) && digest(q.evidenceIndexSHA256), "Retained native CI artifact/index required");
  assert.equal(q.platform, "linux"); assert.equal(q.modelRequests, 0); assert.equal(q.kafkaProducerCalls, 0); assert.equal(q.syntheticRequests, 4);
  assert.deepEqual(pins.nodeRuntime, NODE_RUNTIME); assert.equal(q.node, pins.nodeRuntime.version, "Native qualification used a different Node version");
  assert.deepEqual(q.nodeRuntime, pins.nodeRuntime, "Native qualification Node executable differs from admission");
  assert.deepEqual(q.nativeDependencies, pins.nativeDependencies, "Native qualification dependency tree differs from admission");
  const { dependencies } = validateNativeDependencySource(pins, q.nativeDependencyInstallation, q.nativeDependenciesValidation);
  assert.equal(q.binarySHA256, CLIENT.binarySHA256); assert(digest(q.inputSHA256) && digest(q.promptSHA256));
  assert.equal(q.generationContractSHA256, pins.generationContractSHA256); assert.equal(q.finalContextSHA256, pins.finalContextSHA256);
  assert.deepEqual(q.lifecycle.bounds, CLEANUP_BOUNDS); assert.equal(CLEANUP_BOUNDS.reserveMilliseconds, CONTROLS.cap.observerCleanupReserveMilliseconds);
  assert.deepEqual(q.contract, { example: '{"answer":{"code":"<nonempty JavaScript program>"},"limitations":[]}', parserAccepted: true });
  const expectedCases = new Map([["normal-a", "normal"], ["normal-b", "normal"], ["malformed", "malformed"], ["forced", "forced"]]);
  assert(Array.isArray(q.cases)); assert.deepEqual(q.cases.map(item => item.id).sort(), [...expectedCases.keys()].sort());
  for (const item of q.cases) {
    assert.equal(item.mode, expectedCases.get(item.id)); assert.equal(item.passed, true); assert.equal(item.failure, null);
    const r = item.report, owner = item.ownership;
    assert.equal(r.schema, "native-lifecycle-qualification-1"); assert.equal(r.mode, item.mode); assert.equal(r.binarySHA256, CLIENT.binarySHA256);
    assert.deepEqual(r.lifecycle, q.lifecycle); assert.equal(r.inputSHA256, q.inputSHA256); assert.equal(r.promptSHA256, q.promptSHA256);
    assert.equal(r.requests, 1); assert.deepEqual(r.failures, []); assert.equal(r.error, undefined);
    assert.equal(r.deliveredPromptMatches, true); assert.equal(r.deliveredExampleParserAccepted, true);
    assert.deepEqual(r.syntheticUsage, { input: 42, output: 7, total: 49 });
    const sourceNames = new Set();
    for (const [key, sha256] of Object.entries(r.sourceSHA256)) {
      const file = key === "studyModule" ? "utility-codemode-v10.mjs" : key;
      assert(!sourceNames.has(file), "Duplicate native qualification source"); sourceNames.add(file);
      assert(digest(sha256) && pins.harnessSHA256[file] === sha256, `Unbound native qualification source: ${file}`);
    }
    for (const file of NATIVE_QUALIFICATION_SOURCES) assert(sourceNames.has(file), `Missing native qualification source: ${file}`);
    assert.equal(owner.mechanism, "linux-prctl-child-subreaper"); assert.equal(owner.subreaper, true); assert.equal(owner.workerReturnCode, 0);
    assert.equal(owner.timedOut, false); assert.equal(owner.requestedSignal, null); assert.equal(owner.capMilliseconds, 75000);
    assert(Number.isFinite(owner.elapsedMilliseconds) && owner.elapsedMilliseconds >= 0 && owner.elapsedMilliseconds <= owner.capMilliseconds);
    assert.equal(owner.cleanupComplete, true); assert.deepEqual(owner.remainingChildren, []); assert.deepEqual(owner.killedPids, []);
    assert.equal(r.remainingProcessGroupObserved, false); assert.deepEqual(r.remainingOwnedIdentities, []);
    const observed = r.observed, analysis = observed.analysis;
    const prepared = validateNativeDependencyReceipt(r.nativeDependencies?.preparation, { stage: "prepared" });
    const checked = validateNativeDependencyReceipt(r.nativeDependencies?.beforeBackend, { stage: "before-backend" });
    assert.equal(prepared.sourceDirectory, dependencies.directory, "Native control copied another dependency source");
    assert.equal(prepared.directory, checked.directory, "Native control validated another configuration directory");
    assert.equal(prepared.sourceDirectory, checked.sourceDirectory); assert.deepEqual(prepared.isolation, checked.isolation);
    assert(Date.parse(dependencies.validatedAt) <= Date.parse(prepared.validatedAt) &&
      Date.parse(prepared.validatedAt) <= Date.parse(checked.validatedAt) &&
      Date.parse(checked.validatedAt) <= Date.parse(observed.backendReceipt.readyAt), "Native dependency checks must precede the backend");
    validateSetupReceipt(observed.execution); validateSetupReceipt(observed.exportReceipt);
    validateNativeProcessReceipt(observed.backendReceipt, item.mode === "forced" ? "forced" : "backend", CLEANUP_BOUNDS.backendShutdownMilliseconds);
    assert.deepEqual(r.observation, observationStatus(observed)); assert.deepEqual(r.generation, parseGeneration(analysis));
    assert.equal(analysis.observedModelCalls, 1); assert.equal(analysis.nativeRetries, 0); assert.equal(analysis.attempts.length, 1);
    const attempt = analysis.attempts[0]; assert.equal(attempt.usage.inputTokens, 42); assert.equal(attempt.usage.outputTokens, 7);
    assert.equal(attempt.usage.primaryTokens, 49); assert.equal(attempt.reportedCost, 0); assert.equal(r.knownPhysicalSubtotal, 49);
    assert.equal(attempt.responseModel, "offline-fixture-response"); assert.equal(attempt.responseProvider, "Offline fixture provider");
    assert.equal(observed.backendReceipt.shutdownGraceMilliseconds, CLEANUP_BOUNDS.backendShutdownMilliseconds);
    if (item.mode === "forced") {
      assert.equal(r.observation.complete, false); assert.equal(r.nextSubmissionBlocked, true); assert.equal(analysis.usage.primaryTokens, null);
      assert.equal(observed.backendReceipt.forced, true); assert.equal(observed.backendReceipt.signal, "SIGKILL");
      assert.equal(r.forcedControl.ownershipRechecked, true); assert.equal(r.forcedControl.productionObserverFaultHook, false);
      validateForcedMatrix(r.matrixControl, analysis.attempts);
    } else {
      assert.equal(r.observation.complete, true); assert.equal(r.generation.valid, item.mode === "normal");
      assert.equal(observed.backendReceipt.forced, false); assert.equal(analysis.usage.primaryTokens, 49);
      const cleanup = observed.lifecycle;
      assert.equal(cleanup.version, q.lifecycle.version); assert.deepEqual(cleanup.errors, []);
      const times = ["eventsCloseRequestedAt", "eventsClosedAt", "backendCloseRequestedAt", "backendClosedAt", "receiverCloseRequestedAt", "receiverClosedAt"].map(key => Date.parse(cleanup[key]));
      assert(times.every((time, index) => Number.isFinite(time) && (index === 0 || time >= times[index - 1])), "Native cleanup order differs");
    }
  }
  return q;
}
function validateForcedMatrix(matrix, attempts) {
  assert.equal(matrix.invocations, 1); assert.equal(matrix.nextSubmissionBlocked, true); assert.equal(matrix.knownPhysicalSubtotal, 49); assert.equal(matrix.primaryTokens, null);
  assert.equal(matrix.nativeDependencyGuards, 1, "Forced-control next submission must stop before another dependency guard");
  assert.equal(matrix.rows.length, 2); assert(matrix.rows.every(row => row.phases.length === 1 && row.observationComplete === false && row.strategySuccess === false));
  const [first, next] = matrix.rows.map(row => row.phases[0]);
  assert.equal(first.attempted, true); assert.equal(first.observationComplete, false); assert.equal(first.usage.primaryTokens, null); assert.deepEqual(first.attempts, attempts);
  assert.equal(next.attempted, false); assert.equal(next.observationComplete, false); assert.equal(next.usage.primaryTokens, null);
  const manifest = { workflows: matrix.rows.map(row => ({ id: row.id, condition: "native", phases: row.phases.map(phase => phase.id) })), phases: [first, next] };
  assert.deepEqual(matrix.summary, { ...legacySummary(manifest, matrix.rows), protocol: 10 });
  assert.equal(matrix.summary.providerRequestCount, null); assert.deepEqual(matrix.summary.primaryTotals, { native: null, lean: null, codemode: null });
}
export function validateNativePrompt(native, plan) {
  const phase = plan.phases.find(item => item.kind === "generation");
  assert(phase); assert.equal(native.promptSHA256, hash(plan.prompts.get(phase.prompt.file)), "Native qualification used a different actual generation prompt");
}
async function readPinnedLifecycle(pins) {
  for (const [file, sha256] of Object.entries(pins.harnessSHA256))
    assert.equal(hash(await readFile(path.join(HERE, file))), sha256, "Use the frozen harness before importing the native observer");
  const native = await import(pathToFileURL(path.join(HERE, "utility-client-lifecycle.mjs")).href);
  assert.equal(typeof native.observeNativeSession, "function");
  assert(native.LIFECYCLE && typeof native.LIFECYCLE === "object" && !Array.isArray(native.LIFECYCLE));
  assert.deepEqual(native.CLEANUP_BOUNDS, CLEANUP_BOUNDS); assert.deepEqual(native.LIFECYCLE.bounds, CLEANUP_BOUNDS);
  return native.LIFECYCLE;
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
export async function prepare({ candidateRoot, qualification, nativeQualification, pins, pinsSHA256, dependenciesRoot, nativeDependenciesRoot, nativeDependencyInstallationFile, out }) {
  await validateCurrentNode();
  const pinBytes = await readFile(pins), trusted = checkedPins(pinBytes, pinsSHA256), qBytes = await readFile(qualification), q = validateQualification(trusted, qBytes);
  const nativeBytes = await readFile(nativeQualification), native = validateNativeQualification(trusted, nativeBytes, q);
  const lifecycle = await readPinnedLifecycle(trusted); assert.deepEqual(lifecycle, native.lifecycle, "Qualified native lifecycle differs");
  const localInstallationBytes = await readFile(nativeDependencyInstallationFile), localDependencies = await validateNativeDependencies({ dependenciesRoot: nativeDependenciesRoot });
  validateNativeDependencySource(trusted, JSON.parse(localInstallationBytes), localDependencies, nativeDependenciesRoot);
  const assets = new Map([["pins.json", pinBytes], ["qualification.json", qBytes], ["native-lifecycle-qualification.json", nativeBytes]]), add = (name, bytes, digest) => { assert.equal(hash(bytes), digest, `Changed reviewed source: ${name}`); assets.set(name, bytes); };
  assets.set("native-dependencies/local-installation.json", localInstallationBytes);
  assets.set("native-dependencies/local-validation.json", Buffer.from(json(localDependencies)));
  add("generation-instruction.txt", Buffer.from(GENERATION_INSTRUCTION), trusted.generationContractSHA256);
  add("final-context.txt", Buffer.from(FINAL_CONTEXT), trusted.finalContextSHA256);
  add("native-dependencies/package.json", await readFile(path.join(HERE, "native-dependencies/package.json")), trusted.nativeDependencies.packageJSONSHA256);
  add("native-dependencies/package-lock.json", await readFile(path.join(HERE, "native-dependencies/package-lock.json")), trusted.nativeDependencies.packageLockSHA256);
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
  const plan = studyPlan(corpus, views, descriptor); validateNativePrompt(native, plan);
  for (const [file, bytes] of plan.prompts) files.push(await put(out, file, bytes));
  const { prompts, ...fixed } = plan;
  const manifest = { ...CONTROLS, lifecycle, ...fixed, pinsSHA256, candidate: { revision: q.candidateSHA, sourceTree: q.sourceTree, treeSHA256: q.treeSHA256 },
    expectedResponseModel: trusted.expectedResponseModel, expectedResponseProvider: trusted.expectedResponseProvider, preparedAt: new Date().toISOString(), files };
  await put(out, "manifest.json", json(manifest)); await put(out, "manifest.sha256", hash(json(manifest)) + "\n");
  await put(out, "report.json", json({ protocol: 10, status: "prepared; no model request or code execution", workflows: 24, plannedFreshRequests: 32, finalAnswers: 24, primaryTokens: null })); return manifest;
}
export async function validateBundle(bundle, manifestSHA256, pinsSHA256) {
  await validateCurrentNode();
  assert(digest(manifestSHA256), "Reviewed manifest SHA-256 is required"); const raw = await readFile(path.join(bundle, "manifest.json"));
  assert.equal(hash(raw), manifestSHA256); assert.equal((await readFile(path.join(bundle, "manifest.sha256"), "utf8")).trim(), manifestSHA256);
  const manifest = JSON.parse(raw); for (const [key, value] of Object.entries(CONTROLS)) assert.deepEqual(manifest[key], value, `Changed study control: ${key}`);
  assert.equal(manifest.pinsSHA256, pinsSHA256); const files = new Map(); for (const item of manifest.files) { assert(!files.has(item.file), "Duplicate artifact"); files.set(item.file, await verified(bundle, item)); }
  assert.deepEqual(await names(bundle), [...files.keys(), "manifest.json", "manifest.sha256", "report.json"].sort(), "Unexpected frozen file");
  const pins = checkedPins(files.get("pins.json"), pinsSHA256), q = validateQualification(pins, files.get("qualification.json"));
  const native = validateNativeQualification(pins, files.get("native-lifecycle-qualification.json"), q);
  const localNativeDependencies = validateNativeDependencySource(pins, JSON.parse(files.get("native-dependencies/local-installation.json")), JSON.parse(files.get("native-dependencies/local-validation.json")));
  assert.deepEqual(manifest.lifecycle, native.lifecycle); assert.deepEqual(await readPinnedLifecycle(pins), native.lifecycle, "Use the qualified native observer");
  assert.equal(manifest.expectedResponseModel, pins.expectedResponseModel); assert.equal(manifest.expectedResponseProvider, pins.expectedResponseProvider);
  assert.deepEqual(manifest.candidate, { revision: q.candidateSHA, sourceTree: q.sourceTree, treeSHA256: q.treeSHA256 });
  const fixed = ["pins.json", "qualification.json", "native-lifecycle-qualification.json", "generation-instruction.txt", "final-context.txt", "native-dependencies/package.json", "native-dependencies/package-lock.json", "native-dependencies/local-installation.json", "native-dependencies/local-validation.json", PROTOCOL, METADATA_ADDENDUM, "oracle.json", "rubric.json", "runtime-descriptor.json", "runtime-package-lock.json", "client-model.json", "client-config.json", "candidate/package.json", "harness/kafka-copy-oracle.ts"];
  for (const [file, key] of [[PROTOCOL, "protocolSHA256"], ["generation-instruction.txt", "generationContractSHA256"], ["final-context.txt", "finalContextSHA256"], ["oracle.json", "oracleSHA256"], ["rubric.json", "rubricSHA256"], ["harness/kafka-copy-oracle.ts", "reconstructionOracleSHA256"], ["candidate/package.json", "packageSHA256"], ["runtime-descriptor.json", "runtimeDescriptorSHA256"]]) assert.equal(hash(files.get(file)), pins[key], `Changed reviewed artifact: ${file}`);
  assert.equal(hash(await readFile(path.join(ROOT, "docs/plans/observed-output", PROTOCOL))), pins.protocolSHA256, "Current Protocol 10 document differs");
  assert.equal(hash(files.get("runtime-package-lock.json")), pins.runtime.packageLockSHA256);
  for (const [name, key] of [["package.json", "packageJSONSHA256"], ["package-lock.json", "packageLockSHA256"]]) {
    assert.equal(hash(files.get("native-dependencies/" + name)), pins.nativeDependencies[key]);
    assert.equal(hash(await readFile(path.join(HERE, "native-dependencies", name))), pins.nativeDependencies[key], "Use the qualified native dependency lock");
  }
  await validateMetadataSources({ pins, modelBytes: files.get("client-model.json"), addendumBytes: files.get(METADATA_ADDENDUM) });
  const config = JSON.parse(files.get("client-config.json")); assert.deepEqual(config, clientConfig(SYSTEM));
  for (const [file, sha256] of Object.entries(pins.harnessSHA256)) { const name = "harness/" + file; fixed.push(name); assert.equal(hash(files.get(name)), sha256); assert.equal(hash(await readFile(path.join(HERE, file))), sha256, "Use the frozen harness"); }
  for (const item of q.builtFiles) { const name = "candidate/dist/" + item.file; fixed.push(name); assert.equal(hash(files.get(name)), item.sha256); }
  const sources = new Map(); for (const file of SOURCE_FILES) { fixed.push("sources/" + file); const bytes = files.get("sources/" + file); assert.equal(hash(bytes), pins.sourcesSHA256[file]); sources.set(file, bytes); }
  const corpus = buildCorpus(JSON.parse(files.get("oracle.json")), JSON.parse(files.get("rubric.json")), sources), views = new Map();
  for (const entry of corpus) { const name = `views/${entry.id}.txt`; fixed.push(name); views.set(entry.id, files.get(name)); }
  const descriptor = JSON.parse(files.get("runtime-descriptor.json")), plan = studyPlan(corpus, views, descriptor);
  validateNativePrompt(native, plan);
  for (const key of ["cases", "workflows", "phases"]) assert.deepEqual(manifest[key], plan[key], `Changed complete study ${key}`);
  for (const [name, bytes] of plan.prompts) { fixed.push(name); assert(files.get(name).equals(bytes), "Changed frozen prompt"); }
  assert.deepEqual([...files.keys()].sort(), fixed.sort(), "Unexpected study artifact");
  for (const [id, bytes] of await candidateViews(bundle, corpus)) assert(bytes.equals(views.get(id)), "View differs from qualified candidate");
  return { raw, manifest, pins, config, descriptor, localNativeDependencies, modelBytes: files.get("client-model.json") };
}
