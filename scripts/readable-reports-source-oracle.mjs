// Independent retained-source oracle. No production or fixture-oracle imports.
// The caller separately proves package identity, process behavior and raw recall.
import assert from "node:assert/strict";

function scanJson(source) {
  assert.equal(typeof source, "string", "source must be text");
  let offset = 0;
  const whitespace = () => { while (/[ \t\r\n]/u.test(source[offset] ?? "!")) offset++; };
  function quoted() {
    const start = offset;
    assert.equal(source[offset++], '"', "expected quoted JSON string");
    while (offset < source.length) {
      const character = source[offset++];
      if (character === "\\") offset++;
      else if (character === '"') return { kind: "string", start, end: offset, value: JSON.parse(source.slice(start, offset)) };
    }
    assert.fail("unterminated JSON string");
  }
  function value(depth) {
    assert.ok(depth <= 128, "source nesting exceeds oracle bound");
    whitespace();
    const start = offset, character = source[offset];
    if (character === '"') return quoted();
    if (character === "{" || character === "[") {
      offset++;
      const object = character === "{", terminator = object ? "}" : "]";
      const entries = [], items = [], keys = new Set();
      whitespace();
      if (source[offset] !== terminator) for (;;) {
        if (object) {
          whitespace();
          const key = quoted();
          assert.ok(!keys.has(key.value), "duplicate JSON key in source");
          keys.add(key.value); whitespace();
          assert.equal(source[offset++], ":", "missing JSON key separator");
          entries.push({ key, node: value(depth + 1) });
        } else items.push(value(depth + 1));
        whitespace();
        if (source[offset] !== ",") break;
        offset++;
      }
      assert.equal(source[offset++], terminator, "missing JSON container terminator");
      const decoded = object ? Object.create(null) : items.map(item => item.value);
      if (object) for (const entry of entries) decoded[entry.key.value] = entry.node.value;
      return { kind: object ? "object" : "array", start, end: offset, value: decoded, entries, items };
    }
    const token = /(?:-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|true|false|null)/y;
    token.lastIndex = offset;
    const match = token.exec(source);
    assert.ok(match, "invalid JSON scalar");
    offset = token.lastIndex;
    return { kind: "scalar", start, end: offset, value: JSON.parse(match[0]) };
  }
  const root = value(0); whitespace();
  assert.equal(offset, source.length, "trailing data after source JSON");
  return root;
}
const field = (node, key) => node?.entries?.find(entry => entry.key.value === key)?.node;
const raw = (source, node) => {
  assert.ok(node, "missing source value span");
  return source.slice(node.start, node.end);
};
const exactKeys = (node, keys) => node?.kind === "object" && node.entries.length === keys.length && node.entries.every(entry => keys.includes(entry.key.value));
const emptyArray = node => node?.kind === "array" && node.items.length === 0;
const emptyObject = node => node?.kind === "object" && node.entries.length === 0;
const boundedString = (node, empty = false) => node?.kind === "string" && (empty || node.value.length > 0) && node.value.length <= 16384;
const integer = (source, node) => node !== undefined && Number.isSafeInteger(node.value) && node.value >= 0 && /^(?:0|[1-9][0-9]*)$/u.test(raw(source, node));
function count(source, node, label) {
  assert.ok(integer(source, node), label + " is not an exact nonnegative integer");
  return node.value;
}
function reader(displayed) {
  assert.equal(typeof displayed, "string", "displayed output must be text");
  let position = 0;
  return {
    starts(text) { return displayed.startsWith(text, position); },
    take(text, label) {
      assert.equal(displayed.slice(position, position + text.length), text, label);
      position += text.length;
    },
    finish() {
      const tail = displayed.slice(position);
      // Receipt identity and recalled bytes are independently bound by the installed proof.
      assert.ok(tail === "" || /^# original [0-9]+ bytes SHA-256 [a-f0-9]{64}\n\[full output: hugr-lean recall [a-f0-9]{32}\]\n$/u.test(tail),
        "unexpected, missing or duplicated display content after source records");
    },
  };
}

function quietVitest(source, assertion) {
  const data = assertion.value, ancestors = field(assertion, "ancestorTitles"), duration = field(assertion, "duration");
  return exactKeys(assertion, ["ancestorTitles", "fullName", "status", "title", "duration", "failureMessages", "meta"]) &&
    data.status === "passed" && emptyArray(field(assertion, "failureMessages")) && emptyObject(field(assertion, "meta")) &&
    boundedString(field(assertion, "title")) && boundedString(field(assertion, "fullName")) &&
    ancestors?.kind === "array" && ancestors.items.length <= 32 && ancestors.items.every(item => boundedString(item)) &&
    data.fullName === [...data.ancestorTitles, data.title].join(" ") &&
    typeof duration?.value === "number" && Number.isFinite(duration.value) && duration.value >= 0 &&
    /^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/u.test(raw(source, duration));
}
function quietPlaywright(source, spec) {
  if (!exactKeys(spec, ["title", "ok", "tags", "tests", "id", "file", "line", "column"]) ||
      spec.value.ok !== true || !emptyArray(field(spec, "tags")) ||
      !["title", "id", "file"].every(key => boundedString(field(spec, key))) ||
      !["line", "column"].every(key => integer(source, field(spec, key)))) return false;
  const tests = field(spec, "tests");
  if (tests?.kind !== "array" || tests.items.length !== 1) return false;
  const test = tests.items[0], results = field(test, "results");
  if (!exactKeys(test, ["timeout", "annotations", "expectedStatus", "projectId", "projectName", "results", "status"]) ||
      test.value.status !== "expected" || test.value.expectedStatus !== "passed" || !emptyArray(field(test, "annotations")) ||
      !["projectId", "projectName"].every(key => boundedString(field(test, key), true)) ||
      !integer(source, field(test, "timeout")) || results?.kind !== "array" || results.items.length !== 1) return false;
  const result = results.items[0];
  return exactKeys(result, ["workerIndex", "parallelIndex", "status", "duration", "errors", "stdout", "stderr", "retry", "startTime", "annotations", "attachments"]) &&
    result.value.status === "passed" && result.value.retry === 0 &&
    ["retry", "workerIndex", "parallelIndex", "duration"].every(key => integer(source, field(result, key))) &&
    ["errors", "stdout", "stderr", "annotations", "attachments"].every(key => emptyArray(field(result, key))) &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/u.test(result.value.startTime);
}

const finiteDuration = (source, node) => typeof node?.value === "number" && Number.isFinite(node.value) && node.value >= 0 &&
  /^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/u.test(raw(source, node));
function emptySnapshot(source, node) {
  const zero = ["added", "filesAdded", "filesRemoved", "filesUnmatched", "filesUpdated", "matched", "total", "unchecked", "unmatched", "updated"];
  const empty = ["filesRemovedList", "uncheckedKeysByFile"], falseValues = ["failure", "didUpdate"];
  return exactKeys(node, [...zero, ...empty, ...falseValues]) &&
    zero.every(key => integer(source, field(node, key)) && field(node, key).value === 0) &&
    empty.every(key => emptyArray(field(node, key))) && falseValues.every(key => field(node, key)?.value === false);
}
function routineConfiguration(source, entry, project) {
  // This is the explicit omission contract. Unknown keys and nonconforming
  // values remain source evidence, including all metadata and nested warnings.
  const key = entry.key.value, node = entry.node;
  const strings = project ? ["outputDir", "testDir"] : ["configFile", "rootDir"];
  const numbers = project ? ["timeout", "repeatEach", "retries"] : ["globalTimeout", "maxFailures", "workers"];
  if (strings.includes(key)) return boundedString(node);
  if (numbers.includes(key)) return integer(source, node);
  if (project) return key === "testIgnore" && emptyArray(node);
  if (["forbidOnly", "fullyParallel", "quiet"].includes(key)) return typeof node.value === "boolean";
  if (["globalSetup", "globalTeardown", "grepInvert", "shard", "webServer"].includes(key)) return node.value === null;
  if (key === "grep") return emptyObject(node);
  const enumerations = { preserveOutput: ["always", "never", "failures-only"], updateSnapshots: ["all", "changed", "missing", "none"],
    updateSourceMethod: ["overwrite", "patch", "3way"] };
  if (Object.hasOwn(enumerations, key)) return node.kind === "string" && enumerations[key].includes(node.value);
  if (key === "reporter") return node.kind === "array" && node.items.length === 1 && node.items[0].kind === "array" &&
    node.items[0].items.length === 1 && node.items[0].items[0].value === "json";
  if (key === "reportSlowTests") return exactKeys(node, ["max", "threshold"]) &&
    ["max", "threshold"].every(name => integer(source, field(node, name)));
  return false;
}
function skippedPlaywright(source, spec) {
  if (!exactKeys(spec, ["title", "ok", "tags", "tests", "id", "file", "line", "column"]) ||
      spec.value.ok !== true || !emptyArray(field(spec, "tags")) ||
      !["title", "id", "file"].every(key => boundedString(field(spec, key))) ||
      !["line", "column"].every(key => integer(source, field(spec, key)))) return false;
  const tests = field(spec, "tests");
  if (tests?.kind !== "array" || tests.items.length !== 1) return false;
  const test = tests.items[0], results = field(test, "results");
  if (!exactKeys(test, ["timeout", "annotations", "expectedStatus", "projectId", "projectName", "results", "status"]) ||
      test.value.status !== "skipped" || test.value.expectedStatus !== "skipped" || field(test, "annotations")?.kind !== "array" ||
      !["projectId", "projectName"].every(key => boundedString(field(test, key), true)) ||
      !integer(source, field(test, "timeout")) || results?.kind !== "array" || results.items.length !== 1) return false;
  const result = results.items[0];
  return exactKeys(result, ["workerIndex", "parallelIndex", "status", "duration", "errors", "stdout", "stderr", "retry", "startTime", "annotations", "attachments"]) &&
    result.value.status === "skipped" && result.value.retry === 0 &&
    ["retry", "workerIndex", "parallelIndex", "duration"].every(key => integer(source, field(result, key))) &&
    ["errors", "stdout", "stderr", "attachments"].every(key => emptyArray(field(result, key))) &&
    field(result, "annotations")?.kind === "array" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/u.test(result.value.startTime);
}
function skippedLayout(source, spec) {
  const test = field(spec, "tests").items[0], result = field(test, "results").items[0];
  const objectLayout = (node, replacement = {}) => "{" + node.entries.map(entry => raw(source, entry.key) + ":" +
    (Object.hasOwn(replacement, entry.key.value) ? replacement[entry.key.value] : raw(source, entry.node))).join(",") + "}";
  // Only these three known object wrappers and two singleton arrays may change
  // whitespace. Annotation arrays and every other value stay original spans.
  const resultText = objectLayout(result);
  const testText = objectLayout(test, { results: "[" + resultText + "]" });
  return objectLayout(spec, { tests: "[" + testText + "]" });
}

/** Separate Jest oracle: independently bind every source record to its suite. */
export function verifyJestReportSource(source, displayed) {
  const root = scanJson(source), out = reader(displayed), data = root.value;
  assert.equal(data.success, true); assert.equal(data.wasInterrupted, false);
  const rootKeys = ["numTotalTests", "numPassedTests", "numFailedTests", "numPendingTests", "numTodoTests",
    "numTotalTestSuites", "numPassedTestSuites", "numFailedTestSuites", "numPendingTestSuites", "numRuntimeErrorTestSuites"];
  for (const key of rootKeys) count(source, field(root, key), key);
  assert.equal(data.numFailedTests, 0); assert.equal(data.numFailedTestSuites, 0);
  assert.equal(data.numPendingTestSuites, 0); assert.equal(data.numRuntimeErrorTestSuites, 0);
  const suites = field(root, "testResults");
  assert.equal(suites?.kind, "array"); assert.equal(suites.items.length, data.numTotalTestSuites);
  assert.equal(data.numPassedTestSuites, data.numTotalTestSuites);
  const header = /^# Jest JSON summary\nTests: (\d+); grouped passes: (\d+); retained records: (\d+)\.\n/u.exec(displayed);
  assert.ok(header);
  out.take(header[0] + "Only reported single-invocation silent passes are counted by suite. Retry/skip/other records are original JSON. Full stdout keeps all names and metadata; stderr is separate.\n\n", "Jest disclosure");
  out.take(`Tests: total=${data.numTotalTests}; passed=${data.numPassedTests}; failed=0; skipped=${data.numPendingTests}; todo=${data.numTodoTests}\n` +
    `Suites: ${data.numPassedTestSuites} passed, ${data.numTotalTestSuites} total; 0 runtime errors.\n`, "Jest counters");
  const omitted = [...rootKeys, "testResults", "success", "wasInterrupted"];
  if (integer(source, field(root, "startTime"))) omitted.push("startTime");
  if (emptyArray(field(root, "openHandles"))) omitted.push("openHandles");
  if (emptySnapshot(source, field(root, "snapshot"))) { omitted.push("snapshot"); out.take("Snapshots: 0 total.\n", "snapshot count"); }
  function metadata(node, omit, prefix) {
    const entries = node.entries.filter(entry => !omit.includes(entry.key.value));
    if (entries.length) out.take(prefix + "{" + entries.map(entry =>
      raw(source, entry.key) + ":" + raw(source, entry.node)).join(",") + "}\n", "Jest original metadata and identity");
  }
  metadata(root, omitted, "report /:\n");
  let grouped = 0, retained = 0, retryRecords = 0;
  const observed = { passed: 0, pending: 0, todo: 0 };
  const quietKeys = ["ancestorTitles", "duration", "failing", "failureDetails", "failureMessages", "fullName", "invocations", "location",
    "numPassingAsserts", "retryReasons", "startAt", "status", "title"];
  for (const [i, suite] of suites.items.entries()) {
    assert.ok(["passed", "focused"].includes(suite.value.status));
    const omit = ["assertionResults"];
    for (const key of ["startTime", "endTime"]) if (finiteDuration(source, field(suite, key))) omit.push(key);
    for (const key of ["message", "summary"]) if (suite.value[key] === "") omit.push(key);
    metadata(suite, omit, `suite /testResults/${i}:\n`);
    let passes = 0;
    for (const [j, assertion] of field(suite, "assertionResults").items.entries()) {
      const a = assertion.value, prefix = `test record (original JSON, assertionResults/${j}):\n`;
      assert.ok(Object.hasOwn(observed, a.status)); observed[a.status]++;
      if (out.starts(prefix)) {
        out.take(prefix + raw(source, assertion) + "\n", "Jest original critical record span changed"); retained++;
        if (a.invocations > 1 || a.retryReasons?.length) retryRecords++;
      } else {
        const quiet = exactKeys(assertion, quietKeys) && a.status === "passed" && a.failing === false &&
          integer(source, field(assertion, "invocations")) && a.invocations === 1 && a.location === null &&
          ["failureDetails", "failureMessages", "retryReasons"].every(key => emptyArray(field(assertion, key))) &&
          ["startAt", "numPassingAsserts"].every(key => integer(source, field(assertion, key))) && finiteDuration(source, field(assertion, "duration")) &&
          Array.isArray(a.ancestorTitles) && a.ancestorTitles.length <= 32 && a.ancestorTitles.every(value => typeof value === "string" && value.length > 0 && value.length <= 16384) &&
          boundedString(field(assertion, "title")) && boundedString(field(assertion, "fullName")) && a.fullName === [...a.ancestorTitles, a.title].join(" ");
        assert.ok(quiet, "Jest non-silent record was abbreviated"); passes++; grouped++;
      }
    }
    if (passes) out.take(`reported silent passes assertionResults: ${passes}\n`, "Jest pass count or suite association changed");
  }
  assert.deepEqual(observed, { passed: data.numPassedTests, pending: data.numPendingTests, todo: data.numTodoTests });
  assert.deepEqual([grouped + retained, grouped, retained], header.slice(1).map(Number));
  assert.equal(grouped + retained, data.numTotalTests); out.finish();
  return { family: "jest", reportedTests: grouped + retained, abbreviatedPassedRecords: grouped, retainedRecords: retained, retryRecords };
}

/** Bind source diagnostics, contextual records and grouped passes independently. */
export function verifyTestReportSource(source, displayed, family) {
  assert.ok(family === "vitest" || family === "playwright", "unsupported test-report family");
  const root = scanJson(source), output = reader(displayed);
  assert.equal(root.kind, "object", "report must be an object");
  const heading = /^# (Vitest|Playwright) JSON summary\nTests: ([0-9]+); grouped passes: ([0-9]+); retained records: ([0-9]+)\.\n/u.exec(displayed);
  assert.ok(heading, "missing readable test-report heading");
  assert.equal(heading[1], family === "vitest" ? "Vitest" : "Playwright", "report-family heading changed");
  output.take(heading[0] + "Reported status does not reveal unseen retries. Record paths are relative to their suite. Full JSON keeps names, timings and configuration.\n\n",
    "summary contract disclosure changed");
  const counts = { family, reportedTests: 0, sourceSuites: 0, abbreviatedPassedRecords: 0,
    retainedRecords: 0, originalTestRecords: 0, criticalOriginalRecords: 0, compactedSkippedRecords: 0, sourceMetadataFields: 0 };
  function metadata(node, omitted, pointer, label) {
    assert.equal(node.kind, "object", "metadata parent must be an object");
    const retained = node.entries.filter(entry => !omitted.includes(entry.key.value));
    if (retained.length) output.take(label + " " + pointer + ":\n{" + retained.map(entry =>
      raw(source, entry.key) + ":" + raw(source, entry.node)).join(",") + "}\n",
      "original " + label + " metadata or source order changed at " + pointer);
    counts.sourceMetadataFields += retained.length;
  }
  function record(node, pointer, quiet, skipped = false) {
    const originalHeading = "test record (original JSON, " + pointer + "):\n";
    // Extra conservative retention is permitted; critical-record abbreviation is not.
    if (output.starts(originalHeading)) {
      output.take(originalHeading + raw(source, node) + "\n", "original test record span changed at " + pointer);
      counts.originalTestRecords++; counts.retainedRecords++;
      if (!quiet) counts.criticalOriginalRecords++;
      return false;
    } else if (skipped && output.starts("skipped test (original JSON values, " + pointer + "):\n")) {
      output.take("skipped test (original JSON values, " + pointer + "):\n" + skippedLayout(source, node) + "\n",
        "original skipped-test values or annotations changed at " + pointer);
      counts.compactedSkippedRecords++; counts.retainedRecords++;
      return false;
    } else {
      assert.ok(quiet, "diagnostic, skipped, retried, unknown or ambiguous test record was abbreviated at " + pointer);
      counts.abbreviatedPassedRecords++;
      return true;
    }
  }
  function group(arrayName, number, pointer) {
    if (number) output.take("reported passes " + arrayName + ": " + number + "\n",
      "grouped passed-record count or suite association changed at " + pointer);
  }
  if (family === "vitest") {
    assert.equal(root.value.success, true, "failed Vitest report cannot be summarized");
    const names = ["numTotalTests", "numPassedTests", "numFailedTests", "numPendingTests", "numTodoTests"];
    const sourceCounts = names.map(key => count(source, field(root, key), key));
    assert.equal(sourceCounts[0], sourceCounts.slice(1).reduce((sum, number) => sum + number, 0), "Vitest test counters disagree");
    assert.equal(sourceCounts[2], 0, "Vitest failures cannot be summarized");
    const suiteCounts = ["numTotalTestSuites", "numPassedTestSuites", "numFailedTestSuites", "numPendingTestSuites"]
      .map(key => count(source, field(root, key), key));
    assert.equal(suiteCounts[0], suiteCounts.slice(1).reduce((sum, number) => sum + number, 0), "Vitest suite counters disagree");
    assert.equal(suiteCounts[2], 0, "Vitest failed-suite count is nonzero");
    const suites = field(root, "testResults"), observed = [0, 0, 0, 0];
    assert.equal(suites?.kind, "array", "missing Vitest source suites");
    output.take("Tests: total=" + sourceCounts[0] + "; passed=" + sourceCounts[1] + "; failed=" + sourceCounts[2] +
      "; skipped=" + sourceCounts[3] + "; todo=" + sourceCounts[4] + "\n" +
      "Suites: total=" + suiteCounts[0] + "; passed=" + suiteCounts[1] + "; failed=" + suiteCounts[2] + "; pending=" + suiteCounts[3] + "\n",
      "reported Vitest test or suite counters changed");
    const omitted = ["testResults", "success", ...names, "numTotalTestSuites", "numPassedTestSuites", "numFailedTestSuites", "numPendingTestSuites"];
    if (integer(source, field(root, "startTime"))) omitted.push("startTime");
    if (emptySnapshot(source, field(root, "snapshot"))) omitted.push("snapshot");
    metadata(root, omitted, "/", "report");
    for (const [i, suite] of suites.items.entries()) {
      const pointer = "/testResults/" + i, assertions = field(suite, "assertionResults");
      counts.sourceSuites++;
      const omitted = ["assertionResults"];
      for (const key of ["startTime", "endTime"]) if (finiteDuration(source, field(suite, key))) omitted.push(key);
      if (field(suite, "message")?.value === "") omitted.push("message");
      metadata(suite, omitted, pointer, "suite");
      assert.equal(assertions?.kind, "array", "missing Vitest source assertions");
      let passes = 0;
      for (const [j, assertion] of assertions.items.entries()) {
        const status = ["passed", "failed", "skipped", "todo"].indexOf(assertion.value.status);
        assert.ok(status >= 0, "unknown Vitest test status");
        observed[status]++; counts.reportedTests++;
        if (record(assertion, "assertionResults/" + j, quietVitest(source, assertion))) passes++;
      }
      group("assertionResults", passes, pointer);
    }
    assert.equal(counts.reportedTests, sourceCounts[0], "Vitest total does not match source assertions");
    assert.deepEqual(observed, sourceCounts.slice(1), "Vitest status counts do not match source assertions");
    // Suite counters include nested groups; they are not equated to file records.
  } else {
    const suites = field(root, "suites"), stats = field(root, "stats"), observed = [0, 0, 0, 0];
    const statuses = ["expected", "unexpected", "flaky", "skipped"];
    const sourceCounts = statuses.map(key => count(source, field(stats, key), "stats." + key));
    assert.equal(sourceCounts[1], 0, "Playwright unexpected tests cannot be summarized");
    assert.ok(emptyArray(field(root, "errors")), "Playwright root errors cannot be summarized");
    assert.equal(suites?.kind, "array", "missing Playwright source suites");
    const config = field(root, "config");
    assert.equal(config?.kind, "object", "missing Playwright configuration");
    metadata(root, ["suites", "config"], "/", "report");
    const projects = field(config, "projects"), splitProjects = projects?.kind === "array" && projects.items.every(item => item.kind === "object");
    const configurationOmissions = (node, project) => node.entries.filter(entry => routineConfiguration(source, entry, project)).map(entry => entry.key.value);
    metadata(config, [...configurationOmissions(config, false), ...(splitProjects ? ["projects"] : [])], "/config", "config");
    if (splitProjects) for (const [i, project] of projects.items.entries())
      metadata(project, configurationOmissions(project, true), "/config/projects/" + i, "project");
    function visit(suite, pointer, depth) {
      assert.ok(depth <= 16, "Playwright suite depth exceeds contract");
      counts.sourceSuites++;
      metadata(suite, ["specs", "suites"], pointer, "suite");
      const specs = field(suite, "specs"), children = field(suite, "suites");
      assert.equal(specs?.kind, "array", "missing Playwright source specs");
      let passes = 0;
      for (const [i, spec] of specs.items.entries()) {
        const path = "specs/" + i, tests = field(spec, "tests");
        assert.equal(tests?.kind, "array", "missing Playwright source tests");
        assert.ok(tests.items.length > 0, "empty Playwright test record");
        for (const test of tests.items) {
          const status = statuses.indexOf(test.value.status);
          assert.ok(status >= 0, "unknown Playwright test status");
          observed[status]++; counts.reportedTests++;
        }
        if (record(spec, path, quietPlaywright(source, spec), skippedPlaywright(source, spec))) passes++;
      }
      group("specs", passes, pointer);
      if (children !== undefined) {
        assert.equal(children.kind, "array", "invalid Playwright child suites");
        for (const [i, child] of children.items.entries()) visit(child, pointer + "/suites/" + i, depth + 1);
      }
    }
    for (const [i, suite] of suites.items.entries()) visit(suite, "/suites/" + i, 0);
    assert.deepEqual(observed, sourceCounts, "Playwright status counts do not match source tests");
  }
  assert.deepEqual([counts.reportedTests, counts.abbreviatedPassedRecords, counts.retainedRecords],
    heading.slice(2).map(Number), "displayed test totals do not match independently verified source records");
  assert.ok(counts.reportedTests >= 2 && counts.abbreviatedPassedRecords > 0, "summary contains no admitted abbreviation");
  output.finish();
  return counts;
}

/** Reconstruct compact events from original lexemes and require every other original line. */
export function verifyIacEventSource(source, displayed) {
  assert.equal(typeof source, "string", "IaC source must be text");
  assert.ok(source.endsWith("\n") && !source.includes("\r"), "IaC source must be complete LF-delimited JSON");
  const lines = source.slice(0, -1).split("\n"), events = lines.map(scanJson), output = reader(displayed);
  assert.ok(events.length >= 2 && events.length <= 4096, "IaC source record count exceeds contract");
  for (const event of events) assert.equal(event.kind, "object", "IaC event must be an object");
  const version = events[0].value, engine = version.terraform === "1.11.4" ? "terraform" : version.tofu === "1.9.1" ? "tofu" : undefined;
  assert.ok(engine, "unrecognized IaC producer version");
  assert.equal(version.type, "version", "IaC version must lead the source");
  assert.equal(version.ui, "1.2", "unrecognized IaC UI version");
  assert.equal(version["@module"], engine + ".ui", "IaC producer module differs");
  assert.equal(version["@level"], "info", "IaC version level differs");
  assert.equal(version["@message"], engine === "terraform" ? "Terraform 1.11.4" : "OpenTofu 1.9.1", "IaC version message differs");
  assert.equal(events.filter(event => event.value.type === "version").length, 1, "ambiguous IaC version records");
  const summaries = events.map((event, index) => ({ event, index })).filter(row => row.event.value.type === "change_summary");
  assert.equal(summaries.length, 1, "ambiguous IaC change-summary records");
  const providers = events.flatMap((event, index) => event.value.type === "planned_change"
    ? [raw(lines[index], field(field(field(event, "change"), "resource"), "implied_provider"))] : []);
  // Sharing is permitted only for identical source lexemes, including their escapes.
  const sharedProvider = providers.length > 0 && providers.every(provider => provider === providers[0]);
  const counts = { engine, records: events.length, plannedChanges: 0, literalEvents: 0,
    creates: 0, updates: 0, deletes: 0, replacements: 0 };
  output.take("IaC plan: " + events.length + " records in source order; other events are original JSON.\n" +
    (sharedProvider ? "All planned_change rows: provider=" + providers[0] + "; absent = no reason.\n" :
      "planned_change rows; absent = no reason.\n") +
    "line\ttimestamp\taddress\taction\treason" + (sharedProvider ? "" : "\tprovider") + "\n\n",
    "IaC summary heading or shared original provider changed");
  for (const [index, event] of events.entries()) {
    const line = lines[index], data = event.value;
    if (data.type !== "planned_change") {
      output.take(line + "\n", "original literal IaC event changed or moved at line " + (index + 1));
      counts.literalEvents++;
      continue;
    }
    assert.ok(index < summaries[0].index, "planned change follows the source totals");
    assert.ok(exactKeys(event, ["@level", "@message", "@module", "@timestamp", "change", "type"]), "unknown planned-event field was omitted");
    const change = field(event, "change"), resource = field(change, "resource"), reason = field(change, "reason");
    assert.ok(exactKeys(change, reason === undefined ? ["resource", "action"] : ["resource", "action", "reason"]), "unknown change field was omitted");
    assert.ok(exactKeys(resource, ["addr", "module", "resource", "implied_provider", "resource_type", "resource_name", "resource_key"]), "unknown resource field was omitted");
    assert.equal(data["@module"], engine + ".ui", "planned-event producer association changed");
    assert.equal(data["@level"], "info", "noninformational planned event was abbreviated");
    assert.ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/u.test(data["@timestamp"]), "invalid planned-event timestamp");
    const values = resource.value, action = change.value.action, key = values.resource_key;
    assert.ok(["create", "update", "delete", "replace"].includes(action), "unknown action was abbreviated");
    assert.ok(key === null || typeof key === "string" || integer(line, field(resource, "resource_key")), "ambiguous resource key");
    const resourceAddress = values.resource_type + "." + values.resource_name + (key === null ? "" : "[" + JSON.stringify(key) + "]");
    assert.equal(values.resource, resourceAddress, "resource-address components disagree");
    assert.equal(values.addr, (values.module ? values.module + "." : "") + resourceAddress, "module/resource association disagrees");
    assert.equal(data["@message"], values.addr + ": Plan to " + action, "omitted planned-event message contains additional information");
    const columns = [String(index + 1), raw(line, field(event, "@timestamp")), raw(line, field(resource, "addr")),
      raw(line, field(change, "action")), reason === undefined ? "absent" : raw(line, reason)];
    if (!sharedProvider) columns.push(raw(line, field(resource, "implied_provider")));
    const expected = columns.join("\t") + "\n";
    output.take(expected, "IaC compact row changed original lexemes, association or source order at line " + (index + 1));
    counts.plannedChanges++;
    counts[{ create: "creates", update: "updates", delete: "deletes", replace: "replacements" }[action]]++;
  }
  const summary = summaries[0].event, changes = field(summary, "changes"), summarySource = lines[summaries[0].index];
  assert.equal(changes?.value.operation, "plan", "IaC summary is not a plan");
  assert.equal(count(summarySource, field(changes, "import"), "changes.import"), 0, "unaccounted IaC imports");
  const totals = { add: counts.creates + counts.replacements, change: counts.updates, remove: counts.deletes + counts.replacements };
  for (const [key, number] of Object.entries(totals)) assert.equal(count(summarySource, field(changes, key), "changes." + key), number,
    "IaC original totals disagree with every source action, including replacements");
  assert.equal(summary.value["@message"], "Plan: " + totals.add + " to add, " + totals.change + " to change, " + totals.remove + " to destroy.",
    "IaC original summary message disagrees with source actions");
  assert.ok(counts.plannedChanges >= 2, "IaC summary contains fewer than two admitted changes");
  output.finish();
  return counts;
}
