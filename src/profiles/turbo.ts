import { tokenizeCommand } from "../core/command.js";
import { iterateLines } from "../core/lines.js";
import { normalize } from "../core/normalize.js";
import type { Line, Observation, Profile, Reduction, Span } from "../core/types.js";

export const turboBanner = "• turbo 2.9.6";
const packageName = String.raw`(?:@[\w.-]+\/)?[A-Za-z0-9][\w.-]*`;
const scope = new RegExp(`^   • Packages in scope: (${packageName}(?:, ${packageName})*)$`, "u");
const taskLine = new RegExp(`^(\\x1b\\[(?:3[0-7]|9[0-7])m)?(${packageName}):(lint|build): (\\x1b\\[0m)?`, "u");
const start = /^cache (miss, executing|hit, replaying logs|bypass, force executing) [a-f0-9]{16}$/u;
const taskTotals = /^ Tasks:    (\d+) successful, (\d+) total$/u;
const cacheTotals = /^Cached:    (\d+) cached, (\d+) total$/u;
const duration = /^  Time:    (?:\d+m\s*)?\d+(?:\.\d+)?(?:ms|s)(?: >>> FULL TURBO)? ?$/u;
const cacheProgress = /^    \.\.\.Finishing writing to cache\.\.\. *\r(?:\x1b\[2K(?:>   |\x1b\[2m>  \x1b\[0m )\.\.\.Finishing writing to cache\.\.\. *\r)*\x1b\[2K$/u;
const flags = new Set(["--log-order=stream", "--log-order=grouped", "--log-prefix=task", "--no-color"]);
const controls = /[\x00-\x1f\x7f-\x9f\p{Cf}]/u;

function requestedTasks(argv: readonly string[]): string[] {
  return argv.slice(2).filter(arg => !arg.startsWith("--"));
}

export function matchTurboCommand(argv: readonly string[]): boolean {
  if (argv[0] !== "turbo" || argv[1] !== "run" || argv.length > 8) return false;
  const tasks = requestedTasks(argv);
  const options = argv.slice(2).filter(arg => arg.startsWith("--"));
  const orderFlags = options.filter(arg => arg.startsWith("--log-order="));
  return tasks.length > 0 && tasks.every(task => task === "lint" || task === "build")
    && new Set(tasks).size === tasks.length && new Set(options).size === options.length
    && orderFlags.length <= 1 && options.every(option => flags.has(option));
}

const visible = (line: string): string => normalize(line, "terminal-rendered");

export function knownTurboLine(line: string): boolean {
  if (cacheProgress.test(line)) return true;
  const text = visible(line);
  return !controls.test(text) && (text === "" || text === turboBanner ||
    scope.test(text) || /^   • Running (?:lint|build)/u.test(text) ||
    /^   • Remote caching (?:disabled|enabled)$/u.test(text) || taskLine.test(text) ||
    taskTotals.test(text) || cacheTotals.test(text) || duration.test(text));
}

function reduce(output: string, observation: Observation): Reduction | undefined {
  const rows: Line[] = [];
  for (const row of iterateLines(output)) {
    if (rows.length >= 16_384 || row.text.length > 4096 || !knownTurboLine(row.text)) return;
    rows.push(row);
  }
  const argv = tokenizeCommand(observation.command);
  if (!argv || !matchTurboCommand(argv)) return;
  const tasks = requestedTasks(argv);
  const banner = rows[0]?.text;
  const terminalBanner = banner === turboBanner || banner === `\x1b[2m${turboBanner}\x1b[0m`;
  let i = terminalBanner ? 1 : 0;
  if (rows[i++]?.text !== "") return;
  const packages = scope.exec(visible(rows[i++]?.text ?? ""))?.[1]?.split(", ");
  if (!packages || new Set(packages).size !== packages.length ||
    visible(rows[i++]?.text ?? "") !== `   • Running ${tasks.join(", ")} in ${packages.length} packages` ||
    !/^   • Remote caching (?:disabled|enabled)$/u.test(visible(rows[i++]?.text ?? "")) ||
    rows[i++]?.text !== "") return;
  const required = rows.slice(0, i).map(row => row.span);
  const packagesInScope = new Set(packages);
  const started = new Set<string>();
  let cached = 0, previousPrefix = "";
  for (; i < rows.length && rows[i]!.text !== ""; i++) {
    const { text, span } = rows[i]!;
    const prefix = taskLine.exec(text);
    if (!prefix || !!prefix[1] !== !!prefix[4] || !packagesInScope.has(prefix[2]!) || !tasks.includes(prefix[3]!)) return;
    const task = `${prefix[2]}:${prefix[3]}`;
    const marker = start.exec(visible(text.slice(prefix[0].length)));
    if (marker) {
      if (started.has(task)) return;
      started.add(task);
      if (marker[1] === "hit, replaying logs") cached++;
    } else if (!started.has(task)) return;
    // Keep each payload verbatim, including its separator and any terminal reset.
    const retained: Span = prefix[0] === previousPrefix
      ? [span[0] + prefix[0].length - (prefix[4]?.length ?? 0) - 1, span[1]]
      : span;
    required.push(retained);
    previousPrefix = prefix[0];
  }
  const footer = i;
  if (!started.size || rows[i++]?.text !== "") return;
  const totals = taskTotals.exec(visible(rows[i++]?.text ?? ""));
  const cache = cacheTotals.exec(visible(rows[i++]?.text ?? ""));
  const time = visible(rows[i++]?.text ?? "");
  if (!totals || !cache || ![totals[1], totals[2], cache[2]].every(value => value === String(started.size)) ||
    cache[1] !== String(cached) || !duration.test(time) || (time.includes("FULL TURBO") && cached !== started.size) ||
    rows[i++]?.text !== "") return;
  if (terminalBanner && rows[i] && cacheProgress.test(rows[i]!.text)) i++;
  else if (!output.endsWith("\n")) return;
  if (i !== rows.length) return;
  required.push(...rows.slice(footer).map(row => row.span));
  return { pieces: required, required };
}

export const turboProfile: Profile = { id: "turbo", match: matchTurboCommand, reduce };
