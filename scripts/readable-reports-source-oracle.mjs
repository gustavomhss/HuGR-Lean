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

/** Bind every displayed metadata field, critical record and pass identity to its source span. */
export function verifyTestReportSource(source, displayed, family) {
  assert.ok(family === "vitest" || family === "playwright", "unsupported test-report family");
  const root = scanJson(source), output = reader(displayed);
  assert.equal(root.kind, "object", "report must be an object");
  const heading = /^# (Vitest|Playwright) JSON summary\nReported tests: ([0-9]+); abbreviated passed records: ([0-9]+); original test records: ([0-9]+)\.\n/u.exec(displayed);
  assert.ok(heading, "missing readable test-report heading");
  assert.equal(heading[1], family === "vitest" ? "Vitest" : "Playwright", "report-family heading changed");
  output.take(heading[0] + "Only known passed records without reported diagnostics are abbreviated. Missing retry history is not inferred; full JSON remains available.\n\n",
    "summary contract disclosure changed");
  const counts = { family, reportedTests: 0, sourceSuites: 0, abbreviatedPassedRecords: 0,
    originalTestRecords: 0, criticalOriginalRecords: 0, sourceMetadataFields: 0 };
  function metadata(node, omitted, pointer, label) {
    assert.equal(node.kind, "object", "metadata parent must be an object");
    for (const entry of node.entries) {
      if (omitted.includes(entry.key.value)) continue;
      output.take(label + " field " + raw(source, entry.key) + " (original JSON value, " + pointer + "):\n" +
        raw(source, entry.node) + "\n", "original " + label + " metadata or source order changed at " + pointer);
      counts.sourceMetadataFields++;
    }
  }
  function record(node, pointer, quiet, abbreviated) {
    const originalHeading = "test record (original JSON, " + pointer + "):\n";
    // Extra conservative retention is permitted; critical-record abbreviation is not.
    if (output.starts(originalHeading)) {
      output.take(originalHeading + raw(source, node) + "\n", "original test record span changed at " + pointer);
      counts.originalTestRecords++;
      if (!quiet) counts.criticalOriginalRecords++;
    } else {
      assert.ok(quiet, "diagnostic, skipped, retried, unknown or ambiguous test record was abbreviated at " + pointer);
      output.take(abbreviated + "\n", "reported pass identity or source order changed at " + pointer);
      counts.abbreviatedPassedRecords++;
    }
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
    metadata(root, ["testResults"], "/", "report");
    for (const [i, suite] of suites.items.entries()) {
      const pointer = "/testResults/" + i, assertions = field(suite, "assertionResults");
      counts.sourceSuites++;
      output.take("Suite (source " + pointer + ")\n", "Vitest suite association changed");
      metadata(suite, ["assertionResults"], pointer, "suite");
      assert.equal(assertions?.kind, "array", "missing Vitest source assertions");
      for (const [j, assertion] of assertions.items.entries()) {
        const status = ["passed", "failed", "skipped", "todo"].indexOf(assertion.value.status);
        assert.ok(status >= 0, "unknown Vitest test status");
        observed[status]++; counts.reportedTests++;
        const path = pointer + "/assertionResults/" + j;
        record(assertion, path, quietVitest(source, assertion),
          "reported pass (source " + path + "): " + raw(source, field(assertion, "fullName")));
      }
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
    metadata(root, ["suites"], "/", "report");
    function visit(suite, pointer, depth) {
      assert.ok(depth <= 16, "Playwright suite depth exceeds contract");
      counts.sourceSuites++;
      output.take("Suite (source " + pointer + ")\n", "Playwright suite association changed");
      metadata(suite, ["specs", "suites"], pointer, "suite");
      const specs = field(suite, "specs"), children = field(suite, "suites");
      assert.equal(specs?.kind, "array", "missing Playwright source specs");
      if (!specs.items.length) output.take("specs: empty (" + pointer + "/specs)\n", "empty specs disclosure changed");
      for (const [i, spec] of specs.items.entries()) {
        const path = pointer + "/specs/" + i, tests = field(spec, "tests");
        assert.equal(tests?.kind, "array", "missing Playwright source tests");
        assert.ok(tests.items.length > 0, "empty Playwright test record");
        for (const test of tests.items) {
          const status = statuses.indexOf(test.value.status);
          assert.ok(status >= 0, "unknown Playwright test status");
          observed[status]++; counts.reportedTests++;
        }
        const quiet = quietPlaywright(source, spec), test = tests.items[0];
        const abbreviated = quiet ? "reported pass (source " + path + "): " + raw(source, field(spec, "title")) +
          ["id", "file", "line", "column"].map(key => "; " + key + ": " + raw(source, field(spec, key))).join("") +
          ["projectId", "projectName"].map(key => "; " + key + ": " + raw(source, field(test, key))).join("") : "";
        record(spec, path, quiet, abbreviated);
      }
      if (children !== undefined) {
        assert.equal(children.kind, "array", "invalid Playwright child suites");
        if (!children.items.length) output.take("suites: empty (" + pointer + "/suites)\n", "empty child-suite disclosure changed");
        for (const [i, child] of children.items.entries()) visit(child, pointer + "/suites/" + i, depth + 1);
      }
    }
    for (const [i, suite] of suites.items.entries()) visit(suite, "/suites/" + i, 0);
    assert.deepEqual(observed, sourceCounts, "Playwright status counts do not match source tests");
  }
  assert.deepEqual([counts.reportedTests, counts.abbreviatedPassedRecords, counts.originalTestRecords],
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
  const counts = { engine, records: events.length, plannedChanges: 0, literalEvents: 0,
    creates: 0, updates: 0, deletes: 0, replacements: 0 };
  output.take("IaC plan event summary: " + events.length + " records in source order.\n" +
    "Recognized planned_change rows keep timestamp, address, action, reason and provider. Other events are unchanged.\n" +
    "Full JSON: see recovery instruction.\n\n", "IaC summary heading or omission disclosure changed");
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
    const expected = "planned_change line " + (index + 1) + ": timestamp=" + raw(line, field(event, "@timestamp")) +
      "; address=" + raw(line, field(resource, "addr")) + "; action=" + raw(line, field(change, "action")) +
      "; reason=" + (reason === undefined ? "absent" : raw(line, reason)) + "; provider=" + raw(line, field(resource, "implied_provider")) + "\n";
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
