import { createHash } from "node:crypto";
import { isDockerReplicaCommand, createDockerReplicaSummary } from "../profiles/docker-replica-summary.js";
import { RawStore } from "../raw/index.js";
import { admittedCapturedShellCommand } from "./captured-shell.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";

/** Additional opt-in only for the existing explicit Linux Bash document boundary. */
export function admitDockerReplicaSummary(command: string | undefined, args: readonly string[], shell?: string): boolean {
  return command !== undefined && isDockerReplicaCommand(command) && admittedCapturedShellCommand(args, shell) === command;
}

export function dockerReplicaShellReport(command: string): TerminalDocumentReport | undefined {
  if (!isDockerReplicaCommand(command)) return;
  return {
    document: { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 },
    async reduce(source) {
      try {
        const view = createDockerReplicaSummary({ command, output: source, source: "shell", completeness: "complete",
          presentation: "unknown", termination: { kind: "exited", code: 0 } });
        if (!view) return;
        const raw = Buffer.from(source, "utf8"), digest = createHash("sha256").update(raw).digest("hex");
        const prefix = view + "# original " + raw.length + " bytes SHA-256 " + digest + "\n[full output: hugr-lean recall ";
        // Conservative material byte gate for this new bounded presentation.
        // The historical #246 token admission rule is not redefined here.
        if (10 * Buffer.byteLength(prefix + "0".repeat(32) + "]\n") > 3 * raw.length) return;
        const id = await new RawStore().putVerified(source);
        if (!/^[a-f0-9]{32}$/u.test(id)) return;
        const replacement = prefix + id + "]\n";
        if (10 * Buffer.byteLength(replacement) <= 3 * raw.length) return replacement;
      } catch { /* Unknown, unavailable or failed readback keeps native stdout. */ }
    },
  };
}
