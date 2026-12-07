import type { JsonNode } from "../core/structured-json.js";
import { scalar } from "../core/structured-json.js";
import { encodeJsonReferences } from "./kubectl-pods-json-codec.js";
import { jsonEvidence, literal, member, parseKubectlPodsJson, pointerPart, type JsonContainerKind,
  type KubectlJsonContainer, type KubectlJsonParsed, type KubectlJsonPod, type KubectlPodJsonEvidence } from "./kubectl-pods-json-model.js";

export const kubectlPodsJsonRecoveryInstruction = "# Recover: hugr-lean recover kubectl-pods-json < view.txt\n";
export interface KubectlPodJsonShared {
  readonly group: string;
  readonly field: string;
  readonly container: string | null;
  readonly containerKind: JsonContainerKind | null;
  readonly text: string;
  readonly sources: readonly KubectlPodJsonEvidence[];
}
export interface KubectlPodsJsonPrototype {
  readonly text: string;
  readonly pods: readonly { name: string; namespace: string; ready: string; phase: string | null; events: "unavailable";
    controller: string | null; controllerUid: string | null; containers: readonly { name: string; kind: JsonContainerKind; ready: string; state: string }[] }[];
  readonly groups: readonly { id: string; namespace: string; controller: string | null; controllerUid: string | null; pods: readonly string[] }[];
  readonly evidence: readonly KubectlPodJsonEvidence[];
  readonly shared: readonly KubectlPodJsonShared[];
  readonly inputBytes: number;
  readonly outputBytes: number;
  readonly selfContained: true;
  readonly originalSha256: string;
}
interface Field { readonly field: string; readonly node: JsonNode; readonly pod: KubectlJsonPod;
  readonly container: KubectlJsonContainer | null; readonly evidence: KubectlPodJsonEvidence }
interface Comparison { readonly group: string; readonly field: string; readonly values: readonly Field[];
  readonly missing: readonly KubectlJsonPod[]; readonly shared: boolean; readonly config: boolean }
const display = (value: string): string => JSON.stringify(value).replace(/[\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufffd\ufeff]/gu,
  character => "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"));

function put(fields: Map<string, Field>, parsed: KubectlJsonParsed, pod: KubectlJsonPod, node: JsonNode | undefined,
  field: string, pointer: string, container: KubectlJsonContainer | null = null, segments: readonly string[] = [field]): void {
  const key = JSON.stringify([container?.kind ?? null, container?.name ?? null, ...segments]);
  if (node) fields.set(key, { field, node, pod, container, evidence: jsonEvidence(parsed, pod, node, pointer, container) });
}
function configFields(parsed: KubectlJsonParsed, pod: KubectlJsonPod): Map<string, Field> {
  const fields = new Map<string, Field>();
  const labels = member(member(pod.node, "metadata"), "labels");
  put(fields, parsed, pod, labels, "pod labels", `${pod.pointer}/metadata/labels`);
  if (pod.spec.kind === "object") for (const entry of pod.spec.entries) {
    if (["containers", "initContainers", "ephemeralContainers"].includes(entry.name)) continue;
    put(fields, parsed, pod, entry.value, `pod spec.${entry.name}`, `${pod.pointer}/spec/${pointerPart(entry.name)}`);
  }
  for (const container of pod.containers) if (container.spec.kind === "object") for (const entry of container.spec.entries) {
    if (entry.name === "name") continue;
    put(fields, parsed, pod, entry.value, `${container.kind}/${container.name} spec.${entry.name}`,
      `${container.specPointer}/${pointerPart(entry.name)}`, container);
  }
  return fields;
}
function statusFields(parsed: KubectlJsonParsed, pod: KubectlJsonPod): Map<string, Field> {
  const fields = new Map<string, Field>();
  for (const key of ["phase", "reason", "message"]) put(fields, parsed, pod, member(pod.status, key), `pod status.${key}`, `${pod.pointer}/status/${key}`);
  const conditions = member(pod.status, "conditions");
  for (const [index, condition] of (conditions?.kind === "array" ? conditions.items : []).entries()) {
    if (scalar(member(condition, "type")) !== "Ready") continue;
    for (const key of ["status", "reason", "message"]) put(fields, parsed, pod, member(condition, key), `pod Ready.${key}`,
      `${pod.pointer}/status/conditions/${index}/${key}`);
  }
  function leaves(node: JsonNode, field: string, pointer: string, container: KubectlJsonContainer, segments: readonly string[]): void {
    if (node.kind === "object" && node.entries.length) for (const entry of node.entries)
      leaves(entry.value, `${field}.${entry.name}`, `${pointer}/${pointerPart(entry.name)}`, container, [...segments, entry.name]);
    else put(fields, parsed, pod, node, field, pointer, container, segments);
  }
  for (const container of pod.containers) {
    const status = container.status, pointer = container.statusPointer;
    if (!status || !pointer) continue;
    for (const key of ["ready", "restartCount", "state", "lastState", "image", "imageID", "started"]) {
      const node = member(status, key);
      if (node) leaves(node, `${container.kind}/${container.name} status.${key}`, `${pointer}/${key}`, container, ["status", key]);
    }
  }
  return fields;
}

function comparisons(parsed: KubectlJsonParsed): Comparison[] {
  const output: Comparison[] = [];
  for (const config of [false, true]) for (const group of parsed.groups) {
    const maps = group.members.map(pod => (config ? configFields : statusFields)(parsed, pod));
    const keys = new Set(maps.flatMap(map => [...map.keys()]));
    for (const key of keys) {
      const values = maps.flatMap(map => map.has(key) ? [map.get(key)!] : []);
      const missing = group.members.filter((_, index) => !maps[index]!.has(key));
      // Equality is deliberately literal, including each original field's layout.
      // Alternate spellings remain different, even when JSON would decode alike.
      const shared = config && group.members.length > 1 && !missing.length && values.every(value => value.evidence.text === values[0]!.evidence.text);
      output.push({ group: group.id, field: values[0]!.field, values, missing, shared, config });
    }
  }
  return output;
}

/** Internal deterministic renderer. The public wrapper additionally verifies its decoder. */
export function buildKubectlPodsJson(source: string): KubectlPodsJsonPrototype | undefined {
  const parsed = parseKubectlPodsJson(source);
  if (!parsed) return;
  const compared = comparisons(parsed), forced = new Set<JsonNode>();
  for (const comparison of compared) if (comparison.config) for (const value of comparison.values) forced.add(value.node);
  const encoded = encodeJsonReferences(source, parsed.root, forced);
  if (!encoded) return;
  const labels = new Map(parsed.pods.map((pod, index) => [pod, `P${index + 1}`]));
  const chunks = ["HuGR-Lean pods JSON v1 | observed replicas only; events unavailable in this Pod list.\n",
    "P identifiers name original /items/N objects. L is a 1-based original line. Append relative field pointers to P's path; /items/... pointers are already absolute.\n",
    "Quoted values and @ definitions retain original JSON tokens. Missing means unavailable, never healthy.\n",
    kubectlPodsJsonRecoveryInstruction];
  const evidence: KubectlPodJsonEvidence[] = [], shared: KubectlPodJsonShared[] = [];
  for (const group of parsed.groups) {
    chunks.push(`# ${group.id} namespace=${JSON.stringify(group.namespace)} ReplicaSet=${JSON.stringify(group.controller)} uid=${JSON.stringify(group.controllerUid)} observed=${group.pods.length}\n`);
    for (const pod of group.members) {
      const metadata = member(pod.node, "metadata")!, name = member(metadata, "name")!, namespace = member(metadata, "namespace")!;
      evidence.push(jsonEvidence(parsed, pod, name, `${pod.pointer}/metadata/name`), jsonEvidence(parsed, pod, namespace, `${pod.pointer}/metadata/namespace`));
      const phase = member(pod.status, "phase");
      chunks.push(`${labels.get(pod)} pod=${source.slice(...name.span)} namespace=${source.slice(...namespace.span)} ${pod.pointer}; Ready=${pod.ready}; phase=${phase ? source.slice(...phase.span) : "unavailable"}\n`);
      for (const container of pod.containers) chunks.push(`  ${container.kind}/${container.name}: Ready=${container.ready}; current=${container.state}\n`);
    }
  }
  let section = "";
  for (const comparison of compared) {
    const next = comparison.group + (comparison.config ? " configuration" : " observed status");
    if (next !== section) { chunks.push(`# ${next}\n`); section = next; }
    const variants = new Map<string, Field[]>();
    for (const field of comparison.values) {
      evidence.push(field.evidence);
      const key = literal(field.node, source), variant = variants.get(key) ?? [];
      variant.push(field); variants.set(key, variant);
    }
    chunks.push(`${comparison.shared ? "shared " : ""}${display(comparison.field)}\n`);
    for (const variant of variants.values()) {
      const first = variant[0]!, relative = first.evidence.pointer.slice(first.pod.pointer.length);
      const samePath = variant.every(field => field.evidence.pointer.slice(field.pod.pointer.length) === relative);
      const witnesses = variant.map(field => `${labels.get(field.pod)}:L${field.evidence.line}${samePath ? "" : `:${display(field.evidence.pointer)}`}`).join(" ");
      const value = comparison.config ? encoded.references.get(first.node) : literal(first.node, source);
      if (value === undefined) return;
      chunks.push(`  ${samePath ? display(relative) + " " : ""}${witnesses} = ${value}\n`);
    }
    if (comparison.missing.length) chunks.push(`  unavailable: ${comparison.missing.map(pod => labels.get(pod)).join(" ")}\n`);
    if (comparison.shared) {
      const first = comparison.values[0]!;
      shared.push({ group: comparison.group, field: comparison.field, container: first.container?.name ?? null,
        containerKind: first.container?.kind ?? null, text: first.evidence.text, sources: comparison.values.map(value => value.evidence) });
    }
  }
  chunks.push(encoded.data);
  const text = chunks.join(""), inputBytes = Buffer.byteLength(source), outputBytes = Buffer.byteLength(text);
  if (outputBytes >= inputBytes) return;
  return { text, inputBytes, outputBytes, selfContained: true, originalSha256: encoded.sha256, evidence, shared,
    pods: parsed.pods.map(pod => ({ name: pod.name, namespace: pod.namespace, ready: pod.ready, phase: pod.phase, events: pod.events,
      controller: pod.controller, controllerUid: pod.controllerUid,
      containers: pod.containers.map(container => ({ name: container.name, kind: container.kind, ready: container.ready, state: container.state })) })),
    groups: parsed.groups.map(group => ({ id: group.id, namespace: group.namespace, controller: group.controller, controllerUid: group.controllerUid, pods: group.pods })) };
}
