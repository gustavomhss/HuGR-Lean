import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, isAbsolute, join } from "node:path";
import { resolveProgram } from "./launch.js";
import { framedRunReport, localRunScript } from "./package-script.js";
import { readLocalText } from "./package-script-config.js";
import type { TerminalReport } from "./foreground-terminal.js";

const redirects = new Set(["prefix", "workspace", "workspaces", "script-shell", "global", "location",
  "userconfig", "globalconfig", "extension-file", "node-options"]);
const progressFrame = String.raw`(?:[|/\\-]?\x1b\[1G\x1b\[0K)+`;
const progress = new RegExp("^" + progressFrame, "u");
const progressEnd = new RegExp(progressFrame + "$", "u");

function withoutProgress(line: string): string {
  return line.replace(progress, "").replace(progressEnd, "");
}

function configCanRedirect(executable: string): boolean {
  if (process.env.PREFIX || process.env.DESTDIR) return true;
  const files = new Set([join(homedir(), ".npmrc")]);
  try {
    const node = resolveProgram("node", (process.env.PATH ?? "/usr/bin:/bin").split(delimiter)) ?? process.execPath;
    files.add(join(dirname(dirname(realpathSync(node))), "etc", "npmrc"));
    files.add(join(dirname(dirname(realpathSync(executable))), "npmrc"));
  } catch { return true; }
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
        const text = line.trim();
        if (!text || /^[#;]/u.test(text)) return false;
        const rawKey = text.split("=", 1)[0]!.trim();
        // npm's INI parser can interpret quoted keys before expanding them.
        if (rawKey.includes("${") || /[\\#;]/u.test(rawKey)) return true;
        const key = rawKey.replace(/\[\]$/u, "").replace(/^["']|["']$/gu, "").toLowerCase();
        return redirects.has(key);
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
      const tail = progressEnd.exec(output)?.[0] ?? "";
      const end = output.length - tail.length;
      if (end <= start) return;
      const compact = report.reduce(output.slice(start, end));
      if (compact !== undefined) return output.slice(0, start) + compact + tail;
    },
  };
}

export function npmRunTerminalReport(args: readonly string[], executable: string): TerminalReport | undefined {
  const script = localRunScript(args, "npm");
  if (!script || configCanRedirect(executable)) return;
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
    knownLine: line => framed.knownLine(withoutProgress(line)),
    ...(framed.forwardLine && {
      forwardLine: (line: string) => framed.forwardLine!(withoutProgress(line)),
      forwardTail: (line: string) => progress.exec(line)?.[0] === line ||
        framed.forwardTail?.(withoutProgress(line)) === true,
    }),
    // A complete cursor-clear frame has no newline. Treat it like a known
    // banner line while npm starts the script, without buffering user prompts.
    holdPartialLine: line => progress.exec(line)?.[0] === line ||
      framed.holdPartialLine?.(withoutProgress(line)) === true,
  };
}
