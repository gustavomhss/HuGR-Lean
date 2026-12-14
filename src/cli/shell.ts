#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { admitDockerReplicaSummary } from "./docker-replica-summary.js";
import { admittedShellCommand, finishObserved, runObserved } from "./runner.js";

const launchTarget = process.env.HUGR_LEAN_LAUNCH_TARGET;

try {
  const shell = launchTarget ?? process.env.HUGR_LEAN_REAL_SHELL ?? (process.platform === "win32" ? process.env.ComSpec : "/bin/sh");
  if (!shell || !isAbsolute(shell) || realpathSync(shell) === realpathSync(fileURLToPath(import.meta.url))) {
    throw new Error("HUGR_LEAN_REAL_SHELL must name an absolute path to a different shell");
  }
  const args = process.argv.slice(2);
  const argv0 = launchTarget === undefined ? undefined : process.env.HUGR_LEAN_LAUNCH_ARGV0;
  const env = launchTarget === undefined ? undefined : { ...process.env };
  if (env) {
    delete env.HUGR_LEAN_LAUNCH_TARGET;
    delete env.HUGR_LEAN_LAUNCH_ARGV0;
  }
  const capturedShell = argv0 === "sh" || argv0 === "bash" ? undefined : shell;
  const command = admittedShellCommand(args, undefined, capturedShell);
  finishObserved(await runObserved(shell, args, {
    // The explicit generic SHELL entry owns the complete captured command.
    // PATH aliases are ordinary shell invocations, not capture authority.
    command, replicaSummary: admitDockerReplicaSummary(command, args, capturedShell),
    env, argv0: argv0 === "sh" || argv0 === "bash" ? argv0 : undefined,
  }));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`hugr-lean-shell: ${message}\n`);
  process.exitCode = 127;
}
