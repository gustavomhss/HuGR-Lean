import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { summarize, recoveryLine } from "../src/core/summarize.js";
import { summarizeFailedTap } from "../src/core/tap-summary.js";
import { createAfterHook, createRecallTool } from "../src/opencode/index.js";
import { RawStore, type RecallFindResult } from "../src/raw/index.js";
import { makeTapReport, tapEconomicsCases, utf8Bytes } from "../scripts/tap-economics-fixtures.mjs";

const pinned = readFileSync(new URL("../fixtures/summarize/node-tap-real-failure.txt", import.meta.url), "utf8");
const receipt = recoveryLine("a".repeat(32));
const args = { command: "node --test --test-reporter=tap synthetic-economics.mjs" };
const metadata = { exit: 1, truncated: false };

for (const fixture of tapEconomicsCases(pinned)) test(`TAP economics matrix: ${fixture.id}`, () => {
  const result = summarize({ tool: "bash", output: fixture.output, args,
    metadata: fixture.metadata ?? { exit: fixture.exit, truncated: false } });
  assert.equal(result.status, fixture.expected, fixture.id);
  const shown = result.status === "unchanged" ? fixture.output : result.replacement + receipt;
  assert.equal(result.inputBytes, utf8Bytes(fixture.output));
  assert.equal(result.outputBytes, utf8Bytes(shown));
  if (fixture.id === "pinned") {
    assert.equal(createHash("sha256").update(shown).digest("hex"),
      "4c590a20881ca871fc798547801eec593c79a50acb97d726da6faf33ed9f254b");
    assert.equal(result.reason, "shell_tap_low_benefit");
  }
  if (result.status === "unchanged") assert.equal(shown, fixture.output);
  else {
    for (const failure of fixture.failureBlocks ?? []) assert.ok(result.replacement.includes(failure), `${fixture.id}: literal failure`);
    if (fixture.footer) assert.ok(result.replacement.endsWith(fixture.footer), `${fixture.id}: exact footer`);
    if (fixture.exit === 1) {
      assert.equal(result.reason, "shell_tap_successes");
      assert.ok(result.inputBytes - result.outputBytes >= 1024);
      assert.ok((result.inputBytes - result.outputBytes) * 10 >= result.inputBytes);
      if (fixture.omitted) assert.equal(result.replacement, fixture.omitted, "eligible presentation is unchanged from the old parser");
    }
  }
  if (fixture.id === "noisy-mixed-1000") {
    assert.equal(result.status, "summarized", "a blanket bypass must fail");
    assert.ok((result.inputBytes - result.outputBytes) / result.inputBytes > 0.9);
    assert.equal(shown, fixture.omitted + receipt, "large-suite display is the existing rendering byte for byte");
  }
});

// Deliberately synthetic valid durations control single-byte boundaries. This is
// an admission test, not a timing benchmark or evidence of model token savings.
function boundary(saved: number, inputBytes?: number, stem = "boundary ledger") {
  const base = makeTapReport({ count: 3, failures: [2], stem });
  const baselineSaved = utf8Bytes(base.output) - utf8Bytes(base.omitted + receipt);
  assert.ok(saved >= baselineSaved);
  const firstPassDurationPadding = "2".repeat(saved - baselineSaved);
  const resized = makeTapReport({ count: 3, failures: [2], stem, firstPassDurationPadding });
  const padding = inputBytes === undefined ? 0 : inputBytes - utf8Bytes(resized.output);
  assert.ok(padding >= 0);
  const fixture = makeTapReport({ count: 3, failures: [2], stem, firstPassDurationPadding, diagnosticPadding: "x".repeat(padding) });
  assert.equal(utf8Bytes(fixture.output) - utf8Bytes(fixture.omitted + receipt), saved);
  if (inputBytes !== undefined) assert.equal(utf8Bytes(fixture.output), inputBytes);
  return fixture;
}

test("TAP requires 1024 net displayed bytes including the real recovery suffix", () => {
  for (const [saved, expected] of [[1000, "unchanged"], [1023, "unchanged"], [1024, "summarized"], [1025, "summarized"]] as const) {
    const fixture = boundary(saved);
    const result = summarize({ tool: "bash", output: fixture.output, args, metadata });
    assert.equal(result.status, expected, `net bytes saved ${saved}`);
    if (saved === 1000) assert.ok(utf8Bytes(fixture.output) - utf8Bytes(fixture.omitted) >= 1024,
      "excluding the receipt would incorrectly admit this report");
  }
});

test("TAP requires ten percent net bytes, with exact boundary and UTF-8 accounting", () => {
  for (const stem of ["boundary ledger", "créneau 雪 🧭"]) {
    for (const [inputBytes, expected] of [[10239, "summarized"], [10240, "summarized"], [10241, "unchanged"]] as const) {
      const fixture = boundary(1024, inputBytes, stem);
      assert.ok(summarizeFailedTap(fixture.output), "the boundary report has supported complete grammar");
      const result = summarize({ tool: "bash", output: fixture.output, args, metadata });
      assert.equal(result.status, expected, `${stem}: ${inputBytes} UTF-8 bytes`);
      if (stem.includes("🧭")) assert.notEqual(fixture.output.length, inputBytes, "UTF-16 units differ from the byte budget");
    }
  }
});

test("low-benefit TAP keeps the normal original path with no store call or fabricated receipt", async () => {
  const samples = [pinned, boundary(1023).output, boundary(1024, 10241).output];
  for (const original of samples) {
    let stores = 0;
    const output = { title: "host-owned", output: original, metadata };
    const input = { tool: "bash", args };
    await createAfterHook({}, { raw: { put: async () => { stores++; throw new Error("must not store unchanged output"); } } })(input, output);
    assert.equal(output.output, original);
    assert.equal(stores, 0);
    assert.equal(input.args, args);
    assert.equal(output.metadata, metadata);
    assert.equal(output.title, "host-owned");
    assert.ok(!output.output.includes("[full output: hugr-lean recall"));
  }
});

test("eligible TAP preserves original on storage failure, disabled raw and lossless mode", async () => {
  const original = makeTapReport({ count: 80, failures: [3, 75] }).output;
  for (const options of [{}, { raw: false as const }, { mode: "lossless" as const }]) {
    let stores = 0;
    const output = { output: original, metadata };
    await createAfterHook(options, { raw: { put: async () => { stores++; throw new Error("unavailable"); } } })(
      { tool: "bash", args }, output);
    assert.equal(output.output, original);
    assert.equal(stores, Object.keys(options).length ? 0 : 1);
  }
});

test("eligible LF and CRLF Unicode summaries recover exact full, range and literal source from real storage", async () => {
  const directory = await mkdtemp(join(tmpdir(), "lean-tap-economics-"));
  try {
    for (const newline of ["\n", "\r\n"]) {
      const fixture = makeTapReport({ count: 80, failures: [17, 59], stem: "créneau 雪 🧭", newline });
      const storeDirectory = join(directory, newline.length === 1 ? "lf" : "crlf");
      const store = new RawStore({ directory: storeDirectory });
      const output = { output: fixture.output, metadata };
      await createAfterHook({}, { raw: store })({ tool: "bash", args }, output);
      const id = /\n\[full output: hugr-lean recall ([a-f0-9]{32})\]$/.exec(output.output)?.[1];
      assert.ok(id, "a stored summary has its own receipt");
      assert.equal((await readdir(storeDirectory)).filter(file => file.endsWith(".json")).length, 1);
      const tool = createRecallTool(store);
      const restored = await tool.execute({ id });
      assert.ok(Buffer.from(restored).equals(Buffer.from(fixture.output)), "byte-exact full recovery");
      assert.equal(await tool.execute({ id, lines: "2-7" }), fixture.output.split("\n").slice(1, 7).join("\n"));
      const literal = `ok 1 - créneau 雪 🧭 1`;
      const found = JSON.parse(await tool.execute({ id, find: literal })) as RecallFindResult;
      const rows = fixture.output.match(/[^\n]*\n|[^\n]+$/g)!;
      assert.equal(found.status, "complete"); assert.equal(found.truncated, false);
      assert.equal(found.matchedLines, 1); assert.equal(found.returnedMatchedLines, 1);
      assert.deepEqual(found.ranges, [{ startLine: 1, endLine: 5, text: rows.slice(0, 5).join("") }]);
      assert.ok(!output.output.includes(literal), "recovery actually visits omitted success content");
      await store.purge();
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("an independent Unicode CRLF mix distinguishes admission from blanket bypass", () => {
  for(const count of [3,137]){
    const f=makeTapReport({count,failures:[2],stem:"nouvelle Ω 範囲 🧭",newline:"\r\n"});
    const result=summarize({tool:"bash",output:f.output,args,
      metadata:{exit:1,truncated:false}});
    if(count===3) assert.equal(result.status,"unchanged");
    else{
      assert.equal(result.status,"summarized");
      if(result.status==="summarized"){
        const net=Buffer.byteLength(f.output)-Buffer.byteLength(result.replacement+receipt);
        assert.ok(net>=1024 && net*10>=Buffer.byteLength(f.output));
        assert.ok(result.replacement.includes("not ok 2 - "));
      }
    }
  }
});
