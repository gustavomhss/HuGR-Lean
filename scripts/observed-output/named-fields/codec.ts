/**
 * Offline named-field factoring only. No registry, I/O, model or producer calls.
 * Reuses the bounded lexical parser from src/core/structured-json.ts at
 * aba5fee051248bf19d2fa72e22bdbf65e5d25888 (this repository, MIT), unchanged.
 * Constant-field idea: src/profiles/json-reference-rows.ts at the same commit;
 * this new representation keeps named differences instead of positional rows.
 */
import { parseJson, type JsonNode } from "../../../src/core/structured-json.js";
import { NAMED_FIELDS_FORMAT, NAMED_FIELDS_MAX_INPUT_BYTES, NAMED_FIELDS_RULE, type NamedFieldsPath } from "./syntax.js";

type ObjectNode = Extract<JsonNode, { kind: "object" }>;
type ArrayNode = Extract<JsonNode, { kind: "array" }>;
interface Split {
  common: string | undefined;
  records: (string | undefined)[];
  sharedLeaves: number;
}
interface Selected { node: ArrayNode; path: NamedFieldsPath; text: string }

const bytes = (text: string): number => Buffer.byteLength(text, "utf8");
const nonemptyObject = (node: JsonNode): node is ObjectNode => node.kind === "object" && node.entries.length > 0;
const object = (entries: string[]): string | undefined => entries.length ? `{${entries.join(",")}}` : undefined;

/**
 * Encode bounded complete JSON for an offline representation study. Undefined
 * means preserve the exact input. This API has no producer/status metadata and
 * therefore does not establish that any native observation is safe to replace.
 * All source values and keys are emitted from original spans, never stringify.
 */
export function encodeNamedFields(input: string): string | undefined {
  try {
    if (typeof input !== "string" || !input.length || bytes(input) > NAMED_FIELDS_MAX_INPUT_BYTES) return;
    const root = parseJson(input);
    if (!root || root.kind === "scalar") return;
    const raw = (node: JsonNode): string => input.slice(...node.span);
    const schemas = new WeakMap<ObjectNode, string>();

    function schema(node: ObjectNode): string {
      const cached = schemas.get(node);
      if (cached !== undefined) return cached;
      const text = `[${node.entries.map(entry => nonemptyObject(entry.value)
        ? `[${raw(entry.key)},${schema(entry.value)}]` : raw(entry.key)).join(",")}]`;
      schemas.set(node, text);
      return text;
    }

    /** Every node has the same schema; test equality only on full literal leaves. */
    function split(nodes: readonly ObjectNode[]): Split {
      const first = nodes[0]!, shared: string[] = [], differences = nodes.map(() => [] as string[]);
      let sharedLeaves = 0;
      first.entries.forEach((entry, index) => {
        const key = raw(entry.key), values = nodes.map(node => node.entries[index]!.value);
        if (nonemptyObject(entry.value)) {
          const nested = split(values as ObjectNode[]);
          if (nested.common !== undefined) shared.push(`${key}:${nested.common}`);
          nested.records.forEach((text, row) => {
            if (text !== undefined) differences[row]!.push(`${key}:${text}`);
          });
          sharedLeaves += nested.sharedLeaves;
        } else {
          const literal = raw(entry.value);
          if (values.every(value => raw(value) === literal)) {
            shared.push(`${key}:${literal}`);
            sharedLeaves++;
          } else {
            values.forEach((value, row) => differences[row]!.push(`${key}:${raw(value)}`));
          }
        }
      });
      return { common: object(shared), records: differences.map(object), sharedLeaves };
    }

    function arrayView(node: ArrayNode): string | undefined {
      const segments: string[] = [], literals: string[] = [];
      let groupCount = 0;
      const flush = (): void => {
        if (literals.length) {
          segments.push(`{"literal":[${literals.join(",")}]}`);
          literals.length = 0;
        }
      };
      for (let first = 0; first < node.items.length;) {
        const item = node.items[first]!;
        if (!nonemptyObject(item)) { literals.push(raw(item)); first++; continue; }
        const fields = schema(item);
        let end = first + 1;
        while (end < node.items.length) {
          const next = node.items[end]!;
          if (!nonemptyObject(next) || schema(next) !== fields) break;
          end++;
        }
        let encoded: string | undefined;
        if (end - first >= 2) {
          const rows = node.items.slice(first, end) as ObjectNode[];
          const factored = split(rows);
          if (factored.sharedLeaves > 0 && factored.common !== undefined) {
            const records = factored.records.map(text => text ?? "{}").join(",");
            const candidate = `{"fields":${fields},"common":${factored.common},"records":[${records}]}`;
            // Include the group's own grammar before selecting it. Whole-view
            // and whole-envelope checks below also include all wrapper costs.
            const original = input.slice(item.span[0], node.items[end - 1]!.span[1]);
            if (bytes(candidate) < bytes(original)) encoded = candidate;
          }
        }
        if (encoded !== undefined) { flush(); segments.push(encoded); groupCount++; }
        else for (let index = first; index < end; index++) literals.push(raw(node.items[index]!));
        first = end;
      }
      if (!groupCount) return;
      flush();
      const candidate = `{"segments":[${segments.join(",")}]}`;
      return bytes(candidate) < bytes(raw(node)) ? candidate : undefined;
    }

    const selected: Selected[] = [];
    // Choose top-down. Once an array is selected, every leaf, common field and
    // literal inside it is original data; no nested encoded block can appear.
    function visit(node: JsonNode, path: NamedFieldsPath): void {
      if (node.kind === "array") {
        const text = arrayView(node);
        if (text !== undefined) { selected.push({ node, path, text }); return; }
        node.items.forEach((item, index) => visit(item, [...path, index]));
      } else if (node.kind === "object") {
        node.entries.forEach(entry => visit(entry.value, [...path, entry.name]));
      }
    }
    visit(root, []);
    if (!selected.length) return;

    let data = "", cursor = 0;
    for (const change of selected) {
      data += input.slice(cursor, change.node.span[0]) + change.text;
      cursor = change.node.span[1];
    }
    data += input.slice(cursor);
    // Only generated path metadata is stringified. Evidence remains source text.
    const arrays = JSON.stringify(selected.map(change => change.path));
    const replacement = `{"format":"${NAMED_FIELDS_FORMAT}","rule":"${NAMED_FIELDS_RULE}","arrays":${arrays},"data":${data}}`;
    // Paths and schemas can expand the structural node/depth count even when
    // bytes shrink. Admit the complete envelope under the original parser's
    // bounds too; an oversized envelope declines and preserves the input.
    return bytes(replacement) < bytes(input) && parseJson(replacement) ? replacement : undefined;
  } catch {
    return undefined;
  }
}
