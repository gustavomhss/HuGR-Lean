import type { GhActionsJob, GhActionsRow } from "./gh-actions-parser.js";
import { ghActionsVisibleBody as visible } from "./gh-actions-parser.js";

const panic = /^(?:panic:|fatal error:)/u;
const packageResult = /^(?:FAIL|ok|\?)\s+\S/u;
const automakeResult = /^(?:FAIL|PASS): \S+$/u;
const automakeSummary = /^FAIL \S+ \(exit status: [1-9]\d*\)$/u;
const processEnd = /^##\[error\]Process completed with exit code \d+\./u;

/** Original contiguous diagnostic rows, before display-budget selection. */
export function ghActionsFailureContext(job: GhActionsJob, position: number,
  isCommand: (body: string) => boolean): GhActionsRow[] {
  const first = job.rows[position]!, firstBody = visible(first);
  const boundary = (row: GhActionsRow): boolean => {
    const body = visible(row);
    return row.step !== first.step || body.startsWith("##[group]") || body === "##[endgroup]" || isCommand(body);
  };
  if (processEnd.test(firstBody) || automakeResult.test(firstBody) || automakeSummary.test(firstBody)) return [first];
  let end = position + 1;

  // Native Node TAP indents nested failures; only marker detection ignores it.
  if (/^[ \t]*not ok \d/u.test(firstBody)) {
    const yaml = /^([ \t]+)---\s*$/u.exec(visible(job.rows[end] ?? first));
    while (end < job.rows.length) {
      const row = job.rows[end]!, body = visible(row);
      if (boundary(row) || (!yaml && /^[ \t]*(?:(?:not )?ok \d|\d+\.\.\d+)/u.test(body))) break;
      end++;
      if (yaml && body === `${yaml[1]}...`) break;
      if (!yaml && processEnd.test(body)) break;
    }
    return job.rows.slice(position, end);
  }

  if (firstBody.startsWith("--- FAIL:") || panic.test(firstBody)) {
    let inPanic = panic.test(firstBody);
    while (end < job.rows.length) {
      const row = job.rows[end]!, body = visible(row);
      if (boundary(row)) break;
      if (panic.test(body)) inPanic = true;
      if (!inPanic && !(/^[ \t]/u.test(body) || !body || /^FAIL(?:\s|$)/u.test(body))) break;
      if (inPanic && body.startsWith("--- FAIL:")) break;
      end++;
      if (packageResult.test(body) || processEnd.test(body)) break;
    }
    return job.rows.slice(position, end);
  }

  // Error chains and generic diagnostics have no reliable three-line limit.
  // Retain their command-local range; a display cut must name the exact rest.
  while (end < job.rows.length) {
    const row = job.rows[end]!, body = visible(row);
    if (boundary(row) || /^(?:--- FAIL:|[ \t]*not ok \d|FAILED(?:\s|$))/u.test(body)) break;
    end++;
    if (packageResult.test(body) || processEnd.test(body)) break;
  }
  return job.rows.slice(position, end);
}
