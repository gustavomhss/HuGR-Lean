import type { Span } from "../core/types.js";
import { parseGhActionsLog, ghActionsDisplay as safe, ghActionsVisibleBody as visible } from "./gh-actions-parser.js";
import type { GhActionsJob, GhActionsRow } from "./gh-actions-parser.js";

export interface GhActionsViewOptions { readonly maxViewBytes?: number; readonly logFailed?: boolean }
export interface GhActionsExcerpt {
  readonly lineStart: number;
  readonly lineEnd: number;
  readonly span: Span;
  readonly job: string;
  readonly occurrence: number;
  readonly step: string;
}
export interface GhActionsView {
  readonly text: string;
  readonly excerpts: readonly GhActionsExcerpt[];
  readonly sourceLines: number;
  readonly jobs: number;
  readonly failureLines: readonly number[];
}
const failure = /^(?:--- FAIL:|FAIL(?:\s|$)|##\[error\]|Error:|error(?:\[|:)|npm ERR!|not ok \d|FAILED(?:\s|$)|E\s{3,})/u;
const command = /^(?:##\[group\])?(?:Run )?(?:go test|(?:npm|pnpm|yarn|bun) (?:test|run|build)|cargo (?:test|build)|pytest|python[0-9.]* -m pytest|dotnet (?:test|build)|make(?: |$)|cmake --build|ctest)(?:\s|$)/u;
const packageResult = /^(?:FAIL|ok|\?)\s+(\S+)/u;
function range(rows: readonly GhActionsRow[]): string {
  return rows.length === 1 ? `L${rows[0]!.line}` : `L${rows[0]!.line}–L${rows[rows.length - 1]!.line}`;
}
function locator(row: GhActionsRow): string { return `#${row.occurrence} L${row.line}`; }
function resultSubject(row: GhActionsRow): string | undefined { return packageResult.exec(visible(row))?.[1]; }

/** The caller must verify an exact per-invocation recovery receipt before using this view. */
export function createGhActionsView(output: string, options: GhActionsViewOptions = {}): GhActionsView | undefined {
  const log = parseGhActionsLog(output), budget = options.maxViewBytes ?? 12 * 1024;
  if (!log || !Number.isSafeInteger(budget) || budget < 512 || budget > 16 * 1024) return;
  const failures = log.rows.filter(row => failure.test(visible(row)));
  const chunks: string[] = [], excerpts: GhActionsExcerpt[] = [];
  let bytes = 0;
  function add(text: string): boolean {
    const size = Buffer.byteLength(text);
    if (bytes + size > budget) return false;
    chunks.push(text); bytes += size; return true;
  }
  function excerpt(rows: readonly GhActionsRow[], title: string): boolean {
    if (!rows.length) return false;
    const first = rows[0]!, last = rows[rows.length - 1]!;
    const text = `${title} — #${first.occurrence} ${safe(first.job)} | ${safe(first.step)} | ${range(rows)}\n` +
      rows.map(row => `  L${row.line} ${row.timestamp ? safe(row.timestamp) : "[timestamp unavailable]"} ${safe(row.body)}\n`).join("");
    if (!add(text)) return false;
    excerpts.push({ lineStart: first.line, lineEnd: last.line, span: [first.span[0], last.span[1]],
      job: first.job, occurrence: first.occurrence, step: first.step });
    return true;
  }
  if (!add(`GitHub Actions — compact evidence\n${log.rows.length} original lines; ${log.jobs.length} observed job blocks. Job IDs and conclusions: unknown.\n`)) return;
  if (options.logFailed) add("Only --log-failed output captured; sibling logs were not captured.\n");
  if (log.rows.some(row => row.step === "UNKNOWN STEP")) add("UNKNOWN STEP is the native label; matching commands below are anchors, not inferred steps.\n");
  add("L numbers refer to the original returned by the recovery receipt. Controls are escaped for safe display.\n\n");

  // First failure and its original body precede all inventories and sharing data.
  const covered = new Set<number>();
  for (const event of failures.slice(0, 8)) {
    if (covered.has(event.line)) continue;
    const job = log.jobs[event.occurrence - 1]!;
    const position = job.rows.indexOf(event);
    const after = failureContext(job, position);
    let shown = 0;
    for (let count = Math.min(after.length, 128); count >= 1; count--) {
      if (Buffer.byteLength(after.slice(0, count).map(row => `${row.timestamp} ${safe(row.body)}\n`).join("")) > budget * 0.6) continue;
      if (excerpt(after.slice(0, count), "Emitted failure")) { shown = count; break; }
    }
    if (!shown) add(`Emitted failure — #${event.occurrence} ${safe(event.job)} | ${safe(event.step)} | L${event.line} (body in original)\n`);
    after.slice(0, shown).forEach(row => covered.add(row.line));
    if (shown < after.length) add(`Failure continuation: ${range(after.slice(shown))} in the original recovery entry.\n`);
    if (bytes > budget * 0.44) break;
  }
  if (!failures.length) {
    add("No recognized failure marker in this capture; this does not establish job success.\n");
    for (const job of log.jobs.slice(0, 6)) {
      const anchor = job.rows.find(row => command.test(visible(row))) ?? job.rows[0]!;
      excerpt([anchor], "Observed command or first source row");
      const tail = job.rows.at(-1)!;
      if (tail.line !== anchor.line) excerpt([tail], "Last source row");
      if (bytes > budget * 0.6) break;
    }
  }

  // Explicitly align recognized result subjects, preserving each native result.
  // With UNKNOWN STEP, an exact preceding command anchor is required.
  const failureSubjects = new Set(failures.map(resultSubject).filter((x): x is string => x !== undefined));
  const emitted = new Set<number>();
  for (const failed of failures.slice(0, 32)) {
    const failedJob = log.jobs[failed.occurrence - 1]!;
    const commands = failedJob.rows.filter(row => row.line < failed.line && command.test(visible(row)));
    const prior = commands.filter(row => visible(row).startsWith("##[group]Run ")).at(-1) ?? commands.at(-1);
    const named = failed.step !== "UNKNOWN STEP";
    if (!named && !prior) continue;
    if (resultSubject(failed) && !covered.has(failed.line) && !emitted.has(failed.line)) {
      excerpt([failed], "Emitted package result"); emitted.add(failed.line);
    }
    if (prior && !emitted.has(prior.line)) {
      excerpt([prior], "Observed command anchor"); emitted.add(prior.line);
    }
    for (const sibling of log.jobs) {
      if (sibling.occurrence === failed.occurrence || sibling.label === failedJob.label) continue;
      const anchorCandidates = prior ? sibling.rows.filter(row => row.body === prior.body && row.step === prior.step) : [];
      const unambiguous = prior && failedJob.rows.filter(row => row.body === prior.body && row.step === prior.step).length === 1;
      const anchor = unambiguous && anchorCandidates.length === 1 ? anchorCandidates[0] : undefined;
      const sameStep = named && uniqueStep(failedJob, failed.step) && uniqueStep(sibling, failed.step);
      if (!anchor && !sameStep) continue;
      const scope = sibling.rows.filter(row => row.step === failed.step && (!anchor || row.line >= anchor.line));
      const results = scope.filter(row => failureSubjects.has(resultSubject(row) ?? ""));
      if (!results.length && sameStep) {
        const last = scope.at(-1);
        if (last) results.push(last);
      }
      if (anchor && !emitted.has(anchor.line)) {
        excerpt([anchor], "Exact common command anchor"); emitted.add(anchor.line);
      }
      for (const result of results.slice(0, 2)) {
        if (emitted.has(result.line)) continue;
        excerpt([result], named ? `Reported step comparison: ${safe(failed.step)}` : "Same command anchor; observed package result");
        emitted.add(result.line);
      }
    }
    if (bytes > budget * 0.78) break;
  }
  add("\nObserved blocks (labels may repeat; each occurrence stays separate)\n");
  for (const job of log.jobs.slice(0, 30)) {
    const count = failures.filter(row => row.occurrence === job.occurrence).length;
    add(`#${job.occurrence} ${safe(job.label)} — L${job.lineStart}–L${job.lineEnd}; ${count} emitted failure marker(s); conclusion unknown\n`);
  }
  if (log.jobs.length > 30) add(`${log.jobs.length - 30} more blocks are retained in the original.\n`);

  // Exact payload equality only. Every listed occurrence retains its own source
  // line, including repetition inside a single job; equal labels prove no identity.
  const groups = new Map<string, GhActionsRow[]>();
  for (const row of log.rows) {
    if (row.body.length < 10 || row.body.length > 700) continue;
    const key = JSON.stringify([row.step, row.body]), group = groups.get(key);
    if (group) group.push(row); else groups.set(key, [row]);
  }
  const shared = [...groups.values()].filter(group => new Set(group.map(row => row.job)).size > 1)
    .sort((a, b) => Number(command.test(visible(b[0]!))) - Number(command.test(visible(a[0]!))) || b.length - a.length);
  if (shared.length) add("\nShared payloads (exact text; source occurrences below)\n");
  for (const group of shared.slice(0, 6)) {
    const first = group[0]!, locations = group.slice(0, 15).map(locator).join(", ");
    const extra = group.length > 15 ? `; ${group.length - 15} additional occurrences retained in original` : "";
    if (!add(`${safe(first.step)}: ${safe(first.body)}\n  ${locations}${extra}\n`)) break;
  }
  // Reserve a complete ending, never print a deceptively complete clipped line.
  add("\nAll omitted text, original ordering and line endings remain in the verified recovery entry.\n");
  const text = chunks.join("");
  if (Buffer.byteLength(text) >= log.inputBytes || !excerpts.length) return;
  return { text, excerpts, sourceLines: log.rows.length, jobs: log.jobs.length, failureLines: failures.map(row => row.line) };
}

function uniqueStep(job: GhActionsJob, step: string): boolean {
  let runs = 0, previous = "";
  for (const row of job.rows) {
    if (row.step === step && previous !== step) runs++;
    previous = row.step;
  }
  return runs === 1;
}


function failureContext(job: GhActionsJob, position: number): GhActionsRow[] {
  const first = job.rows[position]!;
  if (!visible(first).startsWith("--- FAIL:")) return job.rows.slice(position, position + 4).filter(row => row.step === first.step);
  let end = position + 1;
  while (end < job.rows.length) {
    const row = job.rows[end]!, body = visible(row);
    if (row.step !== first.step || !(/^[ \t]/u.test(body) || !body || /^FAIL(?:\s|$)/u.test(body))) break;
    end++;
  }
  return job.rows.slice(position, end);
}
