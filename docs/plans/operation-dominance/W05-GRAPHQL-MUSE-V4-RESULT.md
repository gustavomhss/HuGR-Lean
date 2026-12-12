# W05 Muse V4 — observed task-utility result

**Disposition: the authorized eight-pair utility trial PASS; production HOLD.**

The original-schema arm and compact-view arm both answered **8/8 tasks correctly on their first response**. Complete provider-reported consumption fell from **80,343 to 23,837 tokens**, a **70.330956%** reduction. All 16 submitted requests completed with the requested Muse model through Meta, with **USD 0** reported cost. There were no model-requested recoveries, corrections, transport retries or repeated slots.

Evaluated source: `f6174eb2d94a1c843e6f8e23b54eea44e40454ed`. [Linux CI run 48918982302](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48918982302), job `150453087940`, attempt **1**, completed successfully. The [prospective Muse protocol](W05-GRAPHQL-MUSE-V4.md) predates that execution. This document and the [reconciliation receipt](W05-GRAPHQL-MUSE-V4-RECONCILIATION.json) record its result without changing the evaluated sources or repeating the trial.

## Exact model and task scope

The owner authorized one synthetic trial of at most 48 calls at USD 0 and replaced Nemotron with Muse. The requested informal name “Muse Ember 3” was resolved before execution to the available official identifier **`meta/muse-ember-1.1:free`**. The [official model page](https://openrouter.ai/meta/muse-ember-1.1:free) and retained public catalog admission identify Muse Ember 1.1; this result does not claim an Ember 3 execution. Every actual response reports exactly `meta/muse-ember-1.1:free` and provider `Meta`.

Both arms used the same model configuration, context, practical query task and optional `read_original_schema` tool. The original alternating arm order was retained. Only the schema presentation differs within each task pair: the original installed output versus the complete compact output, including its actual recovery footer. Temperature zero, requested low reasoning, 16,384 maximum completion tokens, exact Meta routing, zero price caps and disabled provider fallback were fixed before execution.

The eight tasks cover transit, coursework, energy and observatory applications. They use the unchanged [V4 preparation](W05-GRAPHQL-TASK-V4-RESULT.md), source `0e63f92cfd560e1a2a5a0854f9dcdc9b73eac9ac`, including all 16 prompt files, captured views, eight raw records, private expected results and original expiry. A separate Muse binding changes the provider configuration and initial-payload hashes without rewriting the original packet. This run made **no new producer/capture requests**.

## Complete task consumption and correctness

These counts come from the 16 actual raw provider responses, not a local tokenizer estimate. All prompt and completion usage is retained. Reasoning tokens are already included in completion tokens, and cached prompt tokens are already included in prompt tokens; neither subset is added or subtracted again.

| Metric | Original-schema arm | Compact-view arm |
| --- | ---: | ---: |
| Completed tasks | 8 | 8 |
| Correct first response | 8/8 | 8/8 |
| Correct first actual answer | 8/8 | 8/8 |
| Correct final answer | 8/8 | 8/8 |
| Prompt tokens | 77,643 | 20,271 |
| Completion tokens, including reasoning | 2,700 | 3,566 |
| Total task tokens | **80,343** | **23,837** |
| Reasoning subset of completion | 2,009 | 2,877 |
| Cached subset of prompt | 3,372 | 2,604 |
| Model-requested original recoveries | 0 | 0 |
| Diagnostic corrections | 0 | 0 |
| Reported cost, USD | 0 | 0 |

The compact arm consumed **866 more completion tokens** while saving **57,372 prompt tokens**, for a net saving of **56,506 tokens**. All eight pairs consumed fewer total tokens, with no first-answer or final-answer regression. Accounting covers all **104,180 tokens** across both arms, with **zero requests of unknown usage** and complete optional reasoning/cache breakdowns.

| Task | Original source layout | Original task tokens | Compact task tokens | Total-token reduction |
| --- | --- | ---: | ---: | ---: |
| transit-departures | compact | 7,844 | 3,068 | 60.8873% |
| transit-stop | formatted | 11,764 | 2,758 | 76.5556% |
| coursework-queue | formatted | 13,324 | 2,978 | 77.6494% |
| coursework-learner | compact | 8,426 | 3,061 | 63.6720% |
| energy-trend | compact | 7,428 | 3,144 | 57.6737% |
| energy-meter | formatted | 11,379 | 2,849 | 74.9627% |
| observatory-batches | formatted | 12,382 | 3,115 | 74.8425% |
| observatory-target | compact | 7,796 | 2,864 | 63.2632% |

| Layout cohort | Pairs | Original task tokens | Compact task tokens | Total-token reduction |
| --- | ---: | ---: | ---: | ---: |
| Already compact JSON | 4 | 31,494 | 12,137 | **61.4625%** |
| Formatted JSON | 4 | 48,849 | 11,700 | **76.0486%** |
| Pooled observed consumption | 8 | 80,343 | 23,837 | **70.3310%** |

The pooled percentage is a ratio of total token counts, not the mean of the eight percentages. Individual savings range from **57.6737% to 77.6494%**. The prospective task-utility criterion required lower total consumption with preserved answers; it did not require 70% savings in each task or layout. The separate preparation's **79.3531% complete-output reduction** uses local `o200k_base` counts and measures a different quantity. Neither number promises 70% savings on every real task. Original recovery remains a legitimate supported action when the task requires it.

## Answer validation and evidence reconciliation

A separate offline answer review inspected all 16 actual queries, checked their response/request hashes, and executed each against the three frozen private worlds. **All 48 answer/world executions matched the complete expected result exactly**, including nested list structure, nulls, union branches, aliases and server defaults. This independently checks complete results in addition to the existing required-field grader. The 24 frozen reference/world executions also matched the expected data. All 16 regraded outcomes agree with the stored first-response, first-answer and final-answer flags.

Seven task pairs returned byte-identical answer text. The `transit-stop` pair differs only in an optional operation name; all eight pairs produce the same query after normalizing that permitted difference. No concrete query defect was found. The three worlds per task are semantic checks on the same generated query, not three independent model samples.

Offline usage review recomputed consumption directly from every raw response and checked the exact model/provider, request configuration, initial payload hashes, prompt messages, response finish state, zero cost, reasoning/cache subsets and paired/cohort totals. The original packet and nested input ZIPs remain exact. Binding provenance was reviewed by its author and is identified as such; actual conversation and byte reconciliation is separate evidence. The answer reviewer authored the new activation workflow, so their workflow observations are author review rather than an independent workflow audit.

The successful CI includes the three pinned builds, **27 provider-policy controls**, **five binding controls**, credential-free execution preflight, public model/provider admission, and the single actual campaign. The binding controls preserve all 56 original prepared files. Earlier preparation controls and native qualification evidence are reused under their original source/run identities; they are not described as newly executed here. No provider, producer, installed native or timing rerun followed the completed campaign.

## Installation and archived scope

The rebuilt 405-file baseline and 407-file POST candidate retain their qualified inventory digests before and after the campaign:

| Installation | Inventory digest |
| --- | --- |
| Baseline, 405 files | `d84833748bc7411b825daa1d2f9d3d055e2df0a04d1cdc1082a5ad8dcf9c71e3` |
| Candidate, 407 files | `96d7abf6367fd1824de95be42462bbe0931999807d69be638e4d1d09b2c64a45` |

Only the previously qualified selector and two POST overlay paths differ. RawStore and the numeric renderer are unchanged. Full installed package trees are not archived, so inventory receipts are in-run evidence and do not permit independent offline rehashing of every installed package file.

The original recovery records were restored without changing bytes, IDs or timestamps. Earliest expiry remains **2026-12-19 01:57:06.567 UTC**, or **18 December 2026 at 22:57:06.567 São Paulo**. The model made no recovery requests in this campaign, so there is **no new exercised recovery/repair-path evidence** from these 16 model responses. The original installed CLI recovery checks and offline policy controls retain their own scope.

GitHub artifact **16591573310**, `dominance-w05-graphql-muse-v4-execution-f6174eb2d94a1c843e6f8e23b54eea44e40454ed-48918982302-1`, contains **59 files**, **1,362,967 compressed bytes** and **2,239,077 uncompressed bytes**. The complete original ZIP is retained, including both pinned input ZIPs, all 16 exact request/response pairs, execution/binding/preflight/control reports and logs.

The activation-source subtree contains **six module/document copies**. The workflow copy under `.github` was excluded by the artifact uploader's default hidden-file handling; it is not present in the ZIP. Its admission hash is retained and independently matches the exact workflow bytes at the pinned evaluated commit. The seven-file activation commit and all existing-file freezes were checked; do not describe the ZIP as containing seven activation-source copies.

| Evidence | SHA-256 |
| --- | --- |
| Complete Muse ZIP | `2b7300f6a13571d631dd46584f718a5b431a7eb1a4e5e0473f7fae9aaf052411` |
| Actual campaign report | `407786caded3fd1cec0a6eb19c1ec54a40b6d50452483a768d5f5acd0a9fd9e6` |
| Muse binding | `a18a51ae4a9aed6f9d419bb66c16871e4669a154ec5627973c13d9661a40ba80` |
| Original preparation ZIP | `1e817ecfe8b2b086e6b3d20106bbe400fbbd47a0bee1686f0228f9662792e8f1` |
| Original prepared manifest | `43b208d81a0a34aa10578da17bf4382da095c9db6aca748e8fae52a0856c5e03` |
| Original private expected-results key | `65c017ca925e565d2c7ba42a299506c9cb7348f3f497d319e375756f9babbf67` |
| Workflow, available from evaluated commit | `2d4a8c3928b04be00326c200821b577f9bd5bf0097eb3c3036c499842667ec90` |

## Decision and remaining work

The frozen finite criteria pass: complete accounted receipts, all eight compact-view tasks correct, no paired first-answer/final regression and lower aggregate total consumption. The executor's disposition is `V4_BOUNDED_UTILITY_PASS_PRODUCTION_HOLD`. The authorized single trial is complete after 16 calls; the unused 32-call allowance is not permission to repeat it.

This closes the missing current-display utility observation for these eight synthetic tasks using the recorded Muse endpoint and configuration. It does not establish an all-model result, immutable model weights, a broad real-workload success rate or universal savings. There is one generated answer per task and arm.

The separate installed **p95 below 10 ms** objective remains open. The [proof-reuse CPU study](W05-RAW-SCAN-PROOF-REUSE.md) remains a negative result and was not adopted. Original piped-stdin POST compaction, broader native boundaries and production/release integration also remain open. Keep [PR #245](https://github.com/gustavomhss/HuGR-Lean/pull/245) draft for lead review under `AGENTS.md`; this result is not a merge or release qualification.
