import { tokenizeCommand } from "../core/command.js";
import { lines } from "../core/lines.js";
import { renderPieces } from "../core/structured-render.js";
import type { Observation, Profile, Reduction, Span } from "../core/types.js";

// Plain verbose solution-build grammar from pinned classic and native captures. Observation has no
// producer-version field: a version banner or changed grammar is refused,
// but an otherwise identical report from another version is indistinguishable.
type Build = { project: string; force: boolean };
const timestamp = /^((?:[1-9]|1[0-2]):[0-5]\d:[0-5]\d [AP]M - )(.+)$/u;
const terminalClock = String.raw`(?:(?:0?[1-9]|1[0-2]):[0-5]\d:[0-5]\d[ \u202f][AP]M|(?:[01]?\d|2[0-3]):[0-5]\d:[0-5]\d)`;
const terminalPlainTimestamp = new RegExp(String.raw`^(${terminalClock} - )(.+)$`, "u");
const terminalColorTimestamp = new RegExp(String.raw`^(\[\x1b\[90m${terminalClock}\x1b\[0m\] )(.+)$`, "u");
const strayControl = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]|\r(?!\n)/u;
const noFormatting = new Set<string>();
// Remove only same-directory components. Preserve rootness, every parent and case.
const sameDots = (value: string): string => value.split("/").filter((part) => part !== ".").join("/");
function path(value: string): boolean {
  if (value.split("/").some((part, index) => part === "" && index !== 0)) return false;
  const form = sameDots(value);
  if (!/^(?:\.\.\/)*\/?[\p{L}\p{M}\p{N}\p{S}_ .@+-]+(?:\/[\p{L}\p{M}\p{N}\p{S}_ .@+-]+)*$/u.test(form)) return false;
  return !/["'\\:]/u.test(form) && !form.replace(/^(?:\.\.\/)+/u, "").split("/").some((part) => part === "..");
}
function build(argv: readonly string[], terminal = false): Build | undefined {
  let start = 0;
  if (argv[0] === "tsc" || argv[0] === "tsgo") start = 1;
  else if (argv[0] === "npx" && argv[1] === "tsc") start = 2;
  else if (argv[0] === "npx" && argv[1] === "--no-install" && argv[2] === "tsc") start = 3;
  else return undefined;
  if (argv[start] !== "-b" && argv[start] !== "--build") return undefined;
  let project = "", verbose = false, pretty = false, force = false;
  for (let index = start + 1; index < argv.length; index++) {
    const arg = argv[index]!;
    if (arg === "--verbose" && !verbose) verbose = true;
    else if (arg === "--force" && !force) force = true;
    else if (arg === "--pretty" && !pretty &&
      (argv[index + 1] === "false" || (terminal && argv[index + 1] === "true"))) {
      pretty = true;
      index++;
    }
    else if (!arg.startsWith("-") && !project && path(arg)) project = arg;
    else return undefined;
  }
  if (!terminal && argv[0] === "tsgo" && !force) return undefined;
  if (!project && start === 1 && (force || terminal)) project = "tsconfig.json";
  return project && verbose && (pretty || terminal) ? { project, force } : undefined;
}

function reduce(output: string, observation: Observation): Reduction | undefined {
  if (observation.source !== "shell" || observation.completeness !== "complete" || observation.presentation !== "unknown" ||
      observation.termination.kind !== "exited" || observation.termination.code !== 0 ||
      strayControl.test(output)) return undefined;
  const argv = tokenizeCommand(observation.command), command = argv && build(argv);
  return command ? reduceBuild(output, command) : undefined;
}

function terminalEvent(row: string): RegExpExecArray | null {
  return terminalPlainTimestamp.exec(row) ?? terminalColorTimestamp.exec(row);
}

function reduceBuild(output: string, command: Build, terminal = false): Reduction | undefined {
  if (!/\r?\n\r?\n$/u.test(output)) return undefined;
  const rows = lines(output), pieces: Span[] = [], required: Span[] = [];
  const parseEvent = terminal ? (rows[0]?.text.startsWith("[") ? terminalColorTimestamp : terminalPlainTimestamp) : timestamp;
  let cursor = 0, previousTime = "", removed = false, actionBase: string | undefined;
  const keep = (span: Span): void => { pieces.push(span); required.push(span); };
  function event(): string | undefined {
    const row = rows[cursor++];
    if (!row) return undefined;
    const match = parseEvent.exec(row.text);
    if (!match || strayControl.test(match[2]!)) return undefined;
    const prefix = match[1]!;
    if (prefix === previousTime) { keep([row.span[0] + prefix.length, row.span[1]]); removed = true; }
    else {
      pieces.push(row.span);
      required.push([row.span[0], row.span[0] + prefix.length]);
      required.push([row.span[0] + prefix.length, row.span[1]]);
    }
    previousTime = prefix;
    return match[2];
  }
  function blank(): boolean {
    const row = rows[cursor++];
    if (!row || row.text !== "") return false;
    keep(row.span); return true;
  }
  const bareRoot = (command.force || terminal) && sameDots(command.project) === "tsconfig.json";
  const requested = bareRoot || command.project.endsWith("/tsconfig.json")
    ? command.project : `${command.project}/tsconfig.json`;
  if (event() !== "Projects in this build: ") return undefined;
  const projects: string[] = [];
  while (rows[cursor]?.text.startsWith("    * ")) {
    const row = rows[cursor++]!, name = row.text.slice(6);
    if (!path(name) || !(name.endsWith("/tsconfig.json") || (bareRoot && name === "tsconfig.json")) ||
        projects.some((project) => sameDots(project) === sameDots(name)) || projects.length >= 128) return undefined;
    projects.push(name); keep(row.span);
  }
  // This finite grammar describes a reference solution: the final listed root
  // has no own compilation event. Every preceding project must finish in order.
  if (projects.length < 2 || sameDots(projects.at(-1)!) !== sameDots(requested) || !blank()) return undefined;
  let rebuilt = false;
  for (const project of projects.slice(0, -1)) {
    const body = event(), heading = `Project '${project}' `;
    if (!body?.startsWith(heading) || !blank()) return undefined;
    const state = body.slice(heading.length), directory = project.slice(0, -"tsconfig.json".length);
    const belongs = (value: string, suffix: string): boolean => path(value) && value.startsWith(directory) && value.endsWith(suffix);
    let action: "Building project" | "Updating output timestamps of project" | undefined;
    if (command.force) {
      if (state !== "is being forcibly rebuilt") return undefined;
      action = "Building project";
    } else if (state === "is up to date with .d.ts files from its dependencies") {
      if (!rebuilt) return undefined;
      action = "Updating output timestamps of project";
    } else {
      const missing = /^is out of date because output file '([^']+)' does not exist$/u.exec(state);
      const changed = /^is out of date because output '([^']+)' is older than input '([^']+)'$/u.exec(state);
      const current = /^is up to date because newest input '([^']+)' is older than output '([^']+)'$/u.exec(state);
      if (missing && belongs(missing[1]!, ".tsbuildinfo")) action = "Building project";
      else if (changed && belongs(changed[1]!, ".tsbuildinfo") && belongs(changed[2]!, ".ts")) action = "Building project";
      else if (!(current && belongs(current[1]!, ".ts") && belongs(current[2]!, ".tsbuildinfo"))) return undefined;
    }
    if (action) {
      const next = event(), match = next && /^(Building project|Updating output timestamps of project) '([^']+)'\.\.\.$/u.exec(next);
      if (!match || match[1] !== action || !path(match[2]!)) return undefined;
      const form = sameDots(project), display = sameDots(match[2]!);
      if (form.startsWith("../")) return undefined;
      let base: string;
      if (display.startsWith("/")) {
        if (form.startsWith("/") ? display !== form : !display.endsWith(`/${form}`)) return undefined;
        base = display.slice(0, -form.length);
      } else {
        // The native forced-build renderer repeats the project path verbatim.
        if ((!command.force && !terminal) || display !== form) return undefined;
        base = ".";
      }
      if (actionBase !== undefined && base !== actionBase) return undefined;
      actionBase = base;
      if (!blank()) return undefined;
      if (action === "Building project") rebuilt = true;
    }
  }
  return cursor === rows.length && removed ? { pieces, required } : undefined;
}

export function terminalCompilerReport(argv: readonly string[]) {
  if (argv[0] !== "tsc" && argv[0] !== "tsgo") return undefined;
  const command = build(argv, true);
  if (!command) return undefined;
  return {
    holdCompleteLines: true,
    knownLine(row: string): boolean {
      if (row === "") return true;
      if (row.startsWith("    * ")) return path(row.slice(6));
      const body = terminalEvent(row)?.[2];
      return body !== undefined && !strayControl.test(body) && (body === "Projects in this build: " ||
        /^(?:Project|Building project|Updating output timestamps of project) '[^']+'/u.test(body));
    },
    reduce(output: string): string | undefined {
      const result = reduceBuild(output, command, true);
      if (!result) return undefined;
      const rendered = renderPieces(output, result.pieces, result.required, noFormatting);
      return Buffer.byteLength(rendered) < Buffer.byteLength(output) ? rendered : undefined;
    },
  };
}

export const familyProfiles: readonly Profile[] = [
  { id: "tsc", match: (argv) => build(argv) !== undefined, reduce },
];
