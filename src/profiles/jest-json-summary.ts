import { fields, parseJson, scalar, type JsonNode } from "../core/structured-json.js";
import { member, safeJsonText } from "./kubectl-pods-json-model.js";

// Reuses source-span admission and per-suite pass counting from this MIT
// repository's test-report-summary.ts at 6246fd95432c59e2afb1c11058702b5138a9e5b0.
// The Jest grammar is bounded to the retained Jest 30.2.0 W03 captures
// (fixtures/test-reports/SOURCES.md); no historical encoder is used.
type ObjectNode = Extract<JsonNode, { kind: "object" }>;
const object = (node: JsonNode | undefined): node is ObjectNode => node?.kind === "object";
const emptyArray = (node: JsonNode | undefined): boolean => node?.kind === "array" && node.items.length === 0;
const text = (node: JsonNode | undefined): node is Extract<JsonNode, { kind: "scalar" }> =>
  typeof scalar(node) === "string" && (scalar(node) as string).length > 0 && (scalar(node) as string).length <= 16384;
const exactInteger = (source: string, node: JsonNode | undefined): number | undefined => {
  const value = scalar(node);
  return node && typeof value === "number" && Number.isSafeInteger(value) && value >= 0 &&
    /^(?:0|[1-9][0-9]*)$/u.test(source.slice(...node.span)) ? value : undefined;
};
const duration = (source: string, node: JsonNode | undefined): boolean => {
  const value = scalar(node);
  return !!node && typeof value === "number" && Number.isFinite(value) && value >= 0 &&
    /^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/u.test(source.slice(...node.span));
};
const rootCounts = ["numTotalTests", "numPassedTests", "numFailedTests", "numPendingTests", "numTodoTests",
  "numTotalTestSuites", "numPassedTestSuites", "numFailedTestSuites", "numPendingTestSuites", "numRuntimeErrorTestSuites"];
const assertionKeys = ["ancestorTitles", "duration", "failing", "failureDetails", "failureMessages", "fullName", "invocations",
  "location", "numPassingAsserts", "retryReasons", "startAt", "status", "title"];
const snapshotKeys = ["added", "didUpdate", "failure", "filesAdded", "filesRemoved", "filesRemovedList", "filesUnmatched",
  "filesUpdated", "matched", "total", "unchecked", "uncheckedKeysByFile", "unmatched", "updated"];

function silentPass(source: string, node: ObjectNode): boolean {
  const ancestors = member(node, "ancestorTitles"), title = member(node, "title");
  return fields(node, assertionKeys, assertionKeys) !== undefined && scalar(member(node, "status")) === "passed" &&
    scalar(member(node, "failing")) === false && exactInteger(source, member(node, "invocations")) === 1 &&
    ["failureDetails", "failureMessages", "retryReasons"].every(key => emptyArray(member(node, key))) &&
    scalar(member(node, "location")) === null && duration(source, member(node, "duration")) &&
    exactInteger(source, member(node, "startAt")) !== undefined && exactInteger(source, member(node, "numPassingAsserts")) !== undefined &&
    text(title) && text(member(node, "fullName")) && ancestors?.kind === "array" && ancestors.items.length <= 32 &&
    ancestors.items.every(text) && scalar(member(node, "fullName")) === [...ancestors.items.map(scalar), scalar(title)].join(" ");
}

function routineSnapshot(source: string, node: JsonNode): boolean {
  return fields(node, snapshotKeys, snapshotKeys) !== undefined && snapshotKeys.every(key => {
    const value = member(node, key);
    return key === "didUpdate" || key === "failure" ? scalar(value) === false :
      key === "filesRemovedList" || key === "uncheckedKeysByFile" ? emptyArray(value) : exactInteger(source, value) === 0;
  });
}

/** Keep the source lexemes, including unknown fields and arbitrary nested diagnostics. */
function originalFields(source: string, node: ObjectNode, omitted: readonly string[]): string {
  return "{" + node.entries.filter(entry => !omitted.includes(entry.name)).map(entry =>
    source.slice(...entry.key.span) + ":" + source.slice(...entry.value.span)).join(",") + "}";
}

export interface JestJsonSummary {
  readonly text: string;
  readonly count: number;
  readonly abbreviated: number;
  readonly retained: number;
}

/** Pure successful-report presentation. Process status, native stderr and verified raw are independent CLI gates. */
export function createJestJsonSummary(source: string): JestJsonSummary | undefined {
  if (!safeJsonText(source)) return;
  const root = parseJson(source);
  if (!object(root) || scalar(member(root, "success")) !== true || scalar(member(root, "wasInterrupted")) !== false) return;
  const totals = rootCounts.map(key => exactInteger(source, member(root, key)));
  if (totals.some(value => value === undefined)) return;
  const [total, passed, failed, pending, todo, suiteTotal, suitePassed, suiteFailed, suitePending, runtimeErrors] = totals as number[];
  const suites = member(root, "testResults"), snapshot = member(root, "snapshot"), handles = member(root, "openHandles");
  if (total === undefined || passed === undefined || pending === undefined || todo === undefined ||
      total < 2 || total > 4096 || failed !== 0 || total !== passed + pending + todo ||
      suiteFailed !== 0 || suitePending !== 0 || runtimeErrors !== 0 || suiteTotal !== suitePassed ||
      suites?.kind !== "array" || suites.items.length !== suiteTotal || !suites.items.length || suites.items.length > 256 ||
      !object(snapshot) || handles?.kind !== "array") return;
  const omitted = [...rootCounts, "testResults", "success", "wasInterrupted"];
  if (exactInteger(source, member(root, "startTime")) !== undefined) omitted.push("startTime");
  if (emptyArray(handles)) omitted.push("openHandles");
  const noSnapshots = routineSnapshot(source, snapshot);
  if (noSnapshots) omitted.push("snapshot");
  const metadata = originalFields(source, root, omitted);
  const lines = ["Tests: total=" + total + "; passed=" + passed + "; failed=0; skipped=" + pending + "; todo=" + todo,
    "Suites: " + suitePassed + " passed, " + suiteTotal + " total; 0 runtime errors."];
  if (noSnapshots) lines.push("Snapshots: 0 total.");
  if (metadata !== "{}") lines.push("report /:\n" + metadata);
  const observed = [0, 0, 0], names = new Set<string>();
  let count = 0, abbreviated = 0, retained = 0;
  for (const [index, suite] of suites.items.entries()) {
    const name = member(suite, "name"), assertions = member(suite, "assertionResults");
    if (!object(suite) || !text(name) || names.has(scalar(name) as string) ||
        !["passed", "focused"].includes(String(scalar(member(suite, "status")))) ||
        assertions?.kind !== "array" || !assertions.items.length) return;
    names.add(scalar(name) as string);
    const omit = ["assertionResults"];
    for (const key of ["startTime", "endTime"]) if (duration(source, member(suite, key))) omit.push(key);
    for (const key of ["message", "summary"]) if (scalar(member(suite, key)) === "") omit.push(key);
    lines.push("suite /testResults/" + index + ":\n" + originalFields(source, suite, omit));
    let passes = 0;
    for (const [ordinal, assertion] of assertions.items.entries()) {
      const slot = ["passed", "pending", "todo"].indexOf(String(scalar(member(assertion, "status"))));
      if (!object(assertion) || slot < 0 || !text(member(assertion, "title")) || !text(member(assertion, "fullName")) || ++count > 4096) return;
      observed[slot]!++;
      if (silentPass(source, assertion)) { abbreviated++; passes++; }
      else {
        retained++;
        lines.push("test record (original JSON, assertionResults/" + ordinal + "):\n" + source.slice(...assertion.span));
      }
    }
    if (passes) lines.push("reported silent passes assertionResults: " + passes);
  }
  if (count !== total || observed[0] !== passed || observed[1] !== pending || observed[2] !== todo || !abbreviated) return;
  const result = "# Jest JSON summary\nTests: " + count + "; grouped passes: " + abbreviated + "; retained records: " + retained + ".\n" +
    "Only reported single-invocation silent passes are counted by suite. Retry/skip/other records are original JSON. Full stdout keeps all names and metadata; stderr is separate.\n\n" +
    lines.join("\n") + "\n";
  if (Buffer.byteLength(result) >= Buffer.byteLength(source)) return;
  return { text: result, count, abbreviated, retained };
}
