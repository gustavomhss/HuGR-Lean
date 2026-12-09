# W03-A — exact JSON test-report feasibility

Status: CONTRACT_FROZEN / research only. Branch isolated from W04 runtime work
and the in-flight structural promotion #237. Parent [roadmap](../OPERATION-DOMINANCE.md).
No default reporter, CLI arguments, package configuration or execution behavior
may be changed by Lean. In particular, the historical unsafe Jest/Vitest
plaintext transformations remain withdrawn; do not reopen them here.

## Existing assets and hypotheses

Use the unchanged exact JSON v2 codec from delivery source
`624da70d48e601b9e602790db987ecf7e57284d3`, including its bounded parser,
layout recognition and exact inverse. Test whether structured test reports
already have sufficient repeated shapes, arrays and source text to meet the
40% floor. This is a feasibility study of explicit structured output, not a
proposal to turn a plain reporter into JSON or a claim of native admission.
A JSON report from an arbitrary custom reporter is not authenticated test truth.

## Frozen input cohorts

1. Retained development corpus: every original observation in
   `fixtures/profiles/{jest,vitest,playwright}/cases.json`, all 41 rows,
   plus the separately labeled Jest JSON sidecar from R02-json-default-log-snapshot.
   Verify each original file or inline output against the manifest hash. All
   human, mixed, nonzero and incomplete/unknown observations remain unchanged.
   The sidecar is a file-only feasibility observation, not terminal coverage.
2. Fresh controlled runner cohort: pinned Jest 30.2.0, Vitest 3.2.4 and
   Playwright 1.56.1; Linux, Node 22.17.1, isolated scratch project, no browser
   downloads or user code. Three explicit JSON-report invocations per runner:
   small (one file, 4 passing tests), repeated (8 files, 24 tests each, with
   skips), varied (8 files, 24 tests each, mixed suite and test names, skips,
   different assertions), plus a separate nonzero failure control (one file).
   All 12 invocations accounted for. Capture once, through EOF, preserve actual
   stdout, stderr, exit and hashes. The runner's stderr is always kept; report
   stdout-only feasibility and combined stream token savings separately.
   If actual JSON stdout is not a complete bounded report, retain it unchanged.
   A nonzero exit is a preservation control and remains native in every arm.

The fresh projects use intentionally selected test code, not customer sessions.
Pin all command identities, dependencies, runner version, generated workload
manifest and source hashes. No third-party repository code, provider requests,
arbitrary command rewriting or new product dependencies.

## Candidate

For complete successful JSON reports, use the frozen codec to produce an exact,
self-contained readable body. Add an explicit short report heading with the
original top-level counts and status fields when validated for the runner;
never derive readiness from missing fields or discard retry errors, suite/test
names, skip/todo reasons, attachments, logs or coverage. The entire original
JSON must decode exactly, including source lexemes, indentation and final LF.
Independently check the index against the original report. All heading,
dictionary, reference and recovery text is included in tokenizer counts.
If the candidate is not smaller in tokens and UTF-8 bytes, use native output.
Keep the codec unchanged in this study; refusals are measured as zero savings,
not removed. No unsupported or failed report may be transformed.

## Gate

Record per-observation source/candidate/recovered hashes, native and effective
stdout and stderr tokens using @dqbd/tiktoken@1.0.22 / o200k_base. Report the
retained corpus, fresh successful eligible cohort, nonzero control and combined
streams separately by family. Test 40% minimum, 70–90% target. Model utility,
real-session reach, native process admission and installed package remain
separate gates. A successful offline codec result does not authorize a
reporter hook, JSON coercion, file rewriting, command mutation or publication.


## Retained corpus — initial result

[Run 48206935624, retained job 147973080597](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48206935624/job/147973080597)
passed at `e4606525af6050140a20d67eed86a183f53230e4`. The baseline source,
production dependencies and fixture tree were unchanged. All 42 observations
(including one separately labeled sidecar), zero errors.
[Artifact 16239566184](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48206935624/artifacts/16239566184),
CI-reported ZIP SHA-256 `31c3947464b9a91f94fdfc3ad60d7d4893f605f4004dbc8fb8f2f1b603080e90`.

| Family | Eligible observations | Native tokens | Effective tokens | Reduction |
| --- | ---: | ---: | ---: | ---: |
| Jest (sidecar only) | 1 | 458 | 458 | 0.00% |
| Vitest | 1 | 1,146 | 1,146 | 0.00% |
| Playwright | 2 | 8,266 | 4,788 | 42.08% |
| All eligible | 4 | 9,870 | 6,392 | 35.24% |
| Global, all retained observations | 42 | 47,688 | 44,210 | 7.29% |

Playwright reaches the floor in this tiny retained cohort, below target.
Jest and Vitest remain HOLD, as does the pooled eligible cohort. The Jest
sidecar is not stdout and must not be counted as native command coverage.
All 42 observations remain visible; no failed or mixed output transformation.
Fresh actual runner captures are a separate gate. No runtime modification,
installed route qualification or product promotion follows.


## Fresh controlled runners — initial result

[Run 48206935624, fresh job 147973080889](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48206935624/job/147973080889)
passed at `e4606525af6050140a20d67eed86a183f53230e4`. Both jobs passed;
all 12 fresh observations were captured and scored, no errors.
[Artifact 16239342786](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48206935624/artifacts/16239342786)
ZIP SHA-256 independently checked:
`4158dbd4a41cca00d2f50133ff769ce6360e35c663e951f7c32d30c8807c57f3`.
An independent Python read of the ZIP verified all 12 stdout/stderr hashes
against the report, parsed every raw JSON report and checked actual test counts:
4 tests in the small/failure controls, 192 in each large report, 16 skips in
each large report, exactly one failure in each failure control and zero unexpected
failures in success cases. This is not model-utility qualification.

| Family | Scope | Original stdout tokens | Effective stdout tokens | Stdout reduction | Combined reduction |
| --- | --- | ---: | ---: | ---: | ---: |
| Jest | eligible, 3/3 | 34,500 | 16,574 | 51.96% | 51.55% |
| Vitest | eligible, 3/3 | 23,615 | 15,198 | 35.64% | 35.64% |
| Playwright | eligible, 3/3 | 97,251 | 28,923 | 70.26% | 70.26% |
| All | eligible, 9/9 | 155,366 | 60,695 | 60.93% | 60.83% |
| All | global, 12/12 | 160,036 | 65,365 | 59.16% | 58.97% |

| Family | Small | Repeated | Varied | Nonzero control |
| --- | ---: | ---: | ---: | ---: |
| Jest | 0.00% | 53.69% | 51.97% | 0.00% |
| Vitest | 0.00% | 36.92% | 35.71% | 0.00% |
| Playwright | 32.43% | 70.66% | 71.20% | 0.00% |

All three nonzero controls remained exact. No candidate output changed stderr.
The three runner package versions and actual resolution lock are retained in
the fresh artifact, not added to the product manifest.

Disposition: Playwright TARGET on fresh eligible cohort (historical 42.08%),
Jest minimum reached on fresh cohort (historical sidecar remains 0%),
Vitest HOLD below floor on both cohorts. The selected large reports are
deliberately generated, not customer/production or complete-task measurements.
Jest stderr is nonempty on the successful invocations, so its stdout study does
not meet the existing empty-stderr generic document admission contract. Do not
weaken that contract or alter reporter selection to create a native route.
Next: independent holdouts, source-lexeme and model-utility gates, and actual
native route qualification before registration. For Vitest, investigate
reversible schema factoring instead of removing assertion identity or retry facts.
No product registration or release.


## Schema-factoring development follow-up — frozen scope

Use exactly the 12 fresh native observations from artifact 16239342786, not a
new holdout. Preserve the initial codec and its results. Two new offline arms:
S1 repeated ordered object-key schemas plus columns with exactly identical
source lexemes; S2 adds the independently verified Jest/Vitest fullName
relationship only when every row in an admitted schema has canonical string
lexemes and fullName is exactly ancestorTitles joined with spaces followed by
title. No inference, omission of assertion identity, duration rounding or
rewrite of the original report. A failed relationship leaves the field literal.
Definitions and positional rows must be explained in the visible document.
Preserve complete key order, array order, exact numeric/string lexemes and
layout. Independently decode, reconstruct and hash the original bytes before
accepting any view. All syntax, headings and definitions count toward output
tokens. Compare each arm separately, including all failed/small/refused cases.
The first candidate may use existing parser/layout helpers, but neither new
representation is a production profile or a native capture route. No new
runtime dependencies. The archived reports are development data, never an
independent validation of the tuned representation.


## Schema factoring — development result

[Run 48207591206](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48207591206)
passed at `93e68760adb68a410aecdeb9d6e4c4654c7b0860`. The unchanged-source
gate passed. All 24 arm/observation pairs were accounted for, zero errors.
Exact original bytes, source hashes, counts, index and decoder controls passed.
The same archived 12 reports were used; this is a tuned development replay,
not an independent holdout.
[Artifact 16238459434](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48207591206/artifacts/16238459434),
CI-reported ZIP SHA-256 `16ac213a1400b320142ae93dd8d4c1265ec1389e8e536713818299c9de390f2c`.

| Family | Initial exact codec | S1 schemas/constants | S2 schemas/constants/exact name relation | Candidate for independent holdout |
| --- | ---: | ---: | ---: | --- |
| Jest | 51.96% | 49.71% | 63.18% | S2 |
| Vitest | 35.64% | 32.45% | 52.09% | S2 |
| Playwright | 70.26% | 61.39% | 61.39% | Initial codec |
| All eligible | 60.93% | 54.40% | 60.38% | No pooled promotion |

S2 reaches the Vitest floor by expressing only an exactly verified relationship
between fullName, ancestorTitles and title. It does not remove assertion
identity or change numeric lexemes. The mismatched-name negative control
retains the fullName field literally. S1 and S2 both underperform the initial
codec for Playwright. All arms and misses remain recorded. No claim of a
pooled best-per-family benchmark or delivered coverage. Jest still requires
a qualified transport with nonempty stderr; the existing generic document
admission is not broadened. The schema decoder is research-only and requires
production resource-bound review before any reuse. Next gate: freeze the
selected arm per family, new independent runner fixtures and representative
holdouts, model utility and installed process proof. No registration, merge
or release.
