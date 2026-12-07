import { parseJson, scalar, nonnegativeInteger, type JsonNode } from "../core/structured-json.js";
import type { Span } from "../core/types.js";

export const kubectlPodsJsonRecoveryLimit = 1024 * 1024;
export type JsonContainerKind = "containers" | "initContainers";
export type JsonReady = "True" | "False" | "Unknown";
export interface KubectlPodJsonEvidence {
  readonly pod: string;
  readonly namespace: string;
  readonly container: string | null;
  readonly containerKind: JsonContainerKind | null;
  readonly pointer: string;
  readonly span: Span;
  readonly line: number;
  readonly text: string;
}
export interface KubectlJsonContainer {
  readonly name: string;
  readonly kind: JsonContainerKind;
  readonly ready: JsonReady;
  readonly state: "running" | "waiting" | "terminated" | "unknown";
  readonly spec: JsonNode;
  readonly specPointer: string;
  readonly status: JsonNode | undefined;
  readonly statusPointer: string | undefined;
}
export interface KubectlJsonPod {
  readonly name: string;
  readonly namespace: string;
  readonly uid: string | undefined;
  readonly pointer: string;
  readonly node: JsonNode;
  readonly spec: JsonNode;
  readonly status: JsonNode | undefined;
  readonly controller: string | null;
  readonly controllerUid: string | null;
  readonly ready: JsonReady;
  readonly phase: string | null;
  readonly events: "unavailable";
  readonly containers: readonly KubectlJsonContainer[];
  readonly groupKey: string;
}
export interface KubectlJsonGroup {
  readonly id: string;
  readonly namespace: string;
  readonly controller: string | null;
  readonly controllerUid: string | null;
  readonly pods: readonly string[];
  readonly members: readonly KubectlJsonPod[];
}
export interface KubectlJsonParsed {
  readonly source: string;
  readonly root: JsonNode;
  readonly pods: readonly KubectlJsonPod[];
  readonly groups: readonly KubectlJsonGroup[];
  readonly lineStarts: readonly number[];
}

export function member(node: JsonNode | undefined, name: string): JsonNode | undefined {
  return node?.kind === "object" ? node.entries.find(entry => entry.name === name)?.value : undefined;
}
export const pointerPart = (value: string): string => value.replace(/~/gu, "~0").replace(/\//gu, "~1");
export function literal(node: JsonNode, source: string): string {
  if (node.kind === "scalar") return source.slice(...node.span);
  if (node.kind === "array") return "[" + node.items.map(item => literal(item, source)).join(",") + "]";
  return "{" + node.entries.map(entry => source.slice(...entry.key.span) + ":" + literal(entry.value, source)).join(",") + "}";
}
export function safeJsonText(source: string): boolean {
  if (!source.length || source.length > kubectlPodsJsonRecoveryLimit || Buffer.byteLength(source) > kubectlPodsJsonRecoveryLimit ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufffd\ufeff]/u.test(source)) return false;
  for (const char of source) if (char.length === 1 && /[\ud800-\udfff]/u.test(char)) return false;
  return true;
}
const namePattern = /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/u;
const uidPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,253}$/u;
const text = (node: JsonNode | undefined): string | undefined => typeof scalar(node) === "string" ? scalar(node) as string : undefined;
const object = (node: JsonNode | undefined): node is Extract<JsonNode, { kind: "object" }> => node?.kind === "object";
const readyValue = (node: JsonNode | undefined): JsonReady => scalar(node) === true ? "True" : scalar(node) === false ? "False" : "Unknown";

function containers(spec: JsonNode, status: JsonNode | undefined, pointer: string, source: string): KubectlJsonContainer[] | undefined {
  const output: KubectlJsonContainer[] = [], allNames = new Set<string>();
  for (const kind of ["containers", "initContainers"] as const) {
    const specs = member(spec, kind), statuses = member(status, kind === "containers" ? "containerStatuses" : "initContainerStatuses");
    if (kind === "containers" && (specs?.kind !== "array" || !specs.items.length)) return;
    if ((specs !== undefined && specs.kind !== "array") || (statuses !== undefined && statuses.kind !== "array")) return;
    const statusNames = new Set<string>();
    const group: KubectlJsonContainer[] = [];
    for (const [index, container] of (specs?.kind === "array" ? specs.items : []).entries()) {
      const name = text(member(container, "name"));
      if (!object(container) || !name || !namePattern.test(name) || allNames.has(name) || allNames.size >= 64) return;
      allNames.add(name);
      group.push({ name, kind, ready: "Unknown", state: "unknown", spec: container,
        specPointer: `${pointer}/spec/${kind}/${index}`, status: undefined, statusPointer: undefined });
    }
    for (const [index, current] of (statuses?.kind === "array" ? statuses.items : []).entries()) {
      const name = text(member(current, "name")), target = group.findIndex(container => container.name === name);
      if (!object(current) || !name || target < 0 || statusNames.has(name)) return;
      statusNames.add(name);
      for (const key of ["ready", "started"])
        if (member(current, key) !== undefined && typeof scalar(member(current, key)) !== "boolean") return;
      if (member(current, "restartCount") !== undefined && nonnegativeInteger(member(current, "restartCount"), source) === undefined) return;
      for (const key of ["image", "imageID", "containerID"]) if (member(current, key) !== undefined && text(member(current, key)) === undefined) return;
      const state = member(current, "state"), lastState = member(current, "lastState");
      for (const value of [state, lastState]) {
        if (value !== undefined && (!object(value) || value.entries.length > 1 || value.entries.some(entry =>
          !["running", "waiting", "terminated"].includes(entry.name) || !object(entry.value)))) return;
      }
      const stateName = object(state) ? state.entries[0]?.name : undefined;
      group[target] = { ...group[target]!, ready: readyValue(member(current, "ready")),
        state: stateName === "running" || stateName === "waiting" || stateName === "terminated" ? stateName : "unknown",
        status: current, statusPointer: `${pointer}/status/${kind === "containers" ? "containerStatuses" : "initContainerStatuses"}/${index}` };
    }
    output.push(...group);
  }
  // Ephemeral containers have a different lifecycle; initially preserve that form natively.
  for (const [node, key] of [[spec, "ephemeralContainers"], [status, "ephemeralContainerStatuses"]] as const) {
    const value = member(node, key);
    if (value !== undefined && (value.kind !== "array" || value.items.length)) return;
  }
  return output;
}

function parsePod(node: JsonNode, index: number, source: string): KubectlJsonPod | undefined {
  if (!object(node) || scalar(member(node, "kind")) !== "Pod" || scalar(member(node, "apiVersion")) !== "v1") return;
  const metadata = member(node, "metadata"), spec = member(node, "spec"), status = member(node, "status");
  if (!object(metadata) || !object(spec) || (status !== undefined && !object(status))) return;
  const name = text(member(metadata, "name")), namespace = text(member(metadata, "namespace")), uid = text(member(metadata, "uid"));
  if (!name || !namespace || !namePattern.test(name) || !namePattern.test(namespace) ||
      (member(metadata, "uid") !== undefined && (!uid || !uidPattern.test(uid)))) return;
  const labels = member(metadata, "labels"), owners = member(metadata, "ownerReferences");
  if (labels !== undefined && (!object(labels) || labels.entries.some(entry => text(entry.value) === undefined))) return;
  if (owners !== undefined && owners.kind !== "array") return;
  const controllers = owners?.kind === "array" ? owners.items.filter(owner => scalar(member(owner, "controller")) === true) : [];
  if (owners?.kind === "array" && owners.items.some(owner => !object(owner) ||
      (member(owner, "controller") !== undefined && typeof scalar(member(owner, "controller")) !== "boolean"))) return;
  if (controllers.length > 1) return;
  const owner = controllers[0];
  const ownerName = text(member(owner, "name")), ownerUid = text(member(owner, "uid"));
  const controller = scalar(member(owner, "kind")) === "ReplicaSet" && scalar(member(owner, "apiVersion")) === "apps/v1" &&
    ownerName && namePattern.test(ownerName) && ownerUid && uidPattern.test(ownerUid) ? ownerName : null;
  const pointer = `/items/${index}`, parsedContainers = containers(spec, status, pointer, source);
  if (!parsedContainers) return;
  const conditions = member(status, "conditions");
  if (conditions !== undefined && conditions.kind !== "array") return;
  const types = new Set<string>();
  let ready: JsonReady = "Unknown";
  for (const condition of conditions?.kind === "array" ? conditions.items : []) {
    const type = text(member(condition, "type")), value = text(member(condition, "status"));
    if (!object(condition) || !type || types.has(type) || !["True", "False", "Unknown"].includes(value ?? "")) return;
    types.add(type);
    if (type === "Ready") ready = value as JsonReady;
  }
  const phase = text(member(status, "phase"));
  if (member(status, "phase") !== undefined && phase === undefined) return;
  const labelIdentity = object(labels) ? labels.entries.map(entry => [entry.name, text(entry.value)]).sort((a, b) => a[0]! < b[0]! ? -1 : a[0]! > b[0]! ? 1 : 0) : null;
  const containerIdentity = parsedContainers.map(container => `${container.kind}/${container.name}`).sort();
  const groupKey = controller ? JSON.stringify([namespace, controller, ownerUid, labelIdentity, containerIdentity]) : `single:${index}`;
  return { name, namespace, uid, pointer, node, spec, status, controller, controllerUid: controller ? ownerUid! : null,
    ready, phase: phase ?? null, events: "unavailable", containers: parsedContainers, groupKey };
}

/** The AST keeps each value's actual JSON owner, including escaped multiline strings. */
export function parseKubectlPodsJson(source: string): KubectlJsonParsed | undefined {
  if (!safeJsonText(source)) return;
  const root = parseJson(source);
  if (!root || !object(root) || scalar(member(root, "apiVersion")) !== "v1" ||
      !["List", "PodList"].includes(text(member(root, "kind")) ?? "")) return;
  const items = member(root, "items");
  if (items?.kind !== "array" || items.items.length < 2 || items.items.length > 128) return;
  const pods: KubectlJsonPod[] = [], identities = new Set<string>(), uids = new Set<string>();
  for (const [index, item] of items.items.entries()) {
    const pod = parsePod(item, index, source);
    if (!pod || identities.has(`${pod.namespace}/${pod.name}`) || (pod.uid && uids.has(pod.uid)) ||
        (pods.length && pod.namespace !== pods[0]!.namespace)) return;
    identities.add(`${pod.namespace}/${pod.name}`); if (pod.uid) uids.add(pod.uid); pods.push(pod);
  }
  const grouped = new Map<string, KubectlJsonPod[]>();
  for (const pod of pods) { const group = grouped.get(pod.groupKey) ?? []; group.push(pod); grouped.set(pod.groupKey, group); }
  const groups = [...grouped.values()].map((members, index) => ({ id: `G${index + 1}`, namespace: members[0]!.namespace,
    controller: members[0]!.controller, controllerUid: members[0]!.controllerUid, pods: members.map(pod => pod.name), members }));
  const lineStarts = [0];
  for (let index = source.indexOf("\n"); index >= 0; index = source.indexOf("\n", index + 1)) lineStarts.push(index + 1);
  return { source, root, pods, groups, lineStarts };
}

export function jsonEvidence(parsed: KubectlJsonParsed, pod: KubectlJsonPod, node: JsonNode, pointer: string,
  container: KubectlJsonContainer | null = null): KubectlPodJsonEvidence {
  let low = 0, high = parsed.lineStarts.length;
  while (low + 1 < high) { const middle = Math.floor((low + high) / 2); if (parsed.lineStarts[middle]! <= node.span[0]) low = middle; else high = middle; }
  return { pod: pod.name, namespace: pod.namespace, container: container?.name ?? null, containerKind: container?.kind ?? null,
    pointer, span: node.span, line: low + 1, text: parsed.source.slice(...node.span) };
}
