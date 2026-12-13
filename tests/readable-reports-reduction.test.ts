import assert from "node:assert/strict";
import test from "node:test";

type Case = { id: string; inputBytes: number; inputSha256: string; displayedBytes: number };
type Outcome = { label: string; group: string; sourceCase: string; originalBytes: number;
  originalSha256: string; stdoutBytes: number; disposition: "summary" | "native" };
type Result = { status: string; includesRecoveryFooter: boolean; cohorts: Record<string, {
  status: string; inputBytes: number; displayedBytes: number; reductionPercent: number;
  weightedPass: boolean; majorityPass: boolean; atOrAboveFloor: number; belowFloor: string[] }> };
const { reductionBaseline, evaluateReportReduction }: {
  reductionBaseline: { cohorts: Record<string, Case[]> };
  evaluateReportReduction(outcomes: Outcome[]): Result;
} = await import(new URL("../scripts/readable-reports-reduction.mjs", import.meta.url).href);
const baseline = (): Outcome[] => Object.entries(reductionBaseline.cohorts).flatMap(([group, cases]) =>
  cases.map(row => ({ label: row.id, group, sourceCase: row.id, originalBytes: row.inputBytes,
    originalSha256: row.inputSha256, stdoutBytes: row.displayedBytes, disposition: "summary" })));
const boundary = (): Outcome[] => baseline().map(row => ({ ...row, stdoutBytes: Math.floor(row.originalBytes * 3 / 10) }));

test("readable report reduction rejects the published 0.10.1 results despite functional success", () => {
  const report = evaluateReportReduction(baseline());
  assert.equal(report.status, "FAIL"); assert.equal(report.includesRecoveryFooter, true);
  const tests = report.cohorts["test-reports"]!, iac = report.cohorts["iac-events"]!;
  assert.equal(tests.inputBytes, 358346); assert.equal(tests.displayedBytes, 193287);
  assert.equal(iac.inputBytes, 211690); assert.equal(iac.displayedBytes, 93294);
  assert.equal(tests.atOrAboveFloor, 0); assert.equal(iac.atOrAboveFloor, 0);
  assert.equal(tests.status, "FAIL"); assert.equal(iac.status, "FAIL");
});

test("readable report reduction binds every original case and rejects a changed denominator", () => {
  const rows = boundary();
  assert.equal(evaluateReportReduction(rows).status, "PASS");
  assert.throws(() => evaluateReportReduction(rows.slice(1)), /exactly once/);
  assert.throws(() => evaluateReportReduction([...rows, rows[0]!]), /exactly once/);
  for (const change of [{ originalBytes: rows[0]!.originalBytes + 1 },
    { originalSha256: "0".repeat(64) }, { sourceCase: "different-source" }]) {
    assert.throws(() => evaluateReportReduction([{ ...rows[0]!, ...change }, ...rows.slice(1)]), /changed/);
  }
});

test("readable report reduction counts a native fallback as zero savings instead of dropping it", () => {
  const rows = boundary(); rows[0] = { ...rows[0]!, disposition: "native", stdoutBytes: rows[0]!.originalBytes };
  const report = evaluateReportReduction(rows), tests = report.cohorts["test-reports"]!;
  assert.equal(tests.weightedPass, false, "native fallback must remain in weighted reduction");
  assert.equal(report.status, "FAIL"); assert.equal(tests.inputBytes, 358346);
  assert.deepEqual(tests.belowFloor, [rows[0]!.label]);
});

test("readable report reduction requires a majority as well as weighted savings", () => {
  const rows = boundary();
  // Excellent savings in the two largest tests cannot hide failures in the other three.
  for (const row of rows.filter(row => row.group === "test-reports"))
    row.stdoutBytes = row.originalBytes > 100000 ? 1 : row.originalBytes;
  const tests = evaluateReportReduction(rows).cohorts["test-reports"]!;
  assert.equal(tests.weightedPass, true); assert.equal(tests.majorityPass, false); assert.equal(tests.status, "FAIL");
});

test("readable report reduction compares full byte counts without rounding a miss into a pass", () => {
  const rows = boundary();
  for (const row of rows) row.stdoutBytes++;
  const report = evaluateReportReduction(rows);
  assert.equal(report.status, "FAIL");
  assert.equal(report.cohorts["test-reports"]!.atOrAboveFloor, 0);
  assert.equal(report.cohorts["iac-events"]!.atOrAboveFloor, 0);
});
