# W05 — independent R3 holdout

Status: CONTRACT_FROZEN before capture; R3 codec unchanged at `83a66f163a8968edacc7898fac749b55d0ecd062`.
R3 replay run [48230325200](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48230325200) passed correctness checks: 76/76 observations, 15 controls, zero errors. Eligible reduction 68.26% (795,437 -> 252,454 tokens); global 55.01%. Independent identifiers 6.83% (JSON 12.82%, CSV 0%): FAIL_FLOOR, not removed from the denominator. This is development evidence, not native qualification.

Independent fourth corpus: controlled local catalog/logistics records, distinct data domain, seed namespace, column schema, projections and order. 32 native read-only observations, two pinned CLI engines and two formats; four eligible cohorts and four preservation cohorts. R2 and frozen R3 measured separately against identical captures. Original three datasets and receipts unchanged.

| Cohort | Rows | Disposition policy |
| --- | ---: | --- |
| categorical | 192 | Eligible: reverse-projected many-to-one relationships, shuffled rows |
| linked | 176 | Eligible: partial substring relations in both directions, independent tails |
| stride | 144 | Eligible: large exact signed integers, non-unit strides and discontinuities |
| independent | 160 | Eligible: unrelated identifiers and numbers; never exempted |
| tiny | 3 | Native preservation |
| empty | 0 | Native preservation |
| over-row-limit | 513 | Native preservation |
| invalid-column | n/a | Native failure and stderr preservation |

The capture oracle independently checks ordered native scalar values, exact large integers, null and empty display, alias order, quoted newlines, successful stdout, diagnostics, database hash and one invocation per measured query. Score both arms with the pinned local tokenizer, full headers and unchanged stderr. Every replacement must recover original bytes. No winner-selection, native wiring, product source, model/provider call or merge. Errors fail CI; numerical floor and target are reported separately by cohort and format, not hidden by a green preservation run. The independent high-entropy cohort remains a hard research gap; no promise of lossless visible token reduction for arbitrary unrelated values. Donor orchestration: the R2 holdout capture and CI at the pinned R3 head; new corpus and separate scorer.
