# W05 — unescaped record CPU result

**Disposition: CONTINUE_TO_STORAGE_FEASIBILITY. Production and installed latency remain HOLD.**

The explicit raw/3 encoding passed the prospectively fixed CPU screen in the first [Linux CI run 48923137439](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48923137439), job `150466962621`, attempt 1. Evaluated source: `a9bde71c7e11b0b807e32d64cc2cd48c7f204a31`. The [protocol](W05-RAW-UNESCAPED.md), codec, controls and study were committed before measurement. No timing was performed locally or repeated afterward.

## Actual paired observations

Each observation validates all 176 preloaded records and retains metadata only. Both arms represent the same recovered text, ID and timestamps; the serialized formats and physical sizes intentionally differ. These are decoder/validator CPU measurements, excluding filesystem access, locks, publication, writer encoding, imports and independent checks.

| Cohort | Original raw/2 median | Candidate median | Candidate/original | CPU reduction | Paired wins |
| --- | ---: | ---: | ---: | ---: | ---: |
| Repeated text | 14.042098 ms | 1.435539 ms | 0.102231 | 89.776891% | 3/3 |
| Distinct text | 13.497890 ms | 1.224117 ms | 0.090690 | 90.931049% | 3/3 |

The observed median factors are approximately **9.78x** and **11.03x**. Both ratios are below the fixed maximum of one-third, and all six pairs favor the candidate. This meets the criterion for investigating storage integration. It is not a p95 measurement or an installed speedup claim.

All twelve observations remain in their original order:

| Pair | Cohort | First arm | Original CPU ms | Candidate CPU ms |
| --- | --- | --- | ---: | ---: |
| 1 | Repeated | Original | 13.821936 | 1.435539 |
| 2 | Distinct | Candidate | 14.258717 | 1.444443 |
| 3 | Repeated | Candidate | 14.042098 | 1.214073 |
| 4 | Distinct | Original | 13.382641 | 1.208503 |
| 5 | Repeated | Original | 16.272123 | 1.598160 |
| 6 | Distinct | Candidate | 13.497890 | 1.224117 |

The inputs and code paths were exercised by correctness checks before timing. No additional warm-up/discard phase or forced garbage collection was used. These are three finite pairs per cohort on one runner; no confidence interval, universal ratio or cross-run comparison is claimed.

## What changed and what was preserved

The candidate stores well-formed Unicode text as an exact-length unescaped UTF-8 payload following a bounded canonical header. Each scan validates all current bytes, including full payload UTF-8, without materializing and JSON-unescaping the historical text. This differs from the rejected repetition-dependent proof cache: the new grammar removes that work for distinct records too.

Existing raw/2 input retains its full legacy decoder. Lone-surrogate JavaScript strings fall back to the original raw/2 writer so their code units remain exact. Raw/3 payload decode preserves a leading BOM, NUL, embedded newlines and Unicode. There is no runtime format adoption, migration, persisted cache or change to production RawStore in this result.

| Cohort | Records | Original serialized bytes | Candidate serialized bytes | Candidate encodings |
| --- | ---: | ---: | ---: | --- |
| Repeated | 176 | 9,074,840 | 8,188,472 | 176 raw/3, zero fallback |
| Distinct | 176 | 9,076,248 | 8,189,880 | 176 raw/3, zero fallback |

The repeated corpus has 22 different payloads, each repeated eight times. The distinct corpus appends the declared eight-character hexadecimal ordinal to each original text. The candidate saves 886,368 physical bytes in each cohort. These are stored-byte counts, not model-token savings. Encoding/writer time remains unmeasured. Legacy fallback is exercised by separate controls rather than present in these timed schema inputs.

## Correctness and provenance

- **14/14 codec tests** pass, with no failures, skips, cancellations or todos. The exact successful TAP and committed test source are bound into the study.
- **19 study controls** pass, including exact legacy grammar, full input round trips and input preservation. All 352 paired records recover the same text and logical metadata; each arm's physical byte accounting is checked separately.
- **Three isolated mutation witnesses** fail their intended assertions: omitted complete payload UTF-8 validation, omitted exact payload length and omitted expected-ID validation. Their substitutions, changed-source hashes and assertion errors are retained. The ordinary codec remains unchanged.
- All original source, record and recall bindings from the sized-reader input, including their timestamps, are preserved. The historical input run remains explicitly recorded as failure of its numerical gates; it is not relabeled successful.
- Typecheck, structure, build and **14 architecture/documentation tests** pass in this CI. Production RawStore retains SHA-256 `fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4`.

Post-run review independently recomputes all paired wins, medians and continuation decisions, verifies every encoded file and original source/recall binding, and checks the executed source snapshot. The [reconciliation receipt](W05-RAW-UNESCAPED-RECONCILIATION.json) distinguishes those read-only checks from the original measured run. No benchmark, model, producer, native invocation or timing rerun is part of reconciliation.

## Complete evidence

Artifact **16593633190**, `dominance-w05-raw-unescaped-a9bde71c7e11b0b807e32d64cc2cd48c7f204a31-48923137439-1`, contains **544 files**, **11,696,507 compressed bytes** and **36,711,960 uncompressed bytes**. The original ZIP is retained. It includes all 352 candidate encodings, 176 distinct raw/2 encodings, the original input ZIP, complete observations/metadata, controls and logs. The source snapshot contains all five activation files plus the unchanged production RawStore, including the workflow file.

| Evidence | SHA-256 |
| --- | --- |
| Complete result ZIP | `dbf56787a2534f6ab06ea8ffb01dd94649b3a4c20a344003e5be25c6871214d2` |
| Actual study report | `b906548d04bde30a64ccd0c0fce1ee0fcd0a1a1b3b55d107262c666b535266ce` |
| Evaluated codec | `d081ac10472d900ea233a50f7b4200c46878841a2eca489d1f56a72e7de9c0c7` |
| Evaluated study | `caf54bb7bc44752c6df006fefd7a683f2bc2472a8bc43d4ea7dadc2657c61c32` |
| Focused test TAP | `2ff7f3fe9142b49510051337649b481f0eaecca6212fd8adc22286c9ee2ae660` |

Environment: Ubuntu 24.04, Node v22.17.1, Linux x64 kernel `7.0.0-1018-aws`, reported Intel Xeon 6975P-C, four logical CPUs and 16,464,273,408 bytes of memory.

## Next boundary

The CPU margin warrants the separately declared [full-list storage feasibility study](W05-RAW-UNESCAPED-STORE.md). That work must include actual files, fresh instances, the existing lock/scan/cleanup path and mixed legacy/new populations. It will test whether filesystem overhead consumes the CPU gain. Current raw/2 populations retain their earlier cost, and the complete installed reducer/native overhead remains unqualified. The original strict p95 below 10 ms target is unchanged.
