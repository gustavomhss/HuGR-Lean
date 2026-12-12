# Literal field groups: complete operational comparison

**All 27 final answers are correct, complete and supported.** Across the same
nine tasks, the readable policy uses **21,714 total tokens**, versus **44,859
current** and **22,672 native**. That is an observed **51.6% reduction against
current**, and a much smaller **4.23% reduction against native**. Every one of
the 31 actual calls is included. The new grammar remains a research candidate.

The five tasks with identical current/readable request bodies account for
7,774 tokens of the current/readable difference; that portion cannot be
attributed to the new representation. The four tasks with changed observations
use 7,155 readable / 22,526 current / 11,706 native tokens. These diagnostic
groups were fixed before inference and do not replace the complete result.
A single run on reused synthetic snapshots, with unequal caching and changed
field availability, does not establish a general or stable product saving.

[Executed comparator](https://github.com/gustavomhss/HuGR-Lean/commit/312aaebbfe5d3fc632c148a3f7b0fc40a9f926a5)
· [Run 48913710508](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48913710508)
· [Raw artifact 16589482502](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48913710508/artifacts/16589482502)
· [Derived answers, support and all-call evidence](STRUCTURAL-READABLE-EVIDENCE.json).

## Answer quality and actual evidence

Two separate factual readings saved their judgments before current costs were
disclosed, and both judged all 27 final answers correct and complete under the
existing rubric. The subsequent source-support check verified all 27 against
the observations actually delivered, including all six flagged sets of material
extra claims. Twenty-three initial observations contained the required facts;
the other four conversations received the exact requested originals before
answering. There are no contradicted or unresolved material extra claims.

The support reviewer authored the candidate renderer and performed factual
review 1. The separately written research reader verified candidate fields;
a different auditor checked protocol, identity and accounting. These are
attributed roles, not a claim of three independent factual regradings. Prior
corpus knowledge and encoding cues prevent a claim of complete blinding.
The derived evidence retains every final answer, expected facts, both factual
labels, support basis, actual delivery, raw usage object and response identity.

All 27 conversations completed, with all 31 usages known. All responses used
Meta / `meta/muse-ember-1.1:free` and finished with `stop`. There were no errors,
unknown-usage attempts, retries, replacements, discarded results, unattempted
slots, pending continuations or cap exhaustion. Equal-quality conditions pass
for these two observed comparisons; production generalization remains open.

## Complete contemporaneous result

| Arm | Slots | Calls | Prompt | Cached within prompt | Completion | Reasoning within completion | Total | Reported cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| native | 9 | 9 | 15,988 | 11,728 | 6,684 | 6,092 | 22,672 | 0 |
| current | 9 | 11 | 6,404 | 1,500 | 38,455 | 37,034 | 44,859 | 0 |
| readable | 9 | 11 | 6,290 | 488 | 15,424 | 14,585 | 21,714 | 0 |

| Comparison | Prompt difference | Completion difference | Total difference | Change vs comparator |
| --- | --- | --- | --- | --- |
| readable − current | -114 | -23,031 | -23,145 | -51.6% |
| readable − native | -9,698 | +8,740 | -958 | -4.23% |
| current − native | -9,584 | +31,771 | +22,187 | +97.86% |

The readable arm used 23,145 fewer total tokens than current (51.5950% fewer), and 958 fewer than native (4.22548% fewer). These are observed totals for this one nine-task run. The 23,145-token readable/current difference comprises 114 prompt tokens and 23,031 completion tokens. Reasoning tokens are already part of completion. Cached tokens remain in prompt; they are not deducted. All 31 reported costs are zero and all cache-write counts are zero.

## Fixed diagnostic groups

| Group | Native total | Current total | Readable total | Readable − current | R/C change | Readable − native | R/N change |
| --- | --- | --- | --- | --- | --- | --- | --- |
| All nine | 22,672 | 44,859 | 21,714 | -23,145 | -51.6% | -958 | -4.23% |
| Changed four | 11,706 | 22,526 | 7,155 | -15,371 | -68.24% | -4,551 | -38.88% |
| Identical five | 10,966 | 22,333 | 14,559 | -7,774 | -34.81% | +3,593 | +32.76% |
| Local seven | 16,460 | 35,909 | 15,712 | -20,197 | -56.24% | -748 | -4.54% |
| Global two | 6,212 | 8,950 | 6,002 | -2,948 | -32.94% | -210 | -3.38% |

The five identical-observation tasks account for 7,774 tokens of the readable/current difference. That portion cannot be attributed to the new display: their actual initial request bodies match byte for byte between current and readable, while each conversation has a distinct fresh response ID. In the unchanged group, readable still uses 3,593 more tokens than native. The four changed tasks account for the remaining 15,371-token readable/current difference. The observed overall 958-token advantage over native is the net of a 4,551-token reduction in changed tasks and a 3,593-token increase in unchanged tasks.

Changed tasks: job-exit-diagnosis; service-configuration-check; launch-recency-comparison; batch-outcome-summary. Identical tasks: published-api-cache-endpoints; queue-db-triage; task-launch-check; api-runtime-comparison; running-image-inventory. Only batch-outcome-summary and running-image-inventory are global.

### Full group accounting

| Group | Arm | Slots | Calls | Prompt | Cached | Completion | Reasoning | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Changed four | native | 4 | 4 | 9,790 | 7,656 | 1,916 | 1,621 | 11,706 |
| Changed four | current | 4 | 4 | 2,986 | 0 | 19,540 | 18,839 | 22,526 |
| Changed four | readable | 4 | 4 | 2,872 | 0 | 4,283 | 3,976 | 7,155 |
| Identical five | native | 5 | 5 | 6,198 | 4,072 | 4,768 | 4,471 | 10,966 |
| Identical five | current | 5 | 7 | 3,418 | 1,500 | 18,915 | 18,195 | 22,333 |
| Identical five | readable | 5 | 7 | 3,418 | 488 | 11,141 | 10,609 | 14,559 |
| Local seven | native | 7 | 7 | 12,867 | 9,692 | 3,593 | 3,202 | 16,460 |
| Local seven | current | 7 | 9 | 5,486 | 1,500 | 30,423 | 29,309 | 35,909 |
| Local seven | readable | 7 | 9 | 5,377 | 488 | 10,335 | 9,787 | 15,712 |
| Global two | native | 2 | 2 | 3,121 | 2,036 | 3,091 | 2,890 | 6,212 |
| Global two | current | 2 | 2 | 918 | 0 | 8,032 | 7,725 | 8,950 |
| Global two | readable | 2 | 2 | 913 | 0 | 5,089 | 4,798 | 6,002 |

## Every task and paired comparison

| Task | Group / scope | Native | Current | Readable | R − C | R/C change | R − N | R/N change | C − N |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| job-exit-diagnosis | changed / local | 1,475 | 9,181 | 1,067 | -8,114 | -88.38% | -408 | -27.66% | +7,706 |
| published-api-cache-endpoints | identical / local | 1,146 | 1,596 | 1,652 | +56 | +3.51% | +506 | +44.15% | +450 |
| queue-db-triage | identical / local | 1,281 | 944 | 1,206 | +262 | +27.75% | -75 | -5.85% | -337 |
| task-launch-check | identical / local | 1,407 | 3,541 | 3,621 | +80 | +2.26% | +2,214 | +157.36% | +2,134 |
| api-runtime-comparison | identical / local | 2,594 | 8,531 | 3,454 | -5,077 | -59.51% | +860 | +33.15% | +5,937 |
| service-configuration-check | changed / local | 4,233 | 7,323 | 2,361 | -4,962 | -67.76% | -1,872 | -44.22% | +3,090 |
| launch-recency-comparison | changed / local | 4,324 | 4,793 | 2,351 | -2,442 | -50.95% | -1,973 | -45.63% | +469 |
| batch-outcome-summary | changed / global | 1,674 | 1,229 | 1,376 | +147 | +11.96% | -298 | -17.80% | -445 |
| running-image-inventory | identical / global | 4,538 | 7,721 | 4,626 | -3,095 | -40.09% | +88 | +1.94% | +3,183 |

### Every task-arm component

| Task | Arm | Calls | Original requests / delivered | Prompt | Cached | Completion | Reasoning | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| job-exit-diagnosis | native | 1 | 0 / 0 | 975 | 0 | 500 | 425 | 1,475 |
| job-exit-diagnosis | current | 1 | 0 / 0 | 343 | 0 | 8,838 | 8,533 | 9,181 |
| job-exit-diagnosis | readable | 1 | 0 / 0 | 338 | 0 | 729 | 657 | 1,067 |
| published-api-cache-endpoints | native | 1 | 0 / 0 | 361 | 0 | 785 | 707 | 1,146 |
| published-api-cache-endpoints | current | 2 | 1 / 1 | 611 | 0 | 985 | 888 | 1,596 |
| published-api-cache-endpoints | readable | 2 | 1 / 1 | 611 | 488 | 1,041 | 941 | 1,652 |
| queue-db-triage | native | 1 | 0 / 0 | 502 | 0 | 779 | 736 | 1,281 |
| queue-db-triage | current | 1 | 0 / 0 | 151 | 116 | 793 | 733 | 944 |
| queue-db-triage | readable | 1 | 0 / 0 | 151 | 0 | 1,055 | 998 | 1,206 |
| task-launch-check | native | 1 | 0 / 0 | 1,045 | 0 | 362 | 309 | 1,407 |
| task-launch-check | current | 2 | 1 / 1 | 1,508 | 1,384 | 2,033 | 1,918 | 3,541 |
| task-launch-check | readable | 2 | 1 / 1 | 1,508 | 0 | 2,113 | 1,999 | 3,621 |
| api-runtime-comparison | native | 1 | 0 / 0 | 2,144 | 2,036 | 450 | 406 | 2,594 |
| api-runtime-comparison | current | 1 | 0 / 0 | 573 | 0 | 7,958 | 7,731 | 8,531 |
| api-runtime-comparison | readable | 1 | 0 / 0 | 573 | 0 | 2,881 | 2,786 | 3,454 |
| service-configuration-check | native | 1 | 0 / 0 | 3,913 | 3,828 | 320 | 282 | 4,233 |
| service-configuration-check | current | 1 | 0 / 0 | 1,143 | 0 | 6,180 | 5,992 | 7,323 |
| service-configuration-check | readable | 1 | 0 / 0 | 1,091 | 0 | 1,270 | 1,217 | 2,361 |
| launch-recency-comparison | native | 1 | 0 / 0 | 3,927 | 3,828 | 397 | 337 | 4,324 |
| launch-recency-comparison | current | 1 | 0 / 0 | 1,157 | 0 | 3,636 | 3,514 | 4,793 |
| launch-recency-comparison | readable | 1 | 0 / 0 | 1,105 | 0 | 1,246 | 1,189 | 2,351 |
| batch-outcome-summary | native | 1 | 0 / 0 | 975 | 0 | 699 | 577 | 1,674 |
| batch-outcome-summary | current | 1 | 0 / 0 | 343 | 0 | 886 | 800 | 1,229 |
| batch-outcome-summary | readable | 1 | 0 / 0 | 338 | 0 | 1,038 | 913 | 1,376 |
| running-image-inventory | native | 1 | 0 / 0 | 2,146 | 2,036 | 2,392 | 2,313 | 4,538 |
| running-image-inventory | current | 1 | 0 / 0 | 575 | 0 | 7,146 | 6,925 | 7,721 |
| running-image-inventory | readable | 1 | 0 / 0 | 575 | 0 | 4,051 | 3,885 | 4,626 |

## Initial and continuation partitions

| Phase | Arm | Calls | Prompt | Cached | Completion | Reasoning | Total |
| --- | --- | --- | --- | --- | --- | --- | --- |
| initial | native | 9 | 15,988 | 11,728 | 6,684 | 6,092 | 22,672 |
| initial | current | 9 | 4,679 | 360 | 37,186 | 35,903 | 41,865 |
| initial | readable | 9 | 4,565 | 116 | 14,492 | 13,776 | 19,057 |
| continuation | native | 0 | 0 (no call) | 0 (no call) | 0 (no call) | 0 (no call) | 0 (no call) |
| continuation | current | 2 | 1,725 | 1,140 | 1,269 | 1,131 | 2,994 |
| continuation | readable | 2 | 1,725 | 372 | 932 | 809 | 2,657 |

The native continuation partition has no calls; zero is displayed for that empty partition, not imputed for missing usage. The machine-readable collector-compatible aggregate retains null for the empty partition. All four continuation requests were actually dispatched after all 27 initial calls, and all four delivered the exact retained original.

| Original request slot | Request attempt | Delivered attempt | Original SHA-256 |
| --- | --- | --- | --- |
| published-api-cache-endpoints-current | 4 | 28 | `2f703ab8260ad3144498035d26b402b34449c2ceacbe9e947f80f9ccfacd2508` |
| published-api-cache-endpoints-readable | 5 | 29 | `2f703ab8260ad3144498035d26b402b34449c2ceacbe9e947f80f9ccfacd2508` |
| task-launch-check-readable | 11 | 30 | `621dedf5887dba779cb0426533cd2c4565ba744699b409748be184d77ecd0178` |
| task-launch-check-current | 12 | 31 | `621dedf5887dba779cb0426533cd2c4565ba744699b409748be184d77ecd0178` |

Each continuation request contained exactly the prior initial message, the visible assistant original request, and `Complete original snapshot:
` followed by the full byte-identical native text. Receipts alone were not counted as deliveries. All four originals were requested for the two tasks with absent requested fields: api/cache PORTS and task-17 COMMAND. No other slot requested the original.

## Every actual provider call

Rounds are zero-based: round 0 is initial; round 1 is a continuation. Every row below has HTTP 200, ledger status COMPLETE, actual provider Meta, actual model `meta/muse-ember-1.1:free`, reported cost 0, and a valid prompt + completion = total identity. All reported reasoning counts fit within completion; all cached counts fit within prompt.

| Attempt | Task | Arm | Round | Prompt | Cached | Completion | Reasoning | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | job-exit-diagnosis | native | 0 | 975 | 0 | 500 | 425 | 1,475 |
| 2 | job-exit-diagnosis | current | 0 | 343 | 0 | 8,838 | 8,533 | 9,181 |
| 3 | job-exit-diagnosis | readable | 0 | 338 | 0 | 729 | 657 | 1,067 |
| 4 | published-api-cache-endpoints | current | 0 | 145 | 0 | 395 | 373 | 540 |
| 5 | published-api-cache-endpoints | readable | 0 | 145 | 116 | 504 | 471 | 649 |
| 6 | published-api-cache-endpoints | native | 0 | 361 | 0 | 785 | 707 | 1,146 |
| 7 | queue-db-triage | readable | 0 | 151 | 0 | 1,055 | 998 | 1,206 |
| 8 | queue-db-triage | native | 0 | 502 | 0 | 779 | 736 | 1,281 |
| 9 | queue-db-triage | current | 0 | 151 | 116 | 793 | 733 | 944 |
| 10 | task-launch-check | native | 0 | 1,045 | 0 | 362 | 309 | 1,407 |
| 11 | task-launch-check | readable | 0 | 249 | 0 | 1,718 | 1,660 | 1,967 |
| 12 | task-launch-check | current | 0 | 249 | 244 | 1,354 | 1,302 | 1,603 |
| 13 | api-runtime-comparison | readable | 0 | 573 | 0 | 2,881 | 2,786 | 3,454 |
| 14 | api-runtime-comparison | current | 0 | 573 | 0 | 7,958 | 7,731 | 8,531 |
| 15 | api-runtime-comparison | native | 0 | 2,144 | 2,036 | 450 | 406 | 2,594 |
| 16 | service-configuration-check | current | 0 | 1,143 | 0 | 6,180 | 5,992 | 7,323 |
| 17 | service-configuration-check | native | 0 | 3,913 | 3,828 | 320 | 282 | 4,233 |
| 18 | service-configuration-check | readable | 0 | 1,091 | 0 | 1,270 | 1,217 | 2,361 |
| 19 | launch-recency-comparison | native | 0 | 3,927 | 3,828 | 397 | 337 | 4,324 |
| 20 | launch-recency-comparison | current | 0 | 1,157 | 0 | 3,636 | 3,514 | 4,793 |
| 21 | launch-recency-comparison | readable | 0 | 1,105 | 0 | 1,246 | 1,189 | 2,351 |
| 22 | batch-outcome-summary | current | 0 | 343 | 0 | 886 | 800 | 1,229 |
| 23 | batch-outcome-summary | readable | 0 | 338 | 0 | 1,038 | 913 | 1,376 |
| 24 | batch-outcome-summary | native | 0 | 975 | 0 | 699 | 577 | 1,674 |
| 25 | running-image-inventory | readable | 0 | 575 | 0 | 4,051 | 3,885 | 4,626 |
| 26 | running-image-inventory | native | 0 | 2,146 | 2,036 | 2,392 | 2,313 | 4,538 |
| 27 | running-image-inventory | current | 0 | 575 | 0 | 7,146 | 6,925 | 7,721 |
| 28 | published-api-cache-endpoints | current | 1 | 466 | 0 | 590 | 515 | 1,056 |
| 29 | published-api-cache-endpoints | readable | 1 | 466 | 372 | 537 | 470 | 1,003 |
| 30 | task-launch-check | readable | 1 | 1,259 | 0 | 395 | 339 | 1,654 |
| 31 | task-launch-check | current | 1 | 1,259 | 1,140 | 679 | 616 | 1,938 |

## What this result changes

The four changed tasks save 15,371 tokens against current in this run. Three
improve and one worsens: `batch-outcome-summary` rises from 1,229 to 1,376
(+147; +11.96%). All four use fewer tokens than native. Across all nine tasks,
readable wins five pairs and loses four against each comparator. Every loss
and outlier remains in the primary totals.

The remaining five tasks still use the current views. The readable label does
not change their input. Their 7,774-token difference from current is observed
variation, not a display improvement. Together they cost 14,559 readable versus
10,966 native (+3,593); this offsets most of the 4,551-token native reduction
in the changed group, leaving the complete 958-token advantage.

Output size and total model consumption are separate measurements. The six
selected displays use 2,217 versus 8,610 original tokens (74.25% reduction),
but prompt plus completion over the actual task conversations falls only 4.23%
against native. Of the 23,145-token readable/current decrease, just 114 are
prompt tokens; 23,031 are completion tokens. Usage counters support this
accounting, not a claim about the model's internal cause.

Concrete remaining constraints are visible in the full result. The uniform
literal policy does not meet the 70% view floor on four snapshots and therefore
keeps their current formats. Two of those formats omit the requested PORTS or
COMMAND, producing four actual original deliveries. Task-launch checking still
costs 3,621 readable versus 1,407 native. The unchanged API runtime and running
image tasks also remain more expensive than native. Extending a readable policy
to those snapshots while preserving required facts and the floor is a remaining
engineering problem. This run has not solved or qualified that extension.

## Execution provenance and verification

The independent protocol/accounting audit passes 762 checks. It verifies all
28 qualified inputs, both historical raw records, all 25 readable output files
(including rejected proposals), all 27 prospective initial request identities,
all continuation histories and all per-call usage. The 31 response IDs are
unique and disjoint from 375 retained historical IDs. ZIP CRC, entry paths,
unique names, extracted file set and byte identities pass. The nine package
modules, distributed tokenizer and package manifest retain their qualified
identities. The derived evidence contains all response IDs and request/response
hashes without publishing hidden reasoning text.

| Identity | Value |
| --- | --- |
| Executed commit | `312aaebbfe5d3fc632c148a3f7b0fc40a9f926a5` |
| Executed tree | `df66399f4ccc5473e80e953245ce7580ef35ada3` |
| Run / attempt | `48913710508 / 1` |
| Artifact / bytes / files | `16589482502 / 2,221,678 / 154` |
| Artifact ZIP SHA-256 | `46ace5460234ec6ee5bfea54cf7ca2a93d9baaaba9e43c4b6f137f547fbf6683` |
| Frozen source rubric SHA-256 | `6ff8b372581d9ecc5014d9c37828730be356ac47c8c6473b2d8adb049a65932b` |
| Published rubric SHA-256 | `05653c882e7e72e072a7fa614de200392d5090df9357ce2076a14fc0a43fbbac` |
| Independent accounting audit SHA-256 | `2f208d4fc18036037a443ce991d51e3a6e0bdb165ca728995cd4e02787f032e3` |
| First factual review SHA-256 | `8384729b6523ea570ce99a9d0dc26447661b21b723e96c3bf87730768bf46dc3` |
| Second factual review SHA-256 | `759ba1f1c40de28f9ae1540e243c3b6b903a14eac08ce7b023032fdf25479d13` |
| Factual agreement SHA-256 | `6a62af62a0a8303fab8076b8a27ccb566cedfeeb71abcb81466b82bca745bdd9` |
| Attributed source-support review SHA-256 | `385ad9b9c47f874bc2baf8556731ea424e40c1d7297857acb20d53d3bd2a7d07` |
| Derived closeout evidence SHA-256 | `5c2f08453052d66d616d78aaa306e044e97708fbd6dd9012720fdffb8a45ff09` |

The frozen and published rubric copies differ only in two introductory
link/reference adaptations. The entire evaluation body and all nine criteria
are byte-identical. No task or grading criterion changed after inference.
The source receipt hashes identify the fixed review stages; the consolidated
JSON preserves their answer-level findings and the complete call accounting.
The raw workflow artifact is separately pinned above and follows GitHub's
artifact retention policy.

This campaign runs the three-arm runner pinned in the preparation receipt
below. The final documentation/evidence commit does not rerun inference or
alter the executed scripts. Structure, TypeScript and all six architecture/
feature-ledger checks passed before publication; CI preparation, inference and
artifact collection completed successfully. This remains a research result,
with no installed-reader admission, new live recovery qualification, merge or
release. Earlier favorable and unfavorable results remain in the
[evidence history](STRUCTURAL-STATE-COUNTS.md).

## Motivation and protocol frozen before inference

This follows the corrected [nine-task operational comparison](STRUCTURAL-OPERATIONAL-TASKS.md),
whose contemporaneous totals were 32,970 native / 46,114 compact tokens, with
all nine answers correct and supported in each arm. Those historical numbers
are not controls for this experiment.

The expensive direct answers motivated a concrete hypothesis: mapping literal
field values directly to container names may reduce model work compared with
interpreting formulas, repeating cycles and positional dictionaries. The
candidate also changes which fields are initially available. This comparison
therefore measures the complete presentation policy and its information
availability; it does not isolate readability as a causal mechanism.

The following protocol, selection rule, task order, cap and preparation receipt
were published before the model run and are retained unchanged.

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
