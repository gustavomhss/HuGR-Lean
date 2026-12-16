import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createRecallTool } from "../src/opencode/index.js";
import { RawStore, recallFind } from "../src/raw/index.js";
import { recallQuery } from "../src/raw/recall-query.js";

const original = [
  "TAP version 13", "# Subtest: checkout [.*]", "ok 1 - checkout [.*]", "  ---", "  duration_ms: 12.5", "  ...",
  "not ok 2 - refund", "  ---", "  duration_ms: 8.5", "  ...", "✔ checkout café (12.5ms)",
  "✖ broken (4ms)", "--- PASS: TestCheckout (0.03s)", "test rust::checkout ... FAILED",
  "error: timeout", "\x1b[31mTypeError: café🔥\x1b[0m", "ℹ fail 0", "ok 3 - handles error: correctly", "duration_ms: 900",
].join("\r\n");

function query(options: Record<string, unknown>, text = original) {
  const value = recallQuery(options)(text);
  assert.ok(Buffer.byteLength(value) <= 8192);
  const result = JSON.parse(value);
  assert.ok(result.ranges.length <= 10);
  const rows = text.match(/[^\n]*\n|[^\n]+$/gu) ?? [];
  for (const range of result.ranges) assert.equal(range.text, rows.slice(range.startLine - 1, range.endLine).join(""));
  return result;
}

test("test names are literal, case sensitive and separate from comments and diagnostics", () => {
  assert.equal(query({ test: "checkout", context: 0 }).matchedLines, 3);
  assert.equal(query({ test: "checkout [.*]" }).matchedLines, 1);
  assert.equal(query({ test: "missing" }).status, "no_match");
  assert.equal(query({ test: "timeout" }).status, "no_match");
  assert.equal(query({ test: "TestCheckout" }).ranges[0].startLine, 11);
  assert.equal(query({ errors: true, context: 0 }).matchedLines, 5);
  assert.equal(query({ errors: true }, "ok 1 - raises error: invalid\n# Subtest: error: invalid\n0 errors\n").status, "no_match");
  assert.equal(query({ errors: true, context: 0 }, "file.ts:3:2 - error TS123: oops\nFAIL a\npanic: x").matchedLines, 3);
});

test("ranked timings keep source order on ties and omit totals and untimed tests", () => {
  const result = query({ slowest: 3 });
  assert.equal(result.timedTests, 5);
  assert.deepEqual(result.ranges.map((x: { startLine: number; durationMs: number }) =>
    [x.startLine, x.durationMs]), [[13, 30], [3, 12.5], [11, 12.5]]);
  assert.equal(query({ slowest: 2 }, "duration_ms: 500\nok 1 - no timing\n  ---\n  duration_ms: bad").status, "no_match");
  const adjacent = query({ slowest: 2 }, "✔ one (1ms)\n✔ two (2ms)");
  assert.deepEqual(adjacent.ranges.map((r: { text: string }) => r.text), ["✔ two (2ms)", "✔ one (1ms)\n"]);
});

test("Node spec failure recap is diagnostic evidence, not another timed execution", () => {
  const report = ["✔ refund (3ms)", "✖ refund (16ms)", "ℹ tests 2", "ℹ fail 1", "ℹ duration_ms 71",
    "", "✖ failing tests:", "", "test at example.cjs:1:82", "✖ refund (16ms)", "  Error: refund failed"].join("\r\n");
  const byName = query({ test: "refund", context: 0 }, report);
  assert.equal(byName.matchedLines, 2);
  const times = query({ slowest: 5 }, report);
  assert.equal(times.timedTests, 2);
  assert.deepEqual(times.ranges.map((r: { startLine: number }) => r.startLine), [2, 1]);
  const diagnostics = query({ errors: true, context: 0 }, report);
  assert.ok(diagnostics.ranges.some((r: { text: string }) => r.text.includes("Error: refund failed")));
  assert.equal(recallQuery({})(report), report);
});

test("around and literal context preserve source rows and obey both limits", () => {
  assert.equal(query({ around: 1, context: 0 }).ranges[0].text, "TAP version 13\r\n");
  assert.equal(query({ around: 19 }).ranges[0].endLine, 19);
  assert.equal(query({ around: 20 }).status, "no_match");
  assert.equal(query({ around: 2 }, "one\n").status, "no_match");
  assert.equal(query({ find: "timeout", context: 5 }).ranges[0].startLine, 10);
  assert.equal(recallQuery({ find: "timeout" })(original), recallFind(original, "timeout"));
  const sparse = query({ errors: true, context: 0 }, "error: bad\nok\n".repeat(11));
  assert.equal(sparse.status, "truncated");
  assert.equal(sparse.returnedMatchedLines, 10);
  assert.equal(sparse.matchedLines, 11);
  for (const selector of [{ test: "huge" }, { slowest: 1 }, { around: 1 }, { errors: true }]) {
    const result = query(selector, "✖ huge " + "🔥".repeat(2500) + " (5ms)");
    assert.equal(result.status, "oversized");
    assert.equal(result.limit, "bytes");
    assert.deepEqual(result.ranges, []);
  }
});

test("explicit tool validates selectors before reading, uses the same windows and retains exact recall", async () => {
  const id = "a".repeat(32);
  let reads = 0;
  const tool = createRecallTool({ get: async () => { reads++; return original; } });
  for (const options of [{ context: 1 }, { context: null, find: "a" }, { errors: false }, { errors: "true" },
    { around: 0 }, { around: 1.1 }, { around: "3" }, { around: 1, context: 101 }, { test: "" }, { test: "\na" },
    { test: "🔥".repeat(65) }, { test: "a", lines: "2" }, { slowest: 11 }, { slowest: 0 }, { errors: true, slowest: 1 },
    { slowest: 2, context: 1 }, { find: "x", errors: true }, { tests: "typo" }]) {
    await assert.rejects(tool.execute({ id, ...options }));
  }
  assert.equal(reads, 0);
  for (const options of [{ test: "checkout" }, { errors: true }, { slowest: 4 }, { around: 3 }, { find: "ok", context: 0 }]) {
    assert.equal(await tool.execute({ id, ...options }), recallQuery(options)(original));
  }
  assert.equal(await tool.execute({ id }), original);
});

const cli = fileURLToPath(new URL("../src/cli/index.ts", import.meta.url));
function run(home: string, args: string[], input = "", code = 0) {
  const result = spawnSync(process.execPath, ["--import", "tsx", cli, ...args], {
    cwd: fileURLToPath(new URL("..", import.meta.url)), input, encoding: "utf8", timeout: 30000,
    env: { ...process.env, HOME: home, USERPROFILE: home, HUGR_LEAN_RAW_TTL_HOURS: "72" },
  });
  assert.ifError(result.error);
  assert.equal(result.status, code, result.stderr);
  return result;
}

test("receipt identifies its own verified original and never changes failure or default streams", async t => {
  const home = await mkdtemp(join(tmpdir(), "lean-receipt-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const raw = "✔ checkout (2.443ms)\n✔ refund (0.047ms)\n";
  const summary = "ℹ tests 2\nℹ suites 0\nℹ pass 2\nℹ fail 0\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0\nℹ duration_ms 93.218\n";
  const input = raw + summary;
  const args = ["filter", "--command", "node --test demo.cjs", "--complete", "--exit-code", "0"];
  const receipt = run(home, [...args, "--receipt"], input);
  assert.equal(receipt.stdout, summary);
  const { id, recall } = JSON.parse(receipt.stderr);
  assert.match(id, /^[a-f0-9]{32}$/u);
  assert.equal(recall, "hugr-lean recall " + id);
  assert.ok(!receipt.stderr.includes("checkout"));
  const other = run(home, args, input.replace("checkout", "another test"));
  assert.equal(other.stderr, "");
  assert.equal(other.stdout, summary);
  assert.equal(JSON.parse(run(home, ["recall", id, "--test", "checkout", "--context", "0"]).stdout).ranges[0].text,
    "✔ checkout (2.443ms)\n");
  assert.equal(JSON.parse(run(home, ["recall", id, "--slowest", "1"]).stdout).ranges[0].durationMs, 2.443);
  assert.equal(run(home, ["recall", id]).stdout, input);
  for (const [flags, text] of [[[...args.slice(0, -1), "1"], input], [args, "unknown result\n"]] as const) {
    const unchanged = run(home, [...flags, "--receipt"], text);
    assert.equal(unchanged.stdout, text);
    assert.equal(unchanged.stderr, "");
  }
  const blocked = await mkdtemp(join(tmpdir(), "lean-blocked-"));
  t.after(() => rm(blocked, { recursive: true, force: true }));
  await writeFile(join(blocked, ".cache"), "blocked");
  const unavailable = run(blocked, [...args, "--receipt"], input);
  assert.equal(unavailable.stdout, input);
  assert.equal(unavailable.stderr, "");
});

test("diagnostics, CLI namespaces, unavailable IDs and invalid selectors", async t => {
  const home = await mkdtemp(join(tmpdir(), "lean-query-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const directory = join(home, "separate");
  const id = await new RawStore({ directory }).putVerified(original);
  const prefix = ["recall", "gh-actions:" + id, "--directory", directory];
  assert.equal(run(home, [...prefix, "--errors"]).stdout, recallQuery({ errors: true })(original));
  assert.equal(run(home, [...prefix, "--around", "3", "--context", "1"]).stdout, recallQuery({ around: 3, context: 1 })(original));
  assert.equal(run(home, [...prefix, "--find", "refund", "--context", "0"]).stdout, recallQuery({ find: "refund", context: 0 })(original));
  assert.equal(run(home, prefix).stdout, original);
  for (const bad of [["--around", "0"], ["--context", "1"], ["--errors", "--errors"], ["--test", "x", "--errors"],
    ["--slowest", "1e1"], ["--around", "1.5"], ["--slowest", "0"]]) assert.equal(run(home, [...prefix, ...bad], "", 1).stdout, "");
  assert.equal(run(home, ["recall", id, "--test", "checkout"], "", 2).stderr, "unavailable\n");
  const info = JSON.parse(run(home, ["doctor", "--agent", "--json"]).stdout);
  assert.equal(info.recovery.list, "hugr-lean raw list");
  assert.match(info.recovery.query, /--slowest/);
  assert.ok(!JSON.stringify(info).includes(id));
  assert.match(run(home, ["doctor", "--agent"]).stdout, /filter --receipt/);
  assert.match(run(home, ["recall", "--help"]).stdout, /--around/);
});
