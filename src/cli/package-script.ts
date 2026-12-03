import { tokenizeCommand } from "../core/command.js";
import { matchBunSession } from "../profiles/bun-session.js";
import { bunTerminalReport } from "../profiles/bun-terminal.js";
import { terminalCompilerReport } from "../profiles/tsc.js";
import type { TerminalReport } from "./foreground-terminal.js";

import { scriptEslintTerminalReport } from "./eslint-terminal.js";
import { readLocalText } from "./package-script-config.js";
import { scriptViteVitestReport } from "./vite-vitest.js";

export type ScriptManager = "bun" | "npm" | "pnpm" | "yarn";
type Header = readonly (readonly string[])[];

type LocalScript = {
  name: string;
  command: string;
  packageName: unknown;
  version: unknown;
  report: TerminalReport;
};

export function inPackageScript(env: NodeJS.ProcessEnv): boolean {
  if (!env.npm_lifecycle_event) return false;
  // Classic writes this run-stage record after merging script environment
  // configuration. The visible wrapper flag can be changed by the script shell.
  if (env.npm_config_argv && env.npm_config_argv.length <= 65_536) {
    try {
      const args = JSON.parse(env.npm_config_argv);
      if (Array.isArray(args?.remain) && args.remain.length === 0 &&
          Array.isArray(args.original) && Array.isArray(args.cooked) &&
          args.cooked.length === 2 && args.cooked[0] === "run" && args.cooked[1] === env.npm_lifecycle_event) return true;
    } catch { /* An unknown argv record supplies no lifecycle evidence. */ }
  }
  // Modern Yarn provides the project path and a temporary binary directory.
  return env.npm_package_json !== undefined && (env.npm_lifecycle_script !== undefined ||
    (!!env.BERRY_BIN_FOLDER && !!env.PROJECT_CWD));
}

export function localRunScript(args: readonly string[], manager?: ScriptManager): LocalScript | undefined {
  const [verb, name] = args;
  if (args.length !== 2 || verb !== "run" || !name || !/^[A-Za-z0-9][A-Za-z0-9:_-]*$/u.test(name)) return;
  try {
    const source = readLocalText("package.json");
    if (!source) return;
    const manifest: (Record<string, unknown> & { scripts?: Record<string, unknown> }) | null = JSON.parse(source);
    const scripts = manifest?.scripts;
    if (!manifest || !scripts || typeof scripts !== "object" || Array.isArray(scripts) || !Object.hasOwn(scripts, name) ||
        Object.hasOwn(scripts, "pre" + name) || Object.hasOwn(scripts, "post" + name)) return;
    const command = scripts[name];
    if (typeof command !== "string" || command.length > 4000) return;
    const argv = tokenizeCommand(command);
    const operation = argv && matchBunSession(argv);
    const existing = operation === "build" || operation === "test" ? bunTerminalReport(command, operation)
      : argv && terminalCompilerReport(argv);
    // TypeScript starter builds run a silent check before building the same
    // project. Any actual check output remains part of the native transcript.
    const chain = argv ? undefined : /^ *(?:tsc|tsgo)(?: +(?:-b|--build|--noEmit))? *&& *(vite +build(?: +.*)?)$/u.exec(command);
    const tool = argv ?? (chain && tokenizeCommand(chain[1]!));
    const report = existing ?? (manager && tool ? scriptViteVitestReport(tool, manager, manifest)
      ?? scriptEslintTerminalReport(tool, manager, manifest) : undefined);
    if (report) return { name, command, packageName: manifest.name, version: manifest.version, report };
  } catch {
    // The package manager owns discovery and diagnostics from the actual invocation.
  }
}

function headerEnd(output: string, header: Header): number | undefined {
  let cursor = 0;
  for (const row of header) {
    const end = output.indexOf("\n", cursor);
    if (end === -1 || !row.includes(output.slice(cursor, end).replace(/\r$/u, ""))) return;
    cursor = end + 1;
  }
  return cursor;
}

export function framedRunReport(report: TerminalReport, ...headers: readonly Header[]): TerminalReport {
  let pending: readonly Header[] | undefined = headers;
  let index = 0;
  return {
    // Starting the child executable can take time after the package header.
    holdCompleteLines: true,
    knownLine: (line) => headers.some(header => header.some(row => row.includes(line))) || report.knownLine(line),
    ...(report.forwardLine && {
      forwardLine(line: string) {
        if (!pending) return report.forwardLine!(line);
        const matches = pending.filter(header => header[index]?.includes(line));
        if (!matches.length) return false;
        index++;
        pending = matches.some(header => header.length === index) ? undefined : matches;
        return true;
      },
      forwardTail: (line: string) => !pending && report.forwardTail?.(line) === true,
      holdPartialLine: (line: string) => !pending && report.holdPartialLine?.(line) === true,
    }),
    reduce(output) {
      for (const header of headers) {
        const cursor = headerEnd(output, header);
        if (cursor === undefined) continue;
        const reduced = report.reduce(output.slice(cursor));
        if (reduced !== undefined) return output.slice(0, cursor) + reduced;
      }
    },
  };
}
