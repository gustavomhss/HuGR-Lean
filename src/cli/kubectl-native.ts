import { tokenizeCommand } from "../core/command.js";
import { prototypeKubectlPodsJsonV2 } from "../profiles/kubectl-pods-json-v2.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";

export interface KubectlPodsJsonAdmission {
  readonly namespace: string;
  readonly selector: string;
}

const namespaceName = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const labelName = /^[A-Za-z0-9](?:[A-Za-z0-9_.-]{0,61}[A-Za-z0-9])?$/u;
const dnsLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const options = new Map([["-n", "namespace"], ["--namespace", "namespace"],
  ["-l", "selector"], ["--selector", "selector"], ["-o", "output"], ["--output", "output"]]);

function equalitySelector(value: string): boolean {
  if (!value || value.length > 1024) return false;
  const requirements = value.split(","), keys = new Set<string>();
  if (requirements.length > 32) return false;
  for (const requirement of requirements) {
    const match = /^([^=]+)==?([^=]*)$/u.exec(requirement);
    if (!match || keys.has(match[1]!)) return false;
    const parts = match[1]!.split("/");
    if (parts.length > 2 || !labelName.test(parts.at(-1)!)) return false;
    if (parts.length === 2 && (parts[0]!.length > 253 || !parts[0]!.split(".").every(part => dnsLabel.test(part)))) return false;
    if (match[2] && !labelName.test(match[2])) return false;
    keys.add(match[1]!);
  }
  return true;
}

/** Recognize one finite native request. Never reconstruct or change its argv. */
export function admitKubectlPodsJson(argv: readonly string[]): KubectlPodsJsonAdmission | undefined {
  if (argv[0] !== "kubectl" || argv.length > 16) return;
  let get = false, resource = false;
  const values = new Map<string, string>();
  for (let index = 1; index < argv.length; index++) {
    const token = argv[index]!;
    if (!get && token === "get") { get = true; continue; }
    if (get && !resource && ["pod", "pods", "po"].includes(token)) { resource = true; continue; }
    let key = options.get(token), value: string | undefined;
    if (key) value = argv[++index];
    else {
      const long = /^--(namespace|selector|output)=(.+)$/u.exec(token);
      const short = /^-([nlo])=?(.+)$/u.exec(token);
      if (long) { key = long[1]; value = long[2]; }
      else if (short) { key = short[1] === "n" ? "namespace" : short[1] === "l" ? "selector" : "output"; value = short[2]; }
    }
    // Namespace is persistent; the get-specific flags follow the verb.
    if (!key || (!get && key !== "namespace") || !value || values.has(key)) return;
    values.set(key, value);
  }
  const namespace = values.get("namespace"), selector = values.get("selector");
  if (!get || !resource || !namespace || !namespaceName.test(namespace) || !selector ||
      !equalitySelector(selector) || values.get("output") !== "json") return;
  return Object.freeze({ namespace, selector });
}

/** The shell grammar is narrower than shell evaluation and never expands words. */
export function literalKubectlPodsJson(command: string): KubectlPodsJsonAdmission | undefined {
  if (command.length > 4096) return;
  const argv = tokenizeCommand(command);
  return argv && admitKubectlPodsJson(argv);
}

/** Existing v2 view and self-contained recovery, with no alternative renderer. */
export function kubectlPodsJsonTerminalReport(argv: readonly string[]): (Omit<TerminalDocumentReport, "reduce"> & { reduce(output: string): string | undefined }) | undefined {
  const admission = admitKubectlPodsJson(argv);
  if (!admission) return;
  return {
    verifiedRecovery: true,
    reduce(output) {
      const candidate = prototypeKubectlPodsJsonV2(output);
      if (!candidate || candidate.pods.length < 2 || candidate.pods.some(pod => pod.namespace !== admission.namespace) ||
          candidate.selfContained !== true || candidate.outputBytes >= candidate.inputBytes ||
          Buffer.byteLength(candidate.text) >= Buffer.byteLength(output)) return;
      return candidate.text;
    },
  };
}
