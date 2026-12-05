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
  const prioritized = [...failures].sort((a, b) => failurePriority(a) - failurePriority(b) || a.line - b.line);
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
  if (log.terminalPreamble) add(`${Buffer.byteLength(output.slice(...log.terminalPreamble))} bytes of native progress controls retained in original source line 1.\n`);
  if (options.logFailed) add("Only --log-failed output captured; sibling logs were not captured.\n");
  if (log.rows.some(row => row.step === "UNKNOWN STEP")) add("UNKNOWN STEP is the native label; matching commands below are anchors, not inferred steps.\n");
  add("L numbers refer to the original returned by the recovery receipt. Controls are escaped for safe display.\n\n");

  // First failure and its original body precede all inventories and sharing data.
  const covered = new Set<number>();
  for (const event of prioritized.slice(0, 8)) {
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
  const scopes = new Map(log.jobs.map(job => [job.occurrence, commandScopes(job)]));
  const emitted = new Set<number>(), missing = new Set<string>();
  for (const failed of prioritized.slice(0, 32)) {
    const failedJob = log.jobs[failed.occurrence - 1]!;
    const ownScopes = scopes.get(failed.occurrence)!;
    const ownScope = ownScopes.find(scope => scope.rows[0]!.line <= failed.line && scope.rows.at(-1)!.line >= failed.line);
    const prior = ownScope?.anchor;
    const failureSubjects = new Set((ownScope?.rows ?? failedJob.rows.filter(row => row.step === failed.step))
      .filter(row => failure.test(visible(row))).map(resultSubject).filter((x): x is string => x !== undefined));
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
      const anchorCandidates = prior ? scopes.get(sibling.occurrence)!.filter(scope => scope.anchor.body === prior.body && scope.anchor.step === prior.step) : [];
      const unambiguous = prior && ownScopes.filter(scope => scope.anchor.body === prior.body && scope.anchor.step === prior.step).length === 1;
      const siblingScope = unambiguous && anchorCandidates.length === 1 ? anchorCandidates[0] : undefined;
      const anchor = siblingScope?.anchor;
      const sameStep = named && uniqueStep(failedJob, failed.step) && uniqueStep(sibling, failed.step);
      if (!anchor && !sameStep) continue;
      const scope = siblingScope?.rows ?? sibling.rows.filter(row => row.step === failed.step);
      const results = scope.filter(row => failureSubjects.has(resultSubject(row) ?? ""));
      if (!results.length && sameStep) {
        const last = scope.at(-1);
        if (last) results.push(last);
      }
      if (anchor && !emitted.has(anchor.line)) {
        excerpt([anchor], "Exact common command anchor"); emitted.add(anchor.line);
      }
      const key = `${failed.occurrence}:${sibling.occurrence}:${anchor?.line ?? failed.step}`;
      if (!results.length && !missing.has(key)) {
        add(`No matching result captured for #${sibling.occurrence} ${safe(sibling.label)} within ${range(scope)}; sibling context is incomplete.\n`);
        missing.add(key);
      }
      for (const result of results.slice(0, 2)) {
        if (emitted.has(result.line)) continue;
        excerpt([result], named ? `Reported step comparison: ${safe(failed.step)}` : "Same command anchor; observed package result");
        emitted.add(result.line);
      }
    }
    if (bytes > budget * 0.78) break;
  }
  const otherMarkers = failures.filter(row => !covered.has(row.line) && !emitted.has(row.line));
  if (otherMarkers.length) add(`\nOther emitted failure markers (original locations): ${otherMarkers.slice(0, 32).map(locator).join(", ")}` +
    (otherMarkers.length > 32 ? `; ${otherMarkers.length - 32} more retained in original` : "") + "\n");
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
  if (!visible(first).startsWith("--- FAIL:")) {
    const rows: GhActionsRow[] = [first];
    for (const row of job.rows.slice(position + 1, position + 4)) {
      if (row.step !== first.step || visible(row).startsWith("##[group]")) break;
      rows.push(row);
    }
    return rows;
  }
  let end = position + 1;
  while (end < job.rows.length) {
    const row = job.rows[end]!, body = visible(row);
    if (row.step !== first.step || !(/^[ \t]/u.test(body) || !body || /^FAIL(?:\s|$)/u.test(body))) break;
    end++;
  }
  return job.rows.slice(position, end);
}


interface CommandScope { anchor: GhActionsRow; rows: GhActionsRow[] }
function commandScopes(job: GhActionsJob): CommandScope[] {
  const result: CommandScope[] = [];
  let current: CommandScope | undefined, headerOpen = false, echoed = false, shell = false, headerOnly = false;
  const canonical = (body: string) => body.replace(/^##\[group\]Run /u, "");
  const start = (row: GhActionsRow, header: boolean) => {
    current = { anchor: row, rows: [row] };
    result.push(current);
    headerOpen = header; echoed = false; shell = false; headerOnly = header;
  };
  for (const row of job.rows) {
    const body = visible(row);
    if (current && row.step !== current.anchor.step) current = undefined;
    if (body.startsWith("##[group]")) {
      current = undefined;
      if (command.test(body)) start(row, body.startsWith("##[group]Run "));
      continue;
    }
    if (body === "##[endgroup]") {
      current?.rows.push(row);
      // A native Actions Run header closes before execution. Continue only for
      // its verified command echo + shell metadata grammar, never a body group.
      if (!(headerOpen && headerOnly && echoed && shell)) current = undefined;
      headerOpen = false;
      continue;
    }
    if (command.test(body)) {
      if (current && headerOpen && canonical(body) === canonical(visible(current.anchor))) {
        current.rows.push(row); echoed = true;
      } else start(row, false);
      continue;
    }
    if (current) {
      current.rows.push(row);
      if (headerOpen) {
        if (/^shell: \S/u.test(body)) shell = true;
        else if (!/^(?:env:|working-directory: .+|  [A-Za-z_][A-Za-z0-9_]*: .*)$/u.test(body)) headerOnly = false;
      }
    }
  }
  return result;
}


function failurePriority(row: GhActionsRow): number {
  const body = visible(row);
  if (/^(?:--- FAIL:|not ok \d|FAILED(?:\s|$))/u.test(body)) return 0;
  if (/^FAIL\s+\S/u.test(body)) return 1;
  if (/^##\[error\]/u.test(body)) return 2;
  return 3;
}
