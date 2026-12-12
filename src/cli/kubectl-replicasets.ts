import { createHash } from "node:crypto";
import { tokenizeCommand } from "../core/command.js";
import { RawStore } from "../raw/index.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";

const namespaceName = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;

// Adapted from this MIT repository's cli/kubectl-deployments.ts at
// a80fc575d3286c14e422f37db10cb0eaf62c5552. The separate grammar binds this
// report to one ReplicaSet request without widening Deployment admission.
export function admitKubectlReplicaSetJson(argv: readonly string[]): string | undefined {
  const namespace = argv[4];
  if (argv.length !== 8 || argv[0] !== "kubectl" || argv[1] !== "get" || argv[2] !== "replicasets" ||
      argv[3] !== "-n" || !namespace || !namespaceName.test(namespace) ||
      argv[5] !== "--chunk-size=0" || argv[6] !== "-o" || argv[7] !== "json") return;
  return namespace;
}

/** Complete successful ReplicaSet JSON, using the existing document capture and raw store. */
export function kubectlReplicaSetsShellReport(command: string): TerminalDocumentReport | undefined {
  if (command.length > 4096) return;
  const argv = tokenizeCommand(command);
  if (!argv || command !== argv.join(" ")) return;
  const namespace = admitKubectlReplicaSetJson(argv);
  if (namespace === undefined) return;
  return {
    document: { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 },
    async reduce(source) {
      try {
        const { createKubectlReplicaSetSummary } = await import("../profiles/kubectl-replicasets.js");
        const view = createKubectlReplicaSetSummary(source);
        if (!view || view.namespaces.some(value => value !== namespace)) return;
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
