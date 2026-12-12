# Explicit-state views across all ten existing tasks

**Answer quality and retrieval coverage PASS; aggregate economy FAIL.** Both
arms answered **10/10 correctly**. All 28 calls used **42,281 native / 49,111
selected-explicit tokens**, a **6,830-token increase (+16.15%)**. Native answered
directly; compact used eight lookups. The visible tasks are cheaper in compact,
but discovery costs more and reverses the small original-eight saving. All
calls, pairs and losses are included in the [completed outcome](#outcome).

This follow-up asks whether the selected explicit-state presentation lowers
total model use across the **complete existing ten-task set**, including tasks
that require missing or encoded fields. It is an exploratory research campaign
in draft #247, selected after observing the earlier results. It changes neither
the native product nor the set of questions.

The preceding [repeated visible-field study](STRUCTURAL-VISIBLE-FORMAT.md)
answered all 24 calls correctly. Across its two tasks and four repetitions,
explicit used 17,643 tokens, current 35,709 and native 19,305. That local result
does not cover the other eight tasks or omitted-field retrieval. The earlier
[ten-task current-roster campaign](STRUCTURAL-REQUIRED-FIELDS-PROMPT.md)
remains 41,792 native / 54,627 compact tokens (+30.71%), both 10/10 correct.
Neither historical result is replaced or used as a contemporaneous control.

The retained evidence already covers the unchanged a14 and new-2 compact
requests. The two explicit visible requests also appeared in the repeated
study. The actual new compact question/presentation combinations are therefore
**four details tasks (H2–H5) and two discovery tasks**. All ten native request
bodies match the prior full campaign. Repeating the other four pairs here
serves the contemporaneous all-ten aggregate; it does not declare their existing
evidence missing or combine old responses with new ones.

## Prospective comparison

Use **native versus selected explicit** on all ten questions, with the same
model, shared required-fields wrapper, provider defaults, exact-name lookup,
follow-up text, grading and slot order as the earlier ten-task campaign.
The existing runner and workflow are adapted to read the already validated
explicit files. There is no new configuration surface, renderer run, question,
retrieval mechanism, model parameter or product-policy change.

The adapted driver SHA-256 is
`a9669d68ac6cc269868952224f8d5ee44f9e8e366022a0dbe11ec9e0ab476616`.
All ten reused helpers remain byte-identical. The entire code from secret
access through transport, wrapper, lookup, grading and final accounting is
unchanged. The adaptation changes only display input validation and provenance
before that point. Independent static reconstruction fixed the twenty payloads
before inference and confirmed the unchanged questions, truths and order.

The `compact` arm name in the retained ledger schema means the selected
explicit presentation in this campaign. It comprises four explicit rosters
and two unchanged fallbacks; it is not a uniformly explicit six-view set.

| Task group | Tasks | Information required |
| --- | ---: | --- |
| Exact-name details | 6 | Three named native rows per snapshot, including fields missing or encoded in the selected display |
| Visible names and states | 2 | Total, exact operational-state counts, all names in native order, absent-name confirmation |
| Discovery | 2 | All names with nonempty PORTS in H4; all Created names with IMAGE exactly `alpine:3.22` in H5 |
| **Complete set** | **10** | **One native and one compact initial slot per task** |

The original eight pairs and sixteen slots remain intact. Append the same
four discovery slots used previously: H4 native then compact; H5 compact then
native. All twenty slots are fresh conversations. The renderer never receives
questions, expected answers or requested names. The two discovery predicates
and their truths remain byte-identical to their existing additional plan.

All requests use `meta/muse-ember-1.1:free` and the existing free Meta-only route.
Bodies contain only `model`, `messages` and `provider`. Provider generation
defaults remain in effect; no reasoning, sampling, response-format or output
limit parameter is added. The same one-lookup option is available to both arms.
The model supplies the names; an empty list asks for the complete original.
Selected rows retain all original cells and native row order.

Keep the existing **32-call cap**, **one lookup per slot**, **no retry** and
**workflow attempt 1**. Twenty initial slots leave room for twelve continuation
calls. Earlier behavior suggests eight compact lookups, but that is not imposed
on the model and is not an admission condition. Any failure, redundant native
lookup, extra cost, incomplete slot or unknown usage remains in the evidence.
No selective rerun or replacement follows a costly or wrong answer.

## Reused inputs and qualification

Restore only the frozen inputs and explicit display from
[artifact 16569953474](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48878236526/artifacts/16569953474):

- Source execution: comparator `6c217d820e713ed36058c323e8ab2d22eaf2d4b7`, run `48878236526`, attempt 1.
- Source ZIP SHA-256: `2b58733c11e08269df62fb89fb2965cd55179e04f89d683c89a3a94ba577cb2d`.
- **67 frozen files**: package, prepared views and current-roster views/stores.
- **25 explicit-display files**: manifest, six candidates and six native/selected/recovered triplets.
- Explicit manifest SHA-256: `c7e08935f479012d88b534fb7af1c8648fa6a819401df266eea74a5f08f50d24`.
- Current manifest SHA-256: `0a65860a8cadf229f1639a426d9d010f7c564057b13e41137cc44fbb05403cb4`.
- Prepared manifest SHA-256: `b146874edaf786ea3c6916efaf694e0b31eb4d2f45ca9aa28fe70d6e1a260481`.
- Installed package SHA-256: `4339ed7324e764c9711e638fe16d0de723cb38deb77187643faa6c400c5d1201`.
- Distributed tokenizer SHA-256: `e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff`.

The workflow installs the same package locally for provenance checks. It does
not regenerate the displays, invoke a recovery function, publish raw records,
bind new bytes, or copy any prior model response. Reader verification and exact
recovery remain tied to their earlier executions. All **92 input files** must
remain byte-identical to the retained artifact.

The original V39 source is artifact `16470968527`, ZIP SHA-256
`6d3e12acb44d1ea79717833f95caafc7ef65c7eb648cfae610259d161a7828c1`.
Its original plan is
`062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be`.
The unchanged two-task additional plan is
`6463099224e1a7d60e567721fc8fbf21c623602a5448fe759ca04e542c06d5eb`.
The common required-fields wrapper is
`6475f2ae44062cacaaa720c09483c8b662e6550e2f4c8e86f52673bca86d0c0d`.

| Snapshot | Native tokens | Previous current | Selected explicit set | Selection |
| --- | ---: | ---: | ---: | --- |
| a14 | 904 | 271 | 271 | Existing strict fallback |
| new-2 | 303 | 85 | 85 | Existing block fallback |
| holdout-2 | 442 | 87 | 121 | Explicit state per row |
| holdout-3 | 993 | 223 | 236 | Explicit state per row |
| holdout-4 | 2,096 | 330 | 397 | Explicit state per row |
| holdout-5 | 3,872 | 622 | 727 | Explicit state per row |
| **Six snapshots** | **8,610** | **1,618** | **1,837** | **78.66% reduction from native** |

Every selected view passes the full-view integer 70% floor. This is a display
size measure, separate from total inference use including all continuations.

## Measurements and interpretation fixed before inference

The primary comparison is the **all-call token sum of selected explicit versus
native within this execution across all ten tasks**, at equal factual quality.
Count prompt and completion, including repeated context, every lookup and all
attempts. Provider-reported reasoning is included in completion once. Any cache
counter is reported without subtracting it from prompt or total tokens.

An economy claim requires twenty complete initial slots, ten strictly correct
final answers in each arm, known usage for every attempted call and adequate
evidence for the needed fields. A workflow success alone is insufficient.
If those conditions fail, report the observed usage and the failure without
presenting the aggregate as an equal-quality economy result. Do not normalize
by correct answers or combine this run with previous native controls.

Report all ten pairs, each provider round, lookup names and exact returned
rows, and the disjoint **six-details / two-visible / two-discovery** groups.
Also retain the historical **original-eight / additional-discovery** grouping
for traceability. Describe changes to lookup behavior and first-call versus
continuation costs separately; do not discard the two unchanged display cases.

Independent checks must reconstruct truths from original tables and verify
all required recovery coverage. H4 discovery needs PORTS evidence for all 53
rows. H5 discovery needs IMAGE evidence for all fourteen Created candidates,
including the nonmatching candidates. Each details question needs the three
specified rows, or a superset covering them, plus the absent-name check.
Absence can be established from the complete namespace represented in the
initial view or an exact lookup; a redundant absence request is not required.
An explicit all-name request is counted as an effective full-original retrieval
even when the request is not the empty-list shorthand.

These are reused snapshots and questions, with one native/compact comparison
per task in a fixed order. The task mix, including two discovery questions out
of ten, does not estimate production frequency. This exploratory run can
describe the observed aggregate and remaining retrieval cost. It cannot alone
establish stable savings, a causal change against the historical current arm,
broader command coverage or unseen workload performance. The earlier repeated
visible-field result remains separate, including its losses and expensive
current response. No production default, merge or release follows this run.

## Outcome

The single predefined campaign completed at attempt 1 with **20/20 initial
slots, 28 responses and 10/10 strictly correct answers per arm**. There are no
retries, excluded tasks, missing responses, undispatched slots, unknown usage
or redundant native lookups. All eight compact retrievals provide the needed
evidence. `complete` and `semanticAcceptance` are true; the separately computed
primary economy comparison fails because compact consumes more total tokens.

### Execution, provenance and independent audit

- Comparator: [`45d13c72a8a61bf8dbb50815d72c9d7f12c7c15d`](https://github.com/gustavomhss/HuGR-Lean/commit/45d13c72a8a61bf8dbb50815d72c9d7f12c7c15d), source tree `cf2f9ebd27a71be3a0024895fd7b104e97c4e373`.
- [Linux run 48885772557](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48885772557), job `150339049967`, attempt 1, success on 2026-12-11.
- [Artifact 16574453986](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48885772557/artifacts/16574453986), `muse-explicit-full-evidence`: **162 files, 2,171,372 bytes**.
- ZIP SHA-256: `761f0fad7670fa6a1311eb53db09c12f3a5db7131ba91ddb8cfe17495380231b`.
- Explicit manifest remains `c7e08935f479012d88b534fb7af1c8648fa6a819401df266eea74a5f08f50d24`; the additional plan remains `6463099224e1a7d60e567721fc8fbf21c623602a5448fe759ca04e542c06d5eb`.

Independent baseline/provenance and semantic audits both **PASS**. They
verified ZIP digest and extraction, **92/92 unchanged inputs**, all twenty
initial requests against their prospective hashes, all eight continuation
requests, strict answers against independently reconstructed truths, exact
lookup selection and adequate coverage, fresh response IDs, and all raw usage
counters against the ledger and result. Every response reports Meta, the exact
Muse Ember model, `finish_reason=stop` and zero monetary cost.

The artifact contains **67 frozen files + 25 explicit-display files + 70 new
model-evidence files**. The last group contains four provenance/plan files,
ledger and result, all 28 request/response pairs, and all eight lookup records.
No old model response is included. The pre-dispatch offline prefix ran before
secret access with only its installed-directory path mapped in memory to the
already audited local package; it did not alter the final driver or any input.
The actual Linux run installed the same package, read the frozen selections and
reused prior recovery proofs. It invoked no renderer, independent product
reader, raw publication, binding or recovery function. This is new inference
evidence, not a new native qualification.

### Complete contemporary comparison

| Measurement | Native | Selected explicit (`compact`) |
| --- | ---: | ---: |
| Strictly correct final answers | 10/10 | 10/10 |
| Actual calls | 10 | 18 |
| Lookups | 0 | 8 |
| Returned original rows | 0 | 85 |
| Effective full-original retrievals | 0 | 1 |
| Prompt tokens | 18,498 | 14,978 |
| Completion tokens | 23,783 | 34,133 |
| Reported reasoning, already within completion | 21,485 | 31,099 |
| **Total tokens** | **42,281** | **49,111** |
| Reported cost | US$0 | US$0 |

Compact saves **3,520 prompt tokens** but adds **10,350 completion tokens**,
giving **6,830 more total tokens (+16.15%)**. The extra reported reasoning is
9,614 tokens, already included in completion and never added again. The two
arms together consume **91,392 tokens** across all 28 calls.

The ten compact initial calls use **5,870 prompt + 19,418 completion = 25,288
tokens**. Only two of those calls finish the task; the other eight request
rows. Their continuations add **9,108 prompt + 14,715 completion = 23,823**.
Both rounds belong to the primary total. An initial-only comparison would
omit the cost of completing eight answers.

The provider reports **5,696 cached prompt tokens in 16/28 responses**: 964
native in five responses and 4,732 compact in eleven. These remain inside the
reported prompt and total counts. No cache discount, normalization or inferred
monetary price is applied. Cache exposure is unequal; the route label alone
does not establish identical hidden serving conditions.

### Predeclared task groups

All final answers in each group are strictly correct in both arms.

| Disjoint group | Tasks | Native | Compact | Compact minus native |
| --- | ---: | ---: | ---: | ---: |
| Exact-name details | 6 | 28,314 | 28,761 | +447 (+1.58%) |
| Visible names and states | 2 | 4,587 | 3,767 | -820 (-17.88%) |
| Discovery | 2 | 9,380 | 16,583 | +7,203 (+76.79%) |
| **All tasks** | **10** | **42,281** | **49,111** | **+6,830 (+16.15%)** |

For continuity with the preceding full campaign, the original eight total
**32,901 native / 32,528 compact**, a **373-token saving (1.13%)**. Adding the
two discovery tasks reverses it. The original-eight subset does not determine
the predefined all-ten verdict.

### Every matched pair and compact round

| Pair | Native total | Compact first call | Compact continuation | Compact total | Compact minus native |
| --- | ---: | ---: | ---: | ---: | ---: |
| a14-details | 3,431 | 2,794 | 4,481 | 7,275 | +3,844 (+112.04%) |
| new-2-details | 2,648 | 1,910 | 2,127 | 4,037 | +1,389 (+52.45%) |
| holdout-2-details | 3,798 | 1,358 | 2,493 | 3,851 | +53 (+1.40%) |
| holdout-3-details | 4,285 | 1,569 | 2,827 | 4,396 | +111 (+2.59%) |
| holdout-4-details | 6,448 | 1,918 | 2,703 | 4,621 | -1,827 (-28.33%) |
| holdout-5-details | 7,704 | 2,036 | 2,545 | 4,581 | -3,123 (-40.54%) |
| holdout-2-visible | 2,131 | 1,707 | 0 | 1,707 | -424 (-19.90%) |
| holdout-3-visible | 2,456 | 2,060 | 0 | 2,060 | -396 (-16.12%) |
| holdout-4-discover-ports | 3,559 | 6,134 | 4,333 | 10,467 | +6,908 (+194.10%) |
| holdout-5-discover-image-created | 5,821 | 3,802 | 2,314 | 6,116 | +295 (+5.07%) |
| **All ten** | **42,281** | **25,288** | **23,823** | **49,111** | **+6,830 (+16.15%)** |

Compact wins **4/10 pairs** and loses **6/10**. The unchanged a14 and new-2
fallbacks remain fully included, along with all eight changed compact requests.
There is no format-only saving estimate formed by dropping those two cases.

### Retrieval and factual coverage

All six details tasks request exactly their three existing names. The returned
lines preserve every original cell and native row order. The model's request
order can differ from the return order; exact-name selection never reorders
the source. The requested sets are:

| Details snapshot | Requested names | Original rows returned |
| --- | --- | ---: |
| a14 | `lean-scale-22867-1796783607066844484-job-15`, `lean-scale-22867-1796783607066844484-job-0`, `lean-scale-22867-1796783607066844484-job-14` | 3 |
| new-2 | `metrics`, `api`, `cache` | 3 |
| holdout-2 | `alerts`, `front`, `metrics` | 3 |
| holdout-3 | `task-22`, `task-00`, `task-21` | 3 |
| holdout-4 | `web-stable`, `api-east`, `proxy-stable` | 3 |
| holdout-5 | `service-95`, `service-00`, `service-93` | 3 |

The details lookups do not request the separate absent name. Its absence is
already established by the complete namespace represented initially, including
a14's complete strict prefix/range. This satisfies the prospective coverage
rule without requiring a redundant lookup. Every final answer returns null
for that name. The H4 details answer correctly identifies `api-east`'s image
as `busybox:1.37.0`; the earlier roster campaign's wrong native image remains
in its own evidence.

For **H4 discovery**, compact requests `{"read_rows":[]}` and receives the
entire 53-row original. Independent coverage therefore includes PORTS for
every container, not only the nine eventual matches. Its first request costs
**586 prompt + 5,548 completion = 6,134 tokens**, including 5,374 reported
reasoning tokens. Its continuation costs **2,700 + 1,633 = 4,333**, including
1,524 reasoning. The combined **10,467** exceeds native's **3,559** by **6,908**.
The initial decision to request the original already costs more than the
complete native answer. The measured increase cannot be described solely as
the tokens in the recovered rows; the counters do not reveal an internal cause.

For **H5 discovery**, compact requests all fourteen Created candidates in
native order: `service-93`, `service-86`, `service-79`, `service-72`, `service-65`,
`service-58`, `service-51`, `service-44`, `service-37`, `service-30`, `service-23`,
`service-16`, `service-09`, `service-02`, plus the separate absent name. It
receives all fourteen rows and an explicit absent-name confirmation. Coverage
includes seven candidates with other images, not just the seven matches.
The two calls cost **936 + 2,866 = 3,802** and **1,540 + 774 = 2,314**, for
**6,116** versus **5,821** native (+5.07%).

Total recovered rows are **18 + 53 + 14 = 85**. There is one effective
full-original retrieval and no all-name request disguising another. All exact
selected text, requested/returned/absent name lists and text hashes are retained
in `model-evidence/<slot>.lookup.json`, and the same text appears in the
corresponding round-1 request. These are research selections from previously
recovered bytes, not a new native selective-retrieval feature.

### Every provider round

The table follows actual dispatch order. Round 0 is the initial call; round 1
is its lookup continuation. P is prompt, C completion, R reported reasoning
already included in C, and T equals P + C. All 28 responses report `stop`
and zero monetary cost.

| Attempt | Pair | Arm | Round | P | C | R | T |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | a14-details | native | 0 | 1,222 | 2,209 | 1,836 | 3,431 |
| 2 | a14-details | compact | 0 | 590 | 2,204 | 2,080 | 2,794 |
| 3 | a14-details | compact | 1 | 877 | 3,604 | 3,183 | 4,481 |
| 4 | new-2-details | compact | 0 | 358 | 1,552 | 1,476 | 1,910 |
| 5 | new-2-details | compact | 1 | 574 | 1,553 | 1,299 | 2,127 |
| 6 | new-2-details | native | 0 | 574 | 2,074 | 1,803 | 2,648 |
| 7 | holdout-2-details | native | 0 | 712 | 3,086 | 2,800 | 3,798 |
| 8 | holdout-2-details | compact | 0 | 396 | 962 | 900 | 1,358 |
| 9 | holdout-2-details | compact | 1 | 618 | 1,875 | 1,612 | 2,493 |
| 10 | holdout-3-details | compact | 0 | 515 | 1,054 | 979 | 1,569 |
| 11 | holdout-3-details | compact | 1 | 721 | 2,106 | 1,834 | 2,827 |
| 12 | holdout-3-details | native | 0 | 1,269 | 3,016 | 2,735 | 4,285 |
| 13 | holdout-4-details | native | 0 | 2,354 | 4,094 | 3,853 | 6,448 |
| 14 | holdout-4-details | compact | 0 | 665 | 1,253 | 1,190 | 1,918 |
| 15 | holdout-4-details | compact | 1 | 879 | 1,824 | 1,542 | 2,703 |
| 16 | holdout-5-details | compact | 0 | 1,006 | 1,030 | 962 | 2,036 |
| 17 | holdout-5-details | compact | 1 | 1,199 | 1,346 | 1,083 | 2,545 |
| 18 | holdout-5-details | native | 0 | 4,137 | 3,567 | 3,269 | 7,704 |
| 19 | holdout-2-visible | native | 0 | 668 | 1,463 | 1,330 | 2,131 |
| 20 | holdout-2-visible | compact | 0 | 352 | 1,355 | 1,242 | 1,707 |
| 21 | holdout-3-visible | compact | 0 | 466 | 1,594 | 1,396 | 2,060 |
| 22 | holdout-3-visible | native | 0 | 1,220 | 1,236 | 1,026 | 2,456 |
| 23 | holdout-4-discover-ports | native | 0 | 2,275 | 1,284 | 1,196 | 3,559 |
| 24 | holdout-4-discover-ports | compact | 0 | 586 | 5,548 | 5,374 | 6,134 |
| 25 | holdout-4-discover-ports | compact | 1 | 2,700 | 1,633 | 1,524 | 4,333 |
| 26 | holdout-5-discover-image-created | compact | 0 | 936 | 2,866 | 2,712 | 3,802 |
| 27 | holdout-5-discover-image-created | compact | 1 | 1,540 | 774 | 711 | 2,314 |
| 28 | holdout-5-discover-image-created | native | 0 | 4,067 | 1,754 | 1,637 | 5,821 |
| **All 28** | **All ten pairs** | **Both** | | **33,476** | **57,916** | **52,584** | **91,392** |

### Interpretation and decision

The complete comparison passes answer quality and retrieval coverage but
fails aggregate economy. The explicit visible rows remain useful in the two
direct-answer cases here, while all six details together are slightly more
expensive and discovery more than offsets the original-eight saving. H4
discovery contributes 6,908 additional tokens; the other nine pairs together
differ by -78. This describes concentration within the full result, not a
replacement comparison with that case removed.

The expensive H4 initial call and the a14 continuation both remain in full.
The a14/new-2 displays are unchanged from the prior campaign and still enter
the complete aggregate. These observations support keeping attention on the
cost of choosing and processing recovery when task fields are not directly
available. They do not identify a hidden reasoning cause or justify a
task-specific product admission rule.

Descriptively, the earlier full-ten campaign used **41,792 native / 54,627
current-roster tokens (+30.71%)**, while this one uses **42,281 / 49,111
(+16.15%)**. Compact use is 5,516 lower and native use is 489 higher across
those two runs. Current is not an arm of the new experiment; these differences
cannot establish a causal format improvement or a stable reduction in
overhead. Prior responses and the earlier verdict are preserved separately.

The repeated two-visible-task study remains **19,305 native / 35,709 current /
17,643 explicit**, with all 24 answers correct, four repetitions, and all losses
retained. Its local primary saving of 50.59% against current is not an all-ten
result. The present visible subtotal of 4,587 / 3,767 is also kept within its
own complete run. No historical answer is substituted for a current control.

This is one comparison per reused task in a fixed order. The task mix does
not estimate real usage frequency; provider and cache conditions are not fully
controlled. No unseen workload, broader command family, native process
behavior or new recovery implementation was qualified. The latest clean
comparison of the previously qualified product itself remains **32,346 /
34,131 (+5.52%)**, both 8/8 correct.

Retain the candidate and complete negative all-ten economy result as research
evidence in draft #247. Keep the native product and admission priority as
qualified. Frozen #237 and #246 remain unchanged. No merge or release follows
from this result.
