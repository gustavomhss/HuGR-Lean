/**
 * Offline experiment only: no registry, I/O, producer or model calls.
 * Donor: this MIT repository at e67de6d67e331b7f9381620e001c31297f9483ca,
 * src/core/structured-json.ts and scripts/observed-output/named-fields/codec.ts.
 * Reuses the bounded lexical parser unchanged. Changes: nominal templates,
 * canonical JSON-string opening, lexical joins, and equal slot-vector sharing.
 */
import { parseJson, type JsonNode } from "../../../src/core/structured-json.js";
import { createBudget, edges, openCanonical, raw, stringArray, type SourceRef, type StringEdges } from "./lexical.js";
import { JSON_PACK_FORMAT, JSON_PACK_MAX_BYTES, jsonPackRule, type JsonPackOperator, type JsonPackOptions, type JsonPackPath } from "./syntax.js";

type ObjectNode = Extract<JsonNode, { kind: "object" }>;
type ArrayNode = Extract<JsonNode, { kind: "array" }>;
interface Slot {
  readonly values: readonly string[];
  readonly names: readonly string[];
  readonly join?: StringEdges;
}
type Template =
  | { readonly kind: "constant"; readonly value: SourceRef }
  | { readonly kind: "object"; readonly entries: readonly { readonly key: string; readonly child: Template }[] }
  | { readonly kind: "json"; readonly child: Template }
  | { readonly kind: "slot"; readonly slot: Slot };
interface View {
  readonly text: string;
  readonly operators: ReadonlySet<JsonPackOperator>;
  readonly hasGroups: boolean;
}
interface Selected extends View { readonly node: ArrayNode; readonly path: JsonPackPath }

const bytes = (value: string): number => Buffer.byteLength(value, "utf8");
const ref = (node: JsonNode, text: string): SourceRef => ({ node, text });
const nonemptyObject = (node: JsonNode): node is ObjectNode => node.kind === "object" && node.entries.length > 0;
const isString = (source: SourceRef): boolean => source.node.kind === "scalar" && typeof source.node.value === "string";
const MAX_ALIAS_UNITS = 96;

/** Check the complete allocation before joining any generated output pieces. */
function boundedJoin(parts: Iterable<string>, limit: number): string {
  const pieces: string[] = [];
  let size = 0;
  for (const part of parts) {
    if (part.length > limit - size || (size += bytes(part)) > limit) throw new Error("JSON pack output budget");
    pieces.push(part);
  }
  return pieces.join("");
}

/** Equivalent to the last two name components, without splitting a huge key. */
function nominalAlias(name: string): string {
  const last = Math.max(name.lastIndexOf("-"), name.lastIndexOf("_"));
  const prior = last > 0 ? Math.max(name.lastIndexOf("-", last - 1), name.lastIndexOf("_", last - 1)) : -1;
  if (name.length - prior - 1 > MAX_ALIAS_UNITS) return "field";
  return name.slice(prior + 1).replace(/[-_]/g, "_") || "field";
}

/** Never concatenate unbounded ancestors merely to resolve an alias collision. */
function boundedNamePath(names: readonly string[]): string | undefined {
  let size = Math.max(0, names.length - 1);
  for (const name of names) if ((size += name.length) > MAX_ALIAS_UNITS) return;
  return names.join("_");
}

/** Exact UTF-8 JSON-quoted size, checked before allocating a path component. */
function quotePathName(value: string, limit: number): string {
  let size = 2;
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code === 34 || code === 92 || [8, 9, 10, 12, 13].includes(code)) size += 2;
    else if (code < 32) size += 6;
    else if (code < 128) size++;
    else if (code < 2048) size += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      const low = value.charCodeAt(index + 1);
      if (low >= 0xdc00 && low <= 0xdfff) { size += 4; index++; } else size += 6;
    } else size += code >= 0xdc00 && code <= 0xdfff ? 6 : 3;
    if (size > limit) throw new Error("JSON pack path component budget");
  }
  if (size > limit) throw new Error("JSON pack path component budget");
  return JSON.stringify(value);
}

function arrayPaths(changes: readonly Selected[], limit: number): string {
  const quoted = new Map<string, string>();
  function* parts(): Generator<string> {
    yield "[";
    for (let index = 0; index < changes.length; index++) {
      if (index) yield ",";
      yield "[";
      const path = changes[index]!.path;
      for (let part = 0; part < path.length; part++) {
        if (part) yield ",";
        const key = path[part]!;
        if (typeof key === "number") yield String(key);
        else {
          let token = quoted.get(key);
          if (token === undefined) { token = quotePathName(key, limit); quoted.set(key, token); }
          yield token;
        }
      }
      yield "]";
    }
    yield "]";
  }
  return boundedJoin(parts(), limit);
}

/**
 * Complete bounded JSON -> smaller self-contained research view, or undefined.
 * Evidence is immutable source text; only new metadata is JSON-stringified.
 * Options are explicit offline ablations, not an installed runtime interface.
 */
export function encodeJsonPack(input: string, options: JsonPackOptions = {}): string | undefined {
  try {
    if (typeof input !== "string" || !input.length) return;
    const inputBytes = bytes(input);
    if (inputBytes > JSON_PACK_MAX_BYTES) return;
    const root = parseJson(input);
    if (!root || root.kind === "scalar") return;
    const admittedBudget = createBudget(ref(root, input));
    if (!admittedBudget) return;
    const budget = admittedBudget;
    const factorStrings = options.factorStrings !== false;
    const openJsonStrings = options.openJsonStrings !== false;
    const shareEqualSlots = options.shareEqualSlots !== false;
    const selected: Selected[] = [], schemas = new WeakMap<ObjectNode, number>();
    const schemaIds = new Map<string, number>();

    function schema(node: ObjectNode): number {
      const existing = schemas.get(node);
      if (existing !== undefined) return existing;
      // Intern only immediate keys and child IDs. Serializing a child schema
      // string again at each ancestor would exponentially duplicate escapes.
      const signature = JSON.stringify(node.entries.map(entry => [input.slice(...entry.key.span),
        nonemptyObject(entry.value) ? schema(entry.value) : null]));
      let id = schemaIds.get(signature);
      if (id === undefined) { id = schemaIds.size; schemaIds.set(signature, id); }
      schemas.set(node, id);
      return id;
    }

    function* constant(source: SourceRef, operators: Set<JsonPackOperator>): Generator<string> {
      const { node, text } = source;
      if (node.kind === "array") {
        const joined = factorStrings ? stringArray(source, budget) : undefined;
        if (joined !== undefined) { operators.add("strings"); yield joined; return; }
        operators.add("literal");
        yield '["literal",'; yield raw(source); yield "]";
      } else if (node.kind === "object") {
        yield "{";
        for (let index = 0; index < node.entries.length; index++) {
          if (index) yield ",";
          const entry = node.entries[index]!;
          yield text.slice(...entry.key.span); yield ":";
          yield* constant(ref(entry.value, text), operators);
        }
        yield "}";
      } else yield raw(source);
    }

    function group(nodes: readonly ObjectNode[]): View {
      const slots: Slot[] = [];
      function variable(values: readonly string[], names: readonly string[], join?: StringEdges): Template {
        const slot: Slot = { values, names, ...(join === undefined ? {} : { join }) };
        slots.push(slot);
        return { kind: "slot", slot };
      }
      function build(values: readonly SourceRef[], names: readonly string[], allowJson = true): Template {
        const first = values[0]!;
        if (openJsonStrings && allowJson && values.every(isString)) {
          const opened = values.map(value => openCanonical(value, budget));
          if (opened.every((value): value is SourceRef => value !== undefined))
            return { kind: "json", child: build(opened, [...names, "json"], false) };
        }
        if (values.every(value => raw(value) === raw(first))) return { kind: "constant", value: first };
        if (first.node.kind === "object" && values.every(value => value.node.kind === "object")) {
          const shape = JSON.stringify(first.node.entries.map(entry => first.text.slice(...entry.key.span)));
          if (values.every(value => value.node.kind === "object" &&
              JSON.stringify(value.node.entries.map(entry => value.text.slice(...entry.key.span))) === shape)) {
            return { kind: "object", entries: first.node.entries.map((entry, index) => ({
              key: first.text.slice(...entry.key.span),
              child: build(values.map(value => ref((value.node as ObjectNode).entries[index]!.value, value.text)),
                [...names, entry.name], allowJson),
            })) };
          }
        }
        const originals = values.map(raw);
        if (factorStrings && values.every(isString)) {
          const parts = edges(originals, budget);
          if (parts) {
            const cost = bytes(parts.prefix) + bytes(parts.suffix) + bytes('["join",,,]') +
              parts.slots.reduce((sum, value) => sum + bytes(value), 0);
            if (cost + 32 < originals.reduce((sum, value) => sum + bytes(value), 0))
              return variable(parts.slots, names, parts);
          }
        }
        // Different key lexemes, order, structure or types stay a whole literal
        // slot. No union schema, optional member or missing-value sentinel.
        return variable(originals, names);
      }
      const template = build(nodes.map(node => ref(node, input)), ["record"]);
      const canonical = new Map<Slot, Slot>(), signatures = new Map<string, Slot>(), unique: Slot[] = [];
      for (const slot of slots) {
        // Strings here are exact JSON lexemes, not parsed values. Sharing never
        // substitutes aliases for aliases and never removes a template leaf.
        const signature = JSON.stringify(slot.values);
        const previous = shareEqualSlots ? signatures.get(signature) : undefined;
        canonical.set(slot, previous ?? slot);
        if (previous === undefined) { unique.push(slot); signatures.set(signature, slot); }
      }
      const aliases = new Map<Slot, string>(), used = new Set<string>();
      let ordinal = 1;
      for (const slot of unique) {
        let alias = nominalAlias(slot.names.at(-1)!);
        if (used.has(alias)) {
          const full = boundedNamePath(slot.names);
          if (full !== undefined && !used.has(full)) alias = full;
          else do { alias = `field_${ordinal++}`; } while (used.has(alias));
        }
        used.add(alias);
        aliases.set(slot, alias);
      }
      const operators = new Set<JsonPackOperator>();
      function* render(node: Template): Generator<string> {
        if (node.kind === "constant") { yield* constant(node.value, operators); return; }
        if (node.kind === "object") {
          yield "{";
          for (let index = 0; index < node.entries.length; index++) {
            if (index) yield ",";
            const entry = node.entries[index]!;
            yield entry.key; yield ":"; yield* render(entry.child);
          }
          yield "}"; return;
        }
        if (node.kind === "json") {
          operators.add("json-string"); yield '["json-string",'; yield* render(node.child); yield "]"; return;
        }
        operators.add("field");
        const field = `["field",${JSON.stringify(aliases.get(canonical.get(node.slot)!)!)}]`;
        if (!node.slot.join) { yield field; return; }
        operators.add("join");
        // Each leaf retains its own prefix/suffix even when its slot vector is shared.
        yield '["join",'; yield node.slot.join.prefix; yield ","; yield field;
        yield ","; yield node.slot.join.suffix; yield "]";
      }
      function* groupParts(): Generator<string> {
        yield '{"template":'; yield* render(template); yield ',"records":[';
        for (let index = 0; index < nodes.length; index++) {
          if (index) yield ",";
          yield "{";
          for (let field = 0; field < unique.length; field++) {
            if (field) yield ",";
            const slot = unique[field]!;
            yield JSON.stringify(aliases.get(slot)!); yield ":"; yield slot.values[index]!;
          }
          yield "}";
        }
        yield "]}";
      }
      const text = boundedJoin(groupParts(), inputBytes);
      return { text, operators, hasGroups: true };
    }

    function array(node: ArrayNode): View | undefined {
      const direct = factorStrings ? stringArray(ref(node, input), budget) : undefined;
      if (direct !== undefined) return { text: direct, operators: new Set<JsonPackOperator>(["strings"]), hasGroups: false };
      const segments: string[] = [], literals: string[] = [], operators = new Set<JsonPackOperator>();
      let groups = 0;
      const flush = (): void => {
        if (literals.length) { segments.push(`{"literal":[${literals.join(",")}]}`); literals.length = 0; }
      };
      for (let first = 0; first < node.items.length;) {
        const item = node.items[first]!;
        if (!nonemptyObject(item)) { literals.push(raw(ref(item, input))); first++; continue; }
        const shape = schema(item);
        let end = first + 1;
        while (end < node.items.length) {
          const next = node.items[end]!;
          if (!nonemptyObject(next) || schema(next) !== shape) break;
          end++;
        }
        const rows = node.items.slice(first, end) as ObjectNode[];
        const candidate = rows.length >= 2 ? group(rows) : undefined;
        const original = input.slice(item.span[0], node.items[end - 1]!.span[1]);
        if (candidate && bytes(candidate.text) < bytes(original)) {
          flush(); segments.push(candidate.text); groups++;
          for (const operator of candidate.operators) operators.add(operator);
        } else for (const row of rows) literals.push(raw(ref(row, input)));
        first = end;
      }
      flush();
      const text = `{"segments":[${segments.join(",")}]}`;
      return groups && bytes(text) < bytes(raw(ref(node, input))) ? { text, operators, hasGroups: true } : undefined;
    }

    function visit(node: JsonNode, path: JsonPackPath): void {
      if (node.kind === "array") {
        const view = array(node);
        if (view) { selected.push({ node, path, ...view }); return; }
        node.items.forEach((item, index) => visit(item, [...path, index]));
      } else if (node.kind === "object") node.entries.forEach(entry => visit(entry.value, [...path, entry.name]));
    }
    visit(root, []);
    if (!selected.length) return;
    let dataBytes = inputBytes;
    const operators = new Set<JsonPackOperator>();
    for (const change of selected) {
      dataBytes += bytes(change.text) - bytes(input.slice(...change.node.span));
      for (const operator of change.operators) operators.add(operator);
    }
    const rule = jsonPackRule(operators, selected.some(change => change.hasGroups));
    const prefix = `{"format":"${JSON_PACK_FORMAT}","rule":${JSON.stringify(rule)},"arrays":`, middle = ',"data":';
    const maximum = Math.min(inputBytes - 1, JSON_PACK_MAX_BYTES);
    const pathBudget = maximum - dataBytes - bytes(prefix) - bytes(middle) - 1;
    if (pathBudget < 2) return;
    const arrays = arrayPaths(selected, pathBudget);
    function* dataParts(): Generator<string> {
      let cursor = 0;
      for (const change of selected) {
        yield input.slice(cursor, change.node.span[0]); yield change.text;
        cursor = change.node.span[1];
      }
      yield input.slice(cursor);
    }
    const data = boundedJoin(dataParts(), dataBytes);
    const output = boundedJoin([prefix, arrays, middle, data, "}"], maximum);
    // Paths and template metadata are admitted under the same parser bounds.
    return bytes(output) < bytes(input) && bytes(output) <= JSON_PACK_MAX_BYTES && parseJson(output) ? output : undefined;
  } catch {
    return undefined;
  }
}
