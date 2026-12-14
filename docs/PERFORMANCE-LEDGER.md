# Performance evidence ledger

This closeout reconciles existing results without rerunning captures or inference.
The [feature registry](FEATURES.md) is the source inventory. The latest verified
publication is **0.10.2**. [PR #276](https://github.com/gustavomhss/HuGR-Lean/pull/276) is integrated at
[`f84a0bcaca0ffcd0456f2b332a58b3648b4a1421`](https://github.com/gustavomhss/HuGR-Lean/commit/f84a0bcaca0ffcd0456f2b332a58b3648b4a1421), not published.
The [machine-readable overlay](PERFORMANCE-LEDGER.json) indexes distinct evidence
boundaries; it is not an exhaustive current-version measurement campaign.

## Measured records

| Capability and boundary | Status | Unit | Native → display or task total | Reduction | Evidence |
| --- | --- | --- | ---: | ---: | --- |
| Docker replica groups — Explicit Linux Bash shell, real daemon; five observations incl. two refusals | integrated unreleased | local_display_tokens | 9,671 → 2,383 | 75.36% | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49193468280/artifacts/16709189003) |
| Docker replica groups — Five frozen workloads incl. two refusals; installed explicit shell | integrated unreleased | local_display_tokens | 9,290 → 2,239 | 75.90% | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49193468280/artifacts/16708539933) |
| Grouped Turbo identical inventories — One retained 32-task grouped capture; installed explicit shell | integrated unreleased | utf8_display_bytes | 50,772 → 9,911 | 80.48% | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49193468260/artifacts/16709705631) |
| Exact Jest JSON — Retained Jest 30.2.0 contract; native stderr; separate cohort | integrated unreleased | not measured here | — | — | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49193468204/artifacts/16708879819) |
| Vitest/Playwright reports — Five fixed reports incl. retry-dense exceptions; exact published archive | published 0.10.2 | utf8_display_bytes | 358,346 → 105,934 | 70.44% | [receipt](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/READABLE-REPORTS-REDUCTION.md) |
| Completed IaC plan events — 18 fixed reports; exact published archive | published 0.10.2 | utf8_display_bytes | 211,690 → 59,718 | 71.79% | [receipt](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/READABLE-REPORTS-REDUCTION.md) |
| Mixed TAP marginal-summary guard — Three tasks; native/candidate same initial bytes; complete provider totals | integrated partial improvement | provider_task_tokens | 23,771 → 23,796 | -0.11% | [receipt](https://github.com/gustavomhss/HuGR-Lean/pull/272) |
| Older Docker roster research — Nine questions; 31 calls across three arms; not current implementation | archived research | provider_task_tokens | 22,672 → 21,714 | 4.23% | [receipt](https://github.com/gustavomhss/HuGR-Lean/pull/247) |
| GH Actions matrix logs — Published 0.8.0 managed Linux Bash; named captured matrix log | historical published 0.8.0 | local_display_tokens | 2,034,193 → 3,288 | 99.84% | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48158790251/job/147821300610) |
| Earlier Turbo warning index — Separate hosted 32-task report replay; not #276 capture | historical | utf8_display_bytes | 1,996,476 → 1,192,511 | 40.27% | [receipt](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/turbo-warnings.md) |

The Jest cohort is separate: the combined installed report proof covers 265
contracts plus a descriptor test, nine restored mutations, 44 retained cases,
125 invocations, 34 exact recalls and 81 controls. These are not Jest-only counts
or a Jest-specific reduction claim. Docker includes native refusals in both
five-case totals. Grouped Turbo is not a default-build metric. TAP uses 25 more
task tokens than native, but 42,076 fewer than the simultaneous 0.10.2 control;
its strict result remains partial improvement.

## Full inventory and unknowns

- [Coverage](COVERAGE.md), [feature ledger](FEATURES.md) and [distribution](DISTRIBUTION.md)
  define admission and publication. They are not performance measurements.
- [Extension results](benchmark/EXTENSION-RESULTS.md) and
  [evidence availability](benchmark/EVIDENCE-AVAILABILITY.md) preserve HTTP,
  Kubernetes and earlier measurement scopes and missing inputs.
- [Frozen 0.8.0 ledger](https://github.com/gustavomhss/HuGR-Lean/blob/d8b190f0af1943fd0d430ed4d17cacaf7bdbf73d/docs/PERFORMANCE-LEDGER.md) and
  [PR #236](https://github.com/gustavomhss/HuGR-Lean/pull/236) retain the 937-workload campaign, overlapping inventory,
  latency samples and negative or unmeasured lanes. Its numbers cannot become
  current-version claims.
- [Historical utility census](evidence/MODEL-UTILITY-CLOSEOUT-20261212.md)
  covers 55/55 transforming presentations with linked evaluation evidence,
  not universal economic success. #276 task economics remain unproven.
- Unmeasured current-version profile, host, latency and task-cost cells remain
  unknown. No website update is authorized.

Use weighted sums including refusals and complete receipts. Never convert bytes
to tokens, equate display tokens with total provider consumption or promote
historical codec experiments. See the [campaign closeout](plans/NOISE-CAMPAIGN-CLOSEOUT-20261213.md).
