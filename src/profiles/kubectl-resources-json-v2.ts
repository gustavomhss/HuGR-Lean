import { parseJson, scalar, nonnegativeInteger, type JsonNode } from "../core/structured-json.js";
import { member, safeJsonText, kubectlPodsJsonRecoveryLimit } from "./kubectl-pods-json-model.js";
import { encodeKubectlJsonV2, decodeKubectlJsonV2 } from "./kubectl-pods-json-v2-codec.js";

export const resourceKinds = ["Deployment", "ReplicaSet", "Node"] as const;
export type ResourceKind = typeof resourceKinds[number];
export const resourceJsonRecoveryLimit = kubectlPodsJsonRecoveryLimit;
const namePattern = /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/u;
const namespacePattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const uidPattern = /^[A-Za-z0-9._:-]{1,254}$/u;
const object = (node: JsonNode | undefined): node is Extract<JsonNode, { kind: "object" }> => node?.kind === "object";
const text = (node: JsonNode | undefined): string | undefined => {
  const value = scalar(node);
  return typeof value === "string" ? value : undefined;
};
const kindHeader = (kind: ResourceKind) => "# Resource index " + kind + "; null denotes absent; source item ordinal is zero-based.";
const recovery = "[Exact recovery: hugr-lean recover kubectl-resources-json-v2 < view.txt]\n";
const marker = "\n# Exact JSON v2 ";
const columns = (kind: ResourceKind): string[] => ["ordinal", "namespace", "name", "uid",
  ...(kind === "Node" ? ["unschedulable", "conditions(type,status)"] : ["desired", "ready", "available"])];

interface ResourceIndex {
  readonly kind: ResourceKind;
  readonly namespaces: readonly (string | null)[];
  readonly count: number;
  readonly text: string;
}
export interface ResourceJsonView {
  readonly kind: ResourceKind;
  readonly namespaces: readonly (string | null)[];
  readonly count: number;
  readonly text: string;
  readonly inputBytes: number;
  readonly outputBytes: number;
}

/** Use the actual source number lexeme, not a rounded JSON.parse result. */
function replica(node: JsonNode | undefined, source: string): number | null | undefined {
  if (node === undefined) return null;
  if (!/^(?:0|[1-9][0-9]*)$/u.test(source.slice(...node.span))) return;
  return nonnegativeInteger(node, source);
}

function index(source: string, kind: ResourceKind): ResourceIndex | undefined {
  if (!resourceKinds.includes(kind) || !safeJsonText(source)) return;
  const root = parseJson(source);
  if (!object(root) || text(member(root, "kind")) !== "List" || text(member(root, "apiVersion")) !== "v1") return;
  const items = member(root, "items");
  if (items?.kind !== "array" || items.items.length < 2 || items.items.length > 256) return;
  const identities = new Set<string>(), uids = new Set<string>(), namespaces = new Set<string | null>();
  const rows: string[] = [];
  for (const [ordinal, item] of items.items.entries()) {
    if (!object(item) || text(member(item, "kind")) !== kind ||
        text(member(item, "apiVersion")) !== (kind === "Node" ? "v1" : "apps/v1")) return;
    const metadata = member(item, "metadata"), spec = member(item, "spec"), status = member(item, "status");
    if (!object(metadata) || !object(spec) || (status !== undefined && !object(status))) return;
    const name = text(member(metadata, "name")), uid = text(member(metadata, "uid"));
    const namespaceNode = member(metadata, "namespace"), namespace = text(namespaceNode);
    if (!name || !namePattern.test(name) || !uid || !uidPattern.test(uid) ||
        (kind === "Node" ? namespaceNode !== undefined : !namespace || !namespacePattern.test(namespace))) return;
    const ns = namespace ?? null;
    const identity = JSON.stringify([ns, name]);
    if (identities.has(identity) || uids.has(uid)) return;
    identities.add(identity); uids.add(uid); namespaces.add(ns);
    const row: unknown[] = [ordinal, ns, name, uid];
    if (kind === "Node") {
      const unschedulable = member(spec, "unschedulable"), conditionNode = member(status, "conditions");
      const unscheduled = scalar(unschedulable);
      if (unschedulable !== undefined && typeof unscheduled !== "boolean") return;
      if (conditionNode !== undefined && conditionNode.kind !== "array") return;
      const conditions: [string, string][] | null = conditionNode === undefined ? null : [];
      const types = new Set<string>();
      for (const c of conditionNode?.kind === "array" ? conditionNode.items : []) {
        const type = text(member(c, "type")), state = text(member(c, "status"));
        if (!object(c) || !type || type.length > 253 || types.has(type) ||
            !state || !["True", "False", "Unknown"].includes(state)) return;
        types.add(type); conditions!.push([type, state]);
      }
      row.push(unscheduled ?? null, conditions);
    } else {
      const desired = replica(member(spec, "replicas"), source);
      const ready = replica(member(status, "readyReplicas"), source);
      const available = replica(member(status, "availableReplicas"), source);
      if (desired === undefined || ready === undefined || available === undefined) return;
      row.push(desired, ready, available);
    }
    rows.push(JSON.stringify(row));
  }
  return { kind, namespaces: [...namespaces], count: items.items.length,
    text: [kindHeader(kind), JSON.stringify(columns(kind)), ...rows, ""].join("\n") };
}

function build(source: string, kind: ResourceKind): ResourceJsonView | undefined {
  const visible = index(source, kind);
  if (!visible) return;
  const encoded = encodeKubectlJsonV2(source);
  if (!encoded) return;
  const text = recovery + visible.text + encoded.data;
  const inputBytes = Buffer.byteLength(source), outputBytes = Buffer.byteLength(text);
  if (!safeJsonText(text) || outputBytes >= inputBytes) return;
  return { kind, namespaces: visible.namespaces, count: visible.count, text, inputBytes, outputBytes };
}

function verifyView(document: string): { source: string; kind: ResourceKind } | undefined {
  if (!safeJsonText(document) || !document.startsWith(recovery)) return;
  const kind = resourceKinds.find(value => document.startsWith(recovery + kindHeader(value) + "\n"));
  if (!kind) return;
  const at = document.indexOf(marker);
  if (at < 0) return;
  const source = decodeKubectlJsonV2(document.slice(at + 1));
  if (source === undefined) return;
  const visible = index(source, kind);
  if (!visible || recovery + visible.text !== document.slice(0, at + 1) ||
      Buffer.byteLength(document) >= Buffer.byteLength(source)) return;
  return { source, kind };
}

/** Full-view inverse: verify the source digest, index, framing and canonical codec body. */
export function decodeKubectlResourcesJsonV2(document: string): string | undefined {
  const verified = verifyView(document);
  if (!verified) return;
  return build(verified.source, verified.kind)?.text === document ? verified.source : undefined;
}

/** Candidate only: no default registration or process admission follows from this module. */
export function createKubectlResourceView(source: string, kind: ResourceKind): ResourceJsonView | undefined {
  const view = build(source, kind);
  // build emits the canonical encoder body. Verify the serialized index and
  // exact inverse again, without re-encoding a body we just generated.
  const verified = view && verifyView(view.text);
  return verified?.source === source && verified.kind === kind ? view : undefined;
}
