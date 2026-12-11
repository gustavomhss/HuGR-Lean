# Literal roster preference with discovery tasks

This is a research selection policy in draft #247, using the already qualified
package from `8b477d76130a5133f2d2ac4048c51c448c237747`. It adds no grammar and
does not change the native product's strict → operations → roster preference.
The preceding [operation-sections diagnostic](STRUCTURAL-OPERATIONS-SECTIONS.md)
was closed without promotion. This experiment changes which information is
initially displayed, not just how the same fields are formatted.

## Fixed hypothesis and selection rule

A literal roster may make counts, names and recovery targets easier to use
than a richer encoded view. The tradeoff is that image, ports and other details
must be recovered more often. The complete-task comparison must include that
cost and tasks that discover names using omitted fields.

The preparer uses only the six native observations and qualified package:

1. Generate the installed `Name|State` roster with its canonical global
   `State counts:` prefix, and the installed contiguous-block roster.
2. Admit blocks for this policy only when each exact state category occupies
   a single block. Otherwise its block counts are not global counts.
3. Verify every candidate with the installed independent reader and original
   observation, recover its actual raw record, and compare the exact bytes.
4. Among candidates with global counts, smaller bytes and the complete-view
   integer 70% token floor, prefer the lowest token count, then byte count.
5. If no candidate qualifies, retain the original selection. An actual
   integrity, reader, storage or recovery error stops the experiment; it is
   not treated as permission to choose a lower information tier.

The rule receives no questions, truths or model answers. No locator is searched
or replaced to obtain a cheaper count. Four existing raw records are copied
unchanged into private working stores. Each of the two original strict cases
publishes raw at most once. The rejected a14 raw candidate remains in the
evidence; its selected view still uses the original strict binding. Both old
strict bindings are retained and checked. The 28 original package/prepared
files remain byte-identical.

The canonical prefix counts exact operational categories, including separate
exit codes and health qualifiers. It prints Total but does not add a separate
Exited/Restarting family subtotal above their individual codes. The installed
block reader rejects an extra prefix, so the preparer never combines them.

## Offline feasibility

Source: [artifact 16550873829](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48834849118/artifacts/16550873829).
Prepared manifest SHA-256:
`b146874edaf786ea3c6916efaf694e0b31eb4d2f45ca9aa28fe70d6e1a260481`.
Package SHA-256:
`4339ed7324e764c9711e638fe16d0de723cb38deb77187643faa6c400c5d1201`.
Distributed tokenizer SHA-256:
`e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff`.

| Snapshot | Native | 70% ceiling | Qualified current | Row roster + summary | Blocks | Selected local probe |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a14 | 904 | 271 | 271 | 424 | 371 | 271, original strict |
| new-2 | 303 | 90 | 85 | 108 | 85 | 85, original blocks |
| holdout-2 | 442 | 132 | 87 | 110 | 87 | 87, original blocks |
| holdout-3 | 993 | 297 | 200 | 223 | 232 | 223, row roster |
| holdout-4 | 2,096 | 628 | 529 | 330 | 335 | 330, row roster |
| holdout-5 | 3,872 | 1,161 | 1,091 | 621 | 684 | 621, row roster |
| **Total** | **8,610** | Per observation | **2,263** | | | **1,617** |

All selected views pass the floor. The local probe reduces output by 81.22%,
646 tokens below the qualified current views. The blocks qualify as direct
global counts only in new-2 and holdout-2. Every candidate, including those
rejected for count presentation or floor, is retained. Independent parsing,
installed reader checks and actual store reads verified all candidates and
the six selected recoveries. This is installed-function research, not a new
native process qualification.

Only h3/h4/h5 change tier. H3 and h4 lose the initially displayed image and
port fields. H5 loses the initial strict representation of ID, image, command,
creation time, ports and status duration. All remain available in the exact
original. A14 and the two existing rosters stay byte-identical. H3 actually
grows from 200 to 223 display tokens; this is not a universal input reduction.

CI generates its own two raw IDs once and measures the entire actual text.
The local 1,617-token total is not imposed as a fixed CI result.

## Matched model comparison and discovery controls

The model remains `meta/muse-ember-1.1:free`, with the existing zero-price
Meta-only route and provider defaults. The direct-table/immediate-lookup
wrapper, transport, strict grading, exact-name selector and usage accounting
are unchanged. Both arms run afresh; no historical answer is substituted.

All eight original pairs and their 16 alternating slots remain unchanged and
in their existing order. Four original compact tasks change observation:
h3-details, h4-details, h5-details and h3-visible. The other four retain the
same view. After those slots, two added discovery pairs ask:

- **H4:** list every name whose PORTS cell is not the empty string, in native
  order. PORTS is absent from the roster, so the task may require examining
  the whole original.
- **H5:** list every name whose IMAGE is exactly `alpine:3.22` and whose STATUS
  is exactly `Created`, in native order. The roster can identify Created
  candidates, but their images still require evidence.

Both use exactly `names` (an array of exact names) and `missing`, checking the
same absent name as the original questions. Questions include neither target
names nor match counts. Truth is computed from the unchanged native cells;
the renderer never receives it. The extension has its own `additional-plan.json`
and SHA, separate from the frozen original plan. The added pair order is
native/compact for H4 and compact/native for H5.

There are **20 initial slots and the same global 32-call cap**, with at most
one lookup per slot, no retries and only workflow attempt 1. The cap does not
guarantee completion of the theoretical 40-call worst case. If reached, the
campaign remains incomplete and lists undispatched slots; the budget is not
reset and unfinished pairs are not removed.

The model chooses its own requested names or `[]` for the original. The
selection helper is unchanged and returns exact original lines in native
order. Available full recovery and this research-only name filtering are
different capabilities: the product CLI is not being given a name filter.
Results must count all input, completion/reasoning, recovery and attempted
calls, with separate totals for the original eight pairs, two discovery pairs,
and all ten. Lookup count, actual returned row count, full-original retrieval,
and quality must accompany those totals. A correct guess about an absent field
without retrieving evidence is not proof that the field was preserved.

All snapshots are reused development data. The added questions examine the
visibility tradeoff; they are not an unseen evaluation or proof of general
task utility. A reduction in displayed tokens alone cannot promote the policy.

## Completed campaign and decision

**Retain this as a research diagnostic; do not promote roster preference into
the product.** The compact arm answered all ten tasks correctly and recovered
every needed field. The native arm answered nine correctly. Observed usage was
40,574 native versus 56,809 compact tokens, including all 28 calls. The compact
arm's 16,235 additional tokens (+40.01%) are an observed difference at unequal
quality, not a comparison of ten successfully completed tasks in both arms.

The two predeclared discovery tasks were correct in both arms and cost 8,906
native versus 25,844 compact tokens (+190.19%). They expose a material cost of
omitting fields needed to discover names. The original eight tasks' nominal
703-token saving cannot establish equal-quality economy either: that group
contains the native error. No task, failed answer, recovery or attempted call
is removed. No response is repaired, retried or replaced with an older answer.

- Comparator: [`5f6d565243f723500ba6bc068a7b19c84207df7f`](https://github.com/gustavomhss/HuGR-Lean/commit/5f6d565243f723500ba6bc068a7b19c84207df7f), tree `7a6d5a066b894a46562e07096dbc0bb1a5cc08ec`.
- [Linux run 48858009319](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48858009319), job 150240933408, attempt 1, completed successfully on 2026-12-11.
- [Artifact 16561896981](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48858009319/artifacts/16561896981): 137 files, 2,241,568 bytes; ZIP SHA-256 `22d93e5fbc67e841e20da0c8d80a171f28a5f36f728cbd5629be2d70a069ef7e`.
- Research display manifest SHA-256: `0a65860a8cadf229f1639a426d9d010f7c564057b13e41137cc44fbb05403cb4`.
- Added-plan SHA-256: `6463099224e1a7d60e567721fc8fbf21c623602a5448fe759ca04e542c06d5eb`; frozen original-plan SHA-256: `062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be`.
- Portable preparer SHA-256: `50a17773c3c1bd5384754f9e64f338ee5851eed26c599924463f77d922e84e1e`.

Workflow success means the campaign completed and retained its evidence.
`semanticAcceptance` is **false**, because one native final answer is wrong.
All 20 initial slots and eight lookup continuations completed within the
32-call cap; there were no undispatched slots, retries or unknown usage.

### Actual CI displays and recovery

| Snapshot | Native tokens | Qualified view | Actual research view | Selected tier | Reduction |
| --- | ---: | ---: | ---: | --- | ---: |
| a14 | 904 | 271 | 271 | Original strict | 70.02% |
| new-2 | 303 | 85 | 85 | Original block roster | 71.95% |
| holdout-2 | 442 | 87 | 87 | Original block roster | 80.32% |
| holdout-3 | 993 | 200 | 223 | Row roster and summary | 77.54% |
| holdout-4 | 2,096 | 529 | 330 | Row roster and summary | 84.26% |
| holdout-5 | 3,872 | 1,091 | 622 | Row roster and summary | 83.94% |
| **All six distinct snapshots** | **8,610** | **2,263** | **1,618** | | **81.21%** |

Every actual selected view passes the complete-text integer 70% floor and
recovers the original bytes. The CI h5 locator produces 622 tokens, one more
than the local probe. The run measured its actual value rather than imposing
the earlier count. The total is 645 display tokens below the qualified views.

CI retained the four original raw records byte-for-byte, plus both original
strict bindings. Its two new raw IDs are
`6f46d6f6d84672c40dc763bc14efdcf3` (rejected a14 roster candidate) and
`d666a47048f5b324ab778f1ad56637d7` (selected h5 roster). Each was published once.
A14 still recovers through its original strict binding. H3 and h4 still use
their original raw locators; changing tier did not republish their originals.
All twelve candidate displays, including rejected candidates, are retained.

This is a replay using the qualified installed functions and actual stores.
It does not requalify a native process or integrate a new selection policy.
The original 28 package/prepared inputs remain unchanged; the artifact adds
39 research-display files and 70 model-evidence files.

### All calls and answer quality

| Measurement | Native | Compact |
| --- | ---: | ---: |
| Strictly correct final answers | 9/10 | 10/10 |
| Calls | 10 | 18 |
| Lookups | 0 | 8 |
| Returned original rows | 0 | 85 |
| Full-original lookups | 0 | 1 |
| Prompt tokens | 18,468 | 14,092 |
| Completion tokens, including reasoning | 22,106 | 42,717 |
| **Total tokens** | **40,574** | **56,809** |
| Reported reasoning, already within completion | 19,804 | 39,691 |

Compact saves 4,376 prompt tokens (23.70%) but adds 20,611 completion tokens.
The ten compact first calls use 5,400 prompt + 28,316 completion = **33,716**
tokens. Its eight continuations use 8,692 prompt + 14,401 completion =
**23,093** tokens. Reported reasoning is 27,186 and 12,505 respectively and is
not added again. Native uses only its ten first calls. All provider-reported
costs are zero; token usage is still measured in full.

The sole native error is factual, not a JSON-shape or state-count issue.
In `holdout-4-details`, `lookup["api-east"][1]` returns `alpine:3.22`; the
original IMAGE cell is `busybox:1.37.0`. Its total, state counts, missing value,
and all other requested cells are correct. Compact retrieves the three
requested rows and returns the correct image. This is an observed quality
advantage in one pair, not proof of a general accuracy advantage.

### Predeclared groups

Delta is compact minus native. The asterisk marks a group with the native
error; its total includes the failed attempt and is not equal-quality cost.

| Group | Native correct | Compact correct | Native total | Compact total | Delta |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original eight* | 7/8 | 8/8 | 31,668 | 30,965 | -703 (-2.22%) |
| Added discovery two | 2/2 | 2/2 | 8,906 | 25,844 | +16,938 (+190.19%) |
| **All ten*** | **9/10** | **10/10** | **40,574** | **56,809** | **+16,235 (+40.01%)** |
| Four original pairs with changed views* | 3/4 | 4/4 | 20,973 | 15,136 | -5,837 (-27.83%) |
| Four original pairs with unchanged views | 4/4 | 4/4 | 10,695 | 15,829 | +5,134 (+48.00%) |

The last two rows partition the original eight; they are not additional tasks.
They reinforce the limits of attributing a single-run aggregate to the display
change. The unchanged group can move substantially, while the changed group
contains an unequal-quality pair. No historical native or compact total is
substituted for any of these observations.

### Every pair and both compact rounds

| Pair | Native total | Compact first | Compact continuation | Compact total | Delta | Correct N/C |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| a14 details | 3,608 | 2,572 | 2,783 | 5,355 | +1,747 | Yes / Yes |
| new-2 details | 2,592 | 1,422 | 3,391 | 4,813 | +2,221 | Yes / Yes |
| holdout-2 details | 2,579 | 1,109 | 2,708 | 3,817 | +1,238 | Yes / Yes |
| holdout-3 details | 4,178 | 1,477 | 2,747 | 4,224 | +46 | Yes / Yes |
| holdout-4 details | 6,101 | 1,869 | 2,682 | 4,551 | -1,550 | **No** / Yes |
| holdout-5 details | 8,053 | 1,801 | 2,546 | 4,347 | -3,706 | Yes / Yes |
| holdout-2 visible | 1,916 | 1,844 | 0 | 1,844 | -72 | Yes / Yes |
| holdout-3 visible | 2,641 | 2,014 | 0 | 2,014 | -627 | Yes / Yes |
| holdout-4 discover ports | 3,109 | 15,584 | 4,057 | 19,641 | +16,532 | Yes / Yes |
| holdout-5 discover image and Created | 5,797 | 4,024 | 2,179 | 6,203 | +406 | Yes / Yes |
| **All ten** | **40,574** | **33,716** | **23,093** | **56,809** | **+16,235** | **9/10 / 10/10** |

### Discovery coverage and its cost

**H4 PORTS:** compact requests `{"read_rows":[]}` and receives all 53 original
rows. It returns all nine matching names in native order; native returns the
same correct list directly. The compact request-producing call uses 516 prompt
and 15,068 completion tokens (14,858 reported reasoning), **15,584 total**.
The continuation adds **4,057**, for **19,641**, versus **3,109** native. These
are observed usage counters; they do not reveal why the provider spent those
tokens. Recovering the original is appropriate here because the roster omits
PORTS for every row. Its retrieval and repeated context still count.

**H5 IMAGE and Created:** compact uses the visible states to request all
14 Created candidates, plus the separate absent name. It receives fourteen
complete original rows and explicit absence for the fifteenth requested name,
then returns the seven matching image names in native order. The roster rules
out the other 82 rows by state. This covers the full predicate, rather than
retrieving only the seven eventual matches and assuming the others do not
qualify. Cost is **4,024 + 2,179 = 6,203**, versus **5,797** native (+7.00%).

The other six compact lookups return three requested rows each. Total returned
rows are **18 + 53 + 14 = 85**, counted across task invocations. There is one
effective full-original retrieval; no explicit list of every name disguises
another full retrieval. All selected lines retain original cells and order.
Answer correctness and evidence coverage both pass for all ten compact tasks.

The unchanged wrapper explicitly directs immediate lookup for *complete-row*
questions. It does not contain a separate immediate-retrieval instruction for
discovery predicates on omitted fields. That limits what this campaign says
about other prompts. The wrapper is retained as tested: the expensive call is
not excluded, and no post-result prompt adjustment or retry is counted as part
of this campaign.

### Independent evidence audit

Separate artifact/recovery and response/usage audits passed. The ZIP's 137
files match extraction, with valid CRC and no duplicate entries, unsafe paths
or symlinks. All 28 historical inputs match the qualified source. The retained
tarball contains the expected 443 package files, including all 313 distributed
files; its manifest, nine module hashes and tokenizer were checked.

The artifact audit independently parsed names, states, order, counts and
footers for all twelve candidate views, verified them with the installed
reader, and recounted tokens with the tokenizer from that tarball. It read all
six actual raw records and both strict bindings through the installed recovery
functions in private store copies, without publishing any new record. All six
selected outputs recover byte-exactly. The rejected a14 row/block candidates
measure 428/375 actual CI tokens, versus a ceiling of 271. The original
artifact's 137 files remained unchanged throughout the audit.

The semantic audit rebuilt all ten truths from original cells and compared
strict JSON answers, selected rows, follow-up requests and provider usage.
All 28 response IDs are unique and distinct from the reference campaigns; all
responses report the requested Muse model, Meta provider, normal `stop` finish
and zero cost. Usage is complete. Twelve original initial requests are
byte-identical to the direct-table reference; the other four differ only in
their planned compact observations. The four added requests use the frozen
extension and unchanged wrapper. Requests contain only `model`, `messages`
and `provider`, with no added generation parameters.

These audit passes establish evidence integrity and the reported result. They
do not turn the native factual error into a pass or qualify aggregate economy.

### Disposition and practical limits

This policy proves a smaller initial display, usable literal names and states,
and exact recovery with correct compact answers in this run. It does not prove
general task economy. The discovery controls demonstrate that fields omitted
to meet the output budget can require another round and, in H4, the entire
original. The added model work can outweigh the initial token reduction.

Do not change native strict → operations → roster priority on this evidence.
Keep the preparer, raw responses, negative cases and measurements as research.
No new runtime grammar, selective-recovery product API, provider parameter,
native qualification, merge or release is part of this follow-up. The latest
clean-baseline test of the qualified product itself remains the separate
direct-table campaign, 32,346 native / 34,131 compact (+5.52%). This roster run
does not replace that result.

These six snapshots are reused development data, and the two added questions
are diagnostic coverage of the information tradeoff. Their two-in-ten frequency
is not an estimate of real task frequency. The expensive H4 request is an
observation from this execution, not an inevitable cost of every roster. A
single run, including one native error, cannot estimate general accuracy,
variance or expected cost.
The overall inference-savings claim remains unqualified. The experiment is
closed with the observed quality difference and all costs visible.
