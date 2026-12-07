// Donors: HuGR-Lean contract-v11/{admission,admission-evidence}.mjs at
// 3ca6ca31fd295cd8d313da84e31062392cf8b7be (MIT; repository LICENSE).
// Changes: prospective P13 source/CI binding separate from the unchanged 70 historical pins.
// Admission reads retained bytes only. It never reads a credential or contacts a provider.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { CAMPAIGN_ID, INPUT_BUNDLE, P13_POLICY, SOURCE_FILES, WORKFLOW, hash, digest, commit, validateSources, selectedSlots, prospectiveEvidence, SYNTHETIC_ANSWER, currentNetworkReceipt, currentNativeInstallation, CURRENT_INSTALLATION_FILE } from "./plan.mjs";
import { verified, safe, names, checkedPublicEndpoints } from "../contract-v11/plan.mjs";
import { observationStatus } from "../contract-v11/accounting.mjs";
import { validateBundle } from "../contract-v11/bundle.mjs";
import { terminalEvidence } from "./runner.mjs";
import { requireUnprivilegedIdentity } from "../../../diagnostics/native-stop-repro/ci-network-identity.mjs";

function asset(item) {
  assert(item && safe(item.file) && Number.isSafeInteger(item.bytes) && item.bytes >= 0 && digest(item.sha256), "A retained file/bytes/hash receipt is required");
  return item;
}
export function admissionBinding(admission) {
  return Object.fromEntries(["campaignID", "freezeCommit", "sourceSHA256", "inputBundle", "outputDirectory", "policy"].map(key => [key, admission[key]]));
}
export function validateAdmissionClaims(admission, out) {
  assert.equal(admission.schema, "contract-p13-admission-1"); assert.equal(admission.campaignID, CAMPAIGN_ID);
  assert.equal(admission.mode, "real"); assert.equal(admission.decision, "admitted"); assert(commit(admission.freezeCommit));
  assert.deepEqual(admission.inputBundle, INPUT_BUNDLE); assert.deepEqual(admission.policy, P13_POLICY);
  assert.equal(admission.outputDirectory, path.resolve(out), "Use the prospectively reserved P13 output directory");
  assert.deepEqual(Object.keys(admission.sourceSHA256).sort(), [...SOURCE_FILES].sort());
  assert(Object.values(admission.sourceSHA256).every(digest));
  for (const item of [admission.authorization, admission.campaign, admission.qualification?.report, admission.qualification?.ciRecord]) asset(item);
  const ci = admission.qualification.ci;
  assert(Number.isSafeInteger(ci.id) && ci.id > 0); assert.equal(ci.head_sha, admission.freezeCommit); assert.equal(ci.workflow_sha, admission.freezeCommit);
  assert.equal(ci.status, "completed"); assert.equal(ci.conclusion, "success"); assert.equal(ci.run_attempt, 1);
  assert.equal(ci.platform, "linux"); assert.equal(ci.workflow, WORKFLOW);
  assert(Array.isArray(admission.reviews) && admission.reviews.length === 2 && new Set(admission.reviews.map(review => review.reviewer)).size === 2);
  for (const review of admission.reviews) { assert(typeof review.reviewer === "string" && review.reviewer.trim()); asset(review.receipt); }
  return admission;
}
export function validateAuthorization(authorization) {
  assert.equal(authorization.schema, "contract-p13-user-authorization-1"); assert.equal(authorization.campaignID, CAMPAIGN_ID);
  const s = authorization.scope;
  for (const key of ["newCampaignOnly", "existingTemporaryCredentialAuthorized", "preserveP11AndP12TerminalSTOP", "priorUnknownUsageRemainsUnknown"]) assert.equal(s[key], true);
  assert.equal(s.plannedNativeWorkflows, 32); assert.equal(s.maxOutboundDispatchAttemptsPerSlot, 1); assert.equal(s.maxOutboundDispatchAttemptsCampaign, 32);
  assert.equal(s.model, "nvidia/nemotron-3-ultra-550b-a55b:free"); assert.equal(s.route, "NVIDIA only, zero price, no fallback");
  assert.deepEqual(s.destinationServices, ["OpenRouter", "NVIDIA"]);
  for (const key of ["operatorRetries", "modelRepairs", "availabilityModelProbes"]) assert.equal(s[key], 0);
  assert.equal(s.credentialContentsRecorded, false); assert.equal(s.credentialValueReadDuringPlanning, false);
}
export function validateQualificationClaims(report, admission, manifest) {
  const ci = admission.qualification.ci;
  assert.equal(report.schema, "contract-p13-native-qualification-1"); assert.equal(report.campaignID, CAMPAIGN_ID);
  assert.equal(report.mode, "fixture"); assert.equal(report.status, "qualified"); assert.equal(report.passed, true);
  assert.equal(report.failure, null); assert.deepEqual(report.failures, []); assert.deepEqual(report.inputBundle, INPUT_BUNDLE); assert.deepEqual(report.policy, P13_POLICY);
  assert.equal(report.sourceIdentity.qualificationSourceCommit, admission.freezeCommit);
  assert.equal(report.sourceIdentity.executionFreezeCommit, admission.freezeCommit); assert.deepEqual(report.sourceIdentity.sourceSHA256, admission.sourceSHA256);
  assert.equal(report.identity.head, ci.head_sha); assert.equal(report.identity.workflowSHA, ci.workflow_sha);
  assert.equal(report.identity.runId, String(ci.id)); assert.equal(report.identity.runAttempt, "1"); assert.equal(report.identity.platform, "linux");
  assert.equal(report.realProviderDispatchAttempts, 0); assert.equal(report.syntheticDispatchAttempts, 2);
  assert.deepEqual(report.controls.map(item => item.slotID), selectedSlots(manifest, "fixture").map(slot => slot.id));
  for (const control of report.controls) {
    assert.equal(control.passed, true); assert.equal(control.observationComplete, true); assert.equal(control.syntheticAnswerExact, true);
    assert.deepEqual(control.observedSyntheticUsage, { inputTokens: 42, outputTokens: 7, primaryTokens: 49, reportedCost: 0 });
  }
  assert(report.artifacts.length > 0 && new Set(report.artifacts.map(item => item.file)).size === report.artifacts.length);
  for (const item of report.artifacts) asset(item);
  for (const file of ["report.json", "node-identity.json", "isolation.json", "runtime.json", CURRENT_INSTALLATION_FILE, "gateway-final.json", "public-endpoints/models.json", "public-endpoints/receipt.json"])
    assert(report.artifacts.some(item => item.file === file), `Missing qualified artifact: ${file}`);
  for (const control of report.controls) for (const file of ["result.json", "observed.json", "resources.ndjson", "owned-process-signals.ndjson", "prospective-policy-validation.json"])
    assert(report.artifacts.some(item => item.file === `${control.slotID}/${file}`), `Missing qualified workflow artifact: ${file}`);
  return report;
}
export function validateCurrentInstallationEvidence({ report, runtime, installationBytes, pins }) {
  assert.deepEqual(runtime.sourceIdentity, report.sourceIdentity, "Current runtime belongs to another source identity");
  assert.deepEqual(runtime.inputBundle, INPUT_BUNDLE); assert.deepEqual(report.inputBundle, INPUT_BUNDLE);
  assert.deepEqual(runtime.historicalSourcesSHA256, pins.sourcesSHA256, "Current runtime historical sources changed");
  const binding = runtime.currentNativeInstallation; assert(binding, "Current installation binding is missing");
  const expected = currentNativeInstallation({ pins, installationBytes, dependencies: runtime.nativeDependencies,
    directory: binding.directory, sourceFile: binding.sourceFile });
  assert.deepEqual(binding, expected, "Current installation bytes, source validation or provenance changed");
  assert.deepEqual(report.currentNativeInstallation, expected, "Report and current runtime installation differ");
  return expected;
}
async function checkRetainedControls(directory, controls, fixture, read, requireTerminalGateway = true) {
  const load = async file => JSON.parse(await read(file)), gateway = await load("gateway-final.json"), rows = [];
  for (const control of controls) {
    const id = control.slotID, row = await load(`${id}/result.json`), observed = await load(`${id}/observed.json`);
    assert.equal(row.observationComplete, true); assert.equal(observationStatus(observed).complete, true);
    const proof = await load(`${id}/prospective-policy-validation.json`), nativeSession = await load(`${id}/native-session.json`), exported = await load(`${id}/session.json`);
    const lines = async file => (await read(`${id}/${file}`)).toString("utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
    const scope = { created: nativeSession.created?.projectID ?? null, exported: exported.info?.projectID ?? null };
    const fresh = prospectiveEvidence({ observed, resources: await lines("resources.ndjson"), processSamples: await lines("owned-process-signals.ndjson"),
      scope, gateway: gateway.slots.find(item => item.slotID === id), ...(fixture ? { expectedAnswer: SYNTHETIC_ANSWER } : {}) });
    assert.equal(fresh.valid, true); assert.deepEqual(fresh, proof, "Prospective gates do not match retained raw evidence");
    assert.deepEqual(observed.prospective, proof); assert.deepEqual(row.prospective, proof);
    for (const key of ["attempts", "observedModelCalls", "nativeRetries", "usage", "answer"])
      assert.deepEqual(row[key], observed.analysis[key], `Result differs from observed ${key}`);
    const delivery = await load(`${id}/sdk-system-delivery.json`); assert.equal(delivery.valid, true); assert.equal(delivery.delivery.length, 1);
    rows.push(row);
  }
  if (requireTerminalGateway) {
    assert.equal(gateway.closed, true); assert.equal(gateway.stopped, false); assert.deepEqual(gateway.violations, []);
    assert.equal(gateway.mode, fixture ? "fixture" : "live"); assert.equal(gateway.storageFailed, false);
    assert.equal(gateway.totals.dispatchAttempts, controls.length); assert.equal(gateway.totals.forwardedRequests, controls.length);
    assert.equal(gateway.totals.rejectedRequests, 0);
  }
  return { rows, gateway };
}
async function checkQualificationEvidence(report, directory, pins) {
  const retained = new Map();
  for (const item of report.artifacts) retained.set(item.file, await verified(directory, item));
  assert.deepEqual(await names(directory), [...retained.keys(), "qualification.json"].sort(), "Qualification inventory differs from retained files");
  const read = async file => { assert(retained.has(file), `Missing retained qualified bytes: ${file}`); return retained.get(file); };
  const summary = JSON.parse(await read("report.json"));
  for (const key of ["sourceIdentity", "inputBundle", "policy", "currentNativeInstallation", "controls", "identity", "passed", "status", "failure", "failures"])
    assert.deepEqual(summary[key], report[key], `Qualified summary differs: ${key}`);
  validateCurrentInstallationEvidence({ report, runtime: JSON.parse(await read("runtime.json")), installationBytes: await read(CURRENT_INSTALLATION_FILE), pins });
  await checkRetainedControls(directory, report.controls, true, read);
  const bootstrap = JSON.parse(await read("isolation.json")), node = JSON.parse(await read("node-identity.json"));
  assert.equal(bootstrap.schema, "contract-p13-ci-network-bootstrap-1"); assert.equal(bootstrap.mode, "fixture"); assert.equal(bootstrap.isolation, "ci-network-only");
  assert.equal(bootstrap.bootstrapSHA256, report.sourceIdentity.sourceSHA256["scripts/observed-output/contract-p13/ci_network_bootstrap.py"]);
  assert.equal(node.bootstrapSHA256, bootstrap.bootstrapSHA256); assert.equal(bootstrap.inheritedFDsClosed, true);
  assert.deepEqual(bootstrap.pythonInitialization, { isolated: 1, noSite: 1, bytecodeDisabled: true, optimize: 0 });
  requireUnprivilegedIdentity(node.identity, bootstrap.originalIdentity); requireUnprivilegedIdentity(bootstrap.droppedIdentity, bootstrap.originalIdentity);
  assert.deepEqual(node.identity.namespaces, bootstrap.droppedIdentity.namespaces);
  assert.equal(node.schema, "contract-p13-node-identity-2"); assert.deepEqual(node.identityAfter, node.identity);
  assert.equal(node.network.networkNamespaceBefore, node.identity.namespaces.net);
  assert.equal(node.network.networkNamespaceAfter, node.identityAfter.namespaces.net);
  assert.deepEqual(currentNetworkReceipt(node.network, bootstrap.droppedIdentity.namespaces.net), node.network, "Current namespace network receipt or provenance changed");
  // Preserve the original bootstrap ioctl separately; Node never claims a flags measurement from the shared sysfs mount.
  assert.deepEqual(bootstrap.network.interfaces, ["lo"]); assert.equal(bootstrap.network.loopbackFlags & 9, 9);
  assert(bootstrap.network.routesIPv4.split("\n").every(line => !line.trim() || line.startsWith("Iface") || line.trim().split(/\s+/)[0] === "lo"));
  assert(bootstrap.network.routesIPv6.split("\n").every(line => !line.trim() || line.trim().split(/\s+/).at(-1) === "lo"));
  for (const fds of [bootstrap.standardFDs, node.standardFDs]) {
    assert.equal(fds[0].kind, "devnull"); for (const fd of [0, 1, 2]) assert(["pipe", "regular", "devnull"].includes(fds[fd].kind));
  }
  checkedPublicEndpoints(await read("public-endpoints/models.json"), await read("public-endpoints/receipt.json"));
  return retained;
}
export async function validateAdmission({ file, sha256, out, expectedHead, manifest, pins }) {
  assert(digest(sha256)); const raw = await readFile(file); assert.equal(hash(raw), sha256, "Changed P13 admission");
  const admission = validateAdmissionClaims(JSON.parse(raw), out), root = path.dirname(path.resolve(file));
  const sourceIdentity = await validateSources({ expectedHead, freezeCommit: admission.freezeCommit, expectedHashes: admission.sourceSHA256 });
  const assets = new Map();
  const read = async item => { asset(item); const bytes = await verified(root, item); assets.set(item.file, bytes); return bytes; };
  const authorization = JSON.parse(await read(admission.authorization)); validateAuthorization(authorization);
  const campaign = JSON.parse(await read(admission.campaign)); assert.equal(campaign.campaignID, CAMPAIGN_ID);
  const qualificationBytes = await read(admission.qualification.report), qualification = validateQualificationClaims(JSON.parse(qualificationBytes), admission, manifest);
  const ci = JSON.parse(await read(admission.qualification.ciRecord));
  assert.equal(ci.id, admission.qualification.ci.id); assert.equal(ci.head_sha, admission.freezeCommit);
  assert.equal(ci.status, "completed"); assert.equal(ci.conclusion, "success"); assert.equal(ci.run_attempt, 1);
  assert.equal(ci.event, "push"); assert.equal(ci.path, `.github/workflows/${WORKFLOW}`);
  assert.equal(ci.repository?.full_name, "gustavomhss/HuGR-Lean");
  const qualificationRoot = path.dirname(path.join(root, admission.qualification.report.file));
  const retained = await checkQualificationEvidence(qualification, qualificationRoot, pins);
  for (const review of admission.reviews) {
    const receipt = JSON.parse(await read(review.receipt)); assert.equal(receipt.schema, "contract-p13-method-review-1");
    assert.equal(receipt.reviewer, review.reviewer); assert.equal(receipt.independent, true); assert.equal(receipt.decision, "approved");
    assert.deepEqual(receipt.binding, admissionBinding(admission));
    assert.equal(receipt.qualificationSHA256, admission.qualification.report.sha256);
    assert.equal(receipt.authorizationSHA256, admission.authorization.sha256); assert.equal(receipt.campaignSHA256, admission.campaign.sha256);
  }
  return { raw, admission, sourceIdentity, qualification, assets,
    verification: { schema: "contract-p13-admission-verification-1", campaignID: CAMPAIGN_ID, admissionSHA256: sha256,
      sourceIdentity, qualificationSHA256: hash(qualificationBytes), ciRunID: ci.id, retainedQualificationFiles: retained.size,
      independentReviewers: admission.reviews.map(review => review.reviewer), credentialRead: false, modelRequests: 0 } };
}
export async function checkQualification({ out, bundle, expectedHead }) {
  const report = JSON.parse(await readFile(path.join(out, "qualification.json"))), { manifest, pins } = await validateBundle(bundle, INPUT_BUNDLE.manifestSHA256, INPUT_BUNDLE.pinsSHA256);
  await validateSources({ expectedHead, freezeCommit: report.sourceIdentity.qualificationSourceCommit, expectedHashes: report.sourceIdentity.sourceSHA256 });
  assert.equal(report.sourceIdentity.qualificationSourceCommit, expectedHead);
  validateQualificationClaims(report, { freezeCommit: expectedHead, sourceSHA256: report.sourceIdentity.sourceSHA256,
    qualification: { ci: { id: Number(report.identity.runId), head_sha: expectedHead, workflow_sha: expectedHead } } }, manifest);
  await checkQualificationEvidence(report, out, pins);
  return { status: "qualified evidence independently verified", passed: true, campaignID: CAMPAIGN_ID, syntheticDispatchAttempts: 2, realProviderDispatchAttempts: 0 };
}
export async function checkRealResult({ out, bundle, expectedHead, admissionFile, admissionSHA256 }) {
  const { manifest, raw, pins } = await validateBundle(bundle, INPUT_BUNDLE.manifestSHA256, INPUT_BUNDLE.pinsSHA256);
  const admitted = await validateAdmission({ file: admissionFile, sha256: admissionSHA256, out, expectedHead, manifest, pins });
  const read = file => readFile(path.join(out, safe(file))), report = JSON.parse(await read("report.json"));
  const optional = async file => { try { return await read(file); } catch (error) { if (error.code === "ENOENT") return null; throw error; } };
  assert.deepEqual(await read("manifest.json"), raw); assert.deepEqual(await read("admission.json"), admitted.raw);
  assert.deepEqual(report.sourceIdentity, admitted.sourceIdentity); assert.equal(report.admissionSHA256, admissionSHA256);
  validateCurrentInstallationEvidence({ report, runtime: JSON.parse(await read("runtime.json")), installationBytes: await read(CURRENT_INSTALLATION_FILE), pins });
  assert.deepEqual(report.signals, JSON.parse(await read("signals.json")));
  const gateway = JSON.parse(await read("gateway-final.json")), files = await names(out), rows = [], partials = [];
  for (const slot of manifest.workflows) {
    const row = JSON.parse(await read(`${slot.id}/result.json`)); assert.equal(row.id, slot.id);
    const cap = await optional(`${slot.id}/workflow-cap.json`);
    if (cap) { const proof = JSON.parse(cap); assert.equal(proof.exceeded, true); assert.equal(proof.includesEvidencePersistence, true);
      assert(proof.elapsedMilliseconds > 300000); row.observationComplete = false; }
    rows.push(row);
    if (!row.observationComplete) {
      const observedBytes = await optional(`${slot.id}/observed.json`), observed = observedBytes ? JSON.parse(observedBytes) : null;
      if (observed?.analysis) for (const key of ["attempts", "observedModelCalls", "nativeRetries", "usage", "answer"])
        if (Object.hasOwn(row, key)) assert.deepEqual(row[key], observed.analysis[key], `Partial result differs from observed ${key}`);
      partials.push({ slotID: slot.id, attempted: row.attempted, observationComplete: false,
        observedReceiptPresent: observedBytes !== null, returnedObservationPresent: observed !== null,
        retainedFiles: files.filter(file => file.startsWith(slot.id + "/")), usage: row.usage,
        meaning: "Missing raw observation remains missing; no provider count, usage or acceptance is inferred" });
    }
  }
  const terminal = terminalEvidence(manifest, rows, gateway, { failure: report.failure, failures: report.failures, signals: report.signals });
  if (terminal.firstIncompleteSlot) {
    const first = manifest.workflows.findIndex(slot => slot.id === terminal.firstIncompleteSlot);
    for (const slot of manifest.workflows.slice(first + 1)) assert.deepEqual(files.filter(file => file.startsWith(slot.id + "/")), [`${slot.id}/result.json`], "Later native artifacts appeared after STOP");
  }
  const complete = rows.filter(row => row.observationComplete).map(row => ({ slotID: row.id }));
  if (complete.length) await checkRetainedControls(out, complete, false, read, false);
  let journal = { present: false, complete: false, dispatchIntents: null };
  if (gateway !== null) {
    const bytes = await optional("gateway/gateway-events.ndjson");
    if (bytes) {
      let events;
      try { events = bytes.toString("utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line)); }
      catch { assert.equal(gateway.storageFailed, true, "Gateway journal is malformed without a retained storage failure"); }
      if (events) {
        events.forEach((event, index) => assert.equal(event.sequence, index));
        const intents = events.filter(event => event.kind === "dispatch_intent"), finished = events.filter(event => event.kind === "request_body_complete");
        assert.equal(new Set(intents.map(event => event.slotID)).size, intents.length); assert(intents.length <= 32);
        for (const event of intents) { const slot = gateway.slots.find(item => item.slotID === event.slotID); assert(slot && slot.dispatchAttempts === 1); }
        if (!gateway.storageFailed) { assert.equal(intents.length, gateway.totals.dispatchAttempts); assert.equal(finished.length, gateway.totals.forwardedRequests); }
        journal = { present: true, complete: !gateway.storageFailed, dispatchIntents: intents.length };
      } else journal.present = true;
    } else assert.equal(gateway.storageFailed, true, "Gateway journal is missing without a retained storage failure");
    for (const slot of gateway.slots) {
      const directory = `gateway/${String(slot.ordinal).padStart(2, "0")}-${slot.slotID}`;
      if (slot.request) { const bytes = await read(`${directory}/request-body.bin`); assert.equal(bytes.length, slot.request.bytes); assert.equal(hash(bytes), slot.request.sha256); }
      if (slot.response) {
        const bytes = await optional(`${directory}/response-body.bin`);
        if (bytes) { assert.equal(bytes.length, slot.response.bytes); assert.equal(hash(bytes), slot.response.sha256); }
        else assert(slot.response.bytes === 0 && slot.response.complete === false, "Retained nonempty response evidence is missing");
      }
    }
  }
  const { expected } = terminal;
  for (const [key, value] of Object.entries(expected)) assert.deepEqual(report[key], value, `Terminal P13 report differs: ${key}`);
  return { status: report.status, evidenceVerified: true, qualificationComplete: report.qualificationComplete, campaignID: CAMPAIGN_ID,
    firstIncompleteSlot: terminal.firstIncompleteSlot, gatewayDispatchAttempts: report.gatewayDispatchAttempts,
    gatewayForwardedRequests: report.gatewayForwardedRequests, providerRequestCount: null, primaryTokens: report.primaryTokens,
    knownPhysicalSubtotal: report.knownPhysicalSubtotal, journal, partials };
}
