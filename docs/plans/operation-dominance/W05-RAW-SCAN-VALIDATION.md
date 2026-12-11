# W05 — full-byte scan validation feasibility

## Decision: retain the original decoder

**The metadata-only validation prototype passes the bounded semantic controls but
does not demonstrate enough CPU benefit to justify a list-level experiment or
production implementation.** Its median CPU duration is 13.258188 ms against
14.545062 ms for the original decoder, a ratio of 0.911525. It wins two of three
paired observations. The prospectively fixed next-step criterion required all
three wins and a median at most two-thirds of the baseline.

The criterion fails. No full-list measurement, timing-guided source adjustment
or measurement rerun follows. Production RawStore, record format, recovery and
native execution remain unchanged. These CPU observations do not establish p95
latency, a mathematical lower bound or an impossibility result for other parsers.

The two prototype scripts were committed locally **before timing** at
`8b51aba16ac005dce4eb3fd180fc66b2abc7d3aa`, based on head
`55d1a10178fa48bf8670a597ce1af756dc896aea`. The exact executed report is preserved
as [W05-RAW-SCAN-VALIDATION-LOCAL.json](W05-RAW-SCAN-VALIDATION-LOCAL.json).

## What cost the prototype attempts to remove

A new RawStore instance reads and validates every historical record. Its scan
retains metadata and discards the decoded `text` value. The prototype attempts to
remove fatal TextDecoder materialization and JSON.parse's decoding/allocation of
that discarded text while still validating every byte.

It recognizes a fixed five-field raw/2 envelope, checks whole-buffer UTF-8 and
validates complete JSON string syntax without producing recovered text. It does
not skip historical bytes, persist validation authority, change scheduling or
change how any existing storage operation reads files.

The implementation still traverses the entire buffer for UTF-8 validity and string
grammar, and allocates temporary Latin1 chunks. The observations do not isolate
those individual costs. The modest median difference and one slower pair provide
no basis for claiming that this implementation solves the historical scan budget.

## All six CPU observations

Each observation validates the same **176 already-loaded actual record buffers /
9,074,840 serialized bytes**. Both arms retain only scan metadata.

| Pair | Execution order | Original decoder ms | Metadata-only decoder ms |
| --- | --- | ---: | ---: |
| 1 | Original, metadata-only | 14.545062 | 13.258188 |
| 2 | Metadata-only, original | 14.730238 | 15.513748 |
| 3 | Original, metadata-only | 12.985031 | 12.573551 |

All six metadata comparisons pass. No observation is removed. The machine-readable
`CPU_FEASIBILITY_OBSERVED` disposition records completion of the study; its
`worthwhileForListStudy: false` records the negative next-step decision.

Environment: local Linux / **Node v24.24.0**. This is not the pinned Node v22.17.1
qualification runner. The three pairs run in one process after correctness controls
and input preparation warm both code paths. Orders are fixed in source. There is
no forced garbage collection or discarded warm-up observation.

The timer includes complete decoder/validator work and metadata projection. It
excludes imports, input loading, comparisons and every filesystem, locking,
publication, cleanup and native operation. No result is subtracted from previous
storage/reducer timings. There are zero model or producer calls.

## Conservative fast-path boundary

The [fast-path module](../../../scripts/dominance/w05-raw-scan-validation-fastpath.mjs)
recognizes format, matching ID, safe integer creation time, later safe integer
expiry and a final string-valued text field, in that fixed order. A bounded
192-byte Latin1 prefix check preserves high bits. Unrecognized field order,
duplicate/unknown/escaped keys, whitespace, a leading BOM and noncanonical
timestamp spellings fall back to the original decoder.

For a recognized envelope, `node:buffer.isUtf8` checks the **complete** buffer.
The entire string payload is checked in chunks of at most **4,096 bytes**.
Literal runs exclude raw control bytes, quotes and escape introducers. Escapes
are exactly the JSON string escapes, including four-digit Unicode escapes.
At most five bytes of unfinished escape carry into the next chunk; the final
chunk must have no carry. The full regexp match must equal the chunk length
because JavaScript `$` can also match before a final line ending.

Latin1 is used only for byte-preserving syntax checks. UTF-8 code points may cross
a chunk boundary because UTF-8 validity is checked on the whole buffer. Escaped
lone surrogates remain valid JSON string content, as in the original reader.
Raw UTF-8 encodings of surrogate code points remain invalid. DEL, C1 characters,
a BOM inside text and U+2028/U+2029 remain legal text.

Payload escape spellings need not be those emitted by JSON.stringify: the narrow
envelope concerns field structure, while every valid JSON string escape remains
supported. Descriptor `stat.size` accounting is retained even when buffer length
differs. No rejected sized-reader length-consistency rule is reintroduced.

Every unsupported representation or fast-path failure returns undefined. The
study invokes the original full decoder outside that catch. Its actual fatal
TextDecoder, JSON.parse and five-key schema body are extracted from the pinned
RawStore source, with only the local TypeScript annotation erased and the awaited
read replaced by the preloaded buffer. The baseline arm applies the same metadata
projection afterward.

The prototype is not connected to RawStore. `get`, publication, verified readback,
locking, recovery, TTL, eviction, filesystem identity/permission checks and the
fixed four-reader scan batches remain unchanged. The chunk bound limits regexp
input/stack exposure; it does not establish an elapsed-time or cancellation
bound. Filesystem failure and native lifecycle qualification are not inferred
from this decoder-only study.

## Preservation evidence

The [study script](../../../scripts/dominance/w05-raw-scan-validation-study.mjs)
passes **407 directed differential controls**. It compares accepted metadata or
the original error constructor, message and cause. Cases include every single
payload byte, all escape boundaries, split UTF-8, odd/even backslashes, raw
controls/quotes, malformed UTF-8, Unicode and surrogate cases, metadata
alternatives, BOM, safe-integer boundaries and differing descriptor-size
accounting. An injected fallback error separately proves that the same thrown
error and cause objects pass through unchanged.

Three isolated in-memory mutations remove whole-buffer UTF-8 validation, string
grammar validation or final escape-carry rejection. Each admits its intended
invalid witness, which both the real prototype and original decoder reject.
The candidate source file is unchanged by these probes.

All **176 actual records** independently match the original decoder's metadata
and reach the fast path before timing is permitted. The CPU process reruns the
same controls, mutations and record checks before collecting its six observations.
An earlier untimed correctness run passed with identical prototype/study hashes.

A separate read-only reviewer reported **10,105 additional finite differential
cases with zero mismatches**: 6,175 short grammar cases, 1,428 chunk-boundary cases,
1,500 seeded fragment strings, 300 canonical arbitrary UTF-16 writer strings,
35 invalid UTF-8 boundary cases, seven accepted legacy representations and
660 header-byte mutations. Results were 4,088 fast-path acceptances, seven fallback
acceptances and 6,010 original rejections. The reviewed source hashes matched the
committed prototype. That review used Node v24.24.0 and completed before the CPU
window. Its review script/output is not persisted here as a separate proof
artifact; the committed machine-readable report contains the 407 directed controls.

## Provenance and replay

Inputs are the baseline growing-store records from sized-reader run 48875948288,
evaluated source `1ebbb5aadb623570d3aee897a7d0600db1affe84`. Every original record
ID, serialized length and SHA-256 is checked against its saved witness.

| Evidence | SHA-256 |
| --- | --- |
| Unchanged RawStore source | `fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4` |
| Original validation body | `ce2f9e1cca6e9cac9e4a74d3557459f6be1f36e131d39cddc559dda5ead5f0d6` |
| Compiled validation body | `897154e4b66be74c47afb34f1a64361ae676b598cd316eacd4b7bc4f99b097ba` |
| Original worker report | `607a312c409bf694de87ed2a32f8f393df032246198ddca49211393d6ac904e3` |
| Fast-path module | `89db1c28f495cdbde9c4401f79df6d7cb875a75939b45a6bab1ea82bf68acc0b` |
| Study script | `aa3f7ebfd896f4b9eaeb91b1e08ae04158e3a2aa62240f0d5dc7a704731a4189` |
| Exact CPU report | `cb0bc8f9b528767d77df1d389c67bab8fdeeebbce3130923e96a477ab510b04c` |

Commands from the committed prototype checkout with development dependencies:

```sh
node scripts/dominance/w05-raw-scan-validation-study.mjs ARTIFACT_ROOT OUTPUT_DIRECTORY correctness
node scripts/dominance/w05-raw-scan-validation-study.mjs ARTIFACT_ROOT CPU_OUTPUT_DIRECTORY cpu
```

The archived report retains the evaluated source commit and all observation
values. A later execution is a new observation, not a reproduction of these
wall-clock times. No CI qualification or production adoption is requested for
this negative feasibility result.

Repository verification after preserving the result: semantic typecheck,
structure check and all six architecture-ledger tests pass. Source/report hashes,
all six observation values, the negative next-step arithmetic and local document
links were checked without repeating the performance measurement.
