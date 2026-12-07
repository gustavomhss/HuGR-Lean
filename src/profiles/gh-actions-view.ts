import type { Span } from "../core/types.js";
import { parseGhActionsLog, ghActionsDisplay as safe, ghActionsVisibleBody as visible } from "./gh-actions-parser.js";
import type { GhActionsJob, GhActionsRow } from "./gh-actions-parser.js";
import { ghActionsFailureContext } from "./gh-actions-failure.js";
import { ghActionsCommandScopes } from "./gh-actions-scope.js";
import type { GhActionsCommandScope as CommandScope } from "./gh-actions-scope.js";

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
const failure = /^(?:--- FAIL:|panic:|fatal error:|FAIL(?:: \S+$|\s|$)|##\[error\]|Error:|error(?:\[|:)|npm ERR!|[ \t]*not ok \d|FAILED(?:\s|$)|E\s{3,})/u;
const command = /^(?:##\[group\])?(?:Run )?(?:go test|(?:npm|pnpm|yarn|bun) (?:test|run|build)|cargo (?:test|build)|pytest|python[0-9.]* -m pytest|dotnet (?:test|build)|make|cmake --build|ctest)(?:\s|$)/u;
const packageResult = /^(?:FAIL|ok|\?)\s+(\S+)/u;
const automakeResult = /^(?:FAIL|PASS): (\S+)$/u;
const automakeSummary = /^FAIL (\S+) \(exit status: [1-9]\d*\)$/u;
const testAggregate = /^(?:Tests|Test Files|Test Suites):?\s+\d+\s+(?:passed|failed|skipped|todo)\b/u;
function range(rows: readonly GhActionsRow[], start = 0, end = rows.length): string {
  return end - start === 1 ? `L${rows[start]!.line}` : `L${rows[start]!.line}–L${rows[end - 1]!.line}`;
}
function locator(row: GhActionsRow): string { return `#${row.occurrence} L${row.line}`; }
function resultSubject(row: GhActionsRow): string | undefined {
  const body = visible(row), test = automakeResult.exec(body)?.[1] ?? automakeSummary.exec(body)?.[1];
  if (test !== undefined) return `automake:${test}`;
  const pkg = packageResult.exec(body)?.[1];
  return pkg === undefined ? undefined : `go:${pkg}`;
}
function resultNoun(row: GhActionsRow): string {
  return automakeResult.test(visible(row)) || automakeSummary.test(visible(row)) ? "test" : "package";
}
const ending = "\nAll omitted text, original ordering and line endings remain in the verified recovery entry.\n";
const endingBytes = Buffer.byteLength(ending);
function excerptTitle(rows: readonly GhActionsRow[], title: string, count = rows.length): string {
  const first = rows[0]!;
  return `${title} — #${first.occurrence} ${safe(first.job)} | ${safe(first.step)} | ${range(rows, 0, count)}\n`;
}
function displayedRow(row: GhActionsRow): string {
  return `  L${row.line} ${row.timestamp ? safe(row.timestamp) : "[timestamp unavailable]"} ${safe(row.body)}\n`;
}

/** The caller must verify an exact per-invocation recovery receipt before using this view. */
export function createGhActionsView(output: string, options: GhActionsViewOptions = {}): GhActionsView | undefined {
  const log = parseGhActionsLog(output), budget = options.maxViewBytes ?? 12 * 1024;
  if (!log || !Number.isSafeInteger(budget) || budget < 512 || budget > 16 * 1024) return;
  const indexes = log.jobs.map(indexJob);
  const executionRow = (row: GhActionsRow): boolean => !indexes[row.occurrence - 1]!.headerLines.has(row.line);
  const failures = log.rows.filter(row => executionRow(row) && failure.test(visible(row)));
  // An emitted nonzero-exit annotation helps select its own command's original
  // diagnostic before unrelated Errors. It never establishes a job conclusion.
  const exitAnnotatedScopes = new Set<CommandScope>();
  for (const row of failures) {
    if (!/^##\[error\]Process completed with exit code [1-9]\d*\.$/u.test(visible(row))) continue;
    const scope = scopeAt(indexes[row.occurrence - 1]!.scopes, row.line);
    if (scope) exitAnnotatedScopes.add(scope);
  }
  const priorities = new Map(failures.map(row => {
    const scope = scopeAt(indexes[row.occurrence - 1]!.scopes, row.line);
    return [row, Math.min(failurePriority(row), scope && exitAnnotatedScopes.has(scope) ? 2 : 3)];
  }));
  const prioritized = [...failures].sort((a, b) => priorities.get(a)! - priorities.get(b)! || a.line - b.line);
  const chunks: string[] = [], excerpts: GhActionsExcerpt[] = [];
  let bytes = 0;
  function add(text: string): boolean {
    const size = Buffer.byteLength(text);
    if (bytes + size + endingBytes > budget) return false;
    chunks.push(text); bytes += size; return true;
  }
  function excerpt(rows: readonly GhActionsRow[], title: string, continuation = ""): boolean {
    if (!rows.length) return false;
    const first = rows[0]!, last = rows[rows.length - 1]!;
    const text = excerptTitle(rows, title) + rows.map(displayedRow).join("") + continuation;
    if (!add(text)) return false;
    excerpts.push({ lineStart: first.line, lineEnd: last.line, span: [first.span[0], last.span[1]],
      job: first.job, occurrence: first.occurrence, step: first.step });
    return true;
  }
  if (!add(`GitHub Actions — compact evidence\n${log.rows.length} original lines; ${log.jobs.length} observed job blocks. Job IDs and conclusions: unknown.\n`)) return;
  if (log.terminalPreamble) add(`${Buffer.byteLength(output.slice(...log.terminalPreamble))} bytes of native progress controls retained in original source line 1.\n`);
  if (options.logFailed) add("Only --log-failed output captured; successful sibling jobs or steps may be absent.\n");
  if (log.rows.some(row => row.step === "UNKNOWN STEP")) add("UNKNOWN STEP is the native label; matching commands below are anchors, not inferred steps.\n");
  add("L numbers refer to the original returned by the recovery receipt. Controls are escaped for safe display.\n\n");

  // First failure and its original body precede all inventories and sharing data.
  const covered = new Set<number>();
  function showFailures(events: readonly GhActionsRow[], limit: number, primary = false): void {
    for (const event of events) {
      if (covered.has(event.line)) continue;
      if (bytes + endingBytes >= limit) break;
      const job = indexes[event.occurrence - 1]!.job;
      const position = job.rows.indexOf(event);
      const after = ghActionsFailureContext(job, position, body => command.test(body));
      const continuation = (count: number) => count < after.length ? `Failure continuation: ${range(after, count)} in the original recovery entry.\n` : "";
      let shown = 0, rowBytes = 0;
      for (let count = 1; count <= after.length; count++) {
        rowBytes += Buffer.byteLength(displayedRow(after[count - 1]!));
        const size = Buffer.byteLength(excerptTitle(after, "Emitted failure", count)) + rowBytes + Buffer.byteLength(continuation(count));
        if (rowBytes > budget * 0.6 || bytes + size + endingBytes > budget) break;
        // Reserve sibling context before secondary diagnostics. A single primary
        // source row may exceed the soft share, but never the complete view bound.
        if (bytes + size + endingBytes > limit && !(primary && count === 1)) break;
        shown = count;
      }
      if (shown) excerpt(after.slice(0, shown), "Emitted failure", continuation(shown));
      if (!shown) {
        const location = `Emitted failure — #${event.occurrence} ${safe(event.job)} | ${safe(event.step)} | L${event.line} (body in original)\n` +
          `Failure continuation: ${range(after)} in the original recovery entry.\n`;
        if (bytes + Buffer.byteLength(location) + endingBytes <= limit) add(location);
      }
      after.slice(0, shown).forEach(row => covered.add(row.line));
    }
  }
  showFailures(prioritized.slice(0, 1), log.jobs.length > 1 ? budget * 0.44 : budget, true);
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
  const failureCounts = new Map<number, number>();
  for (const row of failures) failureCounts.set(row.occurrence, (failureCounts.get(row.occurrence) ?? 0) + 1);
  const emitted = new Set<number>(), missing = new Set<string>(), shownScripts = new Set<number>();
  function showScript(scope: CommandScope, title: string): boolean {
    if (shownScripts.has(scope.anchor.line)) return true;
    if (!scope.run || !excerpt(scope.run.rows, title)) return false;
    shownScripts.add(scope.anchor.line);
    scope.run.rows.forEach(row => emitted.add(row.line));
    return true;
  }
  for (const failed of prioritized.slice(0, 32)) {
    if (bytes > budget * 0.78) break;
    const failedJob = log.jobs[failed.occurrence - 1]!;
    const ownIndex = indexes[failed.occurrence - 1]!;
    const ownScope = scopeAt(ownIndex.scopes, failed.line);
    if (ownScope?.run && failed.line <= ownScope.run.headerEnd) continue;
    const prior = ownScope?.anchor;
    const failureSubjects = new Set((ownScope?.rows ?? stepRows(ownIndex, failed.step))
      .filter(row => executionRow(row) && failure.test(visible(row)))
      .map(resultSubject).filter((x): x is string => x !== undefined));
    const named = failed.step !== "UNKNOWN STEP";
    const ownStepUnique = named && uniqueStep(ownIndex, failed.step);
    const unambiguous = ownScope && ownIndex.anchors.get(ownScope.key)?.length === 1;
    if (!named && !prior) continue;
    if (resultSubject(failed) && !covered.has(failed.line) && !emitted.has(failed.line)) {
      if (excerpt([failed], `Emitted ${resultNoun(failed)} result`)) emitted.add(failed.line);
    }
    if (prior && !emitted.has(prior.line)) {
      if (ownScope?.run?.expanded) showScript(ownScope, "Observed Run script");
      else if (excerpt([prior], "Observed command anchor")) emitted.add(prior.line);
    }
    for (const sibling of log.jobs) {
      if (bytes > budget * 0.78) break;
      if (sibling.occurrence === failed.occurrence || sibling.label === failedJob.label) continue;
      const siblingIndex = indexes[sibling.occurrence - 1]!;
      const anchorCandidates = ownScope ? siblingIndex.anchors.get(ownScope.key) : undefined;
      const siblingScope = unambiguous && anchorCandidates?.length === 1 ? anchorCandidates[0] : undefined;
      // A known native script cannot fall back to a first-line or step match
      // when the other complete command sequence differs or is unavailable.
      if ((ownScope?.run || siblingScope?.run) && (!ownScope?.run || !siblingScope?.run ||
          ownScope.run.signature !== siblingScope.run.signature)) continue;
      const anchor = siblingScope?.anchor;
      const script = Boolean(ownScope?.run && siblingScope?.run && (ownScope.run.expanded || siblingScope.run.expanded));
      const sameStep = ownStepUnique && uniqueStep(siblingIndex, failed.step);
      if (!anchor && !sameStep) continue;
      const scope = siblingScope?.rows ?? stepRows(siblingIndex, failed.step);
      const results = scope.filter(row => executionRow(row) &&
        failureSubjects.has(resultSubject(row) ?? ""));
      // Named-step aggregates are quoted context, not proof about an individual
      // test. They cannot substitute for a recognized failed test/package subject.
      if (!results.length && sameStep && failureSubjects.size === 0) {
        let last: GhActionsRow | undefined, aggregate: GhActionsRow | undefined;
        for (let end = scope.length - 1; end >= 0; end--) {
          const row = scope[end]!, body = visible(row).trim();
          if (!executionRow(row) || !body) continue;
          last ??= row;
          if (testAggregate.test(body)) { aggregate = row; break; }
        }
        const context = aggregate ?? last;
        if (context) results.push(context);
      }
      if (script) {
        if (!showScript(ownScope!, "Observed Run script") || !showScript(siblingScope!, "Exact common Run script")) continue;
      } else if (anchor && !emitted.has(anchor.line)) {
        if (excerpt([anchor], "Exact common command anchor")) emitted.add(anchor.line);
      }
      const key = `${failed.occurrence}:${sibling.occurrence}:${anchor?.line ?? failed.step}`;
      if (!results.length && !missing.has(key)) {
        if (add(`No matching result captured for #${sibling.occurrence} ${safe(sibling.label)} within ${range(scope)}; sibling context is incomplete.\n`)) missing.add(key);
      }
      for (const result of results.slice(0, 2)) {
        if (emitted.has(result.line)) continue;
        const title = script ? `Same observed Run script; observed ${resultNoun(result)} result` :
          sameStep && result.step === failed.step ? `Reported step comparison: ${safe(failed.step)}` :
          `Same command anchor; observed ${resultNoun(result)} result`;
        if (excerpt([result], title)) emitted.add(result.line);
      }
    }
    if (bytes > budget * 0.78) break;
  }
  showFailures(prioritized.slice(1, 8), budget * 0.78);
  const otherMarkers = failures.filter(row => !covered.has(row.line) && !emitted.has(row.line));
  if (otherMarkers.length) add(`\nOther emitted failure markers (original locations): ${otherMarkers.slice(0, 32).map(locator).join(", ")}` +
    (otherMarkers.length > 32 ? `; ${otherMarkers.length - 32} more retained in original` : "") + "\n");
  add("\nObserved blocks (labels may repeat; each occurrence stays separate)\n");
  for (const job of log.jobs.slice(0, 30)) {
    const count = failureCounts.get(job.occurrence) ?? 0;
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
  chunks.push(ending);
  const text = chunks.join("");
  if (Buffer.byteLength(text) >= log.inputBytes || !excerpts.length) return;
  return { text, excerpts, sourceLines: log.rows.length, jobs: log.jobs.length, failureLines: failures.map(row => row.line) };
}

interface JobIndex {
  job: GhActionsJob;
  scopes: CommandScope[];
  headerLines: ReadonlySet<number>;
  anchors: ReadonlyMap<string, CommandScope[]>;
  /** Absent for the common one-contiguous-step case, including one-row blocks. */
  stepRuns?: Map<string, number>;
}
const noAnchors: ReadonlyMap<string, CommandScope[]> = new Map();
function indexJob(job: GhActionsJob): JobIndex {
  const { scopes, headerLines } = ghActionsCommandScopes(job, body => command.test(body));
  const anchors = scopes.length ? new Map<string, CommandScope[]>() : undefined;
  for (const scope of scopes) {
    const same = anchors!.get(scope.key);
    if (same) same.push(scope); else anchors!.set(scope.key, [scope]);
  }
  let previous = job.rows[0]!.step, stepRuns: Map<string, number> | undefined;
  for (const row of job.rows) {
    if (row.step !== previous) {
      stepRuns ??= new Map([[job.rows[0]!.step, 1]]);
      stepRuns.set(row.step, (stepRuns.get(row.step) ?? 0) + 1);
      previous = row.step;
    }
  }
  return { job, scopes, headerLines, anchors: anchors ?? noAnchors, ...(stepRuns ? { stepRuns } : {}) };
}
function uniqueStep(index: JobIndex, step: string): boolean {
  return index.stepRuns ? index.stepRuns.get(step) === 1 : index.job.rows[0]!.step === step;
}
function stepRows(index: JobIndex, step: string): GhActionsRow[] {
  return index.stepRuns ? index.job.rows.filter(row => row.step === step) : index.job.rows[0]!.step === step ? index.job.rows : [];
}
function scopeAt(scopes: readonly CommandScope[], line: number): CommandScope | undefined {
  let lo = 0, hi = scopes.length - 1;
  while (lo <= hi) {
    const middle = (lo + hi) >>> 1, scope = scopes[middle]!;
    if (line < scope.anchor.line) hi = middle - 1;
    else if (line > scope.rows.at(-1)!.line) lo = middle + 1;
    else return scope;
  }
  return undefined;
}
function failurePriority(row: GhActionsRow): number {
  const body = visible(row);
  if (/^(?:--- FAIL:|panic:|fatal error:|[ \t]*not ok \d|FAILED(?:\s|$))/u.test(body)) return 0;
  if (/^FAIL(?:: \S+$|\s+\S)/u.test(body)) return 1;
  if (/^##\[error\]/u.test(body)) return 2;
  return 3;
}
