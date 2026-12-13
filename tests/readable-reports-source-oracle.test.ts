import assert from "node:assert/strict";
import test from "node:test";
const { verifyIacEventSource, verifyTestReportSource } = await import(new URL("../scripts/readable-reports-source-oracle.mjs", import.meta.url).href);

// Handwritten source/display pairs specify the public format independently of
// the production parser and renderer. No producer commands or model calls run.
const stamp = "2026-12-13T01:02:03.004Z";
function iacPair(mixedProviderLexemes = false) {
  const common = { "@level": "info", "@module": "terraform.ui", "@timestamp": stamp };
  const resource = (name: string) => ({ addr: "terraform_data." + name, module: "", resource: "terraform_data." + name,
    implied_provider: "terraform", resource_type: "terraform_data", resource_name: name, resource_key: null });
  const events = [
    { ...common, "@message": "Terraform 1.11.4", terraform: "1.11.4", ui: "1.2", type: "version" },
    { ...common, "@message": "terraform_data.a: Plan to create", change: { resource: resource("a"), action: "create" }, type: "planned_change" },
    { ...common, "@level": "warn", "@message": "Original warning", type: "diagnostic", diagnostic: { detail: "exact\nwarning \"quoted\"", unknown: 17 } },
    { ...common, "@message": "terraform_data.b: Plan to replace", change: { resource: resource("b"), action: "replace", reason: "tainted" }, type: "planned_change" },
    { ...common, "@message": "Plan: 2 to add, 0 to change, 1 to destroy.", changes: { add: 2, change: 0, remove: 1, import: 0, operation: "plan" }, type: "change_summary" },
  ];
  const lines = events.map(event => JSON.stringify(event));
  if (mixedProviderLexemes) lines[3] = lines[3]!.replace('"implied_provider":"terraform"', '"implied_provider":"terra\\u0066orm"');
  const provider1 = mixedProviderLexemes ? '\t"terraform"' : "";
  const provider2 = mixedProviderLexemes ? '\t"terra\\u0066orm"' : "";
  const header = "IaC plan: 5 records in source order; other events are original JSON.\n" +
    (mixedProviderLexemes ? "planned_change rows; absent = no reason.\n" :
      'All planned_change rows: provider="terraform"; absent = no reason.\n') +
    "line\ttimestamp\taddress\taction\treason" + (mixedProviderLexemes ? "\tprovider" : "") + "\n\n";
  const first = '2\t"' + stamp + '"\t"terraform_data.a"\t"create"\tabsent' + provider1 + "\n";
  const second = '4\t"' + stamp + '"\t"terraform_data.b"\t"replace"\t"tainted"' + provider2 + "\n";
  return { source: lines.join("\n") + "\n", display: header + lines[0] + "\n" + first + lines[2] + "\n" + second + lines[4] + "\n",
    first, second, warning: lines[2] + "\n" };
}

test("IaC source oracle binds table rows, literal events and replacement accounting", () => {
  const pair = iacPair();
  assert.deepEqual(verifyIacEventSource(pair.source, pair.display), {
    engine: "terraform", records: 5, plannedChanges: 2, literalEvents: 3,
    creates: 1, updates: 0, deletes: 0, replacements: 1,
  });
});

test("IaC source oracle keeps lexically distinct provider declarations on every row", () => {
  const pair = iacPair(true);
  assert.equal(verifyIacEventSource(pair.source, pair.display).plannedChanges, 2);
  assert.throws(() => verifyIacEventSource(pair.source, pair.display.replace('"terra\\u0066orm"', '"terraform"')),
    /original lexemes, association or source order/u);
});

test("IaC source oracle rejects mutations of identities, reason absence and source ordering", () => {
  const pair = iacPair();
  for (const mutated of [
    pair.display.replace(pair.first, "REORDERED_ROW\n").replace(pair.second, pair.first).replace("REORDERED_ROW\n", pair.second),
    pair.display.replace('\t"terraform_data.a"\t', '\t"terraform_data.b"\t'),
    pair.display.replace('\t"create"\t', '\t"delete"\t'),
    pair.display.replace("\tabsent\n", '\t""\n'),
    pair.display.replace('\t"tainted"\n', "\tabsent\n"),
    pair.display.replace('provider="terraform"', 'provider="other"'),
  ]) assert.throws(() => verifyIacEventSource(pair.source, mutated), /IaC compact row|shared original provider/u);
});

test("IaC source oracle rejects loss of literal diagnostics and unaccounted fields/actions", () => {
  const pair = iacPair();
  assert.throws(() => verifyIacEventSource(pair.source, pair.display.replace(pair.warning, "")), /literal IaC event/u);
  assert.throws(() => verifyIacEventSource(pair.source.replace('"action":"create"', '"action":"create","warning":"must remain"'), pair.display),
    /unknown change field/u);
  assert.throws(() => verifyIacEventSource(pair.source.replace('"action":"create"', '"action":"forget"'), pair.display), /unknown action/u);
  assert.throws(() => verifyIacEventSource(pair.source.replace('"add":2', '"add":3'), pair.display), /literal IaC event|original totals/u);
});

const disclosure = "Reported status does not reveal unseen retries. Record paths are relative to their suite. Full JSON keeps names, timings and configuration.\n\n";
function vitestPair() {
  const snapshot = '{"added":0,"failure":false,"filesAdded":0,"filesRemoved":0,"filesRemovedList":[],"filesUnmatched":0,"filesUpdated":0,"matched":0,"total":0,"unchecked":0,"uncheckedKeysByFile":[],"unmatched":0,"updated":0,"didUpdate":false}';
  const quiet = '{"ancestorTitles":["Suite"],"fullName":"Suite quiet","status":"passed","title":"quiet","duration":1,"failureMessages":[],"meta":{}}';
  const diagnostic = String.raw`{
  "ancestorTitles":["Suite"],"fullName":"Suite retried","status":"passed","title":"retried",
  "duration":1.00,"failureMessages":["original failure\n    exact stack \\ path \u03bb"],"meta":{}
}`;
  const skipped = '{"ancestorTitles":["Suite"],"fullName":"Suite skipped","status":"skipped","title":"skipped","failureMessages":[],"meta":{}}';
  const warning = '{ "opaque":1.0000000000000000001,"message":"unknown remains" }';
  const source = '{"numTotalTestSuites":1,"numPassedTestSuites":1,"numFailedTestSuites":0,"numPendingTestSuites":0,' +
    '"numTotalTests":3,"numPassedTests":2,"numFailedTests":0,"numPendingTests":1,"numTodoTests":0,"success":true,' +
    '"startTime":1234,"snapshot":' + snapshot + ',"warning":' + warning + ',"testResults":[{"name":"suite","status":"passed",' +
    '"message":"","startTime":1.0,"endTime":2.5,"assertionResults":[' + [quiet, diagnostic, skipped].join(",") + ']}]}\n';
  const display = "# Vitest JSON summary\nTests: 3; grouped passes: 1; retained records: 2.\n" + disclosure +
    "Tests: total=3; passed=2; failed=0; skipped=1; todo=0\nSuites: total=1; passed=1; failed=0; pending=0\n" +
    'report /:\n{"warning":' + warning + '}\nsuite /testResults/0:\n{"name":"suite","status":"passed"}\n' +
    "test record (original JSON, assertionResults/1):\n" + diagnostic + "\n" +
    "test record (original JSON, assertionResults/2):\n" + skipped + "\nreported passes assertionResults: 1\n";
  return { source, display, quiet, diagnostic, warning, snapshot };
}

test("test-report source oracle reconciles groups while retaining passed diagnostics and skipped records", () => {
  const pair = vitestPair(), counts = verifyTestReportSource(pair.source, pair.display, "vitest");
  assert.equal(counts.reportedTests, 3);
  assert.equal(counts.abbreviatedPassedRecords, 1);
  assert.equal(counts.originalTestRecords, 2);
  assert.equal(counts.compactedSkippedRecords, 0);
});

test("test-report source oracle rejects hidden diagnostics, changed spans and wrong suite/count association", () => {
  const pair = vitestPair();
  for (const display of [
    pair.display.replace(pair.diagnostic, JSON.stringify(JSON.parse(pair.diagnostic))),
    pair.display.replace(pair.warning, '{"opaque":1,"message":"unknown remains"}'),
    pair.display.replace("suite /testResults/0:", "suite /testResults/1:"),
    pair.display.replace("reported passes assertionResults: 1", "reported passes assertionResults: 2"),
  ]) assert.throws(() => verifyTestReportSource(pair.source, display, "vitest"), /original|grouped/u);
  const hidden = pair.quiet.replace('"meta":{}', '"meta":{"warning":"must remain"}');
  assert.throws(() => verifyTestReportSource(pair.source.replace(pair.quiet, hidden), pair.display, "vitest"), /was abbreviated/u);
  for (const source of [
    pair.source.replace('"message":""', '"message":"suite diagnostic"'),
    pair.source.replace('"startTime":1234', '"startTime":1.234e3'),
    pair.source.replace(pair.snapshot, pair.snapshot.slice(0, -1) + ',"futureDiagnostic":"retain"}'),
  ]) assert.throws(() => verifyTestReportSource(source, pair.display, "vitest"), /original .* metadata/u);
});

function playwrightPair() {
  const annotation = '[ { "type": "skip", "description": "reason\\nexact" } ]';
  const makeSpec = (skipped: boolean) => ({ title: skipped ? "Skipped" : "Quiet", ok: true, tags: [], tests: [{
    timeout: 30000, annotations: [], expectedStatus: skipped ? "skipped" : "passed", projectId: "", projectName: "",
    results: [{ workerIndex: 0, parallelIndex: 0, status: skipped ? "skipped" : "passed", duration: 0, errors: [], stdout: [], stderr: [],
      retry: 0, startTime: stamp, annotations: [], attachments: [] }], status: skipped ? "skipped" : "expected",
  }], id: skipped ? "s" : "q", file: "a.spec.ts", line: skipped ? 2 : 1, column: 1 });
  const quiet = JSON.stringify(makeSpec(false));
  const skipped = JSON.stringify(makeSpec(true), null, 2).replaceAll('"annotations": []', '"annotations": ' + annotation);
  const compactSkipped = JSON.stringify(makeSpec(true)).replaceAll('"annotations":[]', '"annotations":' + annotation);
  const metadata = '{ "warning": "must remain" }', projectMetadata = '{ "reason": "visible" }';
  const stats = '{"expected":1,"unexpected":0,"flaky":0,"skipped":1}';
  const config = '{"configFile":"/tmp/pw.cjs","metadata":' + metadata + ',"projects":[{"id":"","name":"","retries":1,"metadata":' + projectMetadata + '}],"version":"1.56.1"}';
  const suiteFields = '"title":"suite","file":"a.spec.ts","line":0,"column":0';
  const source = '{"config":' + config + ',"suites":[{' + suiteFields + ',"specs":[' + quiet + ',' + skipped + ']}],"errors":[],"stats":' + stats + '}\n';
  const display = "# Playwright JSON summary\nTests: 2; grouped passes: 1; retained records: 1.\n" + disclosure +
    'report /:\n{"errors":[],"stats":' + stats + '}\nconfig /config:\n{"metadata":' + metadata + ',"version":"1.56.1"}\n' +
    'project /config/projects/0:\n{"id":"","name":"","metadata":' + projectMetadata + '}\nsuite /suites/0:\n{' + suiteFields + '}\n' +
    "skipped test (original JSON values, specs/1):\n" + compactSkipped + "\nreported passes specs: 1\n";
  return { source, display, quiet, skipped, compactSkipped, annotation, metadata, config };
}

test("Playwright source oracle permits only known skip-wrapper layout changes", () => {
  const pair = playwrightPair(), counts = verifyTestReportSource(pair.source, pair.display, "playwright");
  assert.equal(counts.reportedTests, 2);
  assert.equal(counts.abbreviatedPassedRecords, 1);
  assert.equal(counts.compactedSkippedRecords, 1);
  assert.equal(counts.originalTestRecords, 0);
  assert.throws(() => verifyTestReportSource(pair.source, pair.display.replaceAll(pair.annotation, JSON.stringify(JSON.parse(pair.annotation))), "playwright"),
    /original skipped-test values or annotations/u);
  assert.throws(() => verifyTestReportSource(pair.source, pair.display.replace(pair.metadata, "{}"), "playwright"), /original config metadata/u);
});

test("Playwright source oracle rejects grouping logs or compacting retries and unknown skip fields", () => {
  const pair = playwrightPair();
  for (const source of [
    pair.source.replace(pair.quiet, pair.quiet.replace('"stdout":[]', '"stdout":[{"text":"diagnostic"}]')),
    pair.source.replace(pair.skipped, pair.skipped.replace('"retry": 0', '"retry": 1')),
    pair.source.replace(pair.skipped, pair.skipped.slice(0, -1) + ',"futureDiagnostic":"preserve"}'),
  ]) assert.throws(() => verifyTestReportSource(source, pair.display, "playwright"), /was abbreviated/u);
  const config = pair.config.slice(0, -1) + ',"globalSetup":{"warning":"must remain"}}';
  assert.throws(() => verifyTestReportSource(pair.source.replace(pair.config, config), pair.display, "playwright"), /original config metadata/u);
});
