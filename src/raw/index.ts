import { createHash, randomBytes } from "node:crypto";
import { constants, type Stats } from "node:fs";
import fs, { lstat, open, opendir, realpath, rmdir, unlink, type FileHandle } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";

export interface RawOptions {
  directory?: string;
  /** Aggregate serialized record bytes; small lock metadata is bounded separately. */
  maxBytes?: number;
  /** Lifetime bound; readers may shorten persisted deadlines. */
  ttlMs?: number;
  /** When full, remove the oldest unexpired records to admit a new one (off by default). */
  evict?: boolean;
  /** Candidate-only: explicit dedicated view-bound namespace under directory. */
  viewBound?: boolean;
  /** Optional cooperative cancellation; never interrupts owned-lock cleanup. */
  signal?: AbortSignal | undefined;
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
const VIEW_ID = /^[a-f0-9]{64}$/;
const VIEW_FILE = /^([a-f0-9]{64})\.json$/;
const VIEW_FORMAT = "hugr-lean/raw-view/1";
const VIEW_LOCK_FORMAT = "hugr-lean/raw-view-lock/1";
const VIEW_ENVELOPE = "hugr-lean/raw-view-envelope/1";
const VIEW_MAX_BYTES = 131_072;
const LOCK_MS = 5_000;
const SCAN_LIMIT = 10_000;
const POSIX = process.platform !== "win32";
const NOFOLLOW = constants.O_NOFOLLOW ?? 0;
type StoredEntry = RawEntry & { expiresAt: number; stat: Stats };
type Owner = { pid: number; id: string; token: string; stat: Stats; target?: string | null };

function checkViewText(value: unknown): asserts value is string {
  if (typeof value !== "string" || !value.length || Buffer.byteLength(value, "utf8") > VIEW_MAX_BYTES ||
      Buffer.from(value, "utf8").toString("utf8") !== value) throw new TypeError("Bound view/raw must be bounded valid UTF-8 text");
}

function viewDigest(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function boundEnvelope(view: string, raw: string): string {
  checkViewText(view); checkViewText(raw);
  return JSON.stringify({ format: VIEW_ENVELOPE, viewHash: viewDigest(view), rawHash: viewDigest(raw), view, raw });
}

function readBoundEnvelope(text: string, id: string): { view: string; raw: string } {
  const r = JSON.parse(text);
  if (!r || typeof r !== "object" || Array.isArray(r) || Object.keys(r).length !== 5 ||
      r.format !== VIEW_ENVELOPE || r.viewHash !== id || !VIEW_ID.test(r.viewHash) ||
      typeof r.rawHash !== "string" || !VIEW_ID.test(r.rawHash)) throw new Error("Invalid bound raw envelope");
  checkViewText(r.view); checkViewText(r.raw);
  if (viewDigest(r.view) !== id || viewDigest(r.raw) !== r.rawHash) throw new Error("Bound raw digest mismatch");
  return { view: r.view, raw: r.raw };
}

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
  private readonly ttlMs: number;
  private readonly evict: boolean;
  private readonly viewBound: boolean;
  private readonly signal: AbortSignal | undefined;
  /** Records validated by an earlier scan of this instance, reused only while their inode and times are unchanged. */
  private validated = new Map<string, StoredEntry>();
  private readonly scanLimit = SCAN_LIMIT;
  private readonly lockMs = LOCK_MS;

  constructor(options: RawOptions = {}) {
    if (options.directory !== undefined && (typeof options.directory !== "string" || !options.directory.length)) {
      throw new TypeError("directory must be a nonempty path");
    }
    if (options.viewBound !== undefined && typeof options.viewBound !== "boolean") throw new TypeError("viewBound must be a boolean");
    this.viewBound = options.viewBound === true;
    this.signal = options.signal;
    if (this.viewBound && (options.directory === undefined || options.evict === true)) {
      throw new TypeError("Bound storage requires an explicit directory and forbids eviction");
    }
    this.directory = this.viewBound ? resolve(options.directory!, "view-bound-v1") : resolve(options.directory ?? defaultRawDirectory());
    this.maxBytes = positiveInteger(options.maxBytes === undefined ? 64 * 1024 * 1024 : options.maxBytes, "maxBytes");
    this.ttlMs = positiveInteger(options.ttlMs === undefined ? 7 * 24 * 60 * 60 * 1000 : options.ttlMs, "ttlMs");
    if (options.evict !== undefined && typeof options.evict !== "boolean") throw new TypeError("evict must be a boolean");
    this.evict = options.evict === true;
  }

  async put(text: string): Promise<string> {
    if (this.viewBound) throw new TypeError("Use putViewBound for the dedicated bound namespace");
    return this.putRecord(text);
  }

  /** Candidate API; the caller must independently verify the pure inverse before publication. */
  async putViewBound(view: string, raw: string): Promise<string> {
    if (!this.viewBound) throw new TypeError("Bound storage requires explicit viewBound mode");
    const text = boundEnvelope(view, raw), id = viewDigest(view);
    await this.putRecord(text, id);
    if (await this.getViewBound(view) !== raw) throw new Error("Bound raw readback unavailable or changed");
    return id;
  }

  /** Exact local recovery; no lookup index, record scan or exposed random locator. */
  async getViewBound(view: string): Promise<string | undefined> {
    if (!this.viewBound) throw new TypeError("Bound storage requires explicit viewBound mode");
    checkViewText(view);
    const record = await this.getViewBoundRecord(viewDigest(view));
    if (record === undefined) return undefined;
    if (record.view !== view) throw new Error("Bound view digest collision or conflicting record");
    return record.raw;
  }

  /**
   * Candidate-only direct local lookup. A digest is an address, not a
   * credential; the caller must own/restrict the explicit namespace.
   * Both stored hashes and bytes are checked by the existing read path.
   */
  async getViewBoundRecord(id: string): Promise<{ view: string; raw: string } | undefined> {
    if (!this.viewBound) throw new TypeError("Bound storage requires explicit viewBound mode");
    if (typeof id !== "string" || id.length !== 64 || !VIEW_ID.test(id)) throw new TypeError("Invalid bound record digest");
    const text = await this.getRecord(id);
    return text === undefined ? undefined : readBoundEnvelope(text, id);
  }

  private async putRecord(text: string, target?: string): Promise<string> {
    if (typeof text !== "string") throw new TypeError("raw text must be a string");
    if (this.viewBound ? target === undefined || !VIEW_ID.test(target) : target !== undefined) {
      throw new TypeError("Invalid bound publication target");
    }
    return this.locked(async (root, ownerId) => {
      const id = target ?? ownerId;
      const createdAt = Date.now();
      if (!Number.isSafeInteger(createdAt) || createdAt < 0) throw new Error("Invalid raw creation time");
      const expiresAt = createdAt + this.ttlMs;
      if (!Number.isSafeInteger(expiresAt)) throw new RangeError("Raw expiry time overflow");
      // JSON escapes lone surrogates, preserving the exact JavaScript string on recovery.
      const record = JSON.stringify({ format: this.viewBound ? VIEW_FORMAT : FORMAT, id, createdAt, expiresAt, text });
      const bytes = Buffer.byteLength(record, "utf8");
      if (bytes > this.maxBytes) throw new RangeError("Raw record exceeds maxBytes");
      const scanned = await this.scan(root);
      const kept = await this.clean(root, scanned.entries, createdAt);
      if (target !== undefined && kept.some(entry => entry.id === id)) {
        const existing = await this.read(root, id);
        if (!existing || existing.text !== text) throw new Error("Bound raw record conflict; refusing overwrite");
        // Reuse only identical live records; never extend their deadline.
        return id;
      }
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
      // Cancellation can refuse before publication, but an entered atomic
      // write/link transaction must finish its normal cleanup.
      this.signal?.throwIfAborted();
      const temporary = join(root, ".lock", `${ownerId}.tmp`);
      const handle = await open(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | NOFOLLOW, 0o600);
      await withCleanup(async () => {
        await withCleanup(async () => {
          if (POSIX) await handle.chmod(0o600);
          await handle.writeFile(record, "utf8");
          await handle.sync();
        }, () => handle.close(), "Raw write and close failed");
        // link() publishes a complete file atomically and never replaces an existing path.
        await fs.link(temporary, join(root, `${id}.json`));
      }, () => unlink(temporary), "Raw publication and temporary cleanup failed");
      // A crash or deletion failure can retain an extra complete record, never lose old
      // evidence because its replacement could not be written. All steps hold the lock.
      for (const entry of evicted) await this.remove(root, entry);
      return id;
    }, target);
  }

  async get(id: string): Promise<string | undefined> {
    if (this.viewBound) throw new TypeError("Use getViewBound for the dedicated bound namespace");
    // Validate before any filesystem call; only store-generated identifiers are paths.
    if (typeof id !== "string" || id.length !== 32 || !ID.test(id)) throw new TypeError("Invalid raw identifier");
    return this.getRecord(id);
  }

  private async getRecord(id: string): Promise<string | undefined> {
    return this.locked(async (root) => {
      const record = await this.read(root, id);
      if (!record) return undefined;
      if (Date.now() >= Math.min(record.expiresAt, record.createdAt + this.ttlMs)) {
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

  private async locked<T>(action: (root: string, id: string) => Promise<T>, target?: string): Promise<T> {
    this.signal?.throwIfAborted();
    const { path: root, stat: rootStat } = await this.root();
    const lock = join(root, ".lock");
    const deadline = performance.now() + this.lockMs;
    let lockStat: Stats;
    let owner: Owner;
    let permissionError: unknown;
    for (;;) {
      this.signal?.throwIfAborted();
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
        owner = await this.writeOwner(root, rootStat, lockStat, target);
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
      this.signal?.throwIfAborted();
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

  private async writeOwner(root: string, rootStat: Stats, lockStat: Stats, target?: string): Promise<Owner> {
    const id = randomBytes(16).toString("hex"), token = randomBytes(16).toString("hex");
    if (id === token) throw new Error("Raw lock identifier collision");
    const path = join(root, ".lock", "owner.json");
    const handle = await open(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | NOFOLLOW, 0o600);
    const metadata = this.viewBound
      ? { format: VIEW_LOCK_FORMAT, pid: process.pid, id, token, target: target ?? null }
      : { format: LOCK_FORMAT, pid: process.pid, id, token };
    const stat = await this.writeMetadata(handle, path, JSON.stringify(metadata),
      () => this.checkLock(root, rootStat, lockStat));
    return { pid: process.pid, id, token, stat, ...(this.viewBound ? { target: target ?? null } : {}) };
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
        if (typeof data !== "object" || !data || Array.isArray(data) ||
            Object.keys(data).length !== (this.viewBound ? 5 : 4) ||
            data.format !== (this.viewBound ? VIEW_LOCK_FORMAT : LOCK_FORMAT) ||
            (this.viewBound && data.target !== null && (typeof data.target !== "string" || !VIEW_ID.test(data.target))) ||
            !Number.isSafeInteger(data.pid) || data.pid <= 0 || data.pid > 2_147_483_647 ||
            typeof data.id !== "string" || data.id.length !== 32 || !ID.test(data.id) ||
            typeof data.token !== "string" || data.token.length !== 32 || !ID.test(data.token) || data.id === data.token) return undefined;
        return { pid: data.pid, id: data.id, token: data.token, stat, ...(this.viewBound ? { target: data.target } : {}) };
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
        if (!current || !sameFile(owner.stat, current.stat) || current.pid !== owner.pid || current.id !== owner.id || current.token !== owner.token || current.target !== owner.target || !deadOwner(current.pid)) return false;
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
      if (file.name !== `${owner.id}.tmp` || (this.viewBound && !owner.target)) return false;
      const stat = await lstat(join(lock, file.name));
      try {
        checkFile(stat, stat.nlink === 2 ? 2 : 1);
        if (stat.nlink === 2 && !sameFile(stat, await lstat(join(root, `${owner.target ?? owner.id}.json`)))) return false;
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

  private async read(root: string, id: string): Promise<(StoredEntry & { text: string }) | undefined> {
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
      const data: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await handle.readFile()));
      if (typeof data !== "object" || data === null || Array.isArray(data) || !("format" in data) || data.format !== (this.viewBound ? VIEW_FORMAT : FORMAT) ||
          !("id" in data) || data.id !== id || !("createdAt" in data) || typeof data.createdAt !== "number" ||
          !Number.isSafeInteger(data.createdAt) || data.createdAt < 0 || !("expiresAt" in data) || typeof data.expiresAt !== "number" ||
          !Number.isSafeInteger(data.expiresAt) || data.expiresAt <= data.createdAt || !("text" in data) || typeof data.text !== "string" ||
          Object.keys(data).length !== 5) {
        throw new Error("Invalid raw record");
      }
      if (this.viewBound) readBoundEnvelope(data.text, id);
      return { id, createdAt: data.createdAt, expiresAt: data.expiresAt, bytes: stat.size, stat, text: data.text };
    }, () => handle.close(), "Raw read and close failed");
  }

  private async scan(root: string): Promise<{ entries: StoredEntry[]; count: number }> {
    const entries: StoredEntry[] = [], seen = new Map<string, StoredEntry>();
    let visited = 0;
    // One bounded, nonrecursive pass. Unknown names are never opened or removed.
    for await (const file of await opendir(root)) {
      this.signal?.throwIfAborted();
      if (++visited > this.scanLimit) throw new Error("Raw directory scan limit exceeded");
      if (this.viewBound && FILE.test(file.name)) throw new Error("Legacy raw record in bound namespace");
      if (file.name.length !== (this.viewBound ? 69 : 37)) continue;
      const id = (this.viewBound ? VIEW_FILE : FILE).exec(file.name)?.[1];
      if (!id) continue;
      const known = this.validated.get(id);
      if (known) {
        const stat = await lstat(join(root, file.name));
        checkFile(stat);
        if (sameFile(known.stat, stat) && stat.size === known.stat.size && stat.mtimeMs === known.stat.mtimeMs && stat.ctimeMs === known.stat.ctimeMs) {
          entries.push(known); seen.set(id, known); continue;
        }
      }
      const record = await this.read(root, id);
      if (record) {
        const entry = { id, createdAt: record.createdAt, expiresAt: record.expiresAt, bytes: record.bytes, stat: record.stat };
        entries.push(entry); seen.set(id, entry);
      }
    }
    this.validated = seen;
    entries.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    return { entries, count: visited };
  }

  private async clean(root: string, entries: StoredEntry[], now: number): Promise<StoredEntry[]> {
    const kept: StoredEntry[] = [];
    for (const entry of entries) {
      if (now >= Math.min(entry.expiresAt, entry.createdAt + this.ttlMs)) {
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
  return text.split("\n").slice(start - 1, end === Infinity ? undefined : end).join("\n");
}
