import { tokenizeCommand } from "../core/command.js";
import { iterateLines } from "../core/lines.js";
import { normalize } from "../core/normalize.js";
import { renderPieces } from "../core/structured-render.js";
import type { Line, Observation, Piece, Profile, Reduction, Span } from "../core/types.js";
import { knownTurboPreambleLine, readTurboPreamble } from "./turbo-preamble.js";
import { readableTurboWarnings, removableTurboStyles, turboArtifactRows, turboWarnings, warningPreview, type TaskPayload } from "./turbo-warnings.js";

export const turboBanners = ["• turbo 2.9.6", "• turbo 2.8.21"];
export const turboMaxLineLength = 16_384;
export const turboGroupedTaskCommand = "turbo build --log-order=grouped --log-prefix=task";
const packageName = String.raw`(?:@[\w.-]+\/)?[A-Za-z0-9][\w.-]*`;
const scope = new RegExp(`^   • Packages in scope: (${packageName}(?:, ${packageName})*)$`, "u");
const taskNames = ["lint", "build"];
// A build may execute a package task named codegen through Turbo dependsOn.
const taskName = `(${[...taskNames, "codegen"].join("|")})`;
const taskLine = new RegExp(`^(\\x1b\\[(?:3[0-7]|9[0-7])m)?((${packageName}):${taskName}): (\\x1b\\[0m)?`, "u");
const groupStart = new RegExp(`^::group::((${packageName}):${taskName})$`, "u");
const groupEnd = "::endgroup::";
const start = /^cache (miss, executing|hit, replaying logs|bypass, force executing) [a-f0-9]{16}$/u;
const taskTotals = /^ Tasks:    (\d+) successful, (\d+) total$/u;
const cacheTotals = /^Cached:    (\d+) cached, (\d+) total$/u;
const duration = /^  Time:    (?:\d+m\s*)?\d+(?:\.\d+)?(?:ms|s)(?: >>> FULL TURBO)? ?$/u;
const cacheProgress = /^    \.\.\.Finishing writing to cache\.\.\. *\r(?:\x1b\[2K(?:>   |\x1b\[2m>  \x1b\[0m )\.\.\.Finishing writing to cache\.\.\. *\r)*\x1b\[2K$/u;
const flags = new Set(["--log-order=stream", "--log-order=grouped", "--log-prefix=task", "--no-color"]);
const controls = /[\x00-\x1f\x7f-\x9f\p{Cf}]/u;
const visible = (line: string): string => normalize(line, "terminal-rendered");
const heading = "Warnings by package (examples)\n";
const details = "\nTask output\n";
const formatting = new Set([heading, ": ", details]);

type Task = { name: string; package: string; label: Span; rows: TaskPayload[] };
type WarningExample = { task: Span; warning: Span };
type BodyRow = { row: Line; prefix?: string; reset?: string; payload: TaskPayload };
type ParsedBody = { rows: (Line | BodyRow)[]; tasks: Map<string, Task>; footer: number; cached: number };

function commandArgs(argv: readonly string[]): readonly string[] {
  return argv.slice(argv[1] === "run" ? 2 : 1);
}

export function matchTurboCommand(argv: readonly string[]): boolean {
  if (argv[0] !== "turbo" || argv.length > 8 ||
    (argv[1] !== "run" && !taskNames.includes(argv[1] ?? ""))) return false;
  const args = commandArgs(argv);
  const tasks = args.filter(arg => !arg.startsWith("--"));
  const options = args.filter(arg => arg.startsWith("--"));
  return tasks.length > 0 && tasks.every(task => taskNames.includes(task))
    && new Set(tasks).size === tasks.length && new Set(options).size === options.length
    && options.filter(arg => arg.startsWith("--log-order=")).length <= 1
    && options.every(option => flags.has(option));
}

export function turboLineGate(): (line: string) => boolean {
  let grouped = false;
  let beforeScope = true;
  return line => {
    if (line.length > turboMaxLineLength) return false;
    if (cacheProgress.test(line)) return !grouped;
    const text = visible(line);
    if (controls.test(text)) return false;
    if (grouped) {
      if (text === groupEnd) grouped = false;
      return !text.startsWith("::") || text === groupEnd;
    }
    if (groupStart.test(line)) { grouped = true; return true; }
    if (scope.test(text)) { beforeScope = false; return true; }
    return text === "" || turboBanners.includes(text) || (beforeScope && knownTurboPreambleLine(text)) ||
      /^   • Running /u.test(text) || /^   • Remote caching (?:disabled|enabled)$/u.test(text) ||
      taskLine.test(line) || taskTotals.test(text) || cacheTotals.test(text) || duration.test(text);
  };
}

function payload(row: Line, offset: number): TaskPayload {
  return { text: visible(row.text.slice(offset)), span: [row.span[0] + offset, row.span[1]] };
}

function readBody(
  rows: readonly Line[], from: number, packages: ReadonlySet<string>, requested: readonly string[], groupedPrefixes: boolean,
): ParsedBody | undefined {
  const allowed = new Set(requested);
  if (allowed.has("build")) allowed.add("codegen");
  let sawRequested = false;
  const grouped = groupStart.test(rows[from]?.text ?? "");
  const body: ParsedBody = { rows: [], tasks: new Map(), footer: from, cached: 0 };
  let open: Task | undefined;
  for (; body.footer < rows.length; body.footer++) {
    const row = rows[body.footer]!;
    if (!open && row.text === "") break;
    const group = grouped ? groupStart.exec(row.text) : null;
    if (group) {
      if (open || body.tasks.has(group[1]!) || !packages.has(group[2]!) || !allowed.has(group[3]!)) return;
      if (requested.includes(group[3]!)) sawRequested = true;
      open = { name: group[1]!, package: group[2]!, label: [row.span[0] + 9, row.span[0] + 9 + group[1]!.length], rows: [] };
      body.tasks.set(open.name, open);
      body.rows.push(row);
      continue;
    }
    if (grouped && row.text === groupEnd) {
      if (!open?.rows.length) return;
      open = undefined;
      body.rows.push(row);
      continue;
    }
    const prefix = grouped && !groupedPrefixes ? null : taskLine.exec(row.text);
    // Grouped task-prefix output repeats an already explicit task identity on
    // every line. Admit only the evidenced plain prefix of the open group.
    if (grouped && groupedPrefixes && (!open || !prefix || prefix[1] || prefix[5] || prefix[2] !== open.name)) return;
    if (!grouped && (!prefix || !!prefix[1] !== !!prefix[5] || !packages.has(prefix[3]!) || !allowed.has(prefix[4]!))) return;
    const item = payload(row, prefix?.[0].length ?? 0);
    const marker = start.exec(item.text);
    let task = open;
    if (prefix && !grouped) {
      task = body.tasks.get(prefix[2]!);
      if (!task && marker) {
        if (requested.includes(prefix[4]!)) sawRequested = true;
        const at = row.span[0] + (prefix[1]?.length ?? 0);
        task = { name: prefix[2]!, package: prefix[3]!, label: [at, at + prefix[2]!.length], rows: [] };
        body.tasks.set(task.name, task);
      }
    }
    if (!task || !!marker === !!task.rows.length) return;
    if (marker?.[1] === "hit, replaying logs") body.cached++;
    task.rows.push(item);
    body.rows.push({ row, payload: item, ...(prefix && { prefix: prefix[0], ...(prefix[5] && { reset: prefix[5] }) }) });
  }
  if (!open && sawRequested) return body;
}

function reduce(output: string, observation: Observation, withWarnings: boolean): Reduction | undefined {
  const rows: Line[] = [];
  const knownLine = turboLineGate();
  for (const row of iterateLines(output)) {
    if (rows.length >= 16_384 || !knownLine(row.text)) return;
    rows.push(row);
  }
  const argv = tokenizeCommand(observation.command);
  if (!argv || !matchTurboCommand(argv)) return;
  const tasks = commandArgs(argv).filter(arg => !arg.startsWith("--"));
  const banner = rows[0]?.text;
  const terminalBanner = turboBanners.some(value => banner === value || banner === `\x1b[2m${value}\x1b[0m`);
  const reportStart = readTurboPreamble(rows, terminalBanner ? 1 : 0);
  if (reportStart === undefined) return;
  let i = reportStart;
  if (rows[i++]?.text !== "") return;
  const packages = scope.exec(visible(rows[i++]?.text ?? ""))?.[1]?.split(", ");
  if (!packages || new Set(packages).size !== packages.length ||
    visible(rows[i++]?.text ?? "") !== `   • Running ${tasks.join(", ")} in ${packages.length} packages` ||
    !/^   • Remote caching (?:disabled|enabled)$/u.test(visible(rows[i++]?.text ?? "")) ||
    rows[i++]?.text !== "") return;
  const header = rows.slice(0, i).map(row => row.span);
  const mayIndex = withWarnings && rows.slice(terminalBanner ? 1 : 0, i).every(row => !row.text.includes("\x1b"))
    && readableTurboWarnings(output);
  const args = commandArgs(argv);
  const grouped = groupStart.test(rows[i]?.text ?? "");
  if (grouped && args.includes("--log-order=stream")) return;
  const groupedPrefixes = grouped && args.includes("--log-prefix=task");
  if (groupedPrefixes && observation.command !== turboGroupedTaskCommand) return;
  const body = readBody(rows, i, new Set(packages), tasks, groupedPrefixes);
  if (!body) return;
  i = body.footer;
  if (rows[i++]?.text !== "") return;
  const totals = taskTotals.exec(visible(rows[i++]?.text ?? ""));
  const cache = cacheTotals.exec(visible(rows[i++]?.text ?? ""));
  const time = visible(rows[i++]?.text ?? "");
  if (!totals || !cache || ![totals[1], totals[2], cache[2]].every(value => value === String(body.tasks.size)) ||
    cache[1] !== String(body.cached) || !duration.test(time) || (time.includes("FULL TURBO") && body.cached !== body.tasks.size) ||
    rows[i++]?.text !== "") return;
  if (terminalBanner && rows[i] && cacheProgress.test(rows[i]!.text)) i++;
  else if (!output.endsWith("\n")) return;
  if (i !== rows.length) return;

  const omissions = new Set<number>();
  const warningsByPackage = new Map<string, Map<string, WarningExample>>();
  for (const task of body.tasks.values()) {
    const artifactRows = turboArtifactRows(task.rows);
    if (!artifactRows) return;
    for (const offset of artifactRows) omissions.add(offset);
    if (!mayIndex) continue;
    const warnings = turboWarnings(task.rows);
    if (!warnings.size) continue;
    const examples = warningsByPackage.get(task.package) ?? new Map<string, WarningExample>();
    for (const [key, warning] of warnings) {
      if (!examples.has(key)) examples.set(key, { task: task.label, warning });
    }
    warningsByPackage.set(task.package, examples);
  }
  const index: Piece[] = [];
  for (const pkg of packages) {
    const examples = warningsByPackage.get(pkg);
    if (!examples) continue;
    for (const { task, warning } of examples.values()) index.push(task, { text: ": " }, ...warningPreview(output, warning));
  }
  const removableStyles = omissions.size > 0 ? removableTurboStyles(rows) : undefined;
  const compact: Span[] = [];
  let previousPrefix = "";
  for (const entry of body.rows) {
    if (!("payload" in entry)) { compact.push(entry.span); previousPrefix = ""; continue; }
    if (omissions.has(entry.payload.span[0]) && removableStyles?.has(entry.row.span[0])) continue;
    const { span } = entry.row;
    compact.push(entry.prefix && entry.prefix === previousPrefix
      ? [entry.payload.span[0] - (entry.reset?.length ?? 0) - 1, span[1]]
      : span);
    previousPrefix = entry.prefix ?? "";
  }
  const required = [...header, ...compact, ...rows.slice(body.footer).map(row => row.span)];
  const bytes = (span: Span): number => Buffer.byteLength(output.slice(...span));
  const indexBytes = Buffer.byteLength(heading + details) +
    index.reduce<number>((sum, part) => sum + ("text" in part ? Buffer.byteLength(part.text) : bytes(part)), 0);
  if (!index.length || required.reduce((sum, span) => sum + bytes(span), indexBytes) >= Buffer.byteLength(output)) {
    return { pieces: required, required };
  }
  return {
    required,
    pieces: [...header, { text: heading }, ...index, { text: details }, ...required.slice(header.length)],
  };
}

export function renderTurboReport(output: string, observation: Observation): string | undefined {
  const reduction = reduce(output, observation, true);
  if (reduction) return renderPieces(output, reduction.pieces, reduction.required, formatting);
}

export const turboProfile: Profile = {
  id: "turbo",
  match: matchTurboCommand,
  reduce: (output, observation) => reduce(output, observation, false),
};
