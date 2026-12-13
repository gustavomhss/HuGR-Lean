// Performance acceptance is separate from the preservation oracle. Freeze the
// original 0.10.1 summary cohorts so a refusal or a changed manifest cannot
// silently improve the denominator. This checks displayed UTF-8 bytes, not tokens.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export const reductionBaseline = JSON.parse(readFileSync(
  new URL("./readable-reports-reduction-baseline.json", import.meta.url), "utf8"));

export function evaluateReportReduction(outcomes) {
  const cohorts = {};
  for (const [name, frozen] of Object.entries(reductionBaseline.cohorts)) {
    const rows = frozen.map(expected => {
      const matches = outcomes.filter(row => row.label === expected.id && row.group === name);
      assert.equal(matches.length, 1, "each frozen case must occur exactly once: " + expected.id);
      const actual = matches[0];
      assert.equal(actual.sourceCase, expected.id, "source case identity changed");
      assert.equal(actual.originalBytes, expected.inputBytes, "original input byte count changed: " + expected.id);
      assert.equal(actual.originalSha256, expected.inputSha256, "original input hash changed: " + expected.id);
      assert.ok(["summary", "native"].includes(actual.disposition), "missing case disposition");
      assert.ok(Number.isSafeInteger(actual.stdoutBytes) && actual.stdoutBytes > 0, "invalid displayed byte count");
      if (actual.disposition === "native")
        assert.equal(actual.stdoutBytes, expected.inputBytes, "native fallback must count the complete original");
      return { id: expected.id, disposition: actual.disposition, inputBytes: expected.inputBytes,
        inputSha256: expected.inputSha256, baselineDisplayedBytes: expected.displayedBytes,
        displayedBytes: actual.stdoutBytes, reductionPercent: 100 * (1 - actual.stdoutBytes / expected.inputBytes),
        meetsFloor: actual.stdoutBytes * 10 <= expected.inputBytes * 3 };
    });
    const inputBytes = rows.reduce((sum, row) => sum + row.inputBytes, 0);
    const displayedBytes = rows.reduce((sum, row) => sum + row.displayedBytes, 0);
    const baselineDisplayedBytes = rows.reduce((sum, row) => sum + row.baselineDisplayedBytes, 0);
    const atOrAboveFloor = rows.filter(row => row.meetsFloor).length;
    const weightedPass = displayedBytes * 10 <= inputBytes * 3;
    // An improved average alone must not disguise most cases staying below 70%.
    const majorityPass = atOrAboveFloor > rows.length / 2;
    cohorts[name] = { status: weightedPass && majorityPass ? "PASS" : "FAIL", inputBytes,
      displayedBytes, baselineDisplayedBytes,
      baselineReductionPercent: 100 * (1 - baselineDisplayedBytes / inputBytes),
      reductionPercent: 100 * (1 - displayedBytes / inputBytes),
      weightedPass, majorityPass, atOrAboveFloor, belowFloor: rows.filter(row => !row.meetsFloor).map(row => row.id),
      cases: rows };
  }
  return { schema: "hugr-lean/readable-reports-reduction/1",
    status: Object.values(cohorts).every(cohort => cohort.status === "PASS") ? "PASS" : "FAIL",
    metric: "UTF-8 bytes", includesRecoveryFooter: true, floorPercent: 70,
    rule: "At least 70% weighted reduction and more than half of each frozen cohort's cases reaching 70%",
    baselineVersion: reductionBaseline.version, baselineSource: reductionBaseline.source,
    baselineArchiveSha256: reductionBaseline.archiveSha256, cohorts };
}
