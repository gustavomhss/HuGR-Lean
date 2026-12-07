# Pod JSON v2: independent workload and K3 qualification

**Result: K3 NOT_PASSED after all 30 planned responses.** The complete first view
reduces tokens by 71.1722–77.4122% with byte-exact recovery, but model answers
miss the required correctness and time-to-correct gates. Activation remains
disabled.

## Recovered work and fixed candidate

The `airforce` workstream resumes PR #195 on `codex/lean-kubectl-pods`, against
`delivery/github-ready`. The recovered stop point was the frozen v2 renderer,
successful regression token/recovery measurements and an unfinished runner for
the independent workload/model comparison. This report continues that work;
earlier negative and exposed observations retain their original status.

The product code, dependency lock, question, judge and transport settings remain
frozen at `31ec4d88b5fcc3fda1934fd143bd13136ebda609`. The `src` tree remains
`7741a7ed5b1de403e2ff96c58b293d407b0e1d00`. The measured candidate is
`bfa65718f7a30047c264bf709cd31b332244e909`, tree
`d657e85df9a37b423e3aeb3bdf40f4e120d0ba65`.

This qualification concerns the existing pure view for native
`kubectl get pods ... -o json`. It adds no activation, implicit API request or
command rewrite. `kubectl describe pods` remains native. The PR remains draft;
merge, tagging and release are outside this result.

## Independent design and capture continuity

The [inventory design](kubectl-pods-json-v2-k3-holdout.json) was recorded at
`2026-12-07T12:07:54Z`, after the codec freeze and before any native observation
of this workload. Its SHA-256 is
`db62ffdd095542498e656c603619fadd684e346dad4dd736292e014b92994151`.
Cart supplies the previously exposed control. Inventory has eight old healthy
replicas and two surge replicas, three regular containers and one successful
init container, an historical Warning on a recovered old pod, and two currently
unready pods with three unready containers. Native names, statuses, ordering,
timestamps and reasons were observed rather than substituted.

The first [capture run 47820092320](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47820092320)
on `7da74338cf3f26bfad08965a310b6e4409df939e` succeeded on both clients. Its
complete-view reductions were 75.4169% / 71.1310% on v1.32.2 and 77.6350% /
73.9028% on v1.37.0, in cart/inventory order. Those observations and the first
prepared-plan hash are retained in the
[continuity receipt](kubectl-pods-json-v2-k3-capture-continuity-2026-12-07.json).

GitHub separately rejected the model workflow's job-level `runner.temp`
expression before creating any job: run
[47820089461](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47820089461).
The CI-only correction initializes paths after a runner is allocated. The
original failed validation has zero jobs and zero artifacts and is checked as
such by the single-execution guard. It is not a model attempt.

The exact corrected candidate was captured again in
[run 47821150714](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47821150714).
This repeat supplied exact-candidate provenance after the CI correction, with
the renderer, workload, question and scoring unchanged. It is not presented as
a second unseen holdout. No token or model outcome was used to tune the design
or codec between captures.

## Complete-view token and recovery results

Tokenizer: `@dqbd/tiktoken` 1.0.22, `o200k_base`. Counts include the complete view,
every reconstruction datum and the actual installed recovery instruction.
These are controlled tokenizer counts; provider usage is recorded separately.

| Client | Case | Native tokens | Complete view | Reduction | 40% floor | 70% target |
| --- | --- | ---: | ---: | ---: | --- | --- |
| v1.32.2 | cart | 24,210 | 5,990 | 75.2582% | Pass | Pass |
| v1.32.2 | inventory | 32,323 | 9,318 | 71.1722% | Pass | Pass |
| v1.37.0 | cart | 27,382 | 6,185 | 77.4122% | Pass | Pass |
| v1.37.0 | inventory | 36,205 | 9,331 | 74.2273% | Pass | Pass |

The independent review recounted all first views, inspected the native truth
and ownership of each unready container, and verified the oracle hashes. Cart
has 12 observed pods, two unready pods and two unready containers. Inventory has
10 pods, two unready pods and three unready containers. Its retained Warning
does not make the recovered old pod currently unready. The captured completed
init containers do not trigger the frozen judge's documented `ready:false`
limitation.

Independent decoding and the clean-installed package recovered all four
originals under both LF and CRLF view transport. The eight installed receipts
match native bytes and hashes. The package remains byte-identical to the freeze:
SHA-256 `07ffaac43098223b15d8e23f062df4c74fb7588a9f00b0c696fdadd6f6ab59b1`.

| Capture artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| [v1.32.2 / 16060510859](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47821150714/artifacts/16060510859) | 497,804 | `3f55668be7aae4979e5b50fa0db1cdf45a1c5da9f3d674aaefd9a2d99956c67f` |
| [v1.37.0 / 16060855278](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47821150714/artifacts/16060855278) | 500,208 | `1df5465fbb162c5b75f7009d9c2b0364135e45541b205577f6cc46d72413c3e7` |

Both ZIPs were downloaded, size/hash checked, safely extracted and replayed
without changing their contents. The first capture ZIPs remain preserved too.
Raw observations and model exchanges remain outside Git.

## Fixed thirty-request experiment

The [protocol](kubectl-pods-json-v2-k3-protocol.md) and independently reviewed
plan fix two cases, three arms and five fresh requests per case/arm. The native
JSON, complete Lean view and Warning-events listing stay distinct. The primary
timed observations are from v1.37.0; v1.32.2 provides compatibility and recovery
controls. Seed 69819 fixes the shuffled order of all 30 unique slots.

Model: `nvidia/nemotron-3-ultra-550b-a55b:free`, Nvidia only, temperature 0,
4096 maximum output tokens, reasoning disabled and zero maximum prices. No
fallback, client retry, tools or recall. Each request has a 60-second deadline.
Wrong, timed-out, unavailable and unattempted slots remain in each arm's fixed
denominator of five, with 60,000 ms for time-to-correct when no correct response
was observed. An interrupted reserved slot counts against the request budget.

The speed comparison adds the worst of eleven recorded renderer samples to
candidate HTTP time to correct: 160.833532 ms for cart and 156.832916 ms for
inventory. Warm renderer medians are 93.264566 ms and 115.906762 ms respectively.
These exclude native command execution, process/module startup and installed
terminal/harness transport. Those require separate K5/K6 evidence.

| Reviewed execution identity | Value |
| --- | --- |
| Admission commit | `a00f29ae296cf722123e985d74112bce34ffaa6e` |
| Admission parent | `bfa65718f7a30047c264bf709cd31b332244e909` |
| Admission tree | `a13e7d566755e9abf08af5c4d2db5e55cfa55b5f` |
| Plan SHA-256 | `7d23e59f7c7b86e36c728d046598defff957e8436474233d9e29216f07fea294` |
| Admission file SHA-256 | `43db24852be47b7cbb089ddc633b0a88b3e39ea32fd775b4e7250b4f9ca0922b` |
| Endpoint catalog SHA-256 | `6e4c609044f6cbaae7d16b16b52bc4eb746bc20838fdc01cbe56f6bfba7f7157` |
| Model workflow | [47823492860](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47823492860), attempt 1 |

The admission adds exactly three reviewed files to the captured candidate. The
single branch-creation trigger verifies its source, capture run, original ZIPs,
absence of prior execution and a byte-identical rebuilt plan before the final
step receives the existing CI credential. The runner removes the credential
from its environment before child processes and never writes it to evidence.
The public plan includes oracle hashes/counts rather than captured native data.

## Model result: complete campaign, K3 NOT_PASSED

The independent audit reproduced all 30 frozen grades and summary calculations.
There are 30 request files, 30 distinct generation IDs and 30 valid HTTP 200
responses from the fixed Nvidia model. No request timed out, retried, used a
fallback, called a tool or used recall. The campaign ran from
`2026-12-07T12:46:42.346Z` through `2026-12-07T12:53:12.804Z`.

**K3 did not pass.** Both native and candidate achieved only 1/5 complete correct
answers on cart and 0/5 on inventory. Candidate correctness therefore misses the
minimum three correct responses in each case. The candidate adjusted median time
to correct is also not lower than native. Activation stays disabled.

The table uses the predeclared time-to-correct metric, in seconds. An incorrect
answer receives 60 seconds regardless of its actual HTTP duration. These are
penalties, not observed timeouts. The maximum actual HTTP duration was 53.359
seconds. Every arm retains all five planned answers in its denominator.

| Case | Arm | Fully correct | Median TTC (s) | Mean TTC (s) | Worst TTC (s) |
| --- | --- | ---: | ---: | ---: | ---: |
| cart | native | 1/5 | 60.000000 | 50.884847 | 60.000000 |
| cart | candidate | 1/5 | 60.000000 | 50.214302 | 60.000000 |
| cart | warnings | 5/5 | 1.386483 | 1.546960 | 2.511542 |
| inventory | native | 0/5 | 60.000000 | 60.000000 | 60.000000 |
| inventory | candidate | 0/5 | 60.000000 | 60.000000 | 60.000000 |
| inventory | warnings | 5/5 | 1.291804 | 3.487466 | 11.453942 |

Adding the worst renderer sample produces candidate medians of **60.160834 s**
for cart and **60.156833 s** for inventory, versus **60 s** native for each.
Both Warning arms correctly abstained 5/5 times. Those answers state that current
readiness is unavailable; they do not solve the PodList readiness question.

All 20 native/candidate answers satisfy the top-level format. Nineteen diagnose
the observed pod/container states correctly; only two also satisfy the complete
source-evidence contract. Diagnosis and evidence remain separate dimensions.
The result is not regraded on a relaxed criterion.

Provider-reported usage totals 490,145 prompt tokens and 11,149 completion tokens,
501,294 total. Reported provider and upstream cost are zero. These provider counts
are separate from the `o200k_base` reduction measurements above.

The model ZIP is [artifact 16061551931](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47823492860/artifacts/16061551931),
2,230,083 bytes, SHA-256
`639a0c36c75a54e14d96a981728d1b8a849bfc38c54d220d1ecab588b1b5da21`.
The original results file SHA-256 is
`ce50d5a264b18e31cdbce71e01d171b611d16e8ea0de78697a1e2a26d32dbdaf`.
The hash-chained journal has 62 records: campaign start, 30 reserve/finish pairs,
and campaign finish. Its file SHA-256 is
`7c955b46e5ccdc42d349ed587f4eccf7fa162eba2d3dcb5f296ff65deb2dbc98` and final chain head is
`4eeb5b110d48fbc1b891264d10551cff940214be3eacd4e3536e714fc1439c7f`.
The [public summary](kubectl-pods-json-v2-k3-summary-2026-12-07.json) retains the
fixed settings, complete per-arm statistics, all 30 trial outcomes/timings and
input/request/response/answer hashes without copying raw observations into Git.

### What the failures show

A separate diagnostic inspected all 171 source references supplied in the 20
native/candidate answers, including references after the frozen judge's first
rejection. It does not change the score. Findings can overlap within one answer.

| Diagnostic finding | Answers affected, out of 20 |
| --- | ---: |
| A literal condition of the same pod was put in a container's evidence array | 13 |
| Source references pointed outside the expected pod/container object | 5 |
| A required readiness or current-state witness was missing | 8 |
| A referenced literal was wrong or the path could not be resolved | 6 |
| An explicit current state/reason differed from the observation | 1 |

All five inventory candidate answers contain the required literal witnesses but
also put the pod's `Ready` condition in a container's evidence array. That extra
reference is outside the required container prefix, so the frozen ownership
check rejects it. Its literal value is correct. This is an evidence-scope error;
it is not sufficient evidence to call those extra values fabricated.

All five inventory native answers instead contain incorrect original item
indices, with missing required witnesses and wrong/unresolved literal values.
The candidate cart error set also includes one incorrect current reason. Exact
recovery remains proven; faithful reconstruction alone does not guarantee a
correct first model answer.

The candidate's actual HTTP medians were 9.352 s for cart and 17.174 s for
inventory; native medians were 19.433 s and 19.037 s. These include incorrect
answers and therefore **do not establish faster correct answers**. The declared
K3 timing result remains the penalized result above.

### Narrow follow-up design for review

The next controlled change should make the response evidence boundary explicit
for every arm before another campaign. A proposed common question amendment is:

> Put the pod Ready-condition reference only in that pod's evidence array.
> Every path inside a container's evidence array must descend from that exact
> container's original status object. Do not repeat pod-level references there.
> Keep the exact original item and container-status indices.

This is a proposed future protocol, not the question used in this campaign.
Keep the strict original-literal and ownership checks, the correctness floor,
fixed denominators and time penalty. The current cart/inventory captures can
serve as regression data only. Any further qualification must freeze its new
question/view and independent workload before observation, review a new plan
and define a separate request budget. No further model requests or activation
follow from the failed campaign.

### Every planned attempt

All rows are actual completed provider responses. `wrong` remains a failed
trial even when the diagnosis dimension passed.

| Slot | Case | Arm | Repetition | Result | Actual HTTP (ms) | TTC (ms) |
| --- | --- | --- | ---: | --- | ---: | ---: |
| 1 | inventory | candidate | 4 | wrong | 17174.187 | 60000.000 |
| 2 | cart | candidate | 5 | wrong | 9352.369 | 60000.000 |
| 3 | inventory | candidate | 3 | wrong | 15177.786 | 60000.000 |
| 4 | cart | warnings | 5 | correct | 1563.434 | 1563.434 |
| 5 | inventory | native | 5 | wrong | 19419.560 | 60000.000 |
| 6 | cart | native | 5 | wrong | 22408.568 | 60000.000 |
| 7 | inventory | candidate | 5 | wrong | 17760.812 | 60000.000 |
| 8 | inventory | warnings | 3 | correct | 1291.804 | 1291.804 |
| 9 | cart | native | 2 | wrong | 11182.529 | 60000.000 |
| 10 | cart | native | 3 | wrong | 19433.462 | 60000.000 |
| 11 | cart | warnings | 4 | correct | 1017.882 | 1017.882 |
| 12 | cart | candidate | 2 | correct | 11071.508 | 11071.508 |
| 13 | inventory | candidate | 2 | wrong | 14601.001 | 60000.000 |
| 14 | cart | candidate | 1 | wrong | 6792.649 | 60000.000 |
| 15 | cart | native | 1 | wrong | 24107.218 | 60000.000 |
| 16 | cart | candidate | 4 | wrong | 9170.858 | 60000.000 |
| 17 | inventory | native | 1 | wrong | 19037.219 | 60000.000 |
| 18 | inventory | native | 2 | wrong | 17456.141 | 60000.000 |
| 19 | cart | warnings | 2 | correct | 2511.542 | 2511.542 |
| 20 | cart | candidate | 3 | wrong | 12761.769 | 60000.000 |
| 21 | cart | warnings | 1 | correct | 1255.459 | 1255.459 |
| 22 | inventory | warnings | 5 | correct | 814.024 | 814.024 |
| 23 | inventory | warnings | 4 | correct | 850.893 | 850.893 |
| 24 | inventory | candidate | 1 | wrong | 18184.605 | 60000.000 |
| 25 | inventory | warnings | 1 | correct | 3026.666 | 3026.666 |
| 26 | cart | native | 4 | correct | 14424.237 | 14424.237 |
| 27 | inventory | warnings | 2 | correct | 11453.942 | 11453.942 |
| 28 | inventory | native | 3 | wrong | 53358.985 | 60000.000 |
| 29 | cart | warnings | 3 | correct | 1386.483 | 1386.483 |
| 30 | inventory | native | 4 | wrong | 17060.678 | 60000.000 |


## Verification failures retained during recovery

Two full-verification failures are preserved independently of the successful
K3 native capture. Neither is accepted as a green verification.

1. [47820113044](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47820113044)
   on `7da74338cf3f26bfad08965a310b6e4409df939e` passed the main suite,
   typecheck, build, package checks and preservation mutations, then failed the
   installed Docker terminal proof. The unchanged decoder rejected stdout
   written by two proven threads of the same native Docker process. The native
   process exited zero; no output-content mismatch assertion was reached. The
   receipt remains incomplete. The retained proof ZIP is 103,740 bytes,
   SHA-256 `95b030f959c5afa240aa38f7c218de5f1616d84a5a90dca3f523e4412215ac02`.
2. [47821169398](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47821169398)
   on the measured candidate finished 2,239 main-suite tests with 2,236 passing,
   one failure and two skips. The SIGTERM host-cleanup test observed a process
   still addressable after the harness exited. The code sent SIGKILL and
   unreferenced the child without awaiting close. The retained CI evidence
   cannot distinguish a live process from one not yet reaped. The relevant
   source and test were unchanged from the frozen candidate.

### Proof corrections and exact follow-up CI

The two proof-harness fixes were published as
`1f38db0fdaf86020bb4c832faebe9392fa0bd79a`, tree
`b495240bf6a3b077dc390bd3d38a9e3ed45c4ee4`. Product source, the K3 runner,
question, judge, captures and model inputs remain identical to the measured
candidate. The fixes affect host cleanup, Docker trace attribution and their
focused tests. The verification dispatcher now covers those paths.

Host cleanup awaits actual child close/reaping and persisted stdout/stderr
before its deadline promise settles. It does not signal a reaped PID. Its test
keeps the immediate ESRCH assertion and verifies that a separate live process
group survives. The 24 focused host/boundary controls passed; removing the close
wait or dropping stderr failed their negative controls, followed by exact
source restoration.

Docker capture now records syscall entry/return boundaries in one shared log.
The decoder accepts multiple writers only with observed same-process/shared-FD
thread provenance and strictly nonoverlapping writes. Unknown calls, incomplete
boundaries, foreign writers, descriptor changes and ambiguous ordering still
refuse proof. Exact recorder-line selection avoids retaining a different PID
generation's output. The old per-thread trace remains refused. Local controls
passed 25 tests with one ptrace integration skip imposed by the executor; the
ordering mutation failed as required and was restored. Typecheck, structure,
workflow validation and independent review passed.

The [dispatcher 47826367447](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47826367447)
succeeded. Exact-code [full verification 47826388988](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47826388988),
attempt 1, **failed** at the installed Docker terminal proof. Before that,
**2,241 tests completed: 2,239 passed, zero failed, two skipped**. The new trace
wrapper passed explicitly. Identity, structure, typecheck, offline kubectl
checks, build, smoke, package APIs and preservation mutations/restoration
all passed (steps 1–17).

The installed Docker check passed the three disabled commands and the first
enabled `docker ps`. Its next `docker ps -a` observation contains an unknown
`???( <unfinished ...>` record for a proven native thread, between entry and
return of another native thread's `exit_group`. No matching return appears in
the complete saved file. Replay deterministically refuses that incomplete
boundary. No content-mismatch assertion was reached. The unknown record is not
ignored or converted into an approval. Later installed runtime checks were
skipped; full verification remains unapproved.

The retained [Docker artifact 16062422816](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47826388988/artifacts/16062422816)
is 58,103 bytes, SHA-256
`13c07b1490d880b0cc05b053eb0828bb73823805b5f75a14234544c41900f5cc`.
This failure is retained alongside both earlier failures and the successful
main suite. Any subsequent capture fix needs its own native evidence; the
negative K3 campaign will not be rerun or relabeled by a proof-harness change.

## Acceptance boundary

Token and recovery success do not establish model usefulness or installed
activation. K3 requires a complete acceptable 30-response campaign and, for
each case, candidate correctness at least equal to native, at least three
correct candidate responses, and a lower adjusted median time to correct.
Warning abstentions are reported separately and do not establish current
readiness. Five repeats describe this sample, not universal performance.

K1/K2/K4/K5/K6 retain their separate installed identity, evidence, recovery,
process-safety and normal-tool requirements. Activation is disabled throughout
this qualification. No merge, tag or release is authorized by these results.
