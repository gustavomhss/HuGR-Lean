import { tokenizeCommand } from "../core/command.js";
import { createKubectlResourceView, type ResourceKind } from "../profiles/kubectl-resources-json-v2.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";

export interface KubectlResourceAdmission {
  readonly kind: ResourceKind;
  readonly namespace: string | null;
}
const namespaceName = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;

/** Finite initial command grammar only. Not capture authority; caller must prove the boundary. */
export function admitKubectlResourceJson(argv: readonly string[]): KubectlResourceAdmission | undefined {
  if (argv[0] !== "kubectl" || argv[1] !== "get") return;
  const resource = argv[2];
  if (resource === "nodes") {
    return argv.length === 6 && argv[3] === "--chunk-size=0" && argv[4] === "-o" && argv[5] === "json"
      ? Object.freeze({ kind: "Node", namespace: null }) : undefined;
  }
  if (resource !== "deployments" && resource !== "replicasets") return;
  const namespace = argv[4];
  if (argv.length !== 8 || argv[3] !== "-n" || !namespace || !namespaceName.test(namespace) ||
      argv[5] !== "--chunk-size=0" || argv[6] !== "-o" || argv[7] !== "json") return;
  return Object.freeze({ kind: resource === "deployments" ? "Deployment" : "ReplicaSet", namespace });
}

/** Prepared report for the existing generic document relay, deliberately not wired to it. */
export function kubectlResourcesShellReport(command: string): TerminalDocumentReport | undefined {
  if (command.length > 4096) return;
  const argv = tokenizeCommand(command);
  if (!argv || command !== argv.join(" ")) return;
  const admission = admitKubectlResourceJson(argv);
  if (!admission) return;
  return {
    document: { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 },
    reduce(source) {
      const view = createKubectlResourceView(source, admission.kind);
      if (!view || view.namespaces.some(ns => ns !== admission.namespace)) return;
      return view.text;
    },
  };
}
