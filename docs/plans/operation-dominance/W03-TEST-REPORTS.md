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
