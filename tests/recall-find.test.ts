import assert from "node:assert/strict";
import { test } from "node:test";
import { recallFind, recallLines, type RecallFindResult } from "../src/raw/index.js";
import { createRecallTool } from "../src/opencode/index.js";

function search(text: string, find: string): RecallFindResult {
  const output = recallFind(text, find);
  assert.ok(Buffer.byteLength(output, "utf8") <= 8192, "serialized JSON must stay within its byte budget");
  return JSON.parse(output) as RecallFindResult;
}

test("literal recall merges contextual ranges while preserving CRLF, Unicode and repeated matches", () => {
  const original = "preamble\r\nkeep two\r\nkeep one\r\n[x].* [x].* café\t\ud800\r\nmiddle\r\n[x].* detail\r\nafter one\r\nafter two\r\nprivate tail\r\nlast";
  assert.deepEqual(search(original, "[x].*"), {
    status: "complete", totalLines: 10, matchedLines: 2, returnedMatchedLines: 2, contextLines: 2,
    ranges: [{ startLine: 2, endLine: 8,
      text: "keep two\r\nkeep one\r\n[x].* [x].* café\t\ud800\r\nmiddle\r\n[x].* detail\r\nafter one\r\nafter two\r\n" }],
    truncated: false, limit: "none",
  });
});

test("literal recall does not interpret regexes, fold case or trim query spaces", () => {
  const original = "a.b\naxb\nA.B\n a.b \n";
  assert.equal(search(original, "a.b").matchedLines, 2);
  assert.equal(search(original, " a.b ").matchedLines, 1);
  assert.equal(search(original, "A.B").matchedLines, 1);
  assert.equal(search(original, ".*").status, "no_match");
  assert.equal(search("--lines is literal\n", "--lines").matchedLines, 1);
  assert.equal(search("space here\n", " ").matchedLines, 1);
});

test("literal recall reports no match explicitly and counts only actual source rows", () => {
  for (const [original, totalLines] of [["", 0], ["\n", 1], ["one\n", 1], ["one\n\n", 2], ["one\nlast", 2]] as const) {
    assert.deepEqual(search(original, "missing"), {
      status: "no_match", totalLines, matchedLines: 0, returnedMatchedLines: 0, contextLines: 2,
      ranges: [], truncated: false, limit: "none",
    });
  }
  assert.deepEqual(search("before\r\nlast 😀", "😀").ranges,
    [{ startLine: 1, endLine: 2, text: "before\r\nlast 😀" }]);
});

test("literal recall keeps separate windows and merges adjacent source ranges without invented text", () => {
  const original = Array.from({ length: 20 }, (_, i) => `${i + 1}${[4, 9, 16].includes(i) ? " hit" : ""}\n`).join("");
  const result = search(original, "hit");
  assert.deepEqual(result.ranges, [
    { startLine: 3, endLine: 12, text: "3\n4\n5 hit\n6\n7\n8\n9\n10 hit\n11\n12\n" },
    { startLine: 15, endLine: 19, text: "15\n16\n17 hit\n18\n19\n" },
  ]);
  assert.equal(result.matchedLines, 3);
  assert.equal(result.returnedMatchedLines, 3);
  assert.equal(result.truncated, false);
});

test("literal recall caps at ten ranges but counts all matching lines", () => {
  const original = Array.from({ length: 80 }, (_, i) => `${i + 1}${i >= 4 && (i - 4) % 7 === 0 ? " hit" : ""}\n`).join("");
  const result = search(original, "hit");
  assert.equal(result.status, "truncated");
  assert.equal(result.limit, "ranges");
  assert.equal(result.truncated, true);
  assert.equal(result.ranges.length, 10);
  assert.equal(result.matchedLines, 11);
  assert.equal(result.returnedMatchedLines, 10);
  assert.deepEqual(result.ranges.at(-1), { startLine: 66, endLine: 70, text: "66\n67\n68 hit\n69\n70\n" });
});

test("literal recall bounds the final escaped UTF-8 JSON without slicing a source row", () => {
  const rows = Array.from({ length: 100 }, (_, i) => `hit ${i} ${'"\\\0😀'.repeat(30)}\r\n`);
  const original = rows.join("");
  const result = search(original, "hit");
  assert.equal(result.status, "truncated");
  assert.equal(result.limit, "bytes");
  assert.equal(result.truncated, true);
  assert.equal(result.matchedLines, 100);
  assert.equal(result.ranges.length, 1);
  const range = result.ranges[0]!;
  assert.equal(range.startLine, 1);
  assert.ok(range.endLine >= 3 && range.endLine < 100);
  assert.equal(range.text, rows.slice(0, range.endLine).join(""));
  assert.equal(result.returnedMatchedLines, range.endLine, "context may include matching lines not yet used to expand the window");
});

test("literal recall marks an oversized first window instead of claiming no matches or cutting it", () => {
  for (const original of ["hit " + "x".repeat(8192), "hit " + "\0".repeat(2000), "x".repeat(9000) + "\nhit\n"]) {
    const result = search(original, "hit");
    assert.equal(result.status, "oversized");
    assert.equal(result.limit, "bytes");
    assert.equal(result.truncated, true);
    assert.equal(result.matchedLines, 1);
    assert.equal(result.returnedMatchedLines, 0);
    assert.deepEqual(result.ranges, []);
  }
  const fits = search("hit " + "x".repeat(7800), "hit");
  assert.equal(fits.status, "complete");
  assert.equal(fits.ranges[0]!.text.length, 7804);
});

test("literal recall rejects empty, multiline, non-string and oversized UTF-8 queries", () => {
  for (const find of ["", "a\nb", "a\rb", "x".repeat(257), "😀".repeat(65)]) {
    assert.throws(() => recallFind("content", find), RangeError);
  }
  for (const find of [undefined, null, 1, {}]) assert.throws(() => recallFind("content", find as never), TypeError);
  assert.throws(() => recallFind(null as never, "content"), TypeError);
  const query = "😀".repeat(64);
  assert.equal(search(query + "\n", query).matchedLines, 1);
});

test("explicit recall tool adds find while preserving original, ranges and unavailable behavior", async () => {
  const original = "\ufefffirst\r\nlookup exact café\r\n\0third\nlast \ud800";
  const calls: string[] = [];
  const tool = createRecallTool({ get: async id => { calls.push(id); return id === "a".repeat(32) ? original : undefined; } });
  const id = "a".repeat(32);
  assert.equal(await tool.execute({ id }), original);
  assert.equal(await tool.execute({ id, lines: "" }), original);
  assert.equal(await tool.execute({ id, lines: "2-3" }), "lookup exact café\r\n\0third");
  assert.equal(await tool.execute({ id: ` ${id} `, find: "lookup" }), recallFind(original, "lookup"));
  assert.equal(JSON.parse(await tool.execute({ id, find: "absent" })).status, "no_match");
  assert.match(await tool.execute({ id: "b".repeat(32), find: "lookup" }), /^unavailable:/);
  assert.deepEqual(calls.slice(0, 5), [id, id, id, id, id]);
  const before = calls.length;
  for (const args of [{ id, find: "lookup", lines: "" }, { id, find: "lookup", lines: "2" }, { id, find: 1 }]) {
    await assert.rejects(tool.execute(args));
  }
  assert.equal(calls.length, before, "mode/type errors must not read a record");
  assert.equal(tool.args.find.type, "string");
  assert.match(tool.description, /8192 bytes/);
  assert.equal(recallLines(original), original);
});

test("literal recall does not mask record access failures", async () => {
  const error = new Error("Raw record must be owned by the current user with mode 0600");
  const tool = createRecallTool({ get: async () => { throw error; } });
  await assert.rejects(tool.execute({ id: "a".repeat(32), find: "lookup" }), observed => observed === error);
});
