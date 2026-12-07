/** Offline feasibility prototype only. Not registered in any production reducer or public API. */
import type { AutomaticObservation } from "../../src/core/automatic-types.js";
import { parseJson, type JsonNode } from "../../src/core/structured-json.js";
import { reduceAutomaticKafkaSearch } from "../../src/profiles/auto-kafka-search.js";

type ObjectNode = Extract<JsonNode, { kind: "object" }>;
type Entry = ObjectNode["entries"][number];
const PAYLOAD = new Set(["value", "headers", "value_bytes", "format", "encoding", "truncated"]);
const EXPLANATION = "Expand items in order. A shared group gives the same payload fields to every listed record; other items are complete records. Restore each record in recordFields order.";
const bytes = (text: string): number => Buffer.byteLength(text, "utf8");

export type LocalGroupsResult = {
  status: "reduced"; replacement: string; inputBytes: number; outputBytes: number;
  groups: number; groupedRecords: number;
} | {
  status: "passthrough"; inputBytes: number; outputBytes: number;
  reason: "not_admitted" | "no_local_gain" | "not_smaller" | "failed_open";
};

/**
 * Keep the existing Kafka reducer's full admission, including its conservative
 * requirement for an eligible exact value/header repeat. Its output is never used.
 * The research view shares only a complete, exactly equal, contiguous payload tuple.
 * All key/value lexemes come from source spans; no parsed number is serialized.
 */
export function formatKafkaLocalGroups(observation: AutomaticObservation): LocalGroupsResult {
  const source = observation.output, inputBytes = bytes(source);
  const unchanged = (reason: Extract<LocalGroupsResult, { status: "passthrough" }>["reason"]): LocalGroupsResult =>
    ({ status: "passthrough", inputBytes, outputBytes: inputBytes, reason });
  try {
    if (!reduceAutomaticKafkaSearch(observation)) return unchanged("not_admitted");
    const root = parseJson(source);
    const matches = root?.kind === "object" ? root.entries.find(entry => entry.name === "matches")?.value : undefined;
    if (matches?.kind !== "array" || matches.items.length < 2 || matches.items.some(item => item.kind !== "object"))
      return unchanged("not_admitted");
    const rows = matches.items as readonly ObjectNode[];
    const raw = (node: JsonNode): string => source.slice(...node.span);
    const object = (entries: readonly Entry[]): string => `{${entries.map(entry => `${raw(entry.key)}:${raw(entry.value)}`).join(",")}}`;
    const payload = rows.map(row => row.entries.filter(entry => PAYLOAD.has(entry.name)));
    const same = (left: number, right: number): boolean => payload[left]!.length === payload[right]!.length &&
      payload[left]!.every((entry, index) => entry.name === payload[right]![index]!.name &&
        raw(entry.key) === raw(payload[right]![index]!.key) && raw(entry.value) === raw(payload[right]![index]!.value));
    const items: string[] = [];
    let groups = 0, groupedRecords = 0;
    for (let first = 0; first < rows.length;) {
      let end = first + 1;
      while (end < rows.length && same(first, end)) end++;
      if (end - first > 1) {
        const identities = rows.slice(first, end).map(row => object(row.entries.filter(entry => !PAYLOAD.has(entry.name))));
        const group = `{"shared":${object(payload[first]!)},"records":[${identities.join(",")}]}`;
        const originalBlock = source.slice(rows[first]!.span[0], rows[end - 1]!.span[1]);
        if (bytes(group) < bytes(originalBlock)) {
          items.push(group); groups++; groupedRecords += end - first;
        } else {
          items.push(...rows.slice(first, end).map(raw));
        }
      } else {
        items.push(raw(rows[first]!));
      }
      first = end;
    }
    if (!groups) return unchanged("no_local_gain");
    const recordFields = rows[0]!.entries.map(entry => raw(entry.key)).join(",");
    const view = `{"groupEncoding":"${EXPLANATION}","recordFields":[${recordFields}],"items":[${items.join(",")}]}`;
    const replacement = source.slice(0, matches.span[0]) + view + source.slice(matches.span[1]);
    const outputBytes = bytes(replacement);
    if (outputBytes >= inputBytes) return unchanged("not_smaller");
    return { status: "reduced", replacement, inputBytes, outputBytes, groups, groupedRecords };
  } catch {
    return unchanged("failed_open");
  }
}
