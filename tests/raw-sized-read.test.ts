import assert from "node:assert/strict";
import type { Stats } from "node:fs";
import fs, { appendFile, lstat, mkdtemp, readFile, readdir, realpath, rm, writeFile, type FileHandle } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { RawStore } from "../src/raw/index.js";

const exactText = "short reads\r\n🔥 café 漢字\u0000\ud800";
type Read = (buffer: Buffer, offset: number, length: number, position: number) => Promise<{ bytesRead: number; buffer: Buffer }>;
type Overrides = { read?: Read; stat?: () => Promise<Stats>; close?: () => Promise<void> };

async function fixture(t: TestContext) {
  const parent = await realpath(await mkdtemp(join(tmpdir(), "hugr-lean-sized-read-")));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const directory = join(parent, "raw");
  const id = await new RawStore({ directory }).put(exactText), path = join(directory, `${id}.json`);
  return { directory, id, path, bytes: await readFile(path) };
}

function intercept(t: TestContext, matches: (path: string) => boolean,
  configure: (handle: FileHandle, path: string) => Overrides) {
  const original = fs.open;
  const mock = t.mock.method(fs, "open", async (...args: Parameters<typeof fs.open>) => {
    const handle = await original(...args), path = String(args[0]);
    if (!matches(path)) return handle;
    const overrides = configure(handle, path);
    return new Proxy(handle, { get(target, key) {
      if (key in overrides) return Reflect.get(overrides, key);
      const value = Reflect.get(target, key, target);
      return typeof value === "function" ? value.bind(target) : value;
    } });
  });
  syncBuiltinESMExports();
  const restore = () => { mock.mock.restore();syncBuiltinESMExports(); };
  t.after(restore);
  return restore;
}

async function unchanged(directory: string, path: string, bytes: Buffer) {
  assert.deepEqual(await readFile(path), bytes);
  assert.deepEqual(await readdir(directory), [path.slice(directory.length + 1)]);
}

test("sized read joins short chunks and validates actual EOF before parsing", async (t) => {
  const { directory, id, path, bytes } = await fixture(t);
  const returned: number[] = [], positions: number[] = [];
  let stats = 0, closes = 0;
  intercept(t, (candidate) => candidate === path, (handle) => ({
    stat: async () => { stats++;return handle.stat(); },
    read: async (buffer, offset, length, position) => {
      assert.equal(buffer.length, bytes.length + 1, "the buffer has one bounded growth witness");
      assert.equal(offset, position);
      positions.push(position);
      // Three-byte chunks deliberately split both multibyte UTF-8 and JSON escapes.
      const result = await handle.read(buffer, offset, Math.min(length, 3), position);
      returned.push(result.bytesRead);
      return result;
    },
    close: async () => { closes++;await handle.close(); },
  }));
  assert.equal(await new RawStore({ directory }).get(id), exactText);
  assert.equal(stats, 1);
  assert.equal(closes, 1);
  assert.ok(returned.length > 3);
  assert.equal(returned.at(-1), 0, "a short positive read is not EOF");
  assert.equal(returned.reduce((sum, count) => sum + count, 0), bytes.length);
  assert.equal(positions.at(-1), bytes.length);
  await unchanged(directory, path, bytes);
});

test("sized read refuses an oversized descriptor before allocation or disk reads", async (t) => {
  const { directory, id, path, bytes } = await fixture(t);
  const oversized = 0x8000_0000, allocate = Buffer.allocUnsafe;
  let allocations = 0, reads = 0, closes = 0;
  // The witness must never actually allocate a multi-gigabyte buffer, even in a mutant.
  t.mock.method(Buffer, "allocUnsafe", (size: number) => {
    if (size >= oversized) { allocations++;throw new Error("oversized allocation attempted"); }
    return allocate(size);
  });
  intercept(t, (candidate) => candidate === path, (handle) => ({
    stat: async () => Object.assign(await handle.stat(), { size: oversized }),
    read: async (buffer, offset, length, position) => { reads++;return handle.read(buffer, offset, length, position); },
    close: async () => { closes++;await handle.close(); },
  }));
  await assert.rejects(new RawStore({ directory, maxBytes: Number.MAX_SAFE_INTEGER }).get(id), /exceeds reader size limit/);
  assert.equal(allocations, 0);
  assert.equal(reads, 0);
  assert.equal(closes, 1);
  await unchanged(directory, path, bytes);
});

test("sized read rejects growth after an exact-size read before EOF", async (t) => {
  const { directory, id, path, bytes } = await fixture(t);
  let reads = 0, closes = 0;
  intercept(t, (candidate) => candidate === path, (handle) => ({
    read: async (buffer, offset, length, position) => {
      reads++;
      const result = await handle.read(buffer, offset, reads === 1 ? bytes.length : length, position);
      if (reads === 1) {
        assert.equal(result.bytesRead, bytes.length);
        // Whitespace keeps the extended file valid JSON; its changed size must still reject.
        await appendFile(path, " ");
      }
      return result;
    },
    close: async () => { closes++;await handle.close(); },
  }));
  await assert.rejects(new RawStore({ directory }).get(id), /changed size during access/);
  assert.equal(reads, 2, "the full-sized prefix cannot skip the next disk read");
  assert.equal(closes, 1);
  await unchanged(directory, path, Buffer.concat([bytes, Buffer.from(" ")]));
});

test("sized read rejects a valid shorter record after descriptor stat", async (t) => {
  const { directory, id, path, bytes } = await fixture(t);
  const changed = Buffer.from(JSON.stringify({ ...JSON.parse(bytes.toString("utf8")), text: "x" }));
  assert.ok(changed.length < bytes.length);
  let reads = 0, stats = 0, closes = 0;
  intercept(t, (candidate) => candidate === path, (handle) => ({
    stat: async () => {
      stats++;
      const stat = await handle.stat();
      await writeFile(path, changed);
      return stat;
    },
    read: async (buffer, offset, length, position) => { reads++;return handle.read(buffer, offset, length, position); },
    close: async () => { closes++;await handle.close(); },
  }));
  await assert.rejects(new RawStore({ directory }).get(id), /changed size during access/);
  assert.equal(stats, 1);
  assert.equal(reads, 2, "short data is followed by a real EOF observation");
  assert.equal(closes, 1);
  await unchanged(directory, path, changed);
});

for (const kind of ["empty", "invalid UTF-8"] as const) {
  test(`sized read preserves ${kind} rejection and stored evidence`, async (t) => {
    const { directory, id, path } = await fixture(t);
    const bytes = kind === "empty" ? Buffer.alloc(0) : Buffer.from([0x22, 0xff, 0x22]);
    await writeFile(path, bytes);
    let eof = false, closes = 0;
    intercept(t, (candidate) => candidate === path, (handle) => ({
      read: async (buffer, offset, length, position) => {
        const result = await handle.read(buffer, offset, length, position);
        eof ||= result.bytesRead === 0;
        return result;
      },
      close: async () => { closes++;await handle.close(); },
    }));
    await assert.rejects(new RawStore({ directory }).get(id), kind === "empty" ? SyntaxError : TypeError);
    assert.equal(eof, true);
    assert.equal(closes, 1);
    await unchanged(directory, path, bytes);
  });
}

test("sized read retains EOF-read and close errors after a complete valid prefix", async (t) => {
  const { directory, id, path, bytes } = await fixture(t);
  const readFailure = new Error("EOF observation failed"), closeFailure = new Error("record close failed");
  let reads = 0, closes = 0;
  intercept(t, (candidate) => candidate === path, (handle) => ({
    read: async (buffer, offset, length, position) => {
      if (++reads === 2) throw readFailure;
      const result = await handle.read(buffer, offset, length, position);
      assert.equal(result.bytesRead, bytes.length);
      return result;
    },
    close: async () => { closes++;await handle.close();throw closeFailure; },
  }));
  await assert.rejects(new RawStore({ directory }).get(id), (error) => {
    assert.ok(error instanceof AggregateError);
    assert.equal(error.message, "Raw read and close failed");
    assert.deepEqual(error.errors, [readFailure, closeFailure]);
    return true;
  });
  assert.equal(reads, 2);
  assert.equal(closes, 1);
  await unchanged(directory, path, bytes);
});

test("sized verified read failure preserves an unexpired eviction victim", async (t) => {
  const { directory, path, bytes } = await fixture(t);
  const store = new RawStore({ directory, maxBytes: bytes.length, evict: true });
  const originalLink = fs.link;
  let published = "", shrunk: Buffer | undefined, stats = 0;
  t.mock.method(fs, "link", async (...args: Parameters<typeof fs.link>) => {
    await originalLink(...args);
    published = String(args[1]);
  });
  intercept(t, (candidate) => candidate === published, (handle, candidate) => ({
    stat: async () => {
      stats++;
      const stat = await handle.stat();
      shrunk = Buffer.from(JSON.stringify({ ...JSON.parse((await readFile(candidate)).toString("utf8")), text: "x" }));
      assert.ok(shrunk.length < stat.size);
      await writeFile(candidate, shrunk);
      return stat;
    },
  }));
  await assert.rejects(store.putVerified(exactText), /changed size during access/);
  assert.equal(stats, 1, "the published record must reach descriptor validation");
  assert.ok(published && shrunk);
  assert.deepEqual(await readFile(path), bytes);
  assert.deepEqual(await readFile(published), shrunk);
  await assert.rejects(lstat(join(directory, ".lock")), { code: "ENOENT" });
  assert.equal((await readdir(directory)).length, 2, "both records remain after failed verification");
});
