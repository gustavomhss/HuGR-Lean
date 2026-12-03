import { closeSync, constants, fstatSync, openSync, readSync } from "node:fs";
import { tokenizeCommand } from "../core/command.js";
import { matchBunSession } from "../profiles/bun-session.js";
import { bunTerminalReport } from "../profiles/bun-terminal.js";
import { terminalCompilerReport } from "../profiles/tsc.js";
import type { TerminalReport } from "./foreground-terminal.js";

const manifestLimit = 1024 * 1024;

export function inPackageScript(env: NodeJS.ProcessEnv): boolean {
  return !!env.npm_lifecycle_event && env.npm_package_json !== undefined && env.npm_lifecycle_script !== undefined;
}

function localScript(name: string): string | undefined {
  try {
    const fd = openSync("package.json", constants.O_RDONLY | constants.O_NONBLOCK);
    try {
      const file = fstatSync(fd);
      if (!file.isFile() || file.size === 0 || file.size > manifestLimit) return;
      const bytes = Buffer.alloc(file.size + 1);
      if (readSync(fd, bytes, 0, bytes.length, 0) !== file.size) return;
      const manifest: { scripts?: Record<string, unknown> } | null = JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, file.size)),
      );
      const scripts = manifest?.scripts;
      if (!scripts || typeof scripts !== "object" || Array.isArray(scripts) || !Object.hasOwn(scripts, name) ||
          Object.hasOwn(scripts, "pre" + name) || Object.hasOwn(scripts, "post" + name)) return;
      const command = scripts[name];
      if (typeof command === "string" && command.length <= 4000) return command;
    } finally { closeSync(fd); }
  } catch {
    // Bun handles script discovery and any diagnostics from the actual invocation.
  }
}

function scriptReport(command: string, report: TerminalReport): TerminalReport {
  const plain = "$ " + command;
  const colored = "\x1b[0m\x1b[2m\x1b[35m$\x1b[0m \x1b[2m\x1b[1m" + command + "\x1b[0m";
  const echo = (line: string) => line === plain || line === colored;
  return {
    // Bun can take time to start the inner executable after printing the header.
    holdCompleteLines: true,
    knownLine: (line) => echo(line) || report.knownLine(line),
    reduce(output) {
      const end = output.indexOf("\n");
      if (end === -1 || !echo(output.slice(0, end).replace(/\r$/u, ""))) return;
      const reduced = report.reduce(output.slice(end + 1));
      if (reduced !== undefined) return output.slice(0, end + 1) + reduced;
    },
  };
}

export function bunRunTerminalReport(args: readonly string[]): TerminalReport | undefined {
  const [verb, name] = args;
  if (args.length !== 2 || verb !== "run" || !name || !/^[A-Za-z0-9][A-Za-z0-9:_-]*$/u.test(name) ||
      process.env.BUN_OPTIONS) return;
  const command = localScript(name);
  const argv = command && tokenizeCommand(command);
  if (!argv || !command) return;
  const operation = matchBunSession(argv);
  const report = operation === "build" || operation === "test" ? bunTerminalReport(command, operation)
    : terminalCompilerReport(argv);
  if (report) return scriptReport(command, report);
}
