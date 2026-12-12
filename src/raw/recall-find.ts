export type RecallFindRange = { startLine: number; endLine: number; text: string };
export type RecallFindResult = {
  status: "complete" | "no_match" | "truncated" | "oversized";
  totalLines: number;
  /** Number of original lines containing the literal, not substring occurrences. */
  matchedLines: number;
  returnedMatchedLines: number;
  contextLines: 2;
  ranges: RecallFindRange[];
  truncated: boolean;
  limit: "none" | "ranges" | "bytes";
};

const CONTEXT = 2, MAX_RANGES = 10, MAX_BYTES = 8192, MAX_FIND_BYTES = 256;

/** A bounded literal search over an already authorized original. No I/O or model calls. */
export function recallFind(text: string, find: string): string {
  if (typeof text !== "string" || typeof find !== "string") throw new TypeError("text and find must be strings");
  if (!find.length || /[\r\n]/u.test(find) || Buffer.byteLength(find, "utf8") > MAX_FIND_BYTES) {
    throw new RangeError("find must be one nonempty line of at most 256 UTF-8 bytes");
  }
  // Keep complete source rows, including CRLF, LF and an unterminated last row.
  // A final LF terminates its row; it does not invent another empty source line.
  const rows = text.match(/[^\n]*\n|[^\n]+$/gu) ?? [];
  const matches: number[] = [];
  for (let index = 0; index < rows.length; index++) if (rows[index]!.includes(find)) matches.push(index);
  const base: RecallFindResult = {
    status: matches.length ? "complete" : "no_match", totalLines: rows.length,
    matchedLines: matches.length, returnedMatchedLines: 0, contextLines: CONTEXT,
    ranges: [], truncated: false, limit: "none",
  };
  // Reserve the longest metadata spellings and maximum count width. Every later
  // result, including truncation, must fit without cutting a source row or JSON.
  const overhead = Buffer.byteLength(JSON.stringify({ ...base, status: "truncated",
    returnedMatchedLines: matches.length, limit: "ranges" }), "utf8") - 2;
  let ranges: RecallFindRange[] = [], limit: RecallFindResult["limit"] = "none";
  for (const matched of matches) {
    let start = Math.max(0, matched - CONTEXT);
    const end = Math.min(rows.length - 1, matched + CONTEXT), last = ranges.at(-1);
    const merge = last !== undefined && start + 1 <= last.endLine + 1;
    if (merge) start = last.startLine - 1;
    else if (ranges.length === MAX_RANGES) { limit = "ranges"; break; }
    if (merge && end + 1 <= last.endLine) continue;
    const selected = rows.slice(start, end + 1);
    // This cheap lower bound avoids serializing a potentially huge single row.
    if (selected.reduce((length, row) => length + row.length, 0) > MAX_BYTES) { limit = "bytes"; break; }
    const range = { startLine: start + 1, endLine: end + 1, text: selected.join("") };
    const candidate = merge ? [...ranges.slice(0, -1), range] : [...ranges, range];
    if (overhead + Buffer.byteLength(JSON.stringify(candidate), "utf8") > MAX_BYTES) { limit = "bytes"; break; }
    ranges = candidate;
  }
  const returnedMatchedLines = matches.filter(index => ranges.some(range =>
    range.startLine <= index + 1 && index + 1 <= range.endLine)).length;
  return JSON.stringify({ ...base, returnedMatchedLines, ranges, truncated: limit !== "none", limit,
    status: limit === "none" ? base.status : ranges.length ? "truncated" : "oversized" });
}
