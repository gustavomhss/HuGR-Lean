import { parseJson, scalar, nonnegativeInteger, type JsonNode } from "../core/structured-json.js";

// Event identities and address/message checks adapted from this MIT repository's
// src/profiles/iac-plan-events.ts@d98b191790772d858ed0b6a5b6249aa7496663ce.
// This readable presentation keeps original field lexemes and literal events;
// it has no research codec, decoder, tokenizer or external model dependency.
const LIMIT = 1024 * 1024, MAX_ROWS = 4096;
const timestamp = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/u;
const name = /^[A-Za-z_][A-Za-z0-9_-]{0,255}$/u;
const actions = ["create", "delete", "update", "replace"] as const;
type Action = typeof actions[number];
type ObjectNode = Extract<JsonNode, { kind: "object" }>;
export type IacEngine = "terraform" | "tofu";
interface Event { readonly raw: string; readonly node: ObjectNode; readonly line: number }
interface PlannedChange { readonly cells: readonly string[]; readonly provider: string; readonly action: Action }
export interface IacEventSummary {
  readonly text: string;
  readonly engine: IacEngine;
  readonly recordCount: number;
  readonly plannedChanges: number;
  readonly inputBytes: number;
  readonly outputBytes: number;
}
const object = (node: JsonNode | undefined): node is ObjectNode => node?.kind === "object";
const member = (node: JsonNode | undefined, key: string): JsonNode | undefined =>
  object(node) ? node.entries.find(entry => entry.name === key)?.value : undefined;
const text = (node: JsonNode | undefined): string | undefined => typeof scalar(node) === "string" ? scalar(node) as string : undefined;
function fields(node: ObjectNode, required: readonly string[], optional: readonly string[] = []): boolean {
  return required.every(key => member(node, key) !== undefined) &&
    node.entries.every(entry => required.includes(entry.name) || optional.includes(entry.name));
}
function integer(node: JsonNode | undefined, source: string): number | undefined {
  if (node === undefined || !/^(?:0|[1-9][0-9]*)$/u.test(source.slice(...node.span))) return;
  return nonnegativeInteger(node, source);
}
function clean(value: string | undefined, max = 4096): value is string {
  return value !== undefined && value.length <= max && !/[\x00-\x1f\x7f]/u.test(value);
}
function literal(node: JsonNode, event: Event): string { return event.raw.slice(...node.span); }

function planned(event: Event, engine: IacEngine): PlannedChange | undefined {
  const node = event.node, change = member(node, "change"), resource = member(change, "resource");
  if (!fields(node, ["@level", "@message", "@module", "@timestamp", "change", "type"]) ||
      scalar(member(node, "@level")) !== "info" || scalar(member(node, "@module")) !== engine + ".ui" ||
      !object(change) || !fields(change, ["resource", "action"], ["reason"]) || !object(resource) ||
      !fields(resource, ["addr", "module", "resource", "implied_provider", "resource_type", "resource_name", "resource_key"])) return;
  const timeNode = member(node, "@timestamp")!, addressNode = member(resource, "addr")!;
  const actionNode = member(change, "action")!, reasonNode = member(change, "reason"), providerNode = member(resource, "implied_provider")!;
  const time = text(timeNode), address = text(addressNode), action = text(actionNode), provider = text(providerNode);
  const module = text(member(resource, "module")), type = text(member(resource, "resource_type")), resourceName = text(member(resource, "resource_name"));
  const keyNode = member(resource, "resource_key")!, key = scalar(keyNode);
  if (!time || !timestamp.test(time) || !clean(address) || !address || !clean(module) ||
      !type || !name.test(type) || !resourceName || !name.test(resourceName) || !clean(provider, 256) || !provider ||
      !action || !actions.includes(action as Action) ||
      (reasonNode !== undefined && !clean(text(reasonNode)))) return;
  if (!(key === null || typeof key === "string" && clean(key) || integer(keyNode, event.raw) !== undefined)) return;
  const resourceAddress = type + "." + resourceName + (key === null ? "" : "[" + JSON.stringify(key) + "]");
  const fullAddress = (module ? module + "." : "") + resourceAddress;
  if (text(member(resource, "resource")) !== resourceAddress || address !== fullAddress ||
      text(member(node, "@message")) !== address + ": Plan to " + action) return;
  return { action: action as Action, provider: literal(providerNode, event),
    cells: [String(event.line), literal(timeNode, event), literal(addressNode, event), literal(actionNode, event),
      reasonNode === undefined ? "absent" : literal(reasonNode, event)] };
}

function version(event: Event, engine: IacEngine): boolean {
  const expected = engine === "terraform" ? "1.11.4" : "1.9.1";
  return scalar(member(event.node, "type")) === "version" && scalar(member(event.node, "@level")) === "info" &&
    scalar(member(event.node, "@module")) === engine + ".ui" && scalar(member(event.node, engine)) === expected &&
    scalar(member(event.node, "ui")) === "1.2" &&
    scalar(member(event.node, "@message")) === (engine === "terraform" ? "Terraform " : "OpenTofu ") + expected;
}

/** Complete output only; the caller owns native completion, stderr and verified raw publication. */
export function createIacEventSummary(source: string, engine: IacEngine): IacEventSummary | undefined {
  if (!(["terraform", "tofu"] as const).includes(engine) || !source.length || source.length > LIMIT ||
      Buffer.byteLength(source, "utf8") > LIMIT || !source.endsWith("\n") || source.includes("\r") ||
      Buffer.from(source, "utf8").toString("utf8") !== source) return;
  const lines = source.slice(0, -1).split("\n", MAX_ROWS + 1);
  if (lines.length < 2 || lines.length > MAX_ROWS) return;
  const events: Event[] = [];
  for (const [index, raw] of lines.entries()) {
    const node = parseJson(raw);
    if (!object(node) || !text(member(node, "type"))) return;
    events.push({ raw, node, line: index + 1 });
  }
  if (!version(events[0]!, engine) || events.filter(event => scalar(member(event.node, "type")) === "version").length !== 1) return;
  const summaries = events.filter(event => scalar(member(event.node, "type")) === "change_summary");
  if (summaries.length !== 1) return;
  const summary = summaries[0]!, changes = member(summary.node, "changes");
  if (!object(changes) || scalar(member(changes, "operation")) !== "plan" ||
      scalar(member(summary.node, "@level")) !== "info" || scalar(member(summary.node, "@module")) !== engine + ".ui" ||
      !timestamp.test(text(member(summary.node, "@timestamp")) ?? "") || integer(member(changes, "import"), summary.raw) !== 0) return;
  const totals = { add: 0, change: 0, remove: 0 }, rendered: (string | PlannedChange)[] = [];
  const providers = new Set<string>();
  let plannedChanges = 0;
  for (const event of events) {
    if (scalar(member(event.node, "type")) !== "planned_change") {
      // Diagnostic, unknown, version, summary and output-tail records are kept
      // literally, including their ordering and original line terminator.
      rendered.push(event.raw + "\n"); continue;
    }
    if (event.line >= summary.line) return;
    const row = planned(event, engine);
    // An ambiguous action or extra change field cannot disappear from accounting.
    if (!row) return;
    plannedChanges++;
    if (row.action === "create" || row.action === "replace") totals.add++;
    if (row.action === "delete" || row.action === "replace") totals.remove++;
    if (row.action === "update") totals.change++;
    providers.add(row.provider);
    rendered.push(row);
  }
  if (plannedChanges < 2 || Object.entries(totals).some(([key, value]) => integer(member(changes, key), summary.raw) !== value) ||
      scalar(member(summary.node, "@message")) !== `Plan: ${totals.add} to add, ${totals.change} to change, ${totals.remove} to destroy.`) return;
  // A shared value is an original JSON lexeme, never a decoded identity or alias.
  // Mixed spelling or values keep a provider cell on every planned-change row.
  const sharedProvider = providers.size === 1 ? [...providers][0] : undefined;
  const view = "IaC plan: " + events.length + " records in source order; other events are original JSON.\n" +
    (sharedProvider !== undefined ? "All planned_change rows: provider=" + sharedProvider + "; absent = no reason.\n" :
      "planned_change rows; absent = no reason.\n") +
    "line\ttimestamp\taddress\taction\treason" + (sharedProvider === undefined ? "\tprovider" : "") + "\n\n" +
    rendered.map(row => typeof row === "string" ? row :
      [...row.cells, ...(sharedProvider === undefined ? [row.provider] : [])].join("\t") + "\n").join("");
  const inputBytes = Buffer.byteLength(source, "utf8"), outputBytes = Buffer.byteLength(view, "utf8");
  if (outputBytes >= inputBytes) return;
  return { text: view, engine, recordCount: events.length, plannedChanges, inputBytes, outputBytes };
}
