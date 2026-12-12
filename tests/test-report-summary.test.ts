import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createTestReportSummary, type TestReportFamily } from "../src/profiles/test-report-summary.js";

const directory = new URL("../fixtures/test-reports/", import.meta.url);
const read = (name: string): string => readFileSync(new URL(name, directory), "utf8");
const manifest = JSON.parse(read("manifest.json"));
const sha = (text: string): string => createHash("sha256").update(text).digest("hex");
const capture = (id: string): string => read("captures/" + id + ".stdout");

// Independent source oracle: skip JSON string tokens, pair original braces,
// and use the platform JSON parser for identity. No production parser/projection.
function objects(source: string): { raw: string; value: any; offset: number }[] {
  const stack: number[] = [], found: { raw: string; value: any; offset: number }[] = [];
  for (const match of source.matchAll(/"(?:\\[\s\S]|[^"\\])*"|[{}]/gu)) {
    if (match[0] === "{") stack.push(match.index);
    else if (match[0] === "}") {
      const offset = stack.pop()!;
      const raw = source.slice(offset, match.index + 1);
      found.push({ raw, value: JSON.parse(raw), offset });
    }
  }
  assert.equal(stack.length, 0, "independent source brackets were not balanced");
  return found.sort((a, b) => a.offset - b.offset);
}
function records(source: string, family: TestReportFamily): { raw: string; value: any; pointer: string }[] {
  const native = JSON.parse(source), all = objects(source);
  const expected: { value: any; pointer: string }[] = [];
  if (family === "vitest") {
    native.testResults.forEach((suite: any, i: number) => suite.assertionResults.forEach((value: any, j: number) =>
      expected.push({ value, pointer: `/testResults/${i}/assertionResults/${j}` })));
  } else {
    function visit(suite: any, path: string): void {
      suite.specs.forEach((value: any, i: number) => expected.push({ value, pointer: path + "/specs/" + i }));
      suite.suites?.forEach((child: any, i: number) => visit(child, path + "/suites/" + i));
    }
    native.suites.forEach((suite: any, i: number) => visit(suite, "/suites/" + i));
  }
  const original = all.filter(({ value }) => family === "vitest" ? Object.hasOwn(value, "fullName") : Object.hasOwn(value, "tests") && Object.hasOwn(value, "id"));
  assert.equal(original.length, expected.length, "independent source record count changed");
  return expected.map(({ value, pointer }, i) => {
    assert.deepEqual(original[i]!.value, value, "independent source order or record identity changed");
    return { raw: original[i]!.raw, value, pointer };
  });
}
function expectOriginal(text: string, record: { pointer: string; raw: string }, message: string): void {
  assert.ok(text.includes("test record (original JSON, " + record.pointer + "):\n" + record.raw), message);
}
function summary(source: string, family: TestReportFamily): NonNullable<ReturnType<typeof createTestReportSummary>> {
  const view = createTestReportSummary(source, family);
  assert.ok(view, "qualified test report unexpectedly stayed native");
  return view;
}

test("Test report fixtures retain all 12 original capture receipts and 24 streams", () => {
  assert.equal(manifest.source.commit, "cc15cd65dddce92e35d68240273332b06010d893", "capture source commit drift");
  assert.equal(manifest.source.artifact, 16240893953, "capture artifact drift");
  assert.equal(manifest.source.artifactSha256, "f18425e589e721c53ade29891ef8427c78cb5fb83d00a4dead08e72501f85926", "archive hash drift");
  const receipt = read(manifest.source.reportFile), report = JSON.parse(receipt);
  assert.equal(sha(receipt), manifest.source.reportSha256, "original capture report changed");
  assert.equal(report.candidate, manifest.source.commit, "receipt candidate differs from fixture lineage");
  assert.equal(manifest.cases.length, 12, "retained case count changed");
  for (const [index, item] of manifest.cases.entries()) {
    const original = report.captures[index];
    assert.equal(item.id, original.id, "source receipt ordering changed");
    assert.deepEqual(item.argv, [item.family, ...original.argv], "literal replay arguments differ from producer argv");
    assert.equal(item.command, item.argv.join(" "), "literal replay command changed");
    assert.equal(item.status, original.exit, "original native exit changed");
    assert.equal(item.producer.invocations, 1, "original producer invocation count changed");
    for (const stream of ["stdout", "stderr"]) {
      const source = read(item[stream]);
      assert.equal(Buffer.byteLength(source), item[stream + "Bytes"], "retained stream byte count changed");
      assert.equal(sha(source), item[stream + "Sha256"], "retained stream hash changed");
      assert.equal(sha(source), original[stream === "stdout" ? "originalSha" : "stderrSha"], "stream differs from original receipt");
    }
    if (item.family === "jest") {
      assert.ok(item.stderrBytes > 0, "archived Jest stderr must remain present");
      assert.equal(item.expected, "native", "Jest transport must remain native");
    }
  }
});

test("Test report archived summaries preserve every critical record and its source association", () => {
  const expected: Record<string, readonly [number, number, number]> = {
    "vitest-mixed": [100, 90, 10], "vitest-retry-dense": [64, 52, 12],
    "playwright-small": [5, 5, 0], "playwright-mixed": [100, 90, 10], "playwright-retry-dense": [64, 52, 12],
  };
  let retained = 0, vitestPrior = 0, playwrightRetries = 0;
  for (const item of manifest.cases) {
    if (item.family === "jest") continue;
    const source = read(item.stdout), family = item.family as TestReportFamily;
    if (item.expected === "native") {
      assert.equal(createTestReportSummary(source, family), undefined, "native control unexpectedly summarized");
      continue;
    }
    const view = summary(source, family), native = JSON.parse(source);
    assert.equal(view.inputBytes, Buffer.byteLength(source), "UTF-8 input size changed");
    assert.equal(view.outputBytes, Buffer.byteLength(view.text), "UTF-8 output size changed");
    assert.ok(view.outputBytes < view.inputBytes, "summary must be smaller without a percentage gate");
    for (const record of records(source, family)) {
      const critical = family === "vitest" ? record.value.status !== "passed" || record.value.failureMessages.length > 0 :
        record.value.tests.some((value: any) => value.status !== "expected");
      if (critical) {
        expectOriginal(view.text, record, "original critical test record span changed");
        retained++;
      } else {
        assert.ok(view.text.includes("reported pass (source " + record.pointer + "): "), "abbreviated record lost its source association");
        assert.ok(view.text.includes(JSON.stringify(family === "vitest" ? record.value.fullName : record.value.title)), "abbreviated record identity changed");
      }
      if (family === "vitest" && record.value.status === "passed" && record.value.failureMessages.length) vitestPrior++;
      if (family === "playwright" && record.value.tests[0].status === "flaky") {
        playwrightRetries++;
        assert.deepEqual(record.value.tests[0].results.map((r: any) => r.status), ["failed", "passed"], "original retry result order changed");
        assert.deepEqual(record.value.tests[0].results.map((r: any) => r.retry), [0, 1], "original retry ordinals changed");
      }
    }
    assert.deepEqual([view.count, view.abbreviated, view.retained], expected[item.id], "new summary disposition differs from retained records");
    const metadata = objects(source).filter(({ value }) => family === "vitest" ? Object.hasOwn(value, "uncheckedKeysByFile") :
      Object.hasOwn(value, "configFile") || Object.hasOwn(value, "unexpected") && Object.hasOwn(value, "expected"));
    for (const record of metadata) assert.ok(view.text.includes(record.raw), "original report metadata span changed");
    if (family === "vitest") {
      assert.ok(view.text.includes('report field "numTotalTestSuites" (original JSON value, /):\n' + native.numTotalTestSuites), "Vitest suite total must stay reporter-owned");
      assert.notEqual(native.numTotalTestSuites, native.testResults.length, "fixture must distinguish suite count from file count");
    }
  }
  assert.equal(retained, 44, "retained diagnostic and skip record count changed");
  assert.equal(vitestPrior, 8, "passed Vitest records lost prior failures");
  assert.equal(playwrightRetries, 8, "Playwright flaky records lost retries");
});

test("Test report critical records retain complete source spans", () => {
  for (const family of ["vitest", "playwright"] as const) {
    const source = capture(family + "-retry-dense").replace(/\n/gu, "\r\n");
    const record = records(source, family).find(({ value }) => family === "vitest" ? value.failureMessages.length > 0 : value.tests[0].status === "flaky")!;
    const raw = record.raw.slice(0, -1) + ',\r\n"failure\\u0044etail": { "text": "snow \\u96ea / \\/ / \\u202e", "huge": 9007199254740993, "minus": -0, "scale": 1.00e+0 }\r\n}';
    const input = source.replace(record.raw, raw), view = summary(input, family);
    expectOriginal(view.text, { ...record, raw }, "original diagnostic source span changed");
    assert.ok(!view.text.includes("\u202e"), "escaped diagnostic control must not be decoded into the terminal");
  }
});

test("Test report Vitest passed records with retries, logs or unknown material remain complete", () => {
  const edits: ((assertion: any) => void)[] = [
    a => { a.failureMessages = ["previous attempt failed\noriginal stack"]; },
    a => { a.meta = { diagnostic: "original meta" }; },
    a => { a.invocations = 2; a.retryReasons = ["first attempt failed"]; },
    a => { a.logs = [{ content: "stdout diagnostic" }]; },
    a => { a.duration = -0; },
    a => { delete a.duration; },
    a => { a.fullName = "independent reported identity"; },
  ];
  for (const edit of edits) {
    const native = JSON.parse(capture("vitest-mixed"));
    edit(native.testResults[0].assertionResults[0]);
    let source = JSON.stringify(native, null, 2);
    if (Object.is(native.testResults[0].assertionResults[0].duration, -0)) source = source.replace('"duration": 0', '"duration": -0');
    const record = records(source, "vitest")[0]!, view = summary(source, "vitest");
    expectOriginal(view.text, record, "Vitest non-silent passed record was abbreviated");
  }
  const native = JSON.parse(capture("vitest-mixed"));
  native.testResults[0].assertionResults[0].status = "todo";
  native.numPassedTests--; native.numTodoTests++;
  const source = JSON.stringify(native, null, 2);
  expectOriginal(summary(source, "vitest").text, records(source, "vitest")[0]!, "Vitest todo record was omitted");
});

test("Test report Playwright attempts, output, annotations and attachments stay literal", () => {
  const edits: ((spec: any) => void)[] = [
    s => { s.tests[0].results[0].stdout = [{ text: "warning from successful test" }]; },
    s => { s.tests[0].results[0].stderr = [{ text: "diagnostic from successful test" }]; },
    s => { s.tests[0].results[0].attachments = [{ name: "trace", path: "trace.zip", contentType: "application/zip" }]; },
    s => { s.tests[0].annotations = [{ type: "issue", description: "known issue" }]; },
    s => { s.tests[0].results[0].annotations = [{ type: "slow" }]; },
    s => { s.tests[0].results[0].error = { message: "unusual reporter diagnostic" }; },
    s => { s.tests[0].results[0].retry = 1; },
    s => { s.tests[0].results.unshift({ ...s.tests[0].results[0], status: "failed", errors: [{ message: "first attempt" }] }); },
    s => { s.tests[0].expectedStatus = "failed"; },
    s => { s.tags = ["@investigate"]; },
    s => { s.futureDiagnostic = { value: "unknown material" }; },
  ];
  for (const edit of edits) {
    const native = JSON.parse(capture("playwright-mixed"));
    edit(native.suites[0].suites[0].suites[0].specs[0]);
    const source = JSON.stringify(native, null, 2), view = summary(source, "playwright");
    expectOriginal(view.text, records(source, "playwright")[0]!, "Playwright non-silent record was abbreviated");
  }
});

test("Test report unknown envelope and suite fields keep original quoted keys and values", () => {
  for (const family of ["vitest", "playwright"] as const) {
    const source = capture(family + "-mixed");
    const field = '"future\\u202e": { "message": "diag\\r\\nline", "n": 9e999, "id": 9007199254740993, "zero": -0 }';
    const input = source.replace(/\{/, "{ " + field + ",");
    const view = summary(input, family);
    assert.ok(view.text.includes('report field "future\\u202e" (original JSON value, /):\n' + field.slice(field.indexOf(": ") + 2)), "unknown report value span changed");
    assert.ok(!view.text.includes("\u202e"), "escaped report key was decoded into terminal control");
    const native = JSON.parse(source);
    const suite = family === "vitest" ? native.testResults[0] : native.suites[0];
    suite.future = { original: "suite diagnostic" };
    const suiteSource = JSON.stringify(native, null, 2), suiteView = summary(suiteSource, family);
    const raw = objects(suiteSource).find(({ value }) => value.original === "suite diagnostic")!.raw;
    assert.ok(suiteView.text.includes('suite field "future" (original JSON value, /' + (family === "vitest" ? "testResults/0" : "suites/0") + "):\n" + raw), "unknown suite value lost its association");
  }
});

test("Test report malformed, ambiguous, inconsistent or oversized sources stay native", () => {
  for (const family of ["vitest", "playwright"] as const) {
    const source = capture(family + "-mixed");
    const count = family === "vitest" ? '"numTotalTests":100' : '"expected": 90';
    for (const invalid of ["", "[]", "{}", source.slice(0, -2), source + "diagnostic", "\ufeff" + source,
      source.replace(/\{/, '{"a":1,"\\u0061":2,'), source + "\u202e", " ".repeat(1024 * 1024 + 1),
      source.replace(count, count.replace(/(?:100|90)$/u, "-0")),
      source.replace(count, count.replace(/(?:100|90)$/u, "1e2")),
      source.replace(count, count.replace(/(?:100|90)$/u, "9007199254740993")),
      source.replace(count, count.replace(/(?:100|90)$/u, "99")),
      '{"p":"' + "雪".repeat(350000) + '"}', '{"nested":' + "[".repeat(65) + "0" + "]".repeat(65) + "}",
    ]) assert.equal(createTestReportSummary(invalid, family), undefined, "unsupported test-report input must remain native");
    assert.equal(createTestReportSummary(capture(family + "-failure"), family), undefined, "permanent failure must remain native");
  }
  const vitest = JSON.parse(capture("vitest-mixed"));
  vitest.testResults[0].assertionResults[0].status = "pending";
  assert.equal(createTestReportSummary(JSON.stringify(vitest), "vitest"), undefined, "unevidenced assertion status must remain native");
  const playwright = JSON.parse(capture("playwright-mixed"));
  playwright.errors = [{ message: "worker interrupted" }];
  assert.equal(createTestReportSummary(JSON.stringify(playwright), "playwright"), undefined, "global reporter failure must remain native");
});

test("Test report only abbreviates recognized records and returns a smaller body", () => {
  const native = JSON.parse(capture("vitest-mixed"));
  for (const suite of native.testResults) for (const record of suite.assertionResults) record.extra = "retain me";
  assert.equal(createTestReportSummary(JSON.stringify(native), "vitest"), undefined, "all-original records do not authorize a summary");
  assert.equal(createTestReportSummary(capture("vitest-small"), "vitest"), undefined, "small report must remain native when the body grows");
  for (const family of ["vitest", "playwright"] as const) {
    const source = capture(family + "-mixed");
    const duplicate = source.replace(/"status"\s*:\s*"passed"/u, '"status":"passed","statu\\u0073":"passed"');
    assert.notEqual(duplicate, source, "duplicate-key control must modify a record");
    assert.equal(createTestReportSummary(duplicate, family), undefined, "decoded duplicate key inside a success must remain native");
  }
});
