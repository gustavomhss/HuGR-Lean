import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createJestJsonSummary } from "../src/profiles/jest-json-summary.js";
import { admitTestReportJson, testReportShellReport } from "../src/cli/test-report-summary.js";
import { RawStore } from "../src/raw/index.js";
const { verifyJestReportSource } = await import(new URL("../scripts/readable-reports-source-oracle.mjs", import.meta.url).href);
const capture = (id: string): string => readFileSync(new URL("../fixtures/test-reports/captures/jest-" + id + ".stdout", import.meta.url), "utf8");
const command = "jest --runInBand --json --silent --config jest.config.cjs";

test("Jest keeps archived retry, skip, and unknown source records byte exact in their original suites", () => {
  for (const [id, counts] of [["small", [5, 5, 0]], ["mixed", [100, 90, 10]], ["retry-dense", [64, 52, 12]]] as const) {
    const source = capture(id), view = createJestJsonSummary(source);
    assert.ok(view); assert.deepEqual([view.count, view.abbreviated, view.retained], counts);
    const proof = verifyJestReportSource(source, view.text);
    assert.equal(proof.retryRecords, id === "retry-dense" ? 8 : 0);
  }
  const source = JSON.parse(capture("mixed"));
  const record = source.testResults[0].assertionResults.find((row: any) => row.status === "passed");
  record.retryReasons = ["first invocation failed\nexact detail"];
  record.futureDiagnostic = { text: "warning\nexact", value: 123 };
  const changed = JSON.stringify(source, null, 2).replace('"value": 123', '"value": 1.23e2');
  const view = createJestJsonSummary(changed)!;
  assert.equal(view.retained, 11); verifyJestReportSource(changed, view.text);
  assert.ok(view.text.includes('"value": 1.23e2'), "Jest unknown original lexeme changed");
});

test("Jest retains non-silent pass records even if their final status is passed", () => {
  for (const [key, value] of [["invocations", 2], ["retryReasons", ["first attempt failed\noriginal"]],
    ["failureDetails", [{ diagnostic: "prior failure" }]], ["failureMessages", ["prior failure"]], ["failing", true]] as const) {
    const raw = JSON.parse(capture("mixed"));
    const row = raw.testResults[0].assertionResults.find((record: any) => record.status === "passed");
    row[key] = value;
    const source = JSON.stringify(raw), view = createJestJsonSummary(source);
    assert.ok(view);
    assert.equal(view.retained, 11, "non-silent pass was grouped: " + key);
    assert.ok(view.text.includes(JSON.stringify(row)), "non-silent original record changed: " + key);
  }
});

test("Jest exact report parser refuses failure, invalid counts, duplicate keys and incomplete or unknown status", () => {
  assert.equal(createJestJsonSummary(capture("failure")), undefined);
  const source = capture("mixed");
  for (const bad of [source.slice(0, -10), source.replace('"success":true', '"success":true, "success":true'),
    source.replace('"numPassedTests":90', '"numPassedTests":91'), source.replace('"status":"passed"', '"status":"unknown"'),
    source.replace('"wasInterrupted":false', '"wasInterrupted":true'), source + '\nnot JSON']) {
    assert.ok(bad !== source, "negative mutation must change its source");
    assert.equal(createJestJsonSummary(bad), undefined);
  }
});

test("Jest route inherits native stderr only for the exact historical command and saves verified stdout", async t => {
  assert.equal(admitTestReportJson(command.split(" ")), "jest");
  const report = testReportShellReport(command)!;
  assert.equal(report.document?.stderr, "inherit");
  assert.equal(testReportShellReport("vitest run --reporter=json --config vitest.config.mjs")!.document?.stderr, undefined);
  assert.equal(testReportShellReport("playwright test --reporter=json --config playwright.config.cjs")!.document?.stderr, undefined);
  for (const other of [command + " --watch", command.replace("--silent ", ""), "npx " + command, " " + command,
    command.replace("--json", "'--json'"), command + " | cat", command + " 2>&1"])
    assert.equal(testReportShellReport(other), undefined);
  const source = capture("retry-dense"), saves: string[] = [];
  const save = t.mock.method(RawStore.prototype, "putVerified", async (value: string) => { saves.push(value); return "a".repeat(32); });
  const view = await report.reduce(source);
  assert.ok(view); assert.deepEqual(saves, [source]); verifyJestReportSource(source, view);
  save.mock.mockImplementation(async () => { throw new Error("unavailable"); });
  assert.equal(await report.reduce(source), undefined);
});
