import { fstatSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { isatty } from "node:tty";
import { tokenizeCommand } from "../core/command.js";
import { getProfiles } from "../core/profile-selection.js";
import { matchBunSession } from "../profiles/bun-session.js";
import { globalPrograms } from "./global.js";
import { runBunTerminal } from "./bun-terminal.js";
import { replaceProcess, resolveProgram } from "./launch.js";
import { admittedShellCommand, finishObserved, runObserved } from "./runner.js";

function admittedTerminalSearch(args: readonly string[]): string | undefined {
  // Explicit presentation flags keep native rg output stable when its descriptors are piped.
  if (process.env.RIPGREP_CONFIG_PATH || ![0, 1, 2].every(isatty)) return;
  const options = args.slice(0, 4), operands = args.slice(4);
  const numbering = options.includes("--line-number") ? "--line-number" : "-n";
  if (![numbering, "--no-heading", "--with-filename", "--color=never"].every((option) => options.includes(option)) ||
      operands.length < 2 || operands.some((operand) => operand.startsWith("-"))) return;
  const command = ["rg", ...args].join(" ");
  const argv = tokenizeCommand(command);
  if (!argv || argv.length !== args.length + 1 || args.some((arg, index) => argv[index + 1] !== arg) ||
      !getProfiles().some((profile) => profile.id === "rg" && profile.match(argv))) return;
  try {
    const out = fstatSync(1, { bigint: true }), err = fstatSync(2, { bigint: true });
    if (out.dev === err.dev && out.ino === err.ino) return command;
  } catch { /* Let the native executable handle unavailable descriptors. */ }
}

function admittedBun(args: readonly string[]): string | undefined {
  if (process.env.HUGR_LEAN_BUN_ACTIVE || [0, 1, 2].some(isatty)) return;
  if (!matchBunSession(["bun", ...args])) return;
  const command = ["bun", ...args].join(" ");
  const argv = tokenizeCommand(command);
  if (!argv || argv.length !== args.length + 1 || args.some((arg, index) => argv[index + 1] !== arg)) return;
  try {
    const out = fstatSync(1, { bigint: true }), err = fstatSync(2, { bigint: true });
    if ((out.isFIFO() || out.isSocket()) && (err.isFIFO() || err.isSocket()) &&
        (out.dev !== err.dev || out.ino !== err.ino)) return command;
  } catch { /* Leave unsupported sinks to Bun. */ }
}

function enabled(file: string): boolean {
  try { return statSync(file).isFile(); }
  catch { return false; }
}

async function main(): Promise<void> {
  const [directory, program, ...args] = process.argv.slice(2);
  if (!directory || !isAbsolute(directory) || !program || !globalPrograms.some((name) => name === program)) {
    throw new Error("Invalid global executable entry");
  }
  const paths = (process.env.PATH ?? "/usr/bin:/bin").split(":").filter((part) => resolve(part) !== directory);
  const real = resolveProgram(program, paths, join(directory, program));
  if (!real) throw new Error("Executable not found: " + program);
  const terminal = program === "rg";
  const bun = program === "bun";
  const alreadyLaunched = !terminal && !bun && !!process.env.HUGR_LEAN_LAUNCH_SHELL;
  const active = !alreadyLaunched && enabled(join(dirname(directory), "enabled"));
  if (active && bun && !process.env.HUGR_LEAN_BUN_ACTIVE) {
    const operation = matchBunSession(["bun", ...args]);
    if (operation && [0, 1, 2].every(isatty)) {
      const command = ["bun", ...args].join(" ");
      const result = await runBunTerminal(real, args, command, operation);
      if (result) return finishObserved(result);
      return replaceProcess(real, [program, ...args], process.env);
    }
  }
  const command = active ? (terminal ? admittedTerminalSearch(args) : bun ? admittedBun(args) : admittedShellCommand(args)) : undefined;
  if (!command) return replaceProcess(real, [program, ...args], process.env);
  const env = bun ? { ...process.env, HUGR_LEAN_BUN_ACTIVE: "1" } : undefined;
  finishObserved(await runObserved(real, args, { command, argv0: program, mergeOutput: terminal, env }));
}

main().catch((error: unknown) => {
  process.exitCode = 127;
  process.stderr.write("hugr-lean: " + (error instanceof Error ? error.message : String(error)) + "\n");
});
