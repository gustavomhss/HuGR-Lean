# W03 readable test-report delivery — 12 December 2026

The original implementation was integrated by [#261](https://github.com/gustavomhss/HuGR-Lean/pull/261)
in the 0.10.0 source and published in **0.10.1**. Its five summarized captures
produced 193,287 displayed bytes from 358,346 input bytes (46.06%); none reached
70%. That shortfall and its original receipts remain historical evidence.

The correction is published in **0.10.2** and meets the fixed-cohort gate:
358,346 → 105,934 bytes, **70.44%**, with full recovery footers and 3/5 cases
at 70%. The two diagnostic-heavy exceptions remain included. The
[publication receipt](../../DISTRIBUTION.md#published-0102--artifact-identity)
binds the installed qualification and closed archive; the original 0.9.0 archive
contains neither readable layout. All results here are bytes, not tokens.

## Source correction after the floor was reasserted

The correction groups only known silent passes by suite, removes repeated
presentation labels and confines routine metadata to full raw after explicit
schema/value checks. Unknown values, including nested config/snapshot material,
remain literal. Diagnostics, retries, flaky histories and unknown test records
still retain whole original objects. Fourteen known Playwright skipped specs
compact only their wrappers: every key/value lexeme, ordering relationship and
complete original annotation array remains. Skips never enter the pass count.
The [scope guide](../../TEST-REPORTS.md#routine-metadata-and-unknown-fields)
lists the finite routine metadata rules.

The source/CLI proof uses the same original five summarized captures and a
normal-sized recovery footer containing the original SHA-256 and 32-character
receipt ID. Local raw-store mocks are explicitly source checks, not an installed
capture or publication receipt. No producer or external model is executed.

| Original fixed case | Input bytes | Complete displayed bytes | Byte reduction |
| --- | ---: | ---: | ---: |
| Vitest mixed | 33,471 | 4,758 | 85.78% |
| Vitest retry-dense | 30,606 | 14,373 | 53.04% |
| Playwright small | 9,367 | 1,887 | 79.85% |
| Playwright mixed | 144,873 | 17,556 | 87.88% |
| Playwright retry-dense | 140,029 | 67,360 | 51.90% |
| Fixed five-case total | 358,346 | 105,934 | **70.44%** |

Three of the original five cases reach 70%. The two retry-dense cases remain
below it because their original diagnostic objects stay visible; both remain in
the weighted total. The original Vitest small case now produces a smaller view
too: 2,223 to 643 bytes (71.08%). It is not added to the old cohort to improve
its denominator. All six currently summarized captures total 360,569 original
bytes and 106,577 displayed bytes; four of six reach 70% individually.
These are UTF-8 byte measurements, not model-token or task-time results.

The focused tests require the unchanged 358,346-byte fixed denominator, all five
cases, the complete CLI footer, at least 70% weighted reduction and a majority
of cases reaching the floor. Additional source assertions bind grouped counts
to their actual suites, preserve whole diagnostic records, compare all known
skip lexemes, keep annotation spans exact and prevent unknown/ill-typed metadata
from disappearing. The [0.10.2 publication receipt](../../DISTRIBUTION.md#published-0102--artifact-identity)
records the separate installed qualification and final archive identity. The
historical 0.10.1 receipts below retain their original scope.

## Bounded product decision

The owner approved closing the remaining campaign lanes with readable output,
preserved diagnostics and ordinary access to the full original. The
[test-report view](../../TEST-REPORTS.md) abbreviates only known passed records
that contain no reported diagnostic material. It leaves complete diagnostic,
retry, skip and unknown records visible. Runtime admission currently requires a
smaller complete view; that check does not establish the campaign's reduction
floor. The earlier blanket floor waiver was incorrect. No new runner collection,
external model trial or codec search was used for the published delivery.

The two selected commands are exactly:

```sh
vitest run --reporter=json --config vitest.config.mjs
playwright test --reporter=json --config playwright.config.cjs
```

Archived versions are Vitest 3.2.4 and Playwright 1.56.1. This is an evidenced
grammar scope; the selector does not probe or attest an executable version.
Jest 30.2.0 remains an explicitly retained native control, including its stderr.
No runner, config, argument, stream or exit is changed to make a case eligible.

Selection reuses the [existing captured-shell contract](../../NATIVE-PROCESS-CONTRACT.md):
explicit Linux Bash `-c`, null stdin, distinct output sockets, complete stdout,
exit 0 and empty process stderr. The existing global/configured shell, explicit
shell and `launch` entry share that contract. Direct runners, ordinary pipes,
files, merged descriptors and unrecognized spellings remain native. The common
1 MiB, 2-second idle and 2-second reduction limits and cancellation path remain
in force; no new process or permission policy is introduced.

## Source lineage and preservation

The [fixture source record](../../../fixtures/test-reports/SOURCES.md) identifies
the controlled historical capture at commit
`cc15cd65dddce92e35d68240273332b06010d893`,
[run 48213436840](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48213436840),
[artifact 16240893953](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48213436840/artifacts/16240893953).
The downloaded ZIP SHA-256 is
`f18425e589e721c53ade29891ef8427c78cb5fb83d00a4dead08e72501f85926`.

The exact archived `third-holdout.json` is retained as `source-report.json`.
All 12 capture receipts and 24 stdout/stderr streams remain unchanged, including
the one-invocation records, producer arguments and runner versions. The
[new manifest](../../../fixtures/test-reports/manifest.json) separately records
the readable delivery's expectations. Historical absolute runner paths and the
local replay executable names are distinguished; replay does not claim the
original run exercised the installed shell wrapper.

| Archived cohort | 0.10.1 summary cases | 0.10.1 native cases |
| --- | --- | --- |
| Vitest | mixed, retry-dense | small, failure |
| Playwright | small, mixed, retry-dense | failure |
| Jest | None | small, mixed, retry-dense, failure |
| Total | 5 | 7 |

Vitest small grew under the 0.10.1 readable view. Playwright small was admitted because
the complete view including its receipt is smaller; historical research
eligibility is not used as a new percentage gate. The completed installed proof
records its own original/view/recovery evidence separately from historical scores.

In 0.10.1, all report/suite fields outside the test arrays retained original quoted keys and
exact value spans. Test outcomes reconcile with reporter counts. Vitest's nested
suite totals remain reporter-owned instead of being inferred from file count.
The five summary cases preserve 44 complete diagnostic/skip records, including
eight Vitest passed records with prior `failureMessages` and eight Playwright
flaky specs with original failed/passed results and retry ordinals 0/1.

Vitest does not expose every possible attempt in this JSON shape. A shortened
reported pass therefore makes no first-attempt claim. Playwright abbreviation
requires one expected passed result with retry zero and empty logs, errors,
annotations, tags and attachments. Extra or populated test fields keep the
whole original record; inconsistent or unsupported envelopes retain the whole
source. Native failure reports and nonzero/stderr process outcomes remain exact.

## Implementation and research boundary

The implementation is limited to the pure
[`test-report-summary.ts`](../../../src/profiles/test-report-summary.ts), its
[`CLI selector`](../../../src/cli/test-report-summary.ts), focused tests,
fixtures and shared selector registration. Original readback uses the existing
default `RawStore.putVerified`; no storage format or new activation is added.
The full stdout and its SHA-256 must be recoverable by `hugr-lean recall <id>`
before a smaller view is published. Line-range/search recall follows the
existing [raw contract](../../../src/raw/MANUAL.md).

Current source-span and verified-publication donors are this MIT repository's
structured JSON, Node profile and CLI patterns at
`fc5f8ef87497d207f5458a29c9f3e93afc1b9744`. Reporter grammar is evidenced by
`scripts/dominance/w03-third-holdout.mjs` at the capture commit above. The pinned
[third holdout](https://github.com/gustavomhss/HuGR-Lean/blob/cc15cd65dddce92e35d68240273332b06010d893/docs/plans/operation-dominance/W03-TEST-REPORTS-THIRD-HOLDOUT.md)
and [lexical study](https://github.com/gustavomhss/HuGR-Lean/blob/cc15cd65dddce92e35d68240273332b06010d893/docs/plans/operation-dominance/W03-TEST-REPORTS-LEXICAL.md)
remain historical research. Their encoded views, tokenizer and numerical scores
are not this readable product output or a new published result.

## Finite completion evidence

The focused source oracle pairs original braces while skipping JSON strings,
uses the platform JSON parser for identities, and binds each retained record to
its hierarchy pointer. It does not import the production parser or renderer.
Tests cover escaped diagnostics, CRLF, opaque numeric lexemes, unknown fields,
retry/log/attachment retention, count reconciliation, command refusals and raw
publication failure. A preservation mutation must be caught by those explicit
source-fragment assertions and restored exactly afterward.

The completed combined installed proof used one normal pack/install, labeled its
local emitters as replays, and retained call/stream/redirect receipts. Independent
original-source expectations, full default recall by bytes/SHA-256, native
failure/stderr, unsupported boundaries, malformed/oversized sources, unavailable
storage and pending-recovery cancellation controls passed alongside global
activation and existing report regressions.

[Linux CI 49031304707, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031304707/attempts/1)
passed the combined delivery: 243 + 1 checks, zero skips, four mutation controls,
44 retained captures, 111 invocations and 28 original recalls. Documentation CI
[49031360159](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031360159) passed.
Merge `23329b9890beb21ecde10a4a35831fb016bfa965` records tree
`b342287116203644ac8082e36d9df9e182bf7f02`.

The [closeout receipt](CLOSEOUT-2026-12.md#finite-work-ledger) pins artifact
16641321089 and the normal installed-proof tarball. That tarball is not the
closed release archive. The [published archive and byte readback](../../DISTRIBUTION.md#published-0101--artifact-identity)
complete the separate versioned qualification and publication.
