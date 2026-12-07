import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const { verifyGhActionsNamedEvidence: verify } = await import(new URL("../scripts/gh-actions-named-proof.mjs", import.meta.url).href);
const { verifyGhActionsRenderedEvidence: rendered } = await import(new URL("../scripts/gh-actions-render-proof.mjs", import.meta.url).href);
const expectation = {
  step: "Test", failedJobs: ["windows (arm64)", "windows (i386)", "windows (amd64)"],
  siblingJobs: ["macos (arm64)", "macos (amd64)", "linux (amd64)"],
  failureBody: "FAIL: tests/shtest", siblingBody: "PASS: tests/shtest",
};
const timestamp = "2026-12-05T12:00:00.000Z";
const frame = (job: string, step: string, body: string) => `${job}\t${step}\t${timestamp} ${body}\r\n`;
const original = frame("windows (amd64)", "Test", "FAIL: tests/shtest") +
  frame("windows (amd64)", "Test", "detail\tcafé 😀") +
  frame("macos (arm64)", "Test", "PASS: tests/shtest") +
  frame("linux (amd64)", "Build", "PASS: tests/shtest") +
  frame("freebsd (amd64)", "Test", "PASS: tests/shtest") +
  frame("windows (amd64)", "Test", "FAIL: tests/shtest extra") +
  frame("macos (amd64)", "Test", "PASS: tests/shtest extra") +
  frame("linux (amd64)", "Test", "PASS: tests/shtest") +
  frame("windows (i386)", "Test", "FAIL: tests/shtest") +
  frame("windows (amd64)", "UNKNOWN STEP", "FAIL: tests/shtest");
const failure = `Emitted failure — #1 windows (amd64) | Test | L1–L2\n` +
  `  L1 ${timestamp} FAIL: tests/shtest\n  L2 ${timestamp} detail\tcafé 😀\n`;
const comparison = `Reported step comparison: Test — #2 macos (arm64) | Test | L3\n` +
  `  L3 ${timestamp} PASS: tests/shtest\n`;
const view = "GitHub Actions — compact evidence\n\n" + failure + comparison;

test("named proof independently locates exact native failure and corresponding sibling rows", () => {
  assert.deepEqual(verify(original, view, expectation), { renderedRows: 3, renderedExcerpts: 2,
    named: { step: "Test", nativeFailureRows: 2, nativeSiblingRows: 2,
      displayedFailureRows: 1, displayedComparisonRows: 1,
      failure: { job: "windows (amd64)", step: "Test", line: 1 },
      comparison: { job: "macos (arm64)", step: "Test", line: 3 } } });
  const alternate = failure + `Reported step comparison: Test — #7 linux (amd64) | Test | L8\n` +
    `  L8 ${timestamp} PASS: tests/shtest\n`;
  assert.equal(verify(original, alternate, expectation).named.comparison.line, 8,
    "locations must come from native rows, not a hardcoded capture line");
});

test("named proof handles the verified native progress boundary, BOM and CRLF at physical L1", () => {
  const progress = "\x1b[?25l\r\x1b[K\r\x1b[36m⣾\x1b[0m\x1b[?25h\r\x1b[K".repeat(3);
  assert.deepEqual(verify(progress + "\ufeff" + original, view, expectation), verify(original, view, expectation));
});

test("complete required-comparison deletion fails even when other rendered evidence remains correct", () => {
  const mutant = view.replace(comparison, "");
  assert.notEqual(mutant, view);
  assert.equal(rendered(original, mutant).renderedRows, 2);
  assert.throws(() => verify(original, mutant, expectation), /required reported named-step comparison/u);
});

test("title-only step corruption fails independently of correct native rows and attribution", () => {
  const mutant = view.replace("Reported step comparison: Test", "Reported step comparison: Build");
  assert.deepEqual(rendered(original, mutant), rendered(original, view));
  assert.throws(() => verify(original, mutant, expectation), /comparison title differs/u);
});

test("failure removal cannot pass on a correctly displayed sibling result alone", () => {
  const mutant = view.replace(failure, "");
  assert.equal(rendered(original, mutant).renderedRows, 1);
  assert.throws(() => verify(original, mutant, expectation), /does not display the expected original failure/u);
});

test("a correct source row from an unapproved job or another native step is insufficient", () => {
  for (const replacement of [
    `Reported step comparison: Test — #3 linux (amd64) | Build | L4\n  L4 ${timestamp} PASS: tests/shtest\n`,
    `Reported step comparison: Test — #4 freebsd (amd64) | Test | L5\n  L5 ${timestamp} PASS: tests/shtest\n`,
    `Reported step comparison: Test — #6 macos (amd64) | Test | L7\n  L7 ${timestamp} PASS: tests/shtest extra\n`,
  ]) {
    const mutant = view.replace(comparison, replacement);
    assert.equal(rendered(original, mutant).renderedRows, 3);
    assert.throws(() => verify(original, mutant, expectation), /required reported named-step comparison/u);
  }
});

test("the rendered oracle always rejects wrong attribution, line refs and source bodies", () => {
  for (const mutant of [
    view.replace("#2 macos (arm64)", "#1 macos (arm64)"),
    view.replace("#2 macos (arm64)", "#2 linux (amd64)"),
    view.replace("  L3 ", "  L8 "),
    view.replace("PASS: tests/shtest", "PASS: tests/altered"),
    view.replace(/^  L3 .*\n/mu, ""),
  ]) {
    assert.notEqual(mutant, view);
    assert.throws(() => verify(original, mutant, expectation), { code: "ERR_ASSERTION" });
  }
});

test("native named-step bodies are required exactly, without guessing labels or trimming payload", () => {
  for (const [from, to, message] of [
    ["FAIL: tests/shtest", "FAIL: tests/other", "expected native named-step failure"],
    ["PASS: tests/shtest", "PASS: tests/other", "expected native named-step sibling result"],
    ["Test", "UNKNOWN STEP", "expected native named-step failure"],
  ]) {
    const source = original.replaceAll(from!, to!), output = view.replaceAll(from!, to!);
    assert.ok(rendered(source, output).renderedRows > 0);
    assert.throws(() => verify(source, output, expectation), new RegExp(message!, "u"));
  }
  assert.throws(() => verify(original, view, { ...expectation, failureBody: "FAIL: tests/shtest " }),
    /expected native named-step failure/u);
});

test("shared payloads and inventories cannot substitute for the displayed comparison excerpt", () => {
  for (const boundary of ["Shared payloads (exact text; source occurrences below)",
    "Observed blocks (labels may repeat; each occurrence stays separate)"]) {
    const mutant = view.replace(comparison, "") + boundary + "\n" + comparison;
    assert.equal(rendered(original, mutant).renderedRows, 2);
    assert.throws(() => verify(original, mutant, expectation), /required reported named-step comparison/u);
  }
});

test("named expectations require distinct native jobs, a known step and divergent bodies", () => {
  for (const invalid of [undefined, { ...expectation, step: "UNKNOWN STEP" }, { ...expectation, failedJobs: [] },
    { ...expectation, siblingJobs: ["windows (amd64)"] }, { ...expectation, siblingBody: expectation.failureBody }]) {
    assert.throws(() => verify(original, view, invalid), { code: "ERR_ASSERTION" });
  }
});

test("CLI runs row fidelity always and named semantics only with an expectation file", () => {
  const directory = mkdtempSync(join(tmpdir(), "hugr-actions-named-proof-"));
  const rawFile = join(directory, "raw.txt"), viewFile = join(directory, "view.txt"), expectedFile = join(directory, "expectation.json");
  const script = fileURLToPath(new URL("../scripts/gh-actions-named-proof.mjs", import.meta.url));
  const run = (named: boolean) => spawnSync(process.execPath, [script, rawFile, viewFile, ...(named ? [expectedFile] : [])],
    { encoding: "utf8", timeout: 10_000 });
  try {
    writeFileSync(rawFile, original, { mode: 0o600 });
    writeFileSync(viewFile, view, { mode: 0o600 });
    writeFileSync(expectedFile, JSON.stringify(expectation), { mode: 0o600 });
    for (const named of [false, true]) {
      const result = run(named);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stderr, "");
      assert.deepEqual(JSON.parse(result.stdout), named ? verify(original, view, expectation) : rendered(original, view));
      assert.ok(!result.stdout.includes("tests/shtest") && result.stdout.length < 1_000, "CLI prints bounded locations, not raw evidence");
    }
    writeFileSync(viewFile, view.replace(comparison, ""));
    assert.equal(run(false).status, 0, "the general oracle does not claim named correspondence");
    assert.equal(run(true).status, 1, "expectation makes comparison deletion a failing gate");
    writeFileSync(viewFile, view.replace("detail\tcafé", "changed\tcafé"));
    assert.equal(run(false).status, 1, "row fidelity must run without an expectation");
    writeFileSync(viewFile, view);
    writeFileSync(rawFile, Buffer.concat([Buffer.from(original), Buffer.from([0xff])]));
    const invalid = run(false);
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /not exact UTF-8/u);
    assert.equal(invalid.stdout, "");
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
