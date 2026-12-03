import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { framedRunReport, localRunScript, readLocalText } from "./package-script.js";
import type { TerminalReport } from "./foreground-terminal.js";

const redirects = new Set(["prefix", "workspace", "workspaces", "script-shell", "global", "location",
  "userconfig", "globalconfig", "extension-file", "node-options"]);
const progress = /^(?:[|/\\-]?\x1b\[1G\x1b\[0K)+/u;

function configCanRedirect(): boolean {
  if (process.env.PREFIX) return true;
  const files = new Set([join(homedir(), ".npmrc"), join(dirname(dirname(process.execPath)), "etc", "npmrc")]);
  // A workspace can load the project config from its enclosing package root.
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    files.add(join(dir, ".npmrc"));
    if (dir === dirname(dir)) break;
  }
  for (const [variable, value] of Object.entries(process.env)) {
    if (!variable.toLowerCase().startsWith("npm_config_") || value === undefined) continue;
    const key = variable.slice("npm_config_".length).toLowerCase().replaceAll("_", "-");
    if (key === "userconfig" || key === "globalconfig") {
      if (!isAbsolute(value) || value.includes("${")) return true;
      if (value !== "/dev/null") files.add(value);
    } else if (redirects.has(key)) return true;
  }
  for (const file of files) {
    try {
      const config = readLocalText(file);
      if (config === undefined) return true;
      if (config.split(/\r?\n/u).some(line => {
        const key = line.split("=", 1)[0]!.trim().replace(/\[\]$/u, "").replace(/^["']|["']$/gu, "").toLowerCase();
        return key.includes("${") || redirects.has(key);
      })) return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") return true;
    }
  }
  return false;
}

function reportWithProgress(report: TerminalReport): TerminalReport {
  return {
    ...report,
    reduce(output) {
      const start = progress.exec(output)?.[0].length ?? 0;
      const end = output.lastIndexOf("\n") + 1;
      if (end <= start) return;
      const tail = output.slice(end);
      if (tail && progress.exec(tail)?.[0] !== tail) return;
      const compact = report.reduce(output.slice(start, end));
      if (compact !== undefined) return output.slice(0, start) + compact + tail;
    },
  };
}

export function npmRunTerminalReport(args: readonly string[]): TerminalReport | undefined {
  const script = localRunScript(args);
  if (!script || configCanRedirect()) return;
  const { name, packageName, version, command, report } = script;
  if ((packageName !== undefined && typeof packageName !== "string") ||
      (version !== undefined && typeof version !== "string")) return;
  const id = packageName && version ? `${packageName}@${version} ` : "";
  if (/[\s\p{Cc}\p{Cf}]/u.test(id.trimEnd())) return;
  const child: TerminalReport = {
    ...report,
    // npm clears its progress indicator immediately before creating the child.
    reduce(output) {
      const start = progress.exec(output)?.[0].length ?? 0;
      const reduced = report.reduce(output.slice(start));
      if (reduced !== undefined) return output.slice(0, start) + reduced;
    },
  };
  const framed = reportWithProgress(framedRunReport(child, [[""], ["> " + id + name], ["> " + command.trim()], [""]]));
  return {
    ...framed,
    knownLine: line => framed.knownLine(line.replace(progress, "")),
    // A complete cursor-clear frame has no newline. Treat it like a known
    // banner line while npm starts the script, without buffering user prompts.
    holdPartialLine: line => progress.exec(line)?.[0] === line,
  };
}
