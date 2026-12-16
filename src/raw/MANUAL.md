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
- Defaults: `defaultRawDirectory()` is `~/.cache/hugr-lean/raw`; `maxBytes = 64 * 1024 * 1024`; `ttlMs = 72 * 60 * 60 * 1000`.
- `HUGR_LEAN_RAW_TTL_HOURS` accepts positive whole hours or `never` for new writes. The latter stores the maximum safe integer as the deadline. Explicit `ttlMs` has priority. Invalid environment values reject publication and leave existing records readable. The capacity limit still applies. Previous binaries may apply their own shorter reader limits.
- `put(text): Promise<string>` returns a random 32-character lowercase hexadecimal ID; text must be a string, including empty strings or lone surrogates.
- `putVerified(text): Promise<string>` additionally verifies the published string from disk under the same lock before planned unexpired eviction; its failure behavior is described below.
- `get(id): Promise<string | undefined>` validates the ID before I/O; missing/expired records return `undefined`. `raw/2` persists writer `expiresAt`; default readers follow the persisted deadline. Only an explicit `ttlMs` may shorten it.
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

## Verified publication

`putVerified(text)` performs one cooperative lock lifecycle around the existing serial scan, expired-record cleanup, capacity plan, write/sync/close and atomic publication. It then reads the published file through the same validated disk reader used by `get`, checks the earlier writer-expiry or reader-TTL deadline, and compares the recovered JavaScript string with the original. Empty strings, Unicode and lone surrogates retain the same exact-string contract.

Verification happens after publication and temporary unlink, before any planned unexpired eviction. Missing, corrupt, unreadable or mismatched readback rejects and preserves the old unexpired eviction victims. The newly published record can remain after rejection. If the verified record is already expired, the existing identity-checked removal is attempted and the operation rejects; a removal failure propagates. Ordinary expired-record cleanup that occurred before publication is not rolled back.

After successful readback, planned eviction proceeds normally. Eviction or outer lock-cleanup failure still rejects, even though verification succeeded. A successful ID becomes observable only after the enclosing lock cleanup completes. Rejection is not proof of no filesystem effects; failure after some victim deletions can retain a new record plus only the remaining old records. Read/close/cleanup errors retain their original or nested aggregate causes.

The operation retains the existing raw/2 format, permissions and schema checks. It still scans existing records, uses actual disk readback and follows the existing TTL/eviction contract. It makes no latency or future-availability guarantee. See the [verified publication tests](../../tests/raw-verified.test.ts).

## Publication, eviction and failure recovery

- With `evict: true` (opt-in for the store and adapter), victims are selected oldest-first without deleting them. The replacement is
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

Queries read one authorized record locally. They limit what reaches the caller.
They still load the saved text in memory. No index, model or network is needed.

| Selector | Evidence returned |
| --- | --- |
| `--test NAME` | Case-sensitive literal substring in numbered TAP result names, Node spec rows with millisecond timings, Go verbose result rows and Rust `test … ... STATUS` lines. Repeated executions count separately. The failed row repeated immediately after a Node spec `test at file:line:column` location is diagnostic evidence and does not count again. |
| `--errors` | Recognized failed tests and common diagnostic markers such as `error:`, `TypeError`, `FAIL`, `panic:` and Python tracebacks. A matching marker can occur in ordinary output. No matching marker does not prove success. |
| `--slowest N` | Up to N timed test rows, N from 1 to 10. Supports Node TAP with an adjacent diagnostic block and `duration_ms`, Node spec in ms and verbose Go in seconds. Each range includes `durationMs`. Equal times retain source order. `timedTests` counts eligible rows and `matchedLines` counts the selected top N. Totals and missing times are excluded. |
| `--around LINE` | One original line and its neighbors. Out-of-range positive numbers return `no_match`. |
| `--context N` | Set 0 to 100 lines on each side of `--find`, `--test`, `--errors` or `--around`. Default 2. Use 0 for matching rows only. |

Select one mode. Searches use the JSON limits below. Ranked rows stay separate in
descending duration order. Other searches merge adjacent or overlapping windows.
For example, use `hugr-lean recall ID --slowest 3` and inspect one result with
`hugr-lean recall ID --around 249 --context 5`. Use the actual source line from
the result. A partial search never changes the saved original.


- `recallLines(text, range?)` returns the exact text when the range is absent or empty, or the
  selected 1-based inclusive LF-delimited lines for `A-B`, `A-` or `A`, joined with LF. Invalid
  range syntax throws `RangeError`; a line slice is not a byte-range read.
- `recallFind(text, find)` returns a compact JSON string with literal, case-sensitive matches and up to two context lines on each side. `find` must be a nonempty, single-line string of at most 256 UTF-8 bytes. It does not interpret regex, normalize case, or read a record itself.
- Search reports `totalLines`, `matchedLines` (matching lines, not occurrences), `returnedMatchedLines`, `contextLines`, `ranges` with original 1-based `startLine`/`endLine` and source `text`, plus explicit status/truncation/limit fields. Overlapping contexts merge. At most ten ranges and 8,192 bytes of final serialized JSON are returned; individual source lines are never cut. Dense or oversized matches can therefore require a later line-range or full recall. Zero matches is a successful search, not a missing record.
- Standalone `hugr-lean recall`/`raw get` use the same record format. Supply the writer's custom
  directory when applicable. Importing `RawStore` registers no model tool and grants no recipient
  access. Records are plaintext, and recalled content goes wherever the caller sends it.
- Expired files are removed lazily; expiry and purge are not secure erase and do not remove backups.
  Store construction without I/O is not an access-control check. Restrict the directory before use.
