// Every source, build, capture and control receipt is bound before inference.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { validateResponseIdentity } from "../utility-client.mjs";
import { NATIVE_DEPENDENCIES_SPEC } from "../utility-client-dependencies.mjs";
import { ROOT, CLIENT, NODE_RUNTIME, SOURCE_TREE, CONTRACT_SHA256, hash, json, safe, validateNodeIdentity, validateNativeDependencySource } from "./plan.mjs";
import { checkControl, CONTROL_CASES } from "./qualification-checks.mjs";
import { TASK_REVISION_SHA256, TASK_REVISION_FILE, TRIGGER_REVIEW_FILE } from "./task-revision.mjs";
export const HARNESS_FILES = ["utility.mjs", "utility-client.mjs", "utility-client-evidence.mjs", "utility-client-native-events.mjs",
  "utility-client-lifecycle.mjs", "utility-client-lifecycle-process.mjs", "utility-client-lifecycle-process.py", "utility-client-lifecycle-receiver.mjs",
  "utility-client-dependencies.mjs", "codemode-native-dependencies-install.mjs", "codemode-process-supervisor.py", "codemode-followup-qualification.mjs",
  "utility-codemode-plan.mjs", "utility-codemode.mjs", "utility-codemode-v10-plan.mjs", "utility-codemode-generation-contract.mjs",
  ...["plan", "accounting", "runner", "native-run", "bundle", "admission", "admission-evidence", "archive-evidence", "native-evidence",
    "corpus-admission", "task-revision", "qualification", "qualification-checks", "qualification-smoke", "mutation"].map(name => `contract-v11/${name}.mjs`)];
export const REQUIRED_SOURCES = [...HARNESS_FILES.map(file => `scripts/observed-output/${file}`),
  "scripts/observed-output/native-dependencies/package.json", "scripts/observed-output/native-dependencies/package-lock.json",
  "scripts/observed-output/contract-v11/contract.json", "scripts/observed-output/contract-v11/current.txt", "scripts/observed-output/contract-v11/explicit.txt",
  "tests/helpers/kafka-copy-oracle.ts", "tests/contract-v11-study.test.ts", "tests/contract-v11-admission.test.ts",
  "tests/contract-v11-fixtures.ts",
  "tests/contract-v11-capture-oracle.mjs",
  "tests/contract-v11-capture.test.ts", "tests/contract-v11-capture-native.test.ts", "tests/contract-v11-task-revision.test.ts", "tests/contract-v11-evidence.test.ts",
  "tests/observed-output-utility-client-lifecycle.test.ts", "tests/observed-output-utility-client-dependencies.test.ts", "tests/observed-output-native-dependencies-install.test.ts",
  "scripts/observed-output/contract-v11/capture-native.mjs", "scripts/observed-output/contract-v11/capture-transport.mjs", "scripts/observed-output/contract-v11/capture-run.py",
  TASK_REVISION_FILE, TRIGGER_REVIEW_FILE,
  "fixtures/observed-output/contract-v11/planning/CORPUS-LIMITATIONS.md", "fixtures/observed-output/contract-v11/planning/TASK-SPECIFICATION-REVISION.md",
  "scripts/observed-output/contract_v11_grading_packets.py", "scripts/observed-output/contract_v11_grading_review.py", "tests/contract-v11-grading.test.py",
  "scripts/observed-output/codemode_v10_grading_packets.py",
  ".github/workflows/response-contract-study.yml", ".github/workflows/response-contract-capture.yml", "package.json", "package-lock.json",
  "scripts/build.mjs", "scripts/check-structure.mjs", "tsconfig.json",
  "fixtures/observed-output/contract-v11/planning/model-endpoints.json", "fixtures/observed-output/contract-v11/planning/model-endpoints-source.json",
  "docs/plans/observed-output/CLIENT-UTILITY-CONTRACT-V11-PROTOCOL.md", "docs/plans/observed-output/client-model-nemotron-codemode.json"];
const digest = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
export async function sourceHashes(root = ROOT) {
  const hashes = {}; for (const file of REQUIRED_SOURCES) hashes[file] = hash(await readFile(path.join(root, file))); return hashes;
}
export function checkedPins(raw, expected) {
  assert(digest(expected), "Reviewed pins SHA-256 is required"); assert.equal(hash(raw), expected, "Changed reviewed pins");
  const pins = JSON.parse(raw); assert.equal(pins.protocol, 11); assert.equal(pins.repository, "gustavomhss/HuGR-Lean");
  assert(/^[0-9a-f]{40}$/.test(pins.candidateSHA)); assert.equal(pins.sourceTree, SOURCE_TREE); assert.equal(pins.contractSHA256, CONTRACT_SHA256);
  assert.equal(pins.taskRevisionSHA256, TASK_REVISION_SHA256);
  assert.deepEqual(pins.nodeRuntime, NODE_RUNTIME); assert.deepEqual(pins.nativeDependencies, NATIVE_DEPENDENCIES_SPEC);
  for (const key of ["qualificationSHA256", "corpusManifestSHA256", "packageSHA256", "modelMetadataSHA256", "publicEndpointMetadataSHA256"]) assert(digest(pins[key]), `Missing ${key}`);
  assert.deepEqual(Object.keys(pins.sourcesSHA256).sort(), [...REQUIRED_SOURCES].sort());
  for (const sha256 of Object.values(pins.sourcesSHA256)) assert(digest(sha256));
  assert.equal(pins.sourcesSHA256[TASK_REVISION_FILE], TASK_REVISION_SHA256);
  assert.equal(pins.publicEndpointMetadataSHA256, pins.sourcesSHA256["fixtures/observed-output/contract-v11/planning/model-endpoints.json"]);
  assert.deepEqual(pins.harnessSHA256, Object.fromEntries(HARNESS_FILES.map(file => [file, pins.sourcesSHA256[`scripts/observed-output/${file}`]])));
  validateResponseIdentity(pins.expectedResponseModel, pins.expectedResponseProvider); return pins;
}
export function validateQualification(pins, raw) {
  assert.equal(hash(raw), pins.qualificationSHA256, "Changed exact-source native qualification"); const q = JSON.parse(raw);
  assert.equal(q.protocol, 11); assert.equal(q.phase, "response-contract-native-qualification-v1"); assert.equal(q.status, "qualified");
  assert.equal(q.candidateSHA, pins.candidateSHA); assert.equal(q.sourceTree, SOURCE_TREE); assert.equal(q.platform, "linux");
  assert.equal(q.identity.head, pins.candidateSHA); assert.equal(q.identity.workflowSHA, pins.candidateSHA);
  assert(/^\d+$/.test(q.identity.runId) && Number(q.identity.runId) > 0, "Native qualification needs retained Linux CI run identity");
  assert.equal(q.identity.runAttempt, "1");
  validateNodeIdentity(q.nodeRuntime, pins.nodeRuntime); assert.deepEqual(q.nativeDependencies, pins.nativeDependencies);
  assert.equal(q.binarySHA256, CLIENT.binarySHA256); assert.equal(q.contractSHA256, CONTRACT_SHA256);
  for (const key of ["corpusManifestSHA256", "taskRevisionSHA256", "packageSHA256", "modelMetadataSHA256", "publicEndpointMetadataSHA256"]) assert.equal(q[key], pins[key]);
  assert.deepEqual(q.sourceSHA256, pins.sourcesSHA256); assert.equal(q.modelRequests, 0); assert.equal(q.realProviderRequests, 0);
  assert.equal(q.syntheticRequests, 4); assert.equal(q.knownSyntheticTokenSubtotal, 196);
  const { dependencies } = validateNativeDependencySource(pins, q.nativeDependencyInstallation, q.nativeDependenciesValidation);
  assert(Array.isArray(q.builtFiles) && q.builtFiles.length > 0); assert.equal(new Set(q.builtFiles.map(item => safe(item.file))).size, q.builtFiles.length);
  for (const item of q.builtFiles) assert(item.file.endsWith(".js") && digest(item.sha256) && Number.isSafeInteger(item.bytes) && item.bytes > 0);
  assert(q.builtFiles.some(item => item.file === "core/automatic.js")); assert(q.builtFiles.some(item => item.file === "profiles/auto-kafka-copy.js"));
  assert.equal(q.treeSHA256, hash(json(q.builtFiles)));
  assert.deepEqual(q.cases.map(item => ({ id: item.id, mode: item.mode, contract: item.contract })), CONTROL_CASES);
  for (const item of q.cases) {
    assert.equal(item.passed, true); assert.equal(item.failure, null); checkControl(item, item.report, item.ownership);
    assert.equal(item.report.promptSHA256, q.nativePromptSHA256);
    assert.deepEqual(item.report.sourceSHA256, q.sourceSHA256);
    assert.equal(item.report.nativeDependencies.preparation.sourceDirectory, dependencies.directory);
    assert(Date.parse(dependencies.validatedAt) <= Date.parse(item.report.nativeDependencies.preparation.validatedAt));
  }
  assert.equal(q.preservation.length, 4);
  for (const [index, item] of q.preservation.entries()) {
    assert.equal(item.id, ["case-1-versions", "case-2-partial-fanout", "case-3-unrelated-equal", "case-4-no-gain"][index]);
    assert.equal(item.roundtrip, true); assert.equal(item.changed, index !== 3); assert(digest(item.originalSHA256) && digest(item.viewSHA256));
    if (index === 3) assert.equal(item.originalSHA256, item.viewSHA256);
  }
  assert.equal(q.mutation.restoredByteExact, true); assert.equal(q.mutation.mutationRejected, true); assert.equal(q.mutation.restoredTestsPassed, true);
  assert.equal(q.mutation.sourceSHA256, pins.harnessSHA256["contract-v11/runner.mjs"]);
  return q;
}
// Claim-shape checking alone is not admission; admission-evidence.mjs verifies retained bytes.
export function validateAdmissionClaims(raw, sha256, manifest, pins, output, qualification) {
  assert(digest(sha256)); assert.equal(hash(raw), sha256, "Changed approved admission"); const admission = JSON.parse(raw);
  assert.equal(admission.protocol, 11); assert.equal(admission.decision, "admitted");
  assert.equal(admission.manifestSHA256, hash(json(manifest))); assert.equal(admission.pinsSHA256, manifest.pinsSHA256);
  assert.equal(admission.candidateSHA, pins.candidateSHA); assert.equal(admission.outputDirectory, path.resolve(output), "Use the prospectively fixed output directory");
  assert.equal(admission.taskRevisionSHA256, pins.taskRevisionSHA256);
  assert.equal(manifest.taskRevisionSHA256, pins.taskRevisionSHA256);
  assert(digest(admission.artifactSHA256)); assert(digest(admission.qualificationSHA256)); assert.equal(admission.qualificationSHA256, pins.qualificationSHA256);
  const ci = admission.ci;
  assert.equal(ci.head_sha, pins.candidateSHA); assert.equal(ci.workflow_sha, pins.candidateSHA); assert.equal(ci.platform, "linux");
  assert.equal(ci.status, "completed"); assert.equal(ci.conclusion, "success"); assert.equal(ci.event, "push"); assert.equal(ci.run_attempt, 1);
  assert(Number.isSafeInteger(ci.id) && ci.id > 0); assert.equal(ci.workflow, "response-contract-study.yml");
  assert.equal(qualification.identity.runId, String(ci.id), "Native qualification came from another CI run");
  assert.equal(qualification.identity.runAttempt, String(ci.run_attempt));
  assert.equal(qualification.identity.head, ci.head_sha); assert.equal(qualification.identity.workflowSHA, ci.workflow_sha);
  assert(admission.evidence && safe(admission.evidence.unpackedDirectory));
  for (const key of ["archive", "artifactMetadata", "ciRun", "index"]) {
    const item = admission.evidence[key]; assert(item && safe(item.file) && Number.isSafeInteger(item.bytes) && item.bytes >= 0 && digest(item.sha256));
  }
  assert.equal(admission.reviews.length, 2); assert.equal(new Set(admission.reviews.map(item => item.reviewer)).size, 2);
  for (const review of admission.reviews) {
    assert(typeof review.reviewer === "string" && review.reviewer.trim()); assert.equal(review.decision, "approved");
    assert(digest(review.receiptSHA256)); assert.equal(review.manifestSHA256, admission.manifestSHA256);
    assert(review.receipt && safe(review.receipt.file) && review.receipt.sha256 === review.receiptSHA256 && Number.isSafeInteger(review.receipt.bytes) && review.receipt.bytes > 0);
    assert.equal(review.pinsSHA256, admission.pinsSHA256); assert.equal(review.candidateSHA, pins.candidateSHA);
  }
  return admission;
}
