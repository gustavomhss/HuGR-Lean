import { compactPieces, parseJson, type JsonNode } from "../core/structured-json.js";
import { protocolError } from "./auto-json.js";

export const jsonReferencesHeader = "Lean JSON | @N refers to a value defined above the body";
const minimumValue = 32;
const maximumValue = 8192;

type Reference = { readonly value: JsonNode; count: number; visible: number; id?: number };

function children(node: JsonNode): readonly JsonNode[] {
  return node.kind === "array" ? node.items : node.kind === "object" ? node.entries.map(entry => entry.value) : [];
}

/** Factor identical source values, preserving JSON tokens, nesting and positional order. */
export function jsonReferences(output: string): string | undefined {
  const root = parseJson(output);
  if (!root || root.kind === "scalar" || protocolError(root)) return;
  const references = new Map<string, Reference>();
  const byNode = new Map<JsonNode, Reference>();
  const source = (node: JsonNode) => output.slice(...node.span);
  const compact = (node: JsonNode) => compactPieces(node)
    .map(piece => "text" in piece ? piece.text : output.slice(...piece)).join("");

  function collect(node: JsonNode): void {
    const size = node.span[1] - node.span[0];
    if (size >= minimumValue && size <= maximumValue) {
      const key = source(node);
      const reference = references.get(key) ?? { value: node, count: 0, visible: 0 };
      reference.count++;
      references.set(key, reference);
      byNode.set(node, reference);
    }
    for (const child of children(node)) collect(child);
  }
  for (const child of children(root)) collect(child);

  // A repeated outer value already covers all the values inside it.
  function countVisible(node: JsonNode): void {
    const reference = byNode.get(node);
    if (reference && reference.count > 1) reference.visible++;
    else for (const child of children(node)) countVisible(child);
  }
  countVisible(root);
  const definitions = [jsonReferencesHeader];
  for (const reference of references.values()) {
    if (reference.visible < 2) continue;
    const id = definitions.length;
    const value = compact(reference.value);
    const label = "@" + id;
    if (Buffer.byteLength(value) * (reference.visible - 1) <= label.length * (reference.visible + 1) + 4) continue;
    reference.id = id;
    definitions.push(label + " = " + value);
  }
  if (definitions.length === 1) return;

  function render(node: JsonNode): string {
    const reference = byNode.get(node);
    if (reference?.id !== undefined) return "@" + reference.id;
    if (node.kind === "scalar") return source(node);
    if (node.kind === "array") return "[" + node.items.map(render).join(node === root ? ",\n" : ",") + "]";
    return "{" + node.entries.map(entry => source(entry.key) + ":" + render(entry.value)).join(",") + "}";
  }
  const replacement = definitions.join("\n") + "\n---\n" + render(root) + "\n";
  return Buffer.byteLength(replacement) < Buffer.byteLength(output) ? replacement : undefined;
}
