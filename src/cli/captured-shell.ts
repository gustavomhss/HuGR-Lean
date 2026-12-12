import { fstatSync, realpathSync, statSync } from "node:fs";

/** Existing explicit Linux Bash capture contract; the caller separately selects a known report. */
export function admittedCapturedShellCommand(args: readonly string[], shell?: string): string | undefined {
  const command = args[1];
  if (process.platform !== "linux" || !shell || args.length !== 2 || args[0] !== "-c" || !command) return;
  // A startup-capable shell can resolve a different command or change descriptors.
  if (Object.keys(process.env).some(key => /^(?:BASH_|SSH_|SSH2_)/u.test(key) ||
      ["ENV", "SHELLOPTS", "BASHOPTS", "POSIXLY_CORRECT", "REMOTEHOST"].includes(key))) return;
  try {
    if (realpathSync(shell) !== realpathSync("/bin/bash")) return;
    const input = fstatSync(0, { bigint: true }), nil = statSync("/dev/null", { bigint: true });
    const out = fstatSync(1, { bigint: true }), err = fstatSync(2, { bigint: true });
    if (!input.isCharacterDevice() || input.dev !== nil.dev || input.ino !== nil.ino ||
        // Explicit capture selection is the opt-in. An ordinary FIFO pipeline,
        // output file or merged sink does not acquire a display contract.
        !out.isSocket() || !err.isSocket() ||
        out.dev === err.dev && out.ino === err.ino) return;
    return command;
  } catch { return; }
}
