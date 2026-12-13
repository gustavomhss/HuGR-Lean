import { execFileSync } from "node:child_process";
import { existsSync, fstatSync, statSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { isatty } from "node:tty";
import { tokenizeCommand } from "../core/command.js";
import { getProfiles } from "../core/profile-selection.js";
import { matchBunSession } from "../profiles/bun-session.js";
import { terminalCompilerReport } from "../profiles/tsc.js";
import { bunRunTerminalReport } from "./bun-run.js";
import { curlJsonTerminalReport } from "./curl-json.js";
import { admitDockerReplicaSummary } from "./docker-replica-summary.js";
import { dockerPsTerminalReport } from "./docker-ps.js";
import { literalDockerContext } from "./docker-context.js";
import { literalKubectlContext } from "./kubectl-context.js";
import { kubectlPodsJsonTerminalReport } from "./kubectl-native.js";
import { eslintTerminalReport } from "./eslint-terminal.js";
import { runForegroundTerminal } from "./foreground-terminal.js";
import { ghActionsTerminalReport } from "./gh-actions.js";
import { globalPrograms, nativeBashExec } from "./global.js";
import { replaceProcess } from "./launch.js";
import { npmRunTerminalReport } from "./npm-run.js";
import { pnpmRunTerminalReport } from "./pnpm-run.js";
import { yarnRunTerminalReport } from "./yarn-run.js";
import { viteVitestReport } from "./vite-vitest.js";
import { inPackageScript } from "./package-script.js";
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
    if (out.dev !== err.dev || out.ino !== err.ino) return;
    // If this process owns the terminal session, its death can hang up the relay's TTY.
    const state = execFileSync("/bin/ps", ["-o", "stat=", "-p", String(process.pid)], {
      encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 1000,
    }).trim();
    if (state && !state.includes("s")) return command;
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
  const supplied = process.argv.slice(2);
  const shellEntry = supplied[0] === "--shell-entry";
  if (shellEntry) supplied.shift();
  const dockerContext = supplied[0] === "--docker-context" ? (supplied.shift(), supplied.shift()) : undefined;
  const kubectlContext = supplied[0] === "--kubectl-context" ? (supplied.shift(), supplied.shift()) : undefined;
  const [state, program, real, ...args] = supplied;
  if (!state || !isAbsolute(state) || !program || !real ||
      !(globalPrograms.some((name) => name === program) || shellEntry && program === "zsh") ||
      shellEntry && (!isAbsolute(real) || !["bash", "zsh"].includes(program))) {
    throw new Error("Invalid global executable entry");
  }
  const terminal = program === "rg";
  const bun = program === "bun";
  const shell = program === "bash" || program === "sh" || shellEntry;
  const bunCapture = { HUGR_LEAN_BUN_ACTIVE: "1" };
  const alreadyLaunched = shell && !!process.env.HUGR_LEAN_LAUNCH_SHELL;
  const active = !alreadyLaunched && enabled(state);
  // The native shell owns exec failures and shebangless executable fallback.
  // The constant script passes the selected executable and all arguments literally.
  const dispatcher = existsSync("/bin/bash") ? "/bin/bash" : "/bin/sh";
  const script = dispatcher === "/bin/bash" ? nativeBashExec : 'set +p; exec "$@"';
  const argv = ["-p", "-c", script, shellEntry ? real : program, real, ...args];
  // The foreground script owns the compiler or Bun report, even when its
  // children resolve our global shims. Other capture routes retain their checks.
  // Turbo writes directly to its terminal so SIGKILL cannot discard held output.
  if (active && program !== "turbo" && !inPackageScript(process.env) && [0, 1, 2].every(isatty)) {
    const invoked = [program, ...args];
    const report = program === "npm" ? npmRunTerminalReport(args, real)
      : program === "pnpm" ? pnpmRunTerminalReport(args, real)
      : program === "yarn" ? yarnRunTerminalReport(args, real)
      : program === "vite" || program === "vitest" ? viteVitestReport(program, args, real)
      : program === "eslint" ? eslintTerminalReport(args, real)
      : program === "curl" ? curlJsonTerminalReport(args)
      : program === "gh" ? ghActionsTerminalReport(args)
      : program === "docker" ? literalDockerContext(dockerContext, invoked) ? dockerPsTerminalReport(invoked) : undefined
      : program === "kubectl" ? literalKubectlContext(kubectlContext, invoked) ? kubectlPodsJsonTerminalReport(invoked) : undefined
      : !bun ? terminalCompilerReport(invoked)
      : args[0] === "run" && !process.env.HUGR_LEAN_BUN_ACTIVE ? bunRunTerminalReport(args) : undefined;
    if (report) {
      const result = await runForegroundTerminal(dispatcher, argv, report);
      if (result) {
        finishObserved(result);
        // Only after the independent broker has completed terminal delivery.
        // RawStore's existing dead-owner recovery covers an interrupted save.
        if (result.abandonPendingReduction && !result.signal) process.exit();
        return;
      }
    }
  }
  // The producer shim has exactly one admitted route above. Never infer a
  // captured consumer from an ordinary non-TTY gh invocation. The configured
  // shell entry below is a separate, explicitly selected generic boundary.
  if (program === "gh") return replaceProcess(dispatcher, [dispatcher, ...argv], process.env);
  const command = active ? (terminal ? admittedTerminalSearch(args)
    : bun ? admittedBun(args) : shell ? admittedShellCommand(args, {
      shell: real, configuredEntry: shellEntry, kubectlShim: join(dirname(state), "bin", "kubectl"),
    }, shellEntry ? real : undefined) : undefined) : undefined;
  if (!command) return replaceProcess(dispatcher, [dispatcher, ...argv], process.env);
  const env = bun ? { ...process.env, ...bunCapture } : undefined;
  const replicaSummary = shell && shellEntry && admitDockerReplicaSummary(command, args, real);
  finishObserved(await runObserved(dispatcher, argv, { command, mergeOutput: terminal, env, replicaSummary }));
}

main().catch((error: unknown) => {
  process.exitCode = 127;
  process.stderr.write("hugr-lean: " + (error instanceof Error ? error.message : String(error)) + "\n");
});
