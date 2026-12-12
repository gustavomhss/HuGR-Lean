import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { summarizeFailedTap } from "../src/core/tap-summary.js";

const real = readFileSync(new URL("../fixtures/summarize/node-tap-real-failure.txt", import.meta.url), "utf8");
const realFailures = real.slice("TAP version 13\n".length,
  real.indexOf("# Subtest: noncolliding reference-shaped strings keep lossless compaction\n"));
const realFooter = real.slice(real.indexOf("\n1..5\n") + 1);
const realExpected = "TAP version 13\n# lean: 2 passing tests without diagnostics omitted.\n" + realFailures + realFooter;

function block(number: number, failed: boolean, detail = "exact assertion payload 🧭"): string {
  const name = `${failed ? "failing" : "passing"} case ${number}`;
  return [`# Subtest: ${name}`, `${failed ? "not ok" : "ok"} ${number} - ${name}`,
    "  ---", "  duration_ms: 0.25", "  type: 'test'",
    ...(failed ? ["  location: '/work/雪.test.mjs:12:4'", "  failureType: 'testCodeFailure'", "  error: |-",
      `    ${detail}`, "  code: 'ERR_ASSERTION'", "  stack: |-", "    at actual_source (雪.test.mjs:12:4)"] : []),
    "  ...", ""].join("\n");
}
function report(outcomes: boolean[]): string {
  const failed = outcomes.filter(Boolean).length, total = outcomes.length;
  return "TAP version 13\n" + outcomes.map((value, index) => block(index + 1, value)).join("") +
    [`1..${total}`, `# tests ${total}`, "# suites 0", `# pass ${total - failed}`, `# fail ${failed}`,
      "# cancelled 0", "# skipped 0", "# todo 0", "# duration_ms 21.5", ""].join("\n");
}
const mixed = report([false, true, false]);

test("real mixed Node TAP retains every failure byte and the exact footer", t => {
  assert.equal(Buffer.byteLength(real), 10895);
  assert.equal((realFailures.match(/^not ok /gm) ?? []).length, 3);
  assert.equal(summarizeFailedTap(real), realExpected);
  assert.ok(!realExpected.includes("# Subtest: noncolliding reference-shaped strings"));
  assert.ok(!realExpected.includes("# Subtest: row-only and derived frames"));
  t.diagnostic(`Real capture: ${Buffer.byteLength(real)} -> ${Buffer.byteLength(realExpected)} UTF-8 bytes before the caller's recall receipt`);
});

test("interleaved successes leave original failure numbers, order and complete diagnostics", () => {
  const source = report([false, true, false, true, false]);
  const footer = source.slice(source.indexOf("\n1..5\n") + 1);
  const expected = "TAP version 13\n# lean: 3 passing tests without diagnostics omitted.\n" +
    block(2, true) + block(4, true) + footer;
  assert.equal(summarizeFailedTap(source), expected);
});

test("failure scalar lookalikes, blank payload lines and repeated frames remain literal", () => {
  const detail = ["not ok 91 - literal diagnostic", "    ---", "    ...", "# Subtest: literal diagnostic",
    "1..91", "# pass 91", "", "at repeated frame", "at repeated frame", "at repeated frame", "final detail"]
    .join("\n    ");
  const failure = block(2, true, detail), source = mixed.replace(block(2, true), failure);
  const result = summarizeFailedTap(source);
  assert.ok(result);
  assert.ok(result.includes(failure));
  assert.ok(!result.includes("[previous line repeated"));
  assert.equal(result, "TAP version 13\n# lean: 2 passing tests without diagnostics omitted.\n" +
    failure + mixed.slice(mixed.indexOf("\n1..3\n") + 1));
});

test("CRLF and a complete final line without newline preserve exact source spans", () => {
  assert.equal(summarizeFailedTap(real.replaceAll("\n", "\r\n")), realExpected.replaceAll("\n", "\r\n"));
  assert.equal(summarizeFailedTap(real.slice(0, -1)), realExpected.slice(0, -1));
  const single = report([false, true]);
  assert.ok(summarizeFailedTap(single)?.includes("# lean: 1 passing test without diagnostics omitted.\n"));
});

test("only a complete report containing both failures and silent passes is eligible", () => {
  for (const source of ["", report([]), report([true]), report([true, true]), report([false, false]),
    realFailures, real.slice(real.indexOf("# Subtest:")), mixed.slice(0, mixed.indexOf("\n1..3\n")),
    mixed.slice(0, mixed.indexOf("# duration_ms")), mixed.replace("TAP version 13", "TAP version 14")]) {
    assert.equal(summarizeFailedTap(source), undefined);
  }
});

test("every footer count and plan must agree with the complete sequence", () => {
  for (const [from, to] of [["1..3", "1..4"], ["1..3", "1..03"], ["# tests 3", "# tests 4"],
    ["# suites 0", "# suites 1"], ["# pass 2", "# pass 3"], ["# fail 1", "# fail 0"],
    ["# cancelled 0", "# cancelled 1"], ["# skipped 0", "# skipped 1"], ["# todo 0", "# todo 1"],
    ["# tests 3", "# tests 3\n# tests 3"], ["# pass 2\n# fail 1", "# fail 1\n# pass 2"]]) {
    assert.equal(summarizeFailedTap(mixed.replace(from!, to!)), undefined, `${from} -> ${to}`);
  }
});

test("result numbers and names must match each header exactly", () => {
  for (const [from, to] of [["ok 1 - passing case 1", "ok 2 - passing case 1"],
    ["not ok 2 - failing case 2", "not ok 02 - failing case 2"],
    ["not ok 2 - failing case 2", "not ok 2 - different failure"],
    ["ok 3 - passing case 3", "ok 3 - passing case 3 extra"],
    ["# Subtest: passing case 1", "# Subtest: "],
    ["# Subtest: failing case 2", "# Subtest: failing case 2\n    # Subtest: nested case"]]) {
    assert.equal(summarizeFailedTap(mixed.replace(from!, to!)), undefined, `${from} -> ${to}`);
  }
});

test("skip, todo, bailout, extra comments and success diagnostics require refusal", () => {
  for (const source of [
    mixed.replace("ok 1 - passing case 1", "ok 1 - passing case 1 # SKIP explanation"),
    mixed.replace("not ok 2 - failing case 2", "not ok 2 - failing case 2 # TODO explanation"),
    mixed.replaceAll("passing case 1", "passing case 1 # TODO literal or directive"),
    mixed.replace("# Subtest: failing case 2", "Bail out! interrupted\n# Subtest: failing case 2"),
    mixed.replace("  ...\n# Subtest: failing case 2", "  ...\n# unexpected diagnostic\n# Subtest: failing case 2"),
    mixed.replace("  type: 'test'\n  ...", "  type: 'test'\n  error: preserved diagnostic\n  ..."),
    mixed.replace("# Subtest: failing case 2", "# unexpected diagnostic\n# Subtest: failing case 2"),
    mixed.replace("# Subtest: passing case 3", "# diagnostic after failure\n# Subtest: passing case 3"),
    mixed + "# later diagnostic\n", mixed + "\n", "preamble\n" + mixed,
  ]) assert.equal(summarizeFailedTap(source), undefined);
});

test("malformed YAML boundaries and unsupported indentation cannot conceal diagnostics", () => {
  for (const [from, to] of [["  ---", " ---"], ["  ---", "  --- extra"],
    ["  type: 'test'", "  type: 'suite'"], ["  type: 'test'", "  type: test"],
    ["  location:", " location:"], ["  error: |-", "  ---\n  error: |-"],
    ["  location:", "    location:"],
    ["  code: 'ERR_ASSERTION'", "  ...\n  code: 'ERR_ASSERTION'"],
    ["  stack: |-", "unindented diagnostic\n  stack: |-"],
    ["  stack: |-", "  not a field\n  stack: |-"],
    ["  ...\n# Subtest: passing case 3", "# Subtest: passing case 3"]]) {
    assert.equal(summarizeFailedTap(mixed.replace(from!, to!)), undefined, `${from} -> ${to}`);
  }
  assert.equal(summarizeFailedTap(mixed.replace(block(2, true), block(2, false).replace("ok 2", "not ok 2"))), undefined,
    "a failed result with no diagnostic body is unsupported");
});

test("durations must be complete finite nonnegative values", () => {
  for (const value of ["-1", "NaN", "Infinity", "1e999", "01", ".25", "1 ms", ""]) {
    assert.equal(summarizeFailedTap(mixed.replace("duration_ms: 0.25", `duration_ms: ${value}`)), undefined, value);
    assert.equal(summarizeFailedTap(mixed.replace("# duration_ms 21.5", `# duration_ms ${value}`)), undefined, value);
  }
  assert.ok(summarizeFailedTap(mixed.replaceAll("duration_ms: 0.25", "duration_ms: 2.5e-1")));
});

test("controls, bare CR and mixed line endings are never normalized into an admission", () => {
  const controls = [...Array.from({ length: 32 }, (_, index) => index).filter(value => value !== 10 && value !== 13),
    ...Array.from({ length: 33 }, (_, index) => index + 127)];
  for (const value of controls) {
    assert.equal(summarizeFailedTap(mixed.replace("exact assertion payload", `exact${String.fromCharCode(value)} assertion payload`)),
      undefined, `control U+${value.toString(16)}`);
  }
  for (const source of [mixed.replace("exact assertion", "old\rexact assertion"), mixed.replace("\n", "\r\n"),
    mixed.replace("not ok", "\x1b[31mnot ok\x1b[0m"), mixed.replaceAll("\n", "\r")]) {
    assert.equal(summarizeFailedTap(source), undefined);
  }
});
