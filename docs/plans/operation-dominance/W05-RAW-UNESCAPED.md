# W05 — unescaped raw-record encoding feasibility

## Prospective scope

The completed [Muse task trial](W05-GRAPHQL-MUSE-V4-RESULT.md) establishes bounded task utility. The next engineering question is whether the cost of validating historical recovery records can be reduced substantially while retaining complete validation. This is an **additive, pure-codec feasibility experiment**, not a production RawStore change or an installed-latency result.

Base: `eaf186a02e4a38171d73d3ef20e81e8051aef46a`. Production `src/raw/index.ts` remains byte-identical, SHA-256 `fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4`. All previous studies and the completed Muse trial remain unchanged. No model or producer calls are part of this experiment.

The [sized-reader diagnosis](W05-GRAPHQL-SIZED-RESULT.md) attributes about 90% of instrumented publication time at 176 records to the full historical scan. The current scan reads each file, validates its UTF-8/JSON/schema, then discards the decoded text. Scheduling, reader substitution, metadata grammar parsing and repeated-payload proof reuse have already been evaluated; their preserved results do not establish the required installed latency. The [proof-reuse experiment](W05-RAW-SCAN-PROOF-REUSE.md) also regressed on distinct payloads.

This experiment changes the stored grammar for newly encoded, well-formed Unicode strings. It removes escaping and unescaping of the historical text for every such record, including distinct text. It adds no persisted validity cache, metadata-only trust, daemon, background service or dependency. A future store reader would still read the entire current file and validate every current payload byte.

## Explicit experimental format

The pure codec exports `encodeUnescapedRecord({id,createdAt,expiresAt,text})`, `scanUnescapedRecord(buffer,expectedId)` and `decodeUnescapedRecord(buffer,expectedId)`.

| Frame component | Definition |
| --- | --- |
| Magic | 16 ASCII bytes: `HUGR-LEAN/RAW/3` followed by LF |
| Header length | Four-byte unsigned big-endian integer, 1 through 512 |
| Header | Exactly that many UTF-8 bytes; canonical JSON with only `format`, `id`, `createdAt`, `expiresAt`, `payloadBytes`, in that order |
| Format value | `hugr-lean/raw/3` |
| Identifier | The expected 32-character lowercase hexadecimal ID |
| Timestamps | Safe-integer, nonnegative creation time; safe-integer expiry strictly after creation |
| Payload size | Safe nonnegative integer equal to every remaining byte in the frame |
| Payload | Unescaped UTF-8 text; no terminator or ignored suffix |

The decoder validates the entire header, exact canonical serialization, complete framing and all payload UTF-8 before accepting metadata. The bounded header avoids unbounded metadata parsing. Duplicate/alternate header members, truncated framing, mismatched IDs or lengths, invalid timestamps, malformed UTF-8 and trailing bytes reject. Scans retain only metadata; actual decode preserves the complete string, including a leading payload BOM, embedded NUL and newlines.

Existing `raw/2` inputs use the original fatal UTF-8, JSON parsing and five-field schema behavior. Valid noncanonical legacy JSON remains valid, including its existing duplicate-key interpretation; this prototype does not tighten old grammar silently. A JavaScript string containing a lone surrogate cannot be represented losslessly as ordinary UTF-8: its writer path falls back to the exact original five-field `raw/2` JSON serialization. No existing file is rewritten or migrated.

`bytes` in the pure codec means the actual supplied frame length. A future storage adapter must explicitly account for its physical serialized bytes and preserve descriptor-size, race, read/close failure and quota semantics; a preloaded-buffer study does not establish those filesystem properties. Filenames, mixed-store admission, lock/crash behavior, publication, verified readback, TTL and eviction remain unchanged production concerns, not newly qualified behavior here.

## Pinned inputs and declared cohorts

Reuse the complete original sized-reader archive from source `1ebbb5aadb623570d3aee897a7d0600db1affe84`, run `48875948288`, attempt 1, artifact `16568264596`. Its overall run conclusion is **failure because the numerical gates failed**; its retained baseline records remain valid pinned inputs. Preserve that distinction.

| Input | Identity |
| --- | --- |
| Original ZIP bytes | 10,227,346 |
| Original ZIP SHA-256 | `560e5271a8761903f93773c394596107388c0267477a7d36d24160d354527e8b` |
| Archive entries / expanded bytes | 2,692 / 94,635,207 |
| Baseline growing-store worker report SHA-256 | `607a312c409bf694de87ed2a32f8f393df032246198ddca49211393d6ac904e3` |
| Baseline decoder-body SHA-256 | `ce2f9e1cca6e9cac9e4a74d3557459f6be1f36e131d39cddc559dda5ead5f0d6` |

Every original ID, record hash, serialized length and source text must match the retained receipt before use. The **repeated cohort** uses all 176 original records / 9,074,840 serialized bytes. Their 22 distinct payloads repeat eight times each. Repetition is disclosed, not assumed representative of every store.

The **distinct cohort** appends the zero-based ordinal as exactly eight ASCII hexadecimal characters to each decoded text, retaining its original ID and timestamps, and then produces each arm's encoding. It has 176 distinct payloads. This matches the prior distinct-input construction, but no prior timing is reused as a control. Preserve the suffix, source binding, exact encoded bytes/hash and physical size for each arm. These are synthetic RawStore text inputs, not new GraphQL task samples.

Both arms represent the same text and metadata. They deliberately have different serialized bytes: original `raw/2` JSON versus the explicit candidate encoding. Report both physical byte totals and all legacy-fallback counts. Encoding is performed outside the scan timer because the question concerns previously written records; writer cost is not measured or assumed free.

## Correctness before measurement

Run focused codec controls and all input round trips before any CPU observation. Cover exact empty/ASCII/Unicode/BOM/NUL/newline strings, valid legacy alternative encodings and lone-surrogate fallback. Refusal witnesses must include bad header/magic/framing, duplicate/extra members, unsafe or reversed timestamps, mismatched IDs, wrong payload length, invalid UTF-8 near the end and extra suffix bytes. Validate all 352 paired input records and compare recovered text/metadata with the original source. Input buffers must remain unchanged.

Isolated mutations must fail their intended assertions for skipped full-payload UTF-8 validation, skipped exact payload length and skipped expected-ID checking. An unrelated import/parser failure is not a successful mutation witness. Keep the ordinary codec/source unchanged and preserve each substitution and observed failure. Correctness failures stop the CPU phase.

The original decoder is extracted from the frozen production source. The transformation only removes its TypeScript `unknown` annotation and substitutes the preloaded buffer for `await handle.readFile()`, as in the prior CPU studies. Both timed arms retain metadata only; the original arm must not keep every decoded historical text alive through the pass.

## One fixed CPU experiment

Execution occurs once in Linux CI, using **Node 22.17.1**, after the codec, controls, study, workflow and this protocol are committed. Record the source commit/hashes, runtime, CPU, platform and complete input bindings. A fresh output directory and the first/only workflow run preserve the single-experiment boundary. Local correctness checks are permitted; local timing is not part of this protocol.

Use **six fixed pairs**: three on the repeated cohort and three on the distinct cohort, interleaved. Alternate the first arm within each cohort; opposite cohorts start in opposite orders, yielding three original-first and three candidate-first pairs overall. Every pass validates all 176 records. Retain all **12 CPU observations**, in execution order. The odd number per cohort means its first-arm counts are 2/1, not individually balanced.

The timer includes the complete per-record decoder/validator and projection/retention of metadata. It excludes input reading, candidate encoding, process/import startup, independent correctness comparisons, source checks and artifact writes. Correctness checks precede timing and therefore exercise the code beforehand; there is no extra warm-up/discard phase or forced garbage collection. No favorable-result resubmission, iteration tuning or replacement of slow observations is allowed. Recompute and assert all metadata after each measured pass.

The prospective continuation criterion is deliberately substantial: **all six pairs must favor the candidate, and the ratio of candidate median to original median must be at most one-third in each cohort**. A smaller improvement does not justify introducing a record format. Failure records `HOLD` and ends this experiment. Passing permits only `CONTINUE_TO_STORAGE_FEASIBILITY`; it does not authorize a performance claim for the installed store or promote production code.

Keep medians, all individual durations, validation counts, encoding/physical-byte counts, errors and exact result bindings. These CPU timings are not p95, a formal lower bound, the complete installed reducer cost or native command overhead. Do not subtract them from previous list/reducer quantiles.

## Required boundary after a positive result

A positive CPU result would justify a separately scoped fresh-instance storage implementation/experiment covering mixed legacy/new records, every filesystem check, actual EOF/full reads, error and close-failure identity, draining, permissions, lock/crash behavior, TTL, physical-byte quota and publish-before-evict verification. Existing records retain their old validation cost. Per-record filesystem overhead may still prevent the target; no packed container or migration is implicitly included.

The original installed **p95 below 10 ms** objective remains open. A later current-display comparison must account for the numeric/POST renderer's **24 admissions among 38 cases**, not reuse the older 22-admission assertions: eight rounds imply 192 admitted observations per arm/scenario, 1,216 total paired reducer calls, 768 admitted recall checks and 448 refusals. Closing that narrow reducer gate would still not, by itself, establish the roadmap's complete native overhead target.

Keep PR #245 draft for lead review under `AGENTS.md`. The Muse result, historical negative storage studies, production RawStore, public options, legacy files, dependencies and qualified native routes remain intact throughout this feasibility experiment.
