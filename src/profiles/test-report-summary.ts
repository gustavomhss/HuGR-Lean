import { fields, parseJson, scalar, type JsonNode } from "../core/structured-json.js";
import { member, safeJsonText } from "./kubectl-pods-json-model.js";

// Source-span admission reuses this MIT repository's structured-json.ts and
// kubectl-nodes.ts at fc5f8ef87497d207f5458a29c9f3e93afc1b9744. Reporter grammar
// is evidenced by w03-third-holdout.mjs at cc15cd65dddce92e35d68240273332b06010d893
// (MIT). This readable view does not use the historical T3/T4 codecs.
export type TestReportFamily = "vitest" | "playwright";
export interface TestReportSummary {
  readonly text: string;
  readonly family: TestReportFamily;
  readonly count: number;
  readonly abbreviated: number;
  readonly retained: number;
  readonly inputBytes: number;
  readonly outputBytes: number;
}
type ObjectNode = Extract<JsonNode, { kind: "object" }>;
interface Context {
  source: string;
  lines: string[];
  count: number;
  abbreviated: number;
  retained: number;
}
const object = (node: JsonNode | undefined): node is ObjectNode => node?.kind === "object";
const emptyArray = (node: JsonNode | undefined): boolean => node?.kind === "array" && !node.items.length;
const emptyObject = (node: JsonNode | undefined): boolean => object(node) && !node.entries.length;
const boundedString = (node: JsonNode | undefined, empty = false): boolean => {
  const value = scalar(node);
  return typeof value === "string" && (empty || value.length > 0) && value.length <= 16384;
};
function integer(node: JsonNode | undefined, source: string): number | undefined {
  const value = scalar(node);
  return node && typeof value === "number" && Number.isSafeInteger(value) && value >= 0 &&
    /^(?:0|[1-9][0-9]*)$/u.test(source.slice(...node.span)) ? value : undefined;
}
function duration(node: JsonNode | undefined, source: string): boolean {
  const value = scalar(node);
  return !!node && typeof value === "number" && Number.isFinite(value) && value >= 0 &&
    /^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/u.test(source.slice(...node.span));
}
function originalFields(context: Context, node: ObjectNode, omitted: readonly string[], pointer: string, label: string): void {
  for (const entry of node.entries) {
    if (omitted.includes(entry.name)) continue;
    // Keep the original quoted key: never interpolate a decoded arbitrary key into the terminal.
    context.lines.push(label + " field " + context.source.slice(...entry.key.span) +
      " (original JSON value, " + pointer + "):\n" + context.source.slice(...entry.value.span));
  }
}
function originalRecord(context: Context, node: JsonNode, pointer: string): void {
  context.retained++;
  context.lines.push("test record (original JSON, " + pointer + "):\n" + context.source.slice(...node.span));
}
function knownFields(node: JsonNode, names: readonly string[]): boolean {
  return fields(node, names, names) !== undefined;
}
function countFields(node: JsonNode, names: readonly string[], source: string): number[] | undefined {
  const values = names.map(name => integer(member(node, name), source));
  return values.every(value => value !== undefined) ? values as number[] : undefined;
}

const vitestCounts = ["numTotalTests", "numPassedTests", "numFailedTests", "numPendingTests", "numTodoTests"] as const;
const suiteCounts = ["numTotalTestSuites", "numPassedTestSuites", "numFailedTestSuites", "numPendingTestSuites"] as const;
const assertionFields = ["ancestorTitles", "fullName", "status", "title", "duration", "failureMessages", "meta"];
function silentVitest(node: JsonNode, source: string): boolean {
  const ancestors = member(node, "ancestorTitles"), title = scalar(member(node, "title"));
  return knownFields(node, assertionFields) && scalar(member(node, "status")) === "passed" &&
    emptyArray(member(node, "failureMessages")) && emptyObject(member(node, "meta")) &&
    duration(member(node, "duration"), source) && boundedString(member(node, "title")) &&
    boundedString(member(node, "fullName")) && ancestors?.kind === "array" && ancestors.items.length <= 32 &&
    ancestors.items.every(value => boundedString(value)) &&
    scalar(member(node, "fullName")) === [...ancestors.items.map(value => scalar(value)), title].join(" ");
}
function vitest(context: Context, root: ObjectNode): boolean {
  const suites = member(root, "testResults"), counts = countFields(root, vitestCounts, context.source);
  const groups = countFields(root, suiteCounts, context.source);
  if (scalar(member(root, "success")) !== true || !counts || !groups || counts[2] !== 0 || groups[2] !== 0 ||
      counts[0] !== counts.slice(1).reduce((a, b) => a + b, 0) || groups[0] !== groups.slice(1).reduce((a, b) => a + b, 0) ||
      !object(member(root, "snapshot")) || suites?.kind !== "array" || !suites.items.length || suites.items.length > 256) return false;
  const observed = [0, 0, 0, 0];
  originalFields(context, root, ["testResults"], "/", "report");
  for (const [index, suite] of suites.items.entries()) {
    const assertions = member(suite, "assertionResults"), pointer = "/testResults/" + index;
    if (!object(suite) || !boundedString(member(suite, "name")) || assertions?.kind !== "array" ||
        assertions.items.length > 4096 || !["passed", "failed", "pending", "skipped"].includes(String(scalar(member(suite, "status"))))) return false;
    context.lines.push("Suite (source " + pointer + ")");
    originalFields(context, suite, ["assertionResults"], pointer, "suite");
    for (const [ordinal, assertion] of assertions.items.entries()) {
      const status = scalar(member(assertion, "status"));
      const slot = ["passed", "failed", "skipped", "todo"].indexOf(String(status));
      if (!object(assertion) || slot < 0 || !boundedString(member(assertion, "fullName")) ||
          !boundedString(member(assertion, "title")) || ++context.count > 4096) return false;
      observed[slot]!++;
      const path = pointer + "/assertionResults/" + ordinal;
      if (silentVitest(assertion, context.source)) {
        context.abbreviated++;
        context.lines.push("reported pass (source " + path + "): " + context.source.slice(...member(assertion, "fullName")!.span));
      } else originalRecord(context, assertion, path);
    }
  }
  return context.count === counts[0] && observed.every((value, i) => value === counts[i + 1]);
}

const specFields = ["title", "ok", "tags", "tests", "id", "file", "line", "column"];
const testFields = ["timeout", "annotations", "expectedStatus", "projectId", "projectName", "results", "status"];
const resultFields = ["workerIndex", "parallelIndex", "status", "duration", "errors", "stdout", "stderr", "retry", "startTime", "annotations", "attachments"];
function silentPlaywright(spec: JsonNode, source: string): JsonNode | undefined {
  const tests = member(spec, "tests");
  if (!knownFields(spec, specFields) || scalar(member(spec, "ok")) !== true || !emptyArray(member(spec, "tags")) ||
      !boundedString(member(spec, "title")) || !boundedString(member(spec, "id")) || !boundedString(member(spec, "file")) ||
      !countFields(spec, ["line", "column"], source) || tests?.kind !== "array" || tests.items.length !== 1) return;
  const test = tests.items[0]!;
  const results = member(test, "results");
  if (!knownFields(test, testFields) || scalar(member(test, "status")) !== "expected" ||
      scalar(member(test, "expectedStatus")) !== "passed" || !emptyArray(member(test, "annotations")) ||
      !boundedString(member(test, "projectId"), true) || !boundedString(member(test, "projectName"), true) ||
      integer(member(test, "timeout"), source) === undefined || results?.kind !== "array" || results.items.length !== 1) return;
  const result = results.items[0]!;
  if (!knownFields(result, resultFields) || scalar(member(result, "status")) !== "passed" ||
      integer(member(result, "retry"), source) !== 0 || !countFields(result, ["workerIndex", "parallelIndex", "duration"], source) ||
      !["errors", "stdout", "stderr", "annotations", "attachments"].every(key => emptyArray(member(result, key))) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/u.test(String(scalar(member(result, "startTime"))))) return;
  return test;
}
function playwright(context: Context, root: ObjectNode): boolean {
  const suites = member(root, "suites"), stats = member(root, "stats");
  const counts = stats && countFields(stats, ["expected", "unexpected", "flaky", "skipped"], context.source);
  if (!object(member(root, "config")) || !object(stats) || !counts || counts[1] !== 0 ||
      !emptyArray(member(root, "errors")) || suites?.kind !== "array" || !suites.items.length) return false;
  const observed = [0, 0, 0, 0];
  let suiteCount = 0;
  originalFields(context, root, ["suites"], "/", "report");
  function visit(suite: JsonNode, pointer: string, depth: number): boolean {
    const specs = member(suite, "specs"), children = member(suite, "suites");
    if (!object(suite) || depth > 16 || ++suiteCount > 256 || !boundedString(member(suite, "title")) ||
        !boundedString(member(suite, "file")) || specs?.kind !== "array" ||
        (children !== undefined && children.kind !== "array")) return false;
    context.lines.push("Suite (source " + pointer + ")");
    originalFields(context, suite, ["specs", "suites"], pointer, "suite");
    if (!specs.items.length) context.lines.push("specs: empty (" + pointer + "/specs)");
    for (const [index, spec] of specs.items.entries()) {
      const tests = member(spec, "tests"), path = pointer + "/specs/" + index;
      if (!object(spec) || !boundedString(member(spec, "title")) || tests?.kind !== "array" ||
          !tests.items.length || tests.items.length > 16) return false;
      for (const test of tests.items) {
        const slot = ["expected", "unexpected", "flaky", "skipped"].indexOf(String(scalar(member(test, "status"))));
        if (!object(test) || slot < 0 || ++context.count > 4096) return false;
        observed[slot]!++;
      }
      const silent = silentPlaywright(spec, context.source);
      if (silent) {
        context.abbreviated++;
        const raw = (node: JsonNode, key: string): string => context.source.slice(...member(node, key)!.span);
        context.lines.push("reported pass (source " + path + "): " + raw(spec, "title") +
          "; id: " + raw(spec, "id") + "; file: " + raw(spec, "file") + "; line: " + raw(spec, "line") +
          "; column: " + raw(spec, "column") + "; projectId: " + raw(silent, "projectId") + "; projectName: " + raw(silent, "projectName"));
      } else originalRecord(context, spec, path);
    }
    if (children?.kind === "array") {
      if (!children.items.length) context.lines.push("suites: empty (" + pointer + "/suites)");
      for (const [index, child] of children.items.entries()) if (!visit(child, pointer + "/suites/" + index, depth + 1)) return false;
    }
    return true;
  }
  for (const [index, suite] of suites.items.entries()) if (!visit(suite, "/suites/" + index, 0)) return false;
  return observed.every((value, i) => value === counts[i]);
}

/** Pure, bounded presentation. The captured-shell relay independently requires complete exit-0 stdout and empty stderr. */
export function createTestReportSummary(source: string, family: TestReportFamily): TestReportSummary | undefined {
  if (!safeJsonText(source)) return;
  const root = parseJson(source);
  if (!object(root)) return;
  const context: Context = { source, lines: [], count: 0, abbreviated: 0, retained: 0 };
  const valid = family === "vitest" ? vitest(context, root) : family === "playwright" ? playwright(context, root) : false;
  if (!valid || context.count < 2 || !context.abbreviated) return;
  const text = "# " + (family === "vitest" ? "Vitest" : "Playwright") + " JSON summary\n" +
    "Reported tests: " + context.count + "; abbreviated passed records: " + context.abbreviated + "; original test records: " + context.retained + ".\n" +
    "Only known passed records without reported diagnostics are abbreviated. Missing retry history is not inferred; full JSON remains available.\n\n" +
    context.lines.join("\n") + "\n";
  const inputBytes = Buffer.byteLength(source, "utf8"), outputBytes = Buffer.byteLength(text, "utf8");
  if (outputBytes >= inputBytes) return;
  return { text, family, count: context.count, abbreviated: context.abbreviated, retained: context.retained, inputBytes, outputBytes };
}
