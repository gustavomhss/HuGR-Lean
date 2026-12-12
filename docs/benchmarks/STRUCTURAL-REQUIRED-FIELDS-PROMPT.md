# Immediate retrieval of required fields: prompt diagnostic

This is one new matched diagnostic in draft #247, after the completed
[roster-preference campaign](STRUCTURAL-ROSTER-POLICY.md). That result remains
unchanged: native 9/10 versus compact 10/10, 40,574 versus 56,809 total tokens.
It did not justify changing the product's strict → operations → roster policy.

The prior discovery question on omitted PORTS used 15,584 compact tokens in
the call that requested the original, then 4,057 in its continuation. Its
wrapper directed immediate retrieval only for questions asking for complete
rows. The follow-up tests a general instruction covering any required field,
including fields used to discover which names qualify. It is a development
hypothesis informed by the prior result, not a fresh unseen evaluation.

## Exact change fixed before dispatch

The prior wrapper's complete-row-only instruction is replaced with:

> If any field needed to answer is missing or encoded, request rows immediately
> with {"read_rows":["exact-name"]} instead of inferring or decoding it.
> Use visible information to narrow the needed names; use {"read_rows":[]} if
> every row must be checked.

The remaining wrapper is unchanged: return the required JSON shape, use
printed counts directly, answer directly from a complete seven-column Docker
table, and answer after at most one lookup. The same wrapper is applied to
both arms of all ten tasks. It contains no task-specific field, name, target
count, correct answer, or predetermined retrieval choice. The model chooses
which names to request, or whether the entire original is necessary.

Model `meta/muse-ember-1.1:free`, free Meta-only routing and provider defaults
remain fixed. The request body still contains only `model`, `messages` and
`provider`; no reasoning, sampling, output limit, tool or response-format
parameter is added. Transport, request spacing, timeout, strict JSON grading,
exact-name selection, follow-up text and usage accounting are unchanged.

Protocol identifier: `direct-table-or-immediate-required-fields`.

## Frozen inputs and source identity

Restore only `pack/`, `prepared-views/` and `research-display/` from
[artifact 16561896981](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48858009319/artifacts/16561896981).
All **67 files** are reused byte-for-byte. The old `model-evidence/` directory
is not copied into the new execution. Neither the renderer nor `RawStore.put`
runs: no new display, binding or locator is generated or selected.

- Source roster comparator: `5f6d565243f723500ba6bc068a7b19c84207df7f`, run `48858009319`, attempt 1.
- Source roster ZIP SHA-256: `22d93e5fbc67e841e20da0c8d80a171f28a5f36f728cbd5629be2d70a069ef7e`.
- Reused display manifest SHA-256: `0a65860a8cadf229f1639a426d9d010f7c564057b13e41137cc44fbb05403cb4`.
- Original qualified package: `8b477d76130a5133f2d2ac4048c51c448c237747`, run `48834849118`; package SHA-256 `4339ed7324e764c9711e638fe16d0de723cb38deb77187643faa6c400c5d1201`.
- V39 observation ZIP SHA-256: `6d3e12acb44d1ea79717833f95caafc7ef65c7eb648cfae610259d161a7828c1`; original plan SHA-256 `062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be`.
- Two-question extension SHA-256: `6463099224e1a7d60e567721fc8fbf21c623602a5448fe759ca04e542c06d5eb`.

The six exact views still total **8,610 native / 1,618 compact tokens**. Their
per-view 70% floor and six byte-exact recoveries are reused audited evidence,
not newly executed product qualification. Current source metadata separately
identifies the old qualification, the retained roster artifact and the new
inference execution. The retained manifest's publication/recovery counters
describe its source run, not new work in this follow-up.

## Matched protocol and reporting

Keep the original eight pairs and their sixteen alternating initial slots,
then the two discovery pairs and their four slots, in exactly the previous
order. Questions, truths and both observations are unchanged. Both arms run
afresh under the new shared wrapper; no historical native or compact response
is substituted. The old native error remains in the old campaign.

Keep the same **32-call cap**, at most one lookup per slot, no retries and only
workflow attempt 1. There are twenty initial slots; the cap is not a guarantee
that every possible second call can finish. All attempts count. If the cap or
another error stops execution, retain incomplete pairs, undispatched slots,
known usage and any unknown usage explicitly. Do not reset the cap or remove
cases to obtain a complete or favourable total.

Report all ten pairs and every round, with separate groups for the original
eight, the two discovery tasks and all ten. Counts include prompt tokens and
completion tokens, with reasoning already inside completion, and every
recovery continuation and repeated context. Report factual correctness and
coverage independently. A correct answer about an omitted field without enough
retrieved evidence does not establish field preservation.

For discovery, verify coverage of the complete candidate set identified from
visible fields. Count an explicit list of all names as effective full recovery
if it returns the full original, even if `fullOriginal` is false. Record native
lookups for fields already present without removing their cost; such retrieval
would compromise a clean native-baseline claim. Preserve factual or JSON-shape
errors rather than repairing or regrading them after the result.

The current control is a fresh native arm with the same new prompt. Descriptive
changes from the prior campaign may be reported, but a single new run does not
isolate a causal prompt effect or estimate variance. No old compact policy arm
is added. The two-in-ten frequency of discovery questions is not an estimate of
real usage. Even a positive result would remain specific to this corpus, model,
wrapper and research-only exact-name lookup; it would not automatically change
the native product or establish broad inference savings.

## Completed campaign and decision

**Semantic acceptance PASS, with a direct native baseline; aggregate economy
FAIL.** Both arms answered all ten tasks correctly. Native used 41,792 total
tokens and compact used 54,627: **12,835 more tokens (+30.71%)** at equal answer
quality. All twenty initial calls and eight compact continuations completed;
there was no native lookup, retry, failed call or undispatched slot.

Generalizing the retrieval instruction did not establish task economy in this
run. The two discovery tasks cost less than in the previous compact run, while
the eight original compact tasks cost more. Those between-run changes are
descriptive, not a causal estimate of the prompt's effect. The prior campaign
and its native factual error remain intact. Do not promote roster preference
or this task protocol into the native product on this evidence.

- Comparator: [`8c46fdd2eae7419194eaade957e6e72dddf0714a`](https://github.com/gustavomhss/HuGR-Lean/commit/8c46fdd2eae7419194eaade957e6e72dddf0714a), tree `753032dfd91cf152657489c541cb9b469f896a0a`.
- [Linux run 48872837613](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48872837613), job 150293632834, attempt 1, completed successfully on 2026-12-11.
- [Artifact 16569045550](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48872837613/artifacts/16569045550): 137 files, 2,209,441 bytes; ZIP SHA-256 `4c5aca41c0c972b6be6b1ef74e29903cb1cdfb6d2928596d0a997e27f4bb60a0`.
- Runner SHA-256: `d3db09919f7a923c9749077d592f0f397e6e8d8a7ad37694071de4cee269407a`; workflow SHA-256: `f3851014864062845dccddaa29cf43d36b788f60f5824cfb524ededa2a7cab2d`.
- Exact new wrapper SHA-256, including its leading newlines and observation suffix: `6475f2ae44062cacaaa720c09483c8b662e6550e2f4c8e86f52673bca86d0c0d`.

### Quality and full usage

| Measurement | Native | Compact |
| --- | ---: | ---: |
| Strictly correct final answers | 10/10 | 10/10 |
| Calls | 10 | 18 |
| Lookups | 0 | 8 |
| Returned original rows | 0 | 85 |
| Effective full-original lookups | 0 | 1 |
| Prompt tokens | 18,498 | 14,146 |
| Completion tokens, including reasoning | 23,294 | 40,481 |
| **Total tokens** | **41,792** | **54,627** |
| Reported reasoning, already within completion | 20,954 | 37,374 |

Compact saves **4,352 prompt tokens (23.53%)**, but adds **17,187 completion
tokens**. Reasoning is a reported subset of completion and is not added again.
All 28 calls report zero monetary cost and complete token usage. All counts
include repeated context and the eight recovery continuations.

Compact's ten initial calls use 5,430 prompt + 25,630 completion = **31,060**
tokens. Its eight continuations use 8,716 prompt + 14,851 completion =
**23,567**. Reported reasoning is 24,429 and 12,945 respectively. Native uses
only its ten initial calls. The compact initial-display measurement of
8,610 → 1,618 describes six distinct snapshots; these inference totals describe
ten tasks and their actual calls. Their denominators must not be conflated.

| Predeclared group | Correct native / compact | Native total | Compact total | Compact minus native |
| --- | --- | ---: | ---: | ---: |
| Original eight | 8/8 / 8/8 | 31,236 | 40,713 | +9,477 (+30.34%) |
| Discovery two | 2/2 / 2/2 | 10,556 | 13,914 | +3,358 (+31.81%) |
| **All ten** | **10/10 / 10/10** | **41,792** | **54,627** | **+12,835 (+30.71%)** |

### Every pair and both compact rounds

All twenty final answers are strictly correct. A positive delta means compact
used more tokens. The costly visible-only task remains in every total.

| Pair | Native total | Compact first | Compact continuation | Compact total | Delta |
| --- | ---: | ---: | ---: | ---: | ---: |
| a14 details | 3,863 | 2,072 | 3,086 | 5,158 | +1,295 |
| new-2 details | 2,566 | 1,977 | 2,275 | 4,252 | +1,686 |
| holdout-2 details | 2,907 | 1,216 | 2,624 | 3,840 | +933 |
| holdout-3 details | 3,144 | 1,606 | 3,017 | 4,623 | +1,479 |
| holdout-4 details | 6,310 | 2,129 | 2,874 | 5,003 | -1,307 |
| holdout-5 details | 7,864 | 2,323 | 3,157 | 5,480 | -2,384 |
| holdout-2 visible | 2,151 | 9,649 | 0 | 9,649 | +7,498 |
| holdout-3 visible | 2,431 | 2,708 | 0 | 2,708 | +277 |
| holdout-4 discover ports | 4,558 | 3,645 | 3,882 | 7,527 | +2,969 |
| holdout-5 discover image and Created | 5,998 | 3,735 | 2,652 | 6,387 | +389 |
| **All ten** | **41,792** | **31,060** | **23,567** | **54,627** | **+12,835** |

Two pairs save tokens and eight add tokens. The two savings, h4-details and
h5-details, remain visible alongside the losses. In this fresh run, native
h4-details correctly returns `busybox:1.37.0` for `api-east`; this does not
repair or replace the previous run's `alpine:3.22` error.

### Discovery coverage and observed calls

**H4 PORTS:** compact again requests `{"read_rows":[]}`. The response provides
the full 53-row original, and the final answer lists all nine matching names
in native order. The request-producing call uses **519 prompt + 3,126
completion = 3,645 tokens**, including 3,020 reported reasoning tokens. Its
continuation adds **2,633 + 1,249 = 3,882**, including 1,173 reported reasoning.
Total compact use is **7,527**, versus **4,558** native (+65.14%). Coverage is
complete, and full recovery is justified by the missing PORTS field.

**H5 IMAGE and Created:** compact again requests all fourteen Created
candidates plus the separate absent name. It receives fourteen complete
original lines and confirmation of the absent name, then correctly returns the
seven image matches. Visible states rule out the other 82 rows. Its calls use
**831 + 2,904 = 3,735** and **1,435 + 1,217 = 2,652** tokens, totaling **6,387**,
versus **5,998** native (+6.49%). All candidates are covered, including the
seven that do not match the image.

The six detail lookups each return three exact original rows. All eight lookup
receipts preserve the selected bytes and native row order. Returned rows total
**18 + 53 + 14 = 85** across task invocations. There is one effective full
recovery; no all-name list disguises another. Correctness and evidence coverage
both pass. These are selections from previously recovered bytes, not newly
executed product recoveries or a new CLI name-filter capability.

### A costly answer using only visible fields

In `holdout-2-visible`, compact answers directly and correctly, with no lookup.
The call uses **317 prompt + 9,332 completion = 9,649 tokens**, including
**9,051 reported reasoning tokens**. Native uses **2,151**. Its final JSON has
the correct total of ten, exact operational-state counts, all ten names in
native order and `missing: null`.

The compact task has enough visible information. Its higher use therefore is
not the cost of a second call or an omitted-field retrieval. The recorded
counters do not identify a specific internal cause. Keep this observed result
in the aggregate; do not replace it with a previous response, truncate its
reported usage or drop it as an outlier.

### Comparison with the preceding prompt

Both runs use the same ten tasks and exact observations. The new matched
control is this run's native arm; the prior run is descriptive context only.

| Compact measurement | Previous complete-row instruction | Required-field instruction | Difference |
| --- | ---: | ---: | ---: |
| Original eight | 30,965 | 40,713 | +9,748 |
| Discovery two | 25,844 | 13,914 | -11,930 |
| **All ten** | **56,809** | **54,627** | **-2,182** |
| H4 discovery first call | 15,584 | 3,645 | -11,939 |
| H2 visible direct answer | 1,844 | 9,649 | +7,805 |

The last two rows are components already included in the first groups. Native
total use also changes, from 40,574 to 41,792 (+1,218), and its quality changes
from 9/10 to 10/10. This run provides an equal-quality native/compact comparison,
but the two runs do not establish that the wrapper caused either reduction or
increase. The discovery improvement is accompanied by higher use elsewhere.
The compact aggregate remains more expensive than its current native control.

### Independent verification and disposition

The predispatch review found the ten transport, parsing, selection, checkpoint
and usage helpers AST-identical to the previous runner. The new wrapper matches
the literal documented instruction. The workflow restores the pinned artifact
and does not invoke the renderer. Python, embedded restore-script and workflow
syntax checks passed; no native product code or qualification changed.

The response audit rebuilt all ten truths, checked strict final JSON, all
twenty initial prompts, all eight recovery selections and continuations, and
every provider usage record. All initial requests differ from the prior run
only in the shared wrapper. The reused 67 files remain byte-identical, including
the package, candidate views, raw records, bindings, recovered outputs and
manifest. The 70 new model-evidence files belong to this execution; old model
responses were not copied into the new run. No usage is unknown or excluded.
All 28 response IDs are unique and distinct from the earlier campaigns; every
response reports the requested Muse model, Meta provider, `stop` finish and
zero monetary cost.

The observed result is a completed, correct comparison that fails aggregate
economy. Retain the general retrieval instruction as documented
research, without further prompt adjustment within this campaign. Keep native
strict → operations → roster preference and the qualified implementation
unchanged. A small reused corpus and one provider-default run do not estimate
general variance or expected production cost. Broad inference savings remain
unqualified; this follow-up authorizes no merge or release.
