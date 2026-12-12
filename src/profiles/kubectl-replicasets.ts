import { parseJson, scalar, nonnegativeInteger, type JsonNode } from "../core/structured-json.js";
import { member, safeJsonText } from "./kubectl-pods-json-model.js";

// Adapted from this MIT repository's src/profiles/kubectl-deployments.ts at
// a80fc575d3286c14e422f37db10cb0eaf62c5552. The ReplicaSet presentation adds
// bounded owner validation and declared Deployment controller references;
// complete ownerReferences and status spans remain unchanged in the display.
const namespacePattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const uidPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,253}$/u;
const object = (node: JsonNode | undefined): node is Extract<JsonNode, { kind: "object" }> => node?.kind === "object";
const text = (node: JsonNode | undefined): string | undefined => typeof scalar(node) === "string" ? scalar(node) as string : undefined;
const validName = (value: string) => value.length <= 253 && value.split(".").every(label => namespacePattern.test(label));

export interface KubectlReplicaSetSummary {
  readonly text: string;
  readonly namespaces: readonly string[];
  readonly count: number;
  readonly inputBytes: number;
  readonly outputBytes: number;
}

function only(node: Extract<JsonNode, { kind: "object" }>, names: readonly string[]): boolean {
  return node.entries.every(entry => names.includes(entry.name));
}

/** Missing is explicit; a present number must be a safe, plain decimal integer. */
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

function boundedText(node: JsonNode | undefined, limit: number): string | undefined {
  const value = text(node);
  return value && value.length <= limit ? value : undefined;
}

/** A controller reference is a declaration in this object, not proof of a live owner. */
function controllerReference(owners: JsonNode | undefined, ownUid: string): string | undefined {
  if (owners === undefined) return "not declared";
  if (owners.kind !== "array" || owners.items.length > 16) return;
  const identities = new Set<string>(), uids = new Set<string>();
  let controller: string | undefined;
  for (const owner of owners.items) {
    if (!object(owner)) return;
    const apiVersion = boundedText(member(owner, "apiVersion"), 253), kind = boundedText(member(owner, "kind"), 253);
    const name = boundedText(member(owner, "name"), 253), uid = boundedText(member(owner, "uid"), 254);
    if (!apiVersion || !kind || !name || !uid || uid === ownUid) return;
    // Different versions or groups with the same kind/name are conservatively
    // ambiguous here; no owner resolution or API request is performed.
    const identity = JSON.stringify([kind, name]);
    if (identities.has(identity) || uids.has(uid)) return;
    identities.add(identity); uids.add(uid);
    for (const flag of ["controller", "blockOwnerDeletion"]) {
      const value = member(owner, flag);
      if (value !== undefined && typeof scalar(value) !== "boolean") return;
    }
    if (scalar(member(owner, "controller")) === true) {
      if (controller !== undefined || apiVersion !== "apps/v1" || kind !== "Deployment" || !validName(name) || !uidPattern.test(uid)) return;
      controller = "Deployment " + name + " (apiVersion apps/v1; uid " + uid + ")";
    }
  }
  return controller ?? "not declared";
}

/** Pure presentation only: native completion and verified raw storage belong to the caller. */
export function createKubectlReplicaSetSummary(source: string): KubectlReplicaSetSummary | undefined {
  if (!safeJsonText(source)) return;
  const root = parseJson(source);
  if (!object(root) || !only(root, ["apiVersion", "kind", "metadata", "items"]) ||
      text(member(root, "apiVersion")) !== "v1" || text(member(root, "kind")) !== "List" ||
      !completeList(member(root, "metadata"), source)) return;
  const items = member(root, "items");
  if (items?.kind !== "array" || items.items.length < 2 || items.items.length > 256) return;
  const identities = new Set<string>(), uids = new Set<string>(), namespaces = new Set<string>();
  const blocks: string[] = [];
  for (const [ordinal, item] of items.items.entries()) {
    if (!object(item) || !only(item, ["apiVersion", "kind", "metadata", "spec", "status"]) ||
        text(member(item, "apiVersion")) !== "apps/v1" || text(member(item, "kind")) !== "ReplicaSet") return;
    const metadata = member(item, "metadata"), spec = member(item, "spec"), status = member(item, "status");
    if (!object(metadata) || !object(spec) || (status !== undefined && !object(status))) return;
    const name = text(member(metadata, "name")), namespace = text(member(metadata, "namespace")), uid = text(member(metadata, "uid"));
    if (!name || !validName(name) || !namespace || !namespacePattern.test(namespace) || !uid || !uidPattern.test(uid)) return;
    const identity = namespace + "/" + name;
    if (identities.has(identity) || uids.has(uid)) return;
    identities.add(identity); uids.add(uid); namespaces.add(namespace);
    const generation = integer(member(metadata, "generation"), source), replicas = integer(member(spec, "replicas"), source);
    const deletion = member(metadata, "deletionTimestamp"), owners = member(metadata, "ownerReferences");
    const controller = controllerReference(owners, uid);
    if (generation === undefined || replicas === undefined || controller === undefined ||
        (deletion !== undefined && scalar(deletion) !== null && typeof scalar(deletion) !== "string")) return;
    const pointer = "/items/" + ordinal;
    blocks.push("ReplicaSet " + identity + " (source " + pointer + ")\n" +
      "uid: " + uid + "\n" +
      "generation: " + generation + "; desired replicas: " + replicas + "\n" +
      "deletionTimestamp: " + (deletion === undefined ? "absent" : source.slice(...deletion.span)) + "\n" +
      "controller reference: " + controller + "\n" +
      "ownerReferences (original JSON, " + pointer + "/metadata/ownerReferences):\n" +
      (owners === undefined ? "absent" : source.slice(...owners.span)) + "\n" +
      "status (original JSON, " + pointer + "/status):\n" +
      (status === undefined ? "absent" : source.slice(...status.span)) + "\n");
  }
  const view = "Kubernetes ReplicaSet summary: " + items.items.length + " resources in source order.\n" +
    "Every ownerReferences and status block is unchanged. Other metadata and spec remain in the full JSON.\n" +
    "Controller references are declarations; referenced object existence is not checked.\n" +
    "absent means missing, not zero or healthy. Full JSON: see recovery instruction.\n\n" + blocks.join("\n");
  const inputBytes = Buffer.byteLength(source, "utf8"), outputBytes = Buffer.byteLength(view, "utf8");
  if (outputBytes >= inputBytes) return;
  return { text: view, namespaces: [...namespaces], count: items.items.length, inputBytes, outputBytes };
}
