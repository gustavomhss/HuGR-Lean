/** Bounded named-step qualification, independent of production parser/span metadata. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { verifyGhActionsRenderedEvidence } from "./gh-actions-render-proof.mjs";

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

function displayed(value) {
  return Array.from(value, character => {
    const point = character.codePointAt(0);
    const control = (point < 32 && point !== 9 && point !== 10) || (point >= 127 && point <= 159) ||
      (point >= 0x2028 && point <= 0x202e) || (point >= 0x2066 && point <= 0x2069);
    return !control ? character : point < 256 ? "\\x" + point.toString(16).padStart(2, "0") :
      "\\u" + point.toString(16).padStart(4, "0");
  }).join("");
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

/** Expectation is pinned from native bytes independently of the view being tested. */
export function verifyGhActionsNamedEvidence(original, viewText, expectation) {
  const rendered = verifyGhActionsRenderedEvidence(original, viewText);
  validateExpectation(expectation);
  const failures = new Map(), siblings = new Map();
  const failedJobs = new Set(expectation.failedJobs), siblingJobs = new Set(expectation.siblingJobs);
  original.split("\n").forEach((line, index) => {
    const row = nativeRow(line, index + 1);
    if (!row || row.step !== expectation.step) return;
    if (failedJobs.has(row.job) && row.body === expectation.failureBody) failures.set(row.line, row);
    if (siblingJobs.has(row.job) && row.body === expectation.siblingBody) siblings.set(row.line, row);
  });
  assert.ok(failures.size > 0, "capture lacks the expected native named-step failure");
  assert.ok(siblings.size > 0, "capture lacks the expected native named-step sibling result");

  const shownFailures = new Map(), comparisons = new Map();
  const expectedTitle = `Reported step comparison: ${displayed(expectation.step)} — #`;
  let heading = "";
  for (const line of viewText.split("\n")) {
    if (line === "Observed blocks (labels may repeat; each occurrence stays separate)" ||
        line === "Shared payloads (exact text; source occurrences below)") break;
    const location = /^  L([1-9]\d*) /u.exec(line);
    if (!location) { heading = line; continue; }
    // The render oracle already verified this physical row, body and heading attribution.
    const number = Number(location[1]);
    if (failures.has(number)) shownFailures.set(number, failures.get(number));
    if (siblings.has(number) && heading.startsWith("Reported step comparison: ")) {
      assert.ok(heading.startsWith(expectedTitle), "comparison title differs from both expected native steps");
      comparisons.set(number, siblings.get(number));
    }
  }
  assert.ok(shownFailures.size > 0, "view does not display the expected original failure");
  assert.ok(comparisons.size > 0, "view lacks the required reported named-step comparison");
  const location = row => ({ job: row.job, step: row.step, line: row.line });
  return { ...rendered, named: { step: expectation.step,
    nativeFailureRows: failures.size, nativeSiblingRows: siblings.size,
    displayedFailureRows: shownFailures.size, displayedComparisonRows: comparisons.size,
    failure: location(shownFailures.values().next().value), comparison: location(comparisons.values().next().value) } };
}

async function exactUtf8(file) {
  const bytes = await readFile(file), text = bytes.toString("utf8");
  assert.ok(Buffer.from(text, "utf8").equals(bytes), "proof input is not exact UTF-8");
  return text;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    assert.ok(args.length === 2 || args.length === 3,
      "usage: node gh-actions-named-proof.mjs RAW_FILE VIEW_FILE [EXPECTATION_JSON]");
    const [original, view] = await Promise.all([exactUtf8(args[0]), exactUtf8(args[1])]);
    const proof = args[2] ? verifyGhActionsNamedEvidence(original, view, JSON.parse(await exactUtf8(args[2]))) :
      verifyGhActionsRenderedEvidence(original, view);
    process.stdout.write(JSON.stringify(proof) + "\n");
  } catch (error) {
    process.stderr.write(JSON.stringify({ error: error instanceof Error ? error.message : "evidence verification failed" }) + "\n");
    process.exitCode = 1;
  }
}
