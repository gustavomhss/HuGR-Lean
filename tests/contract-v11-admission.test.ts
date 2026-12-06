import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
// @ts-expect-error Research helpers do not ship declarations.
import { checkedPins, REQUIRED_SOURCES, HARNESS_FILES, validateAdmissionClaims } from "../scripts/observed-output/contract-v11/admission.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { CLIENT, NODE_RUNTIME, SOURCE_TREE, CONTRACT_SHA256, SYSTEM_HASHES, CONTROLS, hash, json } from "../scripts/observed-output/contract-v11/plan.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { checkControl, deliveredMessages } from "../scripts/observed-output/contract-v11/qualification-checks.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { observationStatus, finalAnswerValid } from "../scripts/observed-output/contract-v11/accounting.mjs";
import { observed, force, fakeRun, plan, type Data } from "./contract-v11-fixtures.js";
// @ts-expect-error Research helpers do not ship declarations.
import { readCorpus, readContracts } from "../scripts/observed-output/contract-v11/plan.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { validateNativeCorpus } from "../scripts/observed-output/contract-v11/corpus-admission.mjs";
import { fileURLToPath } from "node:url";
// @ts-expect-error Research helpers do not ship declarations.
import { TASK_REVISION_SHA256, TASK_REVISION_FILE } from "../scripts/observed-output/contract-v11/task-revision.mjs";

function pins(): Data {
  const sourcesSHA256 = Object.fromEntries(REQUIRED_SOURCES.map((file: string) => [file, "a".repeat(64)]));
  sourcesSHA256[TASK_REVISION_FILE] = TASK_REVISION_SHA256;
  return { protocol: 11, repository: "gustavomhss/HuGR-Lean", candidateSHA: "b".repeat(40), sourceTree: SOURCE_TREE, contractSHA256: CONTRACT_SHA256,
    nodeRuntime: NODE_RUNTIME, nativeDependencies: CONTROLS.nativeDependencies, qualificationSHA256: "c".repeat(64), corpusManifestSHA256: "d".repeat(64),
    packageSHA256: "a".repeat(64), modelMetadataSHA256: "a".repeat(64), publicEndpointMetadataSHA256: "a".repeat(64), sourcesSHA256, taskRevisionSHA256: TASK_REVISION_SHA256,
    harnessSHA256: Object.fromEntries(HARNESS_FILES.map((file: string) => [file, sourcesSHA256[`scripts/observed-output/${file}`]])),
    expectedResponseModel: "nvidia/nemotron-3-ultra-550b-a55b:free", expectedResponseProvider: "Nvidia" };
}
test("pins bind all new orchestration, native helpers, oracle, corpus, metadata and exact runtime identities", () => {
  const value = pins(), check = (input: Data) => { const bytes = Buffer.from(json(input)); return checkedPins(bytes, hash(bytes)); };
  assert.deepEqual(check(value), value);
  for (const mutate of [
    (p: Data) => { delete p.sourcesSHA256["scripts/observed-output/contract-v11/native-run.mjs"]; },
    (p: Data) => { p.harnessSHA256["utility-client-lifecycle.mjs"] = "f".repeat(64); },
    (p: Data) => { p.nodeRuntime = { ...p.nodeRuntime, version: "v22.17.1" }; },
    (p: Data) => { p.nativeDependencies = { ...p.nativeDependencies, treeSHA256: "f".repeat(64) }; },
    (p: Data) => { p.contractSHA256 = "f".repeat(64); }, (p: Data) => { p.sourceTree = "f".repeat(40); },
    (p: Data) => { p.expectedResponseProvider = "Another provider"; }, (p: Data) => { p.expectedResponseModel = "another-model"; },
    (p: Data) => { delete p.corpusManifestSHA256; }, (p: Data) => { p.publicEndpointMetadataSHA256 = "f".repeat(64); },
  ]) { const changed = structuredClone(value); mutate(changed); assert.throws(() => check(changed)); }
});
test("run admission requires two independent exact-bundle reviews, successful exact-head Linux CI and fixed output", async () => {
  const p = pins(), { manifest: base } = await plan(), manifest = { ...base, pinsSHA256: "e".repeat(64), taskRevisionSHA256: TASK_REVISION_SHA256 }, output = "/tmp/synthetic-p11-fixed-output";
  const admission = { protocol: 11, decision: "admitted", manifestSHA256: hash(json(manifest)), pinsSHA256: manifest.pinsSHA256,
    candidateSHA: p.candidateSHA, outputDirectory: output, artifactSHA256: "f".repeat(64), qualificationSHA256: p.qualificationSHA256, taskRevisionSHA256: TASK_REVISION_SHA256,
    evidence: { unpackedDirectory: "ci/unpacked", ...Object.fromEntries(["archive", "artifactMetadata", "ciRun", "index"].map(key => [key, { file: `ci/${key}`, bytes: 1, sha256: "a".repeat(64) }])) },
    ci: { id: 123, head_sha: p.candidateSHA, workflow_sha: p.candidateSHA, platform: "linux", status: "completed", conclusion: "success", event: "push", run_attempt: 1, workflow: "response-contract-study.yml" },
    reviews: ["one", "two"].map(reviewer => ({ reviewer, decision: "approved", receiptSHA256: "a".repeat(64), receipt: { file: `reviews/${reviewer}.json`, bytes: 1, sha256: "a".repeat(64) }, manifestSHA256: hash(json(manifest)), pinsSHA256: manifest.pinsSHA256, candidateSHA: p.candidateSHA })) };
  const qualification = { identity: { runId: "123", runAttempt: "1", head: p.candidateSHA, workflowSHA: p.candidateSHA } };
  const check = (value: Data, target = output) => { const raw = Buffer.from(json(value)); return validateAdmissionClaims(raw, hash(raw), manifest, p, target, qualification); };
  assert.deepEqual(check(admission), admission); assert.throws(() => check(admission, "/tmp/replacement-output"));
  for (const mutate of [
    (a: Data) => { a.reviews.pop(); }, (a: Data) => { a.reviews[1].reviewer = "one"; },
    (a: Data) => { a.reviews[0].manifestSHA256 = "0".repeat(64); }, (a: Data) => { a.reviews[1].decision = "hold"; },
    (a: Data) => { a.ci.workflow_sha = "0".repeat(40); }, (a: Data) => { a.ci.head_sha = "0".repeat(40); },
    (a: Data) => { a.ci.platform = "darwin"; }, (a: Data) => { a.ci.conclusion = "failure"; }, (a: Data) => { a.ci.run_attempt = 2; }, (a: Data) => { a.ci.id = 456; },
  ]) { const changed = structuredClone(admission); mutate(changed); assert.throws(() => check(changed)); }
});
async function control(mode = "normal") {
  const { manifest, fixed } = await plan(), system = manifest.systems.current, user = fixed.prompts.get(manifest.workflows[0].prompt.file).toString();
  const result = observed(1); if (mode === "forced") force(result);
  const synthetic = JSON.parse(await readFile(new URL("../fixtures/observed-output/codemode/v10/unit/synthetic-native-installation.json", import.meta.url), "utf8"));
  assert.equal(synthetic.syntheticOnly, true);
  const configDirectory = "/tmp/synthetic-p11/config/opencode", prepared = { ...structuredClone(synthetic.installation.validation),
    stage: "prepared", directory: configDirectory, sourceDirectory: synthetic.installation.directory, sourceTreeSHA256: CONTROLS.nativeDependencies.treeSHA256,
    isolation: { projectConfigDisabled: true, globalConfigDirectory: configDirectory, configuredDirectory: configDirectory,
      homeConfigDirectory: "/synthetic/.opencode", homeConfigAbsent: true, configDirectories: [configDirectory] } };
  const requestMessages = [{ role: "system", content: system }, { role: "user", content: user }];
  const matrix = mode === "forced" ? await fakeRun((r: Data, _slot: Data, calls: number) => { if (calls === 1) force(r); }) : null;
  const matrixControl = matrix && { invocations: 1, nativeDependencyGuards: 1, rows: matrix.rows, manifest: matrix.manifest, summary: matrix.report };
  const report = { schema: "contract-v11-native-control-1", mode, contract: "current", binarySHA256: CLIENT.binarySHA256, lifecycle: CONTROLS.lifecycle,
    requests: 1, failures: [], systemSHA256: SYSTEM_HASHES.current, system, user, promptSHA256: hash(user), variants: manifest.systems,
    requestMessages, delivery: deliveredMessages(requestMessages, user, system, manifest.systems), deliveredPromptMatches: true, deliveredSystemMatches: true,
    nativeDependencies: { preparation: prepared, beforeBackend: { ...prepared, stage: "before-backend" } }, knownPhysicalSubtotal: 49,
    remainingProcessGroupObserved: false, remainingOwnedIdentities: [], observed: result, observation: observationStatus(result), finalAnswerValid: finalAnswerValid(result.analysis),
    nextSubmissionBlocked: mode === "forced", forcedControl: { ownershipRechecked: true, productionObserverFaultHook: false }, matrixControl };
  const owner = { mechanism: "linux-prctl-child-subreaper", subreaper: true, workerReturnCode: 0, timedOut: false, requestedSignal: null,
    capMilliseconds: 75000, elapsedMilliseconds: 100, cleanupComplete: true, remainingChildren: [], killedPids: [] };
  const item = { id: `${mode}-current`, mode, contract: "current" }; return { report, owner, item };
}
test("native control validation independently rechecks actual requests, complete usage and cleanup receipts", async () => {
  const { report, owner, item } = await control(); checkControl(item, report, owner);
  for (const mutate of [
    (r: Data) => { r.requestMessages[0].content = r.variants.explicit; }, (r: Data) => { r.systemSHA256 = SYSTEM_HASHES.explicit; },
    (r: Data) => { r.deliveredSystemMatches = false; }, (r: Data) => { r.observed.exportReceipt.cleanupComplete = false; },
    (r: Data) => { r.observed.backendReceipt.remainingChildren = [123]; }, (r: Data) => { r.observed.analysis.attempts[0].usage.inputTokens = 0; },
    (r: Data) => { r.nativeDependencies.beforeBackend.sourceDirectory = "/another-tree"; },
  ]) { const changed = structuredClone(report); mutate(changed); assert.throws(() => checkControl(item, changed, owner)); }
});
test("forced native control cannot replace the 32-slot stop ledger with claimed counters", async () => {
  const { report, owner, item } = await control("forced"); checkControl(item, report, owner);
  for (const mutate of [
    (r: Data) => { r.matrixControl.rows[1].attempted = true; }, (r: Data) => { r.matrixControl.nativeDependencyGuards = 2; },
    (r: Data) => { r.matrixControl.summary.knownPhysicalSubtotal = 0; }, (r: Data) => { r.observed.backendReceipt.cleanupComplete = false; },
    (r: Data) => { r.matrixControl.rows.pop(); },
  ]) { const changed = structuredClone(report); mutate(changed); assert.throws(() => checkControl(item, changed, owner)); }
});
test("fresh native provenance binds contract timeline, retained archive and proved producer/broker cleanup", async () => {
  const directory = fileURLToPath(new URL("../fixtures/observed-output/contract-v11/corpus/", import.meta.url));
  const { manifest, sources, provenance } = await readCorpus(directory), { contract } = await readContracts();
  assert.equal(provenance.cleanupProved, true); assert.equal(provenance.modelCallsForConstruction, 0);
  const expected = { contractSHA256: CONTRACT_SHA256, systems: SYSTEM_HASHES, contractFixedAt: contract.createdAt, sourceTree: SOURCE_TREE, nodeRuntime: NODE_RUNTIME };
  for (const mutate of [
    (m: Data) => { m.metadata.captureStartedAt = "2026-01-01T00:00:00Z"; },
    (m: Data) => { m.metadata.modelCallsForConstruction = 1; },
    (m: Data) => { m.metadata.nativeProducerModified = true; },
    (m: Data) => { m.metadata.oracleInputs.push("native/setup-first-hop.rpc.json"); },
  ]) { const changed = structuredClone(manifest); mutate(changed); assert.throws(() => validateNativeCorpus(changed, sources, expected)); }
  const changed = new Map<string, Buffer>(sources), receipt = JSON.parse(changed.get("capture-supervision.json")!.toString());
  receipt.brokers[0].cleanup.groupGone = false;
  const bytes = Buffer.from(json(receipt)), index = JSON.parse(changed.get("ci/index.json")!.toString());
  const member = index.files.find((item: Data) => item.file === "corpus/capture-supervision.json"); member.sha256 = hash(bytes); member.bytes = bytes.length;
  changed.set("capture-supervision.json", bytes); changed.set("ci/index.json", Buffer.from(json(index)));
  assert.throws(() => validateNativeCorpus(manifest, changed, expected));
});
