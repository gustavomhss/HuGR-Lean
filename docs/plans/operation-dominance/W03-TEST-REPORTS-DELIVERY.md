# W03 readable test-report delivery — 12 December 2026

Status: integrated source for the next **0.10.0 candidate**, not yet published.
Final combined installed-package evidence, byte results, Linux CI and release
identity remain pending. The common [December closeout](CLOSEOUT-2026-12.md)
owns those results. The published 0.9.0 archive is a separate artifact and does
not include this addition.

## Bounded product decision

The owner approved closing the remaining campaign lanes with readable output,
preserved diagnostics and ordinary access to the full original. The
[test-report view](../../TEST-REPORTS.md) abbreviates only known passed records
that contain no reported diagnostic material. It leaves complete diagnostic,
retry, skip and unknown records visible. There is no percentage floor and no
new runner collection, external model trial or codec search in this delivery.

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

| Archived cohort | New summary cases | Native cases |
| --- | --- | --- |
| Vitest | mixed, retry-dense | small, failure |
| Playwright | small, mixed, retry-dense | failure |
| Jest | None | small, mixed, retry-dense, failure |
| Total | 5 | 7 |

Vitest small grows under the readable view. Playwright small is admitted because
the complete view including its receipt is smaller; historical research
eligibility is not used as a new percentage gate. Final installed measurements
must be recorded separately and are still pending.

All report/suite fields outside the test arrays retain original quoted keys and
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

The final combined installed proof must use one normal pack/install, label its
local emitters as replays, and preserve each call/stream/redirect receipt. It
must bind the displayed records to independent original-source expectations,
verify full default recall by byte count and SHA-256, and retain native nonzero,
stderr, unsupported-boundary, malformed/oversized, unavailable-store and
pending-recovery cancellation outcomes. Global activation and existing report
regressions share that finite proof.

These installed and final Linux CI results are pending. The closeout must pin
the qualified candidate, actual tarball and evidence identities before any
release claim. Source capture success and historical research scores do not
substitute for those final receipts.
