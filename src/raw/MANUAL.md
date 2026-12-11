# Raw manual

The failure-handling/eviction details below describe the current delivery source, not
the historical published 0.4.0 implementation. See [delivery status](../../docs/DELIVERY.md) for versioned evidence. The public options and record format remain unchanged.

```ts
import { RawStore, defaultRawDirectory } from "hugr-lean/raw";
const store = new RawStore({ directory: dedicatedLocalDirectory });
const id = await store.put(originalText);
const recovered = await store.get(id);
const entries = await store.list();
```
- `RawOptions`: optional nonempty `directory`, positive-safe-integer `maxBytes`/`ttlMs`, boolean `evict`; invalid configuration throws synchronously. Construction does no I/O.
- Defaults: `defaultRawDirectory()` is `~/.cache/hugr-lean/raw`; `maxBytes = 64 * 1024 * 1024`; `ttlMs = 7 * 24 * 60 * 60 * 1000`.
- `put(text): Promise<string>` returns a random 32-character lowercase hexadecimal ID; text must be a string, including empty strings or lone surrogates.
- `putVerified(text): Promise<string>` additionally requires exact disk readback under the publication lock before planned unexpired eviction and successful return; see [verified publication](#verified-publication).
- `get(id): Promise<string | undefined>` validates the ID before I/O; missing/expired records return `undefined`. `raw/2` persists writer `expiresAt`; the earlier writer deadline or reader TTL wins, so CLI defaults cannot extend retention.
- `list(): Promise<RawEntry[]>` cleans expired records and sorts by creation time then ID; entries contain `id`, `createdAt`, and serialized record `bytes`.
- `purge(): Promise<void>` removes all validated store records, including unexpired ones; unrelated names/directories remain untouched. Corrupt store-shaped files cause rejection.
- `maxBytes` counts serialized JSON UTF-8 record bytes, not decoded text or unrelated files;
  small owner/recovery metadata is separately bounded. Full capacity rejects by default.
  Successful writes satisfy admission limits, but transient/failed-cleanup residue can exceed
  them. This is not a strict filesystem disk quota.
- Scans visit at most 10,000 root names and reserve capacity for publication/recovery; lock acquisition has a five-second monotonic deadline. There is no background cleanup timer.
- Caller-restricted directory/ACLs are required on every OS. POSIX validates UID and directory/file modes 0700/0600; Windows ACLs and POSIX extended ACLs remain caller-managed.
- Symlinks, unexpected hard links, unsafe modes, schema/UTF-8 corruption, oversize files, and filesystem errors reject; they do not become a missing-record result.
- Recovery requires validated matching ownership plus `ESRCH`. Live/ambiguous owners, unknown lock contents, and existing recovery claims are preserved; automatic age-based stealing is unsupported.
- Storage errors propagate from this API; the adapter refuses the replacement requiring that
  save and keeps its prior text. CLI raw operations report errors with exit 1 and missing/expired
  get/recall with exit 2; see [CLI manual](../cli/MANUAL.md). A rejected `put` is not proof that
  nothing was published: a later cleanup/deletion error can occur after publication.
- Behavior witnesses: [raw tests](../../tests/raw.test.ts); limits/guarantees are local cooperative-storage guarantees, not a filesystem sandbox.

## Bounded concurrent scans

A scan holds the existing cooperative lock while it enumerates and closes the directory, counting every root name against the unchanged 10,000-name bound. Unknown names still count and are never opened. Every canonical record name is validated, including names that refer to a nonregular entry; those entries are not silently filtered out.

Validation runs in fixed batches of at most four, using the existing per-file checks and the existing instance-local validation cache. All launched operations, including their cleanup promises, settle before a batch failure is returned. The first rejected result in directory-enumeration order retains its original Error or AggregateError identity. Successful metadata is staged locally; the validation cache is replaced only after the complete scan succeeds. Chronological/ID sorting and the callers' later cleanup, capacity, publication and eviction order are unchanged.

Enumeration or count-limit failure can now be reported before a corrupt record that an older serial scan might have visited first. Both outcomes reject before record cleanup, eviction or publication. No claim of identical first-error priority is made for a directory with several faults. A failed close still propagates its error; waiting for cleanup to settle does not guarantee that an unsuccessful OS close released the descriptor.

At most four record validations overlap, each subject to the existing per-record maxBytes check. Simultaneous serialized buffers can approach four times that limit, with additional decoded-string and JSON overhead. This is not a hard resident-memory bound. The aggregate admission cap does not bound malformed or interrupted-cleanup disk state. Completed scan results retain metadata only, not the decoded record text.

No persisted cache/index, new option, record format or cross-process validation authority is added. A new RawStore instance still validates its existing records. The change schedules those checks concurrently; it does not promise a latency target on unmeasured environments.

## Sized record reads

After the existing path and descriptor identity, ownership, mode, link and byte-limit checks, an uncached record read allocates the descriptor's validated size plus one byte. It reads through that descriptor until a zero-byte read establishes EOF. A short positive read continues; partial UTF-8 sequences are joined before the unchanged fatal decoder and JSON/schema validation run. Only populated bytes are decoded.

Any byte beyond the validated size, or EOF before that size, rejects as a changed record. This explicitly strengthens length-change detection: even an appended whitespace suffix or a shortened file containing otherwise valid JSON is refused. The helper bounds its buffer and accepted byte count; it does not establish a filesystem snapshot against hostile concurrent modification, detect every same-length rewrite or add protection against hostile directory swaps. Cooperative writers still publish complete immutable records under the existing lock.

The helper reuses the existing descriptor stat instead of asking `FileHandle.readFile` to obtain another one. A normal complete read still needs a later EOF observation, so fewer filesystem operations or a latency improvement is not assumed. Every uncached record is still read and validated in full. Before allocation, the helper retains Node 22's `readFile` limit of 2,147,483,647 record bytes, even when a caller configures a larger `maxBytes`; oversized descriptors reject with a reader-size error. The four-reader scan can hold up to four sized buffers, each at most the configured per-record limit plus one byte, with additional decoding/JSON overhead. Runtime buffer limits still apply; this is not a hard resident-memory bound.

Record handles remain open through byte/schema validation and are closed by the unchanged cleanup wrapper. Read, validation and close errors preserve their identities or combined causes; scan failure still drains launched readers before lock cleanup, and verified-publication failure still precedes planned unexpired eviction. Owner metadata retains its separate existing reader. See the [sized-read tests](../../tests/raw-sized-read.test.ts) and [read-fault tests](../../tests/raw-read-faults.test.ts).

## Verified publication

`putVerified(text)` performs one cooperative lock lifecycle around the existing scan, expired-record cleanup, capacity plan, write/sync/close and atomic publication. It then reads the published file through the same validated disk reader used by `get`, checks the earlier writer-expiry or reader-TTL deadline, and compares the recovered JavaScript string with the original. Empty strings, Unicode and lone surrogates retain the same exact-string contract. The existing `put` and `get` methods remain available with their original behavior.

Verification happens after publication and temporary unlink, before any planned unexpired eviction. Missing, corrupt, unreadable or mismatched readback rejects and preserves the old unexpired eviction victims. The newly published record can remain after rejection. If the verified record is already expired, the existing identity-checked removal is attempted and the operation rejects; a removal failure propagates. Ordinary expired-record cleanup that occurred before publication is not rolled back.

After successful readback, planned eviction proceeds normally. Eviction or outer lock-cleanup failure still rejects, even though verification succeeded. A successful ID becomes observable only after the enclosing lock cleanup completes. As with existing operations, rejection is not proof of no filesystem effects; failure after some victim deletions can retain a new record plus only the remaining old records. Read/close/cleanup errors retain their original or nested aggregate causes.

The operation avoids the separate lock lifecycle of `put` followed by `get`. It still scans existing records, uses actual disk readback and keeps all permission/schema checks. It does not add a cross-call cache, remove the occupancy-dependent scan, promise a latency target or guarantee availability beyond the existing TTL/eviction contract. See the [verified publication tests](../../tests/raw-verified.test.ts).

## Publication, eviction and failure recovery

- With `evict: true` (opt-in for direct `RawStore`; enabled by OpenCode summarize mode unless
  overridden), victims are selected oldest-first without deleting them. The replacement is
  written, synced, closed and atomically published before unexpired victims are removed, all
  under the same cooperative lock. Failures before publication retain unexpired originals;
  ordinary expired-record cleanup can still occur. Unknown names are never eviction victims.
- A crash or deletion failure after publication may leave an extra complete record above normal
  byte/count admission limits. Preserve that evidence rather than assuming rollback. Once safe
  lock recovery/cleanup succeeds, records can be inspected normally. A later successful write
  can evict byte-overflow residue; at the physical scan ceiling, new writes may reject until
  expiry or explicit purge frees a slot. Unknown files still count toward the scan limit.
- Failed owner/recovery metadata initialization cleans only artifacts whose identity and parent
  identity remain verified. Ambiguous, replaced, unreadable or persistently unverifiable
  artifacts are retained, and the error is reported rather than silently stealing a lock.
- Normal lock release validates contents and removes any matching temporary before `owner.json`.
  This allows another validated cleanup attempt after a one-shot temporary unlink failure.
  Persistent temporary cleanup failure preserves ownership for possible later dead-PID recovery;
  it does not promise immediate recovery while that owner is still alive.
- If both an operation and its cleanup fail, `AggregateError` retains both errors, including
  record read/validation and handle-close failures. Nested lock cleanup retains that aggregate.
  A cleanup error can reject an otherwise completed operation. Treat uncertain outcomes as uncertain rather than
  assuming a rejected call was side-effect-free. No timestamp-based lock stealing is added.

## Recall and privacy

- `recallLines(text, range?)` returns the exact text when the range is absent or empty, or the
  selected 1-based inclusive LF-delimited lines for `A-B`, `A-` or `A`, joined with LF. Invalid
  range syntax throws `RangeError`; a line slice is not a byte-range read.
- Standalone `hugr-lean recall`/`raw get` use the same record format. Supply the writer's custom
  directory when applicable. Importing `RawStore` registers no model tool and grants no recipient
  access. Records are plaintext, and recalled content goes wherever the caller sends it.
- Expired files are removed lazily; expiry and purge are not secure erase and do not remove backups.
  Store construction without I/O is not an access-control check. Restrict the directory before use.

