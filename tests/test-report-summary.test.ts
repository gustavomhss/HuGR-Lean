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
  const relative = record.pointer.match(/(?:assertionResults|specs)\/[0-9]+$/u)![0];
  const suite = record.pointer.slice(0, -relative.length - 1);
  assert.ok(suiteSection(text, suite).includes("test record (original JSON, " + relative + "):\n" + record.raw), message);
}
function suiteSection(text: string, pointer: string): string {
  const start = text.indexOf("suite " + pointer + ":\n");
  assert.notEqual(start, -1, "record lost its original suite association");
  const end = text.indexOf("\nsuite ", start + 1);
  return text.slice(start, end < 0 ? undefined : end);
}
function arrays(source: string): string[] {
  const starts: number[] = [], found: string[] = [];
  for (const match of source.matchAll(/"(?:\\[\s\S]|[^"\\])*"|[\[\]]/gu)) {
    if (match[0] === "[") starts.push(match.index);
    else if (match[0] === "]") found.push(source.slice(starts.pop()!, match.index + 1));
  }
  return found;
}
function expectSkip(text: string, record: { pointer: string; raw: string; value: any }): void {
  const relative = record.pointer.match(/specs\/[0-9]+$/u)![0], suite = record.pointer.slice(0, -relative.length - 1);
  const section = suiteSection(text, suite), marker = "skipped test (original JSON values, " + relative + "):\n";
  const at = section.indexOf(marker);
  assert.notEqual(at, -1, "known skip lost its separate status or source association");
  const rendered = objects(section.slice(at + marker.length))[0]!;
  assert.deepEqual(rendered.value, record.value, "known skip lost a field or value");
  const lexemes = (value: string): string[] => value.match(/"(?:\\[\s\S]|[^"\\])*"|[^\s]/gu)!;
  assert.deepEqual(lexemes(rendered.raw), lexemes(record.raw), "skip scalar, key, order or container lexemes changed");
  for (const array of arrays(record.raw)) {
    const value = JSON.parse(array);
    if (value.some((item: any) => item && typeof item === "object" && Object.hasOwn(item, "type"))) {
      assert.ok(rendered.raw.includes(array), "original skip annotation or reason span changed");
    }
  }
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
      assert.equal(item.expected, "native", "historical published Jest disposition must remain pinned");
    }
  }
});

test("Test report archived summaries preserve every critical record and its source association", () => {
  const expected: Record<string, readonly [number, number, number]> = {
    "vitest-small": [5, 5, 0], "vitest-mixed": [100, 90, 10], "vitest-retry-dense": [64, 52, 12],
    "playwright-small": [5, 5, 0], "playwright-mixed": [100, 90, 10], "playwright-retry-dense": [64, 52, 12],
  };
  let retained = 0, vitestPrior = 0, playwrightRetries = 0;
  for (const item of manifest.cases) {
    if (item.family === "jest") continue;
    const source = read(item.stdout), family = item.family as TestReportFamily;
    if (!Object.hasOwn(expected, item.id)) {
      assert.equal(createTestReportSummary(source, family), undefined, "native control unexpectedly summarized");
      continue;
    }
    const view = summary(source, family), native = JSON.parse(source);
    assert.equal(view.inputBytes, Buffer.byteLength(source), "UTF-8 input size changed");
    assert.equal(view.outputBytes, Buffer.byteLength(view.text), "UTF-8 output size changed");
    assert.ok(view.outputBytes < view.inputBytes, "summary body must be smaller");
    const passes = new Map<string, number>();
    for (const record of records(source, family)) {
      const critical = family === "vitest" ? record.value.status !== "passed" || record.value.failureMessages.length > 0 :
        record.value.tests.some((value: any) => value.status !== "expected");
      if (critical) {
        if (family === "playwright" && record.value.tests[0].status === "skipped") expectSkip(view.text, record);
        else expectOriginal(view.text, record, "original critical test record span changed");
        retained++;
      } else {
        const group = record.pointer.replace(/\/[0-9]+$/u, "");
        passes.set(group, (passes.get(group) ?? 0) + 1);
      }
      if (family === "vitest" && record.value.status === "passed" && record.value.failureMessages.length) vitestPrior++;
      if (family === "playwright" && record.value.tests[0].status === "flaky") {
        playwrightRetries++;
        assert.deepEqual(record.value.tests[0].results.map((r: any) => r.status), ["failed", "passed"], "original retry result order changed");
        assert.deepEqual(record.value.tests[0].results.map((r: any) => r.retry), [0, 1], "original retry ordinals changed");
      }
    }
    for (const [group, count] of passes) {
      const at = group.lastIndexOf("/"), section = suiteSection(view.text, group.slice(0, at));
      assert.ok(section.split("\n").includes("reported passes " + group.slice(at + 1) + ": " + count), "grouped pass count or suite association changed");
    }
    assert.deepEqual([view.count, view.abbreviated, view.retained], expected[item.id], "new summary disposition differs from retained records");
    const metadata = objects(source).filter(({ value }) => family === "playwright" &&
      (Object.hasOwn(value, "ci") || Object.hasOwn(value, "unexpected") && Object.hasOwn(value, "expected")));
    for (const record of metadata) assert.ok(view.text.includes(record.raw), "original report metadata span changed");
    if (family === "vitest") {
      assert.ok(view.text.includes("Suites: total=" + native.numTotalTestSuites + "; passed=" + native.numPassedTestSuites +
        "; failed=" + native.numFailedTestSuites + "; pending=" + native.numPendingTestSuites), "Vitest suite totals must stay reporter-owned");
      if (item.id !== "vitest-small") assert.notEqual(native.numTotalTestSuites, native.testResults.length, "fixture must distinguish suite count from file count");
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

test("Test report known skips keep reasons and lexemes; ambiguous or diagnostic skips stay whole", () => {
  const source = capture("playwright-mixed"), original = records(source, "playwright").find(record => record.value.tests[0].status === "skipped")!;
  const annotated = original.raw.replace('"type": "skip"', '"type": "skip", "description": "original reason\\nline \\u96ea", "detail": { "huge": 9007199254740993, "scale": 1.00e+0, "minus": -0 }');
  const input = source.replace(original.raw, annotated), record = records(input, "playwright").find(record => record.pointer === original.pointer)!;
  expectSkip(summary(input, "playwright").text, record);
  const edits: ((spec: any) => void)[] = [
    s => { s.tests[0].results[0].errors = [{ message: "diagnostic in a skipped result" }]; },
    s => { s.tests[0].results[0].stdout = [{ text: "skip output" }]; },
    s => { s.tests[0].results[0].stderr = [{ text: "skip stderr" }]; },
    s => { s.tests[0].results[0].attachments = [{ name: "reason", path: "reason.txt" }]; },
    s => { s.tests[0].results[0].retry = 1; },
    s => { s.tests[0].results[0].future = { diagnostic: "unknown skip field" }; },
    s => { s.tests[0].future = "unknown test field"; },
    s => { s.future = "unknown spec field"; },
    s => { s.tests[0].results[0].annotations = { unknown: "unsupported annotation envelope" }; },
    s => { s.tests[0].expectedStatus = "passed"; },
  ];
  for (const edit of edits) {
    const spec = structuredClone(original.value); edit(spec);
    const changed = JSON.stringify(spec, null, 2), input = source.replace(original.raw, changed);
    expectOriginal(summary(input, "playwright").text, { pointer: original.pointer, raw: changed }, "diagnostic or unknown skip was compacted");
  }
});

test("Test report routine metadata omission never hides unknown nested or ill-typed content", () => {
  const vitest = JSON.parse(capture("vitest-mixed"));
  vitest.snapshot.future = { message: "snapshot diagnostic" };
  vitest.testResults[0].startTime = { message: "unusual timing" };
  vitest.testResults[0].message = "suite diagnostic";
  const vsource = JSON.stringify(vitest, null, 2), vview = summary(vsource, "vitest");
  for (const value of objects(vsource).filter(({ value }) => Object.hasOwn(value, "uncheckedKeysByFile") || value.message === "unusual timing")) {
    assert.ok(vview.text.includes(value.raw), "unknown snapshot or timing data was omitted");
  }
  assert.ok(vview.text.includes('"message":"suite diagnostic"'), "nonempty suite message was omitted");
  const playwright = JSON.parse(capture("playwright-mixed"));
  playwright.config.globalTimeout = { warning: "timeout shape" };
  playwright.config.testIgnore = [];
  playwright.config.reportSlowTests.diagnostic = "keep nested configuration fields";
  playwright.config.reporter[0].push({ warning: "reporter detail" });
  playwright.config.projects[0].globalTimeout = 99;
  playwright.config.projects[0].timeout = { warning: "project timeout shape" };
  playwright.config.projects[0].metadata.detail = "project metadata diagnostic";
  const psource = JSON.stringify(playwright, null, 2), pview = summary(psource, "playwright");
  for (const value of objects(psource).filter(({ value }) => value.warning || value.diagnostic || value.detail)) {
    assert.ok(pview.text.includes(value.raw), "unknown nested configuration object changed");
  }
  assert.ok(pview.text.includes('"testIgnore":[]'), "project-only field was mistaken for routine global config");
  assert.ok(pview.text.includes('"globalTimeout":99'), "global-only field was mistaken for routine project config");
  const field = '"future\\u202e": { "text": "config\\nmessage", "huge": 9007199254740993, "scale": 1.00e+0, "zero": -0 }';
  const escaped = psource.replace('"config": {', '"config": { ' + field + ',');
  const escapedView = summary(escaped, "playwright");
  assert.ok(escapedView.text.includes(field.replace(": ", ":")), "unknown config key/value lexemes changed");
});

test("Test report unknown envelope and suite fields keep original quoted keys and values", () => {
  for (const family of ["vitest", "playwright"] as const) {
    const source = capture(family + "-mixed");
    const field = '"future\\u202e": { "message": "diag\\r\\nline", "n": 9e999, "id": 9007199254740993, "zero": -0 }';
    const input = source.replace(/\{/, "{ " + field + ",");
    const view = summary(input, family);
    assert.ok(view.text.includes('"future\\u202e":' + field.slice(field.indexOf(": ") + 2)), "unknown report key or value span changed");
    assert.ok(!view.text.includes("\u202e"), "escaped report key was decoded into terminal control");
    const native = JSON.parse(source);
    const suite = family === "vitest" ? native.testResults[0] : native.suites[0];
    suite.future = { original: "suite diagnostic" };
    const suiteSource = JSON.stringify(native, null, 2), suiteView = summary(suiteSource, family);
    const raw = objects(suiteSource).find(({ value }) => value.original === "suite diagnostic")!.raw;
    assert.ok(suiteSection(suiteView.text, "/" + (family === "vitest" ? "testResults/0" : "suites/0")).includes('"future":' + raw), "unknown suite value lost its association");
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
  assert.ok(summary(capture("vitest-small"), "vitest").outputBytes < Buffer.byteLength(capture("vitest-small")), "counting silent passes should also improve the original small source");
  for (const family of ["vitest", "playwright"] as const) {
    const source = capture(family + "-mixed");
    const duplicate = source.replace(/"status"\s*:\s*"passed"/u, '"status":"passed","statu\\u0073":"passed"');
    assert.notEqual(duplicate, source, "duplicate-key control must modify a record");
    assert.equal(createTestReportSummary(duplicate, family), undefined, "decoded duplicate key inside a success must remain native");
  }
});
