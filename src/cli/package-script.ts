import { closeSync, constants, fstatSync, openSync, readSync } from "node:fs";
import { tokenizeCommand } from "../core/command.js";
import { matchBunSession } from "../profiles/bun-session.js";
import { bunTerminalReport } from "../profiles/bun-terminal.js";
import { terminalCompilerReport } from "../profiles/tsc.js";
import type { TerminalReport } from "./foreground-terminal.js";

const fileLimit = 1024 * 1024;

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

export function readLocalText(path: string): string | undefined {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const file = fstatSync(fd);
    if (!file.isFile() || file.size > fileLimit) return;
    const bytes = Buffer.alloc(file.size + 1);
    if (readSync(fd, bytes, 0, bytes.length, 0) !== file.size) return;
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, file.size));
  } finally { closeSync(fd); }
}

export function localRunScript(args: readonly string[]): LocalScript | undefined {
  const [verb, name] = args;
  if (args.length !== 2 || verb !== "run" || !name || !/^[A-Za-z0-9][A-Za-z0-9:_-]*$/u.test(name)) return;
  try {
    const source = readLocalText("package.json");
    if (!source) return;
    const manifest: { name?: unknown; version?: unknown; scripts?: Record<string, unknown> } | null = JSON.parse(source);
    const scripts = manifest?.scripts;
    if (!manifest || !scripts || typeof scripts !== "object" || Array.isArray(scripts) || !Object.hasOwn(scripts, name) ||
        Object.hasOwn(scripts, "pre" + name) || Object.hasOwn(scripts, "post" + name)) return;
    const command = scripts[name];
    if (typeof command !== "string" || command.length > 4000) return;
    const argv = tokenizeCommand(command);
    if (!argv) return;
    const operation = matchBunSession(argv);
    const report = operation === "build" || operation === "test" ? bunTerminalReport(command, operation)
      : terminalCompilerReport(argv);
    if (report) return { name, command, packageName: manifest.name, version: manifest.version, report };
  } catch {
    // The package manager owns discovery and diagnostics from the actual invocation.
  }
}

export function framedRunReport(report: TerminalReport, header: readonly (readonly string[])[]): TerminalReport {
  return {
    // Starting the child executable can take time after the package header.
    holdCompleteLines: true,
    knownLine: (line) => header.some(row => row.includes(line)) || report.knownLine(line),
    reduce(output) {
      let cursor = 0;
      for (const row of header) {
        const end = output.indexOf("\n", cursor);
        if (end === -1 || !row.includes(output.slice(cursor, end).replace(/\r$/u, ""))) return;
        cursor = end + 1;
      }
      const reduced = report.reduce(output.slice(cursor));
      if (reduced !== undefined) return output.slice(0, cursor) + reduced;
    },
  };
}
