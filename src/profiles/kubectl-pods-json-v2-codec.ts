import { createHash } from "node:crypto";
import { parseJson, type JsonNode } from "../core/structured-json.js";
import { kubectlPodsJsonRecoveryLimit, literal, safeJsonText } from "./kubectl-pods-json-model.js";
import { recognizeJsonV2Layout, restoreJsonV2Layout, type JsonV2Layout } from "./kubectl-pods-json-v2-layout.js";

interface Encoded {
  readonly node: JsonNode;
  readonly order: number;
  readonly raw: string;
  expression: Expression;
  reference: boolean;
}
type Expression = { readonly kind: "json"; readonly parts: readonly (string | Encoded)[] }
  | { readonly kind: "delta"; readonly base: Encoded; readonly changes: readonly Change[] };
interface Change { readonly ordinal: number; readonly value: Encoded }
const children = (node: JsonNode): readonly JsonNode[] => node.kind === "array" ? node.items
  : node.kind === "object" ? node.entries.map(entry => entry.value) : [];
const digest = (source: string): string => createHash("sha256").update(source).digest("hex");
const header = /^# Exact JSON v2 ([1-9][0-9]*) ([a-f0-9]{64}) (0|2|4|tab) (lf|crlf) (0|1)$/u;
const expansionLimit = 4 * kubectlPodsJsonRecoveryLimit;

function values(node: JsonNode): JsonNode[] {
  const result: JsonNode[] = [];
  const visit = (current: JsonNode): void => { result.push(current); for (const child of children(current)) visit(child); };
  visit(node); return result;
}

/** Readable original lexemes, shared exact subtrees and immutable-base ordinal deltas. */
export function encodeKubectlJsonV2(source: string, forced: ReadonlySet<string> = new Set()):
  { readonly data: string; readonly sha256: string; readonly references: ReadonlyMap<string, string> } | undefined {
  if (!safeJsonText(source) || forced.size > 25000) return;
  const root = parseJson(source);
  if (!root) return;
  const layout = recognizeJsonV2Layout(source, root);
  if (!layout) return;
  const signatures = new Map<JsonNode, string>(), counts = new Map<string, number>();
  function collect(node: JsonNode): string {
    const raw = node.kind === "scalar" ? source.slice(...node.span) : node.kind === "array"
      ? "[" + node.items.map(collect).join(",") + "]"
      : "{" + node.entries.map(entry => source.slice(...entry.key.span) + ":" + collect(entry.value)).join(",") + "}";
    signatures.set(node, raw); counts.set(raw, (counts.get(raw) ?? 0) + 1); return raw;
  }
  collect(root);
  const shapeCounts = new Map<string, number>(), eligible = new Set<JsonNode>();
  for (const node of signatures.keys()) {
    const key = shape(node); shapeCounts.set(key, (shapeCounts.get(key) ?? 0) + 1);
  }
  function select(node: JsonNode, inside = false): void {
    const match = node.kind !== "scalar" && signatures.get(node)!.length >= 1024 && shapeCounts.get(shape(node))! > 1;
    if (match && !inside) eligible.add(node);
    for (const child of children(node)) select(child, inside || match);
  }
  select(root);
  const families = new Map<string, JsonNode[]>(), plans = new Map<JsonNode, { base: JsonNode; ordinals: readonly number[] }>();
  function structure(node: JsonNode): string {
    if (node.kind === "scalar") return "s";
    if (node.kind === "array") return "[" + node.items.map(structure).join(",") + "]";
    return "{" + node.entries.map(entry => source.slice(...entry.key.span) + ":" + structure(entry.value)).join(",") + "}";
  }
  for (const node of eligible) { const key = structure(node), group = families.get(key) ?? []; group.push(node); families.set(key, group); }
  for (const group of families.values()) if (group.length >= 3) {
    const base = group[0]!, rows = group.map(values), ordinals = rows[0]!.flatMap((node, ordinal) =>
      node.kind === "scalar" && rows.some(row => signatures.get(row[ordinal]!) !== signatures.get(node)) ? [ordinal] : []);
    if (ordinals.length) for (const node of group.slice(1)) plans.set(node, { base, ordinals });
  }
  const exact = new Map<string, Encoded>(), encoded = new Map<JsonNode, Encoded>();
  const candidates = new Map<string, Encoded[]>(), created: Encoded[] = [];
  const estimated = (value: Encoded): string => value.reference ? "@" + (value.order + 1) : expression(value.expression, estimated);
  function expression(value: Expression, render: (node: Encoded) => string): string {
    if (value.kind === "json") return value.parts.map(part => typeof part === "string" ? part : render(part)).join("");
    return render(value.base) + " ~ [" + value.changes.flatMap(change => [String(change.ordinal), render(change.value)]).join(",") + "]";
  }
  function shape(node: JsonNode): string {
    const shallow = (value: JsonNode): string => value.kind === "object" ? "o:" + value.entries.map(entry => source.slice(...entry.key.span)).join(",") : value.kind;
    return node.kind === "array" ? "a:" + node.items.map(shallow).join(";") : shallow(node);
  }
  function changes(base: Encoded, target: JsonNode): Change[] {
    const ordinals = new Map(values(base.node).map((node, index) => [node, index]));
    function compare(before: JsonNode, after: JsonNode): Change[] {
      if (signatures.get(before) === signatures.get(after)) return [];
      const replace = [{ ordinal: ordinals.get(before)!, value: encoded.get(after)! }];
      if (before.kind === "scalar" || after.kind === "scalar" || before.kind !== after.kind) return replace;
      if (before.kind === "array" && after.kind === "array" && before.items.length !== after.items.length) return replace;
      if (before.kind === "object" && after.kind === "object" && shape(before) !== shape(after)) return replace;
      const beforeChildren = children(before), afterChildren = children(after);
      const nested = beforeChildren.flatMap((node, index) => compare(node, afterChildren[index]!));
      const cost = (list: readonly Change[]): number => list.reduce((sum, item) => sum + String(item.ordinal).length + estimated(item.value).length + 2, 0);
      return cost(nested) < cost(replace) ? nested : replace;
    }
    return compare(base.node, target);
  }
  function encode(node: JsonNode): Encoded {
    const raw = signatures.get(node)!, known = exact.get(raw);
    if (known) {
      const associate = (current: JsonNode): void => {
        encoded.set(current, exact.get(signatures.get(current)!)!);
        for (const child of children(current)) associate(child);
      };
      associate(node); return known;
    }
    const parts: (string | Encoded)[] = [];
    if (node.kind === "scalar") parts.push(raw);
    else {
      parts.push(node.kind === "array" ? "[" : "{");
      if (node.kind === "array") node.items.forEach((child, index) => { if (index) parts.push(","); parts.push(encode(child)); });
      else node.entries.forEach((entry, index) => {
        if (index) parts.push(","); parts.push(source.slice(...entry.key.span), ":", encode(entry.value));
      });
      parts.push(node.kind === "array" ? "]" : "}");
    }
    const count = counts.get(raw)!;
    const value: Encoded = { node, order: created.length, raw, expression: { kind: "json", parts },
      reference: forced.has(raw) || (node !== root && count > 1 && raw.length >= 12 && raw.length * (count - 1) > 5 * (count + 1) + 5) };
    encoded.set(node, value);
    const key = shape(node), pool = candidates.get(key) ?? [];
    let bestCost = estimated(value).length, best: Expression | undefined;
    // Bounded candidate search; this generic grammar is independent of pod identity.
    if (eligible.has(node) && !value.reference) for (const base of pool) {
      const changed = changes(base, node);
      if (!changed.length || changed[0]!.ordinal === 0) continue;
      const cost = 12 + String(base.order + 1).length + changed.reduce((sum, item) => sum + String(item.ordinal).length + estimated(item.value).length + 2, 0);
      if (cost < bestCost) { bestCost = cost; best = { kind: "delta", base, changes: changed }; }
    }
    const plan = plans.get(node);
    if (plan && !value.reference) {
      const base = encoded.get(plan.base), nodes = values(node);
      if (base) {
        const changed = plan.ordinals.map(ordinal => ({ ordinal, value: encoded.get(nodes[ordinal]!)! }));
        // Common columns amortize their addresses; unchanged cells remain explicit.
        const cost = 20 + changed.reduce((sum, item) => sum + estimated(item.value).length + 1, 0);
        if (cost < bestCost) best = { kind: "delta", base, changes: changed };
      }
    }
    if (best?.kind === "delta") { value.expression = best; value.reference = true; best.base.reference = true; }
    created.push(value); exact.set(raw, value);
    if (eligible.has(node)) { pool.push(value); if (pool.length > 16) pool.shift(); candidates.set(key, pool); }
    return value;
  }
  const body = encode(root), references = new Set<Encoded>(), visited = new Set<Encoded>();
  // Counts in the emitted grammar differ from counts in the original tree:
  // referencing an ancestor can leave an otherwise repeated child used once.
  const uses = new Map<Encoded, number>(), visitedCounts = new Set<Encoded>(), bases = new Set<Encoded>();
  function countUses(value: Encoded): void {
    uses.set(value, (uses.get(value) ?? 0) + 1);
    if (value.reference && visitedCounts.has(value)) return;
    visitedCounts.add(value);
    if (value.expression.kind === "delta") {
      bases.add(value.expression.base); countUses(value.expression.base);
      for (const change of value.expression.changes) countUses(change.value);
    } else for (const part of value.expression.parts) if (typeof part !== "string") countUses(part);
  }
  countUses(body);
  for (const [value, count] of uses) if (value.expression.kind === "json" && !bases.has(value) && !forced.has(value.raw)) {
    const size = expression(value.expression, estimated).length;
    if ((size - 5) * count <= size + 10) value.reference = false;
  }
  function required(value: Encoded): void {
    if (visited.has(value)) return;
    visited.add(value);
    if (value.reference) references.add(value);
    if (value.expression.kind === "delta") { required(value.expression.base); for (const change of value.expression.changes) required(change.value); }
    else for (const part of value.expression.parts) if (typeof part !== "string") required(part);
  }
  required(body);
  for (const raw of forced) { const value = exact.get(raw); if (!value) return; required(value); }
  const definitions = [...references].sort((a, b) => a.order - b.order), labels = new Map(definitions.map((node, index) => [node, "@" + (index + 1)]));
  const sequences = new Map<string, number>();
  for (const value of definitions) if (value.expression.kind === "delta") {
    const key = value.expression.changes.map(change => change.ordinal).join(",");
    sequences.set(key, (sequences.get(key) ?? 0) + 1);
  }
  const columns = new Map<string, string>();
  for (const [key, count] of sequences) if (count > 1 && key.length * (count - 1) > 8 * (count + 1)) columns.set(key, "!" + (columns.size + 1));
  const render = (value: Encoded): string => labels.get(value) ?? renderExpression(value.expression);
  function renderExpression(value: Expression): string {
    if (value.kind === "delta") {
      const column = columns.get(value.changes.map(change => change.ordinal).join(","));
      if (column) return render(value.base) + " ~ " + column + " [" + value.changes.map(change => render(change.value)).join(",") + "]";
    }
    return expression(value, render);
  }
  const sha256 = digest(source);
  const data = [`# Exact JSON v2 ${Buffer.byteLength(source)} ${sha256} ${layout.indent} ${layout.eol} ${layout.tail}`,
    ...[...columns].map(([key, label]) => `${label} = [${key}]`),
    ...definitions.map(value => `${labels.get(value)} = ${renderExpression(value.expression)}`), "# Body", render(body), ""].join("\n");
  if (!safeJsonText(data) || decodeKubectlJsonV2(data) !== source) return;
  return { data, sha256, references: new Map([...forced].map(raw => [raw, labels.get(exact.get(raw)!)!])) };
}

interface Decoded { readonly compact: string; readonly root: JsonNode; readonly nodes: readonly JsonNode[] }

/** Reference expansion is lexical: @ inside a JSON string is never an instruction. */
function expand(text: string, definitions: ReadonlyMap<number, Decoded>): string | undefined {
  const chunks: string[] = [];
  let quoted = false, escaped = false, start = 0, bytes = 0;
  function append(value: string): boolean {
    bytes += Buffer.byteLength(value);
    if (bytes > kubectlPodsJsonRecoveryLimit) return false;
    chunks.push(value); return true;
  }
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) { if (escaped) escaped = false; else if (char === "\\") escaped = true; else if (char === '"') quoted = false; }
    else if (char === '"') quoted = true;
    else if (char === "@") {
      const match = /^@([1-9][0-9]*)/u.exec(text.slice(index));
      if (!match) return;
      const value = definitions.get(Number(match[1]));
      if (!value || !append(text.slice(start, index)) || !append(value.compact)) return;
      index += match[0].length - 1; start = index + 1;
    }
  }
  return !quoted && append(text.slice(start)) ? chunks.join("") : undefined;
}

/** Decode only complete bounded data. The outer wrapper additionally validates the visible index. */
export function decodeKubectlJsonV2(document: string): string | undefined {
  if (!safeJsonText(document) || !document.endsWith("\n")) return;
  const lines = document.split("\n"), start = lines.findIndex(line => line.startsWith("# Exact JSON v2 "));
  if (start < 0 || lines.filter(line => line.startsWith("# Exact JSON v2 ")).length !== 1) return;
  const match = header.exec(lines[start]!);
  if (!match) return;
  const bytes = Number(match[1]);
  if (!Number.isSafeInteger(bytes) || bytes > kubectlPodsJsonRecoveryLimit) return;
  const layout: JsonV2Layout = { indent: match[3] as JsonV2Layout["indent"], eol: match[4] as JsonV2Layout["eol"], tail: match[5] as JsonV2Layout["tail"] };
  const definitions = new Map<number, Decoded>(), columns = new Map<number, readonly number[]>();
  let budget = 0;
  function decode(expression: string): Decoded | undefined {
    const delta = /^@([1-9][0-9]*) ~ (?:!([1-9][0-9]*) )?(.+)$/u.exec(expression);
    let compact: string | undefined;
    if (delta) {
      const base = definitions.get(Number(delta[1])), expanded = expand(delta[3]!, definitions);
      if (!base || expanded === undefined) return;
      budget += Buffer.byteLength(expanded); if (budget > expansionLimit) return;
      const patch = parseJson(expanded);
      if (patch?.kind !== "array" || !patch.items.length) return;
      const column = delta[2] === undefined ? undefined : columns.get(Number(delta[2]));
      if (delta[2] !== undefined && (!column || column.length !== patch.items.length)) return;
      if (!column && patch.items.length % 2) return;
      const chunks: string[] = [];
      let from = 0, ordinal = -1, outputBytes = Buffer.byteLength(base.compact);
      for (let index = 0; index < patch.items.length; index += column ? 1 : 2) {
        const position = patch.items[index]!, lexeme = expanded.slice(...position.span);
        if (!column && (position.kind !== "scalar" || !/^(0|[1-9][0-9]*)$/u.test(lexeme))) return;
        const current = column ? column[index]! : Number(lexeme), node = base.nodes[current];
        if (!Number.isSafeInteger(current) || current <= ordinal || !node || node.span[0] < from) return;
        const replacement = literal(patch.items[index + (column ? 0 : 1)]!, expanded);
        outputBytes += Buffer.byteLength(replacement) - Buffer.byteLength(base.compact.slice(...node.span));
        if (outputBytes > kubectlPodsJsonRecoveryLimit) return;
        chunks.push(base.compact.slice(from, node.span[0]), replacement);
        from = node.span[1]; ordinal = current;
      }
      chunks.push(base.compact.slice(from)); compact = chunks.join("");
    } else compact = expand(expression, definitions);
    if (compact === undefined) return;
    budget += Buffer.byteLength(compact); if (budget > expansionLimit) return;
    const root = parseJson(compact);
    if (!root) return;
    return { compact, root, nodes: values(root) };
  }
  let index = start + 1;
  for (; index < lines.length && lines[index]!.startsWith("!"); index++) {
    const column = /^!([1-9][0-9]*) = \[((?:0|[1-9][0-9]*)(?:,(?:0|[1-9][0-9]*))*)\]$/u.exec(lines[index]!);
    if (!column || Number(column[1]) !== columns.size + 1 || columns.size >= 25000) return;
    const ordinals = column[2]!.split(",").map(Number);
    if (ordinals.some((value, at) => !Number.isSafeInteger(value) || value >= 25000 || (at > 0 && value <= ordinals[at - 1]!))) return;
    columns.set(columns.size + 1, ordinals);
  }
  for (; index < lines.length && lines[index] !== "# Body"; index++) {
    const definition = /^@([1-9][0-9]*) = (.+)$/u.exec(lines[index]!);
    if (!definition || Number(definition[1]) !== definitions.size + 1 || definitions.size >= 25000) return;
    const value = decode(definition[2]!);
    if (!value) return;
    definitions.set(definitions.size + 1, value);
  }
  if (lines[index] !== "# Body" || index + 3 !== lines.length || lines[index + 2] !== "") return;
  const result = decode(lines[index + 1]!);
  if (!result) return;
  const original = restoreJsonV2Layout(result.root, result.compact, layout);
  if (original === undefined || Buffer.byteLength(original) !== bytes || !safeJsonText(original) || digest(original) !== match[2]) return;
  return original;
}
