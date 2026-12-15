import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import type { Stats } from "node:fs";
import fs, { lstat, mkdtemp, readFile, readdir, realpath, rm, writeFile, type FileHandle } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test, type TestContext } from "node:test";
import { RawStore } from "../src/raw/index.js";

type RecordEntry = { id: string; createdAt: number; expiresAt: number; bytes: number; stat: Stats; text: string };
type Owner = { pid: number; id: string; token: string; stat: Stats };
type Internals = {
  read: (root: string, id: string) => Promise<RecordEntry | undefined>;
  removeLock: (root: string, rootStat: Stats, lockStat: Stats, owner: Owner) => Promise<boolean>;
};
const epoch = 1_700_000_000_000, exactText = "published\r\n🔥\ud800";

async function fixture(t: TestContext) {
  const parent = await realpath(await mkdtemp(join(tmpdir(), "hugr-lean-raw-verified-")));
  t.after(() => rm(parent, { recursive: true, force: true }));
  return { directory: join(parent, "raw"), parent };
}

async function pressured(t: TestContext) {
  const { directory } = await fixture(t), seed = new RawStore({ directory });
  const old = await seed.put(exactText), path = join(directory, `${old}.json`), bytes = await readFile(path);
  const store = new RawStore({ directory, evict: true, maxBytes: bytes.length });
  return { directory, old, path, bytes, store };
}

function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => { release = resolve; });
  return { promise, release };
}

function published(t: TestContext, action: (path: string) => Promise<void>) {
  const original = fs.link;
  const mock = t.mock.method(fs, "link", async (...args: Parameters<typeof fs.link>) => {
    await original(...args);
    await action(String(args[1]));
  });
  return () => mock.mock.restore();
}

test("verified publication preserves exact strings and validates before filesystem work", async (t) => {
  const { directory } = await fixture(t), store = new RawStore({ directory });
  await assert.rejects(store.putVerified(1 as unknown as string), /raw text must be a string/);
  await assert.rejects(lstat(directory), { code: "ENOENT" });
  const values = ["", "\r\n🔥", "\ud800", "\udc00"];
  const ids: string[] = [];
  for (const value of values) {
    const id = await store.putVerified(value);ids.push(id);
    assert.match(id, /^[a-f0-9]{32}$/);
    assert.equal(await new RawStore({ directory }).get(id), value);
    assert.equal(JSON.parse(await readFile(join(directory, `${id}.json`), "utf8")).text, value);
    await assert.rejects(lstat(join(directory, ".lock")), { code: "ENOENT" });
  }
  assert.equal(new Set(ids).size, values.length);
});

test("verification retains one owner and old records until real readback finishes", { timeout: 10_000 }, async (t) => {
  const { directory, old, path, bytes, store } = await pressured(t);
  const internals = store as unknown as Internals, originalRead = internals.read;
  const entered = gate(), resume = gate();t.after(resume.release);
  let ownerBytes: Buffer | undefined, ownerStat: Stats | undefined, newId = "", completed = false;
  published(t, async (target) => {
    newId = basename(target, ".json");
    ownerBytes = await readFile(join(directory, ".lock", "owner.json"));
    ownerStat = await lstat(join(directory, ".lock", "owner.json"));
  });
  t.mock.method(internals, "read", async (root: string, id: string) => {
    if (id === old) return originalRead.call(store, root, id);
    assert.equal(id, newId);
    assert.deepEqual(await readdir(join(root, ".lock")), ["owner.json"], "temporary link is already removed");
    assert.deepEqual(await readFile(join(root, ".lock", "owner.json")), ownerBytes);
    const current = await lstat(join(root, ".lock", "owner.json"));
    assert.equal(current.dev, ownerStat!.dev);assert.equal(current.ino, ownerStat!.ino);
    assert.equal(JSON.parse(ownerBytes!.toString("utf8")).id, id);
    assert.deepEqual(await readFile(path), bytes, "old evidence survives until verification");
    const actual = await originalRead.call(store, root, id);
    assert.equal(actual?.text, exactText);
    entered.release();await resume.promise;
    assert.deepEqual(await readFile(path), bytes);
    return actual;
  });
  const operation = store.putVerified(exactText).then((id) => { completed = true; return id; });
  // Attach a rejection handler before awaiting the barrier, so a broken witness cannot leak a rejection.
  void operation.catch(() => {});
  await entered.promise;
  const contender = new RawStore({ directory });Object.assign(contender, { lockMs: 30 });
  await assert.rejects(contender.list(), /lock timeout/);
  assert.equal(completed, false);
  resume.release();assert.equal(await operation, newId);
  assert.deepEqual(await readdir(directory), [`${newId}.json`]);
  assert.equal(await new RawStore({ directory }).get(newId), exactText);
});

for (const corruption of ["text", "json", "missing"] as const) {
  test(`verified publication rejects real ${corruption} corruption before eviction`, async (t) => {
    const { directory, path, bytes, store } = await pressured(t);
    let target = "";
    const restore = published(t, async (publishedPath) => {
      target = publishedPath;
      if (corruption === "missing") await fs.unlink(target);
      else if (corruption === "json") await writeFile(target, "{partial");
      else {
        const record = JSON.parse(await readFile(target, "utf8"));
        record.text = exactText.replace("\ud800", "\udc00");
        assert.deepEqual(Buffer.from(record.text, "utf8"), Buffer.from(exactText, "utf8"));
        assert.notEqual(record.text, exactText, "verification must preserve JavaScript strings, not only UTF-8 substitutions");
        await writeFile(target, JSON.stringify(record));
      }
    });
    await assert.rejects(store.putVerified(exactText), corruption === "text" ? /verification mismatch/ :
      corruption === "missing" ? /verification record is unavailable/ : SyntaxError);
    assert.ok(target);assert.deepEqual(await readFile(path), bytes);
    await assert.rejects(lstat(join(directory, ".lock")), { code: "ENOENT" });
    if (corruption === "missing") await assert.rejects(lstat(target), { code: "ENOENT" });
    else assert.ok((await lstat(target)).isFile(), "failed verification does not erase published evidence");
    restore();
  });
}

for (const rule of ["writer", "reader"] as const) for (const expired of [false, true]) {
  test(`verified publication enforces ${rule} expiry ${expired ? "at" : "before"} its boundary`, async (t) => {
    const { directory } = await fixture(t);let now = epoch;
    t.mock.method(Date, "now", () => now);
    const store = new RawStore({ directory, ttlMs: 100 }), deadline = rule === "writer" ? 50 : 100;
    let target = "";
    published(t, async (path) => {
      target = path;
      const record = JSON.parse(await readFile(path, "utf8"));
      record.expiresAt = epoch + (rule === "writer" ? 50 : 1000);
      await writeFile(path, JSON.stringify(record));
      now = epoch + deadline - (expired ? 0 : 1);
    });
    if (expired) {
      await assert.rejects(store.putVerified(exactText), /verification record is expired/);
      await assert.rejects(lstat(target), { code: "ENOENT" });
    } else {
      const id = await store.putVerified(exactText);
      assert.equal(await new RawStore({ directory, ttlMs: 100 }).get(id), exactText);
    }
    await assert.rejects(lstat(join(directory, ".lock")), { code: "ENOENT" });
  });
}

for (const failureKind of ["read", "close", "both", "both and cleanup", "cleanup"] as const) {
  test(`verified publication preserves ${failureKind} failures and their evidence`, async (t) => {
    const { directory, path, bytes, store } = await pressured(t);
    const internals = store as unknown as Internals, originalRead = internals.read, originalOpen = fs.open;
    const readFailure = new Error("verification read failed"), closeFailure = new Error("verification close failed"), cleanupFailure = new Error("lock cleanup failed");
    const failsRead = failureKind === "read" || failureKind.startsWith("both"), failsClose = failureKind === "close" || failureKind.startsWith("both");
    let target = "", readerError: unknown, opens = 0, closes = 0;
    published(t, async (path) => { target = path; });
    const openMock = t.mock.method(fs, "open", async (...args: Parameters<typeof fs.open>) => {
      const handle = await originalOpen(...args);
      if (String(args[0]) !== target) return handle;
      opens++;
      return new Proxy(handle, { get(value: FileHandle, key) {
        if (key === "readFile" && failsRead) return async () => { throw readFailure; };
        if (key === "close") return async () => { closes++;await value.close();if (failsClose) throw closeFailure; };
        const member = Reflect.get(value, key, value);
        return typeof member === "function" ? member.bind(value) : member;
      } });
    });
    syncBuiltinESMExports();t.after(() => { openMock.mock.restore();syncBuiltinESMExports(); });
    t.mock.method(internals, "read", async (root: string, id: string) => {
      try { return await originalRead.call(store, root, id); }
      catch (error) { readerError = error;throw error; }
    });
    if (failureKind.includes("cleanup")) t.mock.method(internals, "removeLock", async () => { throw cleanupFailure; });
    await assert.rejects(store.putVerified(exactText), (error) => {
      if (failureKind === "cleanup") assert.equal(error, cleanupFailure);
      else if (failureKind === "both and cleanup") {
        assert.ok(error instanceof AggregateError);assert.equal(error.errors[0], readerError);assert.equal(error.errors[1], cleanupFailure);
      } else assert.equal(error, readerError);
      if (failureKind.startsWith("both")) {
        assert.ok(readerError instanceof AggregateError);assert.deepEqual(readerError.errors, [readFailure, closeFailure]);
      } else if (failureKind === "read") assert.equal(readerError, readFailure);
      else if (failureKind === "close") assert.equal(readerError, closeFailure);
      return true;
    });
    assert.equal(opens, 1);assert.equal(closes, 1);
    assert.equal(JSON.parse(await readFile(target, "utf8")).text, exactText);
    if (failureKind === "cleanup") await assert.rejects(lstat(path), { code: "ENOENT" });
    else assert.deepEqual(await readFile(path), bytes, "verification failure cannot evict old evidence");
    if (failureKind.includes("cleanup")) assert.ok((await lstat(join(directory, ".lock", "owner.json"))).isFile());
    else await assert.rejects(lstat(join(directory, ".lock")), { code: "ENOENT" });
  });
}

test("expired verified record removal preserves the actual deletion failure", async (t) => {
  const { directory } = await fixture(t);let now = epoch, target = "";
  t.mock.method(Date, "now", () => now);
  published(t, async (path) => { target = path;now++; });
  const failure = new Error("expired verification unlink failed"), original = fs.unlink;
  const mock = t.mock.method(fs, "unlink", async (...args: Parameters<typeof fs.unlink>) => {
    if (String(args[0]) === target) throw failure;
    return original(...args);
  });
  syncBuiltinESMExports();t.after(() => { mock.mock.restore();syncBuiltinESMExports(); });
  await assert.rejects(new RawStore({ directory, ttlMs: 1 }).putVerified(exactText), (error) => error === failure);
  assert.equal(JSON.parse(await readFile(target, "utf8")).text, exactText);
  await assert.rejects(lstat(join(directory, ".lock")), { code: "ENOENT" });
});

test("a real crash during verification retains old evidence and the complete new record", { timeout: 10_000 }, async (t) => {
  const { directory, old, path, bytes } = await pressured(t);
  const source = new URL("../src/raw/index.ts", import.meta.url).href;
  const imports = process.execArgv.flatMap((arg, index, args) => arg === "--import" ? [arg, args[index + 1]!] : arg.startsWith("--import=") ? [arg] : []);
  const child = spawn(process.execPath, [...imports, "--input-type=module", "--eval", `
    import fs from "node:fs/promises";
    import { join } from "node:path";
    import { RawStore } from ${JSON.stringify(source)};
    const store = new RawStore(${JSON.stringify({ directory, evict: true, maxBytes: bytes.length })});
    const read = store.read.bind(store);
    store.read = async (root, id) => {
      const actual = await read(root, id);
      const owner = JSON.parse(await fs.readFile(join(root, ".lock", "owner.json"), "utf8"));
      if (id === owner.id) {
        if (actual?.text !== ${JSON.stringify(exactText)}) throw Error("real verification read did not complete");
        console.log("ready " + id);
        await new Promise(() => setInterval(() => {}, 1000));
      }
      return actual;
    };
    await store.putVerified(${JSON.stringify(exactText)});
  `], { stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";child.stderr.on("data", (data) => { stderr += data; });
  const exited = new Promise<void>((resolve) => child.once("close", () => resolve()));
  t.after(async () => { if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");await exited; });
  const id = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`verification crash readiness timeout: ${stderr}`)), 5_000);
    let output = "";
    child.stdout.on("data", (data) => {
      output += data;
      const match = /^ready ([a-f0-9]{32})\n/u.exec(output);
      if (match) { clearTimeout(timer);resolve(match[1]!); }
    });
    child.once("error", (error) => { clearTimeout(timer);reject(error); });
    child.once("close", () => { clearTimeout(timer);reject(new Error(`verification worker exited before readiness: ${stderr}`)); });
  });
  assert.deepEqual(await readFile(path), bytes);
  assert.deepEqual(await readdir(join(directory, ".lock")), ["owner.json"]);
  const contender = new RawStore({ directory });Object.assign(contender, { lockMs: 30 });
  await assert.rejects(contender.list(), /lock timeout/);
  assert.ok(child.kill("SIGKILL"));await exited;
  assert.throws(() => process.kill(child.pid!, 0), { code: "ESRCH" });
  const recovered = new RawStore({ directory });
  assert.equal(await recovered.get(id), exactText);assert.equal(await recovered.get(old), exactText);
  assert.deepEqual(await readFile(path), bytes);
  assert.deepEqual((await readdir(directory)).sort(), [old, id].map((value) => `${value}.json`).sort());
});

test("warm admission rechecks every cached file and rejects corruption across batch boundaries", async t => {
  const { directory } = await fixture(t), store = new RawStore({ directory });
  const ids: string[] = [];
  for (let i = 0; i < 34; i++) ids.push(await store.putVerified(exactText + i));
  const corrupt = join(directory, ids[17] + ".json");
  const previous = await readFile(corrupt);
  await writeFile(corrupt, "{");
  await assert.rejects(store.putVerified("must not publish"), SyntaxError);
  assert.equal((await readdir(directory)).length, 34);
  await assert.rejects(store.get(ids[17]!), SyntaxError);
  await writeFile(corrupt, previous);
  assert.equal((await store.list()).length, 34);
  for (const [i, id] of ids.entries()) assert.equal(await store.get(id), exactText + i);
});
