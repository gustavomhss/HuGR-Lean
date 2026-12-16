# Performance evidence ledger

This closeout reconciles existing results without rerunning captures or inference.
The [feature registry](FEATURES.md) is the source inventory. The [distribution ledger](DISTRIBUTION.md) tracks the latest verified publication.
The [0.12.1 publication receipt](DISTRIBUTION.md#published-0121--artifact-identity) records the scope of this closeout.
The [complete task study](benchmark/agent-tasks/README.md) used 0.11.0 reports.
With an 8,192-token response limit both conditions scored 8/8. The total fell
from 67,115 to 39,559 tokens. The release decision used 18.80% more tokens
with Lean. At 2,048 tokens each condition scored 4/8.

For 0.11.0, [PR #276](https://github.com/gustavomhss/HuGR-Lean/pull/276) is integrated at
[`f84a0bcaca0ffcd0456f2b332a58b3648b4a1421`](https://github.com/gustavomhss/HuGR-Lean/commit/f84a0bcaca0ffcd0456f2b332a58b3648b4a1421), and published through [#277](https://github.com/gustavomhss/HuGR-Lean/pull/277). The [publication receipt](DISTRIBUTION.md#published-0110--artifact-identity) binds the final tagged archive.
The [machine-readable overlay](PERFORMANCE-LEDGER.json) indexes distinct evidence
boundaries; it is not an exhaustive current-version measurement campaign.

## Measured records

| Capability and boundary | Status | Unit | Native → display or task total | Reduction | Evidence |
| --- | --- | --- | ---: | ---: | --- |
| Docker replica groups — Explicit Linux Bash shell, real daemon; five observations incl. two refusals | published 0.11.0 (integration evidence) | local_display_tokens | 9,671 → 2,383 | 75.36% | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49193468280/artifacts/16709189003) |
| Docker replica groups — Five frozen workloads incl. two refusals; installed explicit shell | published 0.11.0 (integration evidence) | local_display_tokens | 9,290 → 2,239 | 75.90% | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49193468280/artifacts/16708539933) |
| Grouped Turbo identical inventories — One retained 32-task grouped capture; installed explicit shell | published 0.11.0 (integration evidence) | utf8_display_bytes | 50,772 → 9,911 | 80.48% | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49193468260/artifacts/16709705631) |
| Exact Jest JSON — Retained Jest 30.2.0 contract; native stderr; separate cohort | published 0.11.0 (integration evidence) | not measured here | — | — | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49193468204/artifacts/16708879819) |
| Docker replica groups — Frozen replay on the closed 0.11.0 archive; five cases incl. two refusals | published 0.11.0 (tagged archive) | local_display_tokens | 9,290 → 2,246 | 75.82% | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342/artifacts/16763006028) |
| Grouped Turbo — Retained 32-task grouped replay on the closed 0.11.0 archive | published 0.11.0 (tagged archive) | utf8_display_bytes | 50,772 → 9,911 | 80.48% | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342/artifacts/16763006028) |
| Vitest/Playwright reports — Five fixed reports incl. retry-dense exceptions; exact published archive | published 0.10.2 | utf8_display_bytes | 358,346 → 105,934 | 70.44% | [receipt](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/READABLE-REPORTS-REDUCTION.md) |
| Completed IaC plan events — 18 fixed reports; exact published archive | published 0.10.2 | utf8_display_bytes | 211,690 → 59,718 | 71.79% | [receipt](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/READABLE-REPORTS-REDUCTION.md) |
| Mixed TAP marginal-summary guard — Three tasks; native/candidate same initial bytes; complete provider totals | published 0.11.0 (partial improvement; historical task evidence) | provider_task_tokens | 23,771 → 23,796 | -0.11% | [receipt](https://github.com/gustavomhss/HuGR-Lean/pull/272) |
| Older Docker roster research — Nine questions; 31 calls across three arms; not current implementation | archived research | provider_task_tokens | 22,672 → 21,714 | 4.23% | [receipt](https://github.com/gustavomhss/HuGR-Lean/pull/247) |
| GH Actions matrix logs — Published 0.8.0 managed Linux Bash; named captured matrix log | historical published 0.8.0 | local_display_tokens | 2,034,193 → 3,288 | 99.84% | [receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48158790251/job/147821300610) |
| Earlier Turbo warning index — Separate hosted 32-task report replay; not #276 capture | historical | utf8_display_bytes | 1,996,476 → 1,192,511 | 40.27% | [receipt](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/benchmark/turbo-warnings.md) |

The tagged-archive proof binds the published SHA-256 `7c13a0d66642acf8a4306c72a6470d76d6f844b329b925127c7d86035430071a` to [14 successful prepublication jobs](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342) and [byte-exact npm recovery](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49315285582). The combined published report lane passed 44 cases, 125 invocations, 34 recalls and 81 controls. The earlier live daemon result remains an integration observation, not a new daemon run on the published archive.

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
