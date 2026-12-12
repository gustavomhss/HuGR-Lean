import { parseJson, scalar, nonnegativeInteger, type JsonNode } from "../core/structured-json.js";
import { member, safeJsonText } from "./kubectl-pods-json-model.js";

// Identity and source-number guards adapted from this MIT repository's
// src/profiles/kubectl-resources-json-v2.ts@8c7d1107a74841f9692df0dbf1a330f83f1445c6
// (#240). This presentation is Deployment-only, retains complete status source
// spans, and uses the CLI's verified raw recovery instead of the research codec.
const namespacePattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const uidPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,253}$/u;
const object = (node: JsonNode | undefined): node is Extract<JsonNode, { kind: "object" }> => node?.kind === "object";
const text = (node: JsonNode | undefined): string | undefined => typeof scalar(node) === "string" ? scalar(node) as string : undefined;

export interface KubectlDeploymentSummary {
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

/** Pure presentation only: native completion and verified raw storage belong to the caller. */
export function createKubectlDeploymentSummary(source: string): KubectlDeploymentSummary | undefined {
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
        text(member(item, "apiVersion")) !== "apps/v1" || text(member(item, "kind")) !== "Deployment") return;
    const metadata = member(item, "metadata"), spec = member(item, "spec"), status = member(item, "status");
    if (!object(metadata) || !object(spec) || (status !== undefined && !object(status))) return;
    const name = text(member(metadata, "name")), namespace = text(member(metadata, "namespace")), uid = text(member(metadata, "uid"));
    if (!name || name.length > 253 || !name.split(".").every(label => namespacePattern.test(label)) ||
        !namespace || !namespacePattern.test(namespace) || !uid || !uidPattern.test(uid)) return;
    const identity = namespace + "/" + name;
    if (identities.has(identity) || uids.has(uid)) return;
    identities.add(identity); uids.add(uid); namespaces.add(namespace);
    const generation = integer(member(metadata, "generation"), source);
    const replicas = integer(member(spec, "replicas"), source);
    const deletion = member(metadata, "deletionTimestamp");
    if (generation === undefined || replicas === undefined ||
        (deletion !== undefined && scalar(deletion) !== null && typeof scalar(deletion) !== "string")) return;
    const pointer = "/items/" + ordinal;
    blocks.push("Deployment " + identity + " (source " + pointer + ")\n" +
      "uid: " + uid + "\n" +
      "generation: " + generation + "; desired replicas: " + replicas + "\n" +
      "deletionTimestamp: " + (deletion === undefined ? "absent" : source.slice(...deletion.span)) + "\n" +
      "status (original JSON, " + pointer + "/status):\n" +
      (status === undefined ? "absent" : source.slice(...status.span)) + "\n");
  }
  const view = "Kubernetes Deployment summary: " + items.items.length + " resources in source order.\n" +
    "Every status block is unchanged. Other metadata and spec remain in the full JSON.\n" +
    "absent means missing, not zero or healthy. Full JSON: see recovery instruction.\n\n" + blocks.join("\n");
  const inputBytes = Buffer.byteLength(source, "utf8"), outputBytes = Buffer.byteLength(view, "utf8");
  if (outputBytes >= inputBytes) return;
  return { text: view, namespaces: [...namespaces], count: items.items.length, inputBytes, outputBytes };
}
