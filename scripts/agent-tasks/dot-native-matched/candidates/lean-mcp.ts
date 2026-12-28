import { compactPieces, parseJson, type JsonNode } from "../core/structured-json.js";
import { protocolError } from "./auto-json.js";
import { jsonLayout } from "./json-reference-layout.js";

export const jsonReferencesHeader = "Lean JSON | @N refers to a value defined above the body";
const minimumValue = 32;
const maximumValue = 8192;
const minimumLayoutSavings = 64;
type Layout = "references" | "rows" | "derived";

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

  const usedDefinitions = new Set<string>();
  function render(node: JsonNode, style: Layout): string {
    const id = references.get(node);
    if (id !== undefined) {
      const label = "@" + id;
      if (style === "derived") usedDefinitions.add(label);
      return label;
    }
    if (node.kind === "scalar") {
      const string = style === "references" ? undefined : layout.strings.get(node);
      if (!string) return source(node);
      if (style === "derived") usedDefinitions.add(string.label);
      return string.label + '"' + source(node).slice(string.prefix.length + 1);
    }
    if (node.kind === "array") return "[" + node.items.map(item => render(item, style)).join(node === root ? ",\n" : ",") + "]";
    const row = style === "references" ? undefined : layout.rows.get(node);
    if (row) {
      if (style === "derived") usedDefinitions.add(row.label);
      const indices = style === "derived" ? row.indices : undefined;
      const fields = indices ? indices.map(index => node.entries[index]!) : node.entries;
      return row.label + "[" + fields.map(entry => render(entry.value, style)).join(",") + "]";
    }
    return "{" + node.entries.map(entry => source(entry.key) + ":" + render(entry.value, style)).join(",") + "}";
  }
  const size = Buffer.byteLength(output);
  let replacement: string | undefined;
  let emittedDefinitions = definitions.slice(1);
  if (definitions.length > 1) {
    const candidate = definitions.join("\n") + "\n---\n" + render(root, "references") + "\n";
    if (Buffer.byteLength(candidate) < size) replacement = candidate;
  }
  if (layout.definitions.length) {
    const heading = jsonReferencesHeader + ". %N lists row keys. ^N prefixes a string.";
    const candidate = [heading, ...definitions.slice(1), ...layout.definitions, "---", render(root, "rows"), ""].join("\n");
    const baseline = replacement === undefined ? size : Buffer.byteLength(replacement);
    if (baseline - Buffer.byteLength(candidate) >= minimumLayoutSavings) replacement = candidate;
    if (layout.derivedDefinitions.size) {
      const derivedHeading = heading + ' In %N, [key,value] fixes a field and [key,prefix,anchor,suffix] builds a URL from the named field.';
      const rows = layout.definitions.map((definition, index) => layout.derivedDefinitions.get(index) ?? definition);
      const body = render(root, "derived");
      const reachable = [...definitions.slice(1), ...rows]
        .filter(definition => usedDefinitions.has(definition.slice(0, definition.indexOf(" "))));
      const derived = [derivedHeading, ...reachable, "---", body, ""].join("\n");
      const current = replacement === undefined ? size : Buffer.byteLength(replacement);
      if (current - Buffer.byteLength(derived) >= minimumLayoutSavings) {
        replacement = derived;
        emittedDefinitions = reachable;
      }
    }
  }
  if (replacement === undefined) return;
  // Check only the object references actually emitted by the chosen layout. A
  // derived layout can omit definitions that were selected earlier.
  const emittedLabels = new Set(emittedDefinitions.filter(definition => definition.startsWith("@"))
    .map(definition => definition.slice(0, definition.indexOf(" "))));
  function collides(node: JsonNode): boolean {
    if (node.kind === "scalar") return typeof node.value === "string" && emittedLabels.has(node.value);
    if (node.kind === "object") return node.entries.some(entry => emittedLabels.has(entry.name) || collides(entry.value));
    return node.items.some(collides);
  }
  // Inspect the original decoded keys and values, including values hidden by
  // factoring or derivation, without round-tripping the original JSON tokens.
  if (emittedLabels.size && collides(root)) return;
  return replacement;
}
