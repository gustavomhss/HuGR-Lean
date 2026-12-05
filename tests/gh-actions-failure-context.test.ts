import assert from "node:assert/strict";
import test from "node:test";
import { createGhActionsView, parseGhActionsLog } from "../src/profiles/gh-actions.js";
import type { GhActionsView } from "../src/profiles/gh-actions.js";

const row = (job: string, body: string, step = "UNKNOWN STEP") =>
  `${job}\t${step}\t2026-12-05T12:00:00.000Z ${body}\r\n`;
const padding = (job: string) => Array.from({ length: 60 }, (_, i) => row(job, `setup detail ${i} ${"x".repeat(100)}`)).join("");
const header = (job: string, cmd: string) => [
  `##[group]Run ${cmd}`, cmd, "shell: /usr/bin/bash -e {0}", "##[endgroup]",
].map(body => row(job, body)).join("");
const capture = (body: readonly string[], cmd = "npm test") =>
  header("windows", cmd) + padding("windows") + body.map(line => row("windows", line)).join("");
function sourceRanges(source: string, view: GhActionsView): void {
  const physical = source.split(/(?<=\n)/u);
  for (const excerpt of view.excerpts) {
    assert.equal(source.slice(...excerpt.span), physical.slice(excerpt.lineStart - 1, excerpt.lineEnd).join(""));
  }
}

test("short Error cause chains retain the complete diagnostic within the same command", () => {
  const body = ["Error: migration failed", "    at run (runner.js:10:2)", "    at next (runner.js:20:3)",
    "    at main (runner.js:30:4)", 'Caused by: relation "users" does not exist — café 🌍',
    "    at query (db.js:41:5)", "    at migrate (migration.js:5:1)"];
  const source = capture(body) + header("windows", "go test ./another") + row("windows", "unrelated next command");
  const view = createGhActionsView(source)!;
  assert.ok(view);
  for (const line of body) assert.ok(view.text.includes(line), line);
  assert.doesNotMatch(view.text, /unrelated next command|Failure continuation/u);
  sourceRanges(source, view);
});

for (const prefix of [[], ["--- FAIL: TestPanic (0.00s)"]]) {
  test(`short Go panic retains cause and stack ${prefix.length ? "after a test marker" : "without a test marker"}`, () => {
    const body = [...prefix, "panic: database password missing [recovered]", "\tpanic: database password missing", "",
      "goroutine 6 [running]:", "testing.tRunner.func1.2(...)", "\t/usr/local/go/src/testing/testing.go:1631 +0x24a",
      "acme/config.TestPanic(...)", "\tconfig_test.go:42 +0x39", "FAIL\tacme/config\t0.002s"];
    const source = capture(body, "go test ./...");
    const view = createGhActionsView(source)!;
    assert.ok(view);
    assert.match(view.text, /panic: database password missing/u);
    assert.match(view.text, /goroutine 6 \[running\]:/u);
    assert.match(view.text, /config_test\.go:42/u);
    assert.doesNotMatch(view.text, /Failure continuation/u);
    sourceRanges(source, view);
  });
}

// Controlled native Node TAP shape, including the YAML diagnostic after the
// three metadata lines that used to consume the complete excerpt allowance.
const tap = ["not ok 1 - database configuration", "  ---", "  duration_ms: 1.2", "  type: 'test'",
  "  location: 'config.test.mjs:3:1'", "  failureType: 'testCodeFailure'", "  error: |-",
  "    database password missing", "    + actual - expected", "    + 'actual'", "    - 'expected'",
  "  code: 'ERR_ASSERTION'", "  expected: 'expected'", "  actual: 'actual'", "  stack: |-",
  "    TestContext.<anonymous> (config.test.mjs:4:10)", "  ..."];

test("short TAP YAML diagnostics retain cause, expected/actual and source location", () => {
  const source = capture(tap), view = createGhActionsView(source)!;
  assert.ok(view);
  for (const line of tap) assert.ok(view.text.includes(line), line);
  assert.doesNotMatch(view.text, /Failure continuation/u);
  sourceRanges(source, view);
});

test("a complete diagnostic that fits the byte budget is not cut at an arbitrary row count", () => {
  const body = [...tap.slice(0, -1), ...Array.from({ length: 130 }, (_, i) => `    f${i}`), "  ..."];
  const source = capture(body), view = createGhActionsView(source)!;
  assert.ok(view);
  assert.match(view.text, /    f129/u);
  assert.doesNotMatch(view.text, /Failure continuation/u);
  sourceRanges(source, view);
});

test("a bounded TAP excerpt identifies exactly the remaining diagnostic source range", () => {
  const source = capture([...tap.slice(0, -1), ...Array.from({ length: 300 }, (_, i) => `    frame ${i} ${"x".repeat(50)}`), "  ..."]);
  const view = createGhActionsView(source, { maxViewBytes: 2048 })!;
  assert.ok(view);
  assert.ok(Buffer.byteLength(view.text) <= 2048);
  const continued = /Failure continuation: L(\d+)–L(\d+) in the original recovery entry\./u.exec(view.text);
  assert.ok(continued, view.text);
  const shown = view.excerpts.find(excerpt => excerpt.lineStart === 65)!;
  assert.equal(Number(continued[1]), shown.lineEnd + 1);
  const log = parseGhActionsLog(source)!;
  assert.equal(log.rows[Number(continued[2]) - 1]!.body, "  ...");
  assert.match(view.text, /All omitted text/u);
  sourceRanges(source, view);
});

test("failure diagnostics never borrow output after a changed step or command", () => {
  for (const boundary of [header("windows", "go test ./next"), row("windows", "new step", "Deploy"), row("windows", "go test ./next")]) {
    const source = capture(["Error: short failure", "    original cause"]) + boundary + row("windows", "unrelated body from next command");
    const view = createGhActionsView(source)!;
    assert.ok(view);
    const failure = view.excerpts[0]!;
    assert.equal(failure.lineEnd, 66);
    assert.doesNotMatch(view.text, /unrelated body from next command/u);
    sourceRanges(source, view);
  }
});

test("make with normal single spacing admits the same proven comparison as double spacing", () => {
  for (const cmd of ["make test", "make  test", "make"]) {
    const source = header("linux", cmd) + padding("linux") + row("linux", "ok\tacme/pkg\tLINUX_RESULT") +
      header("windows", cmd) + padding("windows") + row("windows", "FAIL\tacme/pkg\tWINDOWS_RESULT");
    const view = createGhActionsView(source)!;
    assert.ok(view);
    assert.match(view.text, /Same command anchor; observed package result — #1 linux/u, cmd);
    assert.match(view.text, /LINUX_RESULT/u, cmd);
    sourceRanges(source, view);
  }
});

test("failed-only capture can contain multiple failed siblings without denying their presence", () => {
  const source = ["linux", "windows"].map(job => header(job, "go test ./...") + padding(job) + row(job, "FAIL\tacme/pkg\t0.1s")).join("");
  const view = createGhActionsView(source, { logFailed: true })!;
  assert.ok(view);
  assert.match(view.text, /successful sibling.*may be absent/u);
  assert.doesNotMatch(view.text, /sibling logs were not captured/u);
  assert.match(view.text, /Same command anchor; observed package result — #1 linux/u);
  assert.match(view.text, /Same command anchor; observed package result — #2 windows/u);
  sourceRanges(source, view);
});
