# Docker state counts and contiguous rosters

Implementation candidate based on frozen native-hybrid commit
`61c9aff1a2d5b361f7930fe179283941f92dde14` (#246). This separate
qualification branch preserves the frozen heads of #237 and #246.

**The latest candidate implements counted headers and contiguous state blocks;
fresh Linux and model qualification are pending.** Installed local replay
recovers all six snapshots exactly and passes the 70% floor in each. The two
completed diagnostics below apply to the preceding optional-prefix package,
whose technical qualification passed but aggregate inference economy failed.
The initial literal-first comparison used 37,173
compact versus 32,541 native tokens (+14.23%). The prompt-only follow-up used
51,865 versus 32,818 (+58.04%). Both campaigns answered 8/8 correctly in each arm.

## Current candidate: integrated counts and ordered blocks

The new candidate incorporates counts into existing strict and partial column
headers. For example, `Docker9R (16 rows; Created=8; Exited=8 (codes 0=2,
1=1, 2=1, 3=1, 4=1, 5=1, 6=1))` preserves the existing body while exposing
family totals and the complete exit-code breakdown. Families retain native
first-occurrence order. Exit/restart code strings are sorted lexicographically
and remain distinct, including `-0`, `0`, `01` and `1`. Health and paused
qualifiers remain separate states.

The additional roster representation lists contiguous runs in native name
order, for example `4 Up: metrics, cache, worker-b, worker-a`. Its header
declares the total row count and `raw line=position+1`; the actual recall footer
is included. Interleaved occurrences remain separate blocks. A block's count
is the number of names in that block, not necessarily the global state total.

Independent readers verify the counts against reconstructed rows, require
canonical grammar, bound expansion, and reject duplicate names, incorrect
totals, reordered code counts, adjacent duplicate-state blocks, or mixed old
prefix/new header forms. Old displays remain readable. Strict storage binds
the final counted bytes. Partial variants share one actual raw publication
and locator. Admission keeps strict, operations, then roster priority and
prefers the new readable form within an eligible tier only when the complete
actual view passes the existing byte and integer 70% token floor. Legacy
qualified displays remain the fallback when the extra counts do not fit.

Local replay of a newly packed and installed candidate produced:

| Snapshot | Tier | Presentation | Native tokens | Complete view tokens | Reduction |
| --- | --- | --- | ---: | ---: | ---: |
| a14 | strict | Counted header | 904 | 271 | 70.02% |
| new-2 | roster | Contiguous blocks | 303 | 83 | 72.61% |
| holdout-2 | roster | Contiguous blocks | 442 | 88 | 80.09% |
| holdout-3 | operations | Counted header | 993 | 197 | 80.16% |
| holdout-4 | operations | Counted header | 2,096 | 529 | 74.76% |
| holdout-5 | strict | Counted header | 3,872 | 1,091 | 71.82% |
| **Six distinct snapshots** | | **6/6** | **8,610** | **2,259** | **73.76%** |

All six retained stores recover the original bytes. This is installed-function
replay, not a native process observation or an inference result. Real locators
may produce different counts in CI; each run measures its own full display.
The a14 result is one token below failure, so the fallback remains necessary.

The current workflow performs fresh regression, installed native qualification,
same-invocation Docker observation, independent token counting, recovery, and
model comparison. The model prompt is unchanged from the missing-fields-only
campaign below. Model, free provider route, default parameters, questions,
grading, lookup option, attempt limits and usage accounting are unchanged.
New output syntax does not by itself establish lower total model usage.

## First candidate: optional summary prefix

The corrected plain-prompt campaign at
[run 48813603436](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48813603436)
answered all eight questions correctly in both arms. Native needed no lookup;
compact needed six. Compact used 9,154 prompt + 44,393 completion = 53,547 total
tokens, compared with native 11,924 + 22,746 = 34,670. The compact arm therefore
used 23.23% fewer prompt tokens but 54.45% more total tokens.

This candidate exposes total and state counts directly when they fit:

```text
State counts: Up=35, Created=9, Exited (3)=2, Exited (2)=2, Exited (1)=2, Exited (0)=2, Exited (4)=1. Total=53.
```

The optional first line preserves first-occurrence state order, exact exit and
restart codes, health and paused qualifiers. Elapsed duration is omitted from
this aggregate. Original rows and recovery retain their existing contracts.

Admission selects the existing qualified representation first. It uses the
prefixed alternative only when the complete actual display, including its
real recovery footer/locator, still meets the integer 70% token-reduction
floor, byte limits and independent reader verification. Otherwise it retains
the original qualified display. There is no extra raw publication or search
for a cheaper locator. Strict storage binds the final bytes with the summary.

Independent readers recalculate the histogram from decoded rows and require
the canonical line. Legacy displays without the prefix remain readable.
Wrong totals/counts, duplicate or reordered categories, altered qualifiers and
misplaced/repeated summary lines are rejected. Native LF and CRLF recover
byte for byte.

## Qualified installed corpus

The Linux-installed package produced these exact model observations from the
six frozen snapshots:

| Snapshot | Tier | Summary | Native tokens | Complete view tokens | Reduction |
| --- | --- | --- | ---: | ---: | ---: |
| a14 | strict | No | 904 | 222 | 75.44% |
| new-2 | roster | No | 303 | 76 | 74.92% |
| holdout-2 | roster | Yes | 442 | 110 | 75.11% |
| holdout-3 | operations | Yes | 993 | 203 | 79.56% |
| holdout-4 | operations | Yes | 2,096 | 536 | 74.43% |
| holdout-5 | strict | Yes | 3,872 | 1,099 | 71.62% |
| **Six distinct snapshots** | | **4/6** | **8,610** | **2,246** | **73.91%** |

Recovery: 6/6 exact originals. Strict cases bound once; each partial case
published once and used the returned locator. Locators can change later token
counts; each execution measures its own complete view. The earlier local replay
used 2,259 compact tokens (73.76% reduction); the installed tarball was identical.
This corpus measurement is replay through
installed functions, not an observed native process or a model measurement.

Typecheck, build and structure checks passed. The local focused suite passed
22 tests covering summary, bound/hybrid admission and architecture. Five new
tests cover real-tokenizer floor boundaries, malformed summaries, all partial
formats, both native EOL conventions and exact storage identity.

## Qualification protocol

The initial Linux qualification at `87a26ca` ran general regression, focused
contracts, installed native routes and actual recovery, cancellation, and
same-invocation Docker output. It required at least one real observation to
exercise the summary. Controlled tokenizer absence/corruption checks finished
before replay used the same consumer.

The model comparison keeps the frozen eight V39 questions, original native
bytes, alternating paired order, corrected literal-first prompt and
`meta/muse-ember-1.1:free` route. Compact receives the complete views generated
by the installed candidate. Both arms have the same one-lookup option.
Exact-name selection is a research operation on the independently recovered
original; this change does not add a product CLI name selector.

The API body contains model, messages and the existing free Meta-only route.
No temperature, reasoning, response-format, tools or output limit is added.
All calls, returned usage and failures are retained: at most 32 calls, no
automatic model retry, and no inference on a rerun of the Actions attempt.
Correctness and full prompt-plus-completion usage remain separate from local
output-token reduction.

These inputs have informed development. This is a matched diagnostic on a
reused corpus, not an unseen holdout or a claim of general superiority.
The completed Linux and live-model results follow.


## Retained execution identity

- Candidate: [`87a26ca742135917db757207405a8c707fbef6ee`](https://github.com/gustavomhss/HuGR-Lean/commit/87a26ca742135917db757207405a8c707fbef6ee).
- Review: [PR #247](https://github.com/gustavomhss/HuGR-Lean/pull/247), stacked on #246; draft, no merge or release.
- [Linux run 48819825220](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48819825220), attempt 1, completed successfully on 2026-12-11.
- [Artifact 16543697607](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48819825220/artifacts/16543697607): ZIP SHA-256 `7ff140f468d0ebb53c3aaedb66d676f9319fae4e51025150e846dbdf88a0386b`.
- Installed package SHA-256: `14494f7342d19beaac66653274647c262de917f3d29ac47efcd153f9427928d2`.
- V39 plan SHA-256: `062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be`.

The artifact retains the tarball, general and focused logs, controlled native
receipts, real Docker observations/traces, prepared views and recovery stores,
and all raw model requests/responses, lookups and usage ledgers.

## Technical qualification

General Linux regression: **3,022 passed, 0 failed, 7 skipped** (3,029 tests).
The dedicated focused invocation also passed **16/16**; these are repeated
focused tests, not 16 additional unique tests. Build, typecheck and structure
passed. The controlled installed proof admitted all six observations through
both filter and captured shell (12 admissions), executed each producer once,
and passed all seven process, fallback, ordering, asset and cancellation controls.

The real Docker observer measured the original and displayed bytes from the
same invocation. Each admitted complete view passed the 70% floor:

| Real workload | Native tokens | Complete view tokens | Reduction | Summary |
| --- | ---: | ---: | ---: | --- |
| Mixed 16 | 898 | 216 | 75.95% | No |
| Replicas 32 | 1,584 | 322 | 79.67% | Yes |
| Replicas 64 | 3,149 | 567 | 81.99% | Yes |
| Running 8 | 432 | 121 | 71.99% | No |
| Mixed 64 | 3,173 | 582 | 81.66% | Yes |
| **Five admitted workloads** | **9,236** | **1,808** | **80.42%** | **3/5** |

All five live recoveries passed byte equality at runtime. Independent offline
parsing of the retained trace confirmed all seven Docker executions, their
argv, status and original stdout/stderr. The retained PTY transcripts reproduce
the visible files after the declared CRLF-to-LF normalization. All five real
views are strict; an independent offline decode also reconstructed all five
originals byte for byte. Partial formats are exercised by controlled native
qualification and the prepared corpus. Both real pipe and compound controls
remained byte-identical. Live/control qualification retains
native and visible bytes plus the passing recovery assertions; it does not
retain separate recovered stdout files or the temporary stores for those live
invocations. The six prepared corpus cases separately retain native, compact,
recovered bytes and their stores, allowing independent recovery verification.

## Matched Muse result

The model was `meta/muse-ember-1.1:free`, provider Meta. All 22 responses had
unique IDs and reported zero cost. The eight native initial requests were byte
for byte identical to the preceding literal-first campaign. All compact initial
observations matched the newly installed views. Prompt/API settings were unchanged.

| Measurement | Native | Compact |
| --- | ---: | ---: |
| Strictly correct answers | 8/8 | 8/8 |
| Actual calls | 8 | 14 |
| Row lookups | 0 | 6 |
| Prompt tokens | 11,924 | 9,532 |
| Completion tokens | 20,617 | 27,641 |
| Reported reasoning, included in completion | 18,506 | 25,086 |
| **Total tokens** | **32,541** | **37,173** |
| Reported cost | US$0 | US$0 |

Compact saved 2,392 prompt tokens (**20.06%**) and added 7,024 completion tokens,
for **4,632 more total tokens (+14.23%)**. Reasoning is counted once as part of
completion, not added again. Every compact detail lookup selected exactly three
model-requested names; the 18 returned rows preserved original bytes and order.
There was no full-original lookup and no unnecessary native lookup.

All pairs are retained below. Negative changes mean fewer compact total tokens.

| Pair | Summary | Native total | Compact total | Compact change |
| --- | --- | ---: | ---: | ---: |
| a14-details | No | 4,053 | 8,717 | +115.08% |
| new-2-details | No | 2,310 | 4,164 | +80.26% |
| holdout-2-details | Yes | 2,919 | 3,569 | +22.27% |
| holdout-3-details | Yes | 4,220 | 4,209 | -0.26% |
| holdout-4-details | Yes | 5,430 | 4,859 | -10.52% |
| holdout-5-details | Yes | 7,896 | 7,023 | -11.06% |
| holdout-2-visible | Yes | 2,230 | 1,760 | -21.08% |
| holdout-3-visible | Yes | 3,483 | 2,872 | -17.54% |

Five of eight pairs used fewer compact tokens; the holdout-3-details difference
was only 11 tokens. Initial compact calls used 18,193 tokens, including six
lookup requests. Their six continuations used another 18,980.

The six pairs whose snapshots admitted a summary used 26,178 native versus
24,292 compact tokens (-7.20%). The two pairs without a summary used 6,363
versus 12,881 (+102.44%). These are descriptive groups of different inputs,
not randomized treatment groups; the overall result includes both groups.
The prior campaign's +54.45% overhead and this campaign's +14.23% are separately
observed outcomes, not a causal estimate of the prefix's benefit. In particular,
identical native requests produced different completion counts across runs.

## Review conclusion

Independent agent auditing confirmed all 313 distributed code files against
the build of the same source tree and verified the package, tokenizer, module
identities, retained recovery stores, native traces and complete output counts.
It also recomputed the native oracles, strict JSON answers,
state histograms, lookup selections, request/response identities and all usage
sums without discrepancies. Package, native trace and tokenizer auditing is
recorded separately from model correctness; this is not a formal GitHub approval
or a claim of an independent human reviewer.

The implementation preserves the complete-view floor and exact recovery, and
makes useful aggregates directly readable where admitted. The matched campaign
still **fails aggregate total-token economy**. Retain the draft for technical
review and further economic work; do not promote it as a demonstrated overall
provider saving or remove the costly cases from the aggregate.

## Follow-up: recover only missing fields

The literal-first comparator required a lookup whenever row fields were
"omitted or encoded" and restricted direct answers to explicitly printed
values. This also required retrieval for the two strict complete formats.
The next comparison changes only those two instructions:

```text
Answer directly from the observation.
If required row fields are missing, request only the needed names ...
```

The JSON answer convention, exact-name lookup protocol, one-lookup limit,
questions, slot order, model, provider route and model defaults stay the same.
Both arms run again with the new wrapper. A complete encoded representation
can be interpreted directly; partial representations still need recovery for
fields they omit. Direct interpretation may itself cost more reasoning, so the
result must be measured rather than inferred from fewer calls.

For that follow-up, the benchmark workflow restored the exact package,
prepared views, stores and recovered bytes from artifact 16543697607. It does
not regenerate views or locators. The preparation manifest retains the original
qualification identity; the runner records the new comparator commit/run
separately. The restored stores are historical evidence, and the model lookup
reads the verified recovered snapshot files. This replay does not requalify
current CLI recovery availability or a new production package.

No production source changes in this follow-up. The completed technical
qualification above remains bound to its original code and tarball. That
workflow/job/artifact identify a benchmark replay; the full qualification
workflow remains preserved at the original implementation commit. New product
changes still require their own technical qualification.

The follow-up completed successfully as a benchmark execution. It did not
reduce the number of lookups or establish total-token economy. The earlier
14.23% aggregate regression remains recorded above.

### Missing-fields-only result

- Comparator commit: [`8df11692a8673e6327f45f9f49fac81439282c76`](https://github.com/gustavomhss/HuGR-Lean/commit/8df11692a8673e6327f45f9f49fac81439282c76).
- [Benchmark run 48826334220](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48826334220), attempt 1.
- [Artifact 16544564054](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48826334220/artifacts/16544564054): 82 files, ZIP SHA-256 `736c67370bc87c0a6d166799bd9c47f7e10a88516f214a3e5242213022d6ad60`.
- Production package, preparation and native qualification remain those of `87a26ca`; this job is a replay, not a new product qualification.

Independent auditing confirmed that all 28 files under pack/ and prepared-views/
are byte-identical to the preceding campaign. All 22 serialized request bodies
are identical after replacing exactly the two authorized sentences, including
the six continuations. The selected names, their order and all 18 returned rows
also stayed identical. The 22 response IDs are new and unique; every response
reports Meta, the selected Muse model and zero cost.

| Measurement | Native | Compact |
| --- | ---: | ---: |
| Strictly correct answers | 8/8 | 8/8 |
| Actual calls | 8 | 14 |
| Row lookups | 0 | 6 |
| Prompt tokens | 11,876 | 9,448 |
| Completion tokens | 20,942 | 42,417 |
| Reported reasoning, included in completion | 18,772 | 39,718 |
| **Total tokens** | **32,818** | **51,865** |
| Reported cost | US$0 | US$0 |

Compact reduced prompt tokens by **20.44%**, but added **19,047 total tokens
(+58.04%)**. All pairs are retained:

| Pair | Native total | Compact first call | Compact continuation | Compact total | Change |
| --- | ---: | ---: | ---: | ---: | ---: |
| a14-details | 2,431 | 5,967 | 4,481 | 10,448 | +329.78% |
| new-2-details | 2,687 | 1,711 | 2,931 | 4,642 | +72.76% |
| holdout-2-details | 2,821 | 1,434 | 3,005 | 4,439 | +57.36% |
| holdout-3-details | 3,949 | 1,404 | 2,271 | 3,675 | -6.94% |
| holdout-4-details | 6,758 | 2,070 | 2,624 | 4,694 | -30.54% |
| holdout-5-details | 9,071 | 16,674 | 3,182 | 19,856 | +118.90% |
| holdout-2-visible | 2,369 | 1,637 | — | 1,637 | -30.90% |
| holdout-3-visible | 2,732 | 2,474 | — | 2,474 | -9.44% |
| **Total** | **32,818** | **33,371** | **18,494** | **51,865** | **+58.04%** |

The two strict complete formats still requested the same three rows each.
The dominant case was holdout-5: its first call used 16,674 tokens, including
15,105 reported reasoning tokens, before asking for those rows. Its first call
had used 2,772 tokens in the previous campaign. The provider's brief reasoning
summary describes attempts to resolve indices, dictionaries, ranges and field
formatting before requesting exact rows; this is supporting diagnostic text,
not a full account of how the reported tokens were spent.

Across campaigns, compact initial calls increased from 18,193 to 33,371 tokens;
continuations decreased from 18,980 to 18,494. The growth therefore did not come
from additional lookups, more selected rows or more retrieved text. Within the
new campaign, the two strict detail cases add 18,802 tokens over their natives;
the four partial detail cases add 1,235; the visible questions save 990. These
sum to the full 19,047-token overhead.

This is one new response per arm and question. Input identity makes the
comparison auditable; it does not establish that every difference between runs
was caused by the two sentences. The observed unchanged lookup decisions do
not support the practical hypothesis that removing the encoded-field lookup
instruction would be sufficient to solve the cost. Retain the more accurate
missing-fields wording and the negative outcome; no model parameters, cases or
acceptance rules are changed to obtain a positive result.

### Separate offline format investigation

A scratch-only investigation found that directly counted state blocks and
counts integrated into existing headers can fit within the 70% floor. The
variants preserve explicit native name order and raw-line mapping and include
the complete footer with the retained actual locator:

| Snapshot | Native tokens | Current qualified view | Offline candidate | Reduction |
| --- | ---: | ---: | ---: | ---: |
| a14 | 904 | 222 | 271 | 70.02% |
| new-2 | 303 | 76 | 83 | 72.61% |
| holdout-2 | 442 | 110 | 87 | 80.32% |
| holdout-3 | 993 | 203 | 198 | 80.06% |
| holdout-4 | 2,096 | 536 | 525 | 74.95% |
| holdout-5 | 3,872 | 1,099 | 1,091 | 71.82% |
| **Total** | **8,610** | **2,246** | **2,255** | **73.81%** |

For example, the seven-container roster can print a four-name Up block followed
by the three single-name qualified-state blocks, retaining row order and recall.
These counts are also global totals in the retained rosters because each state
has one contiguous block. General interleaved inputs must preserve separate
blocks and must not mislabel a block count as a global count.

These were feasibility measurements only: the candidate headers and grouped
roster were not accepted by the readers at that point, and no model run used
them. The a14 body still contains modulo templates even when its counts fit;
its 271-token candidate would fail the floor at 272 tokens. Roster
and operations projections still omit fields and require lookup for questions
that need those fields. Supporting new grammar requires independent readers,
exact binding/recovery and fresh native qualification. It is a distinct product
change, not an accomplished economic fix in this replay. The implementation
and pending fresh qualification are described at the start of this report.
