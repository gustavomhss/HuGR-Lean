import { fields, parseJson, scalar, scanJson, type JsonNode } from "../core/structured-json.js";
import type { AutomaticReducer } from "../core/automatic-types.js";
import type { Piece, Span } from "../core/types.js";
import { JSON_TEXT, overByteLimit } from "./auto-json.js";

const ROOT = ["complete", "match_count", "matches", "matches_by_partition", "scanned_messages", "scanned_ranges", "stopped_reason", "topic"];
const MESSAGE = ["encoding", "format", "headers", "key", "offset", "partition", "timestamp", "truncated", "value", "value_bytes"];
const REQUIRED = MESSAGE.filter(key => key !== "headers");
const LIMITS = { max_matches: [10, 1000], max_messages_scanned: [10000, 100000000],
  max_value_bytes: [512, 1048576], timeout_seconds: [30, 3600] } as const;
const ARGUMENTS = new Set(["topic", "direction", ...Object.keys(LIMITS)]);
const INT64 = 9223372036854775807n, PARTITION = 2147483647n;
const { openArray, closeArray, openObject, closeObject, comma, colon } = JSON_TEXT;
const records: Piece = Object.freeze({ text: '"records":' });
const encoding: Piece = Object.freeze({ text: '"referenceEncoding":"sameAs copies the entire same field from the earlier record identified by partition and offset."' });
const referenceStart = Object.freeze({ text: '{"sameAs":{"partition":' });
const referenceOffset = Object.freeze({ text: ',"offset":' });
type ObjectNode = Extract<JsonNode, { kind: "object" }>;
interface Message { node: ObjectNode; partition: bigint; offset: bigint; time: string }
interface Range { partition: bigint; start: bigint; end: bigint }
interface InlineValue { partition: Span; offset: Span; referenceBytes: number }

/** Go's native integer lexemes are decimal, bounded int64; never round Kafka addresses through Number. */
function integer(node: JsonNode | undefined, source: string, maximum = INT64): bigint | undefined {
  if (!node || node.kind !== "scalar" || typeof node.value !== "number") return;
  const text = source.slice(...node.span);
  if (!/^(?:0|[1-9]\d{0,18})$/.test(text)) return;
  const value = BigInt(text);
  return value <= maximum ? value : undefined;
}
/** UTC RFC3339Nano as emitted by records.RenderDecoded; retain the original text when emitting. */
function timestamp(node: JsonNode | undefined): string | undefined {
  const text = scalar(node);
  if (typeof text !== "string") return;
  const match = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,9}))?Z$/.exec(text);
  if (!match) return;
  const milliseconds = Date.parse(match[1] + "Z");
  if (!Number.isFinite(milliseconds) || new Date(milliseconds).toISOString().slice(0, 19) !== match[1]) return;
  return match[1] + (match[2] ?? "").padEnd(9, "0");
}
function options(args: Readonly<Record<string, unknown>>) {
  if (Object.keys(args).some(key => !ARGUMENTS.has(key)) || typeof args.topic !== "string" || !args.topic.length) return;
  if (args.direction !== undefined && args.direction !== "oldest_first" && args.direction !== "newest_first") return;
  const resolved: Record<string, number> = {};
  for (const [key, [fallback, maximum]] of Object.entries(LIMITS)) {
    const value = args[key];
    if (value !== undefined && (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > maximum)) return;
    resolved[key] = typeof value === "number" && value !== 0 ? value : fallback;
  }
  return { topic: args.topic, newest: args.direction !== "oldest_first", matches: resolved.max_matches!,
    scanned: resolved.max_messages_scanned!, bytes: resolved.max_value_bytes! };
}
function message(node: JsonNode, source: string, maximumBytes: number): Message | undefined {
  const value = fields(node, MESSAGE, REQUIRED);
  if (!value || node.kind !== "object" || scalar(value.get("encoding")) !== "utf8" ||
      !["text", "json"].includes(String(scalar(value.get("format")))) || scalar(value.get("truncated")) !== false ||
      typeof scalar(value.get("key")) !== "string") return;
  const body = scalar(value.get("value")), bytes = integer(value.get("value_bytes"), source, BigInt(maximumBytes));
  if (typeof body !== "string" || bytes === undefined || BigInt(Buffer.byteLength(body, "utf8")) !== bytes) return;
  // Validate embedded JSON without building a second object graph; retain existing depth/node bounds.
  if (scalar(value.get("format")) === "json" && scanJson(body, 0, 25000) < 0) return;
  const headers = value.get("headers");
  if (headers && (headers.kind !== "object" || headers.entries.some(entry => typeof scalar(entry.value) !== "string"))) return;
  const partition = integer(value.get("partition"), source, PARTITION), offset = integer(value.get("offset"), source);
  const time = timestamp(value.get("timestamp"));
  if (partition === undefined || offset === undefined || time === undefined) return;
  return { node, partition, offset, time };
}
function ranges(node: JsonNode, source: string): Range[] | undefined {
  if (node.kind !== "array" || !node.items.length) return;
  const result: Range[] = [];
  for (const item of node.items) {
    const row = fields(item, ["partition", "start", "end"], ["partition", "start", "end"]);
    if (!row) return;
    const partition = integer(row.get("partition"), source, PARTITION);
    const start = integer(row.get("start"), source), end = integer(row.get("end"), source);
    if (partition === undefined || start === undefined || end === undefined || end <= start) return;
    const previous = result.at(-1);
    if (previous && (partition < previous.partition || (partition === previous.partition && start < previous.end))) return;
    result.push({ partition, start, end });
  }
  return result;
}
function partitionCounts(node: JsonNode, source: string): Map<bigint, bigint> | undefined {
  if (node.kind !== "array" || !node.items.length) return;
  const result = new Map<bigint, bigint>();
  let previous = -1n;
  for (const item of node.items) {
    const row = fields(item, ["partition", "matches"], ["partition", "matches"]);
    if (!row) return;
    const partition = integer(row.get("partition"), source, PARTITION), count = integer(row.get("matches"), source, 100000000n);
    if (partition === undefined || partition <= previous || count === undefined || count === 0n) return;
    result.set(partition, count); previous = partition;
  }
  return result;
}
function ordered(left: Message, right: Message, newest: boolean): boolean {
  if (left.time !== right.time) return newest ? left.time > right.time : left.time < right.time;
  if (left.partition !== right.partition) return left.partition < right.partition;
  return newest ? left.offset > right.offset : left.offset < right.offset;
}

/**
 * Narrow kafka-mcp 0.2.8 method/schema contract, not binary or cluster attestation.
 * One native text result; named fields retain their original member/record order.
 * Only exact value/headers repeats can reference an earlier inline same-field value
 * by its explicit Kafka address. No positional cells, implicit repeats or chains.
 */
export const reduceAutomaticKafkaSearch: AutomaticReducer = observation => {
  const { source, tool, output, args, metadata, status, completeness } = observation;
  if (source !== "mcp" || status !== "success" || completeness !== "complete" ||
      (metadata.exit !== undefined && metadata.exit !== 0) || (metadata.truncated !== undefined && metadata.truncated !== false) ||
      !(tool === "search_messages" || /^[A-Za-z0-9][A-Za-z0-9_-]*_search_messages$/.test(tool)) || overByteLimit(output)) return;
  const selected = options(args);
  if (!selected) return;
  const document = parseJson(output);
  const root = document && fields(document, ROOT, ROOT.filter(key => key !== "matches_by_partition"));
  if (!root || scalar(root.get("topic")) !== selected.topic) return;
  const matches = root.get("matches")!, complete = scalar(root.get("complete")), reason = scalar(root.get("stopped_reason"));
  const count = integer(root.get("match_count"), output, BigInt(selected.matches));
  const scanned = integer(root.get("scanned_messages"), output, BigInt(selected.scanned));
  if (matches.kind !== "array" || matches.items.length < 2 || count !== BigInt(matches.items.length) || scanned === undefined ||
      typeof complete !== "boolean" || !["range_exhausted", "max_matches", "max_scanned", "timeout"].includes(String(reason)) ||
      complete !== (reason === "range_exhausted") || (reason === "max_matches" && count !== BigInt(selected.matches)) ||
      (reason === "max_scanned" && scanned !== BigInt(selected.scanned))) return;
  const covered = ranges(root.get("scanned_ranges")!, output), perPartition = root.get("matches_by_partition");
  const counts = perPartition && partitionCounts(perPartition, output);
  if (!covered || !counts) return;
  const width = new Map<bigint, bigint>();
  for (const range of covered) width.set(range.partition, (width.get(range.partition) ?? 0n) + range.end - range.start);
  if (width.size !== counts.size) return;
  let total = 0n;
  for (const [partition, amount] of counts) {
    if (amount > (width.get(partition) ?? 0n)) return;
    total += amount;
  }
  // This subset has no predicate: every scanned record matches, though the body list can be capped.
  if (total !== scanned || total < count || (complete && total !== count)) return;
  const messages: Message[] = [], identities = new Set<string>(), seen = new Map<bigint, bigint>();
  let keyLexemes: string[] | undefined;
  for (const item of matches.items) {
    const parsed = message(item, output, selected.bytes);
    if (!parsed) return;
    const keys = parsed.node.entries.map(entry => output.slice(...entry.key.span));
    if (keyLexemes && (keys.length !== keyLexemes.length || keys.some((key, index) => key !== keyLexemes![index]))) return;
    keyLexemes ??= keys;
    const identity = `${parsed.partition}/${parsed.offset}`;
    if (identities.has(identity) || !covered.some(range => range.partition === parsed.partition &&
        range.start <= parsed.offset && parsed.offset < range.end)) return;
    identities.add(identity);
    const number = (seen.get(parsed.partition) ?? 0n) + 1n;
    if (number > (counts.get(parsed.partition) ?? 0n)) return;
    seen.set(parsed.partition, number);
    const previous = messages.at(-1);
    if (previous && !ordered(previous, parsed, selected.newest)) return;
    messages.push(parsed);
  }
  if (messages.length * keyLexemes!.length > 25000) return;
  const pieces: Piece[] = [], required: Span[] = [];
  const evidence = (span: Span): void => { pieces.push(span); required.push(span); };
  if (matches.span[0] > 0) evidence([0, matches.span[0]]);
  pieces.push(openObject, encoding, comma, records, openArray);
  const inline = { value: new Map<string, InlineValue>(), headers: new Map<string, InlineValue>() };
  let references = 0;
  for (let row = 0; row < messages.length; row++) {
    if (row) pieces.push(comma);
    pieces.push(openObject);
    const entries = messages[row]!.node.entries;
    const partition = entries.find(entry => entry.name === "partition")!.value.span;
    const offset = entries.find(entry => entry.name === "offset")!.value.span;
    // These fixed syntax pieces and decimal source lexemes are all ASCII.
    const address: InlineValue = { partition, offset,
      referenceBytes: referenceStart.text.length + referenceOffset.text.length + 2 +
        partition[1] - partition[0] + offset[1] - offset[0] };
    entries.forEach((entry, index) => {
      if (index) pieces.push(comma);
      evidence(entry.key.span); pieces.push(colon);
      const values = entry.name === "value" || entry.name === "headers" ? inline[entry.name] : undefined;
      const literal = values && output.slice(...entry.value.span);
      const prior = literal !== undefined ? values!.get(literal) : undefined;
      if (prior && prior.referenceBytes < Buffer.byteLength(literal!, "utf8")) {
        pieces.push(referenceStart); evidence(prior.partition);
        pieces.push(referenceOffset); evidence(prior.offset); pieces.push(closeObject, closeObject);
        references++;
      } else {
        evidence(entry.value.span);
        if (literal !== undefined && !prior) values!.set(literal, address);
      }
    });
    pieces.push(closeObject);
  }
  if (!references) return;
  pieces.push(closeArray, closeObject);
  if (matches.span[1] < output.length) evidence([matches.span[1], output.length]);
  return { pieces, required };
};
