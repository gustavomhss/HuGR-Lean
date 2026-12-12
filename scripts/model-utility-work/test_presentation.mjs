/** Run against an installed artifact: HUGR_WORK_PACKAGE_DIR=/.../node_modules/hugr-lean node --test this-file. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { createPresenter } from "./presentation.mjs";

const packageDir = process.env.HUGR_WORK_PACKAGE_DIR;
assert.ok(packageDir, "HUGR_WORK_PACKAGE_DIR must point to the installed artifact, not the repair checkout");
const script = fileURLToPath(new URL("presentation.mjs", import.meta.url));
const describe = text => ({ sha256: createHash("sha256").update(text, "utf8").digest("hex"), bytes: Buffer.byteLength(text) });
const metadata = { exit: 0, truncated: false, completeness: "complete", signal: null };
const request = (arm, streams, patch = {}) => ({ op: "present", arm, tool: "bash", args: { command: "make test" }, metadata, streams, ...patch });
async function setup(t) {
  const rawDir = await mkdtemp(join(tmpdir(), "hugr-work-presentation-"));
  t.after(() => rm(rawDir, { recursive: true, force: true }));
  return { rawDir, present: await createPresenter({ packageDir, rawDir }) };
}
function cli(rawDir, input, extra = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, "--package-dir", packageDir, "--raw-dir", rawDir, ...extra], { stdio: ["pipe", "pipe", "pipe"] });
    const stdout = [], stderr = [];
    child.stdout.on("data", chunk => stdout.push(chunk));
    child.stderr.on("data", chunk => stderr.push(chunk));
    child.once("error", reject);
    child.once("close", code => resolve({ code, stdout: Buffer.concat(stdout).toString("utf8"), stderr: Buffer.concat(stderr).toString("utf8") }));
    child.stdin.end(input);
  });
}

test("native channels and execution facts stay exact, with common real raw capture and public recall", async t => {
  const { present } = await setup(t);
  const stdout = "\x1b[32mhello\x1b[0m café 🔥\r\nsecond\u0000\nthird \ud800\n", stderr = "separate stderr\r\n";
  const source = request("native", { stdout, stderr }, { metadata: { exit: 2, truncated: true, completeness: "truncated", signal: null, elapsedMs: 31 } });
  const snapshot = structuredClone(source), result = await present(source);
  assert.deepEqual(source, snapshot);
  assert.deepEqual(result.args, source.args);
  assert.deepEqual(result.metadata, source.metadata);
  assert.deepEqual(result.receiptIds, []);
  for (const [channel, text] of Object.entries(source.streams)) {
    const value = result.streams[channel];
    assert.equal(value.text, text);
    assert.equal(value.changed, false);
    assert.deepEqual(value.view, describe(text));
    assert.deepEqual(value.raw, { id: value.raw.id, ...describe(text) });
    assert.match(value.raw.id, /^[a-f0-9]{32}$/);
    const recalled = await present({ op: "recall", id: value.raw.id });
    assert.equal(recalled.available, true);
    assert.equal(recalled.text, text);
    assert.ok(Buffer.from(recalled.text).equals(Buffer.from(text)));
    assert.deepEqual(recalled.raw, value.raw);
    assert.deepEqual(recalled.view, value.view);
  }
  assert.notEqual(result.streams.stdout.raw.id, result.streams.stderr.raw.id);
  const id = result.streams.stdout.raw.id;
  const lines = await present({ op: "recall", id, lines: "2-3" });
  assert.equal(lines.text, stdout.split("\n").slice(1, 3).join("\n"));
  const found = await present({ op: "recall", id, find: "café" });
  const search = JSON.parse(found.text);
  assert.equal(search.status, "complete");
  assert.equal(search.ranges[0].startLine, 1);
  assert.equal(search.ranges[0].text, stdout.split("\n").slice(0, 3).join("\n") + "\n");
});

test("installed default pipeline preserves the full compiler profile and verifies its own receipt", async t => {
  const { present } = await setup(t);
  const projects = Array.from({ length: 50 }, (_, index) => `refs/package_${index}/tsconfig.json`), stamp = "3:54:26 PM - ";
  const header = `${stamp}Projects in this build: \n${[...projects, "refs/tsconfig.json"].map(path => `    * ${path}\n`).join("")}\n`;
  const events = projects.flatMap(path => [`Project '${path}' is being forcibly rebuilt`, `Building project '${path}'...`]);
  const original = header + events.map(event => `${stamp}${event}\n\n`).join("");
  const expected = header + events.map(event => `${event}\n\n`).join("");
  const source = request("lean", { stdout: original, stderr: "" }, { args: { command: "tsc -b refs --verbose --pretty false --force" } });
  const result = await present(source), value = result.streams.stdout;
  assert.deepEqual(result.metadata, source.metadata);
  assert.equal(result.receiptIds.length, 1);
  const id = result.receiptIds[0];
  assert.notEqual(id, value.raw.id, "common instrumentation and package receipt stay distinct real records");
  assert.equal(value.text, expected + `\n[full output: hugr-lean recall ${id}]`);
  assert.equal(value.changed, true);
  assert.ok(value.view.bytes < value.raw.bytes);
  for (const rawId of [value.raw.id, id]) {
    const recalled = await present({ op: "recall", id: rawId });
    assert.equal(recalled.text, original);
    assert.equal(recalled.raw.sha256, value.raw.sha256);
  }
  assert.equal(result.streams.stderr.text, "");
});

test("read presentation uses existing defaults and both common and package IDs recall the exact capture", async t => {
  const { present } = await setup(t);
  const body = Array.from({ length: 350 }, (_, index) => `${index + 1}: const value_${index} = "${"payload ".repeat(8)}";`).join("\n");
  const original = `<path>/work/module.ts</path>\n<type>file</type>\n<content>\n${body}\n(End of file - total 350 lines)\n</content>`;
  const source = request("lean", { output: original }, { tool: "read", args: { filePath: "/work/module.ts", offset: 1, limit: 350 } });
  const result = await present(source), value = result.streams.output;
  assert.equal(value.changed, true);
  assert.equal(result.receiptIds.length, 1);
  assert.deepEqual(result.args, source.args);
  assert.deepEqual(value.view, describe(value.text));
  for (const id of [value.raw.id, ...result.receiptIds]) assert.equal((await present({ op: "recall", id })).text, original);
});

test("an original literal receipt is not mistaken for a new package storage claim", async t => {
  const { present } = await setup(t), literal = "0".repeat(32);
  const body = Array.from({ length: 20 }, (_, index) => `${index + 1}: source row ${index}`).join("\n");
  const original = `<path>/work/a.txt</path>\n<type>file</type>\n<content>\n${body}\n(End of file - total 20 lines)\n</content>\n[full output: hugr-lean recall ${literal}]`;
  const result = await present(request("lean", { output: original }, { tool: "read", args: { filePath: "/work/a.txt" } }));
  assert.equal(result.streams.output.changed, true);
  assert.ok(result.streams.output.text.endsWith(`[full output: hugr-lean recall ${literal}]`));
  assert.deepEqual(result.receiptIds, []);
  assert.equal((await present({ op: "recall", id: result.streams.output.raw.id })).text, original);
});

test("failed and incomplete captures retain actual facts and separate diagnostic streams", async t => {
  const { present } = await setup(t);
  const failure = "Error: expected 2, received 3\n    at test.js:8:4";
  const noise = Array.from({ length: 400 }, (_, index) => `step ${index}: ${"detail ".repeat(6)}`).join("\n");
  for (const facts of [
    { exit: 1, truncated: false, completeness: "complete", signal: null },
    { exit: null, truncated: true, completeness: "truncated", signal: "SIGTERM" },
  ]) {
    const streams = { stdout: noise, stderr: `${noise}\n${failure}\nfinished diagnostics\n${noise}` };
    for (const arm of ["native", "lean"]) {
      const result = await present(request(arm, streams, { metadata: facts }));
      assert.deepEqual(result.metadata, facts);
      assert.deepEqual(Object.keys(result.streams), ["stdout", "stderr"]);
      assert.ok(result.streams.stderr.text.includes(failure));
      for (const channel of ["stdout", "stderr"]) {
        assert.equal((await present({ op: "recall", id: result.streams[channel].raw.id })).text, streams[channel]);
      }
    }
  }
});

test("installed fallback preserves the complete real TAP failure capture and its original", async t => {
  const { present } = await setup(t);
  const original = await readFile(new URL("../../fixtures/summarize/node-tap-real-failure.txt", import.meta.url), "utf8");
  const source = request("lean", { stdout: original, stderr: "" }, {
    args: { command: "node --import tsx --test --test-reporter=tap tests/noise-editor-collision.test.ts" },
    metadata: { exit: 1, truncated: false, complete: true, signal: null },
  });
  const result = await present(source);
  assert.deepEqual(result.args, source.args);
  assert.deepEqual(result.metadata, source.metadata);
  assert.equal(result.streams.stdout.text, original);
  assert.equal(result.streams.stdout.changed, false);
  assert.equal(result.streams.stderr.text, "");
  const recalled = await present({ op: "recall", id: result.streams.stdout.raw.id });
  assert.equal(recalled.available, true);
  assert.equal(recalled.text, original);
  assert.equal(recalled.raw.sha256, describe(original).sha256);
});

test("strict requests reject extra fields and malformed streams before any capture is saved", async t => {
  const { present, rawDir } = await setup(t), valid = request("native", { stdout: "one", stderr: "two" });
  for (const invalid of [
    null, [], { ...valid, objective: "not accepted" }, { ...valid, rubric: {} }, { ...valid, arm: "other" },
    { ...valid, tool: "exec" }, { ...valid, args: [] }, { ...valid, metadata: null },
    { ...valid, streams: { stdout: "one" } }, { ...valid, streams: { stdout: "one", stderr: "two", combined: "invented order" } },
    { ...valid, streams: { stdout: 3, stderr: "two" } }, { ...valid, tool: "read" },
    { op: "recall", id: "0".repeat(32), lines: "", find: "one" },
    { op: "recall", id: "0".repeat(32), instructions: "not accepted" },
  ]) await assert.rejects(present(invalid), TypeError);
  assert.deepEqual(await readdir(rawDir), []);
});

test("unavailable and invalid recall use the installed raw contract", async t => {
  const { present } = await setup(t);
  const missing = await present({ op: "recall", id: "f".repeat(32) });
  assert.equal(missing.available, false);
  assert.equal(missing.raw, null);
  assert.match(missing.text, /^unavailable:/);
  assert.deepEqual(missing.view, describe(missing.text));
  await assert.rejects(present({ op: "recall", id: "../elsewhere" }), /Invalid raw identifier/);
});

test("CLI emits one JSON response, rejects malformed requests and does not hide storage failures", async t => {
  const { rawDir } = await setup(t), source = request("native", { stdout: "stdout\n", stderr: "stderr\n" });
  const good = await cli(rawDir, JSON.stringify(source));
  assert.equal(good.code, 0);
  assert.equal(good.stdout.trim().split("\n").length, 1);
  const result = JSON.parse(good.stdout);
  assert.equal(result.streams.stdout.text, source.streams.stdout);
  assert.deepEqual(result.metadata, source.metadata);
  const recalled = await cli(rawDir, JSON.stringify({ op: "recall", id: result.streams.stdout.raw.id }));
  assert.equal(recalled.code, 0);
  assert.equal(JSON.parse(recalled.stdout).text, source.streams.stdout);
  const [prefix, suffix] = JSON.stringify(source).split("stdout\\n");
  const invalidUtf8 = Buffer.concat([Buffer.from(prefix), Buffer.from([0xff]), Buffer.from(suffix)]);
  for (const [input, extra] of [["{", []], [JSON.stringify({ ...source, question: "not accepted" }), []],
    [JSON.stringify(source), ["--extra", "value"]], [invalidUtf8, []]]) {
    const failed = await cli(rawDir, input, extra);
    assert.equal(failed.code, 1);
    assert.equal(failed.stdout.trim().split("\n").length, 1);
    assert.ok(JSON.parse(failed.stdout).error.message);
  }
  const blocked = join(rawDir, "file-not-directory");
  await writeFile(blocked, "occupied");
  const failed = await cli(blocked, JSON.stringify(source));
  assert.equal(failed.code, 1);
  assert.ok(JSON.parse(failed.stdout).error.message);
});
