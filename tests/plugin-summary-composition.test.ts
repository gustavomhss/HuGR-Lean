import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { filter } from "../src/core/engine.js";
import { defaultSummarizeOptions, recoveryLine, summarize } from "../src/core/summarize.js";
import { createAfterHook, createRecallTool } from "../src/opencode/index.js";
import { RawStore } from "../src/raw/index.js";
import type { FilterResult } from "../src/types.js";

const bytes = (text: string) => Buffer.byteLength(text, "utf8");
const id = "e".repeat(32);
const metadata = { exit: 0, truncated: false };
const input = (command: string) => ({ tool: "bash", args: { command } });
const fixture = (name: string) => readFileSync(new URL(`../fixtures/profiles/tsc/direct-build-initial/${name}`, import.meta.url), "utf8");
function recorder() {
  const saved: string[] = [];
  return { saved, raw: { putVerified: async (text: string) => { saved.push(text); return id; } } };
}
function compilerResult(output: string, command: string, expected: string) {
  const result = filter({ source: "shell", command, output, presentation: "unknown",
    termination: { kind: "exited", code: 0 }, completeness: "complete" });
  assert.ok(result.status === "reduced");
  assert.equal(result.profile, "tsc");
  assert.equal(result.replacement, expected);
  return result;
}

test("native TypeScript evidence stays complete when a recall receipt would eliminate the saving", async () => {
  const original = fixture("native.txt"), expected = fixture("independent.expected.txt");
  const command = "tsc -b refs --verbose --pretty false";
  compilerResult(original, command, expected);
  const summarizeOptions = { shellThresholdBytes: 128, headBytes: 64, tailBytes: 64, errorBytes: 0 };
  const evidence = "Project 'refs/lib/tsconfig.json' is out of date because output file 'refs/lib/out/tsconfig.tsbuildinfo' does not exist";
  const recut = summarize({ tool: "bash", output: expected, metadata }, summarizeOptions);
  assert.ok(recut.status === "summarized");
  assert.ok(!recut.replacement.includes(evidence), "the prior second cut must exercise the evidence loss");
  assert.ok(bytes(expected + recoveryLine(id)) >= bytes(original));
  for (const [options, recoverable] of [[{}, true], [{ raw: false }, false]] as const) {
    const { saved, raw } = recorder(), output = { output: original, metadata };
    await createAfterHook({ mode: "summarize", ...options, summarize: summarizeOptions }, { raw })(input(command), output);
    assert.equal(output.output, original);
    assert.ok(output.output.includes(evidence));
    assert.deepEqual(saved, recoverable ? [original] : []);
  }
});

test("a native profile with no lossy-summary trigger stores its full source before publishing the profile", async () => {
  const original = fixture("native.txt"), expected = fixture("independent.expected.txt");
  assert.equal(summarize({ tool: "bash", output: expected, metadata }).status, "rewritten");
  for (const options of [{}, { raw: {} }]) {
    const { saved, raw } = recorder(), output = { output: original, metadata };
    await createAfterHook({ mode: "summarize", ...options }, { raw })(input("tsc -b refs --verbose --pretty false"), output);
    assert.equal(output.output, expected, "generic display cleanup must not rewrite an accepted profile");
    assert.deepEqual(saved, [original]);
  }
});

// Expanded grammar control, not a new native capture: every project event is required by tsc.
const projects = Array.from({ length: 50 }, (_, index) => `refs/package_${index}/tsconfig.json`);
const stamp = "3:54:26 PM - ";
const header = `${stamp}Projects in this build: \n${[...projects, "refs/tsconfig.json"].map(path => `    * ${path}\n`).join("")}\n`;
const projectBodies = projects.flatMap(path => [
  `Project '${path}' is being forcibly rebuilt`, `Building project '${path}'...`,
]);
const largeOriginal = header + projectBodies.map(body => `${stamp}${body}\n\n`).join("");
const largeExpected = header + projectBodies.map(body => `${body}\n\n`).join("");
const largeCommand = "tsc -b refs --verbose --pretty false --force";

test("accepted build presentation above default budgets remains complete with original recovery and one save", async (t) => {
  const result = compilerResult(largeOriginal, largeCommand, largeExpected);
  assert.ok(result.outputBytes > defaultSummarizeOptions.shellThresholdBytes);
  assert.ok(result.inputBytes - result.outputBytes >= 1024);
  assert.ok((result.inputBytes - result.outputBytes) / result.inputBytes >= 0.1);
  const evidence = "Project 'refs/package_25/tsconfig.json' is being forcibly rebuilt";
  const recut = summarize({ tool: "bash", output: largeExpected, metadata });
  assert.ok(recut.status === "summarized");
  assert.ok(!recut.replacement.includes(evidence));
  for (const [options, shouldSave] of [[{}, true], [{ raw: false }, false], [{ raw: {} }, true]] as const) {
    const { saved, raw } = recorder(), output = { output: largeOriginal, metadata };
    await createAfterHook({ mode: "summarize", ...options }, { raw })(input(largeCommand), output);
    if (!shouldSave) {
      assert.equal(output.output, largeOriginal);
      assert.deepEqual(saved, []);
      continue;
    }
    assert.equal(output.output, largeExpected + recoveryLine(id));
    for (const body of projectBodies) assert.ok(output.output.includes(`${body}\n\n`), body);
    assert.deepEqual(saved, shouldSave ? [largeOriginal] : []);
    assert.ok(bytes(output.output) < bytes(largeOriginal));
  }
  t.diagnostic(`Required build presentation and receipt: ${result.inputBytes} -> ${bytes(largeExpected + recoveryLine(id))} UTF-8 bytes; all 100 project event bodies retained`);
});

test("a profile below the configured summary threshold also verifies the original", async () => {
  const summarizeOptions = { shellThresholdBytes: 64 * 1024 };
  assert.equal(summarize({ tool: "bash", output: largeExpected, metadata }, summarizeOptions).status, "unchanged");
  for (const [options, shouldSave] of [[{}, true], [{ raw: {} }, true]] as const) {
    const { saved, raw } = recorder(), output = { output: largeOriginal, metadata };
    await createAfterHook({ mode: "summarize", ...options, summarize: summarizeOptions }, { raw })(input(largeCommand), output);
    assert.equal(output.output, largeExpected);
    assert.deepEqual(saved, shouldSave ? [largeOriginal] : []);
  }
});

test("the production build profile keeps every event while real recall restores the original bytes", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "hugr-lean-profile-recall-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const store = new RawStore({ directory }), output = { output: largeOriginal, metadata };
  await createAfterHook({ mode: "summarize" }, { raw: store })(input(largeCommand), output);
  const storedId = /\n\[full output: hugr-lean recall ([a-f0-9]{32})\]$/.exec(output.output)?.[1];
  assert.ok(storedId);
  assert.equal(output.output, largeExpected + recoveryLine(storedId));
  const original = await createRecallTool(store).execute({ id: storedId, lines: "" });
  assert.equal(original, largeOriginal);
  assert.ok(Buffer.from(original, "utf8").equals(Buffer.from(largeOriginal, "utf8")));
});

test("required profile raw-save failure and concurrent host replacement retain their existing behavior", async () => {
  for (const options of [{}, { raw: {} }]) {
    const failed = { output: largeOriginal, metadata };
    await createAfterHook({ mode: "summarize", ...options }, { raw: { putVerified: async () => { throw new Error("full store"); } } })(input(largeCommand), failed);
    assert.equal(failed.output, largeOriginal);
    const changed = { output: largeOriginal, metadata };
    await createAfterHook({ mode: "summarize", ...options }, { raw: { putVerified: async text => {
      assert.equal(text, largeOriginal); changed.output = "host replacement"; return id;
    } } })(input(largeCommand), changed);
    assert.equal(changed.output, "host replacement");
  }
});

const fallbackOriginal = Array.from({ length: 200 }, (_, index) => `step ${index}: café ${"payload ".repeat(8)}`).join("\n");
const fallbackReplacement = fallbackOriginal.slice(0, -200);
const candidate = { status: "reduced" as const, profile: "controlled", reason: "controlled",
  replacement: fallbackReplacement, inputBytes: bytes(fallbackOriginal), outputBytes: bytes(fallbackReplacement) };

test("profile plus actual receipt must be strictly smaller in UTF-8 at both sides of equality", async () => {
  const receiptBytes = bytes(recoveryLine(id));
  for (const difference of [-1, 0, 1]) {
    const paddingBytes = receiptBytes + difference;
    const original = fallbackOriginal + "é".repeat(Math.floor(paddingBytes / 2)) + "x".repeat(paddingBytes % 2);
    const result: FilterResult = { ...candidate, replacement: fallbackOriginal,
      inputBytes: bytes(original), outputBytes: bytes(fallbackOriginal) };
    const { saved, raw } = recorder(), output = { output: original, metadata };
    await createAfterHook({ mode: "summarize" }, { raw, filter: () => result })(input("make"), output);
    const recovered = fallbackOriginal + recoveryLine(id);
    assert.equal(bytes(original) - bytes(recovered), difference);
    assert.equal(output.output, difference > 0 ? recovered : original);
    assert.deepEqual(saved, [original]);
  }
});

test("invalid reductions and declined results still reach generic summary with exact original recovery", async () => {
  const expected = summarize({ tool: "bash", output: fallbackOriginal, metadata });
  assert.ok(expected.status === "summarized");
  const cases: FilterResult[] = [
    { ...candidate, inputBytes: candidate.inputBytes + 1 },
    { ...candidate, outputBytes: fallbackReplacement.length }, // UTF-16 is not a UTF-8 metric.
    { ...candidate, profile: "" },
    { ...candidate, replacement: "", outputBytes: 0 },
    { ...candidate, replacement: fallbackOriginal, outputBytes: bytes(fallbackOriginal) },
    { ...candidate, status: "normalized", outputBytes: candidate.outputBytes + 1 },
    { status: "passthrough", reason: "unsupported_output", inputBytes: candidate.inputBytes, outputBytes: candidate.inputBytes },
    { status: "passthrough", reason: "not_smaller", inputBytes: candidate.inputBytes, outputBytes: candidate.inputBytes },
    { status: "failed_open", reason: "invalid_reduction", inputBytes: candidate.inputBytes, outputBytes: candidate.inputBytes },
  ];
  for (const result of cases) {
    const { saved, raw } = recorder(), output = { output: fallbackOriginal, metadata };
    await createAfterHook({ mode: "summarize" }, { raw, filter: () => result })(input("make"), output);
    assert.equal(output.output, expected.replacement + recoveryLine(id), JSON.stringify(result));
    assert.deepEqual(saved, [fallbackOriginal]);
  }
});

test("normalization alone remains eligible for summary while raw false keeps the exact original", async () => {
  const original = `\x1b[32m${fallbackOriginal}\x1b[0m`;
  const normalized: FilterResult = { status: "normalized", reason: "safe_presentation",
    replacement: fallbackOriginal, inputBytes: bytes(original), outputBytes: bytes(fallbackOriginal) };
  const expected = summarize({ tool: "bash", output: fallbackOriginal, metadata });
  assert.ok(expected.status === "summarized");
  for (const [options, shouldSummarize] of [[{}, true], [{ raw: false }, false]] as const) {
    const { saved, raw } = recorder(), output = { output: original, metadata };
    await createAfterHook({ mode: "summarize", ...options }, { raw, filter: () => normalized })(input("make"), output);
    assert.equal(output.output, shouldSummarize ? expected.replacement + recoveryLine(id) : original);
    assert.deepEqual(saved, shouldSummarize ? [original] : []);
  }
  const failed = { output: original, metadata };
  await createAfterHook({ mode: "summarize" }, { filter: () => normalized, raw: { putVerified: async () => { throw new Error("full store"); } } })(input("make"), failed);
  assert.equal(failed.output, original, "save failure also preserves the original terminal formatting");
});

test("unrecognized shell still uses fallback and a declined structured binding never enters it", async () => {
  const { saved, raw } = recorder(), output = { output: fallbackOriginal, metadata };
  await createAfterHook({ mode: "summarize" }, { raw })(input("make"), output);
  assert.ok(output.output.includes("lines omitted"));
  assert.ok(output.output.endsWith(recoveryLine(id)));
  assert.deepEqual(saved, [fallbackOriginal]);

  const structured = { output: fallbackOriginal, metadata }, record = recorder();
  await createAfterHook({ mode: "summarize", structuredTools: [{ tool: "webfetch", format: "json" }], summarize: { webfetchCapBytes: 64 } }, { raw: record.raw })(
    { tool: "webfetch", args: { url: "https://example.invalid" } }, structured);
  assert.equal(structured.output, fallbackOriginal);
  assert.deepEqual(record.saved, []);
});
