# Explicit-state views across all ten existing tasks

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

Pending the single predefined ten-task comparison and independent audit.
