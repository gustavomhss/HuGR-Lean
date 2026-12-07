/**
 * Pure helpers for an offline representation study, with no I/O or activation.
 * Donors: src/core/structured-json.ts (parser/spans) and the literal-prefix idea
 * in src/profiles/json-reference-layout.ts, this repository, MIT, pinned at
 * e67de6d67e331b7f9381620e001c31297f9483ca. The parser is imported unchanged.
 * This addition generalizes exact edges to arbitrary JSON string lexemes and
 * adds cumulative budgets and guarded, one-level canonical JSON-string opening.
 */
import { parseJson, type JsonNode } from "../../../src/core/structured-json.js";

export interface SourceRef { readonly node: JsonNode; readonly text: string }
export interface StringEdges { prefix: string; suffix: string; slots: string[] }
export interface LexicalBudget {
  readonly originalNodes: number;
  readonly originalBytes: number;
  nodes: number;
  bytes: number;
  workUnits: number;
}

const MAX_BYTES = 16 * 1024 * 1024;
const MAX_NODES = 25_000;
const MAX_WORK_UNITS = 64 * 1024 * 1024;
const MAX_EDGE_UNITS = 1024 * 1024;
const MAX_STRINGS = 1024;
const bytes = (text: string): number => Buffer.byteLength(text, "utf8");

/** Evidence uses original UTF-16 spans; no value or key is serialized again. */
export const raw = ({ node, text }: SourceRef): string => text.slice(...node.span);

/** Remove only presentation whitespace, joining once instead of copying at every depth. */
export function compact({ node, text }: SourceRef): string {
  const pieces: string[] = [];
  function visit(current: JsonNode): void {
    if (current.kind === "object") {
      pieces.push("{");
      current.entries.forEach((entry, index) => {
        if (index) pieces.push(",");
        pieces.push(text.slice(...entry.key.span), ":");
        visit(entry.value);
      });
      pieces.push("}");
    } else if (current.kind === "array") {
      pieces.push("[");
      current.items.forEach((item, index) => { if (index) pieces.push(","); visit(item); });
      pieces.push("]");
    } else pieces.push(text.slice(...current.span));
  }
  visit(node);
  return pieces.join("");
}

/** Count keys as well as values, matching the unchanged parser's admission units. */
function countNodes(root: JsonNode, limit: number): number | undefined {
  const pending = [root];
  let count = 0;
  while (pending.length) {
    const node = pending.pop()!;
    if (++count > limit) return;
    if (node.kind === "object") {
      if (count + pending.length + node.entries.length * 2 > limit) return;
      for (const entry of node.entries) pending.push(entry.key, entry.value);
    } else if (node.kind === "array") {
      if (count + pending.length + node.items.length > limit) return;
      pending.push(...node.items);
    }
  }
  return count;
}

/** The caller supplies the already parsed original root, including its full source text. */
export function createBudget(source: SourceRef): LexicalBudget | undefined {
  if (source.text.length > MAX_BYTES) return;
  const originalBytes = bytes(source.text), originalNodes = countNodes(source.node, MAX_NODES);
  if (originalBytes > MAX_BYTES || originalNodes === undefined) return;
  return { originalNodes, originalBytes, nodes: originalNodes, bytes: originalBytes, workUnits: 0 };
}

function charge(budget: LexicalBudget | undefined, units: number): boolean {
  if (!Number.isSafeInteger(units) || units < 0 || units > MAX_WORK_UNITS) return false;
  if (!budget) return true;
  if (![budget.originalNodes, budget.originalBytes, budget.nodes, budget.bytes, budget.workUnits].every(value => Number.isSafeInteger(value) && value >= 0)
      || budget.nodes < budget.originalNodes || budget.bytes < budget.originalBytes
      || budget.nodes > MAX_NODES || budget.bytes > MAX_BYTES
      || budget.workUnits + units > MAX_WORK_UNITS) return false;
  budget.workUnits += units;
  return true;
}

/** End of one exact lexical atom; never bisect an escape or either form of a surrogate pair. */
function nextAtom(token: string, at: number): number {
  if (token.charCodeAt(at) !== 92) return at + (token.codePointAt(at)! > 0xffff ? 2 : 1);
  if (token[at + 1] !== "u") return at + 2;
  const unit = Number.parseInt(token.slice(at + 2, at + 6), 16);
  if (unit >= 0xd800 && unit <= 0xdbff && token.slice(at + 6, at + 8) === "\\u") {
    const following = Number.parseInt(token.slice(at + 8, at + 12), 16);
    if (following >= 0xdc00 && following <= 0xdfff) return at + 12;
  }
  return at + 6;
}

/**
 * Exact common edges, preserving escape spelling/case and every intervening byte.
 * Validate bounded raw string tokens, then intersect lexical boundaries for all
 * rows. Raw character suffixes alone are unsafe: runs of backslashes can align
 * inside a different escape in another row. Two compact boundary counters use
 * at most about 2 MiB; no array of per-character strings is allocated.
 * Undefined means the caller must keep its original literal values.
 */
export function edges(tokens: readonly string[], budget?: LexicalBudget): StringEdges | undefined {
  if (tokens.length < 2 || tokens.length > MAX_STRINGS) return;
  let units = 0;
  for (const token of tokens) {
    if (typeof token !== "string" || token.length < 2 || (units += token.length) > MAX_EDGE_UNITS) return;
  }
  if (!charge(budget, units * 4)) return;
  for (const token of tokens) {
    const node = parseJson(token);
    if (node?.kind !== "scalar" || typeof node.value !== "string" || node.span[0] !== 0 || node.span[1] !== token.length) return;
  }
  const first = tokens[0]!;
  const lengths = tokens.map(token => token.length - 2);
  let prefix = Math.min(...lengths), suffix = Math.min(...lengths);
  for (const token of tokens) {
    let index = 0;
    while (index < prefix && first.charCodeAt(index + 1) === token.charCodeAt(index + 1)) index++;
    prefix = index;
  }
  suffix -= prefix;
  for (const token of tokens) {
    let index = 0;
    while (index < suffix && first.charCodeAt(first.length - 2 - index) === token.charCodeAt(token.length - 2 - index)) index++;
    suffix = index;
  }
  const prefixHits = new Uint16Array(prefix + 1), suffixHits = new Uint16Array(suffix + 1);
  for (const token of tokens) {
    const end = token.length - 1;
    for (let at = 1; ; at = nextAtom(token, at)) {
      const before = at - 1, after = end - at;
      if (before <= prefix) prefixHits[before] = prefixHits[before]! + 1;
      if (after <= suffix) suffixHits[after] = suffixHits[after]! + 1;
      if (at === end) break;
    }
  }
  while (prefixHits[prefix] !== tokens.length) prefix--;
  while (suffixHits[suffix] !== tokens.length) suffix--;
  const quote = (interior: string): string => '"' + interior + '"';
  return {
    prefix: quote(first.slice(1, prefix + 1)),
    suffix: quote(suffix ? first.slice(first.length - suffix - 1, -1) : ""),
    slots: tokens.map(token => quote(token.slice(prefix + 1, token.length - suffix - 1))),
  };
}

/** A complete ordered array of strings, including equal occurrences, or decline. */
export function stringArray(source: SourceRef, budget?: LexicalBudget): string | undefined {
  const { node, text } = source;
  if (node.kind !== "array" || node.items.length < 2 || node.items.length > MAX_STRINGS
      || !node.items.every(item => item.kind === "scalar" && typeof item.value === "string")) return;
  const parts = edges(node.items.map(item => text.slice(...item.span)), budget);
  if (!parts) return;
  const candidate = `["strings",${parts.prefix},[${parts.slots.join(",")}],${parts.suffix}]`;
  return bytes(candidate) + 32 < bytes(raw(source)) ? candidate : undefined;
}

/**
 * Guarded opening only; the caller must disable further opening inside this ref.
 * Original plus opened trees/text share a cumulative 25k-node/16MiB budget.
 * Attempts consume monotonic work even if a speculative group later declines;
 * failed admission never consumes node/byte capacity or changes source evidence.
 */
export function openCanonical(source: SourceRef, budget: LexicalBudget): SourceRef | undefined {
  const { node } = source;
  if (node.kind !== "scalar" || typeof node.value !== "string") return;
  const decoded = node.value;
  if (!charge(budget, node.span[1] - node.span[0] + decoded.length * 4)) return;
  if (JSON.stringify(decoded) !== raw(source) || Buffer.from(decoded, "utf8").toString("utf8") !== decoded) return;
  const openedBytes = bytes(decoded);
  if (budget.bytes + openedBytes > MAX_BYTES || budget.nodes >= MAX_NODES) return;
  const inner = parseJson(decoded);
  if (!inner || inner.kind === "scalar") return;
  const result = { node: inner, text: decoded }, openedNodes = countNodes(inner, MAX_NODES - budget.nodes);
  if (openedNodes === undefined || compact(result) !== decoded) return;
  budget.nodes += openedNodes;
  budget.bytes += openedBytes;
  return result;
}
