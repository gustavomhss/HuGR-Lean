import { randomBytes } from "node:crypto";
import { constants, type Stats } from "node:fs";
import fs, { lstat, open, opendir, realpath, rmdir, unlink, type FileHandle } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";

export { recallFind, type RecallFindRange, type RecallFindResult } from "./recall-find.js";

export interface RawOptions {
  directory?: string;
  /** Aggregate serialized record bytes; small lock metadata is bounded separately. */
  maxBytes?: number;
  /** Lifetime bound; readers may shorten persisted deadlines. */
  ttlMs?: number;
  /** When full, remove the oldest unexpired records to admit a new one (off by default). */
  evict?: boolean;
}

export interface RawEntry {
  id: string;
  createdAt: number;
  /** Serialized record size, not the decoded text size. */
  bytes: number;
}

export function defaultRawDirectory(): string {
  return join(homedir(), ".cache", "hugr-lean", "raw");
}

const ID = /^[a-f0-9]{32}$/;
const FILE = /^([a-f0-9]{32})\.json$/;
const FORMAT = "hugr-lean/raw/2";
const LOCK_FORMAT = "hugr-lean/raw-lock/1";
const LOCK_MS = 5_000;
const SCAN_LIMIT = 10_000;
const POSIX = process.platform !== "win32";
const NOFOLLOW = constants.O_NOFOLLOW ?? 0;
type StoredEntry = RawEntry & { expiresAt: number; stat: Stats };
type Owner = { pid: number; id: string; token: string; stat: Stats };

function hasCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

/** Run cleanup exactly once without hiding an earlier operation failure. */
async function withCleanup<T>(action: () => Promise<T>, cleanup: () => Promise<void>, message: string): Promise<T> {
  let result: T;
  try { result = await action(); } catch (error) {
    try { await cleanup(); } catch (cleanupError) { throw new AggregateError([error, cleanupError], message); }
    throw error;
  }
  await cleanup();
  return result;
}

function positiveInteger(value: number, name: string): number {
  if (!Number.isSafeInteger(value) || value <= 0) throw new RangeError(`${name} must be a positive safe integer`);
  return value;
}

function checkFile(stat: Stats, links = 1): void {
  if (!stat.isFile() || stat.nlink !== links) throw new Error("Raw record must be a regular, single-link file");
  if (POSIX && ((stat.mode & 0o777) !== 0o600 || stat.uid !== process.getuid?.())) {
    throw new Error("Raw record must be owned by the current user with mode 0600");
  }
}

function sameFile(a: Stats, b: Stats): boolean {
  return a.dev === b.dev && a.ino === b.ino;
}

function checkDirectory(stat: Stats, label: string): void {
  if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error(`${label} must be a real directory`);
  if (POSIX && ((stat.mode & 0o777) !== 0o700 || stat.uid !== process.getuid?.())) {
    throw new Error(`${label} must be owned by the current user with mode 0700`);
  }
}

function deadOwner(pid: number): boolean {
  try { process.kill(pid, 0); return false; } catch (error) { return hasCode(error, "ESRCH"); }
}

/**
 * Local, opt-in recovery. Constructing a store performs no I/O.
 * The caller must restrict this dedicated local directory on every OS, including macOS/POSIX.
 * POSIX mode checks do not establish extended-ACL isolation; Windows ACLs are also caller-managed.
 * Path APIs do not protect against hostile directory swaps. Writers must cooperate with this lock.
 * Full capacity rejects after expired cleanup unless eviction is enabled. Eviction follows
 * complete publication; a crash or cleanup error can retain extra records above admission caps.
 */
export class RawStore {
  private readonly directory: string;
  private readonly maxBytes: number;
  private readonly ttlMs: number | undefined;
  private readonly evict: boolean;
  /** Records validated by an earlier scan of this instance, reused only while their inode and times are unchanged. */
  private validated = new Map<string, StoredEntry>();
  private readonly scanLimit = SCAN_LIMIT;
  private readonly lockMs = LOCK_MS;

  constructor(options: RawOptions = {}) {
    if (options.directory !== undefined && (typeof options.directory !== "string" || !options.directory.length)) {
      throw new TypeError("directory must be a nonempty path");
    }
    this.directory = resolve(options.directory ?? defaultRawDirectory());
    this.maxBytes = positiveInteger(options.maxBytes === undefined ? 64 * 1024 * 1024 : options.maxBytes, "maxBytes");
    this.ttlMs = options.ttlMs === undefined ? undefined : positiveInteger(options.ttlMs, "ttlMs");
    if (options.evict !== undefined && typeof options.evict !== "boolean") throw new TypeError("evict must be a boolean");
    this.evict = options.evict === true;
  }

  // The environment governs new writes only. A reader without an explicit
  // ttlMs must respect the stored deadline, including pre-upgrade records.
  static retentionHours(): number | "never" {
    const value = process.env.HUGR_LEAN_RAW_TTL_HOURS;
    if (value === undefined) return 72;
    if (value === "never") return value;
    const hours = Number(value);
    if (!/^[1-9][0-9]*$/.test(value) || !Number.isSafeInteger(hours * 3_600_000)) {
      throw new RangeError("HUGR_LEAN_RAW_TTL_HOURS must be positive whole hours or never");
    }
    return hours;
  }

  private deadline(entry: Pick<StoredEntry, "createdAt" | "expiresAt">): number {
    return this.ttlMs === undefined ? entry.expiresAt : Math.min(entry.expiresAt, entry.createdAt + this.ttlMs);
  }

  async put(text: string): Promise<string> {
    if (typeof text !== "string") throw new TypeError("raw text must be a string");
    return this.locked((root, id) => this.publish(root, id, text, false));
  }

  /** Publish and verify exact readback before eviction; failures can retain the new record. */
  async putVerified(text: string): Promise<string> {
    if (typeof text !== "string") throw new TypeError("raw text must be a string");
    return this.locked((root, id) => this.publish(root, id, text, true));
  }

  private async publish(root: string, id: string, text: string, verified: boolean): Promise<string> {
    const createdAt = Date.now();
    if (!Number.isSafeInteger(createdAt) || createdAt < 0) throw new Error("Invalid raw creation time");
    const hours = this.ttlMs === undefined ? RawStore.retentionHours() : 0;
    const expiresAt = hours === "never" ? Number.MAX_SAFE_INTEGER : createdAt + (this.ttlMs ?? hours * 3_600_000);
    if (!Number.isSafeInteger(expiresAt)) throw new RangeError("Raw expiry time overflow");
    // JSON escapes lone surrogates, preserving the exact JavaScript string on recovery.
    const serialized = JSON.stringify({ format: FORMAT, id, createdAt, expiresAt, text });
    const bytes = Buffer.byteLength(serialized, "utf8");
    if (bytes > this.maxBytes) throw new RangeError("Raw record exceeds maxBytes");
    const scanned = await this.scan(root);
    const kept = await this.clean(root, scanned.entries, createdAt);
    let count = scanned.count - (scanned.entries.length - kept.length);
    let total = kept.reduce((sum, entry) => sum + entry.bytes, 0);
    if (!Number.isSafeInteger(total)) throw new Error("Raw byte accounting overflow");
    // Keep one physical publication slot so even an interrupted eviction remains scannable.
    if (count >= this.scanLimit) throw new Error("Raw record capacity is full");
    const evicted: StoredEntry[] = [];
    // Plan eviction without deleting recovery evidence before publication can succeed.
    while (this.evict && kept.length && (count + 2 > this.scanLimit || total > this.maxBytes - bytes)) {
      const oldest = kept.shift()!;
      evicted.push(oldest);
      count--; total -= oldest.bytes;
    }
    // Reserve the new record and a recovery claim while .lock is present; unknown names count too.
    if (count + 2 > this.scanLimit) throw new Error("Raw record capacity is full");
    if (total > this.maxBytes - bytes) throw new RangeError("Raw store is full");
    const temporary = join(root, ".lock", `${id}.tmp`);
    const handle = await open(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | NOFOLLOW, 0o600);
    await withCleanup(async () => {
      await withCleanup(async () => {
        if (POSIX) await handle.chmod(0o600);
        await handle.writeFile(serialized, "utf8");
        await handle.sync();
      }, () => handle.close(), "Raw write and close failed");
      // link() publishes a complete file atomically and never replaces an existing path.
      await fs.link(temporary, join(root, `${id}.json`));
    }, () => unlink(temporary), "Raw publication and temporary cleanup failed");
    if (verified) {
      // Read the published file before deleting any planned unexpired victim.
      const record = await this.read(root, id, { serialized, createdAt, expiresAt, text });
      if (!record) throw new Error("Raw verification record is unavailable");
      if (Date.now() >= this.deadline(record)) {
        await this.remove(root, record);
        throw new Error("Raw verification record is expired");
      }
      if (record.text !== text) throw new Error("Raw verification mismatch");
      // Cache only validated metadata. Never satisfy a get or verification from this map.
      this.validated.set(id, { id, createdAt: record.createdAt, expiresAt: record.expiresAt, bytes: record.bytes, stat: record.stat });
    }
    // A crash or deletion failure can retain an extra complete record, never lose old
    // evidence because its replacement could not be written. All steps hold the lock.
    for (const entry of evicted) await this.remove(root, entry);
    return id;
  }

  async get(id: string): Promise<string | undefined> {
    // Validate before any filesystem call; only store-generated identifiers are paths.
    if (typeof id !== "string" || id.length !== 32 || !ID.test(id)) throw new TypeError("Invalid raw identifier");
    return this.locked(async (root) => {
      const record = await this.read(root, id);
      if (!record) return undefined;
      if (Date.now() >= this.deadline(record)) {
        await this.remove(root, record);
        return undefined;
      }
      return record.text;
    });
  }

  async list(): Promise<RawEntry[]> {
    return this.locked(async (root) => {
      const entries = await this.clean(root, (await this.scan(root)).entries, Date.now());
      return entries.map(({ id, createdAt, bytes }) => ({ id, createdAt, bytes }));
    });
  }

  /** Remove all validated store records, leaving unrelated files untouched. */
  async purge(): Promise<void> {
    await this.locked(async (root) => {
      for (const entry of (await this.scan(root)).entries) await this.remove(root, entry);
    });
  }

  private async root(): Promise<{ path: string; stat: Stats }> {
    let stat: Stats;
    try { stat = await lstat(this.directory); } catch (error) {
      if (!hasCode(error, "ENOENT")) throw error;
      await fs.mkdir(this.directory, { recursive: true, mode: 0o700 });
      stat = await lstat(this.directory);
    }
    checkDirectory(stat, "Raw directory");
    // Resolve permitted parent aliases (e.g. macOS /var) after rejecting a symlink root.
    const root = await realpath(this.directory);
    if (!sameFile(stat, await lstat(root))) throw new Error("Raw directory changed during access");
    return { path: root, stat };
  }

  private async locked<T>(action: (root: string, id: string) => Promise<T>): Promise<T> {
    const { path: root, stat: rootStat } = await this.root();
    const lock = join(root, ".lock");
    const deadline = performance.now() + this.lockMs;
    let lockStat: Stats;
    let owner: Owner;
    let permissionError: unknown;
    for (;;) {
      if (performance.now() >= deadline) {
        if (permissionError) throw permissionError;
        throw new Error("Raw store lock timeout; active or ambiguous owner requires waiting or manual recovery");
      }
      if (!sameFile(rootStat, await lstat(root))) throw new Error("Raw directory changed during access");
      try {
        await fs.mkdir(lock, { mode: 0o700 });
      } catch (error) {
        // Only mkdir contention is retryable, not a later owner-initialization failure.
        // Windows can return EPERM while a competing rmdir is delete-pending.
        const pendingDelete = !POSIX && hasCode(error, "EPERM");
        if (!hasCode(error, "EEXIST") && !pendingDelete) throw error;
        permissionError = pendingDelete ? error : undefined;
        let existing: Stats;
        try { existing = await lstat(lock); } catch (race) {
          if (hasCode(race, "ENOENT") || (!POSIX && hasCode(race, "EPERM"))) {
            if (hasCode(race, "EPERM")) permissionError = race;
            await delay(10);
            continue;
          }
          throw race;
        }
        checkDirectory(existing, "Unsafe raw lock path");
        if (await this.recover(root, existing, rootStat)) continue;
        await delay(10);
        continue;
      }
      lockStat = await lstat(lock);
      try {
        checkDirectory(lockStat, "Unsafe raw lock path");
        owner = await this.writeOwner(root, rootStat, lockStat);
      } catch (error) {
        try {
          await this.checkLock(root, rootStat, lockStat);
          // Nonrecursive removal preserves any unknown or replaced owner/lock contents.
          await rmdir(lock);
        } catch (cleanup) { throw new AggregateError([error, cleanup], "Raw lock initialization and cleanup failed"); }
        throw error;
      }
      break;
    }
    return withCleanup(async () => {
      if (!sameFile(rootStat, await lstat(root))) throw new Error("Raw directory changed during access");
      return action(root, owner.id);
    }, async () => {
      if (!await this.removeLock(root, rootStat, lockStat, owner)) throw new Error("Unsafe contents in raw lock");
    }, "Raw operation and lock cleanup failed");
  }

  private async checkLock(root: string, rootStat: Stats, lockStat: Stats): Promise<void> {
    if (!sameFile(rootStat, await lstat(root)) || !sameFile(lockStat, await lstat(join(root, ".lock")))) {
      throw new Error("Raw directory or lock changed during access");
    }
  }

  private async writeOwner(root: string, rootStat: Stats, lockStat: Stats): Promise<Owner> {
    const id = randomBytes(16).toString("hex"), token = randomBytes(16).toString("hex");
    if (id === token) throw new Error("Raw lock identifier collision");
    const path = join(root, ".lock", "owner.json");
    const handle = await open(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | NOFOLLOW, 0o600);
    const stat = await this.writeMetadata(handle, path, JSON.stringify({ format: LOCK_FORMAT, pid: process.pid, id, token }),
      () => this.checkLock(root, rootStat, lockStat));
    return { pid: process.pid, id, token, stat };
  }

  private async writeMetadata(handle: FileHandle, path: string, contents: string, checkParent: () => Promise<void>): Promise<Stats> {
    let stat: Stats | undefined;
    try {
      return await withCleanup(async () => {
        try {
          stat = await handle.stat();
          if (POSIX) await handle.chmod(0o600);
          await handle.writeFile(contents, "utf8");
          return stat;
        } catch (error) {
          // A transient initial fstat failure need not strand a file we can still identify.
          if (!stat) { try { stat = await handle.stat(); } catch { /* Remain conservative if identity is unavailable. */ } }
          throw error;
        }
      }, () => handle.close(), "Raw metadata initialization and close failed");
    } catch (error) {
      try {
        await checkParent();
        if (!stat || !sameFile(stat, await lstat(path))) throw new Error("Raw metadata ownership cannot be verified");
        await unlink(path);
      } catch (cleanup) { throw new AggregateError([error, cleanup], "Raw metadata initialization and cleanup failed"); }
      throw error;
    }
  }

  private async readOwner(lock: string): Promise<Owner | undefined> {
    // Missing, unreadable or malformed ownership is ambiguous, never evidence of a dead process.
    try {
      const before = await lstat(join(lock, "owner.json"));
      checkFile(before);
      if (!Number.isSafeInteger(before.size) || before.size > 256) return undefined;
      const handle = await open(join(lock, "owner.json"), constants.O_RDONLY | NOFOLLOW | (constants.O_NONBLOCK ?? 0));
      try {
        const stat = await handle.stat();
        checkFile(stat);
        if (!sameFile(before, stat) || stat.size > 256) return undefined;
        const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await handle.readFile()));
        if (typeof data !== "object" || !data || Array.isArray(data) || Object.keys(data).length !== 4 || data.format !== LOCK_FORMAT ||
            !Number.isSafeInteger(data.pid) || data.pid <= 0 || data.pid > 2_147_483_647 ||
            typeof data.id !== "string" || data.id.length !== 32 || !ID.test(data.id) ||
            typeof data.token !== "string" || data.token.length !== 32 || !ID.test(data.token) || data.id === data.token) return undefined;
        return { pid: data.pid, id: data.id, token: data.token, stat };
      } finally { await handle.close(); }
    } catch { return undefined; }
  }

  private async recover(root: string, lockStat: Stats, rootStat: Stats): Promise<boolean> {
    const lock = join(root, ".lock");
    const owner = await this.readOwner(lock);
    if (!owner || !deadOwner(owner.pid)) return false;
    // Serialize reclaimers outside .lock, so a stale observer cannot create a claim in a new lock.
    // This claim is removed only by its creator. A crashed reclaimer leaves an ambiguous claim.
    const claim = join(root, ".recovery");
    let handle;
    try { handle = await open(claim, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | NOFOLLOW, 0o600); } catch (error) {
      if (hasCode(error, "EEXIST") || hasCode(error, "ENOENT") || (!POSIX && hasCode(error, "EPERM"))) return false;
      throw error;
    }
    const claimStat = await this.writeMetadata(handle, claim, JSON.stringify({ pid: process.pid, token: owner.token }), async () => {
      if (!sameFile(rootStat, await lstat(root))) throw new Error("Raw directory changed during access");
    });
    return withCleanup(async () => {
      try {
        if (!sameFile(rootStat, await lstat(root)) || !sameFile(lockStat, await lstat(lock))) return false;
        const current = await this.readOwner(lock);
        if (!current || !sameFile(owner.stat, current.stat) || current.pid !== owner.pid || current.id !== owner.id || current.token !== owner.token || !deadOwner(current.pid)) return false;
        return await this.removeLock(root, rootStat, lockStat, owner);
      } catch (error) {
        if (hasCode(error, "ENOENT") || (!POSIX && hasCode(error, "EPERM"))) return false;
        throw error;
      }
    }, async () => {
      if (!sameFile(rootStat, await lstat(root)) || !sameFile(claimStat, await lstat(claim))) {
        throw new Error("Raw recovery claim changed during access");
      }
      await unlink(claim);
    }, "Raw recovery and claim cleanup failed");
  }

  private async removeLock(root: string, rootStat: Stats, lockStat: Stats, owner: Owner): Promise<boolean> {
    const lock = join(root, ".lock");
    await this.checkLock(root, rootStat, lockStat);
    const currentOwner = await lstat(join(lock, "owner.json"));
    checkFile(currentOwner);
    if (!sameFile(owner.stat, currentOwner)) throw new Error("Raw lock owner changed during cleanup");
    const temporary: { path: string; stat: Stats }[] = [];
    let visited = 0;
    for await (const file of await opendir(lock)) {
      if (++visited > 2) return false;
      if (file.name === "owner.json") continue;
      if (file.name !== `${owner.id}.tmp`) return false;
      const stat = await lstat(join(lock, file.name));
      try {
        checkFile(stat, stat.nlink === 2 ? 2 : 1);
        if (stat.nlink === 2 && !sameFile(stat, await lstat(join(root, `${owner.id}.json`)))) return false;
      } catch { return false; }
      temporary.push({ path: join(lock, file.name), stat });
    }
    // Validate every name before removing anything; partial record temporaries are crash artifacts.
    for (const file of [...temporary, { path: join(lock, "owner.json"), stat: owner.stat }]) {
      if (!sameFile(rootStat, await lstat(root)) || !sameFile(lockStat, await lstat(lock)) || !sameFile(file.stat, await lstat(file.path))) {
        throw new Error("Raw lock changed during cleanup");
      }
      await unlink(file.path);
    }
    await rmdir(lock);
    return true;
  }

  private async read(root: string, id: string, expected?: { serialized: string; createdAt: number; expiresAt: number; text: string }): Promise<(StoredEntry & { text: string }) | undefined> {
    const path = join(root, `${id}.json`);
    let before: Stats;
    try { before = await lstat(path); } catch (error) {
      if (hasCode(error, "ENOENT")) return undefined;
      throw error;
    }
    checkFile(before);
    const handle = await open(path, constants.O_RDONLY | NOFOLLOW | (constants.O_NONBLOCK ?? 0));
    return withCleanup(async () => {
      const stat = await handle.stat();
      checkFile(stat);
      if (!sameFile(before, stat)) throw new Error("Raw record changed during access");
      if (!Number.isSafeInteger(stat.size) || stat.size > this.maxBytes) throw new Error("Raw record exceeds maxBytes");
      const disk = await handle.readFile();
      // Compare every published byte, including escaped lone surrogates, against
      // the immutable serialization. Only exact equality can avoid another parse.
      if (expected && disk.equals(Buffer.from(expected.serialized, "utf8"))) {
        return { id, createdAt: expected.createdAt, expiresAt: expected.expiresAt, bytes: stat.size, stat, text: expected.text };
      }
      const data: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(disk));
      if (typeof data !== "object" || data === null || Array.isArray(data) || !("format" in data) || data.format !== FORMAT ||
          !("id" in data) || data.id !== id || !("createdAt" in data) || typeof data.createdAt !== "number" ||
          !Number.isSafeInteger(data.createdAt) || data.createdAt < 0 || !("expiresAt" in data) || typeof data.expiresAt !== "number" ||
          !Number.isSafeInteger(data.expiresAt) || data.expiresAt <= data.createdAt || !("text" in data) || typeof data.text !== "string" ||
          Object.keys(data).length !== 5) {
        throw new Error("Invalid raw record");
      }
      return { id, createdAt: data.createdAt, expiresAt: data.expiresAt, bytes: stat.size, stat, text: data.text };
    }, () => handle.close(), "Raw read and close failed");
  }

  private async scan(root: string): Promise<{ entries: StoredEntry[]; count: number }> {
    const entries: StoredEntry[] = [], seen = new Map<string, StoredEntry>();
    let visited = 0;
    // Batch only metadata probes. Settle the entire batch under the lock,
    // then read changed and new records serially to bound memory consumption.
    const pending: StoredEntry[] = [];
    const flush = async () => {
      const checks = await Promise.allSettled(pending.map(entry => lstat(join(root, entry.id + ".json"))));
      for (const [index, result] of checks.entries()) {
        if (result.status === "rejected") throw result.reason;
        const stat = result.value, known = pending[index]!;
        checkFile(stat);
        if (sameFile(known.stat, stat) && stat.size === known.stat.size && stat.mtimeMs === known.stat.mtimeMs && stat.ctimeMs === known.stat.ctimeMs) {
          entries.push(known); seen.set(known.id, known);
        } else await inspect(known.id);
      }
      pending.length = 0;
    };
    const inspect = async (id: string) => {
      const record = await this.read(root, id);
      if (record) {
        const entry = { id, createdAt: record.createdAt, expiresAt: record.expiresAt, bytes: record.bytes, stat: record.stat };
        entries.push(entry); seen.set(id, entry);
      }
    };
    // One bounded, nonrecursive pass. Unknown names are never opened or removed.
    for await (const file of await opendir(root)) {
      if (++visited > this.scanLimit) throw new Error("Raw directory scan limit exceeded");
      if (file.name.length !== 37) continue;
      const id = FILE.exec(file.name)?.[1];
      if (!id) continue;
      const known = this.validated.get(id);
      if (!known) await inspect(id);
      else if (pending.push(known) === 16) await flush();
    }
    if (pending.length) await flush();
    this.validated = seen;
    entries.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    return { entries, count: visited };
  }

  private async clean(root: string, entries: StoredEntry[], now: number): Promise<StoredEntry[]> {
    const kept: StoredEntry[] = [];
    for (const entry of entries) {
      if (now >= this.deadline(entry)) {
        await this.remove(root, entry);
      } else {
        kept.push(entry);
      }
    }
    return kept;
  }

  private async remove(root: string, entry: StoredEntry): Promise<void> {
    const path = join(root, `${entry.id}.json`);
    const stat = await lstat(path);
    checkFile(stat);
    if (!sameFile(entry.stat, stat)) throw new Error("Raw record changed during cleanup");
    await unlink(path);
  }
}

/** 1-based inclusive line range: "A-B", "A-" or "A"; undefined or "" returns the exact text. */
export function recallLines(text: string, range?: string): string {
  if (range === undefined || range === "") return text;
  const match = /^([1-9]\d*)(?:-([1-9]\d*)?)?$/.exec(range.trim());
  const start = Number(match?.[1]), end = match?.[2] !== undefined ? Number(match[2]) : range.includes("-") ? Infinity : start;
  if (!match || !Number.isSafeInteger(start) || end < start) throw new RangeError("lines must look like 120-240, 120- or 120");
  // Skip unrequested lines without allocating an array for the whole log.
  let from = 0;
  for (let line = 1; line < start; line++) {
    const next = text.indexOf("\n", from);
    if (next < 0) return "";
    from = next + 1;
  }
  if (end === Infinity) return text.slice(from);
  let to = from;
  for (let line = start; line <= end; line++) {
    const next = text.indexOf("\n", to);
    if (next < 0) return text.slice(from);
    if (line === end) return text.slice(from, next);
    to = next + 1;
  }
  return "";
}
