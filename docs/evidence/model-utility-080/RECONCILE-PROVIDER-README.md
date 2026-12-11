# Independent provider-receipt reconciler

`reconcile-provider.py` is offline analysis. It does not invoke models, recovery commands, or supplied executors. Inputs are read-only. Only the selected output directory receives files; it must be separate from execution input trees and the cases file.

## Run

```sh
python reconcile-provider.py --cases cases.json --execution run1/execution --output reconciliation --runner run.py
```

For an explicitly authorized continuation with disjoint task identities:

```sh
python reconcile-provider.py --cases cases.json \
  --execution run1/execution run2/execution \
  --output reconciliation-combined \
  --runner run.py continue.py
```

Repeated `--execution` and `--runner` options are also accepted. All supplied runner files are hashed, never imported or executed. Each execution retains its own `plan.json`; the frozen cases/product/model/provider/repetition settings must match. `executorSha256`, plus `frozenHarnessSha256` and `continuationExecutorSha256` when present, must match a supplied executor digest when `--runner` is used. Omitting `--runner` is recorded explicitly.

The merge is by `(case, repetition, arm)`. Duplicate task identities invalidate comparisons and retain the costs of every distinct provider generation. They never select a preferred answer. A repeated generation ID is counted once and invalidates that trace; contradictory payloads are flagged. Unplanned/orphan call directories are retained in the cost ledger and prevent PASS. A genuinely unexecuted planned task has no observed charge; it is not treated as a measured zero-token task.

## Outputs

- `calls.json`: raw-response usage, reported totals, independently derived totals, generation identity, hashes, errors, strict answer grade, tool receipts and recall return hashes.
- `tasks.json`: initial correctness, first actual answer correctness, eventual correctness, terminal status, all-call known usage, recalls, generic answer retries, elapsed time and unknown-use count.
- `pairs.json`: native/Lean input, output and total with differences/percentages; first input and observation bytes separately; initial/eventual quality, calls/recalls/retries/time; valid/completeness flags and three distinct counterexample flags.
- `cases.json`: the predeclared case status, valid-pair count, total-delta median/min/max and per-pair regressions.
- `summary.json`: all-attempt known totals, missing usage, separate reasoning/cache diagnostic subcounts, known failed-request/incorrect-answer costs, duplicate/unexecuted counts, source plans and counterexamples.

Each finalized `execution.json` is checked against that directory’s raw call count, usage sums and unknown-usage count. Continuation campaign counters are checked against the plan’s prior counters plus local raw totals; they are never added to the ledger. When the prior execution summary is among the supplied inputs, its hash and counters also verify the continuation’s prior claim.

## Accounting and grading

Counts originate in raw `response.json`, not receipt summary totals. For a complete record, `prompt_tokens + completion_tokens` must equal the reported total. Reasoning is already inside completion tokens; cache is already inside prompt tokens. Neither is added again. Unknown usage is null per call and counted separately in the summary. Known subtotals may coexist with unknown attempts and must not be called a complete campaign total. When only partial numeric fields exist, their known information is retained and accounting remains incomplete.

Provider references checked on 2026-12-11: [token definitions](https://openrouter.ai/assets/State-of-AI.pdf#page=4), [usage example including reasoning and cache](https://openrouter.ai/blog/announcements/smarter-charts-inline-svgs-and-live-usage-accounting/) and [cache accounting](https://openrouter.ai/blog/tutorials/prompt-caching-sticky-routing/). These explain field semantics; the retained per-call responses provide the measured values.

The grader independently parses the answer, allowing only one optional JSON fence, rejecting duplicate keys and non-JSON numeric constants, and comparing the exact typed object. Object key order is immaterial; array order and scalar types remain exact. Retained answer/grade files are checked against the raw provider message. No oracle field is sent to a model by this script.

Successful recall `tool-result.txt` bytes must match the recorded CLI stdout SHA256 and byte count. Subsequent model requests must contain exactly the prior assistant/tool messages. An invalid recall request that the model made and the harness correctly rejected is retained as model behavior, not mislabeled evidence corruption. Failed-command stderr/stdout are not independently reconstructed when the runner retained only hashes; the limitation is recorded.

PASS requires three valid complete pairs, both arms correct in every pair and strict total reduction in every pair. A completed native-correct/Lean-wrong pair yields FAIL de qualidade even if other repetitions remain unexecuted. Three correct pairs with no total saving in any pair yield FAIL econômico; mixed gains or both arms failing yield INCONCLUSIVO. Missing/invalid evidence yields BLOQUEADO/PARCIAL. Counterexample flags carry pair validity and must not be promoted from an invalid comparison.

The result is limited to fixed-observation semantic replay on the pinned model/harness and retained presentations. It does not assert native host activation, producer execution, or complete native-session economy. Those require their separate retained delivery/native proofs.

## Checks

`python test_reconcile_provider.py` runs sixteen offline tests. The principal hand-calculated fixture has native totals 100+100+100=300, Lean 175+110+100=385, and 685 combined. Its retry pair starts with input 80→40 but ends with cumulative input 80→140 and total 100→175; another pair has cumulative input down while total rises. Reasoning/cache are nonzero subsets in the fixture so adding them twice would fail. Other checks cover failed known/unknown usage, duplicate generation and task identities, disjoint continuation merging, exact grading, successful recall stdout tampering, correctly rejected model recalls the predeclared status thresholds, frozen-harness hash omission/tampering, and continuation overview counters that must not double-count prior usage. Tests locate the reconciler relative to their own file and pass when launched from another working directory.

## Model cohorts and cancellation

Exactly two declared model/provider pairs are admitted: `nvidia/nemotron-3-ultra-550b-a55b:free` / `Nvidia` and `meta/muse-ember-1.1:free` / `Meta`. Nemotron retains seed 1729 + repetition. Meta/Muse requests must omit seed. The legacy rejected configuration expects disabled reasoning, while the explicitly declared `muse-meta-mandatory-reasoning-default-v1` profile requires the reasoning field absent as well. Actual reasoning counts remain an output subset. All other frozen request parameters, grading and accounting rules are unchanged. Unknown models/providers and mixtures of these cohorts in one reconciliation are rejected. Run each cohort separately; never join one model's native arm with another model's Lean arm or repetitions.

A nonfinal execution overview (`status:running`) is a documented limitation, not evidence that all earlier raw pairs failed. Completed primary pairs remain usable. A last interrupted task retains all known usage and unknown attempts but is not a terminal quality failure. Tests cover both the nonfinal overview and an interrupted task record.

`inferenceConfigVersion` is part of cohort identity. Old Muse plans without that field map to the retained legacy `muse-meta-disabled-reasoning-v1` setup. The corrected Meta configuration must explicitly declare `muse-meta-mandatory-reasoning-default-v1`. Different inference profiles are rejected in the same reconciliation, even with identical model/provider. A rejected setup attempt with no reported usage remains unknown consumption; the empty known subtotal is not evidence of zero cost.
