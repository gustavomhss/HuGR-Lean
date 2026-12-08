import assert from "node:assert/strict";
import test from "node:test";
import { createGhActionsView, parseGhActionsLog } from "../src/profiles/gh-actions.js";

const { verifyGhActionsRenderedEvidence: verify } = await import(new URL("../scripts/gh-actions-render-proof.mjs", import.meta.url).href);
// Original controlled data reproduces selection failures; these are not public captures.
const timestamp = "2026-12-07T11:00:00.000Z";
const row = (job: string, body: string, step = "Test browser") => `${job}\t${step}\t${timestamp} ${body}\r\n`;
const header = (job: string, step = "Test browser", cmd = "pnpm run test-browser") =>
  [`##[group]Run ${cmd}`, `\x1b[36;1m${cmd}\x1b[0m`, "shell: /usr/bin/bash -e {0}", "##[endgroup]"]
    .map(body => row(job, body, step)).join("");
const padding = (job: string, step = "Test browser") => Array.from({ length: 70 }, (_, n) =>
  row(job, `original detail ${n} ${"x".repeat(80)}`, step)).join("");
const sourceLine = (source: string, job: string, body: string, step = "Test browser") =>
  source.split(/(?<=\n)/u).findIndex(line => line === row(job, body, step)) + 1;
const renderedRows = (text: string) => text.split("\n").filter(line => /^  L[1-9]\d* /u.test(line));

function checked(source: string) {
  const view = createGhActionsView(source)!;
  assert.ok(view);
  assert.ok(Buffer.byteLength(view.text) <= 12 * 1024);
  assert.ok(verify(source, view.text).renderedRows > 0);
  const parsed = parseGhActionsLog(source)!;
  assert.equal(parsed.rows.map(record => source.slice(...record.span)).join(""), source);
  return view;
}

test("the original diagnostic in a nonzero-exit command precedes unrelated long Error output", () => {
  const incidental = ["Error: handled transport disconnect", ...Array.from({ length: 28 }, (_, n) =>
    `    at transport${n} (${String(n).padStart(2, "0")}${"x".repeat(110)}.js:1:2)`), "Tests 90 passed", ""];
  const failure = "\x1b[31m\x1b[1mError\x1b[22m: browser update never arrived — café 🌍\x1b[39m";
  const source = ["linux20", "linux22"].map(job => header(job) + padding(job) +
    incidental.map(body => row(job, body)).join("")).join("") +
    header("windows") + padding("windows") + row("windows", failure) +
    row("windows", "    at browser.test.ts:42:5") + row("windows", "##[error]Process completed with exit code 1.");
  const view = checked(source);
  assert.equal(view.excerpts[0]!.job, "windows");
  assert.equal(view.excerpts[0]!.lineStart, sourceLine(source, "windows", failure));
  assert.ok(renderedRows(view.text).some(line => line.includes("browser update never arrived")),
    "a locator alone is insufficient when the diagnostic body fits");
  assert.match(view.text, /Job IDs and conclusions: unknown/u);
});

test("nonzero-exit priority does not promote an earlier different command or step in the same job", () => {
  for (const previousStep of ["Prepare", "Test browser"]) {
    const earlier = "Error: unrelated handled setup error", failure = "Error: actual browser failure";
    const source = header("windows", previousStep, "pnpm run prepare") + padding("windows", previousStep) +
      row("windows", earlier, previousStep) +
      header("windows") + row("windows", failure) + row("windows", "##[error]Process completed with exit code 2.");
    const view = checked(source);
    assert.equal(view.excerpts[0]!.lineStart, sourceLine(source, "windows", failure));
  }
});

test("named-step comparison retains a literal test aggregate before timing and blank trailing rows", () => {
  const summaries = [
    "\x1b[2m      Tests \x1b[22m \x1b[32m90 passed\x1b[39m | 5 skipped | 2 todo (97)",
    "Test Files 10 passed | 1 skipped (11)",
    "Test Suites: 12 passed, 12 total",
  ];
  for (const summary of summaries) {
    const source = header("linux") + padding("linux") + row("linux", summary) +
      row("linux", "Duration 12.34s") + row("linux", "") + row("linux", "   ") +
      header("windows") + padding("windows") + row("windows", "Error: browser failed") +
      row("windows", "##[error]Process completed with exit code 1.");
    const view = checked(source), line = sourceLine(source, "linux", summary);
    assert.match(view.text, new RegExp(`Reported step comparison: Test browser — #1 linux \\| Test browser \\| L${line}\\n`));
    assert.ok(renderedRows(view.text).some(value => value.startsWith(`  L${line} `)));
    assert.doesNotMatch(view.text, /conclusion success|same test passed/iu);
  }
});

test("named-step context skips blank tails but does not invent a named comparison for UNKNOWN STEP", () => {
  for (const step of ["Test browser", "UNKNOWN STEP"]) {
    const detail = "observed final detail without a success assertion";
    const source = header("linux", step) + padding("linux", step) + row("linux", detail, step) +
      row("linux", "", step) + row("linux", " \x1b[0m ", step) +
      header("windows", step) + padding("windows", step) + row("windows", "Error: browser failed", step);
    const view = checked(source);
    if (step === "UNKNOWN STEP") {
      assert.doesNotMatch(view.text, /Reported step comparison:/u);
      assert.match(view.text, /UNKNOWN STEP is the native label/u);
    } else {
      const line = sourceLine(source, "linux", detail, step);
      assert.match(view.text, new RegExp(`Reported step comparison: Test browser — #1 linux \\| Test browser \\| L${line}\\n`));
    }
  }
});

test("named aggregate context cannot cross different complete Run scripts", () => {
  const source = header("linux", "Test browser", "pnpm run other-browser") + padding("linux") +
    row("linux", "Tests 90 passed") + row("linux", "") +
    header("windows") + padding("windows") + row("windows", "Error: browser failed") +
    row("windows", "##[error]Process completed with exit code 1.");
  const view = checked(source);
  assert.doesNotMatch(view.text, /Reported step comparison:|Exact common command anchor — #1/u);
});
