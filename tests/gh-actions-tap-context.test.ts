import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ghActionsFailureContext } from "../src/profiles/gh-actions-failure.js";
import { createGhActionsView, parseGhActionsLog } from "../src/profiles/gh-actions.js";
import type { GhActionsView } from "../src/profiles/gh-actions.js";

const timestamp = "2026-12-05T12:00:00.000Z";
const row = (body: string, job = "windows", step = "Test") => `${job}\t${step}\t${timestamp} ${body}\r\n`;
const header = ["##[group]Run npm test", "npm test", "shell: /usr/bin/bash -e {0}", "##[endgroup]"];
const capture = (body: readonly string[]) => [...header,
  ...Array.from({ length: 60 }, (_, i) => `setup detail ${i} ${"x".repeat(100)}`), ...body].map(line => row(line)).join("");
const diagnostic = (indent = "    ") => ["not ok 1 - validates the configuration", "  ---", "  duration_ms: 1.2",
  "  type: 'test'", "  location: 'config.test.mjs:5:11'", "  failureType: 'testCodeFailure'", "  error: |-",
  "    Expected values to be strictly equal:", "    + actual - expected", "    + 'actual sentinel'", "    - 'expected sentinel'",
  "  code: 'ERR_ASSERTION'", "  expected: 'expected sentinel'", "  actual: 'actual sentinel'", "  stack: |-",
  "    TestContext.<anonymous> (config.test.mjs:6:12)", "    opaque diagnostic café 🌍", "  ..."].map(line => indent + line);
const parent = ["not ok 1 - configuration suite", "  ---", "  failureType: 'subtestsFailed'",
  "  error: '1 subtest failed'", "  ..."];

function checked(source: string, budget?: number): GhActionsView {
  const view = createGhActionsView(source, budget === undefined ? {} : { maxViewBytes: budget });
  assert.ok(view);
  assert.ok(Buffer.byteLength(view.text) <= (budget ?? 12 * 1024));
  const physical = source.split(/(?<=\n)/u);
  for (const excerpt of view.excerpts) {
    assert.equal(source.slice(...excerpt.span), physical.slice(excerpt.lineStart - 1, excerpt.lineEnd).join(""));
  }
  const log = parseGhActionsLog(source)!;
  assert.deepEqual(Buffer.from(log.rows.map(record => source.slice(...record.span)).join("")), Buffer.from(source));
  assert.match(view.text, /Job IDs and conclusions: unknown\./u);
  return view;
}

function wholeDiagnostic(source: string, body: readonly string[]): void {
  const view = checked(source), log = parseGhActionsLog(source)!;
  const first = log.rows.find(record => record.body === body[0])!;
  const last = log.rows[first.line + body.length - 2]!;
  assert.equal(view.excerpts[0]!.lineStart, first.line, "the nested assertion precedes the outer suite summary");
  assert.equal(view.excerpts[0]!.lineEnd, last.line, "the diagnostic ends at its own YAML terminator");
  assert.deepEqual(view.failureLines, log.rows.filter(record => /^[ \t]*not ok \d/u.test(record.body)).map(record => record.line));
  for (const [offset, text] of body.entries()) {
    assert.ok(view.text.includes(`  L${first.line + offset} ${timestamp} ${text}\n`), `exact original indentation: ${text}`);
  }
  assert.doesNotMatch(view.text, /Failure continuation/u);
}

test("native Node TAP nested assertion retains its complete diagnostic before the outer suite", t => {
  const dir = mkdtempSync(join(tmpdir(), "hugr-gh-tap-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "nested.test.mjs");
  writeFileSync(file, [
    "import { test } from 'node:test';", "import assert from 'node:assert/strict';", "",
    "test('configuration suite', async t => {", "  await t.test('validates the configuration', () => {",
    "    assert.equal('actual sentinel', 'expected sentinel');", "  });", "});", "",
  ].join("\n"));
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const native = spawnSync(process.execPath, ["--test", "--test-reporter=tap", file], { encoding: "utf8", env });
  assert.ifError(native.error);
  assert.equal(native.status, 1, native.stderr);
  const body = native.stdout.split(/(?<=\n)/u).map(line => line.endsWith("\n") ? line.slice(0, -1) : line);
  const first = body.indexOf("    not ok 1 - validates the configuration"), last = body.indexOf("      ...", first);
  assert.ok(first >= 0 && last > first, native.stdout);
  const child = body.slice(first, last + 1);
  assert.ok(child.some(line => line.includes("expected: 'expected sentinel'")), native.stdout);
  assert.ok(child.some(line => line.includes("actual: 'actual sentinel'")), native.stdout);
  assert.ok(child.some(line => line.includes("nested.test.mjs:6:12")), native.stdout);
  wholeDiagnostic(capture(body), child);
});

test("nested TAP preserves original indentation, unknown diagnostic text and exact CRLF source spans", () => {
  for (const indent of ["    ", "        "]) {
    const child = diagnostic(indent);
    wholeDiagnostic(capture([...child, `${indent}1..1`, ...parent, "opaque trailing text"]), child);
  }
});

test("a bounded nested TAP excerpt names exactly the remaining child diagnostic", () => {
  const child = [...diagnostic().slice(0, -1), ...Array.from({ length: 300 }, (_, i) => `        frame ${i} ${"x".repeat(50)}`), "      ..."];
  const source = capture([...child, "    1..1", ...parent]), view = checked(source, 2048);
  const log = parseGhActionsLog(source)!, first = log.rows.find(record => record.body === child[0])!;
  const shown = view.excerpts[0]!;
  assert.equal(shown.lineStart, first.line);
  const continued = /Failure continuation: L(\d+)–L(\d+) in the original recovery entry\./u.exec(view.text);
  assert.ok(continued, view.text);
  assert.equal(Number(continued[1]), shown.lineEnd + 1);
  assert.equal(Number(continued[2]), first.line + child.length - 1);
  assert.equal(log.rows[Number(continued[2]) - 1]!.body, "      ...");
  assert.match(view.text, /All omitted text, original ordering and line endings remain/u);
});

test("unclosed nested TAP diagnostics stop at original job, step and command boundaries", () => {
  const child = diagnostic().slice(0, -1);
  const boundaries = [row("##[group]Run npm test next"), row("##[group]Run ./unknown-command"), row("##[endgroup]"),
    row("go test ./next"), row("new step", "windows", "Deploy"), row("new job", "macos"),
    row("Current runner version: '2.0'")];
  for (const boundary of boundaries) {
    const source = capture(child) + boundary + row("unrelated later body"), view = checked(source);
    const failure = view.excerpts[0]!;
    assert.equal(failure.lineStart, 65, boundary);
    assert.equal(failure.lineEnd, 64 + child.length, boundary);
  }
});

test("nested TAP without YAML ends before the next indented result or plan", () => {
  for (const next of ["    ok 2 - another child", "    not ok 2 - another child", "    1..2", "1..1"]) {
    const source = capture(["    not ok 1 - first child", "    opaque failure context", next, "later output"]);
    const view = checked(source);
    assert.equal(view.excerpts[0]!.lineStart, 65);
    assert.equal(view.excerpts[0]!.lineEnd, 66, next);
  }
});

test("a preceding generic error context stops before an indented TAP assertion", () => {
  const source = capture(["Error: wrapper failed", "    wrapper detail", ...diagnostic(), ...parent]);
  const log = parseGhActionsLog(source)!;
  const context = ghActionsFailureContext(log.jobs[0]!, 64, () => false);
  assert.deepEqual(context.map(record => record.body), ["Error: wrapper failed", "    wrapper detail"]);
  checked(source);
});

test("recognizing indented TAP does not trim unrelated unknown records for failure detection", () => {
  const source = capture(["    Error: source-like text", "    FAIL: source-like text", "    not okay 1", "opaque trailing text"]);
  const view = checked(source);
  assert.deepEqual(view.failureLines, []);
  assert.match(view.text, /No recognized failure marker in this capture; this does not establish job success\./u);
});
