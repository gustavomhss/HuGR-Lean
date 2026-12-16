import { stripVTControlCharacters } from "node:util";
import { recallFind, renderMatches, sourceRows, validateLiteral } from "./recall-find.js";
import { recallLines } from "./index.js";

type Query = (text: string) => string;
type TestRow = { name: string; durationMs?: number; failed: boolean };

function number(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError(name + " must be an integer from " + min + " to " + max);
  }
  return value;
}

// Only strip display formatting for recognition. Every returned character
// comes from the original row, including indentation, color and CRLF.
function clean(row: string): string {
  return stripVTControlCharacters(row).trim();
}

function testRow(rows: string[], index: number): TestRow | undefined {
  const row = clean(rows[index]!);
  const tap = /^(not ok|ok) \d+ - (.+)$/u.exec(row);
  if (tap) {
    const result: TestRow = { name: tap[2]!, failed: tap[1] === "not ok" };
    if (clean(rows[index + 1] ?? "") === "---") {
      const timing = /^duration_ms:\s*(\d+(?:\.\d+)?)$/u.exec(clean(rows[index + 2] ?? ""));
      if (timing) result.durationMs = Number(timing[1]);
    }
    return result;
  }
  const spec = /^([✔✖✓✗]) (.+) \((\d+(?:\.\d+)?)ms\)$/u.exec(row);
  // Node repeats the failed row after a location in its final error report.
  // Ignore only that presentation, never deduplicate actual runs by name.
  if (spec && spec[1] === "✖" && /^test at .+:\d+:\d+$/u.test(clean(rows[index - 1] ?? ""))) return undefined;
  if (spec) return { name: spec[2]!, durationMs: Number(spec[3]), failed: "✖✗".includes(spec[1]!) };
  const go = /^--- (PASS|FAIL|SKIP): (.+) \((\d+(?:\.\d+)?)s\)$/u.exec(row);
  if (go) return { name: go[2]!, durationMs: Number(go[3]) * 1000, failed: go[1] === "FAIL" };
  const rust = /^test (.+) \.\.\. (ok|FAILED|ignored)$/u.exec(row);
  if (rust) return { name: rust[1]!, failed: rust[2] === "FAILED" };
  return undefined;
}

function errors(row: string): boolean {
  // Look for diagnostic markers, not arbitrary mentions in passing names.
  if (/^(?:# Subtest:|ℹ |(?:[0-9]+ |no )errors?\b)/iu.test(row)) return false;
  return /^(?:not ok\b|✖|FAIL(?:ED)?\b|panic:|Traceback \(most recent call last\):)|(?:^|[\s:[(])(?:error|fatal|exception|[\w.]+(?:Error|Exception))(?=[:\]\s(]|$)/iu.test(row);
}

function slowest(rows: string[], count: number): string {
  const top: { index: number; duration: number }[] = [];
  let timedTests = 0;
  for (let index = 0; index < rows.length; index++) {
    const duration = testRow(rows, index)?.durationMs;
    if (duration === undefined || !Number.isFinite(duration)) continue;
    timedTests++;
    const position = top.findIndex(other => other.duration < duration);
    if (position === -1 && top.length === count) continue;
    top.splice(position === -1 ? top.length : position, 0, { index, duration });
    if (top.length > count) top.pop();
  }
  return renderMatches(rows, top.map(item => item.index), 0, {
    timedTests, durations: new Map(top.map(item => [item.index, item.duration])),
  });
}

/** Compile before reading a record. Invalid selectors must never fall back to a full dump. */
export function recallQuery(options: Record<string, unknown>): Query {
  for (const key of Object.keys(options)) {
    if (!["lines", "find", "test", "around", "slowest", "errors", "context"].includes(key)) throw new Error("Unknown recall selector");
  }
  const { lines, find, test, around, slowest: count, errors: diagnostics, context } = options;
  const selectors = [lines, find, test, around, count, diagnostics].filter(value => value !== undefined);
  if (selectors.length > 1) throw new Error("recall selectors are mutually exclusive");
  if (context !== undefined && (!selectors.length || lines !== undefined || count !== undefined)) {
    throw new Error("context requires find, test, errors or around");
  }
  if (lines !== undefined && typeof lines !== "string") throw new TypeError("lines must be a string");
  if (!selectors.length || typeof lines === "string") return text => recallLines(text, lines);
  if (count !== undefined) {
    const limit = number(count, "slowest", 1, 10);
    return text => slowest(sourceRows(text), limit);
  }
  const radius = context === undefined ? 2 : number(context, "context", 0, 100);
  if (around !== undefined) {
    const line = number(around, "around", 1, Number.MAX_SAFE_INTEGER);
    return text => {
      const rows = sourceRows(text);
      return renderMatches(rows, line <= rows.length ? [line - 1] : [], radius);
    };
  }
  if (find !== undefined || test !== undefined) {
    const term = find !== undefined ? find : test;
    if (typeof term !== "string") throw new TypeError("search text must be a string");
    validateLiteral(term, find !== undefined ? "find" : "test");
    if (find !== undefined) return text => recallFind(text, term, radius);
    return text => {
      const rows = sourceRows(text);
      const matches: number[] = [];
      for (let i = 0; i < rows.length; i++) if (testRow(rows, i)?.name.includes(term)) matches.push(i);
      return renderMatches(rows, matches, radius);
    };
  }
  if (diagnostics !== true) throw new TypeError("errors must be true");
  return text => {
    const rows = sourceRows(text);
    const matches: number[] = [];
    for (let i = 0; i < rows.length; i++) {
      const result = testRow(rows, i);
      if (result ? result.failed : errors(clean(rows[i]!))) matches.push(i);
    }
    return renderMatches(rows, matches, radius);
  };
}
