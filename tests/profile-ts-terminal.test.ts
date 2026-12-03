import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { tokenizeCommand } from "../src/core/command.js";
import { terminalCompilerReport } from "../src/profiles/tsc.js";

type Capture = { name: string; command: string; output: string; expected: string };
const captures = JSON.parse(readFileSync(new URL("../fixtures/profiles/tsc/native-compiler/terminal-captures.json",
  import.meta.url), "utf8")) as Capture[];

for (const capture of captures) {
  test("Interactive TypeScript compiler preserves evidence from " + capture.name, () => {
    const report = terminalCompilerReport(tokenizeCommand(capture.command)!)!;
    assert.equal(report.reduce(capture.output), capture.expected);
    assert.ok(Buffer.byteLength(capture.expected) < Buffer.byteLength(capture.output));
    assert.ok(capture.output.split("\n").every(row => report.knownLine(row.replace(/\r$/u, ""))));
  });
}

test("Terminal compiler refuses mixed timestamps, incorrect paths and unfamiliar output", () => {
  const { output } = captures.find(capture => capture.name === "preview warm")!;
  const report = terminalCompilerReport(["tsgo", "-b", "--verbose"])!;
  for (const mutant of [
    output.replace(/\[\x1b\[90m(\d\d:\d\d:\d\d [AP]M)\x1b\[0m\] (?=Project 'app)/u, "$1 - "),
    output.replace("\x1b[90m", "\x1b[91m"),
    output.replace("09:", "25:"),
    output.replace("Project 'app/tsconfig.json'", "Project 'different/tsconfig.json'"),
    output.replace("app/index.ts", "external/index.ts"),
    output.slice(0, -1),
    output + "warning TS1: unexpected output\n",
  ]) {
    assert.notEqual(mutant, output);
    assert.equal(report.reduce(mutant), undefined);
  }
  assert.equal(report.knownLine("lib/index.ts(1,14): error TS2322: Type mismatch."), false);
  assert.equal(terminalCompilerReport(["tsc", "-b", "--verbose", "--watch"]), undefined);
  assert.equal(terminalCompilerReport(["tsgo", "-p", "lib", "--noEmit"]), undefined);
});

test("A standalone compiler report preserves clock spelling and Unicode paths", () => {
  const { output, expected } = captures.find(capture => capture.name === "preview warm")!;
  const variation = (value: string) => value.replaceAll("09:", "9:").replaceAll(" AM", "\u202fAM")
    .replaceAll("app/", "café🔥/");
  const report = terminalCompilerReport(["tsgo", "-b", "--verbose"])!;
  assert.equal(report.reduce(variation(output)), variation(expected));
});
