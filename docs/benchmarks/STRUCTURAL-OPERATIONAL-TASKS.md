# Operational tasks with optional original access

**All nine tasks are correct and supported in both arms; aggregate token
economy fails in this execution.** The corrected comparison uses **32,970
native / 46,114 compact tokens (+13,144; +39.87%)**, including every one of the
21 provider calls. Seven local tasks cost 16,784 / 39,279; two global controls
cost 16,186 / 6,835. Compact wins three pairs and loses six. The 7/2 mix is not
a measured production workload.

This campaign corrects the model protocol and task selection after the user
challenged the earlier benchmark. It uses the existing qualified candidate and
nine questions fixed before execution. It does not tune a new compact
presentation or change product code. The result is from
[run 48901089751](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48901089751),
comparator [6b2f22b5](https://github.com/gustavomhss/HuGR-Lean/commit/6b2f22b597ad70d11d8edf0c3b4fc314446951f3).

## What the previous protocol could and could not establish

The earlier prompt explicitly directed a complete seven-column table to answer
without retrieval. It also instructed a needed encoded field to be retrieved
instead of interpreted. Consequently, identical prompt text imposed different
behavior by representation. Many questions required a global inventory or exact
reproduction of seven original fields, and every question included an invented
absent-name check. A research helper selected rows by name; only one lookup was
allowed per slot. Those are properties of that benchmark, not requirements of
normal Lean-assisted work.

The observed numbers and factual checks remain valid for those exact runs.
They are not a general product verdict or causal proof that adding a field
changed model economy. This qualification applies to favorable results as well
as unfavorable ones. The previous +35.60%, +16.15%, +30.71%, +5.52% and limited
favorable subset results remain in the
[evidence history](STRUCTURAL-STATE-COUNTS.md). No old result is deleted or
substituted into the present comparison.

The corrected experiment uses plausible task goals and a neutral interface.
It is still a controlled replay on six synthetic, previously inspected Docker
snapshots. Adding a purpose does not turn the data into a production incident,
a blinded holdout or a measured distribution of real user tasks.

## Tasks fixed before model execution

An independent selector read the six original Docker tables to propose seven
local questions and two global controls. The selector did not inspect compact
files while making this selection, but retained prior conversation knowledge
of the corpus; this is not retroactive blinding. The nine questions and targets
were frozen before a separate visibility classification. No question was then
removed, changed or weighted according to visibility or expected model cost.

Original proposal SHA-256:
`7556890e4d8f05af5103adba746322e1eecab625eb8312630e40ade788cc6515`.
The concrete questions and factual expectations are embedded in the runner and
saved in `plan.json` before any credential read or provider request. Expected
answers and field requirements are audit data; they are never sent to the model.
The JSON notation below expresses facts, not a required answer schema.

| Task | Snapshot | Scope | Exact question | Expected facts |
| --- | --- | --- | --- | --- |
| job-exit-diagnosis | a14 | local | For a failed-job investigation, what exit code and configured command does this snapshot show for lean-scale-22867-1796783607066844484-job-4? | `{"exit_code": 4, "command": "sh -c 'exit 4'"}` |
| published-api-cache-endpoints | new-2 | local | For api and cache, which host address and port are mapped to container port 8080/tcp in this snapshot? | `{"api": "127.0.0.1:32769", "cache": "127.0.0.1:32770"}` |
| queue-db-triage | holdout-2 | local | For triage, report the current operational condition of db and queue, including any pause or health annotation; elapsed time is not needed. | `{"db": "Up (unhealthy)", "queue": "Up (Paused)"}` |
| task-launch-check | holdout-3 | local | Before starting task-17, check its current operational state, configured image and configured command. | `{"state": "Created", "image": "alpine:3.22", "command": "sleep 660"}` |
| api-runtime-comparison | holdout-4 | local | Compare api-blue with api-west for incident triage: report whether each is Up or Exited, and the exit code for any exited container. | `{"api-blue": {"state": "Exited", "exit_code": 3}, "api-west": {"state": "Up", "exit_code": null}}` |
| service-configuration-check | holdout-5 | local | To check the configuration of service-40, which image and command are shown for it? | `{"image": "busybox:1.37.0", "command": "sleep 630"}` |
| launch-recency-comparison | holdout-5 | local | Which was created more recently, service-24 or service-25? Give the creation age in seconds shown for each; use creation age, not uptime. | `{"more_recently_created": "service-25", "created_seconds_ago": {"service-24": 10, "service-25": 9}}` |
| batch-outcome-summary | a14 | global | Summarize this job batch for follow-up: how many containers exited successfully with code 0, how many exited with a nonzero code, and how many are still Created? | `{"exited_successfully": 2, "exited_nonzero": 6, "created": 8}` |
| running-image-inventory | holdout-4 | global | For the image inventory of currently running containers, count how many use each image tag. Include only rows whose STATUS is Up; exclude Created and Exited. | `{"busybox:1.37.0": 18, "alpine:3.22": 17}` |

The two global questions are explicit controls, not an assumed norm for every
operation. Neither asks the model to reproduce all rows or enumerate all names.
The seven local questions request only fields relevant to their stated goal.
The 7/2 mix is fixed and transparent; it is not a measured production frequency.

A separate review after task selection found that seven tasks have sufficient
information in the qualified compact output, sometimes encoded. Two need facts
absent there: the api/cache PORTS in new-2 and the configured COMMAND of task-17
in H3. All nine tasks are retained. Correct interpretation of ranges, cycles,
dictionaries or summaries counts as using available information; it does not
require a lookup. A fact actually absent from all delivered evidence cannot be
credited as grounded merely because an answer guesses it correctly.

## Exact common model message

The runner fixed before inference is
`5a107da61f653bb6239e3d56ea5d1f14bd30ba433d7810c5e106f48ece56ae74`.
Its prospective `plan.json` is
`9f56a93ead03faeeae03caa41e6e6c47c0b1a23f68494952412d860be1e6702f`.
Offline checks reconstructed all eighteen request bodies, retained all nine
original questions and verified repeated requests, the global cap and an error
without retry. They used synthetic replies in memory and no credentials or
provider requests. The executed runner kept the preceding transport and usage
helpers byte-identical. A later, unexecuted accounting correction is
distinguished below.

Every conversation contains the following text, with the same question in both
arms. The only initial message difference within a pair is the observation.

```text
Using this captured Docker snapshot, answer the following task.

{question}

If you need the complete original snapshot, reply with {"read_original":true}.

Observation:
{observation}
```

Final answers are free-form: prose, a table or JSON may all express the required
facts. There is no required answer schema, length, literal seven-field row,
nonexistent-name query, forbidden decoding step or format-specific direction
to answer or retrieve. The model is not told to minimize tokens or to favor a
particular representation. The actual requests still contain only `model`,
`messages` and `provider`, with `meta/muse-ember-1.1:free`, the existing Meta-only
zero-price route and provider generation defaults. No sampling, reasoning,
response-format, tool-schema or output-limit parameter is added.

## Original access and scheduling

Both arms may request the complete original with `{"read_original":true}`.
A request returns only `Complete original snapshot:` followed by the exact
retained recovered bytes of that case. No question-specific rows, filtered
facts, absent-name certificate, interpretation or answer hint is added.

Full recovery is available for every qualified view: strict representations
have structural recovery, while roster/operations views have recall. This
campaign replays the byte-exact results of those already qualified recoveries;
it does not claim a new CLI or native-producer execution. Some recall views also
support line ranges. Range access is outside this common-path experiment, so
these results cannot claim the lowest possible cost across every CLI capability.
There is no invented selection-by-name tool or dependency on another PR.

There are eighteen initial conversations, one native and one compact per task.
Their order alternates within successive pairs: native/compact, then
compact/native. All initial calls are scheduled before any continuation. A slot
requesting the original returns to the end of the queue with its actual message
history. Further requests are permitted and paid; no one-lookup-per-slot limit
or instruction remains. This scheduling prevents the first slot from consuming
the entire existing 32-call budget before other initial slots are dispatched.

The only request ceiling is the existing **32-call campaign cap**. Keep attempt
1, no retry and no selective rerun. A last-budget request is retained as pending;
a continuation not dispatched has no invented usage or final answer. Preserve
transport errors, wrong answers, repeated original requests, incomplete slots
and every known or unknown usage amount. A complete protocol run only means all
slots reached a terminal answer; it is not a factual-quality verdict.

## Qualified inputs, unchanged

Restore only pack/ and prepared-views/ from
[artifact 16578977898](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48891815835/artifacts/16578977898).
The twenty-eight required files match the original qualified artifact
16550873829 byte-for-byte. Prior model responses and research display variants
are not inputs to this campaign.

| Snapshot | Qualified kind | Native tokens | Compact tokens |
| --- | --- | ---: | ---: |
| a14 | strict | 904 | 271 |
| new-2 | roster | 303 | 85 |
| holdout-2 | roster | 442 | 87 |
| holdout-3 | operations | 993 | 200 |
| holdout-4 | operations | 2,096 | 529 |
| holdout-5 | strict | 3,872 | 1,091 |
| **Six snapshots / 205 rows** | **Existing product selections** | **8,610** | **2,263** |

The 73.72% aggregate display reduction and each complete-view 70% floor are
historical qualified output measures using the distributed tokenizer. They are
separate from provider-reported usage for the new questions. No renderer runs,
no new raw ID is published and no recovery function is invoked in this replay.

| Provenance | Fixed value |
| --- | --- |
| Qualified product commit | `8b477d76130a5133f2d2ac4048c51c448c237747` |
| Original qualification run | `48834849118` |
| Input transport artifact | `16578977898`, run `48891815835`, attempt 1 |
| Input ZIP SHA-256 | `7f2deb26325d00eb7064e7af0f2390b8cc7aee63b05efd23abeb7cb8e71d9aa0` |
| Prepared manifest | `b146874edaf786ea3c6916efaf694e0b31eb4d2f45ca9aa28fe70d6e1a260481` |
| Package tgz | `4339ed7324e764c9711e638fe16d0de723cb38deb77187643faa6c400c5d1201` |
| Distributed tokenizer | `e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff` |
| Canonical hash set, 28 inputs | `cb06156ca71e78deef761775ed0216256cbd6ccd72ac325a0f9714318316e2e2` |

## Evaluation fixed before inference

The [prospective factual rubric](STRUCTURAL-OPERATIONAL-RUBRIC.md) fixes acceptable
answers and evidence rules before inference. Its published SHA-256 is
`05653c882e7e72e072a7fa614de200392d5090df9357ce2076a14fc0a43fbbac`. Only local document links
differ from the independent source rubric
`6ff8b372581d9ecc5014d9c37828730be356ac47c8c6473b2d8adb049a65932b`;
no grading criterion was changed.

The primary result is the **complete nine-task within-run comparison**. Report
the predeclared seven-local and two-global groups separately as well. Do not
present the arbitrary 7/2 aggregate as an estimate of typical user frequency.
Report every pair and every call, including all continuations and repeats.

Independent semantic review compares the actual free-form answers with the
native-source facts and the prospective rubric. It accepts equivalent wording,
state descriptions and commands with or without Docker's surrounding display
quotes. It separates a completed, factually correct answer from an unanswered
question, a factual error or an unsupported material claim. It checks only the
fields required for the task, including valid interpretation of encoded data;
it does not require unnecessary recovery or seven-field reconstruction.

An equal-quality economy statement requires all eighteen conversations to
finish, both arms to complete all nine factual tasks with sufficient evidence,
and known usage for every attempted call. If those conditions fail, retain the
actual totals and identify the failure; do not normalize by correct answers or
exclude difficult tasks. Groups may be discussed only at their own complete,
equal-quality scope. Collector success is not semantic acceptance.

Sum prompt plus completion across every actual request. Provider reasoning is
already inside completion and is reported without adding it again. Cache is
reported without subtracting it from prompt or total. No historical native
answer is used as a control. Provider defaults, fixed order, prior exposure to
these fixtures, potential unequal caching and one comparison per task limit
causal or general claims. Changing tasks and protocol also means a difference
from an earlier percentage is not a causal estimate of the correction.

## Outcome

**Factual quality, delivered evidence and accounting pass. Aggregate token
economy fails for this execution.** All eighteen slots finished. Two independent
factual readers fixed their assessments before the accounting results were
disclosed: both judged all eighteen free answers correct and complete, with no
disagreement. This was a cost-excluded reading, not full blinding: prior corpus
knowledge remained and two answers explicitly described the encoding.

The later support review checked actual request histories, including the exact
originals delivered before each continuation. All required facts are grounded.
The five answers flagged for extra claims also pass: task-17's extra container
ID, job-4's modulo explanation, creation-run positions and ages, per-code batch
counts, and individual job allocations all match delivered evidence. The extra
running total of 35 is also correct. A final independent support check agrees;
that closeout check inherited the disclosed costs and claims no blinding.

The permanent [derived evidence record](STRUCTURAL-OPERATIONAL-EVIDENCE.json)
contains all eighteen final answers and hashes, both factual verdicts, support
bases, additional-claim checks, all three delivered-original records and all
twenty-one raw usage records. It identifies the original review receipts by
hash and explicitly distinguishes the review stages. It is a closeout record,
not another model run. SHA-256:
`6ef667607aad6e1df9fdf6791f02840c5cf48d58b6e353740aa1919c2385e0cc`.

### Complete accounting

| Measure | Native | Compact |
| --- | ---: | ---: |
| Correct and supported final answers | 9/9 | 9/9 |
| Actual provider calls | 10 | 11 |
| Original requests / delivered continuations | 1 / 1 | 2 / 2 |
| Prompt tokens | 20,232 | 6,404 |
| Completion tokens, including reasoning | 12,738 | 39,710 |
| **Total tokens** | **32,970** | **46,114** |
| Reported reasoning, already inside completion | 11,994 | 38,250 |
| Reported cached prompt tokens, not deducted | 2,036 | 0 |
| Reported monetary cost | 0 | 0 |

Compact saves 13,828 prompt tokens but adds 26,972 completion tokens. The net
increase is **13,144 tokens (+39.8665%)**. The 73.72% reduction of the six input
displays is a separate output-size measure; it does not imply lower total model
consumption. Reported reasoning is not added a second time. The native cache
exposure is one response; none of its 2,036 cached prompt tokens is subtracted.
All 21 usages are known and all responses ended with `stop`. There was no
transport error, retry, replacement, missing final answer or excluded call.

| Scope | Native tokens | Compact tokens | Compact minus native |
| --- | ---: | ---: | ---: |
| Seven local tasks | 16,784 | 39,279 | +22,495 (+134.03%) |
| Two global controls | 16,186 | 6,835 | -9,351 (-57.77%) |
| **All nine tasks** | **32,970** | **46,114** | **+13,144 (+39.87%)** |
| Initial calls, nine per arm | 27,527 | 43,440 | +15,913 |
| Continuation calls | 5,443 | 2,674 | -2,769 |

Local and global are the two disjoint task groups. Initial and continuation are
another partition of the same calls; they are not additional tasks or costs.
Every pair and dispatched call is listed below.

### Every task pair

| Task | Native calls | Native total | Compact calls | Compact initial | Compact continuations | Compact total | Compact − native | Delta |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| job-exit-diagnosis | 1 | 1,450 | 1 | 10,415 | 0 | 10,415 | +8,965 | +618.2759% |
| published-api-cache-endpoints | 1 | 1,115 | 2 | 667 | 848 | 1,515 | +400 | +35.8744% |
| queue-db-triage | 1 | 1,332 | 1 | 950 | 0 | 950 | -382 | -28.6787% |
| task-launch-check | 1 | 1,696 | 2 | 3,405 | 1,826 | 5,231 | +3,535 | +208.4316% |
| api-runtime-comparison | 1 | 2,745 | 1 | 7,376 | 0 | 7,376 | +4,631 | +168.7067% |
| service-configuration-check | 1 | 4,137 | 1 | 8,193 | 0 | 8,193 | +4,056 | +98.0421% |
| launch-recency-comparison | 1 | 4,309 | 1 | 5,599 | 0 | 5,599 | +1,290 | +29.9373% |
| batch-outcome-summary | 1 | 2,546 | 1 | 1,545 | 0 | 1,545 | -1,001 | -39.3166% |
| running-image-inventory | 2 | 13,640 | 1 | 5,290 | 0 | 5,290 | -8,350 | -61.2170% |

Compact wins three pairs, loses six and ties none. Both answers in every pair
are complete, factually correct and supported by delivered evidence.

### Every dispatched call

| Attempt | Task | Arm | Round | Prompt | Completion | Total | Reasoning included | Cached prompt | Finish |
|---:|---|---|---:|---:|---:|---:|---:|---:|---|
| 1 | job-exit-diagnosis | native | 0 | 975 | 475 | 1,450 | 432 | 0 | stop |
| 2 | job-exit-diagnosis | compact | 0 | 343 | 10,072 | 10,415 | 9,793 | 0 | stop |
| 3 | published-api-cache-endpoints | compact | 0 | 145 | 522 | 667 | 483 | 0 | stop |
| 4 | published-api-cache-endpoints | native | 0 | 361 | 754 | 1,115 | 676 | 0 | stop |
| 5 | queue-db-triage | native | 0 | 502 | 830 | 1,332 | 787 | 0 | stop |
| 6 | queue-db-triage | compact | 0 | 151 | 799 | 950 | 735 | 0 | stop |
| 7 | task-launch-check | compact | 0 | 249 | 3,156 | 3,405 | 3,060 | 0 | stop |
| 8 | task-launch-check | native | 0 | 1,045 | 651 | 1,696 | 573 | 0 | stop |
| 9 | api-runtime-comparison | native | 0 | 2,144 | 601 | 2,745 | 555 | 0 | stop |
| 10 | api-runtime-comparison | compact | 0 | 573 | 6,803 | 7,376 | 6,601 | 0 | stop |
| 11 | service-configuration-check | compact | 0 | 1,143 | 7,050 | 8,193 | 6,869 | 0 | stop |
| 12 | service-configuration-check | native | 0 | 3,913 | 224 | 4,137 | 186 | 0 | stop |
| 13 | launch-recency-comparison | native | 0 | 3,927 | 382 | 4,309 | 326 | 0 | stop |
| 14 | launch-recency-comparison | compact | 0 | 1,157 | 4,442 | 5,599 | 4,220 | 0 | stop |
| 15 | batch-outcome-summary | compact | 0 | 343 | 1,202 | 1,545 | 1,092 | 0 | stop |
| 16 | batch-outcome-summary | native | 0 | 975 | 1,571 | 2,546 | 1,407 | 0 | stop |
| 17 | running-image-inventory | native | 0 | 2,146 | 6,051 | 8,197 | 5,900 | 0 | stop |
| 18 | running-image-inventory | compact | 0 | 575 | 4,715 | 5,290 | 4,555 | 0 | stop |
| 19 | published-api-cache-endpoints | compact | 1 | 466 | 382 | 848 | 329 | 0 | stop |
| 20 | task-launch-check | compact | 1 | 1,259 | 567 | 1,826 | 513 | 0 | stop |
| 21 | running-image-inventory | native | 1 | 4,244 | 1,199 | 5,443 | 1,152 | 2,036 | stop |

### Actual recovery and interpretation

Compact requests the original only for the two tasks whose required field is
missing initially. For api/cache, the new-2 roster omits PORTS: the continuation
receives the exact seven-row, 971-byte original. For task-17, the H3 operations
view omits COMMAND: the continuation receives the exact 23-row, 3,334-byte
original. Both replies are present in the dispatched request histories, and
both final answers are supported. These are full-snapshot replies; no hidden
row selector or answer-specific hint participates.

The other seven compact conversations answer from their initial observation,
including encoded fields. No original access is required by the evaluator.
The native running-image inventory nevertheless requests its already visible
53-row, 7,700-byte original. Its 8,197-token first call and 5,443-token
continuation both remain counted, totaling 13,640. This redundant native
recovery is part of the observed result; it is not removed or prevented with a
special instruction.

Large compact costs also occur without recovery: job-exit diagnosis uses
10,415 versus 1,450 native tokens; api-runtime comparison 7,376 versus 2,745;
service configuration 8,193 versus 4,137; creation-age comparison 5,599 versus
4,309. Those tasks require interpreting encoded forms. Literal db/queue
conditions and the aggregate batch summary instead cost less in compact.
These observations motivate investigating whether more directly readable
representations reduce interpretation cost. The usage counters locate the
expense; they do not prove the model's internal cause or establish that a
particular representation change will improve it.

### Execution identity and verification

| Evidence | Identity |
| --- | --- |
| Executed comparator | `6b2f22b597ad70d11d8edf0c3b4fc314446951f3` |
| Run / job / attempt | `48901089751` / `150392018075` / `1` |
| Evidence artifact | [16584522634](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48901089751/artifacts/16584522634), `muse-operational-task-evidence` |
| ZIP size / contents | 2,062,416 bytes; 96 files = 28 frozen inputs + 68 model-evidence files |
| ZIP SHA-256 | `68f3cff2f534f5c5d101a0808c51897ab09378b477627cc6102c14f689691ab4` |
| Factual agreement before cost disclosure | `5218c9c7a42e640235453fc2bdc4bef4e6cd94ce891033ea964cb369116b4b43` |
| Independent protocol/accounting audit | `7aeee13622f6783db2df72e7c444fee8a360c0702e05e64a5df4d31237ea7bc5` |
| Semantic and delivered-field audit | `cae7e30f1abf8920cc7a622c2821a05c4ed3eeaa936e6ff4d6bf00c82f9f3a4d` |
| Additional-claim audit | `6c5e670b6c13ff2c5544970c7b880527dfb74e45026e1e5732004f708a85b527` |

Both audits confirm all 28 retained inputs are unchanged, the prospective plan
matches, and every initial request, full conversation chain and saved answer
matches the actual responses. All 21 response IDs are distinct and new against
354 retained historical IDs. All calls report the exact Muse model and Meta
provider with zero price. The artifact remains unchanged during the audits.
The closeout independently re-summed raw provider usage and reproduced the arm,
group and pair totals. No product renderer, recovery implementation or native
producer was rerun or requalified by this model replay.

### Post-run collector correction and launch control

The measured run executed the **5a107da6** runner identified above. A later
collector correction has SHA-256
`9ad36c40d812100676c3769b203ebf99469457416fc8bd2ddb1223f32be6dffd`.
It records known usage before rejecting an HTTP error or wrong route and
tolerates non-object optional completion details. Four offline mock checks
cover those failure cases. An independent source comparison confirms that only
the two accounting helpers changed; tasks, prompts, route, plan, queue and
provider defaults remain identical. **This patch was not used in the reported
model execution.** Neither failure path occurred in that run; raw usage and the
original collector totals agree without retrospective repair.

The research workflow now requires a head commit message beginning with
`[run muse] `, alongside its existing branch/path filters and attempt-one rule.
An ordinary documentation or accounting commit therefore skips external model
execution. This is an Actions launch control, not a new instruction to the
model or product configuration. The closeout does not launch another campaign.

### Decision and limits

The methodological correction is complete, with one fresh contemporaneous
native/compact comparison and all outcomes retained. The previous prompt's
asymmetry is no longer a basis for judging ordinary use. This corrected run
still does not establish aggregate token savings: it shows correct answers
with higher total usage for this selected nine-task mix.

The next product hypothesis is the cost of interpreting compact fields, while
preserving the supported facts, recovery and output-floor contract. No new
display is promoted by this result. The current technical qualification and
frozen #237/#246 heads remain separate and unchanged; this PR stays draft, with
no merge or release.

This is one pass on six previously inspected synthetic snapshots, with one
request sequence per task and provider defaults. The 7/2 mix, repeated corpus,
request order, unequal cache exposure and model/provider variability limit
generalization. The two global wins and the redundant native recovery are
retained as fully as the local losses. A future candidate must be compared on
the same complete tasks and accounted calls; changing or removing questions to
improve the percentage would answer a different question. No difference from
the older experiments is treated as the causal effect of fixing the prompt.
