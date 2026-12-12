import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { RawStore } from "../src/raw/index.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const cli = fileURLToPath(new URL("../src/cli/index.ts", import.meta.url));

async function sandbox(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), "lean-recall-find-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const run = (args: string[]) => spawnSync(process.execPath, ["--import", "tsx", cli, "recall", ...args], {
    cwd: root, env: { ...process.env, HOME: directory, USERPROFILE: directory }, timeout: 15_000,
  });
  return { directory, run };
}

function exact(run: ReturnType<typeof spawnSync>, output: string) {
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr?.toString());
  assert.deepEqual(run.stderr, Buffer.alloc(0));
  assert.deepEqual(run.stdout, Buffer.from(output));
}

test("CLI find uses the authorized raw record and keeps original/range/namespace recall exact", async t => {
  const { directory, run } = await sandbox(t);
  const raw = join(directory, "raw space");
  const original = "\ufefffirst\r\n--flag [x].* café\r\nthird\t😀\nlast\0";
  const id = await new RawStore({ directory: raw }).put(original);
  exact(run([id, "--directory", raw]), original);
  exact(run([id, "--lines", "2-3", "--directory", raw]), "--flag [x].* café\r\nthird\t😀");
  for (const receipt of [id, `gh-actions:${id}`]) {
    for (const find of ["[x].*", "--flag"]) {
      const result = run([receipt, "--find", find, "--directory", raw]);
      assert.equal(result.status, 0, result.stderr?.toString());
      assert.equal(result.stderr?.length, 0);
      assert.ok(result.stdout!.length <= 8192);
      assert.equal(result.stdout!.at(-1), 125, "JSON is complete without an extra newline");
      assert.deepEqual(JSON.parse(result.stdout!.toString()), {
        status: "complete", totalLines: 4, matchedLines: 1, returnedMatchedLines: 1, contextLines: 2,
        ranges: [{ startLine: 1, endLine: 4, text: original }], truncated: false, limit: "none",
      });
    }
  }
  const absent = run([id, "--find", "not present", "--directory", raw]);
  assert.equal(absent.status, 0);
  assert.equal(JSON.parse(absent.stdout!.toString()).status, "no_match");
  assert.equal(await new RawStore({ directory: raw }).get(id), original);
});

test("CLI find rejects incompatible and malformed options without creating a raw directory", async t => {
  const { directory, run } = await sandbox(t);
  const id = "a".repeat(32);
  for (const args of [[id, "--find", "x", "--lines", "1"], [id, "--find", "x", "--find", "y"],
    [id, "--find"], [id, "--find", ""], [id, "--find", "x", "--unknown"], ["../escape", "--find", "x"]]) {
    const result = run(args);
    assert.equal(result.status, 1, JSON.stringify(args));
    assert.equal(result.stdout?.length, 0);
    assert.ok(result.stderr!.length > 0);
  }
  assert.deepEqual(await readdir(directory), []);
});

test("CLI find retains unavailable status and rejects invalid query content", async t => {
  const { directory, run } = await sandbox(t);
  const raw = join(directory, "raw");
  const id = await new RawStore({ directory: raw }).put("retained evidence\n");
  for (const find of ["one\ntwo", "one\rtwo", "😀".repeat(65)]) {
    const result = run([id, "--find", find, "--directory", raw]);
    assert.equal(result.status, 1);
    assert.equal(result.stdout?.length, 0);
    assert.match(result.stderr!.toString(), /find must be one nonempty line/);
  }
  const missing = run(["b".repeat(32), "--find", "evidence", "--directory", raw]);
  assert.equal(missing.status, 2);
  assert.equal(missing.stdout?.length, 0);
  assert.equal(missing.stderr!.toString(), "unavailable\n");
  const file = join(raw, `${id}.json`), record = JSON.parse(await readFile(file, "utf8"));
  record.createdAt = Date.now() - 1000;
  record.expiresAt = Date.now() - 1;
  await writeFile(file, JSON.stringify(record));
  const expired = run([id, "--find", "evidence", "--directory", raw]);
  assert.equal(expired.status, 2);
  assert.equal(expired.stdout?.length, 0);
  assert.equal(expired.stderr!.toString(), "unavailable\n");
});

test("CLI find preserves POSIX record permission refusal", { skip: process.platform === "win32" }, async t => {
  const { directory, run } = await sandbox(t);
  const raw = join(directory, "raw"), id = await new RawStore({ directory: raw }).put("private evidence\n");
  const file = join(raw, `${id}.json`), before = await readFile(file);
  await chmod(file, 0o644);
  const result = run([id, "--find", "evidence", "--directory", raw]);
  assert.equal(result.status, 1);
  assert.equal(result.stdout?.length, 0);
  assert.match(result.stderr!.toString(), /0600/);
  assert.deepEqual(await readFile(file), before);
});
