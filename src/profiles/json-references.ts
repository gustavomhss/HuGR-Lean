import { compactPieces, parseJson, type JsonNode } from "../core/structured-json.js";
import { protocolError } from "./auto-json.js";

export const jsonReferencesHeader = "Lean JSON | @N refers to a value defined above the body";
const minimumValue = 32;
const maximumValue = 8192;

function children(node: JsonNode): readonly JsonNode[] {
  return node.kind === "array" ? node.items : node.kind === "object" ? node.entries.map(entry => entry.value) : [];
}

/** Factor identical source values, preserving JSON tokens, nesting and positional order. */
export function jsonReferences(output: string): string | undefined {
  const root = parseJson(output);
  if (!root || root.kind === "scalar" || protocolError(root)) return;
  const groups = new Map<string, JsonNode[]>();
  const parents = new Map<JsonNode, JsonNode>();
  const references = new Map<JsonNode, number>();
  const source = (node: JsonNode) => output.slice(...node.span);
  const compact = (node: JsonNode) => compactPieces(node)
    .map(piece => "text" in piece ? piece.text : output.slice(...piece)).join("");

  const spanLength = (node: JsonNode) => node.span[1] - node.span[0];
  function collect(node: JsonNode, parent: JsonNode): void {
    parents.set(node, parent);
    const units = spanLength(node);
    if (units <= maximumValue && units * 3 >= minimumValue) {
      const key = source(node);
      const bytes = Buffer.byteLength(key);
      if (bytes >= minimumValue && bytes <= maximumValue) {
        const group = groups.get(key);
        if (group) group.push(node);
        else groups.set(key, [node]);
      }
    }
    for (const child of children(node)) collect(child, node);
  }
  for (const child of children(root)) collect(child, root);

  // Promote outer values first. Their definitions carry nested values intact.
  function visible(node: JsonNode): boolean {
    for (let parent = parents.get(node); parent; parent = parents.get(parent)) {
      if (references.has(parent)) return false;
    }
    return true;
  }
  const repeated = [...groups.values()].filter(group => group.length > 1)
    .sort((left, right) => spanLength(right[0]!) - spanLength(left[0]!));
  const definitions = [jsonReferencesHeader];
  for (const group of repeated) {
    const occurrences = group.filter(visible);
    if (occurrences.length < 2) continue;
    const id = definitions.length;
    const label = "@" + id;
    const value = compact(occurrences[0]!);
    if (Buffer.byteLength(value) * (occurrences.length - 1) <= label.length * (occurrences.length + 1) + 4) continue;
    for (const node of occurrences) references.set(node, id);
    definitions.push(label + " = " + value);
  }
  if (definitions.length === 1) return;

  function render(node: JsonNode): string {
    const id = references.get(node);
    if (id !== undefined) return "@" + id;
    if (node.kind === "scalar") return source(node);
    if (node.kind === "array") return "[" + node.items.map(render).join(node === root ? ",\n" : ",") + "]";
    return "{" + node.entries.map(entry => source(entry.key) + ":" + render(entry.value)).join(",") + "}";
  }
  const replacement = definitions.join("\n") + "\n---\n" + render(root) + "\n";
  return Buffer.byteLength(replacement) < Buffer.byteLength(output) ? replacement : undefined;
}
