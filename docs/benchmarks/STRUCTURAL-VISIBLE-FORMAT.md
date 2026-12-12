# Explicit states: repeated comparison of visible-field tasks

**The predefined comparison completed with all 24 answers correct.** Across
both tasks and all four repetitions, explicit states used **17,643 tokens**,
the current roster **35,709**, and native **19,305**. The primary observed
saving is **18,066 tokens (50.59%) against current**; the contextual saving
against native is **1,662 (8.61%)**. All repetitions are retained. This is a
local result on two reused tasks, not a production savings estimate. See the
[completed outcome](#outcome) for every call and the concentration of the gain.

This is a local research diagnostic in draft #247. The preceding
[ten-task required-fields campaign](STRUCTURAL-REQUIRED-FIELDS-PROMPT.md)
remains complete: native and compact both answered 10/10 correctly, using
41,792 and 54,627 tokens respectively (+30.71% compact overhead).

The new question is narrower: for the **two existing tasks whose required
names, operational states and counts are represented in the initial view**,
does writing every state on its own container row reduce total model use
against the current presentation in the same run? A fresh native arm supplies
context. This does not replace the ten-task comparison, test omitted-field
discovery, or qualify general inference savings.

## Why a repeated comparison

An independent offline review covered both visible tasks across twelve
retained campaigns: **24 task comparisons and 48 provider responses**. All
48 visible-task answers were correct and none requested recovery. This says
nothing about correctness of the other tasks in those campaigns. Synthetic
V39 fixture responses were excluded from inference evidence.

For h2-visible, three **byte-identical complete requests**, including model,
provider route, question, wrapper and observation, produced different usage:

| Campaign | Run | Native tokens | Compact tokens |
| --- | --- | ---: | ---: |
| Direct-table instruction | [48843751244](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48843751244) | 1,955 | 2,580 |
| Operation sections elsewhere | [48853158957](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48853158957) | 1,951 | 1,783 |
| Roster preference elsewhere | [48858009319](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48858009319) | 1,916 | 1,844 |

Their compact request SHA-256 is
`7ae81e821fb92ad81a6cdb2ab3b528619ffc5d6072315d898f43460016d0009f`.
The same h2 observation under different wrappers used 6,186, 2,548, 2,580,
1,783, 1,844 and 9,649 tokens. These are retained observations, not a random
sample from a stable distribution. H3 also varies across runs without the
contiguous-block representation; its default-Up roster used 2,014 and 2,708
tokens under the two most recent wrappers.

The expensive h2 call therefore does not establish that blocks caused it.
Beating its historical 9,649 tokens is not the success criterion. This
investigation was chosen after observing the prior results and is explicitly
exploratory; neither task is an unseen holdout despite its historical ID.

## One offline candidate per snapshot

The candidate uses an existing installed grammar: canonical global state
counts, `Name|State`, one native-order row per container with a literal state,
and the exact existing recall footer. It removes implicit `Up` defaults and
group expansion from accepted candidates. It does not change names, states,
qualifiers, exit-code spelling, counts, order, fields or recovery locators.

For h2, replacing blocks also moves global counts into the canonical prefix.
The treatment is the complete presentation change, not an isolated test of
one word or the state-column change alone. H3 already has a global prefix.

The same rule is applied offline to **all six snapshots**. A candidate is
selected only if the installed independent reader verifies it against the
original, it is smaller in bytes and its entire text passes the integer 70%
token floor. Otherwise retain the previous view. The rule receives no
questions, correct answers or requested names.

| Snapshot | Native | Current view | Explicit candidate | 70% ceiling | Selected |
| --- | ---: | ---: | ---: | ---: | ---: |
| a14 | 904 | 271 | 428 | 271 | 271, original strict |
| new-2 | 303 | 85 | 113 | 90 | 85, original blocks |
| holdout-2 | 442 | 87 | 121 | 132 | 121, explicit rows |
| holdout-3 | 993 | 223 | 236 | 297 | 236, explicit rows |
| holdout-4 | 2,096 | 330 | 397 | 628 | 397, explicit rows |
| holdout-5 | 3,872 | 622 | 727 | 1,161 | 727, explicit rows |
| **All six** | **8,610** | **1,618** | **2,022** | Per view | **1,837** |

The installed reader accepts all six candidates, but only four pass the floor.
The selected set adds **219 display tokens (+13.54%)** while still reducing
the original by **78.66%**. It retains one strict view and one block roster;
it is not uniformly explicit. Independent parsing checked all 205 original
name/state pairs, order, counts and actual IDs.

The probe creates no raw record or binding and invokes no store/recovery
function. It compares the reused recovered outputs and raw JSON text with the
native bytes. All 67 source files remain unchanged. Reader verification is
newly executed; the actual product recovery proof is reused. No native product
code, admission preference or grammar is changed.

Probe SHA-256: `7e39c7e794714fcbd43ee5ab7da9dc1ba5eae2753c69ba6ec02fcef00b4f8cff`.
Local probe manifest SHA-256:
`45c42d96d11820b1edc6dc1802094b532ce30032bd02feb90c9cee9344ac6603`.
Its installed-path metadata differs between local replay and CI; final CI
hashes and every model-visible view are checked against the actual artifact.

## Frozen sources and common prompt

Restore the 67 package/prepared/display files from
[artifact 16569045550](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48872837613/artifacts/16569045550),
ZIP SHA-256 `4c5aca41c0c972b6be6b1ef74e29903cb1cdfb6d2928596d0a997e27f4bb60a0`.
Old model responses are not copied into the new evidence directory.

- Current display manifest: `0a65860a8cadf229f1639a426d9d010f7c564057b13e41137cc44fbb05403cb4`.
- Package: `4339ed7324e764c9711e638fe16d0de723cb38deb77187643faa6c400c5d1201`, originally qualified at `8b477d7` / run `48834849118`.
- Distributed tokenizer: `e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff`.
- Original V39 plan: `062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be`.
- Common required-fields wrapper: `6475f2ae44062cacaaa720c09483c8b662e6550e2f4c8e86f52673bca86d0c0d`, including leading newlines and observation suffix.

The questions and independently checked truths are the existing
`holdout-2-visible` and `holdout-3-visible` pairs. Each asks for total, exact
operational-state counts, all names in native order and the separate absent
name. No question or answer changes for this diagnostic.

All arms use `meta/muse-ember-1.1:free`, the existing zero-price Meta-only route,
provider defaults and the exact required-fields wrapper. Request payloads
contain only `model`, `messages` and `provider`. No reasoning, sampling,
response-format or output-limit setting is added. Each slot starts a fresh
conversation. Answers from other arms or repetitions are never provided.

## Predeclared repetitions and order

There are **three arms**: `native` (original seven-column table), `current`
(retained roster), and `explicit` (selected literal-state roster). Both tasks
run four times in each arm, giving **eight matched triplets and 24 initial
slots**, with eight final answers expected per arm.

| Repetition | Task order | H2 arm order | H3 arm order |
| --- | --- | --- | --- |
| 1 | H2, H3 | native, current, explicit | explicit, current, native |
| 2 | H3, H2 | current, explicit, native | native, explicit, current |
| 3 | H2, H3 | explicit, native, current | current, native, explicit |
| 4 | H3, H2 | explicit, current, native | current, native, explicit |

The order was fixed before inference. Current precedes explicit in two of the
four repetitions of each task, and follows it in the other two. H2 and H3 each
start two repetitions. Across all triplets, positions 1/2/3 occur 2/3/3 times
for native, 3/3/2 for current and 3/2/3 for explicit. This is approximate order
balance, not randomization or a guarantee against time, cache or routing
effects. Four repetitions cannot characterize production variance or tails.

The plan is written before the first model call. Keep the global **32-call
cap**, at most one lookup per slot, no retries and workflow attempt 1 only.
The 24 initial slots leave room for eight additional calls, not a guarantee
that every possible continuation can finish. If stopped, retain every attempt,
any unknown usage and undispatched slots; do not reset the budget.

The offline preflight executed only the driver prefix before secret access,
without opening a provider connection or running its inference loop. It fixed
the study plan SHA-256 as
`0b4ff3203f24bf0ca8c8e0e2777a6d9491f5abe1540d30f7f1a7926c952e615c`.
Driver SHA-256:
`2ca0e0ed943e4064f18007ece78fe404848967847e2c2e92068018e4ff452529`.
All ten reused helpers and the lookup follow-up remain identical to the prior
runner; only the study plan, input presentation and reporting groups change.

The existing lookup option and exact-name selection remain available with
unchanged follow-up text. The model chooses names or the entire original.
Count any lookup and continuation even though the task's information is
represented initially. A redundant native lookup is reported and limits the
native baseline claim; it is not subtracted from its cost.

## Measures and decision scope

The primary cost measure is **the sum of all reported prompt and completion
tokens for explicit versus current in this same campaign**, across both tasks
and all four repetitions. Include reasoning within completion, repeated
context, lookups and every attempt. Also report native totals, per-task sums,
all eight triplets, per-round usage, factual correctness, lookup counts and
coverage. Means, medians or ranges are secondary descriptions; no costly
repetition is removed, rerun or replaced.

An equal-quality economy comparison requires correct completed answers in the
compared arms. Any failure or missing evidence remains visible; do not normalize
usage by the number of correct answers to manufacture a saving. A positive
aggregate must be read alongside both task totals and every repetition rather
than used to claim stable savings. No historical response is a control arm.

Even a favourable result is evidence only about these two visible-field tasks,
this representation, model and prompt. It cannot qualify omitted-field tasks,
replace the ten-task result, select a production default or establish broad
Lean superiority. The candidate remains research-only, with no merge or release.

## Outcome

The single predeclared run completed at attempt 1, with **24/24 initial slots
and 24 calls**, all answered directly. There are no retries, lookups,
continuations, undispatched slots, missing responses or unknown usage. Each
arm answered **8/8 correctly**; `complete` and `semanticAcceptance` are both
true. All response IDs are fresh, all routes report Meta and the exact requested
Muse Ember model, every finish reason is `stop`, and reported monetary cost is
zero. The native baseline has no redundant lookup.

### Execution and retained evidence

- Comparator: [`6c217d820e713ed36058c323e8ab2d22eaf2d4b7`](https://github.com/gustavomhss/HuGR-Lean/commit/6c217d820e713ed36058c323e8ab2d22eaf2d4b7), source tree `f7d73ec17fe27a3bea08f25c18aa2a69873c1b5b`.
- [Linux run 48878236526](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48878236526), job `150312559520`, attempt 1, success on 2026-12-11.
- [Artifact 16569953474](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48878236526/artifacts/16569953474), `muse-visible-format-evidence`: **147 files, 2,282,983 bytes**.
- ZIP SHA-256: `2b58733c11e08269df62fb89fb2965cd55179e04f89d683c89a3a94ba577cb2d`.
- Actual CI explicit-display manifest SHA-256: `c7e08935f479012d88b534fb7af1c8648fa6a819401df266eea74a5f08f50d24`.
- The actual study plan remains exactly `0b4ff3203f24bf0ca8c8e0e2777a6d9491f5abe1540d30f7f1a7926c952e615c`, published before inference in the comparator above.

The artifact contains **67 unchanged frozen inputs**, **25 explicit-display
files**, and **55 new model-evidence files**. The latter include the study and
original plans, both view manifests, source provenance, ledger, result, and all
24 raw request/response pairs. No old responses are copied. The actual six
selected views match the offline selected views byte-for-byte; the manifest differs
only in its installed distribution path. Reader checks were executed in this
run; no new raw ID or binding was published, and no recovery function or native
product suite was executed. Their earlier qualification is reused.

Independent baseline/provenance and semantic audits both **PASS**. They
verified ZIP digest and extraction, all frozen and rendered files, the actual
plan and dispatch order, six initial payloads each repeated four times, fresh
response IDs, strict answer shape, independently reconstructed states and
native-order names, and every raw usage counter against the ledger and result.
All 205 source name/state pairs and six candidate selections were checked;
the model questions cover H2's 10 rows and H3's 23 rows. All 24 final answers
preserve the exact category counts and confirm the absent name as null.

### All-call primary comparison

| Measurement | Native | Current | Explicit |
| --- | ---: | ---: | ---: |
| Correct final answers | 8/8 | 8/8 | 8/8 |
| Calls | 8 | 8 | 8 |
| Lookups | 0 | 0 | 0 |
| Prompt tokens | 7,552 | 3,080 | 3,272 |
| Completion tokens | 11,753 | 32,629 | 14,371 |
| Reported reasoning, already within completion | 10,429 | 30,957 | 13,057 |
| **Total tokens** | **19,305** | **35,709** | **17,643** |
| Reported cost | US$0 | US$0 | US$0 |

Explicit adds **192 prompt tokens (+6.23%)** against current but uses **18,258
fewer completion tokens**, giving **18,066 fewer total tokens (-50.59%)**.
Reported reasoning falls by 17,900 tokens and is not counted a second time.
These counters locate the observed difference in completion; they do not
identify a hidden cognitive mechanism or prove that block expansion caused it.

Against native, explicit saves **4,280 prompt tokens (56.67%)** but adds **2,618
completion tokens**, leaving **1,662 fewer total tokens (-8.61%)**. The three
arms together used **72,657 tokens**: 13,904 prompt and 58,753 completion,
including 54,443 reported reasoning tokens. All usage is known.

The provider reports cached prompt tokens in **18/24 responses**: 2,116 native
(five responses), 1,196 current (seven), and 952 explicit (six). These tokens
remain included in prompt and total usage; no cache discount or cost
normalization is applied. The reported route is constant, but cache exposure
is unequal and no backend fingerprint is supplied. The evidence does not
establish identical hidden serving conditions or a causal explanation for
the completion differences.

### Each task, all four repetitions

| Task | Correct in each arm | Native | Current | Explicit | Explicit minus current | Explicit minus native |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| holdout-2-visible | 4/4 | 8,564 | 22,653 | 7,324 | -15,329 (-67.67%) | -1,240 (-14.48%) |
| holdout-3-visible | 4/4 | 10,741 | 13,056 | 10,319 | -2,737 (-20.96%) | -422 (-3.93%) |
| **Both tasks** | **8/8** | **19,305** | **35,709** | **17,643** | **-18,066 (-50.59%)** | **-1,662 (-8.61%)** |

Both task aggregates favour explicit in this run. H2 accounts for **84.85% of
the primary saving**. Its second repetition alone contributes **8,828 tokens,
48.87% of that saving**: current costs 10,511 while explicit costs 1,683. This
costly current response is correct, has no lookup and remains fully included.
The previous campaign's 9,649-token response also remains in its own report;
it is not one of these control observations.

### Every matched triplet, in dispatch order

| Repetition | Task | Native | Current | Explicit | Explicit minus current | Explicit minus native |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | H2 | 2,571 | 4,517 | 1,917 | -2,600 (-57.56%) | -654 (-25.44%) |
| 1 | H3 | 3,202 | 2,355 | 2,516 | +161 (+6.84%) | -686 (-21.42%) |
| 2 | H3 | 2,384 | 3,788 | 2,600 | -1,188 (-31.36%) | +216 (+9.06%) |
| 2 | H2 | 2,160 | 10,511 | 1,683 | -8,828 (-83.99%) | -477 (-22.08%) |
| 3 | H2 | 1,969 | 4,897 | 2,183 | -2,714 (-55.42%) | +214 (+10.87%) |
| 3 | H3 | 2,444 | 3,897 | 2,232 | -1,665 (-42.73%) | -212 (-8.67%) |
| 4 | H3 | 2,711 | 3,016 | 2,971 | -45 (-1.49%) | +260 (+9.59%) |
| 4 | H2 | 1,864 | 2,728 | 1,541 | -1,187 (-43.51%) | -323 (-17.33%) |

Explicit is cheaper in **7/8 triplets against current** and **5/8 against
native**. H3 repetition 1 loses to current; H3 repetitions 2 and 4 and H2
repetition 3 lose to native. No loss is excluded. Summing both tasks within
each repetition gives:

| Repetition | Native | Current | Explicit | Explicit minus current | Explicit minus native |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 5,773 | 6,872 | 4,433 | -2,439 | -1,340 |
| 2 | 4,544 | 14,299 | 4,283 | -10,016 | -261 |
| 3 | 4,413 | 8,794 | 4,415 | -4,379 | +2 |
| 4 | 4,575 | 5,744 | 4,512 | -1,232 | -63 |

The repeated totals are secondary descriptions. They are not four independent
production trials or a replacement for the predefined all-call sum.

### Every provider round

Every slot used only round 0. `R` below is the provider's reasoning counter
already included in completion (`C`); total (`T`) equals prompt (`P`) plus C.
The row order is the actual dispatch order. Every row has a strictly correct
final JSON answer, `stop`, cost zero and no lookup.

| Repetition | Task | Arm | P | C | R | T |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | H2 | native | 668 | 1,903 | 1,784 | 2,571 |
| 1 | H2 | current | 317 | 4,200 | 4,107 | 4,517 |
| 1 | H2 | explicit | 352 | 1,565 | 1,461 | 1,917 |
| 1 | H3 | explicit | 466 | 2,050 | 1,808 | 2,516 |
| 1 | H3 | current | 453 | 1,902 | 1,678 | 2,355 |
| 1 | H3 | native | 1,220 | 1,982 | 1,773 | 3,202 |
| 2 | H3 | native | 1,220 | 1,164 | 960 | 2,384 |
| 2 | H3 | explicit | 466 | 2,134 | 1,904 | 2,600 |
| 2 | H3 | current | 453 | 3,335 | 3,083 | 3,788 |
| 2 | H2 | current | 317 | 10,194 | 9,898 | 10,511 |
| 2 | H2 | explicit | 352 | 1,331 | 1,190 | 1,683 |
| 2 | H2 | native | 668 | 1,492 | 1,369 | 2,160 |
| 3 | H2 | explicit | 352 | 1,831 | 1,738 | 2,183 |
| 3 | H2 | native | 668 | 1,301 | 1,185 | 1,969 |
| 3 | H2 | current | 317 | 4,580 | 4,372 | 4,897 |
| 3 | H3 | current | 453 | 3,444 | 3,182 | 3,897 |
| 3 | H3 | native | 1,220 | 1,224 | 1,012 | 2,444 |
| 3 | H3 | explicit | 466 | 1,766 | 1,553 | 2,232 |
| 4 | H3 | current | 453 | 2,563 | 2,319 | 3,016 |
| 4 | H3 | native | 1,220 | 1,491 | 1,284 | 2,711 |
| 4 | H3 | explicit | 466 | 2,505 | 2,285 | 2,971 |
| 4 | H2 | explicit | 352 | 1,189 | 1,118 | 1,541 |
| 4 | H2 | current | 317 | 2,411 | 2,318 | 2,728 |
| 4 | H2 | native | 668 | 1,196 | 1,062 | 1,864 |

### Interpretation and decision

The explicit presentation meets the local equal-quality primary comparison:
all planned exposure is present, all answers are correct and its all-call sum
is lower than current. It also beats native on the two-task aggregate, with
three individual losses. The observed effect is concentrated in H2 and is
sensitive to a large current-arm completion; four repetitions do not establish
a stable savings rate or production tail behavior. Fixed approximate order
balance does not remove time, provider or cache effects.

The candidate adds display tokens while reducing observed total model use
here. That makes a clearer presentation worth retaining as a research
candidate; it does not qualify a product-default change. These are two reused
visible-field tasks selected after prior observations. No omitted-field
retrieval, discovery task, broader command family or unseen workload was
tested. The ten-task required-fields result remains **41,792 native / 54,627
compact (+30.71%)**, and the latest clean comparison of the qualified product
itself remains **32,346 / 34,131 (+5.52%)**. Neither is replaced by this subset.

Keep the explicit candidate and its complete evidence in draft #247. The
native product, admission priority, frozen #237/#246, and previous results
remain unchanged. No merge or release follows from this diagnostic.
