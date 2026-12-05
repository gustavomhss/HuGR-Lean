import { compactPieces, parseJson, type JsonNode } from "../core/structured-json.js";
import { protocolError } from "./auto-json.js";
import { jsonLayout } from "./json-reference-layout.js";

export const jsonReferencesHeader = "Lean JSON | @N refers to a value defined above the body";
const minimumValue = 32;
const maximumValue = 8192;
const minimumLayoutSavings = 64;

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
  function* visibleNodes(node: JsonNode): Generator<JsonNode> {
    if (references.has(node)) return;
    yield node;
    for (const child of children(node)) yield* visibleNodes(child);
  }
  const layout = jsonLayout(visibleNodes(root), source);

  function render(node: JsonNode, useLayout: boolean): string {
    const id = references.get(node);
    if (id !== undefined) return "@" + id;
    if (node.kind === "scalar") {
      const string = useLayout ? layout.strings.get(node) : undefined;
      return string ? string.label + '"' + source(node).slice(string.prefix.length + 1) : source(node);
    }
    if (node.kind === "array") return "[" + node.items.map(item => render(item, useLayout)).join(node === root ? ",\n" : ",") + "]";
    const row = useLayout ? layout.rows.get(node) : undefined;
    if (row) return row + "[" + node.entries.map(entry => render(entry.value, useLayout)).join(",") + "]";
    return "{" + node.entries.map(entry => source(entry.key) + ":" + render(entry.value, useLayout)).join(",") + "}";
  }
  const size = Buffer.byteLength(output);
  let replacement: string | undefined;
  if (definitions.length > 1) {
    const candidate = definitions.join("\n") + "\n---\n" + render(root, false) + "\n";
    if (Buffer.byteLength(candidate) < size) replacement = candidate;
  }
  if (layout.definitions.length) {
    const candidate = [jsonReferencesHeader + ". %N lists row keys. ^N prefixes a string.",
      ...definitions.slice(1), ...layout.definitions, "---", render(root, true), ""].join("\n");
    const baseline = replacement === undefined ? size : Buffer.byteLength(replacement);
    if (baseline - Buffer.byteLength(candidate) >= minimumLayoutSavings) return candidate;
  }
  return replacement;
}
