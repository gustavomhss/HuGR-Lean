import { parseKubectlPods } from "./kubectl-pods-parser.js";
import type { KubectlPodsPrototype, ParsedPod, PodEvidence, PodGroup, SharedPodField } from "./kubectl-pods-model.js";

export type * from "./kubectl-pods-model.js";
export { parseKubectlPods } from "./kubectl-pods-parser.js";

const identityFields = new Set(["Name", "Namespace", "Controlled By"]);
const fieldKey = (field: PodEvidence): string => `${field.container ?? ""}\0${field.field}`;

function replicaGroups(pods: ParsedPod[]): ParsedPod[][] {
  const buckets = new Map<string, ParsedPod[]>();
  for (const pod of pods) {
    // A name prefix is never a substitute for the observed owner or labels.
    const key = pod.controller?.startsWith("ReplicaSet/") && pod.labels !== "<none>" ?
      JSON.stringify([pod.namespace, pod.controller, pod.labels,
        pod.containers.map(item => [item.kind, item.name]).sort()]) : `isolated:${pod.namespace}/${pod.name}`;
    const members = buckets.get(key) ?? [];
    members.push(pod);
    buckets.set(key, members);
  }
  return [...buckets.values()];
}

/**
 * Pure research view. Callers must retain the original and add their actual recall
 * hint before measuring. It is intentionally absent from the shipped dispatcher.
 * Equal fields are factored only within a compatible, observed ReplicaSet group.
 * The caller supplies a known-complete successful capture. This API has no argv,
 * exit status, stderr, client version or stream-completeness metadata and MUST NOT
 * be used as process admission. Those checks remain unimplemented behind K3.
 */
export function prototypeKubectlPods(source: string): KubectlPodsPrototype | undefined {
  const parsed = parseKubectlPods(source);
  if (!parsed) return;
  const buckets = replicaGroups(parsed);
  if (!buckets.some(group => group.length > 1)) return;
  const groups: PodGroup[] = [], shared: SharedPodField[] = [], chunks: string[] = [
    "Observed pod comparison — prototype\n",
    "Ready comes from rendered conditions; events are historical observations. Missing fields remain unknown.\n",
  ];
  for (const [index, members] of buckets.entries()) {
    const first = members[0]!, id = `g${index + 1}`;
    groups.push({ id, namespace: first.namespace, controller: first.controller, pods: members.map(pod => pod.name) });
    chunks.push(`\nGroup ${id}: namespace ${first.namespace}; ${first.controller ?? "controller unavailable"}; ${members.length} observed pod(s)\n`);
    const common = new Set<string>();
    if (members.length > 1) {
      for (const field of first.fields) {
        if (identityFields.has(field.field) || field.field.startsWith("Events")) continue;
        const key = fieldKey(field);
        const sources = members.map(pod => pod.fields.find(candidate => fieldKey(candidate) === key));
        if (sources.every(candidate => candidate && candidate.text === field.text)) {
          common.add(key);
          shared.push({ group: id, field: field.field, container: field.container, text: field.text, sources: sources as PodEvidence[] });
        }
      }
    }
    chunks.push("Current readiness and per-pod differences:\n");
    for (const pod of members) {
      chunks.push(`\nPod ${pod.name}: Ready=${pod.ready}; ${pod.containers.map(container =>
        `${container.kind === "Init Containers" ? "init " : ""}${container.name}.Ready=${container.ready}`).join(", ")}; events=${pod.events}\n`);
      let previousContainer: string | null | undefined;
      for (const field of pod.fields) {
        if (identityFields.has(field.field) || common.has(fieldKey(field))) continue;
        if (field.container !== previousContainer) {
          chunks.push(field.container ? `Container ${field.container}:\n` : "Pod evidence (event container unknown unless named):\n");
          previousContainer = field.container;
        }
        chunks.push(`L${field.line}:\n`, field.text);
      }
      if (pod.events === "unavailable") chunks.push("Events: unavailable — no section was rendered.\n");
    }
    const sharedHere = shared.filter(field => field.group === id);
    if (sharedHere.length) {
      chunks.push("\nExactly equal in every observed pod in this group (shown once):\n");
      let previousContainer: string | null | undefined;
      for (const field of sharedHere) {
        if (field.container !== previousContainer) {
          chunks.push(field.container ? `Container ${field.container}:\n` : "Pod fields:\n");
          previousContainer = field.container;
        }
        chunks.push(`L${field.sources[0]!.line}:\n`, field.text);
      }
    }
  }
  const text = chunks.join("");
  return { text, pods: parsed.map(({ name, namespace, controller, ready, events, containers }) =>
    ({ name, namespace, controller, ready, events, containers })), groups, evidence: parsed.flatMap(pod => pod.fields), shared,
  inputBytes: Buffer.byteLength(source, "utf8"), outputBytes: Buffer.byteLength(text, "utf8") };
}
