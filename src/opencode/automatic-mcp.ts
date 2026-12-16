import { RawStore } from "../raw/index.js";
import type { filterAutomatic } from "../core/automatic.js";
import { scanJson, scanned } from "../core/structured-json.js";

const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
// A protocol error envelope is a top-level JSON object with an "error" member. Without the literal key
// spelling or a \u escape (the only JSON escape that can spell letters), no parse can find one.
function mayBeEnvelope(text: string): boolean {
  let index = 0;
  for (let code = text.charCodeAt(0); code === 32 || code === 9 || code === 10 || code === 13; code = text.charCodeAt(++index));
  return text.charCodeAt(index) === 123 && (text.includes('"error"') || text.includes("\\u"));
}
/** Host clipping notice, JSON-RPC error envelope or a Playwright `### Error` line outside fences. */
export function errorText(text: string): boolean {
  if (/^\.\.\.(?:output truncated|\d+ (?:lines|bytes) truncated)\.\.\./.test(text)) return true;
  // The non-allocating scan decides exactly what parseJson + protocolError decide, without building a tree.
  if (mayBeEnvelope(text) && scanJson(text, 0, 25000) >= 0 && scanned.envelope) return true;
  if (!text.includes("### Error")) return false;
  // Line scan without splitting: a fence line is ``` followed by no further backtick on that line.
  let fenced = false;
  for (let start = 0; start <= text.length;) {
    let end = text.indexOf("\n", start);
    if (end < 0) end = text.length;
    if (text.startsWith("```", start)) {
      const tick = text.indexOf("`", start + 3);
      if (tick < 0 || tick >= end) fenced = !fenced;
    } else if (!fenced && end - start === 9 && text.startsWith("### Error", start)) return true;
    start = end + 1;
  }
  return false;
}
const flagsValid = (metadata: unknown): boolean => metadata === undefined || (record(metadata) &&
  (metadata.truncated === undefined || metadata.truncated === false) &&
  (metadata.exit === undefined || metadata.exit === 0));

/**
 * Own immutable JSON tree: at most depth 64, 25,000 keys/values and `limit` UTF-8 bytes of keys/strings.
 * Reject non-tree graphs and non-JSON properties rather than reading a caller's field more than once.
 * Reflection lists only the current container's keys; check its width before reading/copying any values.
 */
function snapshotArgs(args: Record<string, unknown>, limit: number): Readonly<Record<string, unknown>> | undefined {
  let nodes = 25000, bytes = limit;
  const seen = new WeakSet<object>();
  const check = (condition: unknown): void => { if (!condition) throw new Error("Unsupported MCP arguments"); };
  const string = (value: string): void => {
    check(value.length <= bytes);
    bytes -= Buffer.byteLength(value, "utf8"); check(bytes >= 0);
  };
  function copy(value: unknown, depth: number): unknown {
    check(depth <= 64 && --nodes >= 0);
    if (value === null || typeof value === "boolean") return value;
    if (typeof value === "string") { string(value); return value; }
    if (typeof value === "number") { check(Number.isFinite(value)); return value; }
    check(value !== null && typeof value === "object");
    const source = value as object;
    check(!seen.has(source)); seen.add(source);
    const array = Array.isArray(source), prototype = Object.getPrototypeOf(source);
    check(array ? prototype === Array.prototype : prototype === Object.prototype || prototype === null);
    const length = array ? (source as unknown[]).length : 0;
    if (array) check(Number.isSafeInteger(length) && length >= 0 && length <= nodes);
    const keys = Reflect.ownKeys(source);
    check(array ? keys.length === length + 1 : keys.length * 2 <= nodes);
    const result = (array ? [] : Object.create(null)) as Record<string, unknown>;
    let index = 0;
    for (const key of keys) {
      if (array && key === "length") { check(index === length); continue; }
      check(typeof key === "string" && Object.getOwnPropertyDescriptor(source, key)?.enumerable === true);
      const name = key as string;
      if (array) check(name === String(index++));
      else { check(depth < 64 && --nodes >= 0); string(name); }
      result[name] = copy(Reflect.get(source, name), depth + 1);
    }
    return Object.freeze(result);
  }
  try { return copy(args, 0) as Readonly<Record<string, unknown>>; }
  catch { return undefined; }
}

/** Both operands are bounded, getter-free snapshots owned by this module. */
function sameArgs(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (left === null || right === null || typeof left !== "object" || typeof right !== "object" ||
      Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left), other = Object.keys(right);
  return keys.length === other.length && keys.every((key, index) => key === other[index] &&
    sameArgs((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]));
}

type Packet = { bytes: number; tool: string; args: Readonly<Record<string, unknown>>; metadata: unknown; content: unknown[]; items: unknown[];
  copies: Readonly<Record<string, unknown>>[]; segments: { index: number; text: string }[]; texts: Map<number, string> };

/** Reads every caller-owned field once into plain frozen copies and validates the whole packet. */
function readPacket(input: Record<string, unknown>, output: Record<string, unknown>, limit: number): Packet | undefined {
  const { tool, args: actualArgs } = input, { isError, content, metadata: actualMetadata, _meta: actualMeta } = output;
  const metadata = record(actualMetadata) ? Object.freeze({ ...actualMetadata }) : actualMetadata;
  const meta = record(actualMeta) ? Object.freeze({ ...actualMeta }) : actualMeta;
  if (typeof tool !== "string" || !tool.length || !record(actualArgs) ||
      (isError !== undefined && isError !== false) || !flagsValid(metadata) || !flagsValid(meta)) return;
  const args = snapshotArgs(actualArgs, limit);
  if (!args || !Array.isArray(content)) return;
  const length = content.length;
  if (!Number.isSafeInteger(length) || length < 1 || length > 64) return;
  const items: unknown[] = [], copies: Readonly<Record<string, unknown>>[] = [];
  const segments: { index: number; text: string }[] = [], texts = new Map<number, string>();
  let bytes = 0;
  const append = (index: number, text: string) => {
    bytes += Buffer.byteLength(text, "utf8") + (segments.length ? 2 : 0);
    if (bytes > limit) return false;
    segments.push({ index, text }); return true;
  };
  for (let index = 0; index < length; index++) {
    const block = content[index];
    if (!record(block)) return;
    const copy = Object.freeze({ ...block }), type = copy.type;
    items.push(block); copies.push(copy);
    if (typeof type !== "string") return;
    if (type === "text") {
      const text = copy.text;
      if (typeof text !== "string" || !append(index, text)) return;
      texts.set(index, text);
    } else if (type === "resource") {
      if (!record(copy.resource)) return;
      const { uri, blob, text } = copy.resource;
      if (typeof uri !== "string" || blob !== undefined || (text !== undefined && typeof text !== "string")) return;
      if (text && !append(-1, text)) return;
    } else if (type === "image" || type === "audio") {
      if (typeof copy.data !== "string" || typeof copy.mimeType !== "string") return;
    } else if (type !== "resource_link" || typeof copy.uri !== "string" || typeof copy.name !== "string") return;
  }
  return { bytes, tool, args, metadata, content, items, copies, segments, texts };
}

/** OpenCode 1.18.17 passes native decoded MCP content BEFORE host text joining/truncation. */
export async function filterMcpResult(input: Record<string, unknown>, output: Record<string, unknown>,
  process: typeof filterAutomatic, maxInputBytes: number | undefined, save: (text: string) => Promise<unknown> = text => new RawStore().putVerified(text)): Promise<void> {
  const limit = maxInputBytes ?? 4 * 1024 * 1024;
  if (!Number.isSafeInteger(limit) || limit < 1024 * 1024 || limit > 16 * 1024 * 1024) return;
  const packet = readPacket(input, output, limit);
  if (!packet) return;
  const { tool, args, metadata, segments, texts } = packet;
  if (!texts.size) return;
  if ([...texts.values()].some(errorText)) return;
  const candidates = new Map<number, string>();
  for (const [index, text] of texts) {
    const result = process({ source: "mcp", tool, args, output: text,
      metadata: record(metadata) ? metadata : {}, status: "success", completeness: "complete" },
      maxInputBytes === undefined ? {} : { maxInputBytes });
    if (result.status !== "reduced" && result.status !== "normalized") continue;
    const inputBytes = segments.length === 1 ? packet.bytes : Buffer.byteLength(text, "utf8"), outputBytes = Buffer.byteLength(result.replacement, "utf8");
    if (result.inputBytes !== inputBytes || result.outputBytes !== outputBytes || !result.replacement.length || outputBytes >= inputBytes ||
        (result.status === "reduced" && (!result.profile || typeof result.profile !== "string"))) return;
    candidates.set(index, result.replacement);
  }
  if (!candidates.size) return;
  // Each changed block is individually smaller. Unchanged blocks and the two
  // separator bytes are identical, so the joined result is strictly smaller.
  await save(segments.length === 1 ? segments[0]!.text : segments.map(segment => segment.text).join("\n\n"));
  // Revalidate the live packet in full: the host may have changed anything while persistence awaited.
  // Commit only when it is still the same array, every slot is the validated block and all text is unchanged.
  const live = readPacket(input, output, limit);
  if (!live || live.tool !== tool || !sameArgs(live.args, args) || live.content !== packet.content || live.items.length !== packet.items.length ||
      live.items.some((item, index) => item !== packet.items[index]) || live.segments.length !== segments.length ||
      live.segments.some((segment, index) => segment.index !== segments[index]!.index || segment.text !== segments[index]!.text)) return;
  // Candidate blocks are rebuilt from their live copies so in-place host additions such as annotations survive.
  const changed = live.items.map((item, index) => {
    const replacement = candidates.get(index);
    return replacement === undefined ? item : { ...live.copies[index]!, text: replacement };
  });
  // One assignment, after all validation and persistence; no partial block mutation.
  output.content = changed;
}
