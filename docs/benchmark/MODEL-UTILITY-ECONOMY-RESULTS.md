# Focused reconstruction tasks: correct answers, bounded economic HOLD

> Campaign disposition, 12 December 2026: this completed experiment retains its original candidate, criteria and results. The [current campaign ledger](../plans/LEAN-UTILITY-CAMPAIGN.md) withdraws the later read/JSON experiments from the integration candidate. Historical next-step suggestions below are not an active collection queue; no model collection or universal reduction floor is reopened.

## Scope correction after collection

The five tasks below are **reconstruction and recovery probes**, not a sample
of ordinary engineering work. The read questions demand original line numbers,
including one declaration visible in a view that deliberately omits individual
line prefixes. The JSON questions demand ten reconstructed fields and exact
number spellings. Those requirements are valid fidelity checks, but can require
work that a normal decision would not need. Each starts a fresh conversation;
none measures a complete working session.

The recorded answers, costs, comparisons and negative results remain unchanged.
The HOLD applies to this frozen five-case gate. It does not establish that Lean
is uneconomic for ordinary tasks, nor does the new study erase these costs.
The separate [contextual protocol](MODEL-UTILITY-CONTEXT-PROTOCOL.md) evaluates
work decisions with the same frozen product, first-final-answer grading and
all recovery costs. It is still a small contextual replay, not a native-session
or population-wide claim. The completed [contextual results](MODEL-UTILITY-CONTEXT-RESULTS.md)
retain all 30 approved answers and the basket's +7.99% token result separately.

## Decision

**The candidate passes preservation, package integrity and the 70% observation
token floor, but does not pass the frozen five-case reconstruction gate.** All
30 tasks are correct. Two cases pass, two are more expensive in every pair,
and one has mixed signs. PR #251 remains a draft for review; a green CI run
does not turn its negative measurements into economic approval.

The original negative read case improves from +1.32% in #250 to **−26.63%**
in this round. JSON without a collision improves from +24.77% to approximately
equal cost, but still fails to show a saving in all three pairs. The new visible
read probe and the now-compressed literal `@1` case expose further costs.

- Candidate: `215750db5e37893fa8c94079f6ced98116991acc`.
- Base: #250 at `172f2deac511aae6f9ddcef0c2c01fee7ae735af`.
- Immutable task/accounting source: `fc19ab2459ccaf0d40ac6f663a9174f25298563b`.
- [PR #251](https://github.com/gustavomhss/HuGR-Lean/pull/251).
- [Collection CI: PASS](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48893293253),
  job `150365199935`, attempt 1, 2026-12-11.
- [Protocol frozen before inference](MODEL-UTILITY-ECONOMY-PROTOCOL.md).
- [Evidence index](../evidence/model-utility-economy/README.md).

## Complete task results

Totals below sum the three repetitions. Percentages are the median and range
of the paired variation `(Lean − native) / native`. Input and output include
all generations, recovery continuations and reasoning. Each case has three
correct native answers and three correct Lean answers.

| Case | Native total | Lean total | Median change | Range across pairs | Outcome |
| --- | ---: | ---: | ---: | ---: | --- |
| Original read, source line 177 | 16,347 | 11,994 | **−26.63%** | −26.63% to −26.63% | PASS, bounded |
| Read, declaration visible on source line 25 | 16,167 | 18,401 | **+13.82%** | +13.81% to +13.82% | FAIL, economic |
| Read, newly omitted declaration on source line 65 | 16,116 | 13,013 | **−19.17%** | −19.51% to −19.08% | PASS, bounded |
| JSON with item literal `@99` | 8,224 | 8,220 | **−0.073%** | −0.146% to +0.073% | INCONCLUSIVE |
| JSON with item literal `@1` | 8,578 | 9,926 | **+15.58%** | +15.44% to +16.12% | FAIL, economic |

The frozen criterion requires both answers correct and a lower complete-task
total in **all three** pairs. The `@99` JSON differences are −4, +2 and −2
tokens. Its aggregate saving of four tokens does not justify a PASS. Averaging
the five heterogeneous cases would also conceal the two clear negative cases.

Machine-readable [pairs](../evidence/model-utility-economy/final/pairs.json),
[CSV](../evidence/model-utility-economy/final/pairs.csv),
[case classifications](../evidence/model-utility-economy/final/cases.json) and
[complete summary](../evidence/model-utility-economy/final/summary.json) preserve
every pair and counterexample.

## What the negative cases establish

### The visible read declaration still prompted recovery

The declaration on source line 25 appears in the shortened prefix. However,
the default presentation omits the individual `N: ` prefixes and the question
requires the original source line. Muse requested `find: previewVisiblePolicy`
in all three repetitions. “Visible” therefore describes the declaration's
presence, not a proven task that needs no recovery.

In repetition 1, cumulative input falls from 5,151 to 4,605 tokens, while output
rises from 238 to 1,529. Reported reasoning is 186 versus 1,327 tokens, already
included in output. Total cost is 5,389 versus 6,134 tokens. The other two
repetitions show the same result within one token.

This is a counterexample for the current presentation against native output.
It does not by itself isolate the effect of shortening the prefix: the previous
candidate was not a concurrent third arm for this newly constructed probe.
Keeping original line numbers in a partial presentation is a concrete future
hypothesis to test, not an improvement established by this experiment.

### JSON generation offsets the smaller input

For JSON with `@99`, repetition 1 uses 1,842 native input tokens versus 480 Lean
input tokens, but output rises from 900 to 2,258. Reasoning alone is 783 versus
2,125 tokens. The input saving and additional generation nearly cancel.

For literal `@1`, repetition 1 has the same 1,842 → 480 input change, while
output grows from 1,021 to 2,825; reasoning is 884 versus 2,675. Both answers
are correct, including the large integer, `-0`, `1e+03`, decoded strings and
the item-level literal. The output increase makes all three pairs more costly.

The candidate removes all emitted `@N` definitions in these two fixtures.
Compacting the literal `@1` is consequently lexically valid, but it is not
economically qualified. Its historical identity classification from #250
does not apply to the changed presentation.

Seven of the fifteen pairs have smaller initial and cumulative input but a
larger total: all three visible-read pairs, all three literal-`@1` JSON pairs,
and repetition 2 of the `@99` JSON case.

## Whole-observation token floor

The independent package audit measures each **complete** observation, including
the read recovery line, using `@dqbd/tiktoken@1.0.22`, encoding `o200k_base`.
This is the declared local proxy, not a substitute for provider usage above.

| Case | Original tokens | Lean tokens | Reduction | 70% floor |
| --- | ---: | ---: | ---: | --- |
| Original read | 4,417 | 804 | 81.7976% | PASS |
| Read probe, visible declaration | 4,444 | 816 | 81.6382% | PASS |
| Read probe, omitted declaration | 4,444 | 816 | 81.6382% | PASS |
| JSON `@99` | 1,664 | 310 | 81.3702% | PASS |
| JSON `@1` | 1,664 | 310 | 81.3702% | PASS |

The CI read IDs differ from locally prepared IDs, explaining the small local
token-count differences in the preflight evidence. No headers or receipts were
removed to achieve the floor. Passing this floor does not override a complete
task FAIL or an inconclusive pair set.

## Full accounting

| Measure | Result |
| --- | ---: |
| Tasks / valid pairs | 30 / 15 |
| Correct final answers | 30 / 30 |
| Tasks answered without recovery continuation | 21 |
| Provider requests / unique generation IDs | 39 / 39 |
| Input tokens | 95,649 |
| Output tokens | 31,337 |
| **Total tokens** | **126,986** |
| Reasoning tokens, subset of output | 27,615 |
| Cached input, subset of input | 49,140 |
| Unknown usage / duplicate generations | 0 / 0 |
| Incorrect final answers / answer retries | 0 / 0 |
| CLI recall requests / successes | 9 / 9 |
| Monetary cost reported by the provider | 0 |

All nine recoveries are literal `find` calls, one for each Lean read task.
All return `complete`, with exact original physical lines and two context
lines. Their responses are 679 or 683 bytes. This live collection does not
exercise truncation or no-match results; separate product tests cover those
contracts. Source lines 25, 65 and 177 appear within physical ranges 26–30,
66–70 and 178–182 because the original wrapper contributes three lines.

These 39 generations form a new round. The 1,947 tokens from the old interrupted
attempt remain in [#250's accounting](MODEL-UTILITY-FIXES-RESULTS.md); they are
not silently dropped from history or counted again here. Reasoning and cache
subcounts are not added a second time to input plus output.

## Verification and retained evidence

The collection CI passes **158 product tests with zero failures or skips**,
including real Linux native curl behavior, plus three harness tests. Structure,
typecheck, build, installed API inspection and the no-provider plan check pass.
Product mutation probes and independent cross-review are retained in `local/`.

The frozen reconciler reproduces all seven CI result files. Four match byte
for byte directly; calls, tasks and summary match after replacing only the
recorded absolute execution root. There are no other normalized differences.
See [reconciliation proof](../evidence/model-utility-economy/independent/reconciliation.json).

The separate raw auditor does not import the executor or reconciler. It derives
the five oracles from original read declarations and JSON number lexemes,
checks requests and receipt hashes, verifies the conversation and all recall
bytes, and recalculates the 39 unique responses. It independently confirms the
same 30 correct answers, counts, pair totals and negative outcomes.

The [package audit](../evidence/model-utility-economy/independent/package-audit.json)
passes 74 checks: all 268 distribution files equal an isolated source rebuild,
all five installed renderings reproduce the frozen observations, both JSON
views expand to the complete ordered original lexemes, and both distinct read
records replay exactly through the installed CLI. The audit used Node 24.24.0;
CI used Node 22.17.1. Distribution bytes agree despite that runtime difference.

The retained candidate tarball is 423,009 bytes, SHA-256
`9897ed8edf14ccf229f173eb9bd3bd4d26de7a83aa0550fbee20a3fef73398bd`.
The entire collection ZIP is 948,752 bytes with 269 members, SHA-256
`f964d3e31a20fe73199c4b00629ea568b63bd9c17d350c49e2b364b41b633497`,
matching GitHub's artifact digest. The [raw index](../evidence/model-utility-economy/raw/index.json)
also identifies the original job log, package, source and artifact.

## Limits and disposition

This is a controlled installed-renderer replay, with three repetitions per arm,
Meta's free Muse Ember model and no seed override. Similar repeated outputs are
not broad independent evidence across providers or tasks. The original read
and JSON cases retain their historical questions and oracles; the two new read
probes are explicitly synthetic. Historical percentage comparisons provide
context and are not a concurrent three-arm experiment.

JSON preservation covers values, lexemes, nesting and order, not original layout
whitespace or an installed JSON RawStore recovery API. Read recovery retains
the full original. Native process delivery and whole-session economics are
separate claims.

**Disposition: retain the candidate and its counterexamples in draft.** The
read improvement is supported for the original and newly omitted targets, but
the candidate as a whole needs further economic work before approval. Nothing
in this report changes the completed results or published-version diagnosis
retained in #250 and #248.
