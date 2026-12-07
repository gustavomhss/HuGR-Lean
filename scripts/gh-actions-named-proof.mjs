/** Bounded named-step qualification, independent of production parser/span metadata. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { verifyGhActionsRenderedEvidence } from "./gh-actions-render-proof.mjs";
import { findNativeNamedRows } from "./gh-actions-named-source.mjs";

function displayed(value) {
  return Array.from(value, character => {
    const point = character.codePointAt(0);
    const control = (point < 32 && point !== 9 && point !== 10) || (point >= 127 && point <= 159) ||
      (point >= 0x2028 && point <= 0x202e) || (point >= 0x2066 && point <= 0x2069);
    return !control ? character : point < 256 ? "\\x" + point.toString(16).padStart(2, "0") :
      "\\u" + point.toString(16).padStart(4, "0");
  }).join("");
}

/** Expectation is pinned from native bytes independently of the view being tested. */
export function verifyGhActionsNamedEvidence(original, viewText, expectation) {
  const rendered = verifyGhActionsRenderedEvidence(original, viewText);
  const { failures, siblings } = findNativeNamedRows(original, expectation);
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
