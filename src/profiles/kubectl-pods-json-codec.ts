import { createHash } from "node:crypto";
import { parseJson, type JsonNode } from "../core/structured-json.js";
import { kubectlPodsJsonRecoveryLimit, literal, safeJsonText } from "./kubectl-pods-json-model.js";

interface Layout { readonly indent: "0" | "2" | "4" | "tab"; readonly eol: "lf" | "crlf"; readonly tail: "0" | "1" }
export interface JsonReferences {
  readonly data: string;
  readonly references: ReadonlyMap<JsonNode, string>;
  readonly sha256: string;
}
const digest = (source: string): string => createHash("sha256").update(source).digest("hex");
const metadata = /^# Exact JSON v1 ([1-9][0-9]*) ([a-f0-9]{64}) (0|2|4|tab) (lf|crlf) (0|1)$/u;

function* formatted(node: JsonNode, source: string, layout: Layout, depth = 0): Generator<string> {
  if (layout.indent === "0") { yield literal(node, source); return; }
  if (node.kind === "scalar") { yield source.slice(...node.span); return; }
  const opening = node.kind === "array" ? "[" : "{", closing = node.kind === "array" ? "]" : "}";
  const nodes = node.kind === "array" ? node.items : node.entries;
  if (!nodes.length) { yield opening + closing; return; }
  const indent = layout.indent === "tab" ? "\t" : " ".repeat(Number(layout.indent)), eol = layout.eol === "lf" ? "\n" : "\r\n";
  yield opening;
  for (const [index, entry] of nodes.entries()) {
    yield (index ? "," : "") + eol + indent.repeat(depth + 1);
    if ("key" in entry) { yield source.slice(...entry.key.span) + ": "; yield* formatted(entry.value, source, layout, depth + 1); }
    else yield* formatted(entry, source, layout, depth + 1);
  }
  yield eol + indent.repeat(depth) + closing;
}
function restore(node: JsonNode, source: string, layout: Layout): string | undefined {
  let bytes = 0;
  const chunks: string[] = [];
  for (const chunk of formatted(node, source, layout)) {
    bytes += Buffer.byteLength(chunk); if (bytes > kubectlPodsJsonRecoveryLimit) return; chunks.push(chunk);
  }
  const tail = layout.tail === "1" ? layout.eol === "lf" ? "\n" : "\r\n" : "";
  return bytes + tail.length <= kubectlPodsJsonRecoveryLimit ? chunks.join("") + tail : undefined;
}
function recognizeLayout(source: string, root: JsonNode): Layout | undefined {
  const eol = source.includes("\r\n") ? "crlf" : "lf", tail = source.endsWith("\n") ? "1" : "0";
  for (const indent of ["4", "2", "tab", "0"] as const) {
    const layout = { indent, eol, tail } as const;
    if (restore(root, source, layout) === source) return layout;
  }
  return;
}

/** Exact JSON tokens, with only a recognized reversible whitespace layout factored out. */
export function encodeJsonReferences(source: string, root: JsonNode, forced: ReadonlySet<JsonNode>): JsonReferences | undefined {
  const layout = recognizeLayout(source, root);
  if (!layout) return;
  const signatures = new Map<JsonNode, string>(), groups = new Map<string, number>(), required = new Set<string>();
  function collect(node: JsonNode): string {
    let value: string;
    if (node.kind === "scalar") value = source.slice(...node.span);
    else if (node.kind === "array") value = "[" + node.items.map(collect).join(",") + "]";
    else value = "{" + node.entries.map(entry => source.slice(...entry.key.span) + ":" + collect(entry.value)).join(",") + "}";
    signatures.set(node, value); groups.set(value, (groups.get(value) ?? 0) + 1);
    if (forced.has(node)) required.add(value);
    return value;
  }
  collect(root);
  const bySignature = new Map<string, string>(), references = new Map<JsonNode, string>();
  const definitions: { label: string; body: string }[] = [];
  function encode(node: JsonNode): string {
    const signature = signatures.get(node)!, known = bySignature.get(signature);
    if (known) { references.set(node, known); return known; }
    let body: string;
    if (node.kind === "scalar") body = source.slice(...node.span);
    else if (node.kind === "array") body = "[" + node.items.map(encode).join(",") + "]";
    else body = "{" + node.entries.map(entry => source.slice(...entry.key.span) + ":" + encode(entry.value)).join(",") + "}";
    const count = groups.get(signature)!, next = "@" + (definitions.length + 1);
    if (node !== root && (required.has(signature) || (count > 1 && body.length >= 32 && body.length * (count - 1) > next.length * (count + 1) + 8))) {
      definitions.push({ label: next, body }); bySignature.set(signature, next); references.set(node, next); return next;
    }
    return body;
  }
  const body = encode(root);
  // A factored ancestor may skip visiting later identical descendants. Give every
  // required witness its shared definition without relying on traversal order.
  for (const node of forced) { const reference = bySignature.get(signatures.get(node)!); if (reference) references.set(node, reference); }
  const sha256 = digest(source);
  const data = [`# Exact JSON v1 ${Buffer.byteLength(source)} ${sha256} ${layout.indent} ${layout.eol} ${layout.tail}`,
    ...definitions.map(definition => `${definition.label} = ${definition.body}`), "# Body", body, ""].join("\n");
  return { data, references, sha256 };
}

/** Expand references only outside strings; definitions are bounded and backward-only. */
function expand(encoded: string, definitions: ReadonlyMap<number, string>): string | undefined {
  const parts: string[] = [];
  let start = 0, quoted = false, escaped = false, size = 0;
  const append = (value: string): boolean => { size += Buffer.byteLength(value); if (size > kubectlPodsJsonRecoveryLimit) return false; parts.push(value); return true; };
  for (let index = 0; index < encoded.length; index++) {
    const char = encoded[index];
    if (quoted) {
      if (escaped) escaped = false; else if (char === "\\") escaped = true; else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === "@") {
      const match = /^@([1-9][0-9]*)/u.exec(encoded.slice(index));
      if (!match) return;
      const id = Number(match[1]), value = definitions.get(id);
      if (!Number.isSafeInteger(id) || value === undefined || !append(encoded.slice(start, index)) || !append(value)) return;
      index += match[0].length - 1; start = index + 1;
    }
  }
  if (quoted || !append(encoded.slice(start))) return;
  return parts.join("");
}

/** Decode the framed data; the caller also validates the full semantic display. */
export function decodeJsonReferences(document: string): string | undefined {
  if (!safeJsonText(document) || !document.endsWith("\n")) return;
  const lines = document.split("\n"), start = lines.findIndex(line => line.startsWith("# Exact JSON v1 "));
  if (start < 0 || lines.filter(line => line.startsWith("# Exact JSON v1 ")).length !== 1) return;
  const match = metadata.exec(lines[start]!);
  if (!match) return;
  const byteCount = Number(match[1]);
  if (!Number.isSafeInteger(byteCount) || byteCount > kubectlPodsJsonRecoveryLimit) return;
  const layout: Layout = { indent: match[3] as Layout["indent"], eol: match[4] as Layout["eol"], tail: match[5] as Layout["tail"] };
  const definitions = new Map<number, string>();
  let index = start + 1, expandedBytes = 0;
  for (; index < lines.length && lines[index] !== "# Body"; index++) {
    const definition = /^@([1-9][0-9]*) = (.+)$/u.exec(lines[index]!);
    if (!definition || Number(definition[1]) !== definitions.size + 1 || definitions.size >= 25000) return;
    const value = expand(definition[2]!, definitions);
    if (value === undefined) return;
    expandedBytes += Buffer.byteLength(value);
    if (expandedBytes > 4 * kubectlPodsJsonRecoveryLimit || !parseJson(value)) return;
    definitions.set(definitions.size + 1, value);
  }
  if (lines[index] !== "# Body" || index + 3 !== lines.length || lines[index + 2] !== "") return;
  const compact = expand(lines[index + 1]!, definitions);
  if (compact === undefined || expandedBytes + Buffer.byteLength(compact) > 4 * kubectlPodsJsonRecoveryLimit) return;
  const root = parseJson(compact);
  if (!root) return;
  const original = restore(root, compact, layout);
  if (original === undefined || Buffer.byteLength(original) !== byteCount || !safeJsonText(original) || digest(original) !== match[2]) return;
  return original;
}
