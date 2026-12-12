# Literal field groups: prospective operational comparison

**Candidate and independent reader verified; model comparison pending.** This follows the corrected
[nine-task operational comparison](STRUCTURAL-OPERATIONAL-TASKS.md), whose
contemporaneous totals were 32,970 native / 46,114 compact tokens, with all nine
answers correct and supported in each arm. Those historical numbers are not
controls for this experiment.

The observed expensive direct answers motivate a concrete hypothesis: mapping
literal field values directly to container names may reduce model work compared
with interpreting formulas, repeating cycles and positional dictionaries. The
candidate also changes which fields are initially available. This comparison
therefore measures the complete presentation policy and its information
availability; it does not isolate readability as a causal mechanism.

## Fixed scope

Use the same six qualified Docker snapshots, the same nine questions and their
existing [factual rubric](STRUCTURAL-OPERATIONAL-RUBRIC.md). The task order stays:

1. job-exit-diagnosis — a14, local.
2. published-api-cache-endpoints — new-2, local.
3. queue-db-triage — holdout-2, local.
4. task-launch-check — holdout-3, local.
5. api-runtime-comparison — holdout-4, local.
6. service-configuration-check — holdout-5, local.
7. launch-recency-comparison — holdout-5, local.
8. batch-outcome-summary — a14, global.
9. running-image-inventory — holdout-4, global.

No task, target name, requested field or expected fact changes. All nine remain
in the primary totals, including tasks whose current and candidate observations
are byte-identical. The seven-local/two-global mix remains a selected diagnostic
sample, not a distribution measured in production. Previously inspected
synthetic data are not an unseen holdout.

## One candidate policy, selected before inference

For every snapshot, construct the same candidate using all container names and
the same fixed fields: operational state (including exit code and health/pause
annotation, without elapsed time), image, configured command, creation age and
ports. Group equal literal values by the names that have that value. A declared
common name prefix may be factored out; consecutive numeric suffixes may form
inclusive ranges. The presentation does not use row-position arithmetic,
modulo, repeating cycles, or dictionary indices. It does not preserve native
row order, container IDs or elapsed state times; the full original remains the
resource for those facts.

A complete candidate is eligible only when its independently verified fields
match the native observation, its bytes are smaller than the original and its
complete view, including explanation and recovery locator, uses at most 30% of
the original's tokens with the distributed tokenizer. Use integer comparison.
Select the eligible candidate; otherwise retain the exact qualified current
view. The policy has no task/name-specific selection or inference feedback.
Keep every proposed view and rejection in the evidence.

The new grammar is a **research presentation**, checked by a separately written
reader. The installed product reader does not thereby gain support for it.
Record research-reader verification separately from installed-reader acceptance
and product admission. This experiment neither activates a new native route
nor changes the existing strict/operations/roster product priority.

## Three fresh arms

| Arm | Initial observation |
| --- | --- |
| native | Exact retained original table |
| current | Exact qualified compact view |
| readable | Candidate selected by the uniform pre-inference policy, or exact current fallback |

Run all 27 initial conversations freshly. There is no response reuse, even for
byte-identical current/readable inputs. The common prompt is unchanged:

```text
Using this captured Docker snapshot, answer the following task.

{question}

If you need the complete original snapshot, reply with {"read_original":true}.

Observation:
{view}
```

Final answers remain free-form. All three arms can request the same complete
original repeatedly; the reply is the exact retained original after
`Complete original snapshot:`. No evaluator requirement forces retrieval or
decoding. No additional hint, selected row, model tool schema or output format
is introduced. The request still contains only `model`, `messages`, `provider`,
using `meta/muse-ember-1.1:free`, the existing free Meta-only route and provider
generation defaults.

| Task position | First | Second | Third |
| ---: | --- | --- | --- |
| 1 | native | current | readable |
| 2 | current | readable | native |
| 3 | readable | native | current |
| 4 | native | readable | current |
| 5 | readable | current | native |
| 6 | current | native | readable |
| 7 | native | current | readable |
| 8 | current | readable | native |
| 9 | readable | native | current |

Each arm occupies each position three times; pairwise precedence is 5/4. This
fixed balance does not eliminate stochastic provider variation or unequal
caching. All initial calls precede continuations; original requests return to
the end of the same queue.

The prospective total cap is **48 calls**, for 27 initial slots and up to 21
continuations. It preserves the previous capacity ratio (32 calls / 18 initial
slots). Freeze the cap before inference; never raise it after seeing results.
Use attempt 1, no retry or selective replacement. Preserve all calls, errors,
unfinished slots and known/unknown usage. Report a pending final request as
pending, without inventing a continuation or answer.

## Evaluation and interpretation fixed in advance

Two independent factual readings assess the actual free answers before current
usage is disclosed. Accept equivalent wording and all correct forms allowed by
the existing rubric. Then check the actual initial observations and delivered
originals, including material extra claims. Do not infer grounding merely from
a correct guess or from a recovery receipt that was never delivered.

Report both complete, contemporaneous comparisons:

- **readable minus current:** observed effect of the new presentation policy.
- **readable minus native:** observed total token economy against the original.

Equal-quality economy claims require all nine tasks correct, complete and
supported in both arms of the stated comparison, plus known usage for every
attempted call. Preserve actual costs when this fails and state the failed
condition; never normalize by correct answers or drop difficult tasks.

Sum prompt plus completion across every call. Report reasoning as included in
completion, never added twice; report cached prompt tokens without subtracting
them. Retain redundant recovery, outliers and failures. Publish every pair and
provider call, the seven-local and two-global groups, and initial/continuation
partitions. Also report the predeclared groups whose current/readable bytes
changed or stayed identical. Those diagnostic groups do not replace the full
nine-task result. Gains on identical inputs are not evidence attributable to
the new display.

## Source and recovery

The 28 qualified inputs remain identical to the previous run. The transport is
the same pinned artifact 16578977898, run 48891815835. It contains the qualified
package and prepared views, plus two already emitted raw records needed by the
strict a14/H5 views when rendered as partial fields. Reuse those actual records
only after byte comparison with the originals. Do not generate or choose fresh
IDs to make the token floor pass.

Original access in the model experiment replays already retained exact bytes.
It is not a new live raw-store lifetime test, CLI recovery run or product
qualification. The source package, distributed tokenizer, raw-record hashes,
candidate views, source scripts and prospective request plan are fixed before
credential access. Production changes require a separate implementation and
qualification after this research result.

## Preparation receipt

The [offline feasibility receipt](STRUCTURAL-READABLE-FEASIBILITY.json) retains
all six final proposals and the earlier rejected designs. A first design
grouping complete field tuples exceeded the floor in every snapshot. A globally
revised policy groups each field independently. Preliminary measurements with
temporary locator text are identified separately from confirmed measurements
with the actual retained IDs; no preliminary locator is used for inference.

| Snapshot | Original | Current | Literal-field candidate | Integer ceiling | Selected |
| --- | ---: | ---: | ---: | ---: | ---: |
| a14 | 904 | 271 | 267 | 271 | 267 |
| new-2 | 303 | 85 | 204 | 90 | 85 |
| holdout-2 | 442 | 87 | 279 | 132 | 87 |
| holdout-3 | 993 | 200 | 384 | 297 | 200 |
| holdout-4 | 2,096 | 529 | 1,197 | 628 | 529 |
| holdout-5 | 3,872 | 1,091 | 1,049 | 1,161 | 1,049 |
| **Six selected views** | **8,610** | **2,263** | — | — | **2,217** |

The selected displays reduce input-view size by **74.25%**, versus 73.72% for
current. These are local tokenizer measurements, not model-consumption results.
Every selected view meets the individual integer 70% floor. All six proposed
views pass the independent research reader, but none is admitted by the
installed product reader. Only a14/H5 select the new grammar; the other four
retain their qualified observations byte for byte.

| Prospective diagnostic group | Tasks |
| --- | --- |
| Changed observation, four tasks | job-exit-diagnosis; service-configuration-check; launch-recency-comparison; batch-outcome-summary |
| Identical current/readable observation, five tasks | published-api-cache-endpoints; queue-db-triage; task-launch-check; api-runtime-comparison; running-image-inventory |

The changed snapshots expose all five literal fields by name/suffix, while
container IDs and elapsed STATUS time become recovery-only. No fact requested
by these nine tasks becomes unavailable. In the four unchanged observations,
the same two tasks still need missing fields: api/cache PORTS and task-17
COMMAND. The manifest records all eight field-availability categories before
model execution, including omitted data outside these questions.

For example, a14 associates `Exited (4)` directly with suffix `4`, and
`"sh -c 'exit 4'"` with suffixes `11,4`, under its declared full name prefix.
The current view instead uses the expression `{r%7}`. H5 associates creation
ages with name suffix ranges directly, rather than requiring a position in a
separate run list. These are equivalent facts for the selected questions; the
model is given no instruction to prefer either representation.

The independent reader compared **205 names and 1,025 visible cells** with the
originals and rejected **24 targeted corruptions** of values, partitions,
names, ranges, identifiers, missing fields and bounds. Two complete generations
produced the same 25 output files. The final review extends the original probe
results by exact identity of the 24 stdout files and unchanged reader, without
repeating the probes.

| Prospective evidence | SHA-256 |
| --- | --- |
| Candidate manifest | `8a2f58378f05b56a40943b4c2f4f841147674ecbc9234ef5ae560222db6971ed` |
| Candidate preparer | `06ca8d59ea8df0073d688cbb4ac58bb492c8f90ee36f59938e86648e17b074ef` |
| Independent research reader | `72efb3c6e713259626d556a352341cb6d144093c31bf253b887fcf27e879864e` |
| Offline feasibility receipt | `c1dd3717be42814f87ffc8e82625b3087eb3b26996e5e7554ce669e368abb53c` |
| Independent final reader review | `71c2658877ec5df3a7e45860e0ab9c48a990a3330e15d83a8f925fbbcd593ae1` |
| Three-arm runner | `dd87b0d9deadf59a5d6b1a3d6bc25f9fb60b183eed882cc3cc41c396ec94181a` |
| Prospective 27-request plan | `394d6f5c5de8200fb93392aff22d227ad76c764350cb7077ede711b17aed2a76` |
| Offline runner review | `de994ca315a3a28fcc72be403fa456f09b27e00e44a5f700968ac4e1ca190394` |

The existing workflow uses the `[run muse] ` commit prefix to distinguish an
intentional model run from documentation-only updates. The preflight verified
all 27 actual initial request bodies before credential access. Four offline
scenarios cover direct answers, repeated originals, the 48-call cap and an error
with known usage. Questions, prompt and ten helpers remain literally unchanged;
the transport and collector functions differ only in the prospective cap.

Repository structure and TypeScript checking pass; the six architecture/feature
ledger checks also pass. Product source and registration remain unchanged.
