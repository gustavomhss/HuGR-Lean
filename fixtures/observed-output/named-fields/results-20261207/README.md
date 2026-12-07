# Named fields V1 — qualified preservation, complete-token HOLD

## Decision

**HOLD.** Version 1 preserves the evidence and improves the measured local input
size, but does not establish the user's **40% minimum** reduction for the complete
workflow. Its inputs alone exceed the **70% and 90%** complete-token budgets
against the retained Native references. It is not promoted to production.

New provider input/output usage, new answers and new semantic grades are
**unobserved**, not zero. No new inference or native producer call was made.
Qualification success means the representation, preservation checks and local
measurement are reproducible. It does not mean the economic target passed.

## Qualified execution and retained evidence

- Candidate and workflow: `003d0027f8e21cebae7301b4dde92398a0a20e70`.
- Tree: `e5ecf13d6dbbcef008deae0270dd1c113004a3c7`.
- [Linux run 47815185647](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47815185647),
  job `146615434253`: **success**.
- Artifact `16058025703`, original archive `qualification-003d0027.zip`:
  **84,365 bytes**, SHA-256
  `118a2dfe4b6523e95c219a5368820a289cc09d52da9f836b10640f4daf28f46e`.
- All **60 ZIP entries**, **59 manifest file digests**, **122 source receipts**
  and **36 evidence views** were checked against the archive and published source.
- All **4,729 baseline files** at `aba5fee051248bf19d2fa72e22bdbf65e5d25888`
  were unchanged, including `src`, package manifests, historical records and workflows.

`candidate-identity.json`, `benchmark-report.json` and `tokens.json` are exact
byte copies of entries in the original archive. `decision.json` is a separate
closure record. The archive retains logs, all 12 cases in all three forms, the
budget reconciliation, source hashes and the complete calibration rows.

The source represented by this receipt precedes only the addition of these
results and explanatory documentation. It does not claim that later closure
documentation existed during the measured execution. The PR records its final
head verification separately.

## Tokens: keep the measurement scopes separate

Both contracts include four existing P13 cases and two repetitions, including
the singleton. These are eight workflows per contract, not eight independent
cases. The fixed questions, original call arguments, all system text and response
contracts were retained. Every representation instruction is included.

| Measurement | Current contract | Explicit contract |
|---|---:|---:|
| Historical Native provider input | 25,106 | 25,986 |
| Historical Lean provider input | 17,478 | 18,358 |
| **V1 official local input** | **15,554** | **16,434** |
| V1 local input reduction versus Native | **38.0467%** | **36.7583%** |
| Historical Native complete input + output | 32,601 | 33,905 |
| Historical Lean complete input + output | 24,861 | 26,231 |
| Historical Lean complete reduction | 23.7416% | 22.6338% |
| New V1 provider output / complete reduction | **Unobserved** | **Unobserved** |

The official tokenizer and chat template reproduce **all 32 historical provider
input counts exactly**, totaling **86,928 tokens**, with zero mismatches. This
validates the local calculation on those requests; it is not a new provider
receipt or evidence of comprehension of the new representation.

If, hypothetically, V1 output equaled the historical Lean output, the complete
totals would be **22,937 / 24,307**, reductions of **29.6433% / 28.3085%**. These
are **counterfactual projections**, not measured new complete-workflow results.

| Complete reduction required | Maximum complete tokens, current / explicit | Output budget left after V1 input, current / explicit |
|---|---:|---:|
| **40% minimum** | 19,560 / 20,343 | **4,006 / 3,909** |
| **70% target** | 9,780 / 10,171 | **−5,774 / −6,263** |
| **90% target** | 3,260 / 3,390 | **−12,294 / −13,044** |

To fit 40% with these inputs, answers would need **45.74% / 50.35% fewer output
tokens than the historical Lean answers**, while still passing semantic gates.
This input-only change supplies no evidence for that output reduction. The
negative 70%/90% budgets rule out those targets for these particular inputs
against the specified historical baseline even with zero output. They do not
establish a universal lower bound for other tasks or future designs.

## Full corpus: no family or unfavorable case removed

Local evidence-only token counts exclude the question and other prompt text.
They are useful diagnostics, not the complete-workflow acceptance metric.

| Four-case family | Native evidence tokens | Current evidence tokens | V1 evidence tokens | V1 versus Native | V1 versus current |
|---|---:|---:|---:|---:|---:|
| P13 copy | 10,342 | 6,528 | 5,566 | 46.18% smaller | 14.74% smaller |
| Earlier multi-hop copy | 12,695 | 7,971 | 6,374 | 49.79% smaller | 20.04% smaller |
| Kafka search | 3,131 | 2,199 | 2,484 | 20.66% smaller | **12.96% larger** |

For bytes, the respective V1 reductions versus Native are **47.67%, 52.68% and
20.43%**. The current byte reductions are **41.38%, 45.19% and 31.00%**. All
family totals retain failures, partial scope, singleton controls and the empty
control. These known controlled captures are not a holdout or production sample.

## Preservation and review

- **65 focused tests passed**, including 17 new named-field tests.
- Strict typecheck and structure checks passed.
- Eight changed cases passed independent lexical reconstruction; four passthrough
  cases were checked by byte identity. All 12 reconstructed originals happen to
  be byte-identical on this corpus; the general grammar promises lexical equality
  with only external whitespace allowed to change.
- Both meaningful mutations were detected, with **12 preservation failures each**.
  Baseline and exact restoration passed 17/17; original source stayed unchanged.
- Independent reviews covered the oracle, codec, corpus, budgets, tokenizer and
  workflow. They found and resolved incomplete source receipts, inaccurate oracle
  flags on passthrough, and a structural-envelope resource bound.
- The resource regression retains the original when many deep disjoint paths
  would grow the envelope beyond the same parser limits used for input admission.
  All 36 corpus view hashes remained unchanged after that correction.

## Rejected typed-pool diagnostic

`typed-pool-diagnostic.zip` preserves one temporary, fixed proposal to share whole
literal leaves across some records within each named field. It contains the
original probe, four selected views and its report. The companion JSON inventories
all bytes and hashes. Archive size **8,851 bytes**, SHA-256
`fd114b6b2db2b97094e9f0eb8830da158ec575b6499cdef35aa8d34cc9439e24`.

The proposal was selected by complete byte size, including its extra grammar.
It lowered local input to **14,468 / 15,348**: **42.37% / 40.94% input reduction**.
Keeping historical Lean output would still yield only **32.97% / 31.51% complete
reduction**. The remaining gap to the input budgets needed for 40% under that
assumption is **2,291 / 2,878 tokens**.

This probe is **not an independently qualified generic codec**, a provider study
or a semantic result. Parsing/reserializing was first checked to preserve these
exact captured views; that does not justify doing so for arbitrary JSON. Its
diagnostic restoration check does not replace the independent production oracle.
The extension was not added to V1 or activated anywhere.

## Next experimental boundary

Whole-field sharing and a whole-literal pool do not supply the required gain on
this corpus. Remaining repetition includes fragments inside distinct payloads and
receipt notes, plus repeated long field names. A further candidate must change
that representation unit, retain an independent lexical proof and count its entire
grammar before another model campaign is justified. Native source, destination and
historical provenance must remain distinguishable.

A change to questions, answer schema, tools or call count would be a separate
workflow experiment and needs an equivalent fresh Native baseline. It cannot be
scored against the old Native total as though only the representation changed.
The 40% floor and 70–90% target remain unchanged; this HOLD is not acceptance of a
lower threshold.
