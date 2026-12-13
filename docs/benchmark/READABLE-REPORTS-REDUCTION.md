# Readable reports: 0.10.1 baseline and published 0.10.2

Status: source and documentation CI, installed preservation/recovery, the
fixed-cohort byte gate and canonical archive qualification passed. Version
**0.10.2** is published with verified npm byte readback and GitHub assets.
The original publication run retains its failed registry readback; a separate
readback-only recovery completed verification without republishing.
The [publication receipt](../DISTRIBUTION.md#published-0102--artifact-identity)
binds source `b927bbec97ed27642575370bd11f95b45444d574` and the closed archive SHA-256
`d1303a0dbcc0c19de2b0f468387de41d1025c5dc3af6f908fb9341c7cdde54ec`. The earlier local renderings are a separate source check.

## Fixed evidence and acceptance

The [baseline manifest](../../scripts/readable-reports-reduction-baseline.json)
freezes all five original summarized test reports and all 18 summarized IaC
captures. It records each input's exact byte count and SHA-256, the published
display size, and the original artifact identity. No source capture was rerun.

The baseline is published **0.10.1**, source
`9783beef56602a31e0baa075327457d492039c28`, archive SHA-256
`93aec43106665125cec1ed14ae2070276c44957ebbb06a278033da056c5d2f5a`.
Its [installed-report artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49035463340/artifacts/16643282909)
contains the original inputs and final displayed outputs. The
[test-report provenance](../../fixtures/test-reports/SOURCES.md) and
[IaC provenance](../../fixtures/iac-events/SOURCES.md) retain producer and
historical capture identities.

All sizes below are **UTF-8 bytes, including the complete SHA-256/recall footer**.
They are not model-token measurements or task-time savings. The earlier local
CLI check mocked storage with a normal-length 32-character receipt ID. Installed
qualification then verified actual persistence, process capture and original
recall on the qualified package; the canonical lane used the closed release
archive. Independent review compares displays with original source bytes
without using the production parser as its oracle.

For **each family separately**, acceptance requires:

- Every original case, input size and input SHA-256 remains in the frozen cohort.
- Weighted reduction is at least 70%: `1 - sum(displayed bytes) / sum(input bytes)`.
- More than half of the original cases individually reach 70%.
- Diagnostic, source-association and raw-recovery requirements remain satisfied.

A refused or weak case cannot be silently removed, and a newly admitted case
cannot improve the old denominator. All output headers and recovery footers
participate in the displayed sizes. Native preservation controls remain in the
broader retained corpus; they are not newly relabeled as compressible inputs.

| Fixed family | Original bytes | 0.10.1 displayed bytes | 0.10.1 reduction | 0.10.2 displayed bytes | 0.10.2 reduction | Cases reaching 70% |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Test reports: 5 | 358,346 | 193,287 | 46.0613% | 105,934 | **70.4381%** | **3 / 5** |
| IaC events: 18 | 211,690 | 93,294 | 55.9290% | 59,718 | **71.7899%** | **18 / 18** |

No baseline case reached 70%. Both 0.10.2 cohorts meet the byte gate on the
qualified installed package and closed release archive, with preservation and
exact original recall checked separately.

## Test reports: every original case

| Original case | Input bytes | 0.10.1 displayed bytes | 0.10.2 displayed bytes | 0.10.2 reduction |
| --- | ---: | ---: | ---: | ---: |
| vitest-mixed | 33,471 | 21,457 | 4,758 | 85.78% |
| vitest-retry-dense | 30,606 | 24,752 | 14,373 | 53.04% |
| playwright-small | 9,367 | 5,191 | 1,887 | 79.85% |
| playwright-mixed | 144,873 | 53,446 | 17,556 | 87.88% |
| playwright-retry-dense | 140,029 | 88,441 | 67,360 | 51.90% |
| **Fixed total** | **358,346** | **193,287** | **105,934** | **70.44%** |

The two retry-dense cases are explicit diagnostic-heavy exceptions to the
individual 70% result. Their complete failure/retry/flaky records stay visible,
and both cases remain in the weighted numerator and denominator. Three of the
five original cases meet 70% individually.

The original **vitest-small** case is newly small enough to summarize:
**2,223 → 643 bytes, 71.08%**. The baseline kept its 2,223 bytes native. This
improvement is reported separately and does not alter the five-case comparison.
All six currently summarized test captures total **360,569 → 106,577 bytes**;
four of the six individually exceed 70%.

The correction counts **289 silent passes** by suite across the fixed five
captures. It preserves all **44 special records**: **30 complete original JSON
objects** and **14 known Playwright skipped specs** whose wrapper layout is
compact. Every key/value lexeme and complete annotation array in those skips
remains original. Failures, prior failure messages, retry order/ordinals, flaky
histories, logs, attachments and unknown record fields stay in whole source
objects. Skips do not become passes.

Each record remains associated with an absolute suite pointer and a relative
record pointer. Reconciled counts replace individual silent-success listings;
names and timings remain in raw. Routine metadata is omitted only under the
[declared finite rules](../TEST-REPORTS.md#routine-metadata-and-unknown-fields).
Unknown or ill-typed values, including nested config/snapshot material, remain
literal. The correction does not infer retry history missing from a reporter.

## IaC events: every original case

| Original case | Input bytes | 0.10.1 displayed bytes | 0.10.2 displayed bytes | 0.10.2 reduction |
| --- | ---: | ---: | ---: | ---: |
| initial-terraform-repeated-events | 10,245 | 4,589 | 2,689 | 73.75% |
| initial-terraform-varied-events | 7,385 | 3,476 | 2,122 | 71.27% |
| initial-tofu-repeated-events | 10,107 | 4,571 | 2,671 | 73.57% |
| initial-tofu-varied-events | 7,282 | 3,458 | 2,104 | 71.11% |
| second-terraform-indexed-events | 9,598 | 4,280 | 2,614 | 72.77% |
| second-terraform-nested-events | 15,527 | 6,370 | 4,236 | 72.72% |
| second-tofu-indexed-events | 9,475 | 4,262 | 2,596 | 72.60% |
| second-tofu-nested-events | 15,374 | 6,352 | 4,218 | 72.56% |
| third-terraform-dependency-events | 9,394 | 4,294 | 2,784 | 70.36% |
| third-terraform-fleet-events | 12,364 | 5,210 | 3,388 | 72.60% |
| third-tofu-dependency-events | 9,276 | 4,271 | 2,761 | 70.24% |
| third-tofu-fleet-events | 12,231 | 5,192 | 3,370 | 72.45% |
| lifecycle-terraform-lifecycle-events | 11,182 | 5,099 | 3,199 | 71.39% |
| lifecycle-tofu-lifecycle-events | 11,039 | 5,076 | 3,176 | 71.23% |
| independent-terraform-mixed-index-events | 13,031 | 5,905 | 3,771 | 71.06% |
| independent-terraform-module-keys-events | 17,740 | 7,515 | 5,147 | 70.99% |
| independent-tofu-mixed-index-events | 12,873 | 5,882 | 3,748 | 70.88% |
| independent-tofu-module-keys-events | 17,567 | 7,492 | 5,124 | 70.83% |
| **Fixed total** | **211,690** | **93,294** | **59,718** | **71.79%** |

The correction replaces repeated labels with named tab-separated columns. A
provider is declared once for the entire table only when its original quoted
lexeme is identical in every change row. Mixed providers or different escaped
spellings retain a per-row provider column. This is a readable shared field,
not an opaque value dictionary.

All **424 planned changes**, including **90 replacements**, retain source line,
timestamp, resource address, action, reason and provider association. All
**44 other event records** remain literal in source order, including diagnostic
and output metadata. Absent reason stays distinct from an empty or literal
`"absent"` reason. Original native counts still reconcile with every change.
The [IaC scope guide](../IAC-PLAN-EVENTS.md) specifies the unchanged command,
grammar and completed-capture boundaries.

## Completed qualification and publication

Focused tests, preservation mutations, independent source review and installed
qualification support these results. They cover grouped counts and context, unknown metadata,
exact diagnostic spans, skip annotations, provider sharing and literal events.
The complete original still uses the existing verified raw store and recall
interface; process identity, argv, exit/signal behavior and transport admission
remain unchanged.

The [source qualification](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49046820827)
passed 261 contract checks, one descriptor check and seven mutation controls;
its ordinary installed replay retained 44 sources, 111 invocations and 29 exact
recalls. The [canonical release](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49047468960)
and [readback receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49050539566)
qualify the separate closed archive. The [distribution ledger](../DISTRIBUTION.md#published-0102--artifact-identity)
keeps those artifact identities distinct. The [campaign ledger](../plans/operation-dominance/CLOSEOUT-2026-12.md)
records completion of this bounded reduction item; broader operations remain separate.
