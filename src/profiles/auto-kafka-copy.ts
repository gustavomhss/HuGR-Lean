import type { AutomaticReducer } from "../core/automatic-types.js";
import type { Piece, Span } from "../core/types.js";
import { fields, parseJson, scalar, scanJson, type JsonNode } from "../core/structured-json.js";
import { overByteLimit } from "./auto-json.js";

const HEADER = "copy_message: =N repeats the exact same field path from results[index=N] in this block.\n";
const BATCH = ["results", "succeeded", "failed", "applied", "atomic"];
const ADDRESS = ["source_cluster", "destination_cluster", "source_topic", "source_partition", "source_offset",
  "destination_topic", "message", "applied", "written_partition", "written_offset"];
const RESULT = [...ADDRESS, "provenance_headers", "warnings", "note"];
const MESSAGE = ["partition", "offset", "timestamp", "key", "value", "encoding", "format", "value_bytes", "truncated"];
const ITEM = ["source_topic", "source_partition", "source_offset", "destination_topic",
  "destination_cluster", "translate_schema", "max_value_bytes"];
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const safe = (value: unknown, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;
const nonempty = (value: unknown): value is string => typeof value === "string" && value.length > 0;
const strings = (node: JsonNode | undefined): boolean => node?.kind === "array" && node.items.every(item => typeof scalar(item) === "string");
type ObjectFields = ReadonlyMap<string, JsonNode>;
type Operation = { index: JsonNode; result?: ObjectFields; message?: ObjectFields };

/** A literal method, optionally namespaced by the host; this is not binary or cluster attestation. */
function named(tool: string): boolean {
  return tool === "copy_message" || (tool.length <= 256 && /^[A-Za-z0-9][A-Za-z0-9_-]*_copy_message$/.test(tool));
}
function itemsFrom(args: Readonly<Record<string, unknown>>): Record<string, unknown>[] | undefined {
  const { items, confirm } = args;
  if (Object.keys(args).some(key => key !== "items" && key !== "confirm") ||
      (confirm !== undefined && typeof confirm !== "boolean") || !Array.isArray(items) || items.length < 1 || items.length > 500) return;
  const seen = new Set<string>();
  for (const item of items) {
    if (!record(item) || Object.keys(item).some(key => !ITEM.includes(key)) ||
        !nonempty(item.source_topic) || !nonempty(item.destination_topic) ||
        !safe(item.source_partition, 2147483647) || !safe(item.source_offset) ||
        (item.destination_cluster !== undefined && !nonempty(item.destination_cluster)) ||
        (item.translate_schema !== undefined && item.translate_schema !== false) ||
        (item.max_value_bytes !== undefined && !safe(item.max_value_bytes))) return;
    const identity = JSON.stringify([item.source_topic, item.source_partition, item.source_offset,
      item.destination_cluster ?? "", item.destination_topic]);
    if (seen.has(identity)) return;
    seen.add(identity);
  }
  return items as Record<string, unknown>[];
}

function utcTimestamp(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?Z$/.exec(value);
  if (!parts) return false;
  const year = Number(parts[1]), month = Number(parts[2]), day = Number(parts[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
  return month >= 1 && month <= 12 && day >= 1 && day <= days &&
    Number(parts[4]) < 24 && Number(parts[5]) < 60 && Number(parts[6]) < 60;
}

/** Only the pinned plain UTF-8 message shape; schema-decoded, binary and truncated variants decline. */
function messageFields(node: JsonNode, integer: (node: JsonNode | undefined, max?: number) => number | undefined): ObjectFields | undefined {
  const message = fields(node, [...MESSAGE, "headers"], MESSAGE);
  if (!message || integer(message.get("partition"), 2147483647) === undefined || integer(message.get("offset")) === undefined ||
      scalar(message.get("encoding")) !== "utf8" || !["json", "text"].includes(String(scalar(message.get("format")))) ||
      scalar(message.get("truncated")) !== false || typeof scalar(message.get("key")) !== "string") return;
  const value = scalar(message.get("value")), timestamp = scalar(message.get("timestamp"));
  if (typeof value !== "string" || integer(message.get("value_bytes")) !== Buffer.byteLength(value, "utf8") ||
      !utcTimestamp(timestamp)) return;
  if (scalar(message.get("format")) === "json" && scanJson(value, 0, 25000) < 0) return;
  const headers = message.get("headers");
  if (headers && (headers.kind !== "object" || headers.entries.some(entry => typeof scalar(entry.value) !== "string"))) return;
  return message;
}

function operations(root: JsonNode, output: string, items: Record<string, unknown>[], confirm: boolean): Operation[] | undefined {
  // The native Go encoder writes decimal integers. Reject unsafe/alternate numeric lexemes before comparison.
  const integer = (node: JsonNode | undefined, max = Number.MAX_SAFE_INTEGER): number | undefined => {
    const value = scalar(node);
    return node && safe(value, max) && /^(?:0|[1-9]\d*)$/.test(output.slice(...node.span)) ? value : undefined;
  };
  const batch = fields(root, BATCH, BATCH), results = batch?.get("results");
  if (!batch || results?.kind !== "array" || results.items.length !== items.length || scalar(batch.get("atomic")) !== false) return;
  const declaredSucceeded = integer(batch.get("succeeded"), 500), declaredFailed = integer(batch.get("failed"), 500);
  const declaredApplied = integer(batch.get("applied"), 500);
  const accepted: Operation[] = [];
  let succeeded = 0, failed = 0, applied = 0, sourceCluster: string | undefined;
  for (const [index, node] of results.items.entries()) {
    const operation = fields(node, ["index", "result", "error"], ["index"]), item = items[index]!;
    if (!operation || integer(operation.get("index"), 499) !== index || operation.has("result") === operation.has("error")) return;
    const operationIndex = operation.get("index")!;
    if (operation.has("error")) {
      if (!nonempty(scalar(operation.get("error")))) return;
      failed++; accepted.push({ index: operationIndex }); continue;
    }
    const result = fields(operation.get("result")!, RESULT, ADDRESS);
    if (!result || !nonempty(scalar(result.get("source_cluster"))) || !nonempty(scalar(result.get("destination_cluster"))) ||
        scalar(result.get("source_topic")) !== item.source_topic || integer(result.get("source_partition"), 2147483647) !== item.source_partition ||
        integer(result.get("source_offset")) !== item.source_offset || scalar(result.get("destination_topic")) !== item.destination_topic ||
        scalar(result.get("applied")) !== confirm || integer(result.get("written_partition"), 2147483647) === undefined ||
        integer(result.get("written_offset")) === undefined) return;
    const origin = scalar(result.get("source_cluster")) as string;
    if (sourceCluster !== undefined && sourceCluster !== origin) return;
    sourceCluster = origin;
    if (scalar(result.get("destination_cluster")) !== (item.destination_cluster ?? origin)) return;
    if (!confirm && (integer(result.get("written_partition")) !== 0 || integer(result.get("written_offset")) !== 0)) return;
    for (const key of ["warnings", "provenance_headers"]) if (result.has(key) && !strings(result.get(key))) return;
    if (result.has("note") && typeof scalar(result.get("note")) !== "string") return;
    const message = messageFields(result.get("message")!, integer);
    if (!message || integer(message.get("partition")) !== item.source_partition || integer(message.get("offset")) !== item.source_offset) return;
    const maxValueBytes = typeof item.max_value_bytes === "number" && item.max_value_bytes > 0 ? item.max_value_bytes : 4096;
    if (integer(message.get("value_bytes"))! > maxValueBytes) return;
    succeeded++; if (confirm) applied++;
    accepted.push({ index: operationIndex, result, message });
  }
  if (declaredSucceeded !== succeeded || declaredFailed !== failed || declaredApplied !== applied) return;
  return accepted;
}

/** Exact local sharing only; all source/receipt identities remain inline and every occurrence remains. */
export const reduceAutomaticKafkaCopy: AutomaticReducer = observation => {
  if (observation.source !== "mcp" || !named(observation.tool) || observation.status !== "success" ||
      observation.completeness !== "complete" || overByteLimit(observation.output) ||
      (observation.metadata.exit !== undefined && observation.metadata.exit !== 0) ||
      (observation.metadata.truncated !== undefined && observation.metadata.truncated !== false)) return;
  const items = itemsFrom(observation.args);
  if (!items || items.length < 2) return;
  const output = observation.output, root = parseJson(output);
  if (!root) return;
  const rows = operations(root, output, items, observation.args.confirm === true);
  if (!rows) return;
  type Definition = { index: Span };
  type Replacement = { value: Span; index: Span };
  const definitions = new Map<string, Map<string, Definition>>(), replacements: Replacement[] = [];
  let savedBytes = 0;
  const use = (path: string, node: JsonNode): boolean => {
    const text = output.slice(...node.span), previous = definitions.get(path)?.get(text);
    if (!previous) return false;
    replacements.push({ value: node.span, index: previous.index });
    savedBytes += Buffer.byteLength(text, "utf8") - 1 - (previous.index[1] - previous.index[0]);
    return true;
  };
  const remember = (path: string, node: JsonNode, index: Span): void => {
    // Small fields stay readable inline. Definitions are always whole, inline source values.
    if (node.span[1] - node.span[0] < 16) return;
    let known = definitions.get(path);
    if (!known) { known = new Map(); definitions.set(path, known); }
    const text = output.slice(...node.span);
    if (!known.has(text)) known.set(text, { index });
  };
  const factor = (path: string, node: JsonNode | undefined, index: Span): void => {
    if (node && !use(path, node)) remember(path, node, index);
  };
  for (const row of rows) {
    if (!row.result || !row.message) continue;
    const index = row.index.span, message = row.result.get("message")!;
    if (!use("message", message)) {
      const before = replacements.length;
      factor("message.value", row.message.get("value"), index);
      factor("message.headers", row.message.get("headers"), index);
      // Do not define a whole-message target containing references to other rows.
      if (before === replacements.length) remember("message", message, index);
    }
    factor("warnings", row.result.get("warnings"), index);
    factor("provenance_headers", row.result.get("provenance_headers"), index);
  }
  if (savedBytes <= Buffer.byteLength(HEADER, "utf8")) return;
  replacements.sort((left, right) => left.value[0] - right.value[0]);
  const pieces: Piece[] = [{ text: HEADER }], required: Span[] = [];
  const evidence = (start: number, end: number): void => {
    if (start < end) { const span: Span = [start, end]; pieces.push(span); required.push(span); }
  };
  let cursor = 0;
  for (const replacement of replacements) {
    evidence(cursor, replacement.value[0]);
    pieces.push({ text: "=" });
    evidence(...replacement.index);
    cursor = replacement.value[1];
  }
  evidence(cursor, output.length);
  return { pieces, required };
};
