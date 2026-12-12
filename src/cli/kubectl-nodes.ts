import { createHash } from "node:crypto";
import { tokenizeCommand } from "../core/command.js";
import { RawStore } from "../raw/index.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";

// Adapted from this MIT repository's src/cli/kubectl-replicasets.ts at
// 8d4f80129ba6be1d44e7324b3e1c647941661149. Nodes have a cluster-scoped,
// separate literal grammar; the shared capture and raw lifecycle are unchanged.
export function admitKubectlNodeJson(argv: readonly string[]): boolean {
  return argv.length === 6 && argv[0] === "kubectl" && argv[1] === "get" && argv[2] === "nodes" &&
    argv[3] === "--chunk-size=0" && argv[4] === "-o" && argv[5] === "json";
}

/** Complete successful Node JSON on the existing document capture and default raw store. */
export function kubectlNodesShellReport(command: string): TerminalDocumentReport | undefined {
  if (command.length > 4096) return;
  const argv = tokenizeCommand(command);
  if (!argv || command !== argv.join(" ") || !admitKubectlNodeJson(argv)) return;
  return {
    document: { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 },
    async reduce(source) {
      try {
        const { createKubectlNodeSummary } = await import("../profiles/kubectl-nodes.js");
        const view = createKubectlNodeSummary(source);
        if (!view) return;
        const bytes = Buffer.from(source, "utf8");
        const digest = createHash("sha256").update(bytes).digest("hex");
        const prefix = view.text + "# original " + bytes.length + " bytes SHA-256 " + digest +
          "\n[full output: hugr-lean recall ";
        if (Buffer.byteLength(prefix + "0".repeat(32) + "]\n", "utf8") >= bytes.length) return;
        const id = await new RawStore().putVerified(source);
        if (!/^[a-f0-9]{32}$/u.test(id)) return;
        const replacement = prefix + id + "]\n";
        if (Buffer.byteLength(replacement, "utf8") < bytes.length) return replacement;
      } catch {
        // The independent relay retains original bytes on validation or persistence failure.
      }
    },
  };
}
