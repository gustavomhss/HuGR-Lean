import { lines } from "./lines.js";

function duration(value: string | undefined): boolean {
  return value !== undefined && /^(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value) &&
    Number.isFinite(Number(value));
}

const diagnosticField = /^  [A-Za-z][A-Za-z0-9_]*:(?: .*)?$/;

/**
 * A partial presentation of a complete, flat Node TAP 13 report with passes and failures.
 * The caller owns execution facts, smaller-byte acceptance, original retention and recall.
 * Only silent passing blocks are omitted; retained text is copied from original spans.
 */
export function summarizeFailedTap(output: string): string | undefined {
  // Accept LF or consistent CRLF, without cleaning controls from the evidence.
  if (/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(output) ||
      /\r(?!\n)/.test(output) || (output.includes("\r") && /(^|[^\r])\n/.test(output))) return;
  const rows = lines(output), failures: string[] = [];
  let cursor = 0, passed = 0, failed = 0;
  function take(text: string): boolean {
    if (rows[cursor]?.text !== text) return false;
    cursor++;
    return true;
  }
  function field(prefix: string): string | undefined {
    const row = rows[cursor]?.text;
    if (row === undefined || !row.startsWith(prefix)) return;
    cursor++;
    return row.slice(prefix.length);
  }
  if (!take("TAP version 13")) return;
  while (rows[cursor]?.text.startsWith("# Subtest: ")) {
    const start = cursor, name = field("# Subtest: ");
    if (!name || /(?:^|\s)#\s*(?:SKIP|TODO)\b/i.test(name)) return;
    const number = passed + failed + 1;
    const isFailure = rows[cursor]?.text === `not ok ${number} - ${name}`;
    if (!take(`${isFailure ? "not ok" : "ok"} ${number} - ${name}`) || !take("  ---") ||
        !duration(field("  duration_ms: ")) || !take("  type: 'test'")) return;
    if (isFailure) {
      const body = cursor;
      // YAML values remain opaque. Only exact two-space document delimiters end
      // the block; deeper lookalikes are diagnostic content, copied unchanged.
      // Base-level field rows and their indented continuations cannot become TAP.
      if (!diagnosticField.test(rows[cursor]?.text ?? "")) return;
      while (rows[cursor]?.text !== "  ...") {
        const row = rows[cursor]?.text;
        if (row === undefined || (!diagnosticField.test(row) &&
            !row.startsWith("    "))) return;
        cursor++;
      }
      if (cursor === body || !take("  ...")) return;
      failures.push(output.slice(rows[start]!.span[0], rows[cursor - 1]!.span[1]));
      failed++;
    } else {
      // Any extra diagnostic, comment or directive makes this block ineligible.
      if (!take("  ...")) return;
      passed++;
    }
  }
  if (passed === 0 || failed === 0) return;
  const footer = cursor, tests = passed + failed;
  if (!take(`1..${tests}`)) return;
  for (const [key, count] of [["tests", tests], ["suites", 0], ["pass", passed],
    ["fail", failed], ["cancelled", 0], ["skipped", 0], ["todo", 0]] as const) {
    if (!take(`# ${key} ${count}`)) return;
  }
  if (!duration(field("# duration_ms ")) || cursor !== rows.length) return;
  const newline = output.includes("\r") ? "\r\n" : "\n";
  const notice = `# lean: ${passed} passing test${passed === 1 ? "" : "s"} without diagnostics omitted.${newline}`;
  return output.slice(...rows[0]!.span) + notice + failures.join("") + output.slice(rows[footer]!.span[0]);
}
