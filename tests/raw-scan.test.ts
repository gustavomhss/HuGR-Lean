import assert from "node:assert/strict";
import type { Stats } from "node:fs";
import { lstat, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setImmediate as nextTurn } from "node:timers/promises";
import { test, type TestContext } from "node:test";
import { RawStore } from "../src/raw/index.js";

type Entry = { id: string; createdAt: number; expiresAt: number; bytes: number; stat: Stats };
type Owner = { pid: number; id: string; token: string; stat: Stats };
type Internals = {
  read: (root: string, id: string) => Promise<(Entry & { text: string }) | undefined>;
  removeLock: (root: string, rootStat: Stats, lockStat: Stats, owner: Owner) => Promise<boolean>;
  validated: Map<string, Entry>;
};
type RecordFixture = { id: string; text: string; createdAt: number; serialized: string };

// These test-only barriers wrap the original reader; production reads and cleanup are unchanged.
function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => { release = resolve; });
  return { promise, release };
}

function observe<T>(promise: Promise<T>) {
  let settled = false;
  const result = promise.then(
    (value) => { settled = true; return { status: "fulfilled", value } as const; },
    (reason: unknown) => { settled = true; return { status: "rejected", reason } as const; },
  );
  return { result, get settled() { return settled; } };
}

async function addRecords(directory: string, first: number, count: number, expired = false): Promise<RecordFixture[]> {
  const base = Date.now() - 60_000;
  const records = Array.from({ length: count }, (_, offset) => {
    const index = first + offset, id = index.toString(16).padStart(32, "0");
    const text = "row " + index + "\r\n🔥\ud800", createdAt = base + index % 3;
    const expiresAt = base + (expired ? 1_000 : 1_000_000);
    const serialized = JSON.stringify({ format: "hugr-lean/raw/2", id, createdAt, expiresAt, text });
    return { id, text, createdAt, serialized };
  });
  await Promise.all(records.map(({ id, serialized }) => writeFile(join(directory, id + ".json"), serialized, { mode: 0o600 })));
  return records;
}

async function fixture(t: TestContext, count: number, expired = false) {
  const parent = await mkdtemp(join(tmpdir(), "hugr-lean-raw-scan-"));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const directory = join(parent, "raw");
  await mkdir(directory, { mode: 0o700 });
  const records = await addRecords(directory, 0, count, expired);
  return { directory, records };
}

function expectedFiles(records: RecordFixture[]): Map<string, Buffer> {
  return new Map(records.map(({ id, serialized }) => [id + ".json", Buffer.from(serialized, "utf8")]));
}

async function assertFiles(directory: string, expected: Map<string, Buffer>): Promise<void> {
  assert.deepEqual((await readdir(directory)).sort(), [...expected.keys()].sort(), "no new record or lock remains");
  for (const [name, bytes] of expected) assert.deepEqual(await readFile(join(directory, name)), bytes, name);
}

test("scan overlaps at most four real reads and keeps chronological and ID order", { timeout: 10_000 }, async (t) => {
  const { directory, records } = await fixture(t, 12);
  const store = new RawStore({ directory }), internals = store as unknown as Internals;
  const original = internals.read, release = gate(), entered = gate();
  t.after(release.release);
  let active = 0, peak = 0, started = 0;
  t.mock.method(internals, "read", async (root: string, id: string) => {
    const ordinal = ++started;
    active++; peak = Math.max(peak, active);
    if (ordinal === 4) entered.release();
    try {
      if (ordinal <= 4) await release.promise;
      return await original.call(store, root, id);
    } finally { active--; }
  });
  const operation = observe(store.list());
  await entered.promise;
  await nextTurn();
  assert.equal(started, 4, "the next batch must not start while this batch is pending");
  assert.equal(active, 4);
  assert.equal(operation.settled, false);
  release.release();
  const result = await operation.result;
  if (result.status === "rejected") throw result.reason;
  assert.ok(peak > 1 && peak <= 4);
  assert.equal(active, 0);
  assert.equal(started, records.length);
  const expected = [0, 3, 6, 9, 1, 4, 7, 10, 2, 5, 8, 11].map((index) => records[index]!.id);
  assert.deepEqual(result.value.map(({ id }) => id), expected);
  for (const entry of result.value) {
    const record = records.find(({ id }) => id === entry.id)!;
    assert.equal(entry.createdAt, record.createdAt);
    assert.equal(entry.bytes, Buffer.byteLength(record.serialized, "utf8"));
  }
  await assertFiles(directory, expectedFiles(records));
});

test("a failed scan drains pending readers before lock cleanup and preserves failure identity", { timeout: 10_000 }, async (t) => {
  const { directory, records } = await fixture(t, 9);
  const store = new RawStore({ directory }), internals = store as unknown as Internals;
  const originalRead = internals.read, originalCleanup = internals.removeLock;
  const entered = gate(), failSecond = gate(), release = gate();
  t.after(() => { failSecond.release(); release.release(); });
  const nested = new AggregateError([new Error("close failure")], "nested cleanup failure");
  const firstFailure = new AggregateError([new Error("read failure"), nested], "first reader failure");
  const earlierCompletion = new Error("second reader rejects first");
  let started = 0, active = 0, cleanups = 0;
  t.mock.method(internals, "read", async (root: string, id: string) => {
    const ordinal = ++started;
    active++;
    if (ordinal === 4) entered.release();
    try {
      if (ordinal === 2) {
        await failSecond.promise;
        throw earlierCompletion;
      }
      await release.promise;
      const record = await originalRead.call(store, root, id);
      if (ordinal === 1) throw firstFailure;
      return record;
    } finally { active--; }
  });
  t.mock.method(internals, "removeLock", async (...args: Parameters<Internals["removeLock"]>) => {
    cleanups++;
    assert.equal(active, 0, "lock cleanup cannot begin while a reader is pending");
    return originalCleanup.apply(store, args);
  });
  const operation = observe(store.list());
  await entered.promise;
  const lockBefore = await lstat(join(directory, ".lock"));
  failSecond.release();
  await nextTurn();
  assert.equal(operation.settled, false);
  assert.equal(cleanups, 0);
  assert.equal(active, 3);
  assert.equal(started, 4);
  const lockPending = await lstat(join(directory, ".lock"));
  assert.equal(lockPending.dev, lockBefore.dev);
  assert.equal(lockPending.ino, lockBefore.ino);
  release.release();
  const result = await operation.result;
  assert.equal(result.status, "rejected");
  if (result.status !== "rejected") throw new Error("expected failed scan");
  assert.equal(result.reason, firstFailure, "input-order failure wins after every reader settles");
  assert.equal(firstFailure.errors[1], nested);
  assert.equal(active, 0);
  assert.equal(started, 4, "a failed batch must not start another batch");
  assert.equal(cleanups, 1);
  await assertFiles(directory, expectedFiles(records));
  t.mock.restoreAll();
  assert.equal(await new RawStore({ directory }).get(records[0]!.id), records[0]!.text);
  await assertFiles(directory, expectedFiles(records));
});

test("a later batch failure leaves the previous validation cache unchanged until a successful retry", { timeout: 10_000 }, async (t) => {
  const { directory, records } = await fixture(t, 1);
  const store = new RawStore({ directory }), internals = store as unknown as Internals;
  await store.list();
  const previous = internals.validated, previousEntries = [...previous];
  records.push(...await addRecords(directory, 1, 8));
  const original = internals.read, failure = new Error("later batch failure");
  let reads = 0;
  t.mock.method(internals, "read", async (root: string, id: string) => {
    const ordinal = ++reads;
    const record = await original.call(store, root, id);
    if (ordinal === 5) throw failure;
    return record;
  });
  await assert.rejects(store.list(), (error: unknown) => error === failure);
  assert.ok(reads >= 5);
  assert.equal(internals.validated, previous);
  assert.deepEqual([...previous], previousEntries);
  await assertFiles(directory, expectedFiles(records));
  t.mock.restoreAll();
  assert.equal((await store.list()).length, records.length);
  assert.notEqual(internals.validated, previous);
  assert.equal(internals.validated.size, records.length);
  await assertFiles(directory, expectedFiles(records));
});

test("directory count failure happens before record reads and preserves corrupt records", async (t) => {
  const { directory, records } = await fixture(t, 4);
  const expected = expectedFiles(records);
  for (const record of records) {
    const name = record.id + ".json", bytes = Buffer.from("{truncated");
    await writeFile(join(directory, name), bytes);
    expected.set(name, bytes);
  }
  const store = new RawStore({ directory }), internals = store as unknown as Internals;
  Object.assign(store, { scanLimit: 4 });
  const previous = internals.validated, original = internals.read;
  let reads = 0;
  t.mock.method(internals, "read", async (root: string, id: string) => {
    reads++;
    return original.call(store, root, id);
  });
  await assert.rejects(store.list(), /scan limit exceeded/);
  assert.equal(reads, 0, "enumeration must finish before record validation starts");
  assert.equal(internals.validated, previous);
  await assertFiles(directory, expected);
});

for (const operation of ["put", "list", "purge"] as const) {
  test("late corrupt record prevents expired cleanup and publication during " + operation, { timeout: 10_000 }, async (t) => {
    const { directory, records } = await fixture(t, 9, true);
    const expected = expectedFiles(records);
    const store = new RawStore({ directory }), internals = store as unknown as Internals;
    const original = internals.read, previous = internals.validated;
    let reads = 0, corrupted: string | undefined;
    t.mock.method(internals, "read", async (root: string, id: string) => {
      if (++reads === 5) {
        corrupted = id;
        const bytes = Buffer.from("{truncated");
        await writeFile(join(root, id + ".json"), bytes);
        expected.set(id + ".json", bytes);
      }
      return original.call(store, root, id);
    });
    const pending = operation === "put" ? store.put("must not publish") : store[operation]();
    await assert.rejects(pending, SyntaxError);
    assert.ok(corrupted, "a real malformed record must be encountered after the first batch");
    assert.ok(reads >= 5 && reads <= 8, "no third batch starts after the second batch fails");
    assert.equal(internals.validated, previous);
    await assertFiles(directory, expected);
  });
}
