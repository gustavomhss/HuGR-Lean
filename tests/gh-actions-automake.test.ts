import assert from "node:assert/strict";
import test from "node:test";
import { createGhActionsView, parseGhActionsLog } from "../src/profiles/gh-actions.js";
import { ghActionsFailureContext } from "../src/profiles/gh-actions-failure.js";
import type { GhActionsView } from "../src/profiles/gh-actions.js";

// Controlled protocol cases. The subject is independently observed in public
// jq run 46908238911, head 824d180c66e7ed77d90a57979529fc59ca42ef66 (MIT).
// Source workflow: jqlang/jq/.github/workflows/ci.yml. No log body is imported.
// Native labels/locations in that run still require a separate gh capture.
const row = (job: string, body: string, step = "Test") =>
  `${job}\t${step}\t2026-12-02T15:00:00.000Z ${body}\r\n`;
const block = (job: string, bodies: readonly string[], step = "Test", anchor = "") =>
  (anchor ? row(job, anchor, step) : "") +
  Array.from({ length: 40 }, (_, i) => row(job, `original setup ${i} ${"x".repeat(100)}`, step)).join("") +
  bodies.map(body => row(job, body, step)).join("");
const sourceLine = (source: string, job: string, body: string) =>
  source.split(/(?<=\n)/u).findIndex(line => line.startsWith(`${job}\t`) && line.endsWith(` ${body}\r\n`)) + 1;
const comparisons = (view: GhActionsView) => {
  const lines = view.text.split("\n");
  return lines.flatMap((line, i) => /^(?:Reported step comparison:|Same command anchor;)/u.test(line) ?
    [{ heading: line, evidence: lines[i + 1]! }] : []);
};
function checked(source: string): GhActionsView {
  const view = createGhActionsView(source);
  assert.ok(view);
  const physical = source.split(/(?<=\n)/u);
  for (const excerpt of view.excerpts) {
    assert.equal(source.slice(...excerpt.span), physical.slice(excerpt.lineStart - 1, excerpt.lineEnd).join(""));
  }
  assert.deepEqual(Buffer.from(parseGhActionsLog(source)!.rows.map(record => source.slice(...record.span)).join("")), Buffer.from(source));
  return view;
}

test("Automake FAIL is first-class failure evidence with exact named sibling results", () => {
  const source = block("linux", ["PASS: tests/shtest"]) + block("macos", ["PASS: tests/shtest"]) +
    block("windows", ["FAIL: tests/shtest", "##[error]Process completed with exit code 2."]);
  const view = checked(source), failed = sourceLine(source, "windows", "FAIL: tests/shtest");
  assert.ok(view.failureLines.includes(failed));
  assert.ok(view.text.includes(`  L${failed} 2026-12-02T15:00:00.000Z FAIL: tests/shtest\n`), "rendered failure body and location are original");
  assert.equal(view.excerpts[0]!.lineStart, failed, "test result precedes the generic process-exit diagnostic");
  assert.equal(view.excerpts[0]!.lineEnd, failed, "a result line has no invented diagnostic body");
  const matched = comparisons(view);
  assert.equal(matched.length, 2);
  for (const [i, job] of ["linux", "macos"].entries()) {
    assert.match(matched[i]!.heading, new RegExp(`^Reported step comparison: Test — #${i + 1} ${job} \\| Test \\| L`, "u"));
    assert.equal(matched[i]!.evidence, `  L${sourceLine(source, job, "PASS: tests/shtest")} 2026-12-02T15:00:00.000Z PASS: tests/shtest`);
  }
  assert.match(view.text, /conclusion unknown/u);
});

test("an Automake result does not consume subsequent PASS rows as failure diagnostics", () => {
  const source = "\ufeff" + block("windows", ["FAIL: tests/shtest", "PASS: tests/next", "original café 😀\t\x1b[31mdetail\x1b[0m"]);
  const parsed = parseGhActionsLog(source)!, position = parsed.jobs[0]!.rows.findIndex(record => record.body === "FAIL: tests/shtest");
  const context = ghActionsFailureContext(parsed.jobs[0]!, position, () => false);
  assert.deepEqual(context.map(record => record.body), ["FAIL: tests/shtest"]);
  const view = checked(source);
  assert.equal(view.excerpts[0]!.lineEnd, sourceLine(source, "windows", "FAIL: tests/shtest"));
  assert.doesNotMatch(view.text, /PASS: tests\/next|original café|Failure continuation/u);
  assert.match(view.text, /All omitted text, original ordering and line endings remain/u);
});

test("Automake comparisons require the complete exact subject, even inside one named step", () => {
  for (const siblingBodies of [["PASS: tests/shtest-extra"], ["PASS: tests/shtest extra"],
    ["PASS: tests/shtest-extra", "PASS: tests/shtest", "PASS: tests/after"]]) {
    const source = block("linux", siblingBodies) + block("windows", ["FAIL: tests/shtest"]);
    const view = checked(source), matched = comparisons(view);
    assert.ok(view.failureLines.includes(sourceLine(source, "windows", "FAIL: tests/shtest")));
    assert.equal(matched.length, siblingBodies.includes("PASS: tests/shtest") ? 1 : 0);
    if (matched.length) assert.ok(matched[0]!.evidence.endsWith(" PASS: tests/shtest"));
    else assert.match(view.text, /No matching result captured for #1 linux/u);
  }
});

test("Automake and Go result subjects cannot collide in either direction", () => {
  for (const [failed, passed] of [["FAIL: tests/shtest", "ok\ttests/shtest\t0.001s"],
    ["FAIL\ttests/shtest\t0.001s", "PASS: tests/shtest"]]) {
    const source = block("linux", [passed!]) + block("windows", [failed!]);
    const view = checked(source);
    assert.ok(view.failureLines.includes(sourceLine(source, "windows", failed!)));
    assert.deepEqual(comparisons(view), []);
    assert.match(view.text, /No matching result captured for #1 linux/u);
  }
});

test("UNKNOWN STEP keeps its native label and cannot compare Automake results without an anchor", () => {
  const source = block("linux", ["PASS: tests/shtest"], "UNKNOWN STEP") +
    block("windows", ["FAIL: tests/shtest"], "UNKNOWN STEP");
  const view = checked(source);
  assert.ok(view.failureLines.includes(sourceLine(source, "windows", "FAIL: tests/shtest")));
  assert.match(view.text, /UNKNOWN STEP is the native label/u);
  assert.match(view.text, /Emitted failure — #2 windows \| UNKNOWN STEP/u);
  assert.deepEqual(comparisons(view), []);
  assert.doesNotMatch(view.text, /PASS: tests\/shtest/u);
});

test("UNKNOWN STEP compares Automake results only under an exact unambiguous command anchor", () => {
  for (const siblingCommand of ["make check VERBOSE=yes", "make check VERBOSE=no"]) {
    const source = block("linux", ["PASS: tests/shtest"], "UNKNOWN STEP", siblingCommand) +
      block("windows", ["FAIL: tests/shtest"], "UNKNOWN STEP", "make check VERBOSE=yes");
    const view = checked(source), matched = comparisons(view);
    assert.ok(view.failureLines.includes(sourceLine(source, "windows", "FAIL: tests/shtest")));
    assert.equal(matched.length, siblingCommand.endsWith("yes") ? 1 : 0);
    if (matched.length) {
      assert.match(matched[0]!.heading, /^Same command anchor; observed test result — #1 linux \| UNKNOWN STEP/u);
      assert.ok(matched[0]!.evidence.endsWith(" PASS: tests/shtest"));
    }
    assert.doesNotMatch(view.text, /Reported step comparison/u);
  }
});

test("different native steps abstain even when their observed commands match exactly", () => {
  const source = block("linux", ["PASS: tests/shtest"], "Other tests", "make check VERBOSE=yes") +
    block("windows", ["FAIL: tests/shtest"], "Test", "make check VERBOSE=yes");
  const view = checked(source);
  assert.ok(view.failureLines.includes(sourceLine(source, "windows", "FAIL: tests/shtest")));
  assert.deepEqual(comparisons(view), []);
  assert.doesNotMatch(view.text, /Exact common command anchor — #1 linux/u);
});

test("repeated native step labels without anchors do not prove corresponding Automake results", () => {
  const source = block("linux", ["PASS: tests/shtest"]) + row("linux", "separate phase", "Prepare") +
    row("linux", "PASS: tests/shtest", "Test") + block("windows", ["FAIL: tests/shtest"]);
  const view = checked(source);
  assert.ok(view.failureLines.includes(sourceLine(source, "windows", "FAIL: tests/shtest")));
  assert.deepEqual(comparisons(view), []);
});

test("an exact anchor inside repeated named steps is labeled only as an anchor comparison", () => {
  const source = block("linux", ["PASS: tests/shtest"], "Test", "make check VERBOSE=yes") +
    row("linux", "separate phase", "Prepare") + row("linux", "make other", "Test") +
    row("linux", "PASS: tests/other", "Test") +
    block("windows", ["FAIL: tests/shtest"], "Test", "make check VERBOSE=yes");
  const matched = comparisons(checked(source));
  assert.equal(matched.length, 1);
  assert.match(matched[0]!.heading, /^Same command anchor; observed test result — #1 linux \| Test/u);
  assert.ok(matched[0]!.evidence.endsWith(" PASS: tests/shtest"));
});

test("incomplete and unsupported Automake-like lines do not establish failure", () => {
  for (const body of ["FAIL:", "FAIL: ", "FAIL:\ttests/shtest", "FAIL: tests/shtest extra", "XFAIL: tests/shtest", "XPASS: tests/shtest"]) {
    const view = checked(block("linux", [body]));
    assert.deepEqual(view.failureLines, [], body);
    assert.match(view.text, /No recognized failure marker/u);
  }
});
