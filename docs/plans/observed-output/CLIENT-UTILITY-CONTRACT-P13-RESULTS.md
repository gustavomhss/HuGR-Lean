# P13 results — completed execution, HOLD for proposed Lean use

The authorized P13 replication completed all **32 planned native workflows** on
the fixed Nemotron 3 Ultra free NVIDIA route, without fallback or retries. All
observations qualified. The total complete observed SDK usage is **117,598
tokens**. Raw native/SDK/external-response replay independently reconciles every
workflow.

| Condition | Common critical criteria correct | Whole answers correct | Complete tokens |
|---|---:|---:|---:|
| native-current | 47 / 50 | 4 / 8 | 32,601 |
| lean-current | 49 / 50 | 3 / 8 | 24,861 |
| native-explicit | 49 / 50 | 3 / 8 | 33,905 |
| lean-explicit | 47 / 50 | 1 / 8 | 26,231 |

Lean reduces complete tokens by **23.7416% under current** and **22.6338% under
explicit**, including the singleton control and complete answer costs. Both
proposed uses remain **HOLD**: neither passes every critical criterion in both
repetitions, and both have fewer wholly correct answers than their comparable
Native baseline. Native failures do not rescue a failing Lean gate.

The two fresh semantic reviewers agreed on 194/200 critical correctness judgments
and 31/32 whole-answer judgments before seven explicit post-seal adjudications.
Both exact original reviews, every conflict and the final resolutions remain
published. Applying the use gate to either original review also yields HOLD for
both conditions. Crediting the disputed current-Lean grouping still leaves its
whole-answer result below Native. The conclusion is not based solely on that
borderline criterion.

Critical errors include an invented revision in a referenced payload, an
incorrect count of distinct source occurrences, confusion between absent and
present-null approval, and historical-header attribution to the current copy.
Additional unsupported statements make whole-answer correctness substantially
lower than individual critical-criterion correctness. Neither reviewer judged
any of the 16 explicit-contract answers fully compliant with all requirements of
that public contract; this diagnostic is separate from common-task correctness.

These are four previously inspected controlled cases, with semantic hints in the
payloads and dependent criteria/repetitions. The result supports a bounded
diagnosis, not population-level superiority or general reliability. Zero reported
monetary cost is not an independent billing receipt. P11/P12 usage remains unknown
and is not converted into zero or combined with P13.

## Complete record

- [Full report, interpretation and limits](../../../fixtures/observed-output/contract-p13/results-20261206/README.md)
- [Final decision and per-contract gates](../../../fixtures/observed-output/contract-p13/results-20261206/decision.json)
- [Complete accounting](../../../fixtures/observed-output/contract-p13/results-20261206/accounting.json)
- [Independent judgments, seals, adjudication and sensitivity](../../../fixtures/observed-output/contract-p13/results-20261206/grading/README.md)
- [Original terminal Actions artifact](../../../fixtures/observed-output/contract-p13/results-20261206/ci-artifact.zip)
- [Prospective protocol](CLIENT-UTILITY-CONTRACT-P13-REPLICATION.md)
- [Single real execution](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47738843724)
- [Reviewed delivery integration, PR #205](https://github.com/gustavomhss/HuGR-Lean/pull/205)

The execution commit is `42484dabc7c7411603714bc763e97bf464e21bbf`. The final delivery
tree receives its own exact-candidate Linux qualification and review. This work
preserves the production source, CLI, dependencies and historical evidence;
experimental Kafka behavior remains outside default activation. No npm release,
tag or further model campaign is included.
