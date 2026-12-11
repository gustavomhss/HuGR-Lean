# Literal ports across all ten existing tasks

> **Methodological correction, 2026-12-11.** These numbers describe the
> earlier controlled-table protocol. That protocol explicitly told the model
> to answer a complete seven-column table directly and to retrieve required
> encoded fields instead of decoding them. Its task mix emphasized global
> enumeration or exact-row reconstruction, used a research-only name lookup,
> and limited each slot to one lookup. Identical wording therefore did not
> imply representation-neutral behavior. Retain every measured result, but do
> not use this campaign as a general verdict on normal Lean-assisted work or
> as a causal estimate of the display change. The
> [corrected operational-task comparison](STRUCTURAL-OPERATIONAL-TASKS.md)
> uses the qualified outputs, ordinary answers and optional original access.

**Answer quality and evidence coverage PASS; aggregate economy FAIL.** Both
arms answered **10/10 correctly**. All 28 calls used **45,277 native / 61,394
selected-ports tokens**, a **16,117-token increase (+35.60%)**. Compact still
used eight lookups. H4 discovery had complete literal PORTS evidence initially,
but requested its nine matching rows and cost 18,315 tokens versus 4,685 native.
All calls, losses and the exact lookup behavior are retained in the
[completed outcome](#outcome).

The research-only `Name|State|Ports` view passes the 70% full-view reduction
floor on H4/H5; four previous selections remain byte-identical. All six new
three-column candidates remain rejected by the installed product reader.
Neither an economy claim nor a product promotion follows from this experiment.

The preceding [full ten-task explicit-state campaign](STRUCTURAL-EXPLICIT-FULL.md)
answered 10/10 correctly in both arms but used 42,281 native / 49,111 compact
tokens (+16.15%). H4 discovery requested the complete 53-row original because
PORTS was missing. Its compact first call alone used 6,134 tokens. That result
motivates this exploratory presentation test on the same corpus; it is not a
new holdout, and the historical run is not a contemporaneous control.

## Offline feasibility, including all rejected candidates

Three fixed formats were measured on every snapshot before choosing the
research prototype. Each preserves all names in native order, explicit
operational states, the existing counts prefix and actual recall footer.
The four-list operations form also preserves IMAGE and PORTS as complete
literal JSON lists. Empty PORTS are retained as empty cells or empty strings.

| Snapshot | Native | Previous selected | 70% ceiling | Four literal lists | Name / State / Ports | Name / State / Image / Ports |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| a14 | 904 | 271 | 271 | 603 | 438 | 576 |
| new-2 | 303 | 85 | 90 | 222 | 149 | 206 |
| holdout-2 | 442 | 121 | 132 | 285 | 189 | 269 |
| holdout-3 | 993 | 236 | 297 | 519 | 312 | 489 |
| holdout-4 | 2,096 | 397 | 628 | 1,007 | **552** | 970 |
| holdout-5 | 3,872 | 727 | 1,161 | 1,787 | **965** | 1,707 |
| **Six snapshots** | **8,610** | **1,837** | **Per view** | **4,423** | **2,605** | **4,217** |

| Format | Installed reader verifies | Passes 70% floor | Satisfies both |
| --- | ---: | ---: | ---: |
| Four complete literal operations lists | 6/6 | 0/6 | **0/6** |
| Name / State / Ports rows | 0/6 | 2/6 | **0/6** |
| Name / State / Image / Ports rows | 0/6 | 0/6 | **0/6** |

**None of the eighteen candidates is eligible under the installed product
reader and floor together.** Every candidate is smaller in bytes than native;
that alone does not satisfy either the token floor or reader compatibility.
The complete frozen plan, reproducer source, results and eighteen literal
candidate texts are retained in
[STRUCTURAL-PORTS-FEASIBILITY.json](STRUCTURAL-PORTS-FEASIBILITY.json).

The initial offline plan SHA-256 is
`e923da7ac63445f43520f15d5b8310252f12e3965d7cfb434ae4d57c5f91907c`;
its script is
`ae498abceff0a80d6a57518e87f08e1dacda221733598d93551c91d411aba603`;
its result is
`b2606775b1b049c61b0bf3cf13d781309afe14caebde9b18e5e981c10c625b97`.
Independent semantic verification checked 2,255 retained cells across all
formats. The ports-only candidates account for 615 cells in 205 native rows,
including 173 empty and 32 nonempty PORTS. No source file was changed.

Earlier full-field relations, full-field blocks and operations-section results
remain in [STRUCTURAL-OPERATIONS-SECTIONS.md](STRUCTURAL-OPERATIONS-SECTIONS.md).
They are not repeated or superseded by this feasibility probe.

## Research selection and compatibility boundary

The portable renderer receives only the source directory, installed `dist`
and a new output directory. It never receives questions, expected answers,
requested names or model results. It constructs the same fixed
`Name|State|Ports` candidate for all six snapshots. Research selection requires
exact literal cells, row order and existing counts/footer, fewer bytes, and
`10 * candidateTokens <= 3 * nativeTokens` for the complete actual view.
If those conditions fail, it retains the preceding selected bytes exactly.

The resulting six-view set is:

| Snapshot | Previous selected | Research selected | Reason |
| --- | ---: | ---: | --- |
| a14 | 271 | 271 | Existing strict fallback, unchanged |
| new-2 | 85 | 85 | Existing block fallback, unchanged |
| holdout-2 | 121 | 121 | Existing explicit-state rows, unchanged |
| holdout-3 | 236 | 236 | Existing explicit-state rows, unchanged |
| holdout-4 | 397 | 552 | Literal PORTS rows, research only |
| holdout-5 | 727 | 965 | Literal PORTS rows, research only |
| **Total** | **1,837** | **2,230** | **74.10% reduction from 8,610 native tokens** |

The addition costs 393 display tokens across the six snapshots. H4 and H5
individually reduce native display tokens by 73.66% and 75.08%. These figures
are local output-size measures, not model-inference savings.

The manifest separates `researchLiteralVerification.passed` from
`installedReaderAccepted`, `installedReaderVerified` and `productAdmission`.
The first is true for all six candidates; the last three remain false. Only
H4 and H5 have `selectedForResearch: true`. No native CLI producer runs, no raw
ID is created, and no recovery function is invoked. Existing recovered bytes
are copied and checked against the same native observations. A product change
would require its own reader, producer, native selection and recovery proof.

## Prospective full ten-task comparison

Use native versus this selected research set on **all ten existing questions**.
The original eight pairs and sixteen slots remain intact. The same four added
discovery slots follow in their original order: H4 native then compact, H5
compact then native. The two discovery predicates and truths are unchanged.

Only four compact initial requests change from the preceding full campaign:
H4 details, H5 details, H4 discovery and H5 discovery. The other sixteen initial
request bodies are byte-identical. All twenty responses in this campaign must
be fresh; no prior response is substituted for an unchanged request.
Including the unchanged tasks makes the complete-set comparison contemporaneous
and counts the cost of added fields even where they do not help.

| Group | Tasks | Required evidence |
| --- | ---: | --- |
| Exact-name details | 6 | All original cells of three specified rows, including fields still missing or encoded |
| Visible names and states | 2 | Complete names/order, exact counts and absent-name confirmation |
| Discovery | 2 | H4: PORTS for all 53 rows; H5: IMAGE for all fourteen Created candidates |

H4 discovery is the only task whose required fields become fully visible.
H5 discovery still omits IMAGE; its new PORTS column does not answer the
predicate. The six details tasks still require full cells absent from the
selected views. The model is not forced into a predicted lookup count.
Absence may be established from the initial complete namespace or an exact
lookup. A redundant absent-name request is not required.

Use `meta/muse-ember-1.1:free`, the same Meta-only zero-price route and provider
generation defaults. Request bodies contain only `model`, `messages` and
`provider`. No reasoning, sampling, max-token, tool-schema or response-format
parameter is added. Every conversation uses the identical required-fields
wrapper. The same single lookup is offered to both arms, selecting complete
original rows only from exact names supplied by the model; an empty list
selects the full original. All follow-up wording and strict grading stay fixed.

Keep the existing 32-call cap, workflow attempt 1, one lookup per slot and no
retry. Retain every dispatched call, wrong answer, expensive first round,
redundant retrieval, unknown usage or incomplete slot. There is no selective
rerun or replacement. Workflow completion alone is not semantic acceptance.

The adapted runner SHA-256 before inference is
`f806100f77f522ddc731ffb1de4665ccbc6697d4b169d198110ba791c8d41df6`.
All nine helper functions are byte-identical to the previous driver. After
secret access, the only changed bytes are the final result's research-scope
text; transport, prompt, lookup, grading and accounting are unchanged.
Offline reconstruction confirmed all twenty payloads and the four expected
observation changes. It performed zero inference calls.

## Source and qualification pins

Restore only the 67 frozen files and 25 explicit-display files from
[artifact 16574453986](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48885772557/artifacts/16574453986).
Prior model responses are not inputs to the renderer or current model runner.

| Item | Fixed value |
| --- | --- |
| Source comparator | `45d13c72a8a61bf8dbb50815d72c9d7f12c7c15d` |
| Source run / attempt | `48885772557` / `1` |
| Source ZIP SHA-256 | `761f0fad7670fa6a1311eb53db09c12f3a5db7131ba91ddb8cfe17495380231b` |
| 92-file canonical hash-set SHA-256 | `74a317761d76e1a371da808bc1aaf334f8025aa50807dd3e5a8612e6a30959f1` |
| Explicit-display manifest | `c7e08935f479012d88b534fb7af1c8648fa6a819401df266eea74a5f08f50d24` |
| Earlier roster manifest | `0a65860a8cadf229f1639a426d9d010f7c564057b13e41137cc44fbb05403cb4` |
| Prepared manifest | `b146874edaf786ea3c6916efaf694e0b31eb4d2f45ca9aa28fe70d6e1a260481` |
| Installed package | `4339ed7324e764c9711e638fe16d0de723cb38deb77187643faa6c400c5d1201` |
| Distributed tokenizer | `e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff` |
| Original V39 artifact | `16470968527` |
| Original V39 ZIP | `6d3e12acb44d1ea79717833f95caafc7ef65c7eb648cfae610259d161a7828c1` |
| Original eight-task plan | `062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be` |
| Additional two-task plan | `6463099224e1a7d60e567721fc8fbf21c623602a5448fe759ca04e542c06d5eb` |
| Shared required-fields wrapper | `6475f2ae44062cacaaa720c09483c8b662e6550e2f4c8e86f52673bca86d0c0d` |

The product package remains tied to commit
`8b477d76130a5133f2d2ac4048c51c448c237747` and qualification run `48834849118`.
Installing it here allows exact module/tokenizer checks and confirms its reader
rejection; it does not requalify the new research grammar. Existing test and
recovery results remain scoped to the existing product.

## Measurements fixed before inference

The primary comparison is the all-call token sum of the selected research
arm versus native **within this execution across all ten tasks**, at equal
factual quality and adequate evidence coverage. Sum prompt plus completion,
including repeated context and every continuation or attempted call. Report
provider reasoning as a subset of completion, never add it twice. Report any
cache counters without deducting them from prompt or total tokens.

An economy claim requires all twenty slots completed, ten correct final
answers in each arm, known usage for every attempted call and complete required
field coverage. If any condition fails, retain the observed totals and state
the failure instead of labeling them equal-quality savings. Do not divide by
correct answers or borrow historical native controls.

Report every pair, every provider round, lookup requests and returned rows.
Break down the disjoint six-details / two-visible / two-discovery groups and
also retain original-eight / additional-discovery for traceability. Separate
initial-call and continuation costs. Verify that H5 covers all fourteen Created
candidates, including nonmatches, and that each details answer has all three
requested rows. H4 may answer directly because PORTS is now present for every
row; verify the literal column before accepting that coverage.

This is one exploratory execution after inspecting earlier results, with
provider defaults and possible unequal cache exposure. It may establish an
observed within-run difference; it cannot prove that any historical improvement
was caused by this presentation, generalize beyond this reused corpus, or
qualify the unsupported grammar for product use. Previous negative results,
all eighteen feasibility candidates and every unchanged or losing case remain.

## Outcome

The single prospective run completed on 2026-12-11, workflow attempt 1:

- [Comparator f3d2b3e](https://github.com/gustavomhss/HuGR-Lean/commit/f3d2b3e9a9bcb2605d0840b5b092376eb58f1031).
- [Run 48891815835](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48891815835), job `150360039478`, success.
- [Artifact 16578977898](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48891815835/artifacts/16578977898), `muse-literal-ports-evidence`.
- ZIP: **2,332,431 bytes**, SHA-256 `7f2deb26325d00eb7064e7af0f2390b8cc7aee63b05efd23abeb7cb8e71d9aa0`.
- **187 files:** 67 frozen, 25 prior explicit-display, 25 new ports-display and 70 model-evidence files.
- Actual ports manifest: `a7d0d6a6a324644ea8ce8697e24596a01ac8672639f30e7b7beba387cdde54b5`.
- Renderer: `7144779afb64d6bd87c33d0554af7f17244ad6db69d0959fb261a3189447524c`.

All 92 retained inputs are byte-identical. All 25 generated files match the
prospective outputs, allowing only the installed directory's environment path
in the manifest. All six product-reader rejections and the two research
selections are preserved. The installed modules and package are unchanged.

Independent baseline and semantic audits both pass. They verify all initial
requests and actual continuations, recompute usage from response JSON, rebuild
the truths from original tables and verify evidence coverage. All **28 response
IDs are distinct and new against 326 retained historical IDs**. Every response
is HTTP 200, uses the exact Muse Ember model and Meta provider, has known usage,
reports zero monetary cost and ends with `stop`. There is no retry, replacement,
unknown-usage attempt, omitted task, orphan request or full-original lookup.
The run's semantic acceptance is true; its economy result is negative.

### Aggregate and disjoint groups

| Measurement | Native | Selected ports |
| --- | ---: | ---: |
| Correct final answers | 10/10 | 10/10 |
| Actual calls | 10 | 18 |
| Row lookups | 0 | 8 |
| Returned original rows | 0 | 41 |
| Prompt tokens | 18,498 | 14,770 |
| Completion tokens, including reasoning | 26,779 | 46,624 |
| **Total tokens** | **45,277** | **61,394** |
| Reported reasoning, already within completion | 24,364 | 43,575 |

Compact saves 3,728 prompt tokens but adds 19,845 completion tokens. Its
reported reasoning increases by 19,211, already included in completion. The
net change is **+16,117 tokens (+35.60%)**. Both arms together use **106,671**
tokens: 33,268 prompt and 73,403 completion, including 67,939 reported reasoning.

| Predeclared group | Native total | Compact total | Compact minus native |
| --- | ---: | ---: | ---: |
| Six details tasks | 29,076 | 30,994 | +1,918 (+6.60%) |
| Two visible tasks | 4,204 | 4,773 | +569 (+13.53%) |
| Two discovery tasks | 11,997 | 25,627 | +13,630 (+113.61%) |
| **All ten** | **45,277** | **61,394** | **+16,117 (+35.60%)** |
| Original eight, overlapping subtotal | 33,280 | 35,767 | +2,487 (+7.47%) |

All three disjoint groups cost more in compact. Compact wins three pairs,
loses six and ties one. The ten compact first calls use **40,137** tokens
(6,538 prompt + 33,599 completion, including 32,375 reasoning); eight
continuations add **21,257** (8,232 + 13,025, including 11,200 reasoning).
Neither first calls nor returned rows are treated as free.

### Every pair

| Pair | Native total | Compact first | Compact continuation | Compact total | Delta |
| --- | ---: | ---: | ---: | ---: | ---: |
| a14-details | 3,210 | 2,818 | 3,017 | 5,835 | +2,625 |
| new-2-details | 2,397 | 1,955 | 2,554 | 4,509 | +2,112 |
| holdout-2-details | 2,817 | 2,069 | 2,254 | 4,323 | +1,506 |
| holdout-3-details | 3,744 | 1,750 | 2,259 | 4,009 | +265 |
| holdout-4-details | 9,340 | 4,431 | 2,907 | 7,338 | -2,002 |
| holdout-5-details | 7,568 | 2,121 | 2,859 | 4,980 | -2,588 |
| holdout-2-visible | 2,021 | 1,908 | 0 | 1,908 | -113 |
| holdout-3-visible | 2,183 | 2,865 | 0 | 2,865 | +682 |
| holdout-4-discover-ports | 4,685 | 15,535 | 2,780 | 18,315 | +13,630 |
| holdout-5-discover-image-created | 7,312 | 4,685 | 2,627 | 7,312 | +0 |

### Retrieval coverage and the expensive H4 request

The six details queries each receive the exact three requested complete rows,
for eighteen returned rows. H5 discovery requests all fourteen Created names
and the separate absent name. Its lookup returns all fourteen original rows,
covering the seven matching and seven nonmatching IMAGE values, and confirms
the absent name. Its complete compact total **ties native at 7,312 tokens**.

H4 discovery has sufficient initial evidence: all 53 literal PORTS cells,
including nine nonempty and 44 empty values, match the original snapshot.
The complete initial namespace also establishes absence. The model's first
response nevertheless requests exactly these nine matching names:

`web-stable`, `search-stable`, `worker-canary`, `web-green`, `search-green`,
`worker-blue`, `web-west`, `search-west`, `worker-east`.

The lookup returns those nine complete original rows. The 44 nonmatches are
covered by the literal initial empty cells, not inferred from the nine returned
rows. Thus factual coverage passes, while the lookup is unnecessary for the
fields asked by this task. The total returned rows are **18 + 9 + 14 = 41**.
The previous explicit campaign returned 85 because H4 retrieved all 53; that
historical difference is descriptive, not a causal treatment estimate.

| H4 discovery component | Prompt | Completion | Total | Reasoning within completion |
| --- | ---: | ---: | ---: | ---: |
| Compact initial request | 723 | 14,812 | **15,535** | 14,573 |
| Compact continuation | 1,293 | 1,487 | 2,780 | 1,443 |
| **Compact total** | **2,016** | **16,299** | **18,315** | **16,016** |
| Native direct answer | 2,275 | 2,410 | **4,685** | 2,313 |

H4 contributes **13,630 of the aggregate 16,117 extra tokens**. Its first
compact call already costs more than the complete native answer. Retaining
PORTS does not avoid retrieval or establish cheaper inference in this run.
The usage counters locate the expense; they do not establish a hidden cognitive
cause for the model's behavior. The costly call stays in every aggregate.

### Every provider round and cache exposure

| Attempt | Pair | Arm | Round | Prompt | Completion | Total | Reasoning (within completion) | Cached (within prompt) |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | a14-details | native | 0 | 1,222 | 1,988 | 3,210 | 1,618 | 0 |
| 2 | a14-details | compact | 0 | 590 | 2,228 | 2,818 | 2,115 | 0 |
| 3 | a14-details | compact | 1 | 877 | 2,140 | 3,017 | 1,773 | 500 |
| 4 | new-2-details | compact | 0 | 358 | 1,597 | 1,955 | 1,578 | 0 |
| 5 | new-2-details | compact | 1 | 574 | 1,980 | 2,554 | 1,697 | 244 |
| 6 | new-2-details | native | 0 | 574 | 1,823 | 2,397 | 1,548 | 244 |
| 7 | holdout-2-details | native | 0 | 712 | 2,105 | 2,817 | 1,832 | 0 |
| 8 | holdout-2-details | compact | 0 | 396 | 1,673 | 2,069 | 1,598 | 244 |
| 9 | holdout-2-details | compact | 1 | 618 | 1,636 | 2,254 | 1,377 | 372 |
| 10 | holdout-3-details | compact | 0 | 515 | 1,235 | 1,750 | 1,170 | 0 |
| 11 | holdout-3-details | compact | 1 | 721 | 1,538 | 2,259 | 1,277 | 500 |
| 12 | holdout-3-details | native | 0 | 1,269 | 2,475 | 3,744 | 2,209 | 244 |
| 13 | holdout-4-details | native | 0 | 2,354 | 6,986 | 9,340 | 6,619 | 0 |
| 14 | holdout-4-details | compact | 0 | 802 | 3,629 | 4,431 | 3,518 | 0 |
| 15 | holdout-4-details | compact | 1 | 1,016 | 1,891 | 2,907 | 1,607 | 0 |
| 16 | holdout-5-details | compact | 0 | 1,203 | 918 | 2,121 | 852 | 0 |
| 17 | holdout-5-details | compact | 1 | 1,396 | 1,463 | 2,859 | 1,201 | 1,140 |
| 18 | holdout-5-details | native | 0 | 4,137 | 3,431 | 7,568 | 3,136 | 244 |
| 19 | holdout-2-visible | native | 0 | 668 | 1,353 | 2,021 | 1,217 | 0 |
| 20 | holdout-2-visible | compact | 0 | 352 | 1,556 | 1,908 | 1,421 | 116 |
| 21 | holdout-3-visible | compact | 0 | 466 | 2,399 | 2,865 | 2,173 | 116 |
| 22 | holdout-3-visible | native | 0 | 1,220 | 963 | 2,183 | 750 | 116 |
| 23 | holdout-4-discover-ports | native | 0 | 2,275 | 2,410 | 4,685 | 2,313 | 0 |
| 24 | holdout-4-discover-ports | compact | 0 | 723 | 14,812 | 15,535 | 14,573 | 0 |
| 25 | holdout-4-discover-ports | compact | 1 | 1,293 | 1,487 | 2,780 | 1,443 | 0 |
| 26 | holdout-5-discover-image-created | compact | 0 | 1,133 | 3,552 | 4,685 | 3,377 | 0 |
| 27 | holdout-5-discover-image-created | compact | 1 | 1,737 | 890 | 2,627 | 825 | 0 |
| 28 | holdout-5-discover-image-created | native | 0 | 4,067 | 3,245 | 7,312 | 3,122 | 116 |

The provider reports **964 cached prompt tokens in five native responses** and
**3,232 in eight compact responses**, or 4,196 in thirteen of twenty-eight.
All cache counters are known and none is deducted from prompt or total tokens.
The arms therefore have unequal observed cache exposure. Usage here is the
provider's reported consumption; the separate 74.10% output reduction uses the
distributed local tokenizer and is not substituted for model token accounting.

### Decision and limits

**Do not promote this research grammar or claim aggregate economy.** The
literal cells and 70% display floor pass, but the installed reader rejects the
new syntax and the complete ten-task comparison consumes 35.60% more tokens
at equal factual quality. The missing PORTS field was not the only practical
obstacle: this execution still performs an unnecessary H4 lookup after all
required data is visible, with a costly first response.

This is one reused-corpus execution with provider defaults, unequal cache
exposure and a candidate selected after earlier results. The prior +16.15%
full-ten campaign is retained separately; the difference between its aggregate
and this one is not a causal estimate of the ports change. The earlier +30.71%
result and favorable repeated visible subset also remain intact. Every negative
feasibility candidate, unchanged input, costly call and losing pair is retained.
The qualified native product and its own +5.52% comparison remain unchanged.
No source, reader, native selection policy, release or frozen base PR is changed.
