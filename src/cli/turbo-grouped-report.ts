import { createHash } from "node:crypto";
import { turboGroupedTaskCommand } from "../profiles/turbo.js";
import { createTurboSharedInventory } from "../profiles/turbo-shared-inventory.js";
import { filter } from "../core/index.js";
import { RawStore } from "../raw/index.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";

// Use the same captured-document admission and verified raw lifecycle as
// the published test report routes. Turbo's existing inherited stderr remains
// native; only this exact new route requires recovery before showing a view.
export function turboGroupedShellReport(command: string): TerminalDocumentReport | undefined {
  if (command !== turboGroupedTaskCommand) return;
  return {
    document: { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 },
    async reduce(source) {
      try {
        const observation = { command, output: source, source: "shell", completeness: "complete",
          presentation: "unknown", termination: { kind: "exited", code: 0 } } as const;
        const previous = filter(observation);
        const baseline = previous.status === "reduced" && previous.profile === "turbo" ? previous.replacement : source;
        const shared = createTurboSharedInventory(observation);
        const view = shared && Buffer.byteLength(shared) < Buffer.byteLength(baseline) ? shared : baseline;
        const bytes = Buffer.from(source, "utf8"), digest = createHash("sha256").update(bytes).digest("hex");
        const prefix = view + "# original " + bytes.length + " bytes SHA-256 " + digest +
          "\n[full output: hugr-lean recall ";
        if (Buffer.byteLength(prefix + "0".repeat(32) + "]\n") >= bytes.length) return;
        const id = await new RawStore().putVerified(source);
        if (!/^[a-f0-9]{32}$/u.test(id)) return;
        const replacement = prefix + id + "]\n";
        if (Buffer.byteLength(replacement) < bytes.length) return replacement;
      } catch {
        // Preserve stdout when parsing, saving or readback fails.
      }
    },
  };
}
