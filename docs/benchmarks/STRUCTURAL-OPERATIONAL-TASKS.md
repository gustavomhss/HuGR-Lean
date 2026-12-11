# Operational tasks with optional original access

**Prospective comparison pending.** This campaign corrects the model protocol
and task selection after the user challenged the earlier benchmark. It uses
the existing qualified candidate and nine fixed operational questions. It does
not tune a new compact presentation or change product code.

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
provider requests. Existing transport and usage helpers remain byte-identical.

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

Pending the one prospective execution and independent review of actual answers.
