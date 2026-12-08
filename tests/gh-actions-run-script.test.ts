import assert from "node:assert/strict";
import test from "node:test";
import { createGhActionsView, parseGhActionsLog } from "../src/profiles/gh-actions.js";
import type { GhActionsView } from "../src/profiles/gh-actions.js";

// Controlled cases, informed by jq run 46908238911, workflow
// jqlang/jq/.github/workflows/ci.yml at 824d180c66e7ed77d90a57979529fc59ca42ef66
// (MIT, component notices in COPYING). No complete public log is imported.
const commands = ["make check VERBOSE=yes", "git diff --exit-code"];
const echo = (body: string) => `\x1b[36;1m${body}\x1b[0m`;
const row = (job: string, body: string, step = "UNKNOWN STEP") =>
  `${job}\t${step}\t2026-12-02T15:00:00.000Z ${body}\r\n`;
const header = (job: string, script = commands, step = "UNKNOWN STEP", metadata = ["shell: /usr/bin/bash -e {0}"]) =>
  [`##[group]Run ${script[0]}`, ...script.map(echo), ...metadata, "##[endgroup]"].map(body => row(job, body, step)).join("");
const padding = (job: string, step = "UNKNOWN STEP") =>
  Array.from({ length: 25 }, (_, i) => row(job, `original detail ${i} ${"x".repeat(100)}`, step)).join("");
const internal = (job: string, step = "UNKNOWN STEP", make = "make") => [
  `${make}  check-TESTS`, "PASS: tests/first", `${make}  check-TESTS`, "PASS: tests/second", `${make}  check-TESTS`,
].map(body => row(job, body, step)).join("");
const block = (job: string, result: string, script = commands, step = "UNKNOWN STEP") =>
  header(job, script, step) + padding(job, step) + internal(job, step) + row(job, result, step);
const windows = () => block("windows", "FAIL: tests/shtest");
const comparisons = (view: GhActionsView) => view.text.split("\n").filter(line =>
  /^(?:Same observed Run script;|Same command anchor;|Reported step comparison:)/u.test(line));
const lineOf = (source: string, job: string, body: string) => source.split(/(?<=\n)/u)
  .findIndex(line => line.startsWith(job + "\t") && line.endsWith(` ${body}\r\n`)) + 1;
function checked(source: string): GhActionsView {
  const view = createGhActionsView(source);
  assert.ok(view);
  assert.ok(Buffer.byteLength(view.text) <= 12 * 1024);
  const physical = source.split(/(?<=\n)/u);
  for (const excerpt of view.excerpts) {
    assert.equal(source.slice(...excerpt.span), physical.slice(excerpt.lineStart - 1, excerpt.lineEnd).join(""));
  }
  assert.deepEqual(Buffer.from(parseGhActionsLog(source)!.rows.map(record => source.slice(...record.span)).join("")), Buffer.from(source));
  return view;
}
function originalScript(view: GhActionsView, source: string, job: string): void {
  const start = lineOf(source, job, "##[group]Run " + commands[0]);
  const heading = view.text.split("\n").find(line =>
    /^(?:Observed Run script|Exact common Run script) —/u.test(line) && line.includes(` ${job} |`));
  assert.ok(heading?.endsWith(` | L${start}–L${start + commands.length}`), `whole script is source evidence for ${job}`);
  for (const [offset, body] of ["##[group]Run " + commands[0], ...commands.map(echo)].entries()) {
    assert.ok(view.text.includes(`  L${start + offset} 2026-12-02T15:00:00.000Z ${body.replaceAll("\x1b", "\\x1b")}\n`));
  }
}

test("native Run with two echoes retains its full script across three repeated internal make commands", () => {
  const passing = ["macos (arm64)", "linux (amd64)", "macos (amd64)"];
  const failing = ["windows (arm64)", "windows (i386)", "windows (amd64)"];
  const source = [...passing.map(job => block(job, "PASS: tests/shtest")),
    ...failing.map(job => block(job, "FAIL: tests/shtest"))].join("");
  const view = checked(source);
  for (const job of [...passing, ...failing]) originalScript(view, source, job);
  for (const job of passing) {
    assert.ok(comparisons(view).some(line => line.startsWith("Same observed Run script; observed test result") &&
      line.includes(` ${job} | UNKNOWN STEP | L${lineOf(source, job, "PASS: tests/shtest")}`)));
    assert.ok(view.text.includes(`  L${lineOf(source, job, "PASS: tests/shtest")} 2026-12-02T15:00:00.000Z PASS: tests/shtest\n`));
  }
  for (const job of failing) assert.ok(view.text.includes(`  L${lineOf(source, job, "FAIL: tests/shtest")} 2026-12-02T15:00:00.000Z FAIL: tests/shtest\n`));
  assert.doesNotMatch(view.text, /Reported step comparison/u);
  assert.match(view.text, /conclusion unknown/u);
});

test("different second commands abstain even under the same unique native step label", () => {
  for (const step of ["UNKNOWN STEP", "Test"]) {
    const source = block("linux", "PASS: tests/shtest", [commands[0]!, "git diff --quiet"], step) +
      block("windows", "FAIL: tests/shtest", commands, step);
    assert.deepEqual(comparisons(checked(source)), []);
  }
});

test("full script identity is exact and cannot ignore a later echo or ANSI difference", () => {
  for (const altered of [header("linux", [...commands, "printf extra"]),
    header("linux").replace(echo(commands[1]!), echo(commands[1]! + " ")),
    header("linux").replace(echo(commands[1]!), `\x1b[36m${commands[1]}\x1b[0m`)]) {
    const source = altered + padding("linux") + internal("linux") + row("linux", "PASS: tests/shtest") + windows();
    assert.deepEqual(comparisons(checked(source)), []);
  }
});

test("native shell and env vary across jobs without changing the observed script identity", () => {
  const source = header("linux", commands, "UNKNOWN STEP", ["shell: /bin/bash -e {0}", "working-directory: /repo", "env:", "  CC: clang", "  SUFFIX: linux"]) +
    padding("linux") + internal("linux", "UNKNOWN STEP", "/usr/bin/make") + row("linux", "PASS: tests/shtest") +
    header("windows", commands, "UNKNOWN STEP", ["shell: D:\\msys2.CMD {0}", "env:", "  CC: gcc", "  SUFFIX: windows"]) +
    padding("windows") + internal("windows") + row("windows", "FAIL: tests/shtest");
  const view = checked(source);
  originalScript(view, source, "linux");
  originalScript(view, source, "windows");
  assert.ok(comparisons(view).some(line => line.startsWith("Same observed Run script; observed test result") && line.includes(" linux |")));
});

test("invalid native header metadata cannot promote a Run script scope", () => {
  const badMetadata = [[], ["shell: "], ["shell: /bin/bash"], ["shell: /bin/bash {0}", "shell: /bin/bash {0}"],
    ["env:", "  KEY: value", "shell: /bin/bash {0}"], ["shell: /bin/bash {0}", "  KEY: value"],
    ["shell: /bin/bash {0}", "env:", "env:"], ["shell: /bin/bash {0}", "env:", "bad env row"],
    ["shell: /bin/bash {0}", "unexpected metadata"], ["shell: /bin/bash {0}", echo("make other")],
    ["shell: /bin/bash {0}", "working-directory: /one", "working-directory: /two"],
    ["shell: /bin/bash {0}", "env:", "  KEY: one", "  KEY: two"]];
  for (const metadata of badMetadata) {
    const source = header("linux", commands, "UNKNOWN STEP", metadata) + padding("linux") + internal("linux") +
      row("linux", "PASS: tests/shtest") + windows();
    const view = checked(source);
    assert.deepEqual(comparisons(view), [], metadata.join(" / "));
    assert.doesNotMatch(view.text, /Exact common Run script — #1 linux/u);
  }
});

test("two invalid single-command headers cannot recover the old command-anchor fallback", () => {
  for (const metadata of [["shell: /bin/bash"], ["shell: /bin/bash {0}", "shell: /bin/bash {0}"],
    ["shell: /bin/bash {0}", echo("make other")]]) {
    const source = ["linux", "windows"].map(job => header(job, [commands[0]!], "UNKNOWN STEP", metadata) +
      padding(job) + row(job, `${job === "windows" ? "FAIL" : "PASS"}: tests/shtest`)).join("");
    assert.deepEqual(comparisons(checked(source)), [], metadata.join(" / "));
  }
});

test("mismatched first echo, missing endgroup and uncolored extra echo do not promote", () => {
  for (const changed of [header("linux").replace(echo(commands[0]!), echo("make other")),
    header("linux").replace(row("linux", "##[endgroup]"), ""),
    header("linux").replace(echo(commands[1]!), commands[1]!)]) {
    const source = changed + padding("linux") + internal("linux") + row("linux", "PASS: tests/shtest") + windows();
    assert.deepEqual(comparisons(checked(source)), []);
  }
});

test("new recognized or unknown groups and bare Run boundaries cannot borrow or resurrect a script", () => {
  const boundaries = [header("linux", ["go test ./other"]),
    row("linux", "##[group]Run ./unrecognized-command") + row("linux", "##[endgroup]"),
    row("linux", "##[group]unrelated output") + row("linux", "##[endgroup]"),
    row("linux", "##[endgroup]"), row("linux", "Run ./unrecognized-command"), row("linux", "Run go test ./other")];
  for (const boundary of boundaries) {
    const source = header("linux") + padding("linux") + internal("linux") + boundary +
      row("linux", "PASS: tests/shtest") + windows();
    const view = checked(source);
    assert.deepEqual(comparisons(view), [], boundary);
    assert.match(view.text, /No matching result captured for #1 linux/u);
  }
});

test("new group on the failing side cannot inherit an earlier Run script", () => {
  const source = block("linux", "PASS: tests/shtest") + header("windows") + padding("windows") +
    row("windows", "##[group]Run ./unrecognized-command") + row("windows", "##[endgroup]") + row("windows", "FAIL: tests/shtest");
  assert.deepEqual(comparisons(checked(source)), []);
});

test("a result inside a new unknown group cannot borrow the previous Run before the group closes", () => {
  const source = header("linux") + padding("linux") + internal("linux") +
    row("linux", "##[group]Run ./unrecognized-command") + row("linux", "PASS: tests/shtest") +
    row("linux", "##[endgroup]") + windows();
  assert.deepEqual(comparisons(checked(source)), []);
});

test("step and job boundaries cannot carry the previous script to a later result", () => {
  const afterStep = header("linux") + padding("linux") + row("linux", "next step", "Other") +
    row("linux", "PASS: tests/shtest", "Other") + windows();
  const afterJob = header("linux") + padding("linux") + row("other", "PASS: tests/shtest") + windows();
  for (const source of [afterStep, afterJob]) assert.deepEqual(comparisons(checked(source)), []);
});

test("timestamp rollback and a runner restart split equal job labels before the result", () => {
  for (const boundary of [row("linux", "clock rollback").replace("T15:00:00", "T14:59:59"),
    row("linux", "Current runner version: '2.0'")]) {
    const source = header("linux") + padding("linux") + boundary + row("linux", "PASS: tests/shtest") + windows();
    const view = checked(source);
    assert.equal(view.jobs, 3);
    assert.deepEqual(comparisons(view), []);
  }
});

test("repeated Run anchors are ambiguous on either side even if scripts differ", () => {
  for (const repeated of ["linux", "windows"]) {
    for (const second of [commands, [commands[0]!, "git diff --quiet"]]) {
      const extra = header(repeated, second) + padding(repeated) + internal(repeated);
      const source = block("linux", "PASS: tests/shtest") + (repeated === "linux" ? extra : "") +
        windows() + (repeated === "windows" ? extra : "");
      assert.deepEqual(comparisons(checked(source)), []);
    }
  }
});

test("a malformed second header with the same Run anchor still counts as an ambiguous occurrence", () => {
  for (const repeated of ["linux", "windows"]) {
    const malformed = header(repeated, commands, "UNKNOWN STEP", ["shell: /bin/bash"]);
    const source = block("linux", "PASS: tests/shtest") + (repeated === "linux" ? malformed : "") +
      windows() + (repeated === "windows" ? malformed : "");
    assert.deepEqual(comparisons(checked(source)), []);
  }
});

test("a result-looking script echo is not an execution result", () => {
  const script = [...commands, "PASS: tests/shtest"];
  const view = checked(block("linux", "no execution result", script) + block("windows", "FAIL: tests/shtest", script));
  assert.deepEqual(comparisons(view), []);
  assert.match(view.text, /No matching result captured for #1 linux/u);
});

test("a validated single-command Run also retains its script when internal commands would replace it", () => {
  const source = block("linux", "PASS: tests/shtest", [commands[0]!]) + block("windows", "FAIL: tests/shtest", [commands[0]!]);
  const view = checked(source);
  assert.match(view.text, /Exact common Run script — #1 linux \| UNKNOWN STEP \| L1–L2/u);
  assert.ok(comparisons(view).some(line => line.startsWith("Same observed Run script; observed test result")));
});

test("process completion also closes legacy uncolored headers and plain command scopes", () => {
  for (const legacyHeader of [false, true]) {
    const begin = (job: string) => legacyHeader ? header(job, [commands[0]!]).replace(echo(commands[0]!), commands[0]!) :
      row(job, commands[0]!);
    const source = begin("linux") + padding("linux") + row("linux", "##[error]Process completed with exit code 0.") +
      row("linux", "PASS: tests/shtest") + begin("windows") + padding("windows") + row("windows", "FAIL: tests/shtest");
    assert.deepEqual(comparisons(checked(source)), []);
  }
});

test("same Run script never substitutes another subject or Go package for a missing Automake result", () => {
  for (const result of ["PASS: tests/other", "ok\ttests/shtest\t0.001s"]) {
    const view = checked(block("linux", result) + windows());
    assert.deepEqual(comparisons(view), []);
    assert.match(view.text, /No matching result captured for #1 linux/u);
  }
});

test("the strict Automake exit-status summary is one test result with exact sibling evidence", () => {
  const source = block("linux", "PASS: tests/shtest") + block("windows", "FAIL tests/shtest (exit status: 1)") +
    row("windows", "Testsuite summary for jq") + row("windows", "PASS: tests/later") +
    row("windows", "##[error]Process completed with exit code 2.");
  const view = checked(source), failed = lineOf(source, "windows", "FAIL tests/shtest (exit status: 1)");
  assert.equal(view.excerpts[0]!.lineStart, failed);
  assert.equal(view.excerpts[0]!.lineEnd, failed);
  assert.ok(view.text.includes(`  L${failed} 2026-12-02T15:00:00.000Z FAIL tests/shtest (exit status: 1)\n`));
  assert.ok(comparisons(view).some(line => line.startsWith("Same observed Run script; observed test result") && line.includes(" linux |")));
  assert.doesNotMatch(view.text, /observed package result|Emitted package result|PASS: tests\/later|Testsuite summary for jq/u);
});

test("unsupported exit-status shapes do not acquire the Automake subject namespace", () => {
  for (const failed of ["FAIL tests/shtest (exit status: 0)", "FAIL tests/shtest (exit status: 1) extra", "FAIL tests/shtest (exit status: x)"]) {
    const view = checked(block("linux", "PASS: tests/shtest") + block("windows", failed));
    assert.deepEqual(comparisons(view), []);
  }
});

test("short view never publishes a script comparison without both full script excerpts", () => {
  const longScript = [commands[0]!, "printf " + "x".repeat(900)];
  const source = block("linux", "PASS: tests/shtest", longScript) + block("windows", "FAIL: tests/shtest", longScript);
  const view = createGhActionsView(source, { maxViewBytes: 1024 });
  assert.ok(view);
  assert.deepEqual(comparisons(view), []);
  assert.match(view.text, /FAIL: tests\/shtest/u);
});

test("a budget that cannot show the failed script cannot publish an Exact common script alone", () => {
  const script = [commands[0]!, "printf " + "x".repeat(260)];
  const source = block("l", "PASS: tests/shtest", script) + block("wwwwwwwwww", "FAIL: tests/shtest", script);
  const view = createGhActionsView(source, { maxViewBytes: 1024 });
  assert.ok(view);
  assert.doesNotMatch(view.text, /Exact common Run script/u);
  assert.deepEqual(comparisons(view), []);
});
