import assert from "node:assert/strict";
import test from "node:test";

const { verifyNamedHoldout: verify } = await import(new URL("../scripts/gh-actions-named-holdout.mjs", import.meta.url).href);
const { verifyGhActionsRenderedEvidence: rendered } = await import(new URL("../scripts/gh-actions-render-proof.mjs", import.meta.url).href);

// Original controlled MIT data exercises the gate; it is not a public capture.
const expectation = { repository: "fixture/matrix", runId: "123", attempt: 1,
  headSha: "a".repeat(40), workflowPath: ".github/workflows/test.yml", totalJobs: 2,
  jobs: [
    { id: 45, label: "fast", conclusion: "failure", stepNumber: 3 },
    { id: 67, label: "full", conclusion: "success", stepNumber: 4 },
  ], step: "Test", failedJobs: ["fast"], siblingJobs: ["full"],
  failureBody: "FAILED test_case - worker crashed", siblingBody: "100 passed",
  siblingMeaning: "Sibling step aggregate; no claim that the same case passed." };
const run = { id: 123, head_sha: expectation.headSha, run_attempt: 1, path: expectation.workflowPath,
  repository: { full_name: "fixture/matrix", private: false }, status: "completed" };
const jobs = { total_count: 2, jobs: expectation.jobs.map(job => ({ id: job.id, run_id: 123, name: job.label,
  status: "completed", conclusion: job.conclusion, completed_at: "2026-12-07T10:00:00Z",
  steps: [{ name: "Test", number: job.stepNumber, conclusion: job.conclusion }] })) };
const timestamp = "2026-12-07T09:59:59.000Z";
const source = `fast\tTest\t${timestamp} ${expectation.failureBody}\n` +
  `full\tTest\t${timestamp} ${expectation.siblingBody}\n`;
const failure = `Emitted failure — #1 fast | Test | L1\n  L1 ${timestamp} ${expectation.failureBody}\n`;
const comparison = `Reported step comparison: Test — #2 full | Test | L2\n  L2 ${timestamp} ${expectation.siblingBody}\n`;
const view = "GitHub Actions — compact evidence\n\n" + failure + comparison;

test("public holdout binds one displayed native named pair to pinned public run metadata", () => {
  const proof = verify(source, view, run, jobs, expectation);
  assert.equal(proof.status, "passed");
  assert.deepEqual(proof.named.failure, { job: "fast", step: "Test", line: 1 });
  assert.deepEqual(proof.named.comparison, { job: "full", step: "Test", line: 2 });
  assert.equal(proof.sourceMetadata.totalJobs, 2);
  assert.equal(proof.sourceMetadata.siblingMeaning, expectation.siblingMeaning);
  assert.equal(proof.sourceMetadata.relevantJobs[0].id, 45);
  assert.equal(proof.sourceMetadata.relevantJobs[1].step.number, 4);
});

test("API Test labels never qualify native UNKNOWN STEP output", () => {
  const nativeUnknown = source.replaceAll("\tTest\t", "\tUNKNOWN STEP\t");
  const honestView = view.replaceAll("Test", "UNKNOWN STEP");
  assert.equal(rendered(nativeUnknown, honestView).renderedRows, 2);
  assert.throws(() => verify(nativeUnknown, honestView, run, jobs, expectation),
    /capture lacks the expected native named-step failure/u);
});

test("correct native failure without its selected displayed sibling cannot qualify", () => {
  const missingComparison = view.replace(comparison, "");
  assert.equal(rendered(source, missingComparison).renderedRows, 1);
  assert.throws(() => verify(source, missingComparison, run, jobs, expectation),
    /view lacks the required reported named-step comparison/u);
});

test("a changed run, attempt, source commit, workflow, repository or private source fails closed", () => {
  for (const changed of [
    { ...run, id: 124 }, { ...run, run_attempt: 2 }, { ...run, head_sha: "b".repeat(40) },
    { ...run, path: ".github/workflows/other.yml" }, { ...run, status: "in_progress" },
    { ...run, repository: { full_name: "other/matrix", private: false } },
    { ...run, repository: { full_name: "fixture/matrix", private: true } },
  ]) assert.throws(() => verify(source, view, changed, jobs, expectation), { code: "ERR_ASSERTION" });
});

test("missing, repeated or contradictory job and step metadata cannot certify another source", () => {
  const changeJob = (change: object) => ({ ...jobs, jobs: [{ ...jobs.jobs[0], ...change }, jobs.jobs[1]] });
  for (const changed of [
    { ...jobs, total_count: 3 }, { ...jobs, jobs: [jobs.jobs[0]] },
    { ...jobs, jobs: [jobs.jobs[0], jobs.jobs[0]] },
    changeJob({ id: 46 }), changeJob({ run_id: 124 }), changeJob({ name: "other" }),
    changeJob({ conclusion: "success" }), changeJob({ status: "in_progress" }),
    changeJob({ steps: [{ name: "Build", number: 3, conclusion: "failure" }] }),
    changeJob({ steps: [{ name: "Test", number: 5, conclusion: "failure" }] }),
    changeJob({ steps: [{ name: "Test", number: 3, conclusion: "success" }] }),
    changeJob({ steps: Array(2).fill({ name: "Test", number: 3, conclusion: "failure" }) }),
  ]) assert.throws(() => verify(source, view, run, changed, expectation), { code: "ERR_ASSERTION" });
});

test("selected pair cannot silently stand for multiple jobs or contradict provenance", () => {
  for (const changed of [
    { ...expectation, failedJobs: ["fast", "another"] },
    { ...expectation, siblingJobs: ["full", "another"] },
    { ...expectation, failedJobs: ["full"], siblingJobs: ["fast"] },
  ]) assert.throws(() => verify(source, view, run, jobs, changed), { code: "ERR_ASSERTION" });
});

test("duplicate native job labels cannot bind a source row to a pinned API job ID", () => {
  const ambiguousJobs = { total_count: 3, jobs: [...jobs.jobs, { ...jobs.jobs[0], id: 99 }] };
  assert.throws(() => verify(source, view, run, ambiguousJobs, { ...expectation, totalJobs: 3 }),
    /native job label is ambiguous across API job IDs/u);
});

test("exact body and source locations are independent of matching API conclusions", () => {
  for (const changed of [
    view.replace("  L2 ", "  L1 "), view.replace("#2 full", "#2 fast"),
    view.replace("100 passed", "100 failed"), view.replace("Reported step comparison: Test", "Reported step comparison: Build"),
  ]) assert.throws(() => verify(source, changed, run, jobs, expectation), { code: "ERR_ASSERTION" });
});
