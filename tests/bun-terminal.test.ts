import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { filterBunTerminal } from "../src/profiles/bun-terminal.js";

type Capture = { version: string; name: string; command: string; code: number; output: string; expected?: string };
const captures = JSON.parse(readFileSync(new URL("../fixtures/bun-terminal/captures.json", import.meta.url), "utf8")) as Capture[];

for (const { version, name, command, code, output, expected } of captures) {
  test("Native colored Bun " + version + " " + name + " in a PTY", () => {
    const actual = filterBunTerminal(command, output, code, true);
    assert.equal(actual, expected);
    const lf = (value: string) => value.replaceAll("\r\n", "\n");
    assert.equal(filterBunTerminal(command, lf(output), code, true), expected === undefined ? undefined : lf(expected));
    if (actual) {
      assert.ok(Buffer.byteLength(actual) < Buffer.byteLength(output));
      if (name === "test") assert.equal(actual.match(/✓/gu)?.length, 10);
    }
  });
}

test("Terminal escape, incomplete, diagnostics and status controls refuse", () => {
  const report = captures.find(capture => capture.name === "test")!;
  for (const output of [
    report.output.replace("case 2", "\x1b]0;unapproved\x07case 2"),
    report.output.replace("case 2", "\x1b[2Kcase 2"),
    report.output.replace("case 2", "case 2\r"),
    report.output.replace("10 pass", "9 pass"),
    report.output.replace("tests/pass.test.ts", "tests/not-that-file.test.ts"),
    report.output.slice(0, -1),
  ]) {
    assert.notEqual(output, report.output);
    assert.equal(filterBunTerminal(report.command, output, 0, true), undefined);
  }
  assert.equal(filterBunTerminal(report.command, report.output, 0, false), undefined);
  assert.equal(filterBunTerminal(report.command, report.output, 1, true), undefined);
  const install = captures.find(capture => capture.name === "install")!;
  assert.equal(filterBunTerminal(install.command, install.output.replace("[26D", "[25D"), 0, true), undefined);
});

test("Build alignment preserves colored non-BMP paths and sizes", () => {
  const build = captures.find(capture => capture.name === "build")!;
  const unicode = (value: string) => value.replaceAll("short.js", "café𐐀.js");
  assert.equal(filterBunTerminal(build.command, unicode(build.output), 0, true), unicode(build.expected!));
});
