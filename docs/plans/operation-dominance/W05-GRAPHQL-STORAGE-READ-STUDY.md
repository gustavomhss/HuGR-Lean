# W05 GraphQL — exploratory full-validation reader study

## Decision: retain the restored asynchronous reader

The callback substitution shows no material improvement in these observations.
The synchronous substitution has a lower median at 176 records but not at 88,
remains above 10 ms, and introduces an unqualified event-loop blocking boundary.
Neither warrants a production implementation. Three additional in-memory
validation observations also exceed 10 ms; they do not establish a formal lower
bound or predict a packed format's performance. Production qualification remains
**HOLD**. No production source, record format, public API or test changed.

This is a local exploratory follow-up to the [rejected sized-reader
experiment](W05-GRAPHQL-SIZED-RESULT.md). It is not a replacement for that frozen
installed/native protocol, a new latency gate, or a release qualification.

## Source and input provenance

The source checkout is `86d2dfe0b16241cd888b0671c2b4626fdea93518`, after restoration.
`src/raw/index.ts` has SHA-256
`fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4` before and after
each diagnostic. The frozen verified control is
`2a0d1b6648cd1f349827177f2febccacbfe6e104`.

Inputs are the 176 baseline growing-store records archived by evaluated candidate
`1ebbb5aadb623570d3aee897a7d0600db1affe84`, run
[48875948288](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48875948288),
artifact `16568264596`. The original ZIP SHA-256 is
`560e5271a8761903f93773c394596107388c0267477a7d36d24160d354527e8b`. Its baseline
growing-store worker report SHA-256 is
`607a312c409bf694de87ed2a32f8f393df032246198ddca49211393d6ac904e3`.

Each input record's saved hash, serialized length and ID is checked against the
archived receipt before use. The 176 unique records total **9,074,840 serialized
bytes**. Each list observation uses a separate copy with directory mode 0700 and
record mode 0600. Full contents, filenames, size, mode, owner, link count and entry
kind are compared before and after each list. The temporary stores are deleted
afterward; those in-run checks are retained as receipts, not as an archived copy
of every temporary store. The original artifact remains the record-byte source.

All observations use local Linux / **Node v24.24.0**, not the qualification run's
Node v22.17.1 runner. There are zero provider, model or producer calls. Inputs and
the filesystem are warm. No cold-cache or cross-machine claim is made.

## Full-list method and comparison boundary

The [read-study script](../../../scripts/dominance/w05-graphql-storage-read-study.mjs)
starts a fresh child process and creates a new RawStore for every timed `list()`.
Only that disposable instance's private record reader is substituted. The real
scan, fixed concurrency of four, lock lifecycle, sorting and expiry cleanup run
unchanged. The timer excludes process startup, imports, preparing copied stores,
independent inventories and result comparisons. It includes the entire awaited
list operation. It does not include publication or verified readback.

| Lane | Record reader |
| --- | --- |
| Control | The original promise/FileHandle implementation. |
| Callback | Asynchronous `lstat`, `open`, `fstat`, `readFile(fd)` and `close`, with one outer Promise per record. No reduction in OS operations is assumed. |
| Synchronous | Synchronous equivalents when observed metadata size is at most 256 KiB, then `setImmediate` yields; larger records use the original asynchronous reader. |

The alternate readers retain whole-record UTF-8 decoding, JSON parsing, raw/2
schema checking, regular-file/single-link/owner/mode checks, descriptor identity
checks and the 64 MiB default size admission check. They use Node's ordinary
read-file implementations. The diagnostic is not a new size/EOF race contract.
The preexisting production reader remains asynchronous everywhere, including
`get` and `putVerified` readback.

At each occupancy of **0, 88 and 176**, each lane runs three times, for **27 list
observations**. The first lane rotates across the three repetitions. No row is
discarded and no quantile is promoted to the installed p95 gate. Expected complete
listing metadata and unchanged copied-store inventories are checked after every
observation. Every lane reads all 88 or 176 records on its populated calls; no
cross-instance cache is used.

A one-millisecond timer records heartbeat gaps around each list. This measures
observed scheduling on these files, not a bound on responsiveness. Up to four
records admitted by the 256 KiB threshold can be read synchronously before the
batch yields. The saved report's `synchronousLimit` wording describes that
admission check, not a proven hard byte bound: concurrent growth between the
explicit metadata check and `readFileSync` could exceed the threshold. The
observed copied records were unchanged. Even a hard byte/count bound would not
bound a stalled filesystem syscall. The Node wrapper's timers and signal
callbacks can be delayed by main-thread synchronous I/O; an independent native
broker timeout does not qualify the wrapper's own response behavior.

## Full-list observations

Exact observations and controls are in
[W05-GRAPHQL-STORAGE-READ-STUDY.json](W05-GRAPHQL-STORAGE-READ-STUDY.json).

| Preexisting records | Control median ms | Callback median ms | Synchronous median ms |
| --- | ---: | ---: | ---: |
| 0 | 4.419951 | 4.652746 | 5.219739 |
| 88 | 26.577067 | 29.260587 | 27.993905 |
| 176 | 36.559219 | 36.799057 | 28.007185 |

The largest observed heartbeat gap among the 27 ordinary list observations was
**1.969608 ms** for control, **3.581736 ms** for callback and **3.634864 ms** for
synchronous. The small finite gaps do not resolve the stalled-I/O risk.

Five single-record controls run once in each lane, for **15 additional cases**:
malformed JSON, invalid UTF-8, invalid schema, unsafe 0644 mode and a valid record
above the synchronous threshold. The first four reject in all lanes; the last
returns correct metadata and records one asynchronous fallback in the synchronous
lane. All cases preserve their copied inputs. The report has 27 rows, 15 controls
and zero errors, giving `EXPLORATORY_READ_STUDY_PASS` only for this bounded study.

This is not a complete alternate-reader correctness proof. Syscall fault
injection, callback API synchronous-throw handling, read-plus-close failure
identity, short reads, concurrent mutation, lock/crash recovery, native deadline
and signal tests have not qualified these substitutions. The existing fault
tests intercept promise/FileHandle APIs and cannot automatically qualify a
callback or synchronous replacement. These missing gates are reasons to avoid
promotion, rather than implied passing evidence from unchanged production tests.

## In-memory validation attribution

The [CPU-study script](../../../scripts/dominance/w05-graphql-storage-cpu-study.mjs)
loads the same 176 byte buffers before timing. It extracts the actual decoder,
JSON parse, schema predicate and returned record fields from the pinned RawStore
source. It only removes the local TypeScript `unknown` annotation and replaces
the awaited disk read with the preloaded buffer. The original validation body
hash is `ce2f9e1cca6e9cac9e4a74d3557459f6be1f36e131d39cddc559dda5ead5f0d6`; the
compiled body hash is
`897154e4b66be74c47afb34f1a64361ae676b598cd316eacd4b7bc4f99b097ba`.

Three sequential passes time decoding/parsing/schema validation and projection to
the same metadata fields that scan retains. Decoded text is discarded per record
by the timed outputs. Metadata comparisons run after each observation; an
additional untimed pass verifies the exact text and fields after all three timed
observations. Input loading, filesystem metadata, locking, I/O, publication,
cleanup, imports and independent comparisons are excluded. No warm-up observation
is dropped and no garbage collection is forced.

| Pass | Metadata-retention CPU observation ms |
| --- | ---: |
| 1 | 58.523985 |
| 2 | 44.471228 |
| 3 | 17.716930 |

The exact report is [W05-GRAPHQL-STORAGE-CPU.json](W05-GRAPHQL-STORAGE-CPU.json).
All three passes validate 176 records / 9,074,840 bytes, with matching metadata and
subsequent exact text. Median **44.471228 ms** is descriptive only. Preloaded
expected records also remain in memory, and these observations share one runtime;
they do not reproduce the production heap, asynchronous scheduling or runner.
Do not subtract these timings from list or installed reducer timings, or call
them a mathematical lower bound. They provide no positive evidence that merely
packing the existing serialization into one file would satisfy the 10 ms gate.

### Preserved first CPU method and its limitation

The first CPU script retained every returned record's full text until each timed
pass ended. That differs from scan's metadata retention and can change allocation
and garbage collection. Its observations were **50.267214 / 26.912282 /
49.956392 ms**. They are preserved, not silently replaced or treated as the
preferred attribution: [original report](W05-GRAPHQL-STORAGE-CPU-RETAINED.json)
and [original exact source](../../../scripts/dominance/w05-graphql-storage-cpu-retained-study.mjs).
The metadata-retention correction above is a separate three-pass observation.
Neither method's variation is interpreted as a causal heap-performance estimate.

## Preserved report/source identities

Reports contain the observed checkout HEAD, source hashes, input report hash,
environment and all rows. Source files are preserved byte-for-byte as executed.

| Evidence | SHA-256 |
| --- | --- |
| Read-study script | `a1aa2a61c6b9801c57d58a709c7ede1a22974c2444b4b225fa31206e8a6d79f1` |
| Read-study JSON | `5787f3f28967c0dc614a8eb0ca0c6bf4b3c3642834a145531adafc9d49979db1` |
| First CPU script, retaining text | `5666fe819b0fc39fda6120ba49dd0d600ac9fda1bf9eee6c98941df2632da1f8` |
| First CPU JSON, retaining text | `deeda28f80230863ba55531231cc070aa08fde759cf3e1287a0aae8dd1ab4658` |
| Corrected CPU script, metadata only | `bd05f552413e611c520d7247fe2969b1707237bf3b4fd97074dac3247d027dde` |
| Corrected CPU JSON, metadata only | `5108e6b019d05506d429bbac6f375e5db9cd7dafe1453ead052e34ba248a1d97` |

Replay from a checkout with the pinned RawStore source and installed development
dependencies:

```sh
node --import tsx scripts/dominance/w05-graphql-storage-read-study.mjs ARTIFACT_DIRECTORY OUTPUT_DIRECTORY
node scripts/dominance/w05-graphql-storage-cpu-study.mjs ARTIFACT_DIRECTORY CPU_OUTPUT_DIRECTORY
```

`ARTIFACT_DIRECTORY` is the safely extracted original artifact root. Full-list
replay requires its records still to be unexpired: the script preserves their
timestamps and refuses stale inputs rather than rewriting them. CPU attribution
checks their schema and exact bytes without a storage TTL operation. A later run
produces new observations; it does not recreate these exact wall-clock values.

Repository verification after preserving the diagnostics: all three script
syntax checks, semantic typecheck, structure check and **6/6 architecture-ledger
tests pass**. No production regression suite is relabeled as a qualification of
the alternate readers.

## Remaining design boundary

An on-disk metadata index would add cross-instance validation authority. Ordinary
record changes would still require per-record permission and identity checks and
reliable invalidation. Matching metadata alone does not perform the full payload
read or expose its read/parse failures. The current same-instance cache cannot be
silently extended to a new process by treating a persisted cache as validated
content. This concern does not require introducing secrets, a daemon or claims
about hostile same-user attacks. No index was implemented.

A compact authoritative format is a different storage and migration contract,
requiring explicit admission/capacity, compatibility, recovery and crash behavior.
This study supplies no demonstrated performance margin for such a change. No
packed format is implemented or proposed for promotion here. Any future candidate
must first establish useful upside, then preserve complete recovery/failure
semantics and pass the original installed/native gates. The restored verified
reader remains the production behavior.
