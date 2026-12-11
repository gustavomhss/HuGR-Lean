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

Live result: pending.
