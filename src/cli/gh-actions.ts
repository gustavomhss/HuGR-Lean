import { createHash } from "node:crypto";
import { fstatSync, realpathSync, statSync } from "node:fs";
import { tokenizeCommand } from "../core/command.js";
import { createGhActionsView } from "../profiles/gh-actions.js";
import { RawStore } from "../raw/index.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";
import { ghActionsRawDirectory } from "./gh-actions-recovery.js";

const inputLimit = 16 * 1024 * 1024;
const viewLimit = 16 * 1024;
const numeric = /^[1-9][0-9]*$/u;
const repository = /^(?:[A-Za-z0-9.-]+\/)?[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u;
type Recovery = Pick<RawStore, "put" | "get">;

/** Recognize a qualified native argv without changing its values or order. */
function invocation(args: readonly string[]): { logFailed: boolean } | undefined {
  if (args[0] !== "run" || args[1] !== "view") return;
  let run: string | undefined, job: string | undefined, mode: string | undefined;
  const flags = new Set<string>();
  for (let i = 2; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--log" || arg === "--log-failed") {
      if (mode) return;
      mode = arg;
      continue;
    }
    const equal = /^(--job|--attempt|--repo)=(.*)$/u.exec(arg);
    const key = equal?.[1] ?? arg;
    const flag = key === "-j" ? "--job" : key === "-a" ? "--attempt" : key === "-R" ? "--repo" : key;
    if (["--job", "--attempt", "--repo"].includes(flag)) {
      if (flags.has(flag)) return;
      flags.add(flag);
      const value = equal?.[2] ?? args[++i];
      if (!value || !(flag === "--repo" ? repository : numeric).test(value)) return;
      if (flag === "--job") job = value;
    } else {
      if (run || !numeric.test(arg)) return;
      run = arg;
    }
  }
  // gh 2.79 warns and ignores the run when --job is also supplied. Leave that
  // whole interaction native instead of attaching an incorrect run identity.
  if (!mode || (!run && !job) || (run && job)) return;
  return { logFailed: mode === "--log-failed" };
}

/** A compact view is a local receipt-backed presentation of the same native log. */
export function ghActionsTerminalReport(args: readonly string[], recovery?: Recovery): TerminalDocumentReport | undefined {
  const selected = invocation(args);
  if (!selected) return;
  return {
    document: { maxBytes: inputLimit, idleMs: 2000, replyMs: 12000 },
    async reduce(original) {
      if (Buffer.byteLength(original, "utf8") > inputLimit) return;
      try {
        const candidate = createGhActionsView(original, { maxViewBytes: 12 * 1024, ...selected });
        if (!candidate) return;
        const bytes = Buffer.from(original, "utf8");
        const digest = createHash("sha256").update(bytes).digest("hex");
        const store = recovery ?? new RawStore({ directory: ghActionsRawDirectory() });
        const id = await store.put(original);
        if (!/^[a-f0-9]{32}$/u.test(id)) return;
        const recalled = await store.get(id);
        if (recalled === undefined || !Buffer.from(recalled, "utf8").equals(bytes)) return;
        const view = candidate.text + (candidate.text.endsWith("\n") ? "" : "\n") +
          `[full output: hugr-lean recall gh-actions:${id}]\n` +
          `[original: ${bytes.length} bytes; SHA-256 ${digest}; local retention up to 7 days]\n`;
        if (Buffer.byteLength(view, "utf8") <= viewLimit && Buffer.byteLength(view, "utf8") < bytes.length) return view;
      } catch {
        // A failed save/readback cannot authorize omitting original bytes.
      }
    },
  };
}

/** Existing generic captured-shell boundary, not a producer-shim or host-identity heuristic. */
export function ghActionsShellReport(command: string): TerminalDocumentReport | undefined {
  const argv = tokenizeCommand(command);
  return argv?.[0] === "gh" ? ghActionsTerminalReport(argv.slice(1)) : undefined;
}

export function admittedGhActionsShellCommand(args: readonly string[], shell?: string): string | undefined {
  const command = args[1];
  if (process.platform !== "linux" || !shell || args.length !== 2 || args[0] !== "-c" ||
      !command || !ghActionsShellReport(command)) return;
  // A startup-capable shell can resolve a different command or change descriptors.
  if (Object.keys(process.env).some(key => /^(?:BASH_|SSH_|SSH2_)/u.test(key) ||
      ["ENV", "SHELLOPTS", "BASHOPTS", "POSIXLY_CORRECT", "REMOTEHOST"].includes(key))) return;
  try {
    if (realpathSync(shell) !== realpathSync("/bin/bash")) return;
    const input = fstatSync(0, { bigint: true }), nil = statSync("/dev/null", { bigint: true });
    const out = fstatSync(1, { bigint: true }), err = fstatSync(2, { bigint: true });
    if (!input.isCharacterDevice() || input.dev !== nil.dev || input.ino !== nil.ino ||
        // The explicitly selected capture entry is the opt-in; sockets are a
        // narrowly tested transport, not independent authorization. Ordinary
        // POSIX outer pipes use FIFOs and must preserve the original.
        !out.isSocket() || !err.isSocket() ||
        out.dev === err.dev && out.ino === err.ino) return;
    return command;
  } catch { return; }
}
