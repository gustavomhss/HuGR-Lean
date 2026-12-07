// Concrete admission chain: service records -> ZIP/index -> raw controls -> two real reviews.
import assert from "node:assert/strict";
import { hash, json, safe } from "./plan.mjs";
import { CONTROL_CASES } from "./qualification-checks.mjs";
import { retainedFile, verifyArchive } from "./archive-evidence.mjs";
import { verifyRawNativeControl } from "./native-evidence.mjs";
import { validateAdmissionClaims, validateQualification } from "./admission.mjs";
export async function validateAdmission({ raw, sha256, manifest, pins, output, qualification, qualificationBytes, root }) {
  const admission = validateAdmissionClaims(raw, sha256, manifest, pins, output, qualification);
  assert.equal(hash(qualificationBytes), pins.qualificationSHA256);
  validateQualification(pins, qualificationBytes);
  assert.deepEqual(JSON.parse(qualificationBytes), qualification);
  return { admission, ...await verifyAdmissionEvidence({ root, admission, pins, qualification, qualificationBytes }) };
}
export function verifyCIRecords(admission, pins, qualification, ci, artifact, archiveBytes) {
  assert.equal(ci.head_sha, pins.candidateSHA); assert.equal(ci.status, "completed"); assert.equal(ci.conclusion, "success");
  assert.equal(ci.event, "push"); assert.equal(ci.run_attempt, 1);
  for (const key of ["id", "head_sha", "status", "conclusion", "event", "run_attempt"]) assert.deepEqual(ci[key], admission.ci[key], `Retained CI service record differs: ${key}`);
  assert.equal(ci.path, ".github/workflows/response-contract-study.yml"); assert.equal(ci.repository.full_name, pins.repository);
  assert.equal(ci.url, `https://api.github.com/repos/${pins.repository}/actions/runs/${ci.id}`);
  assert.equal(ci.html_url, `https://github.com/${pins.repository}/actions/runs/${ci.id}`); assert.equal(ci.head_commit.id, pins.candidateSHA);
  assert.equal(qualification.identity.head, ci.head_sha); assert.equal(qualification.identity.workflowSHA, ci.head_sha);
  assert.equal(qualification.identity.runId, String(ci.id)); assert.equal(qualification.identity.runAttempt, String(ci.run_attempt));
  assert.equal(qualification.platform, "linux"); assert.equal(admission.ci.platform, "linux");
  assert(Number.isSafeInteger(artifact.id) && artifact.id > 0); assert.equal(artifact.expired, false);
  assert.equal(artifact.name, `response-contract-study-proof-${pins.candidateSHA}`);
  assert.equal(artifact.archive_download_url, `https://api.github.com/repos/${pins.repository}/actions/artifacts/${artifact.id}/zip`);
  assert.equal(artifact.workflow_run.id, ci.id); assert.equal(artifact.workflow_run.head_sha, ci.head_sha);
  assert.equal(artifact.digest, "sha256:" + hash(archiveBytes)); assert.equal(hash(archiveBytes), admission.artifactSHA256);
  assert.equal(artifact.size_in_bytes, archiveBytes.length);
}
export function verifyReviewReceipt(bytes, declared, admission) {
  assert.equal(hash(bytes), declared.receiptSHA256, "Actual independent review receipt differs from admission");
  assert.equal(declared.receipt.sha256, declared.receiptSHA256); const receipt = JSON.parse(bytes);
  assert.equal(receipt.schema, "contract-v11-method-review-1"); assert.equal(receipt.independent, true); assert.equal(receipt.decision, "approved");
  assert.equal(receipt.reviewer, declared.reviewer); assert.equal(receipt.decision, declared.decision);
  for (const key of ["manifestSHA256", "pinsSHA256", "candidateSHA", "qualificationSHA256", "artifactSHA256", "taskRevisionSHA256", "outputDirectory"]) assert.equal(receipt[key], admission[key], `Review receipt binds another ${key}`);
  assert.equal(receipt.ciRunID, admission.ci.id); assert.equal(receipt.runAttempt, admission.ci.run_attempt); return receipt;
}
export function verifyQualificationMembers(files, qualification, qualificationBytes, pins) {
  const read = name => { assert(files.has(name), `Missing actual qualification evidence: ${name}`); return files.get(name); }, parsed = name => JSON.parse(read(name));
  assert.deepEqual(read("native/report.json"), qualificationBytes, "Retained CI qualification differs byte-for-byte from frozen bundle");
  assert.equal(hash(read("native/report.json")), pins.qualificationSHA256);
  const nativeIndex = parsed("native/index.json"); assert(Array.isArray(nativeIndex.files));
  assert.equal(new Set(nativeIndex.files.map(item => safe(item.file))).size, nativeIndex.files.length);
  const nativeMembers = [...files.keys()].filter(file => file.startsWith("native/") && file !== "native/index.json").sort();
  assert.deepEqual(nativeMembers, nativeIndex.files.map(item => "native/" + item.file).sort(), "Incomplete native control evidence index");
  for (const item of nativeIndex.files) { const bytes = read("native/" + item.file); assert.equal(bytes.length, item.bytes); assert.equal(hash(bytes), item.sha256); }
  for (const excluded of nativeIndex.excluded) assert(CONTROL_CASES.some(item => ["cache", "config", "cwd", "data", "state"].some(name => excluded === `${item.id}/${name}/`)), "Unexpected native evidence exclusion");
  assert.deepEqual(qualification.cases.map(item => item.id), CONTROL_CASES.map(item => item.id)); const controls = [];
  for (const item of qualification.cases) {
    const prefix = `native/${item.id}/`, report = parsed(prefix + "report.json");
    assert.deepEqual(report, item.report); assert.deepEqual(parsed(`native/${item.id}-supervision/descendants.json`), item.ownership);
    const input = read(`native/${item.id}-input.json`); assert.equal(hash(input), report.inputSHA256); assert.deepEqual(read(prefix + "input.json"), input);
    const delivered = JSON.parse(input); assert.equal(delivered.user, report.user); assert.equal(delivered.system, report.system);
    assert.equal(delivered.contract, item.contract); assert.deepEqual(delivered.manifest, parsed("native/manifest.json"));
    if (item.mode === "forced") assert.deepEqual(parsed(prefix + "matrix-control.json"), report.matrixControl);
    controls.push({ id: item.id, ...verifyRawNativeControl(name => read(prefix + safe(name)), report) });
  }
  assert.deepEqual(parsed("native/preservation.json"), qualification.preservation);
  assert.deepEqual(parsed("mutation/report.json"), qualification.mutation);
  for (const [id, label] of [["red", "mutation-red"], ["green", "restoration-green"]]) for (const stream of ["stdout", "stderr"])
    assert.equal(hash(read(`mutation/${label}.${stream}`)), qualification.mutation[id][stream + "SHA256"]);
  assert.deepEqual(parsed("native-dependency-installation/report.json"), qualification.nativeDependencyInstallation);
  assert.deepEqual([...files.keys()].filter(file => file.startsWith("candidate-dist/") && file.endsWith(".js")).sort(), qualification.builtFiles.map(item => "candidate-dist/" + item.file).sort());
  for (const item of qualification.builtFiles) { const bytes = read("candidate-dist/" + item.file); assert.equal(hash(bytes), item.sha256); assert.equal(bytes.length, item.bytes); }
  return controls;
}
export async function verifyAdmissionEvidence({ root, admission, pins, qualification, qualificationBytes }) {
  const evidence = admission.evidence; assert(evidence && typeof evidence === "object");
  for (const key of ["archive", "artifactMetadata", "ciRun", "index"]) assert(evidence[key] && safe(evidence[key].file));
  safe(evidence.unpackedDirectory);
  const assets = new Map(), add = async descriptor => { assert(!assets.has(descriptor.file), "Duplicate admission evidence path"); const bytes = await retainedFile(root, descriptor); assets.set(descriptor.file, bytes); return bytes; };
  const artifact = JSON.parse(await add(evidence.artifactMetadata)), ci = JSON.parse(await add(evidence.ciRun));
  const archive = await verifyArchive(root, evidence);
  verifyCIRecords(admission, pins, qualification, ci, artifact, archive.archiveBytes);
  assets.set(evidence.archive.file, archive.archiveBytes); assets.set(evidence.index.file, archive.indexBytes);
  const controls = verifyQualificationMembers(archive.files, qualification, qualificationBytes, pins);
  for (const [file, bytes] of archive.files) { const name = safe(evidence.unpackedDirectory + "/" + file); assert(!assets.has(name)); assets.set(name, bytes); }
  const reviews = [];
  for (const declared of admission.reviews) reviews.push(verifyReviewReceipt(await add(declared.receipt), declared, admission));
  assert.equal(new Set(admission.reviews.map(item => item.receipt.file)).size, 2);
  const verification = { protocol: 11, archive: archive.verified, ciRunID: ci.id, candidateSHA: ci.head_sha,
    qualificationSHA256: hash(qualificationBytes), rawControls: controls,
    reviewReceipts: admission.reviews.map(item => ({ reviewer: item.reviewer, file: item.receipt.file, sha256: item.receiptSHA256 })),
    verifiedFileCount: assets.size, zipVerificationProcess: { ...archive.receipt, stdout: undefined, stderr: undefined,
      stdoutSHA256: hash(archive.receipt.stdout), stderrSHA256: hash(archive.receipt.stderr) } };
  return { assets, verification, verificationBytes: Buffer.from(json(verification)) };
}
