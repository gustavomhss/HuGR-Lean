import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { summarize, recoveryLine } from "../src/core/summarize.js";
import { createAfterHook, createRecallTool } from "../src/opencode/index.js";
import { recallLines } from "../src/raw/index.js";

const id = "b".repeat(32);
const bytes = (text: string) => Buffer.byteLength(text, "utf8");
const wrap = (rows: readonly string[], start = 1, path = "雪.ts", suffix = "", gap = "") =>
  `<path>/repo/${path}</path>\n<type>file</type>\n<content>\n${rows.map((row, i) => `${start + i}: ${row}`).join("\n")}\n${gap}(End of file - total ${start + rows.length - 1} lines)\n</content>${suffix}`;
const filler = (count: number) => Array.from({ length: count }, (_, i) => `  const value${i} = "${"é 🧭 ".repeat(12)}";`);
const fixture = () => ["export class Example {", ...filler(80), "  constructor(value: string) {", "    this.value = value;", "  }", ...filler(100),
  "  async get(id: string): Promise<string> {", "    return this.value + id;", "  }", ...filler(80), "  _最後() {", "    return 'original';", "  }", "}"];

function locators(text: string) {
  return [...text.matchAll(/^(\d+) \| (\d+): (.*)$/gmu)].map(match => ({ physical: Number(match[1]), source: Number(match[2]), text: match[3]! }));
}

test("navigation retains exact lines and both coordinates across unrelated real modules", () => {
  const paths = ["src/raw/index.ts", "src/profiles/auto-json.ts", "src/cli/index.ts", "src/opencode/index.ts"];
  for (const path of paths) {
    const rows = readFileSync(new URL(`../${path}`, import.meta.url), "utf8").split("\n");
    if (rows.at(-1) === "") rows.pop();
    const original = wrap(rows, 1, path), result = summarize({ tool: "read", output: original });
    assert.equal(result.status, "summarized", path);
    if (result.status !== "summarized") continue;
    assert.ok(result.outputBytes <= 4096 + bytes(recoveryLine(id)), path);
    assert.ok(result.outputBytes < result.inputBytes * 0.3, path);
    const matches = locators(result.replacement);
    assert.ok(matches.length > 1, path);
    for (const match of matches) {
      assert.equal(match.physical, match.source + 3, path);
      assert.equal(match.text, rows[match.source - 1], path);
      assert.equal(recallLines(original, String(match.physical)), `${match.source}: ${match.text}`, path);
    }
    assert.match(result.replacement, /not complete declarations or bodies/);
    assert.match(result.replacement, /Host read offset=\d+ continues the source file/);
  }
});

test("a complete literal index can take budget from the prefix without selecting specific names", () => {
  const rows = fixture(), original = wrap(rows);
  const result = summarize({ tool: "read", output: original });
  assert.equal(result.status, "summarized");
  if (result.status !== "summarized") return;
  const prefixEnd = Number(/Prefix source lines 1-(\d+)/u.exec(result.replacement)?.[1]);
  assert.ok(prefixEnd < 81, "all three methods are beyond the literal prefix");
  const expected = ["  constructor(value: string) {", "  async get(id: string): Promise<string> {", "  _最後() {"].map(line => {
    const row = rows.indexOf(line);
    return `${row + 4} | ${row + 1}: ${line}`;
  });
  assert.equal(locators(result.replacement).length, expected.length);
  for (const locator of expected) assert.ok(result.replacement.includes(locator));
  assert.ok(!result.replacement.includes("return this.value + id;"), "navigation must not imply it contains method bodies");
  assert.ok(result.replacement.includes("_最後()"), "late and Unicode names remain navigable");
  assert.match(result.replacement, new RegExp(`Navigation: ${expected.length}/${expected.length} matching lines shown`));
});

test("offset reads use physical observation lines for recall even with native line prefixes retained", () => {
  const rows = fixture(), start = 900_000;
  const suffix = "\n<system-reminder>preserve 🧭 exactly</system-reminder>";
  for (const readLineNumbers of [false, true]) {
    const original = wrap(rows, start, "source.mts", suffix, "\n");
    const result = summarize({ tool: "read", output: original }, { readLineNumbers });
    assert.equal(result.status, "summarized");
    if (result.status !== "summarized") continue;
    for (const match of locators(result.replacement)) {
      assert.equal(match.physical, match.source - start + 4);
      assert.equal(recallLines(original, String(match.physical)), `${match.source}: ${match.text}`);
    }
    assert.ok(result.replacement.endsWith("</content>" + suffix));
    assert.ok(result.outputBytes <= 4096 + bytes(recoveryLine(id)));
    assert.ok(result.replacement.includes(readLineNumbers ? `${start}: ${rows[0]}` : '(lines 900000-'));
  }
});

test("an index too large for the preview reports its sampling and still includes late matching lines", () => {
  const rows = Array.from({ length: 180 }, (_, i) => [`export function name_${i}(value: number): string {`, `  return "literal-${i}";`, "}"]).flat();
  const original = wrap(rows), result = summarize({ tool: "read", output: original }, { readCapBytes: 1800 });
  assert.equal(result.status, "summarized");
  if (result.status !== "summarized") return;
  const counts = /Navigation: (\d+)\/(\d+) matching lines shown/u.exec(result.replacement)!;
  assert.ok(Number(counts[1]) < Number(counts[2]));
  assert.ok(result.replacement.includes("export function name_179"));
  assert.match(result.replacement, /other source rows omitted/);
  for (const locator of locators(result.replacement)) assert.equal(recallLines(original, String(locator.physical)), `${locator.source}: ${locator.text}`);
  assert.ok(bytes(result.replacement) <= 900);
});

test("huge Unicode declaration lines are not cut to invent cheaper navigation entries", () => {
  const huge = `export function huge_${"雪".repeat(4000)}() {`;
  const rows = [...fixture(), huge, "  return true;", "}", "export function last() {", "  return false;", "}"];
  const original = wrap(rows), result = summarize({ tool: "read", output: original });
  assert.equal(result.status, "summarized");
  if (result.status !== "summarized") return;
  assert.ok(!result.replacement.includes("huge_"));
  assert.ok(result.replacement.includes("export function last()"));
  const counts = /Navigation: (\d+)\/(\d+) matching lines shown/u.exec(result.replacement)!;
  assert.ok(Number(counts[1]) < Number(counts[2]));
  assert.ok(!result.replacement.includes("\ufffd"));
  for (const locator of locators(result.replacement)) assert.equal(recallLines(original, String(locator.physical)), `${locator.source}: ${locator.text}`);
});

test("navigation remains lossy and requires exact durable recovery before the host may display it", async () => {
  const original = wrap(fixture()), args = { filePath: "/repo/雪.ts" }, metadata = { truncated: false };
  for (const options of [{}, { raw: false as const }]) {
    const output = { output: original, metadata };
    await createAfterHook({ automatic: false, ...options }, { raw: { put: async () => { throw new Error("unavailable"); } } })(
      { tool: "read", args }, output);
    assert.equal(output.output, original);
  }
  let saved = "";
  const output = { output: original, metadata };
  await createAfterHook({ automatic: false }, { raw: { put: async text => { saved = text; return id; } } })(
    { tool: "read", args }, output);
  assert.equal(saved, original);
  assert.ok(output.output.endsWith(recoveryLine(id)));
  const recall = createRecallTool({ get: async () => saved });
  assert.equal(await recall.execute({ id }), original);
  for (const locator of locators(output.output)) {
    assert.equal(await recall.execute({ id, lines: String(locator.physical) }), `${locator.source}: ${locator.text}`);
  }
});

test("small complete reads, unknown extensions and unrecognized wrappers keep their earlier behavior", () => {
  const small = wrap(["export class Complete {}", "export function end() { return true; }"]);
  const complete = summarize({ tool: "read", output: small });
  if (complete.status !== "unchanged") assert.doesNotMatch(complete.replacement, /Navigation|PARTIAL/);
  const unknown = summarize({ tool: "read", output: wrap(fixture(), 1, "source.log") });
  assert.equal(unknown.status, "summarized");
  if (unknown.status === "summarized") {
    assert.doesNotMatch(unknown.replacement, /Navigation/);
    assert.match(unknown.replacement, /Use offset=\d+ to continue/);
  }
  const invalid = wrap(fixture()).replace("\n100: ", "\n101: ");
  assert.equal(summarize({ tool: "read", output: invalid }).status, "unchanged");
});
