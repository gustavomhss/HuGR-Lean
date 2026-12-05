import assert from "node:assert/strict";
import test from "node:test";
import { createGhActionsView, parseGhActionsLog } from "../src/profiles/gh-actions.js";

const row = (job: string, step: string, body: string, n = 0, ending = "\n") =>
  `${job}\t${step}\t2026-12-05T10:00:${String(n % 60).padStart(2, "0")}.000Z ${body}${ending}`;
function matrix(step = "UNKNOWN STEP"): string {
  return ["build (ubuntu-latest)", "build (macos-latest)", "build (windows-latest)"].map((job, i) => [
    row(job, step, "##[group]Run go test ./...", 0),
    ...Array.from({ length: 30 }, (_, n) => row(job, step, `ordinary build detail ${n} ${"x".repeat(50)}`, 1)),
    ...(i === 2 ? [row(job, step, "--- FAIL: TestConfig (0.01s)", 2), row(job, step, "    config_test.go:42: expected café 🌍, received nil\tvalue", 3)] : []),
    row(job, step, `${i === 2 ? "FAIL" : "ok"}\tgithub.com/acme/example/config\t0.012s`, 4),
    row(job, step, i === 2 ? "##[error]Process completed with exit code 1." : "all checks completed", 5),
  ].join("")).join("");
}

test("first view identifies exact original failure and corresponding job evidence", () => {
  const source = matrix(), view = createGhActionsView(source);
  assert.ok(view);
  assert.ok(Buffer.byteLength(view.text) <= 12 * 1024);
  assert.ok(view.text.indexOf("--- FAIL: TestConfig") < view.text.indexOf("Shared payloads"));
  assert.match(view.text, /build \(windows-latest\)/u);
  assert.match(view.text, /config_test\.go:42: expected café 🌍, received nil/u);
  assert.match(view.text, /build \(ubuntu-latest\)/u);
  assert.match(view.text, /build \(macos-latest\)/u);
  assert.match(view.text, /ok\s+github\.com\/acme\/example\/config/u);
  assert.match(view.text, /UNKNOWN STEP/u);
  assert.match(view.text, /command anchor/u);
  assert.match(view.text, /conclusion.*unknown/iu);
  for (const excerpt of view.excerpts) {
    const original = source.split(/(?<=\n)/u).slice(excerpt.lineStart - 1, excerpt.lineEnd).join("");
    assert.equal(source.slice(excerpt.span[0], excerpt.span[1]), original);
  }
});

test("named steps compare observed labels without inventing a step for unknown", () => {
  assert.match(createGhActionsView(matrix("Build and test"))!.text, /reported step.*Build and test/iu);
  assert.doesNotMatch(createGhActionsView(matrix())!.text, /reported step comparison:.*UNKNOWN STEP/iu);
});

test("failed-only view explicitly states that successful sibling context may be absent", () => {
  const source = matrix().split("\n").filter(line => line.startsWith("build (windows-latest)\t")).join("\n") + "\n";
  const view = createGhActionsView(source, { logFailed: true });
  assert.ok(view);
  assert.match(view.text, /successful sibling.*may be absent/iu);
});

test("parser retains UTF16 spans, BOM, Unicode, tabs, endings and repeated occurrences", () => {
  const source = "\ufeff" + row("A", "Build", "café 🌍\ttab", 1, "\r\n") + row("B", "Build", "same text", 2) +
    row("A", "Build", "same text", 3, "\r\n") + row("A", "Build", "same text", 4, "");
  const parsed = parseGhActionsLog(source);
  assert.ok(parsed);
  assert.equal(parsed.jobs.length, 3);
  assert.deepEqual(parsed.jobs.map(job => job.label), ["A", "B", "A"]);
  assert.equal(parsed.rows.map(record => source.slice(record.span[0], record.span[1])).join(""), source);
  assert.equal(parsed.rows[0]!.body, "café 🌍\ttab");
  assert.equal(parsed.rows[3]!.line, 4);
});

test("timestamp rollback and repeated runner header split uncertain occurrences", () => {
  const source = row("same", "Set up job", "Current runner version: '2.0'", 2) +
    row("same", "Build", "first", 4) + row("same", "Build", "retry", 1) +
    row("same", "Set up job", "Current runner version: '2.0'", 2);
  assert.equal(parseGhActionsLog(source)!.jobs.length, 3);
});

test("malformed or unverified boundaries remain native", () => {
  for (const source of ["", "\n", "warning: native diagnostic\n" + matrix(), matrix() + "unframed diagnostic\n",
    matrix().replace("T10:00:", "T99:00:"), row("unsafe\x1b", "Build", "content"), "\ud800"]) {
    assert.equal(createGhActionsView(source), undefined);
  }
});

test("control bytes are never emitted as live terminal commands in reordered excerpts", () => {
  const source = matrix().replace("--- FAIL: TestConfig", "--- FAIL: \x1b[31mTestConfig\x1b[0m\x00\u202e");
  const parsed = parseGhActionsLog(source), view = createGhActionsView(source);
  assert.ok(parsed && view);
  assert.doesNotMatch(view.text, /[\x00-\x08\x0b-\x1f\x7f\u202e]/u);
  assert.match(view.text, /\\x1b/u);
  assert.equal(parsed.rows.map(record => source.slice(record.span[0], record.span[1])).join(""), source);
});

test("tiny, oversize and impossible view bounds keep original", () => {
  assert.equal(createGhActionsView(row("a", "Build", "ok")), undefined);
  assert.equal(createGhActionsView(matrix(), { maxViewBytes: 40 }), undefined);
  assert.equal(createGhActionsView("x".repeat(16 * 1024 * 1024 + 1)), undefined);
});

test("large capture has bounded view and every shown source location exists", () => {
  const source = matrix() + Array.from({ length: 50000 }, (_, i) => row("large", "Tests", `case ${i} succeeded ${"x".repeat(40)}`, 5)).join("");
  const view = createGhActionsView(source);
  assert.ok(view);
  assert.ok(Buffer.byteLength(view.text) <= 12 * 1024);
  assert.equal(view.sourceLines, source.split("\n").length - 1);
  assert.ok(view.excerpts.every(excerpt => source.slice(...excerpt.span).startsWith(excerpt.job)));
});


test("successful captures expose source evidence without inferring conclusions", () => {
  const source = matrix().replace(/--- FAIL:/gu, "test observed:").replace(/FAIL\t/gu, "ok\t").replace(/##\[error\]/gu, "notice: ");
  const view = createGhActionsView(source);
  assert.ok(view);
  assert.match(view.text, /No recognized failure marker/u);
  assert.match(view.text, /Last source row/u);
  assert.match(view.text, /conclusion unknown/u);
});


test("short complete failure body is retained, longer body has an explicit continuation", () => {
  const extra = Array.from({ length: 24 }, (_, i) => row("build (windows-latest)", "UNKNOWN STEP", `    stack frame ${i}`, 3)).join("");
  const source = matrix().replace(/(build \(windows-latest\)\tUNKNOWN STEP\t[^\n]+FAIL\t)/u, extra + "$1");
  const view = createGhActionsView(source);
  assert.ok(view);
  assert.match(view.text, /stack frame 23/u);
  const huge = source.replace("    stack frame 0", "    " + "very long detail ".repeat(2000));
  const bounded = createGhActionsView(huge);
  assert.ok(bounded);
  assert.match(bounded.text, /Failure continuation: L[0-9]+/u);
});

test("repeated command anchors do not infer UNKNOWN STEP correspondence", () => {
  const source = matrix().replaceAll(row("build (ubuntu-latest)", "UNKNOWN STEP", "##[group]Run go test ./...", 0),
    row("build (ubuntu-latest)", "UNKNOWN STEP", "##[group]Run go test ./...", 0).repeat(2));
  const view = createGhActionsView(source);
  assert.ok(view);
  const comparisons = view.text.split("Observed blocks")[0]!;
  assert.doesNotMatch(comparisons, /Exact common command anchor — #1 /u);
});


test("native timestamp-less payloads stay inside a verified job and step boundary", () => {
  const source = row("A", "UNKNOWN STEP", "cache directory", 1) + "A\tUNKNOWN STEP\tC:\\Users\\runneradmin\\AppData\\Local\\go-build\r\n" +
    "A\tUNKNOWN STEP\t\n" + row("A", "UNKNOWN STEP", "done", 2);
  const log = parseGhActionsLog(source);
  assert.ok(log);
  assert.equal(log.rows[1]!.timestamp, "");
  assert.equal(log.rows[1]!.body, "C:\\Users\\runneradmin\\AppData\\Local\\go-build");
  assert.equal(log.rows.map(row => source.slice(...row.span)).join(""), source);
  assert.equal(parseGhActionsLog("A\tUNKNOWN STEP\tno verified boundary\n"), undefined);
  assert.equal(parseGhActionsLog(source + "B\tUNKNOWN STEP\tnew unverified job\n"), undefined);
  assert.equal(parseGhActionsLog(source + "A\tDifferent step\tnew unverified step\n"), undefined);
});

test("bare carriage returns and Unicode line separators in payloads are safely displayed", () => {
  const source = matrix().replace("--- FAIL: TestConfig", "--- FAIL: TestConfig\r\u2028\u2029");
  const view = createGhActionsView(source);
  assert.ok(view);
  assert.doesNotMatch(view.text, /[\r\u2028\u2029]/u);
  assert.match(view.text, /\\x0d\\u2028\\u2029/u);
});

test("native Run header closes before results without losing a verified command anchor", () => {
  const header = (job: string) => row(job, "UNKNOWN STEP", "##[group]Run go test ./...", 0) +
    row(job, "UNKNOWN STEP", "\x1b[36;1mgo test ./...\x1b[0m", 0) +
    row(job, "UNKNOWN STEP", "shell: /usr/bin/bash -e {0}", 0) + row(job, "UNKNOWN STEP", "##[endgroup]", 0);
  const source = matrix().replace(row("build (ubuntu-latest)", "UNKNOWN STEP", "##[group]Run go test ./...", 0), header("build (ubuntu-latest)"))
    .replace(row("build (windows-latest)", "UNKNOWN STEP", "##[group]Run go test ./...", 0), header("build (windows-latest)"));
  const view = createGhActionsView(source)!;
  assert.ok(view);
  assert.match(view.text, /Same command anchor; observed package result — #1 build \(ubuntu-latest\)/u);
});

test("missing result inside matching command is explicit instead of borrowing later output", () => {
  const source = matrix().replace(row("build (ubuntu-latest)", "UNKNOWN STEP", "ok\tgithub.com/acme/example/config\t0.012s", 4),
    row("build (ubuntu-latest)", "UNKNOWN STEP", "##[group]Run ./unrecognized-command", 4) +
    row("build (ubuntu-latest)", "UNKNOWN STEP", "ok\tgithub.com/acme/example/config\tLATER", 4));
  const view = createGhActionsView(source)!;
  assert.ok(view);
  assert.match(view.text, /No matching result captured for #1 build \(ubuntu-latest\).*sibling context is incomplete/u);
  assert.doesNotMatch(view.text, /Same command anchor; observed package result — #1 /u);
});

test("failed side cannot borrow a command anchor across a later unrecognized Run group", () => {
  const source = matrix().replace(row("build (windows-latest)", "UNKNOWN STEP", "--- FAIL: TestConfig (0.01s)", 2),
    row("build (windows-latest)", "UNKNOWN STEP", "##[group]Run ./unrecognized-command", 2) +
    row("build (windows-latest)", "UNKNOWN STEP", "--- FAIL: TestConfig (0.01s)", 2));
  const view = createGhActionsView(source)!;
  assert.ok(view);
  assert.doesNotMatch(view.text, /Same command anchor; observed package result/u);
});


test("explicit test failure precedes generic diagnostics without losing their source locations", () => {
  const diagnostics = Array.from({ length: 3 }, (_, i) => row(`integration ${i}`, "UNKNOWN STEP", "Error: expected negative test diagnostic", 0)).join("");
  const source = diagnostics + matrix();
  const view = createGhActionsView(source)!;
  assert.ok(view);
  const heading = view.text.indexOf("Emitted failure —");
  assert.match(view.text.slice(heading).split("\n")[0]!, /build \(windows-latest\)/u);
  assert.match(view.text, /--- FAIL: TestConfig/u);
  for (const line of [1, 2, 3]) {
    assert.ok(view.text.includes(`L${line} `) || view.text.includes(`L${line},`) || view.text.includes(`L${line}\n`));
  }
  assert.deepEqual(view.failureLines.slice(0, 3), [1, 2, 3]);
});
