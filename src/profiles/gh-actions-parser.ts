import { iterateLines } from "../core/lines.js";
import type { Span } from "../core/types.js";
import { ghActionsPreambleLength } from "./gh-actions-preamble.js";

export const GH_ACTIONS_MAX_INPUT_BYTES = 16 * 1024 * 1024;
export interface GhActionsRow {
  readonly line: number;
  /** Complete original row, including its exact line ending. */
  readonly span: Span;
  readonly bodySpan: Span;
  readonly job: string;
  readonly step: string;
  readonly timestamp: string;
  readonly body: string;
  /** Observed contiguous block, not a GitHub job ID. */
  readonly occurrence: number;
}
export interface GhActionsJob {
  readonly occurrence: number;
  readonly label: string;
  readonly rows: GhActionsRow[];
  readonly lineStart: number;
  lineEnd: number;
}
export interface GhActionsLog {
  readonly rows: GhActionsRow[];
  readonly jobs: GhActionsJob[];
  readonly inputBytes: number;
  /** Qualified progress controls on physical source line 1, retained in rows[0].span. */
  readonly terminalPreamble?: Span;
}

const unsafeLabel = /[\x00-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u;
const metadata = /^([^\t]+)\t([^\t]+)\t(.*)$/su;
const timestampFrame = /^(\ufeff?(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z))( ?)(.*)$/su;
function validTimestamp(value: string): boolean {
  const [date, time] = value.split("T");
  if (!date || !time || !/^\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/u.test(time)) return false;
  const [year, month, day] = date.split("-").map(Number), [hour, minute, second] = time.slice(0, 8).split(":").map(Number);
  if (year === undefined || month === undefined || day === undefined || hour === undefined || minute === undefined || second === undefined ||
      month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** No I/O. Unknown framing remains native; all accepted bytes have original UTF-16 spans. */
export function parseGhActionsLog(output: string): GhActionsLog | undefined {
  const inputBytes = Buffer.byteLength(output, "utf8");
  if (!output || inputBytes > GH_ACTIONS_MAX_INPUT_BYTES || /[\ud800-\udfff]/u.test(output)) return;
  const preamble = ghActionsPreambleLength(output);
  if (preamble === undefined) return;
  const rows: GhActionsRow[] = [], jobs: GhActionsJob[] = [];
  let current: GhActionsJob | undefined, previousTimestamp = "";
  for (const source of iterateLines(output)) {
    const progress = rows.length === 0 ? preamble : 0;
    const firstBom = rows.length === 0 && source.text.startsWith("\ufeff", progress) ? 1 : 0;
    const match = metadata.exec(source.text.slice(progress + firstBom));
    if (!match) return;
    const [, job, step, payload] = match;
    if (job === undefined || step === undefined || payload === undefined || unsafeLabel.test(job) || unsafeLabel.test(step)) return;
    const time = timestampFrame.exec(payload);
    const originalTime = time?.[1] ?? "", timestamp = time?.[2] ?? "", space = time?.[3] ?? "", body = time?.[4] ?? payload;
    if (time ? !validTimestamp(timestamp) :
        /^\ufeff?\d{4}-\d{2}-\d{2}T/u.test(payload) || !current || current.label !== job || rows.at(-1)?.step !== step) return;
    // gh also prefixes embedded newlines from a log record. Such payload rows
    // have no timestamp. Admit them only inside a previously verified frame;
    // missing/malformed timestamps cannot establish a new source boundary.
    const runner = /^(?:##\[group\])?Current runner version:/u.test(body);
    // Label changes, clock rollback and runner restarts are separate observations.
    // Equal labels are never treated as proof of GitHub identity or a retry relation.
    if (!current || current.label !== job || (timestamp !== "" && timestamp < previousTimestamp) || (runner && current.rows.length > 0)) {
      current = { occurrence: jobs.length + 1, label: job, rows: [], lineStart: rows.length + 1, lineEnd: rows.length + 1 };
      jobs.push(current);
    }
    const bodyStart = source.span[0] + progress + firstBom + job.length + step.length + originalTime.length + space.length + 2;
    const row: GhActionsRow = { line: rows.length + 1, span: source.span, bodySpan: [bodyStart, bodyStart + body.length],
      job, step, timestamp: originalTime, body, occurrence: current.occurrence };
    rows.push(row);
    current.rows.push(row);
    current.lineEnd = row.line;
    if (timestamp) previousTimestamp = timestamp;
  }
  return rows.length ? { rows, jobs, inputBytes, ...(preamble ? { terminalPreamble: [0, preamble] as Span } : {}) } : undefined;
}

/** Escape controls, rather than replaying terminal instructions from moved excerpts. */
export function ghActionsDisplay(value: string): string {
  return value.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069]/gu, char => {
    const n = char.charCodeAt(0);
    return n < 256 ? `\\x${n.toString(16).padStart(2, "0")}` : `\\u${n.toString(16).padStart(4, "0")}`;
  });
}

export function ghActionsVisibleBody(row: GhActionsRow): string {
  // Only the detection copy loses ANSI. The stored body/span is always original.
  return row.body.replace(/\x1b\[[0-?]*[ -/]*[@-~]/gu, "");
}
