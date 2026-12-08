/** Qualification-only source oracle: no product parser, renderer or model imports. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

function validateExpectation(expectation) {
  assert.ok(expectation && typeof expectation === "object", "named-step expectation is required");
  const frameLabel = value => typeof value === "string" && value.length > 0 && !/[\t\r\n]/u.test(value);
  assert.ok(frameLabel(expectation.step) && expectation.step !== "UNKNOWN STEP", "expected step must be a native named step");
  for (const field of ["failedJobs", "siblingJobs"]) {
    assert.ok(Array.isArray(expectation[field]) && expectation[field].length > 0 &&
      expectation[field].every(frameLabel), `${field} must contain exact native job labels`);
  }
  assert.ok(!expectation.failedJobs.some(job => expectation.siblingJobs.includes(job)),
    "failed and sibling job labels must be distinct");
  for (const field of ["failureBody", "siblingBody"]) {
    assert.ok(typeof expectation[field] === "string" && expectation[field].length > 0 &&
      !/[\r\n]/u.test(expectation[field]), `${field} must be an exact native single-line body`);
  }
  assert.ok(expectation.failureBody !== expectation.siblingBody, "expected result bodies must diverge");
}

function nativeRow(line, number) {
  let source = line.replace(/\r$/u, "");
  if (number === 1) {
    if (source.startsWith("\x1b[?25l")) {
      // The independently verified native progress boundary occupies physical L1.
      const progress = /^(?:\x1b\[\?25l(?:\r|\x1b\[(?:K|36m|0m)|[⣾⣽⣻⢿⡿⣟⣯⣷])*\x1b\[\?25h\r\x1b\[K){3}/u.exec(source);
      if (!progress) return;
      source = source.slice(progress[0].length);
    }
    source = source.replace(/^\ufeff/u, "");
  }
  const fields = /^([^\t]+)\t([^\t]+)\t(.*)$/su.exec(source);
  if (!fields) return;
  const timestamp = /^\ufeff?\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z ?(.*)$/su.exec(fields[3]);
  return { line: number, job: fields[1], step: fields[2], body: timestamp?.[1] ?? fields[3] };
}

export function findNativeNamedRows(original, expectation) {
  validateExpectation(expectation);
  const failures = new Map(), siblings = new Map();
  const failedJobs = new Set(expectation.failedJobs), siblingJobs = new Set(expectation.siblingJobs);
  original.split("\n").forEach((line, index) => {
    const row = nativeRow(line, index + 1);
    if (!row || row.step !== expectation.step) return;
    if (failedJobs.has(row.job) && row.body === expectation.failureBody) failures.set(row.line, row);
    if (siblingJobs.has(row.job) && row.body === expectation.siblingBody) siblings.set(row.line, row);
  });
  return { failures, siblings };
}

export function verifyNamedMetadata(run, jobs, expectation) {
  assert.equal(String(run.id), expectation.runId, "holdout run ID changed");
  assert.equal(run.head_sha, expectation.headSha, "holdout source head changed");
  assert.equal(run.run_attempt, expectation.attempt, "holdout attempt changed");
  assert.equal(run.path, expectation.workflowPath, "holdout workflow changed");
  assert.equal(run.repository?.full_name, expectation.repository, "holdout repository changed");
  assert.equal(run.repository?.private, false, "holdout source must be public");
  assert.equal(run.status, "completed", "holdout run must be complete");
  assert.equal(jobs.total_count, expectation.totalJobs, "holdout job count changed");
  assert.equal(jobs.jobs.length, expectation.totalJobs, "holdout job page is incomplete");
  assert.equal(expectation.failedJobs.length, 1, "holdout must select one explicit failed job");
  assert.equal(expectation.siblingJobs.length, 1, "holdout must select one explicit sibling job");
  const relevantJobs = expectation.jobs.map(expected => {
    const found = jobs.jobs.filter(job => job.id === expected.id);
    assert.equal(found.length, 1, "pinned holdout job is missing or repeated");
    const job = found[0];
    assert.equal(String(job.run_id), expectation.runId, "holdout job belongs to another run");
    assert.equal(job.name, expected.label, "holdout job label changed");
    assert.equal(jobs.jobs.filter(other => other.name === expected.label).length, 1,
      "native job label is ambiguous across API job IDs");
    assert.equal(job.status, "completed", "holdout job must be complete");
    assert.equal(job.conclusion, expected.conclusion, "holdout job conclusion changed");
    const steps = job.steps.filter(step => step.name === expectation.step);
    assert.equal(steps.length, 1, "pinned holdout step is missing or ambiguous");
    assert.equal(steps[0].number, expected.stepNumber, "holdout step number changed");
    assert.equal(steps[0].conclusion, expected.conclusion, "holdout step conclusion changed");
    return { id: job.id, label: job.name, conclusion: job.conclusion, completedAt: job.completed_at,
      step: { name: steps[0].name, number: steps[0].number, conclusion: steps[0].conclusion } };
  });
  for (const [field, conclusion] of [["failedJobs", "failure"], ["siblingJobs", "success"]]) {
    assert.ok(relevantJobs.some(job => job.label === expectation[field][0] && job.conclusion === conclusion),
      "selected named pair contradicts pinned metadata");
  }
  const completedAt = jobs.jobs.map(job => job.completed_at).sort().at(-1);
  assert.ok(Number.isFinite(Date.parse(completedAt)), "holdout completion time is missing");
  return { totalJobs: jobs.total_count, relevantJobs, completedAt,
    scope: "API provenance is separate; only the displayed pair is qualified from native rows",
    siblingMeaning: expectation.siblingMeaning };
}

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
export const SOURCE_MAX_BYTES = 16 * 1024 * 1024;
const SET_LIMIT = 6;

/** Freeze and validate the declared set before observing any native source. */
export function loadNamedSourceSet(manifestBytes, readExpectation) {
  const manifest = JSON.parse(manifestBytes);
  assert.equal(manifest.schema, "hugr-lean/named-source-set/1");
  assert.equal(manifest.selectionRule, "first-eligible-in-declared-order");
  assert.ok(Array.isArray(manifest.candidates) && manifest.candidates.length > 0 &&
    manifest.candidates.length <= SET_LIMIT, "invalid named source-set size");
  const names = new Set(), identities = new Set();
  const candidates = manifest.candidates.map(filename => {
    assert.ok(typeof filename === "string" &&
      /^public-named-step-expectation(?:\.[a-z]+-[0-9]+)?\.json$/u.test(filename),
      "source-set filename must be a pinned expectation basename");
    assert.ok(!names.has(filename), "duplicate source-set filename");
    names.add(filename);
    const expectationBytes = Buffer.from(readExpectation(filename)), expectation = JSON.parse(expectationBytes);
    validateExpectation(expectation);
    assert.equal(expectation.name, "public-named");
    assert.match(expectation.repository, /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u);
    assert.match(expectation.runId, /^[1-9][0-9]*$/u);
    assert.ok(Number.isSafeInteger(expectation.attempt) && expectation.attempt > 0);
    assert.match(expectation.headSha, /^[a-f0-9]{40}$/u);
    const identity = expectation.repository + "/" + expectation.runId + "/" + expectation.attempt;
    assert.ok(!identities.has(identity), "duplicate source-set run/attempt");
    identities.add(identity);
    return { filename, expectationBytes, expectation, expectationSha256: sha(expectationBytes) };
  });
  return { manifestSha256: sha(manifestBytes), candidates };
}

/** Observe all declared sources, then choose by source eligibility alone.
 * Native bytes of the selected source are retained in memory for the subsequent
 * strict view oracle. No rendering, scoring, fallback on view failure, or raw
 * evidence upload occurs here. Every nonselected observation is retained.
 */
export async function selectNamedSource(sourceSet, observe, publish = () => {}) {
  assert.ok(sourceSet.candidates.length > 0 && sourceSet.candidates.length <= SET_LIMIT);
  const receipt = { schema: "hugr-lean/named-source-selection/1",
    manifestSha256: sourceSet.manifestSha256, selectionRule: "first-eligible-in-declared-order",
    status: "started", qualification: false, rendererInvoked: false, rawUploaded: false,
    candidates: [], selected: null };
  let selected;
  for (const candidate of sourceSet.candidates) {
    const { filename, expectation, expectationSha256 } = candidate;
    const observation = { filename, expectationSha256, repository: expectation.repository,
      runId: expectation.runId, attempt: expectation.attempt, status: "started" };
    receipt.candidates.push(observation);
    publish(receipt);
    let capture;
    try {
      capture = await observe(candidate);
    } catch {
      observation.status = "transport-unavailable";
      publish(receipt);
      continue;
    }
    if (!capture || capture.nativeStatus !== 0 || !Buffer.isBuffer(capture.bytes)) {
      observation.status = "transport-unavailable";
      publish(receipt);
      continue;
    }
    observation.originalBytes = capture.bytes.length;
    observation.originalSha256 = sha(capture.bytes);
    observation.nativeLogInvocations = 1;
    observation.captureStartedAt = capture.captureStartedAt;
    observation.nativeStatus = capture.nativeStatus;
    if (capture.bytes.length === 0 || capture.bytes.length > SOURCE_MAX_BYTES) {
      observation.status = "source-size-rejected";
      publish(receipt);
      continue;
    }
    let original;
    try {
      original = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(capture.bytes);
      assert.ok(Buffer.from(original).equals(capture.bytes));
    } catch {
      observation.status = "source-encoding-rejected";
      publish(receipt);
      continue;
    }
    try {
      verifyNamedMetadata(capture.run, capture.jobs, expectation);
    } catch {
      observation.status = "metadata-rejected";
      publish(receipt);
      continue;
    }
    const { failures, siblings } = findNativeNamedRows(original, expectation);
    observation.nativeNamedFailureRows = failures.size;
    observation.nativeNamedSiblingRows = siblings.size;
    observation.status = failures.size && siblings.size ? "eligible" : "named-source-unavailable";
    if (!selected && observation.status === "eligible") {
      // Own the exact bytes so a subsequent observation cannot mutate them.
      selected = { ...capture, ...candidate, bytes: Buffer.from(capture.bytes), original,
        originalSha256: observation.originalSha256 };
    }
    publish(receipt);
  }
  receipt.status = selected ? "source-selected" : "no-eligible-source";
  if (selected) receipt.selected = { filename: selected.filename,
    expectationSha256: selected.expectationSha256, repository: selected.expectation.repository,
    runId: selected.expectation.runId, attempt: selected.expectation.attempt,
    originalBytes: selected.bytes.length, originalSha256: selected.originalSha256 };
  publish(receipt);
  return { selected, receipt };
}
