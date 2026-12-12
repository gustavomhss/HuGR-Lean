# W05 — exact-byte scan proof reuse

## Result: stop after the negative CPU gate

**The prototype passes the bounded correctness controls, but fails both numerical
median criteria. It is not adopted and receives no full-list measurement.**
Repeated inputs improve in all three pairs, with median **12.213316 → 6.683962 ms**
and ratio **0.547268**, above the required maximum 0.5. Distinct inputs regress
in all three pairs, with median **12.695753 → 30.299256 ms** and ratio **2.386566**,
above the permitted maximum 1.15.

The exact executed report is preserved unchanged in
[W05-RAW-SCAN-PROOF-REUSE-LOCAL.json](W05-RAW-SCAN-PROOF-REUSE-LOCAL.json).
All six pairs and twelve individual observations remain in their original order:

| Pair | Input set | Execution order | Original decoder ms | Proof reuse ms |
| --- | --- | --- | ---: | ---: |
| 1 | Repeated | Original, proof reuse | 13.261595 | 6.683962 |
| 2 | Distinct | Proof reuse, original | 12.695753 | 37.464083 |
| 3 | Repeated | Proof reuse, original | 12.213316 | 5.534382 |
| 4 | Distinct | Original, proof reuse | 11.840842 | 23.734282 |
| 5 | Repeated | Original, proof reuse | 11.942923 | 7.333047 |
| 6 | Distinct | Proof reuse, original | 12.914550 | 30.299256 |

Every timed metadata comparison passes. Each repeated candidate pass performs
22 complete original decodes, 22 canonical-string certifications and 154 exact
payload comparisons/hits, retaining 1,131,539 encoded exemplar bytes. Each
distinct pass performs all 176 original decodes, 64 certifications, 386 bounded
unsuccessful comparisons and zero hits, retaining 3,278,364 encoded exemplar
bytes. The distinct path adds work where byte reuse is unavailable. These
observations do not isolate the contributions of serialization, copying,
comparisons, heap behavior or garbage collection.

The fixed repeated median criterion fails despite the 45.2732% descriptive
reduction. The distinct median is 138.6566% higher. These are ratios of the three
observations per arm, not p95 values or a universal performance result. The
synthetic distinct control remains a valid raw-text workload; its modified text
is not presented as a GraphQL semantic corpus.

The experiment was run once on local Linux x64 / **Node v24.24.0**, after an
independent static review of the frozen helper, study and prospective protocol.
The reviewer found no concrete issue with the canonical envelope, duplicate-key
boundary, owned exemplars, fallback or fixed measurement method. That review
ran no additional tests or timing and did not create a separate proof artifact.

All **97 correctness controls and four intended mutation failures** pass in the
executed report, with zero errors. The four mutated implementations fail the
intended assertions about full late-byte equality, failed-validation seeding,
standalone JSON-string certification and input-buffer aliasing. Their exact
substitutions, hashes, assertion codes and messages are preserved. Typecheck,
structure, both script syntax checks and all 14 architecture/documentation tests
also passed before measurement.

The source and prospective protocol were committed before timing at
**37c1f9323df06f5824d2632cb3e300953126625e**. This later result-documentation change
leaves both executed scripts and production RawStore unchanged.

| Bound item | SHA-256 |
| --- | --- |
| Exact 129,287-byte local report | c508abccb899804eb7836b5fdc9903bb6a16f4783d1c3fce9acebaf8c7ba009a |
| Executed proof-reuse helper | f44bb5d8b4ef1bbca76bc4ce8db14d45f0a92c38da1225bc407d8e361b093e31 |
| Executed study script | 1e86b546d0dd0a24189cbcdb716444bbce52269c38cb8cf784e240a7cac0ec38 |
| Prospective protocol before this result section | fc5329a3c49b1337a12e71ea87719aa7ffd0bf11a7ea8aea87fe45c9b2de455f |

No observation was removed and no measurement rerun or timing-guided adjustment
followed. No list/native benchmark, runtime edit, cache-cap change, provider call
or producer request followed. The successful repeated-input comparisons show a
bounded opportunity to reuse content proof; this implementation's numerical
result does not justify another measurement or production promotion. The
original p95 below 10 ms objective and production qualification remain open.

## Prospective decision and scope

This is a bounded research hypothesis, not a RawStore implementation. Preserve
the current production reader, record format, lock lifecycle, native route and
all earlier negative results. No timing is authorized until the prototype,
study script and this protocol are committed locally and correctness controls
pass. A failed continuation criterion ends this experiment without another
measurement, source tuning, full-list study or production adoption.

Base source: **be2bf03213d6dffc58a182546f2b643b47c1eed1**. The complete RawStore
source SHA-256 remains
**fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4**.
The earlier [metadata parser study](W05-RAW-SCAN-VALIDATION.md) remains rejected;
its timing observations are not a control arm for this experiment.

## Mechanism and eliminated work

The current scan validates each historical file and discards its decoded text.
This experiment retains a small number of certified encoded JSON strings during
one scan. A later record can reuse a string's validity only when every current
payload byte equals that owned exemplar. Length selects a bounded bucket;
neither a length, digest, filename, timestamp nor inode can authorize a hit.

The [prototype](../../../scripts/dominance/w05-raw-scan-proof-reuse.mjs) accepts
only the fixed canonical ASCII raw/2 header as its fast-path envelope. It validates
the current expected ID and current safe-integer creation/expiry fields. The
remaining payload includes both JSON string quotes, and the final closing brace
must be present. The header is decoded as Latin1, preserving byte values.

On a miss, the literal original fatal UTF-8, JSON.parse and raw/2 schema decoder
runs outside the memo's optional bookkeeping catch. Its success is projected to
the same metadata as the original scan; its failure object propagates unchanged.
Only afterward may the prototype serialize the decoded text with JSON.stringify,
encode that string into a new owned Buffer, and compare it with the complete
apparent payload. Equality certifies one standalone canonical JSON string and
provides an exemplar that cannot alias a mutable input buffer.

This last certification is essential. JSON.parse accepts duplicate members.
A suffix beginning at the first text field could contain another ID or timestamp
field, while the whole record still has five unique keys. Such a suffix is not
one JSON string, and must never become a reusable proof. Whitespace, leading BOM,
reordered/escaped keys, alternative numeric spellings, noncanonical escapes and
ambiguous suffixes retain the original decoder behavior. This is a conservative
fast-path subset, not a change to the accepted raw/2 grammar.

Each hit returns the current record's ID, timestamps, descriptor size and stat
object. It does not recover text, substitute another record's metadata, impose
a new buffer-length/stat-size equality rule or extend retention. UTF-8 and full
JSON-string validity follow from the comparison of every payload byte with a
certified exemplar plus the validated ASCII header and closing brace.

The fixed limits are **64 exemplars, 4 MiB retained encoded bytes, 256 KiB per
exemplar and four exemplars per length bucket**. A full bucket or capacity limit
uses the original decoder without adding an exemplar. No state survives a scan,
and no state is shared between instances, modules or processes. The prototype
has no filesystem access.

A future storage candidate would still perform every current lstat, permission,
owner/link/type check, open, descriptor stat/identity check, full read and close.
Get and verified publication readback would retain their full decoders. Existing
batch-four draining, ordered failure selection, cache publication, TTL cleanup,
eviction and lock/crash semantics would remain separate required gates. None of
those filesystem behaviors is measured or newly qualified here.

## Frozen input and repetition census

Use the same 176 actual control records as the prior storage diagnostics:
candidate **1ebbb5aadb623570d3aee897a7d0600db1affe84**, run **48875948288**,
artifact **16568264596**. The baseline growing-store worker report SHA-256 is
**607a312c409bf694de87ed2a32f8f393df032246198ddca49211393d6ac904e3**.
Every record's saved ID, length and SHA-256 must match its archived receipt.

The read-only census found **176 records / 9,074,840 serialized bytes** and
**22 distinct encoded text payloads**, each repeated eight times. Payload sizes
include JSON quotes and escapes:

| Census item | Value |
| --- | ---: |
| All encoded payload bytes | 9,052,312 |
| Distinct encoded payload bytes | 1,131,539 |
| Repeated records after first occurrence | 154 |
| Repeated encoded payload bytes | 7,920,773 |
| Repeated payload-byte share | 87.5% |
| Largest encoded payload | 88,293 bytes |

All 176 records match the canonical writer envelope. No two distinct payloads
in this input share a length. The census uses hashes to group observations and
then checks exact bytes within each group. Runtime proof reuse uses no hash.

This high repetition is a property of the frozen repeated corpus. It must not
be presented as a generic store, a new-record cache, or guaranteed real-world
repetition. Report the share and actual hit/decoder counts in every CPU pass.

## Mandatory distinct-payload control

Construct a second deterministic raw-storage input from the same records by
appending the zero-based ordinal as exactly eight ASCII hexadecimal bytes to
each decoded text, then serializing the unchanged five-field envelope. Every
record is therefore distinct, with the difference near the payload's end.
Retain the original metadata and source order.

This control has **176 records / 9,076,248 serialized bytes**, exactly 1,408 more
bytes than the original corpus. It is synthetic RawStore text, not another
GraphQL semantic corpus or reduction qualification. Both timed arms receive
identical derived bytes. Save each derivation suffix and resulting hash; verify
176 distinct payloads and zero proof hits. This exposes extra certification,
retention and unsuccessful comparison costs when repeated payloads are absent.

## Correctness and mutation requirements

The [study script](../../../scripts/dominance/w05-raw-scan-proof-reuse-study.mjs)
extracts the unchanged original decoder from the frozen RawStore source. It
removes only the local TypeScript annotation and substitutes the preloaded buffer
for the awaited read. Its original decoder-body SHA-256 is
**ce2f9e1cca6e9cac9e4a74d3557459f6be1f36e131d39cddc559dda5ead5f0d6**.
Both arms retain metadata only.

Before any timing, compare the candidate with the original on valid strings,
all standard escape classes, Unicode/BOM, lone surrogates, different IDs and
timestamps, descriptor-size mismatch, same-length differences, early/middle/late
invalid bytes, invalid UTF-8, schema failures and valid noncanonical legacy
forms. Check exact fallback error constructor, message and cause; a sentinel
failure also checks object identity. Exercise entry/byte/payload/bucket caps,
context isolation, and input-buffer mutation after certification.

Four isolated mutations must fail their intended assertions: replacing full
byte equality with length equality; retaining bytes before original validation;
skipping standalone JSON-string certification; and retaining an aliased input
buffer. The real helper file remains unchanged. Save substitutions, source and
witness hashes, assertion codes and failure messages. Syntax/import failures
do not count as intended mutation failures.

Every actual repeated and derived record must then match original metadata.
The repeated pass must show 154 hits and 22 full decodes; the distinct pass must
show zero hits and 176 full decodes. Any correctness failure prohibits timing.
Independent review should precede the timing window.

## One fixed CPU experiment

Run only **three paired passes per input set**, twelve individual observations
in total. Each candidate pass starts with a new empty memo. Every baseline pass
also constructs an unused empty memo outside its timer, keeping setup placement
identical. Memo certification, serialization, allocation, retention and byte
comparisons occur inside the candidate timer.

The fixed sequence is:

| Pair | Input set | First arm | Second arm |
| --- | --- | --- | --- |
| 1 | Repeated | Original decoder | Proof reuse |
| 2 | Distinct | Proof reuse | Original decoder |
| 3 | Repeated | Proof reuse | Original decoder |
| 4 | Distinct | Original decoder | Proof reuse |
| 5 | Repeated | Original decoder | Proof reuse |
| 6 | Distinct | Proof reuse | Original decoder |

Each timer covers complete validation and projection of all 176 preloaded byte
buffers to scan metadata. It excludes imports, input loading, comparisons,
filesystem operations, locks, publication, readback and native execution. Input
and correctness work warm both paths; there is no forced GC, discarded warm-up,
outlier removal or cold-start claim. Save every duration, metadata comparison,
proof count, runtime/platform identity and exact executed source commit/hash.

Continue to consideration of a separate list study only if all three conditions
hold:

1. Proof reuse is faster in all three repeated-input pairs.
2. Its repeated-input median is at most **0.5 times** the baseline median.
3. Its distinct-input median is at most **1.15 times** the baseline median.

The median ratios are ratios of each arm's three-observation median. Also retain
each paired difference and ratio. These fixed criteria qualify only whether a
separate study is worth considering. They do not establish p95, a lower bound,
or the original strict p95 below 10 ms target. No CPU duration is subtracted from
historical scan or reducer quantiles. Filesystem handoffs remain unoptimized.

If the criteria pass, report to the lead before another experiment. If any
criterion fails, preserve the complete negative result and stop timing. No
provider/model request, native producer request, CI run, push, merge, release or
production source change belongs to this experiment.
