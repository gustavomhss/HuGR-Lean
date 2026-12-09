# W02-A — Git patch representation pilot

Status: CONTRACT_FROZEN; feasibility only, no production activation.
Parent [roadmap](../OPERATION-DOMINANCE.md) and [foundation](W00-FOUNDATION.md).

## Objective

Measure how much repeated patch framing and exact source-line repetition can
be factored without losing a single byte. Do not confuse this with the earlier
guarded complete-request Git research; this is an individual output boundary.

## Frozen cohort

For each of the four repositories pinned by W00, reproduce diff-empty, diff-1,
diff-10, diff-stat-10 and show-patch from the original native-volume artifact
16233859261. Preserve all 20 observations, including the four empty patches and
the stat-only outputs. Verify each stdout SHA-256, token count, exit and stderr.
The same git versions and controlled literal invocation are used. No repository
code runs. No data is sent to a model or external provider.

## Candidates

D1: reversible factoring of a narrowly recognized same-path Git diff header:
the exact four-line pattern diff --git a/P b/P, index ..., --- a/P, +++ b/P
(four lines including the index). Emit one path header plus unchanged index;
reconstruct the four original lines. Only admit plain unambiguous paths,
literal index grammar, and the exact sequence. All other lines stay literal.
Use explicit reserved framing tags and escape literal tag-like source lines.

D2: D1 plus an exact textual dictionary for repeated complete hunk-like rows
(including their original sign), appearing at least three times, at least 32
characters and 10 standalone local tokens. Exclude patch metadata markers.
Do not deduplicate similar lines, strip hunk context, abbreviate paths/OIDs,
drop patch content or change native order. The candidate is reversible textual
framing, not a semantic claim that every sign-prefixed row belongs to a hunk.

Independent decoder reconstructs the original UTF-8 bytes. Header sequences,
unrecognized records, missing final LF, quoted or unusual paths, literal marker
collisions, empty outputs and dictionary references receive explicit controls.
If a candidate is not smaller in actual local tokens, use native output in the
accounting. Report original/candidate/effective tokens, hashes, raw passthrough,
and every capture/reconstruction error. No inferred facts and no reexecution
to recover output.

## Acceptance

40% floor, 70–90% target for predeclared compressible cohorts. Report all
observations and separate external-repository sensitivity. A green inverse
test alone is not compression acceptance. A cohort dominated by unique source
content must remain below-floor if those contents cannot safely be compressed.
Before a production proposal: representative holdout data, independent evidence
oracle, actual model task utility, bounded runtime, installed native route,
and all frozen process/recovery gates. No research results promoted by decree.


## First attempt: FAIL_CAPTURE_DRIFT; fresh explicitly pinned observation boundary

[Run 48198885875](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48198885875)
failed the original hash gate on three Lean observations (diff-1, diff-10,
show-patch). The remaining 17 observations are partial evidence only; no
aggregate acceptance follows. [Artifact 16235131827](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48198885875/artifacts/16235131827)
ZIP SHA-256 independently verified:
`c0a372464976bd927a8c9dd60d95f36cbc0581f7c9e92896514313279049e386`.

| Case | Original W00 tokens | Later observed tokens | Status |
| --- | ---: | ---: | --- |
| Lean diff-1 | 5,065 | 5,077 | HASH_DRIFT |
| Lean diff-10 | 1,396,264 | 1,396,578 | HASH_DRIFT |
| Lean show-patch | 164 | 165 | HASH_DRIFT |

The same source commit is not sufficient to guarantee stable abbreviated object
identifiers across repository object pools. That is a plausible explanation, not
a verified root cause: the original W00 artifact retained hashes/counts, not
the raw patch bytes. Do not change the original expected hashes or label the
failed experiment PASS.

Freeze a fresh cohort `full-oid-v1`: same four source commits and 20 command
cases, with explicit Git `-c core.abbrev=40` in the benchmark invocation only.
Pin the full object IDs; record literal argv, Git version, source commit, exact
stdout hash, status, stderr, native tokens and reconstruction hash. The first
successful run establishes new observations, not a replay of W00. A subsequent
independent run with frozen expected hashes is necessary before claiming
cross-run stability. The comparison arms use the same single capture each.
Report the new results separately; preserve all cases, including failures and
empty/stat observations. No product command rewriting is proposed.


## full-oid-v1 first measurement — complete, below floor

[Run 48199172999](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48199172999)
passed the fresh capture and reconstruction gate: 20/20 native observations,
40/40 candidate observations, zero errors. Exact candidate
`5b49261bd48fdd6e8d2a459f18a8ad5b3fa56dd4`.
[Artifact 16233124897](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48199172999/artifacts/16233124897)
ZIP SHA-256 independently verified:
`f4381cd4a44651519bcfabf2c516516e491f3df7da5f31de24e1e4c8787801e2`.
The generated full-OID pin manifest SHA-256 is
`3935e39ff950a3bf1ee2ac1f4723619630d31f51dc07bfb0bd9f8b03075c53d6`.

| Candidate | Scope | Native tokens | Effective tokens | Reduction |
| --- | --- | ---: | ---: | ---: |
| D1 | All 20 observations | 1,626,929 | 1,621,882 | 0.31% |
| D2 | All 20 observations | 1,626,929 | 1,426,433 | 12.32% |
| D2 | Patch subset, including empties | 1,616,791 | 1,416,337 | 12.40% |
| D2 | All excluding Lean | 201,229 | 189,380 | 5.89% |

**HOLD: both candidates are below the floor.** Neither is a viable feature
promotion. The fresh baseline is not a replay of W00 and is not yet an
independently pinned cross-run qualification. The failed old-abbreviation run
remains negative evidence. Prefer a different, independently justified
representation or another operation rather than cosmetic tuning of D1/D2.
The original patch records remain intact and no production registration changes.
