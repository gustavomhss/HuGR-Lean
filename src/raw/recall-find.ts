export type RecallFindRange = { startLine: number; endLine: number; text: string };
export type RecallFindResult = {
  status: "complete" | "no_match" | "truncated" | "oversized";
  totalLines: number;
  /** Number of original lines containing the literal, not substring occurrences. */
  matchedLines: number;
  returnedMatchedLines: number;
  contextLines: number;
  ranges: RecallFindRange[];
  truncated: boolean;
  limit: "none" | "ranges" | "bytes";
};

const MAX_RANGES = 10, MAX_BYTES = 8192, MAX_FIND_BYTES = 256;

/** A bounded literal search over an already authorized original. No I/O or model calls. */
export function recallFind(text: string, find: string, context = 2): string {
  if (typeof text !== "string" || typeof find !== "string") throw new TypeError("text and find must be strings");
  validateLiteral(find, "find");
  if (!Number.isSafeInteger(context) || context < 0 || context > 100) throw new RangeError("context must be 0-100");
  const rows = sourceRows(text);
  const matches: number[] = [];
  for (let index = 0; index < rows.length; index++) if (rows[index]!.includes(find)) matches.push(index);
  return renderMatches(rows, matches, context);
}

export function validateLiteral(find: string, name: string): void {
  if (!find.length || /[\r\n]/u.test(find) || Buffer.byteLength(find, "utf8") > MAX_FIND_BYTES) {
    throw new RangeError(name + " must be one nonempty line of at most 256 UTF-8 bytes");
  }
}

export function sourceRows(text: string): string[] {
  // Keep complete source rows, including CRLF, LF and an unterminated last row.
  // A final LF terminates its row; it does not invent another empty source line.
  return text.match(/[^\n]*\n|[^\n]+$/gu) ?? [];
}

// Ordered by source position unless ranking timed tests. Ranked rows are
// independent, with no context, so adjacent timings never coalesce.
export function renderMatches(rows: string[], matches: number[], context: number,
  ranking?: { timedTests: number; durations: Map<number, number> }): string {
  const base: RecallFindResult = {
    status: matches.length ? "complete" : "no_match", totalLines: rows.length,
    matchedLines: matches.length, returnedMatchedLines: 0, contextLines: context,
    ...(ranking && { timedTests: ranking.timedTests }),
    ranges: [], truncated: false, limit: "none",
  };
  // Reserve the longest metadata spellings and maximum count width. Every later
  // result, including truncation, must fit without cutting a source row or JSON.
  const overhead = Buffer.byteLength(JSON.stringify({ ...base, status: "truncated",
    returnedMatchedLines: matches.length, limit: "ranges" }), "utf8") - 2;
  let ranges: RecallFindRange[] = [], limit: RecallFindResult["limit"] = "none";
  for (const matched of matches) {
    let start = Math.max(0, matched - context);
    const end = Math.min(rows.length - 1, matched + context), last = ranges.at(-1);
    const merge = !ranking && last !== undefined && start + 1 <= last.endLine + 1;
    if (merge) start = last.startLine - 1;
    else if (ranges.length === MAX_RANGES) { limit = "ranges"; break; }
    if (merge && end + 1 <= last.endLine) continue;
    const selected = rows.slice(start, end + 1);
    // This cheap lower bound avoids serializing a potentially huge single row.
    if (selected.reduce((length, row) => length + row.length, 0) > MAX_BYTES) { limit = "bytes"; break; }
    const range = { startLine: start + 1, endLine: end + 1, text: selected.join(""),
      ...(ranking && { durationMs: ranking.durations.get(matched) }) };
    const candidate = merge ? [...ranges.slice(0, -1), range] : [...ranges, range];
    if (overhead + Buffer.byteLength(JSON.stringify(candidate), "utf8") > MAX_BYTES) { limit = "bytes"; break; }
    ranges = candidate;
  }
  const returnedMatchedLines = matches.filter(index => ranges.some(range =>
    range.startLine <= index + 1 && index + 1 <= range.endLine)).length;
  return JSON.stringify({ ...base, returnedMatchedLines, ranges, truncated: limit !== "none", limit,
    status: limit === "none" ? base.status : ranges.length ? "truncated" : "oversized" });
}
