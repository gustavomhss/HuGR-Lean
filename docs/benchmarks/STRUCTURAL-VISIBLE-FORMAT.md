# Explicit states: repeated comparison of visible-field tasks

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

Pending the single predefined repeated comparison and independent audit.
