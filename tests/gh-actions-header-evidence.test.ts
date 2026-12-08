import assert from "node:assert/strict";
import { test } from "node:test";
import { createGhActionsView, parseGhActionsLog } from "../src/profiles/gh-actions.js";

const row = (job: string, body: string, step = "Test") =>
  `${job}\t${step}\t2026-12-02T15:00:00.000Z ${body}\r\n`;
const echo = (body: string) => `\x1b[36;1m${body}\x1b[0m`;
const header = (job: string, script: readonly string[], metadata = ["shell: /bin/bash -e {0}"]) =>
  [`##[group]Run ${script[0]}`, ...script.map(echo), ...metadata, "##[endgroup]"].map(body => row(job, body)).join("");
const padding = (job: string) => Array.from({ length: 40 }, (_, i) =>
  row(job, `ordinary setup ${i} ${"x".repeat(100)}`)).join("");
const sourceLine = (source: string, job: string, body: string) => source.split(/(?<=\n)/u)
  .findIndex(line => line === row(job, body)) + 1;
const comparisons = (text: string) => text.split("\n").filter(line =>
  /^(?:Same observed Run script;|Same command anchor;|Reported step comparison:)/u.test(line));

for (const first of ["make check", "./prepare-fixtures.sh"]) {
  test(`native script-source failure literals cannot displace runtime failure after ${first}`, () => {
    const script = [first, "cat >golden.txt <<'EOF'",
      ...Array.from({ length: 40 }, (_, i) => `--- FAIL: Fixture${i} (0.00s)`), "EOF"];
    const failed = "--- FAIL: ActualWindowsFailure (0.01s)", detail = "    config_test.go:42: expected café 🌍, received nil";
    const result = "FAIL\tacme/pkg\t0.1s";
    const source = header("linux", script) + padding("linux") + row("linux", "all done") +
      header("windows", ["go test ./..."]) + padding("windows") +
      row("windows", failed) + row("windows", detail) + row("windows", result);
    const view = createGhActionsView(source)!;
    assert.ok(view);
    assert.deepEqual(view.failureLines, [sourceLine(source, "windows", failed), sourceLine(source, "windows", result)]);
    assert.equal(view.excerpts[0]!.job, "windows");
    assert.equal(view.excerpts[0]!.lineStart, sourceLine(source, "windows", failed));
    assert.ok(view.text.includes(failed));
    assert.ok(view.text.includes(detail));
    assert.match(view.text, /#1 linux — L1–L\d+; 0 emitted failure marker\(s\)/u);
    assert.doesNotMatch(view.text, /Emitted failure — #1 linux/u);
    assert.ok(Buffer.byteLength(view.text) <= 12 * 1024);
    const parsed = parseGhActionsLog(source)!;
    assert.equal(parsed.rows.map(record => source.slice(...record.span)).join(""), source);
    for (const excerpt of view.excerpts) {
      assert.equal(source.slice(...excerpt.span), source.split(/(?<=\n)/u).slice(excerpt.lineStart - 1, excerpt.lineEnd).join(""));
    }
  });
}

test("named-step fallback cannot use a PASS-looking native script echo as execution evidence", () => {
  const source = header("linux", ["./test-suite.sh", "cat >golden.txt <<'EOF'", "PASS: tests/shtest", "EOF"]) +
    padding("linux") + row("linux", "no execution result captured") +
    header("windows", ["./test-suite.sh"]) + padding("windows") + row("windows", "FAIL: tests/shtest");
  const view = createGhActionsView(source)!;
  assert.ok(view);
  assert.deepEqual(comparisons(view.text), []);
  assert.match(view.text, /No matching result captured for #1 linux/u);
  assert.match(view.text, /Emitted failure — #2 windows/u);
});

test("named-step fallback excludes script-source subjects before choosing observed sibling context", () => {
  const source = header("linux", ["./test-suite.sh"]) + padding("linux") +
    row("linux", "PASS: tests/fixture") + row("linux", "observed final execution detail") +
    header("windows", ["./test-suite.sh", "cat >golden.txt <<'EOF'", "FAIL: tests/fixture", "EOF"]) +
    padding("windows") + row("windows", "##[error] runtime failure without a recognized result subject");
  const view = createGhActionsView(source)!;
  assert.ok(view);
  assert.deepEqual(view.failureLines, [sourceLine(source, "windows", "##[error] runtime failure without a recognized result subject")]);
  assert.match(view.text, /observed final execution detail/u);
  assert.doesNotMatch(view.text, /PASS: tests\/fixture/u);
});

test("cyan failure text and unverified or malformed Run headers retain their failure markers", () => {
  const marker = "--- FAIL: OriginalFailure (0.00s)", script = ["./test-suite.sh", marker];
  const uncertain = [
    row("windows", echo(marker)),
    header("windows", script, ["shell: /bin/bash"]),
    header("windows", script).replace(row("windows", "##[endgroup]"), ""),
    header("windows", script, ["shell: /bin/bash {0}", "shell: /bin/bash {0}"]),
    header("windows", script).replace(echo(script[0]!), echo("./different-script.sh")),
    header("windows", script).replace(echo(marker), `\x1b[36m${marker}\x1b[0m`),
  ];
  for (const original of uncertain) {
    const source = original + padding("windows"), view = createGhActionsView(source)!;
    assert.ok(view);
    assert.equal(view.failureLines.length, 1);
    assert.match(view.text, /Emitted failure — #1 windows/u);
    assert.ok(view.text.includes(marker));
  }
});
