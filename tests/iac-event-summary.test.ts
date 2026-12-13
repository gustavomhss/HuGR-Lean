import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { createIacEventSummary, type IacEngine } from "../src/profiles/iac-event-summary.js";

interface NativeEvent {
  type: string;
  change?: { action: string; reason?: unknown; resource: Record<string, unknown>; [key: string]: unknown };
  changes?: Record<string, unknown>;
  [key: string]: unknown;
}
interface ChangeOracle {
  line: number; timestamp: string; address: string; action: string; reasonPresent: boolean;
  reason: string | null; provider: string; timestampLiteral: string; addressLiteral: string;
  actionLiteral: string; reasonLiteral: string | null; providerLiteral: string;
}
interface SourceCase {
  id: string; engine: IacEngine; argv: string[]; command: string; stdout: string; stderr: string;
  status: number; expected: "summary" | "native"; stdoutBytes: number; stdoutSha256: string;
  stderrBytes: number; stderrSha256: string;
  origin: { dataset: string; artifactId: number; runId: number; captureCommit: string;
    producerArgv: string[]; receipt: { invocations: number; exit: number; stdoutBytes: number;
      stderrBytes: number; stdoutSha: string; stderrSha: string } };
  oracle: { recordCount: number; plannedChanges: ChangeOracle[]; literalEvents: { line: number; type: string; text: string }[] };
}
const directory = new URL("../fixtures/iac-events/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", directory), "utf8")) as {
  schema: string;
  artifacts: { dataset: string; artifactId: number; runId: number; captureCommit: string; zipSha256: string }[];
  cases: SourceCase[];
};
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const read = (entry: SourceCase) => readFileSync(new URL(entry.stdout, directory), "utf8");
const sample = manifest.cases.find(entry => entry.id === "initial-terraform-repeated-events")!;
const source = read(sample);
const records = () => source.trimEnd().split("\n").map(line => JSON.parse(line) as NativeEvent);
const encode = (events: NativeEvent[]) => events.map(event => JSON.stringify(event)).join("\n") + "\n";
const header = (count: number, shared: string | undefined) =>
  "IaC plan: " + count + " records in source order; other events are original JSON.\n" +
  (shared === undefined ? "planned_change rows; absent = no reason.\n" :
    "All planned_change rows: provider=" + shared + "; absent = no reason.\n") +
  "line\ttimestamp\taddress\taction\treason" + (shared === undefined ? "\tprovider" : "") + "\n\n";

// Test oracle uses native JSON.parse plus a small string-literal recognizer. It
// never imports the production parser, source spans or rendering helpers.
function lexeme(line: string, key: string): string {
  const matches = [...line.matchAll(new RegExp('"' + key + '"\\s*:\\s*("(?:[^"\\\\]|\\\\.)*")', "gu"))];
  assert.equal(matches.length, 1, "unique source field " + key);
  return matches[0]![1]!;
}
function originalRow(line: string, ordinal: number, shared: string | undefined): string {
  const event = JSON.parse(line) as NativeEvent;
  if (event.type !== "planned_change") return line + "\n";
  return [String(ordinal), lexeme(line, "@timestamp"), lexeme(line, "addr"), lexeme(line, "action"),
    Object.hasOwn(event.change!, "reason") ? lexeme(line, "reason") : "absent",
    ...(shared === undefined ? [lexeme(line, "implied_provider")] : [])].join("\t") + "\n";
}
function assertOriginalPresentation(raw: string, engine: IacEngine): string {
  const lines = raw.slice(0, -1).split("\n"), summary = createIacEventSummary(raw, engine);
  assert.ok(summary, "complete supported event source is summarized");
  const providers = lines.filter(line => (JSON.parse(line) as NativeEvent).type === "planned_change")
    .map(line => lexeme(line, "implied_provider"));
  const shared = providers.every(provider => provider === providers[0]) ? providers[0] : undefined;
  assert.equal(summary.text, header(lines.length, shared) + lines.map((line, index) => originalRow(line, index + 1, shared)).join(""),
    "every source event and original field lexeme keeps its association and order");
  return summary.text;
}

test("32 archived plan observations retain complete source receipts and an independent 424-change oracle", () => {
  assert.equal(manifest.schema, "hugr-lean/iac-event-sources/1");
  assert.equal(manifest.cases.length, 32);
  assert.deepEqual(manifest.artifacts.map(artifact => artifact.dataset), ["initial", "second", "third", "lifecycle", "independent"]);
  assert.deepEqual(readdirSync(new URL("sources/", directory)).sort(),
    manifest.cases.flatMap(entry => [entry.stdout, entry.stderr]).map(path => path.slice("sources/".length)).sort(), "closed source inventory");
  let summaries = 0, native = 0, changes = 0, failed = 0, totalBytes = 0;
  for (const entry of manifest.cases) {
    const out = readFileSync(new URL(entry.stdout, directory)), err = readFileSync(new URL(entry.stderr, directory));
    const origin = entry.origin, receipt = origin.receipt, artifact = manifest.artifacts.find(row => row.dataset === origin.dataset)!;
    assert.equal(out.length, entry.stdoutBytes, entry.id + " stdout bytes");
    assert.equal(hash(out), entry.stdoutSha256, entry.id + " stdout hash");
    assert.equal(err.length, entry.stderrBytes, entry.id + " stderr bytes");
    assert.equal(hash(err), entry.stderrSha256, entry.id + " stderr hash");
    assert.equal(receipt.stdoutBytes, out.length); assert.equal(receipt.stdoutSha, hash(out));
    assert.equal(receipt.stderrBytes, err.length); assert.equal(receipt.stderrSha, hash(err));
    assert.equal(receipt.exit, entry.status); assert.equal(receipt.invocations, 1); assert.equal(err.length, 0);
    assert.deepEqual(entry.argv, origin.producerArgv, "replay argv equals original producer argv");
    assert.equal(entry.command, entry.argv.join(" "));
    assert.equal(origin.artifactId, artifact.artifactId); assert.equal(origin.runId, artifact.runId);
    assert.equal(origin.captureCommit, artifact.captureCommit); assert.match(artifact.zipSha256, /^[a-f0-9]{64}$/u);
    totalBytes += out.length; if (entry.status !== 0) failed++;
    const raw = out.toString("utf8"), lines = raw.slice(0, -1).split("\n"), parsed = lines.map(line => JSON.parse(line) as NativeEvent);
    assert.equal(entry.oracle.recordCount, lines.length);
    const planned = parsed.flatMap((event, index) => event.type === "planned_change" ? [index] : []);
    assert.equal(entry.oracle.plannedChanges.length, planned.length);
    for (const [at, ordinal] of planned.entries()) {
      const event = parsed[ordinal]!, row = entry.oracle.plannedChanges[at]!, change = event.change!, resource = change.resource;
      assert.equal(row.line, ordinal + 1); assert.equal(row.timestamp, event["@timestamp"]);
      assert.equal(row.address, resource.addr); assert.equal(row.action, change.action); assert.equal(row.provider, resource.implied_provider);
      assert.equal(row.reasonPresent, Object.hasOwn(change, "reason")); assert.equal(row.reason, change.reason ?? null);
      for (const [field, expected] of [["@timestamp", row.timestampLiteral], ["addr", row.addressLiteral],
        ["action", row.actionLiteral], ["implied_provider", row.providerLiteral]] as const) {
        assert.equal(lexeme(lines[ordinal]!, field), expected, "independent original lexeme");
      }
      assert.equal(row.reasonLiteral, row.reasonPresent ? lexeme(lines[ordinal]!, "reason") : null);
      const address = resource.resource_type + "." + resource.resource_name +
        (resource.resource_key === null ? "" : "[" + JSON.stringify(resource.resource_key) + "]");
      assert.equal(resource.resource, address); assert.equal(resource.addr, (resource.module ? resource.module + "." : "") + address);
      changes++;
    }
    assert.deepEqual(entry.oracle.literalEvents, parsed.flatMap((event, index) => event.type === "planned_change" ? [] :
      [{ line: index + 1, type: event.type, text: lines[index] + "\n" }]));
    const summary = createIacEventSummary(raw, entry.engine);
    if (entry.expected === "native") { assert.equal(summary, undefined, entry.id); native++; continue; }
    summaries++; assert.equal(entry.status, 0); assert.ok(summary, entry.id);
    assert.equal(summary.plannedChanges, planned.length); assert.equal(summary.recordCount, lines.length);
    assert.equal(summary.engine, entry.engine); assert.equal(summary.inputBytes, out.length);
    assert.equal(summary.outputBytes, Buffer.byteLength(summary.text)); assert.ok(summary.outputBytes < summary.inputBytes);
    assertOriginalPresentation(raw, entry.engine);
  }
  assert.deepEqual({ summaries, native, changes, failed, totalBytes }, { summaries: 18, native: 14, changes: 424, failed: 8, totalBytes: 223198 });
});

test("IaC literal diagnostics, unknown events, outputs and tails retain every byte and source position", () => {
  const lines = source.trimEnd().split("\n");
  const diagnostic = '{ "type" : "diagnostic", "@level":"warn", "diagnostic":{"severity":"warning","summary":"Original warning","detail":"line one\\nline two 🚀","range":{"filename":"main.tf","start":{"line":7,"column":3}}}, "counter":9007199254740993 }';
  const unknown = '{"type":"future_event","content":{"zero":-0,"exponent":1e-4,"sensitive":true,"items":[null,{"raw":"\\u0061"}]}}';
  const output = '{"type":"outputs","outputs":{"secret":{"sensitive":true,"action":"no-op","value":"original hidden-policy marker"},"removed":{"action":"delete","type":"string"}}}';
  const tail = '{"type":"diagnostic","@level":"error","diagnostic":{"severity":"error","summary":"Original final error","detail":"Never treat plan as apply."}}';
  lines.splice(2, 0, diagnostic); lines.splice(8, 0, unknown); lines.push(output, tail);
  const raw = lines.join("\n") + "\n", view = assertOriginalPresentation(raw, "terraform");
  for (const literal of [diagnostic, unknown, output, tail]) assert.ok(view.includes(literal + "\n"), "literal record lost or reformatted");
  assert.ok(view.endsWith(tail + "\n"), "tail remains the final original event");
  assert.equal(view.includes("Apply complete"), false, "presentation makes no apply claim");
});

test("IaC original quoted lexemes preserve Unicode, escapes and absent versus present reasons", () => {
  const raw = source.replace('"implied_provider":"terraform"', '"implied_provider":"terra\\u0066orm"')
    .replace('"action":"create"', '"action":"cre\\u0061te"')
    .replace('"addr":"terraform_data.unit_034"', '"addr":"terra\\u0066orm_data.unit_034"')
    .replace('"reason":"delete_because_no_resource_config"', '"reason":"review \\/ café 🚀 \\u202e"')
    .replace('"@timestamp":"2026-12-09T02:58:25.561007Z"', '"@timestamp":"2026-12-09T02:58:25.561007\\u005a"');
  const view = assertOriginalPresentation(raw, "terraform");
  for (const literal of ['\t"terra\\u0066orm"\n', '\t"cre\\u0061te"\t', '\t"terra\\u0066orm_data.unit_034"\t',
    '\t"review \\/ café 🚀 \\u202e"\t', '\t"2026-12-09T02:58:25.561007\\u005a"\t', '\tabsent\t']) assert.ok(view.includes(literal), literal);
  assert.ok(Buffer.byteLength(raw) > raw.length, "byte sizes differ from UTF-16 source indices");
  const data = records(); data[1]!.change!.reason = "";
  assert.ok(assertOriginalPresentation(encode(data), "terraform").includes('\t""\n'), "present empty reason stays present");
  data[1]!.change!.reason = "absent";
  assert.ok(assertOriginalPresentation(encode(data), "terraform").includes('\t"absent"\n'), "literal absent is distinct from missing reason");
  data[1]!.change!.reason = null; assert.equal(createIacEventSummary(encode(data), "terraform"), undefined, "unknown null reason keeps full source");
});

test("IaC shared provider requires identical original lexemes and preserves mixed-row association", () => {
  const shared = assertOriginalPresentation(source, "terraform");
  assert.ok(shared.includes('All planned_change rows: provider="terraform"; absent = no reason.\n'), "common provider has explicit whole-table scope");
  assert.ok(shared.includes("line\ttimestamp\taddress\taction\treason\n\n"), "shared provider is named once with five source-bound columns");
  const escaped = source.replaceAll('"implied_provider":"terraform"', '"implied_provider":"terra\\u0066orm"');
  assert.ok(assertOriginalPresentation(escaped, "terraform").includes('All planned_change rows: provider="terra\\u0066orm";'),
    "common provider retains its original escaped spelling");
  const alias = source.replace('"implied_provider":"terraform"', '"implied_provider":"terra\\u0066orm"');
  const aliasView = assertOriginalPresentation(alias, "terraform");
  assert.equal(aliasView.includes("All planned_change rows:"), false, "decoded equality cannot authorize a shared provider");
  assert.ok(aliasView.includes("line\ttimestamp\taddress\taction\treason\tprovider\n\n"), "mixed lexemes retain a provider column on every row");
  const data = records(); data[1]!.change!.resource.implied_provider = "other|provider";
  data[1]!.change!.reason = "review | preserve columns";
  const mixed = assertOriginalPresentation(encode(data), "terraform");
  assert.equal(mixed.includes("All planned_change rows:"), false, "different providers cannot share a declaration");
  const rows = mixed.split("\n").filter(line => /^\d+\t/u.test(line));
  assert.equal(rows.length, data.filter(event => event.type === "planned_change").length, "no provider group loses or duplicates resources");
  for (const row of rows) assert.equal(row.split("\t").length, 6, "every mixed row carries all six cells");
  assert.ok(rows[0]!.endsWith('\t"review | preserve columns"\t"other|provider"'), "literal pipe characters do not change column association");
});

test("IaC replacement counts remain tied to individual change rows and original native summary", () => {
  const data = records(), observed = data.filter(event => event.type === "planned_change");
  const replaced = observed.filter(event => event.change!.action === "replace");
  assert.ok(replaced.length > 0, "retained sample includes replacements");
  const counts = data.find(event => event.type === "change_summary")!.changes!;
  assert.equal(counts.add, observed.filter(event => ["create", "replace"].includes(event.change!.action)).length);
  assert.equal(counts.remove, observed.filter(event => ["delete", "replace"].includes(event.change!.action)).length);
  assert.equal(counts.change, observed.filter(event => event.change!.action === "update").length);
  assert.equal(createIacEventSummary(source, "terraform")!.plannedChanges, observed.length, "replacement is one resource event");
  for (const key of ["add", "change", "remove", "import"]) {
    const altered = records(); altered.find(event => event.type === "change_summary")!.changes![key] = Number(counts[key]) + 1;
    assert.equal(createIacEventSummary(encode(altered), "terraform"), undefined, key + " mismatch");
  }
  const later = records(), last = later.pop()!; later.splice(1, 0, last);
  assert.equal(createIacEventSummary(encode(later), "terraform"), undefined, "planned change after terminal counts");
});

test("IaC unknown or contradictory planned changes retain the whole source", () => {
  const edits: [string, (event: NativeEvent) => void][] = [
    ["unknown action", event => { event.change!.action = "read"; }],
    ["no-op action", event => { event.change!.action = "no-op"; }],
    ["extra action diagnostic", event => { event.change!.diagnostic = "Original diagnostic"; }],
    ["extra event field", event => { event.original = "retain me"; }],
    ["extra resource field", event => { event.change!.resource.original = "retain me"; }],
    ["different address", event => { event.change!.resource.addr = "terraform_data.other"; }],
    ["different module", event => { event.change!.resource.module = "module.other"; }],
    ["different resource", event => { event.change!.resource.resource = "terraform_data.other"; }],
    ["different message", event => { event["@message"] = "Original provider error"; }],
    ["different module identity", event => { event["@module"] = "tofu.ui"; }],
    ["warning change level", event => { event["@level"] = "warn"; }],
    ["invalid timestamp", event => { event["@timestamp"] = "later"; }],
    ["absent timestamp", event => { delete event["@timestamp"]; }],
    ["unsafe address", event => { event.change!.resource.addr = "original\nline"; }],
    ["unknown resource key", event => { event.change!.resource.resource_key = {}; }],
    ["negative index", event => { event.change!.resource.resource_key = -1; }],
    ["empty provider", event => { event.change!.resource.implied_provider = ""; }],
    ["missing reason type", event => { event.change!.reason = {}; }],
  ];
  for (const [description, edit] of edits) {
    const data = records(); edit(data[1]!);
    assert.equal(createIacEventSummary(encode(data), "terraform"), undefined, description);
  }
});

test("IaC incomplete, ambiguous, unsupported and unprofitable documents refuse publication", () => {
  for (const raw of ["", "{}\n", "[]\n", source.trimEnd(), source.replaceAll("\n", "\r\n"),
    source + "\n", "\n" + source, source + "{\n", source + "null\n", source + '{"type":"future","x":1,"x":2}\n',
    source.replace('"type":"planned_change"', '"type":"planned_change","t\\u0079pe":"planned_change"'),
    source + '{"type":"future","data":"' + "x".repeat(1024 * 1024) + '"}\n',
    source + '{"type":"future"}\n'.repeat(4097), source + '{"type":"future","data":"\ud800"}\n',
    source.replace('"import":0', '"import":0.0'), source.replace('"import":0', '"import":-0')])
    assert.equal(createIacEventSummary(raw, "terraform"), undefined, "bounded complete original required");
  const changes: ((data: NativeEvent[]) => void)[] = [
    data => { data[0]!.terraform = "1.11.5"; }, data => { data[0]!.ui = "1.3"; },
    data => { data[0]!["@module"] = "tofu.ui"; }, data => { data.push(data[0]!); },
    data => { data.push(data.at(-1)!); }, data => { data.pop(); }, data => { data.shift(); },
    data => { data.at(-1)!.changes!.operation = "apply"; },
    data => { data.at(-1)!["@message"] = "Plan: 0 to add, 0 to change, 0 to destroy."; },
    data => { delete data.at(-1)!.changes!.import; },
  ];
  for (const edit of changes) { const data = records(); edit(data); assert.equal(createIacEventSummary(encode(data), "terraform"), undefined); }
  assert.equal(createIacEventSummary(source, "tofu"), undefined, "command and event engine bind");
  const data = records(), create = data.find(event => event.change?.action === "create")!, summary = data.at(-1)!;
  summary.changes = { add: 1, change: 0, remove: 0, import: 0, operation: "plan" };
  summary["@message"] = "Plan: 1 to add, 0 to change, 0 to destroy.";
  assert.equal(createIacEventSummary(encode([data[0]!, create, summary]), "terraform"), undefined, "single change stays native");
});
