# W03 — direct exact table representation (development)

Owner requires substantial improvement over lexical L2. Freeze T1 before
running against the two already inspected datasets; neither is an independent
holdout. Retain all 27 original reports, including nonzero and small controls,
and the earlier S2/JSON-v2/L2 results. Reuse the bounded original JSON parser
and layout recognizer, not the old nested encoders. One self-contained readable
representation with original SHA-256 and original byte length.

- Ordered object schemas preserve exact key lexemes; canonical keys only may
  be factored. Constant columns are exact JSON lexemes/subtrees. FullName may
  be derived only using the already proven exact ancestorTitles + title rule.
- Consecutive rows sharing the same ordered schema may become column tables.
  Table row count/order is explicit. Columns may be literal sequences, one
  repeated value, sparse exact exceptions, or exact nonnegative timestamp
  offsets from an integer base. No rounding, timestamp normalization or
  omitted unique source data. Decimal suffixes are copied literally.
- A shared dictionary of exact canonical strings/string arrays and repeated
  readable string fragments may be used, with explicit reference/concatenation
  syntax. No opaque binary compression, semantic equivalence heuristic or
  machine-only base64. Use actual tokenizer cost for alternative selection.
- Decoder must enforce document/definition/row/node/expansion limits before
  materializing expanded output, preserve order and reconstruct exact source
  layout and digest. Reject missing references, malformed column counts,
  changed digests and unsupported source layouts. No production activation.
- Evaluate frozen T1 alone, and compare to L2 without choosing the winning
  arm per fixture. Any non-smaller or refused candidate remains native;
  original nonzero controls unchanged, stderr untouched. All headings and
  reconstruction definitions count. Record per-case, per-family, eligible,
  retry, global and combined-stream metrics. Target 70–90%, floor 40%.
  A successful development result requires another new holdout, model utility,
  independent resource-budget review and installed native proof.


## T1 result

[Run 48210388638](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48210388638)
passed at `efdaa39a800885d31c985afeba935fb2de264ff5`. All 27 original
observations accounted for; zero errors. The frozen product tree stayed
unchanged. [Artifact 16240742543](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48210388638/artifacts/16240742543)
ZIP SHA-256 independently checked:
`121e8488924908a141ba82976737fe794c6ce9485d11b8a3f2f4e335bd0c3152`.

| Cohort | L2 | T1 |
| --- | ---: | ---: |
| Initial eligible aggregate | 67.07% | 81.29% |
| Initial Jest | 65.14% | 82.84% |
| Initial Vitest | 56.37% | 67.30% |
| Initial Playwright | 70.34% | 84.14% |
| Prior holdout eligible aggregate | 63.65% | 74.18% |
| Prior holdout Jest | 64.14% | 74.07% |
| Prior holdout Vitest | 58.28% | 65.25% |
| Prior holdout Playwright | 65.11% | 77.00% |
| Prior holdout retry aggregate | 53.85% | 59.77% |
| Prior holdout Jest retry | 53.68% | 54.94% |
| Prior holdout Vitest retry | 46.39% | 53.68% |
| Prior holdout Playwright retry | 56.02% | 63.40% |

The prior holdout aggregate including stderr is 73.33% eligible, 69.26%
global. Retry combined is 56.23%, Jest alone 43.37%. All numbers are
development replays. No fresh holdout or product qualification. Vitest and
retry target misses remain open.

## T2 follow-up — freeze before execution

Keep T1 and its receipts unchanged. Reuse its exact table grammar/inverse.
Extend only dictionary planning and selection: admit repeated exact
nontrivial compact object/array subtrees up to 8192 characters; use a literal
reference only when actual local token cost is smaller than the direct
representation. Prioritize exact multiline tails/prefixes and full contiguous
stack runs before the fragment cap. Compare selected fragment plans using
token costs rather than merely greedy earliest/longest ordering. Deduplicate
unused definitions and compact their IDs; no loss of data or abbreviation of
unique identifiers. Preserve exact original hashes and decoder tests. Report
T2 separately against T1 on the same 27 development inputs; no selecting
between T1/T2 per fixture. All prior misses retained. The target remains
70–90%, floor 40%, including a separately measured retry cohort. The research
decoder is not production-qualified.


## T2 result and next qualification disposition

[Initial T2 run 48210850110](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48210850110)
failed because the score step referenced the old lexical artifact directory.
The one-line CI path correction did not change the codec or any capture.
[Corrected run 48210878271](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48210878271)
passed at `b8c087aee64b4c7a009e2cf096e915024770437c`: 27/27 observations,
zero errors. T1 decoder remains unchanged.
[Artifact 16240977694](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48210878271/artifacts/16240977694),
CI-reported ZIP SHA-256
`e10763f403e463181dd3ea715c38d05d40f062c4d860209ee5f3bf67bd76cf46`.

| Cohort | T1 | T2 |
| --- | ---: | ---: |
| Initial eligible aggregate | 81.29% | 81.15% |
| Initial Jest | 82.84% | 83.00% |
| Initial Vitest | 67.30% | 67.39% |
| Initial Playwright | 84.14% | 83.83% |
| Prior holdout eligible aggregate | 74.18% | 74.11% |
| Prior holdout Jest | 74.07% | 75.71% |
| Prior holdout Vitest | 65.25% | 65.25% |
| Prior holdout Playwright | 77.00% | 76.19% |
| Prior holdout retry aggregate | 59.77% | 60.79% |
| Prior holdout Jest retry | 54.94% | 62.69% |
| Prior holdout Vitest retry | 53.68% | 53.68% |
| Prior holdout Playwright retry | 63.40% | 62.05% |

T2 improves Jest materially on the retry case but slightly regresses the
aggregate and Playwright. Do not claim a universally superior T2 or publish a
mixed best-per-case average. Keep T1 as the general candidate and T2 as the
Jest-specific research alternative. The two inspected datasets are development
data now. No new independent holdout has run. Further work must target
Vitest's unique timing lexemes, names and bounded row layout, and retry-specific
repetition; exact reconstruction is mandatory. No numeric precision reduction.
All original failure controls preserved. Before production, assess cumulative
intermediate allocation bounds of the new decoder and encoder, verify utility
with independent tasks, and qualify the installed native process contract.
No runtime registration, merge or release.


## T3 — exact decimal and numbered-name columns (development freeze)

The archived T1 views show two measurable sources of remaining overhead:
Vitest duration lexemes contain long decimal tails, and test titles in many
ordered groups repeat a stem plus a consecutive numeric suffix. T3 is a
separate versioned research representation based on T2. Keep T1/T2 unchanged.

- F(p,q,[units],[residuals]): a column of exact nonnegative decimals.
  Reconstruct each value as units * 10^-p + residuals * 10^-q with signed
  integer arithmetic. Strip fractional trailing zeros only when the original
  lexical number is exactly reproduced; reject all other forms. Try bounded
  scales, compare complete column token cost, preserve literal columns when
  they are cheaper. No floating-point rounding or precision loss.
- I(start,step,suffix,column): append the exact common suffix plus the
  successive decimal integer to each decoded string stem. Admit only a
  verified arithmetic sequence of original trailing canonical integers;
  every reconstructed original string lexeme must match. Reuse exact string
  dictionary references for the stems. No inferred or dropped test identity.
- Shorter readable versioned grammar legend, retaining every operation's
  reconstruction meaning. The report heading, definitions and exact source
  digest remain counted. No hidden data, opaque binary, or change in stderr.
- Keep a separate decoder for T3; validate all input, bounds and exact original
  bytes; test malformed column sequences, changed offsets, numeric precision
  and unknown references. Existing T1/T2 results remain unchanged.
- Replay all 27 prior observations, comparing T3 alone to T2, not selecting
  the best arm per case. All failures/small controls remain in the denominator.
  Actual tokenizer counts, 40% minimum and 70–90% target. The datasets remain
  development inputs. Independent holdout and production bound/utility/native
  gates are still mandatory.


## T3 result — exact decimal residuals and numbered names

[Run 48211740218](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48211740218)
passed at `25d8a5fb0f5f7c8324123bc757780d0ac692d17d`: 27/27 original
observations, zero errors. Exact source recovery, numeric residual and
numbered-name controls passed. The production tree and dependencies were
unchanged. [Artifact 16241990191](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48211740218/artifacts/16241990191),
CI-reported ZIP SHA-256 `9f7227a84a9f3a5ab5a752c4bec0d86cab7270f7c13a40f833fbe6a414377575`.

| Cohort | T2 | T3 |
| --- | ---: | ---: |
| Initial eligible aggregate | 81.15% | 83.07% |
| Initial Jest | 83.00% | 85.29% |
| Initial Vitest | 67.39% | 73.42% |
| Initial Playwright | 83.83% | 84.63% |
| Complex eligible aggregate | 74.11% | 75.08% |
| Complex Jest | 75.71% | 76.01% |
| Complex Vitest | 65.25% | 68.91% |
| Complex Playwright | 76.19% | 76.60% |
| Complex retry aggregate | 60.79% | 62.98% |
| Complex Jest retry | 62.69% | 65.37% |
| Complex Vitest retry | 53.68% | 59.08% |
| Complex Playwright retry | 62.05% | 63.14% |

The initial eligible family cohorts now all reach 70–90%. Complex Vitest
misses the target by 1.09 percentage points. Retry-only cohorts still miss
the target. Including stderr, the complex eligible aggregate is 74.21%,
global 70.10%, retry aggregate 59.26%; Jest retry combined 51.61%.
T3 is selected for further research based on aggregate improvement, not
a mixed best-per-fixture score. T1 retains the slightly better historical
Playwright complex/retry results; no claim that T3 dominates every case.
All metrics use the existing known development captures, not a new holdout.
No production registration. Preserve prior artifacts and run an independently
designed third capture cohort with the frozen chosen codec before any
qualification or product promotion. Decoder intermediate-allocation and
utility/native route review remain mandatory.


## T4 freeze — dictionary definition factoring

Inspection of the T3 archive (ZIP digest verified) shows repeated source-code
segments and framework stack path prefixes *inside* dictionary definitions.
T4 is a separate versioned representation over the frozen T3 canonical body,
not a replacement of the prior source. Mine bounded exact repeated substrings
from canonical string definitions and literal string tokens in the body:
lexical word/punctuation runs, repeated multiline lines, common paths and
exact repeated code fragments. No semantic equivalence or source normalization.

New fragment definitions are literal JSON strings. Existing string definitions
may concatenate earlier literal fragments, with explicit S[...] notation.
Body string expressions may use existing T3 reference and concatenation
syntax; never replace a quoted suffix that already belongs to a reference,
a JSON object key, or a grammar parameter requiring a literal string.
All definitions are charged, including the concise added instruction.
Bound candidate generation, reference counts, definition expansion and
source length. Expand definitions to the exact canonical T3 grammar before
the unchanged T3 inverse; verify full original-byte recovery and digest.
If T4 is not smaller than its own T3 inner view in both tokens and bytes,
retain that same view; this is a predetermined T4 fallback, not a post-hoc
selection of historical arm results. All 27 archived observations remain,
including original nonzero and native fallbacks. Report the T3 comparison,
stderr/global and retry-specific values, with new independent holdout still
pending. No production registration.


## T4 result — limited additional gain

[Run 48212319050](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48212319050)
passed at `06e813b5bcb16adfd2693f06a064e5d8d7973ef7`: all 27 observations,
zero errors, exact T3 expansion and original-byte recovery. T4 changed
dictionary definitions only; the body was intentionally left unchanged.
The predetermined T3 fallback applies whenever T4 does not improve both
bytes and actual token counts. Production sources remain unchanged.
[Artifact 16242000704](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48212319050/artifacts/16242000704),
CI-reported ZIP SHA-256
`ee86c5782d642a1b98e65cfd9222d3d5500eca721b4de06e862314e002a325c1`.

| Cohort | T3 | T4 |
| --- | ---: | ---: |
| Initial eligible aggregate | 83.07% | 83.07% |
| Initial Jest | 85.29% | 85.29% |
| Initial Vitest | 73.42% | 73.42% |
| Initial Playwright | 84.63% | 84.63% |
| Complex eligible aggregate | 75.08% | 75.41% |
| Complex Jest | 76.01% | 76.46% |
| Complex Vitest | 68.91% | 69.04% |
| Complex Playwright | 76.60% | 76.95% |
| Complex retry aggregate | 62.98% | 64.99% |
| Complex Jest retry | 65.37% | 68.17% |
| Complex Vitest retry | 59.08% | 59.94% |
| Complex Playwright retry | 63.14% | 65.16% |

Complex eligible tokens 154,294 -> 37,939; combined-stream reduction
74.54%. Complex global 71.42% stdout / 70.41% combined. Retry combined
61.15%; Jest retry combined 53.82%. No target waiver: Vitest complex
eligible and all three retry-only cases remain below 70%. These are
development replays, not independent holdout results. T4 produces a small
additional benefit at the cost of a second dictionary expansion step;
its production adoption is not decided. Before any promotion, compare
complexity/overhead, review cumulative bounds and run new independent
holdouts, utility and native route qualification. No merge or release.
