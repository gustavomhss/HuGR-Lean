# Muse Ember: original compact output with selected row lookup

## Question and scope

Can the existing strongly compressed Docker observations reduce complete task token usage when the model can request exact original rows by name, using a plain prompt and provider defaults?

This is a new research diagnostic. The production compressor and the frozen heads of PRs #237 and #246 are unchanged. It tests information delivery from retained snapshots, not the installed recovery CLI or native process boundary.

## Frozen comparison

The original V39 artifact is `16470968527`, SHA-256 `6d3e12acb44d1ea79717833f95caafc7ef65c7eb648cfae610259d161a7828c1`. Its plan SHA-256 is `062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be`.

Use the same six snapshots, eight questions, exact expected answers and alternating 16-slot order. Native and compact observation bytes are unchanged. No added state summary or full-row readable replacement is used.

Retained local tokenizer measurements for those unchanged observations:

| Snapshot | Native tokens | Compact tokens | Reduction |
| --- | ---: | ---: | ---: |
| a14 | 904 | 222 | 75.44% |
| new-2 | 303 | 76 | 74.92% |
| holdout-2 | 442 | 79 | 82.13% |
| holdout-3 | 993 | 172 | 82.68% |
| holdout-4 | 2,096 | 490 | 76.62% |
| holdout-5 | 3,872 | 1,049 | 72.91% |
| Six unique snapshots | 8,610 | 2,088 | 75.75% |

These local output measurements exclude the question, lookup instructions and subsequent conversations. Complete-task measurements must use actual provider usage for every round. The historical holdout names remain corpus identifiers; this reused corpus is not a new independent holdout after prior experimentation.

## Model interaction

Use `meta/muse-ember-1.1:free`, Meta-only and zero-price routing. Request bodies contain only model, messages and provider routing. Do not configure reasoning, temperature, API tool schemas, response format or generation parameters.

Both arms receive the same wrapper:

> Return the final answer as JSON. If consulting original rows would help, first reply only with {"read_rows":["exact-name"]}, listing the names you need. Use {"read_rows":[]} for the full original. One lookup is available; after it, answer the original question.

The model supplies every requested name. The selector searches only the NAMES column using exact equality, retains snapshot order and the entire original header and row bytes, and reports requested names absent from the complete snapshot. It never reads expected answer selectors or parses the question to complete a lookup. A partial response explicitly identifies itself as a subset so that the model does not count it as the complete population.

Each of the 16 slots can make one optional lookup, including the native arm: at most 32 model calls. No retry or automatic correction of malformed requests or wrong names. All attempted requests, raw responses, lookup receipts and reported usage are retained.

## Checks and interpretation

Before dispatch: Python syntax check; full-original equality for six snapshots; 18 selected seven-field rows and six absent-name lookups; strict JSON duplicate-key/nonfinite rejection and exact value-type checking. A separate AI-assisted read-only review also verified all 205 individual rows, near-match rejection, repeated-name handling and original order.

Evaluate exact final answers and retain shape errors as failures. Sum prompt plus completion over all rounds; reported reasoning is already part of completion. Report all pairs and the complete aggregate, including regressions. An incomplete campaign has no complete-arm savings result.

One observation per arm supports a diagnostic finding, not repeatability or a generalized model claim. This campaign's prompt and retrieval differ from earlier campaigns; compare its matched arms directly and retain earlier outcomes separately.

## Execution

Prepared on the existing research branch `ci/structural-readable-meta-20261211`. Workflow `.github/workflows/structural-meta-rows.yml` runs only for changes to itself or `scripts/structural-meta-rows.py`, on Linux, with a 20-minute job timeout. Reruns are skipped. Documentation-only updates do not start another model campaign.

### Campaign 1: broad optional lookup

[Run 48811763637](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48811763637), commit `c4decaec52fc96283a21a0ef90caf403eed6d3a0`, completed with 27 calls. [Artifact 16536887957](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48811763637/artifacts/16536887957), SHA-256 `75284ef2f699e1b5bad368ef3de135bc5da10c70e14b5ae9b6c7c6cf5cdb354b`; 68 files, independently downloaded and audited.

| Measure | Native | Compact |
| --- | ---: | ---: |
| Exact final answers | 8/8 | 6/8 |
| Correct container facts | 8/8 | 8/8 |
| Calls | 13 | 14 |
| Lookups | 5 | 6 |
| Prompt tokens | 22,335 | 11,548 |
| Completion tokens | 37,866 | 41,052 |
| Total tokens | 60,201 | 52,600 |
| Reasoning, included in completion | 35,138 | 38,270 |
| Provider-reported cost | $0 | $0 |

The compact arm used 12.63% fewer total tokens within this campaign. This is not economic qualification: the native arm made five redundant lookups for data already printed in its initial observation. Their second calls used 26,980 tokens (44.82% of native usage). The native total is descriptively 79.97% higher than the earlier direct-prompt native baseline of 33,451; prompts and samples differ, so do not interpret that as a controlled causal estimate. Subtracting those calls would not create a valid no-lookup baseline because five initial answers were only lookup requests.

The two compact failures, new-2-details and holdout-4-details, returned a name-to-null object for `missing`, rather than scalar null. All other fields are exact. Keep these strict failures. Three compact lookups requested the full original and three selected three named rows. The five native lookups selected rows. All 11 lookup receipts and second prompts were independently reconstructed from model-supplied names and original bytes.

Both visible-only pairs used more total tokens in the compact arm, despite no lookup: 2,380 vs 1,770 and 5,109 vs 2,694. Selective retrieval does not by itself solve the cost of interpreting the original encoding.

Decision: complete and retained; strict semantic acceptance false; no production promotion or savings claim.

### Campaign 2: prefer printed values, clarify null

A separate follow-up changes only the shared wrapper and records its variant in source.json. Original observations, questions, expected answers, route, defaults, limits and lookup implementation remain unchanged. No state summary is added and no failed answer is normalized or retried.

Shared wrapper:

> Return the final answer as JSON; for an absent name use "missing": null. Answer directly from values printed explicitly in the observation. If required row fields are omitted or encoded, request only the needed names with {"read_rows":["exact-name"]}. Use {"read_rows":[]} only when the entire original is necessary. One lookup is available; after it, answer the question.

This tests two concrete failures seen in campaign 1: redundant native consultation and the scalar-null output shape. It is a new prompt variant, not a replacement for campaign 1.

### Campaign 2 result

[Run 48813603436](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48813603436), commit `0071bcc3145a4e487b34d31bed309cfaab37f048`, completed with 22 calls. [Artifact 16539105330](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48813603436/artifacts/16539105330), SHA-256 `a890579a62e251f1ab5b167ac2b813921104196228bc7ed558b32b405056f9a8`; 53 files, independently downloaded and audited.

| Measure | Native | Compact |
| --- | ---: | ---: |
| Exact final answers | 8/8 | 8/8 |
| Calls | 8 | 14 |
| Lookups | 0 | 6 |
| Full-original lookups | 0 | 0 |
| Prompt tokens | 11,924 | 9,154 |
| Completion tokens | 22,746 | 44,393 |
| Total tokens | 34,670 | 53,547 |
| Reasoning, included in completion | 20,566 | 41,559 |
| Provider-reported cost | $0 | $0 |

All six compact lookups requested exactly three names. The 18 returned rows, order, receipts and follow-up prompts match the original snapshots. No lookup used expected-answer selectors. Both arms satisfy the unchanged exact answer contract, including scalar null for absence. No redundant native lookup or full-original continuation occurred.

Prompt usage decreased 23.23%, but total usage increased **54.45%**, or 18,877 tokens: 2,770 fewer prompt tokens, 20,993 more reported reasoning tokens, and 654 more non-reasoning completion tokens. Reasoning is counted once.

For the six detail questions, native answers use 27,543 tokens. Compact lookup-request calls use 19,120 and their final-answer calls another 27,243, totaling 46,363. The final stage alone nearly equals native complete usage. Seven of eight pairs are more expensive in compact form; all six detail pairs regress. Only holdout-2-visible improves (3,592 compact vs 4,860 native).

Decision: **semantic PASS, economic FAIL for this observed campaign**. The corrected wrapper resolves the specific protocol behaviors from campaign 1, but selective retrieval alone does not establish savings. Retain both campaigns. This comparison batch is complete; do not retry individual answers, merge either frozen PR, or label the research helper a product CLI feature.

## Prepared next product investigation: generic state counts

This is a source-based design direction, not implemented or qualified output. It moves deterministic counting into the representation.

Source reviewed at frozen native-hybrid commit `61c9aff1a2d5b361f7930fe179283941f92dde14`:

- Strict views: `src/profiles/structural/docker-bound-encode.ts`, `docker-bound-decode.ts`, and `docker-bound-admission.ts` (`selectBoundDocker`).
- Partial views: `docker-operational-encode.ts` (`buildDockerOperationalBodies`, `attachDockerRecall`) and `docker-operational-read.ts` (`readDockerOperationalView`, `verifyDockerOperationalView`).
- Complete-view admission/persistence: `src/cli/structural-hybrid-docker.ts` (`prepareHybridDocker`), `structural-bound-docker.ts`, and `structural-docker-protocol.ts`.

A display-only prefix currently breaks strict decoding/partial validation. A summary must be an optional validated grammar field: derive counts from validated native rows, have an independent reader recompute them, and reject changed totals or duplicate categories. Retain exit/restart codes, health and pause categories. Finalize the complete strict view before binding its storage identity.

Offline sizing used the pinned tokenizer and an ordinary line such as:

```text
State counts: Up=35, Created=9, Exited (3)=2, Exited (2)=2, Exited (1)=2, Exited (0)=2, Exited (4)=1. Total=53.
```

| Snapshot | Native | Existing view | View plus this line | Reduction with line | 70% floor |
| --- | ---: | ---: | ---: | ---: | --- |
| a14 | 904 | 222 | 282 | 68.81% | Fails |
| new-2 | 303 | 76 | 106 | 65.02% | Fails |
| holdout-2 | 442 | 79 | 109 | 75.34% | Passes |
| holdout-3 | 993 | 172 | 201 | 79.76% | Passes |
| holdout-4 | 2,096 | 490 | 540 | 74.24% | Passes |
| holdout-5 | 3,872 | 1,049 | 1,099 | 71.62% | Passes |

These are token-size observations only. The augmented views do not yet pass the existing grammar/recovery path. A future implementation must measure the entire actual display, including recovery instructions, and prefer the summary only when it still achieves at least 70%; otherwise preserve the already qualified original view. Adding a longer candidate to the existing shortest-view competition would never select it, so the preference must be explicit and subject to the unchanged floor.

Exact-name lookup is not yet a product CLI feature. At this commit, `recall` offers `--lines` and `--directory`; `recallLines` accepts a numeric inclusive range; `recoverStructural` accepts the full structural document. The Python selector is a research helper. A CLI name-selection extension requires separate implementation and validation.

No state-count format changes or further model calls are part of this completed comparison batch.
