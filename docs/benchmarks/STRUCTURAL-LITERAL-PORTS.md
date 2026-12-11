# Literal ports across all ten existing tasks

**Offline feasibility complete; the one prospective model comparison is pending.**
A research-only `Name|State|Ports` view preserves literal PORTS and fits the
70% full-view reduction floor on H4 and H5. The same candidate fails the floor
on the other four snapshots, whose previous selections remain byte-identical.
The installed product reader rejects every new three-column candidate. This
experiment does not change product code, reader admission or native selection.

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

Pending the single prospective execution and independent raw-evidence audit.
