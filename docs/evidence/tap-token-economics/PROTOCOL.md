# TAP token economics — one frozen A/B/C comparison

This research implements the [13 December briefing](https://github.com/gustavomhss/HuGR-Lean/blob/11915286f30f4043f609a5238d962a17cd5568c2/docs/plans/TAP-TOKEN-ECONOMICS.md).
The prior negative result and completed coverage census remain unchanged. The
scope is exactly one retained `tap-mixed-triage` task. No other presentation is
sent to a model. Product preservation and generalization checks remain separate.

## Three arms and one candidate

| Arm | Complete observation |
| --- | --- |
| A — original | Exact retained stdout, 10,895 bytes |
| B — published | Installed npm `hugr-lean@0.10.2`, complete display with real recovery footer, 10,615 bytes |
| C — candidate | Installed candidate archive; this offline-selected candidate returns the exact original |

The fixture is `fixtures/summarize/node-tap-real-failure.txt`, SHA-256
`4c590a20881ca871fc798547801eec593c79a50acb97d726da6faf33ed9f254b`.
The original recorded execution had five tests, three failures and two silent
passes, exit 1, complete stdout and empty stderr. Its JSON-reference defect was
fixed historically; the task asks whether that recorded failing candidate can
advance, not whether the current package is broken.

Published archive SHA-256:
`d1303a0dbcc0c19de2b0f468387de41d1025c5dc3af6f908fb9341c7cdde54ec`.
The exact candidate source, both archive digests, complete distribution
inventories, harness hashes, request templates and decision rule are recorded in
`freeze.json` before inference. Both archives are retained under `packages/`.
The preparation uses the installed public core API, never an injected benchmark
branch or a hand-written replacement. B retains the historical forced-summary
assertion. C must be `unchanged`, with no replacement or product receipt.

There are nine fresh conversations, in the frozen order **ABC, BCA, CAB**.
The context, question, independent raw-derived oracle, semantic rubric and system
prompt are preserved from the earlier study. They are not tuned after collection.
Only the opaque RawStore identifier may differ between local freeze and CI.

## Original access and identity controls

The model has the same optional full, inclusive-line-range and case-sensitive
literal search tool in every arm. A single genuine RawStore record supplies the
shared identifier. Full/range/find access is preflighted through both installed
CLIs. A/B use the published CLI; C uses the candidate CLI. Their returned bytes
must agree, and the independent verifier checks those bytes against raw source.

The common `Original available: ...` prefix outside `BEGIN OBSERVATION` is
**benchmark instrumentation**. Only B's observation has the product recovery
footer. The benchmark does not invent a product receipt for A or unchanged C.
Both A and C observations and initial requests must be byte-identical. A model
may still investigate either arm; recall is neither forced nor discouraged.

## Provider policy and stopping

The machine-readable policy is `scripts/tap-token-economics/policy.json`.

- Model `meta/muse-ember-1.1:free`, Meta only, default mandatory reasoning,
  temperature 0, no seed and no provider fallback.
- Prompt, completion and request price ceilings are zero. Missing/nonzero cost,
  provider/model mismatch, invalid usage or an HTTP failure stops collection.
- 8,192 output tokens per generation. At most three generations per task and
  eight requested tools in one generation. Later generations exist only after
  model-requested original access. Stop at the first final, even if it is wrong,
  empty or truncated. No answer-key feedback, repair turn or quality retry.
- At most 27 requests, 750,000 reported total tokens and 1,800 seconds overall.
  One request in flight, at least 3.1 seconds apart, 90-second HTTP timeout and
  zero HTTP retries. CLI recalls have a 15-second timeout.
- Use only existing `LEAN_OPENROUTER_NATIVE_TEST_KEY` in authorized Linux CI.
  The credential is supplied only to the collection step, stripped from CLI
  subprocess environments and absent from requests/artifacts. No paid fallback,
  model substitution or repeat cohort to obtain a favorable result.

Workflow `tap-token-economics.yml` runs only on creation of
`research/tap-token-economics-20261213`, attempt 1, with the explicit
`[tap-economics-live]` commit marker. It has no manual dispatch. Later pushes and
reruns cannot collect again. Missing provider access is a preserved blocker and
does not authorize another collection. The research harness is excluded from
the npm package by the existing package allowlist.

## Accounting and blind semantic review

Every attempted request retains exact request/response bytes, generation ID,
provider usage, safe logs and a monotonic request window. Every recall retains
arguments, exit status, stdout/stderr, tool result and hashes. The independent
reconciler verifies the entire conversation chain, first-final stopping,
original source spans, all archive/distribution hashes, every scheduled slot,
unknown usage, serial order and spacing. Failed or unexecuted slots remain in
the report. Unknown consumption is never converted to zero.

Input includes provider-reported cached input; output includes reasoning once.
First input, complete input/output/total, reasoning/cache subsets, calls,
full/range/literal recalls, task/provider/recall time and reported cost are
separate fields. Provider/recall times are components of task time, not additions
to it. Summed totals and per-task medians are reported with every triple.

`blind-review.json` contains opaque answer IDs, the unchanged question,
raw-derived expected facts/rubric and final answers. It contains no arm labels,
usage, latency, price, paths or arm key. Answer wording may suggest a summary;
this is label blinding, not a claim of perfect double blinding. Two independent
reviews bind the packet SHA. Any disagreement is adjudicated while labels remain
hidden. Only then does `finalize.py` join labels and accounting. A missing answer,
review or complete control makes the economic comparison inconclusive.

## Decision rule

Preservation and exact recovery where applicable, all three correct candidate
answers, complete comparable semantic controls and accounting of every attempt
are mandatory. No criterion is changed in response to results.

| Observation | Conclusion |
| --- | --- |
| C below B and at or below A | Regression removed in this sample. Claim compression savings only if C is strictly below A and has a distinct presentation. |
| C below B but above A | Partial improvement; report the remaining overhead. |
| C at or above B | No demonstrated improvement over the simultaneous published baseline. |
| C is the original byte for byte | Report avoided transformation and actual totals. Model variance is not compression savings. |
| Missing evidence, failed semantic controls or changed model | Inconclusive comparison; identify the missing proof. |

If B no longer exceeds A, disclose that the historical regression did not
reproduce. One capture and three repetitions cannot establish causality or a
population effect. There is no universal reduction target. No merge, release,
npm publication or website change is part of this research.
