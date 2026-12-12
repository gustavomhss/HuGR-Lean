import { parseJson, scalar, nonnegativeInteger, type JsonNode } from "../core/structured-json.js";
import { member, safeJsonText } from "./kubectl-pods-json-model.js";

// Adapted from this MIT repository's src/profiles/kubectl-deployments.ts and
// src/profiles/kubectl-replicasets.ts at 8d4f80129ba6be1d44e7324b3e1c647941661149.
// Nodes retain original labels, spec and every non-image status value. Only a
// fully recognized image catalog is counted; the CLI owns verified raw recovery.
const labelPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const uidPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,253}$/u;
const object = (node: JsonNode | undefined): node is Extract<JsonNode, { kind: "object" }> => node?.kind === "object";
const text = (node: JsonNode | undefined): string | undefined => typeof scalar(node) === "string" ? scalar(node) as string : undefined;

export interface KubectlNodeSummary {
  readonly text: string;
  readonly count: number;
  readonly inputBytes: number;
  readonly outputBytes: number;
}

function only(node: Extract<JsonNode, { kind: "object" }>, names: readonly string[]): boolean {
  return node.entries.every(entry => names.includes(entry.name));
}

function integer(node: JsonNode | undefined, source: string): string | undefined {
  if (node === undefined) return "absent";
  const lexeme = source.slice(...node.span);
  return /^(?:0|[1-9][0-9]*)$/u.test(lexeme) && nonnegativeInteger(node, source) !== undefined ? lexeme : undefined;
}

function completeList(metadata: JsonNode | undefined, source: string): boolean {
  if (metadata === undefined) return true;
  if (!object(metadata)) return false;
  const continuation = member(metadata, "continue"), remaining = member(metadata, "remainingItemCount");
  return (continuation === undefined || scalar(continuation) === "") &&
    (remaining === undefined || source.slice(...remaining.span) === "0");
}

/** Unknown image fields could contain diagnostics: refuse instead of omitting them. */
function catalogCount(images: JsonNode, source: string): number | undefined {
  if (images.kind !== "array" || images.items.length > 4096) return;
  for (const image of images.items) {
    if (!object(image) || !only(image, ["names", "sizeBytes"])) return;
    const names = member(image, "names"), size = member(image, "sizeBytes");
    if (names?.kind !== "array" || names.items.length < 1 || names.items.length > 256 ||
        !size || integer(size, source) === undefined) return;
    for (const name of names.items) {
      const value = text(name);
      if (!value || value.length > 4096) return;
    }
  }
  return images.items.length;
}

function statusView(status: Extract<JsonNode, { kind: "object" }> | undefined, pointer: string, source: string): string | undefined {
  const images = member(status, "images"), count = images === undefined ? undefined : catalogCount(images, source);
  if (images !== undefined && count === undefined) return;
  const state = status === undefined ? "absent" : status.entries.length === 0 ? "empty object" : status.entries.length + " properties";
  let view = "status (" + pointer + "/status): " + state + "\n";
  for (const entry of status?.entries ?? []) {
    if (entry.name === "images") {
      view += "images: " + count + " catalog entries; details in full JSON at " + pointer + "/status/images\n";
    } else {
      // Keep the quoted source key: decoding an arbitrary key could introduce
      // escaped control characters or directional markers into the heading.
      view += "status field " + source.slice(...entry.key.span) + " (original JSON value, " + pointer + "/status):\n" +
        source.slice(...entry.value.span) + "\n";
    }
  }
  if (images === undefined) view += "images: absent (" + pointer + "/status/images)\n";
  return view;
}

/** Pure presentation only: native completion and verified raw storage belong to the caller. */
export function createKubectlNodeSummary(source: string): KubectlNodeSummary | undefined {
  if (!safeJsonText(source)) return;
  const root = parseJson(source);
  if (!object(root) || !only(root, ["apiVersion", "kind", "metadata", "items"]) ||
      text(member(root, "apiVersion")) !== "v1" || text(member(root, "kind")) !== "List" ||
      !completeList(member(root, "metadata"), source)) return;
  const items = member(root, "items");
  if (items?.kind !== "array" || items.items.length < 2 || items.items.length > 256) return;
  const identities = new Set<string>(), uids = new Set<string>(), blocks: string[] = [];
  for (const [ordinal, item] of items.items.entries()) {
    if (!object(item) || !only(item, ["apiVersion", "kind", "metadata", "spec", "status"]) ||
        text(member(item, "apiVersion")) !== "v1" || text(member(item, "kind")) !== "Node") return;
    const metadata = member(item, "metadata"), spec = member(item, "spec"), status = member(item, "status");
    if (!object(metadata) || (spec !== undefined && !object(spec)) || (status !== undefined && !object(status))) return;
    const name = text(member(metadata, "name")), uid = text(member(metadata, "uid")), namespace = member(metadata, "namespace");
    if (!name || name.length > 253 || !name.split(".").every(label => labelPattern.test(label)) || !uid || !uidPattern.test(uid) ||
        (namespace !== undefined && scalar(namespace) !== "") || identities.has(name) || uids.has(uid)) return;
    identities.add(name); uids.add(uid);
    const generation = integer(member(metadata, "generation"), source), deletion = member(metadata, "deletionTimestamp");
    const labels = member(metadata, "labels"), pointer = "/items/" + ordinal;
    if (generation === undefined || (labels !== undefined && !object(labels)) ||
        (deletion !== undefined && scalar(deletion) !== null && typeof scalar(deletion) !== "string")) return;
    const statusText = statusView(status, pointer, source);
    if (statusText === undefined) return;
    blocks.push("Node " + name + " (source " + pointer + ")\n" +
      "uid: " + uid + "\n" + "generation: " + generation + "\n" +
      "deletionTimestamp: " + (deletion === undefined ? "absent" : source.slice(...deletion.span)) + "\n" +
      "labels (original JSON, " + pointer + "/metadata/labels):\n" + (labels === undefined ? "absent" : source.slice(...labels.span)) + "\n" +
      "spec (original JSON, " + pointer + "/spec):\n" + (spec === undefined ? "absent" : source.slice(...spec.span)) + "\n" + statusText);
  }
  const view = "Kubernetes Node summary: " + items.items.length + " resources in source order.\n" +
    "Labels, spec and every non-image status value are unchanged. Image catalogs are counted.\n" +
    "absent means missing; no health or schedulability is inferred. Full JSON: see recovery instruction.\n\n" + blocks.join("\n");
  const inputBytes = Buffer.byteLength(source, "utf8"), outputBytes = Buffer.byteLength(view, "utf8");
  if (outputBytes >= inputBytes) return;
  return { text: view, count: items.items.length, inputBytes, outputBytes };
}
