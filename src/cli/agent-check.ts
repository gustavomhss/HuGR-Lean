import { execFile } from "node:child_process";
import { readFile, realpath } from "node:fs/promises";
import { delimiter, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { tokenizeCommand } from "../core/command.js";
import { currentActivation, globalDirectory } from "./global.js";
import { resolveProgram, shimDirectory, supportsProcessReplacement } from "./launch.js";

const license = fileURLToPath(new URL("../../LICENSE", import.meta.url));
const flags = "rg -n --no-heading --with-filename --color=never Software";
const launchPath = (name: "shell" | "bash" | "sh", dash: boolean) =>
  fileURLToPath(new URL(name, shimDirectory(name, dash)));

type Route = "SHELL" | "PATH bash" | "PATH sh";
type Report = {
  activation: "on" | "off" | "unknown";
  scope: string;
  route: Route | null;
  direct: "terminal" | "non-interactive";
  probeTarget: "child-shell";
  probe: "grouped" | "unchanged" | "unavailable" | "inconclusive";
  reason: string;
  next: string;
  verify: string | null;
};

export async function diagnoseAgent(): Promise<Report> {
  const report: Report = {
    probeTarget: "child-shell", activation: "unknown", scope: "unknown", route: null, direct: process.stdin.isTTY && process.stdout.isTTY && process.stderr.isTTY
      ? "terminal" : "non-interactive", probe: "unavailable", reason: "", next: "", verify: null,
  };
  const finish = (reason: string, next: string, probe: Report["probe"] = "unavailable"): Report =>
    ({ ...report, reason, next, probe });
  if (!supportsProcessReplacement()) {
    return finish("Native activation is unavailable here.", "Use the explicit filter or Node.js 22.15+ on macOS or Linux.");
  }
  const state = currentActivation();
  report.activation = state.active ? "on" : state.scope === "unconfirmed" ? "unknown" : "off";
  report.scope = state.scope;

  const root = globalDirectory(), paths = (process.env.PATH ?? "").split(delimiter);
  const inherited = process.env.SHELL;
  const collector = fileURLToPath(new URL("./shell.js", import.meta.url));
  // An npm bin symlink can point at the generic collector. Keep global shim paths literal.
  const entry = inherited && isAbsolute(inherited) && await realpath(inherited).catch(() => undefined) === collector
    ? collector : inherited;
  type Candidate = [Route, string | undefined, string[]];
  const candidates: Candidate[] = [
    ["SHELL", entry, [join(root, "shell/bash"), join(root, "shell/zsh"),
      collector, launchPath("shell", true), launchPath("shell", false)]],
    ...(["bash", "sh"] as const).map((name): Candidate =>
      [`PATH ${name}`, resolveProgram(name, paths), [join(root, "bin", name), launchPath(name, true), launchPath(name, false)]]),
  ];
  // Only exercise a known Lean entry. Never run an arbitrary SHELL value or turn Lean on for the probe.
  const match = candidates.find(([, path, known]) => path && isAbsolute(path) && known.includes(path));
  report.route = match?.[0] ?? null;
  if (match && !match[1]!.startsWith(root + "/")) report.scope = match[1] === collector ? "explicit-shell" : "process";
  const command = flags + " '" + license + "'";
  const args = tokenizeCommand(command);
  if (args?.at(-1) !== license) {
    return finish("The installed path is outside the literal search grammar.", "Try the README search in a simple path.");
  }
  if (!resolveProgram("rg", paths, join(root, "bin/rg"))) {
    return finish("No native ripgrep executable on PATH.", "Install rg and restart the agent after activation.");
  }
  if (process.env.RIPGREP_CONFIG_PATH) {
    return finish("RIPGREP_CONFIG_PATH is set.", "Retry in a clean shell to avoid changing the search format.");
  }
  report.verify = command;
  if (process.env.NODE_OPTIONS) {
    return finish("NODE_OPTIONS is set. Direct shims pass through.", "Retry without NODE_OPTIONS in an isolated shell.");
  }
  const shell = match?.[1];
  if (!shell || (!state.active && shell.startsWith(root + "/"))) {
    if (!state.active && state.scope !== "off") {
      return finish("Git scope is unmatched or unconfirmed.", "Check hugr-lean status --json from the agent's working directory.");
    }
    return report.activation === "off"
      ? finish("Global activation is off.", "Start one process with hugr-lean launch -- <program>.")
      : finish("No Lean shell entry selected via SHELL or PATH.", "Restart the agent from an activated shell or use hugr-lean launch -- <program>.");
  }

  try {
    const lines = (await readFile(license, "utf8")).split("\n")
      .flatMap((line, i) => line.includes("Software") ? [`${i + 1}:${line}\n`] : []);
    if (lines.length !== 4) throw new Error("Unexpected sample");
    const { stdout, stderr } = await promisify(execFile)(shell, ["-c", command],
      { encoding: "buffer", timeout: 8000, killSignal: "SIGKILL", maxBuffer: 16384 });
    if (stderr.length === 0 && stdout.equals(Buffer.from(license + ":\n" + lines.join("")))) {
      return finish("Four matches shared one path in the child shell.", "Confirm the same result in the agent's usual tool.", "grouped");
    }
    if (stderr.length === 0 && stdout.equals(Buffer.from(lines.map(line => license + ":" + line).join("")))) {
      return finish("All four paths were repeated.", "Check the selected shell and its startup settings.", "unchanged");
    }
  } catch { /* Unknown output, startup errors and timeouts must never look like success. */ }
  return finish("The probe failed or returned unexpected output.", "Check the search directly in the agent.", "inconclusive");
}

export function describeAgent(report: Report): string {
  return [
    `Lean global: ${report.activation} | scope: ${report.scope} | probe route: ${report.route ?? "none"} | caller: ${report.direct}`,
    `Child shell search: ${report.probe}. ${report.reason}`,
    "Agent tool unverified. An absolute shell can bypass the selected entry.",
    report.next,
    ...(report.verify ? ["Run just this line as a separate agent shell call:", report.verify,
      "One path + four numbered lines = grouped. Four paths = unchanged. Anything else = inconclusive."] : []),
    "This checks one search. Direct non-interactive gh calls keep the original output.",
  ].join("\n");
}
