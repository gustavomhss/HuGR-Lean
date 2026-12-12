import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { admitTestReportJson, testReportShellReport } from "../src/cli/test-report-summary.js";
import { createTestReportSummary } from "../src/profiles/test-report-summary.js";
import { RawStore } from "../src/raw/index.js";

const capture = (id: string): string => readFileSync(new URL("../fixtures/test-reports/captures/" + id + ".stdout", import.meta.url), "utf8");
const commands = {
  vitest: "vitest run --reporter=json --config vitest.config.mjs",
  playwright: "playwright test --reporter=json --config playwright.config.cjs",
} as const;

test("Test report selector accepts only the two evidenced literal runner grammars", () => {
  for (const [family, command] of Object.entries(commands)) {
    assert.equal(admitTestReportJson(command.split(" ")), family, "evidenced argv should select its report family");
    assert.deepEqual(testReportShellReport(command)?.document, { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 }, "shared capture budget changed");
    for (const other of [" " + command, command + " ", command + "\n", command + " --watch", "npx " + command,
      command.replace("--reporter=json", "--reporter json"), command.replace("--config", "--config="),
      command.replace(family, "./node_modules/.bin/" + family), command.replace(" --config", "  --config"),
      command.replace("--reporter=json", "'--reporter=json'"), command + " > result.json", command + " | cat",
      command + "; true", command.replace("--config ", "--config ./"),
    ]) assert.equal(testReportShellReport(other), undefined, "unsupported command spelling must stay native");
  }
  for (const other of ["jest --runInBand --json --silent --config jest.config.cjs", "vitest run --reporter=json",
    "playwright test", "npm test -- --reporter=json", "vitest run --config vitest.config.mjs --reporter=json", "x".repeat(4097)]) {
    assert.equal(testReportShellReport(other), undefined, "unevidenced reporter command must stay native");
  }
});

test("Test report CLI saves complete verified raw before emitting the default recall footer", async t => {
  const saved: string[] = [], id = "c".repeat(32);
  t.mock.method(RawStore.prototype, "putVerified", async (source: string) => { saved.push(source); return id; });
  for (const family of ["vitest", "playwright"] as const) {
    const source = capture(family + "-retry-dense"), report = testReportShellReport(commands[family])!;
    const replacement = await report.reduce(source);
    assert.ok(replacement, "qualified source should publish a receipt-backed summary");
    assert.equal(saved.at(-1), source, "saved raw differs from complete original stdout");
    const digest = createHash("sha256").update(source).digest("hex");
    const footer = `# original ${Buffer.byteLength(source)} bytes SHA-256 ${digest}\n[full output: hugr-lean recall ${id}]\n`;
    assert.ok(replacement.endsWith(footer), "default raw footer must identify the complete original");
    assert.ok(Buffer.byteLength(replacement) < Buffer.byteLength(source), "published summary including footer must be smaller");
  }
  assert.equal(saved.length, 2, "each report should save its original once");
});

test("Test report CLI keeps sources native before storage when body plus footer is not smaller", async t => {
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("unexpected raw save"); });
  const report = testReportShellReport(commands.vitest)!;
  for (const source of ["{}", capture("vitest-failure"), capture("vitest-small")]) {
    assert.equal(await report.reduce(source), undefined, "unqualified report must remain native");
  }
  const small = capture("vitest-small");
  const probe = createTestReportSummary(small + " ".repeat(4096), "vitest");
  assert.ok(probe, "padding control must expose the fixed summary body size");
  const source = small + " ".repeat(probe.outputBytes - Buffer.byteLength(small) + 100);
  assert.ok(createTestReportSummary(source, "vitest"), "body-only boundary control must be smaller");
  assert.equal(await report.reduce(source), undefined, "footer must participate in the smaller-output decision");
  assert.equal(save.mock.callCount(), 0, "non-smaller reports must not create unused raw records");
});

test("Test report CLI refuses publication if verified raw storage fails or returns an invalid identifier", async t => {
  const source = capture("vitest-mixed"), report = testReportShellReport(commands.vitest)!;
  const save = t.mock.method(RawStore.prototype, "putVerified", async () => { throw new Error("save/readback failed"); });
  assert.equal(await report.reduce(source), undefined, "failed verified storage must leave original output native");
  save.mock.mockImplementation(async () => "not-a-raw-id");
  assert.equal(await report.reduce(source), undefined, "invalid receipt must leave original output native");
});
