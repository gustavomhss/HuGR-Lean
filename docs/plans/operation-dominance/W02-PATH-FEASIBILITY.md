# W02 — Path and search representation feasibility

Status: CONTRACT_FROZEN; research-only, no native activation or new product claims.
Depends on the W00 capture receipt and the frozen [roadmap](../OPERATION-DOMINANCE.md).
This is a feasibility lane inside W00, not a waiver of its remaining gates.

## Frozen cases

Reproduce the same four source pins and the same 16 observations from
[run 48196457603](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48196457603).
Inputs are exact native stdout, with original SHA-256 and local token counts
pinned from its independently verified artifact. Compare only matching inputs;
do not replace a source pin when drift occurs. Capture each observation once.
One expected empty/non-match grep remains in the denominator. Preserve native
stderr and exit status. Nonzero and unrecognized cases use unchanged output.
No external model calls and no donor code.

## Candidate representations (predeclared)

P1: consecutive directory/path factoring, with file and directory headers.
For grep, retain every match's exact line number and source line in original
order, and use the independently captured tracked-file names to admit only
unambiguous paths. For ls-files, retain each full path through reconstruction.
For ls-tree, retain mode, type, full object ID, path and order; factor only
consecutive common directory and mode/type. Unknown or ambiguous paths, quoted
paths, delimiters/control ambiguity, unsupported rows and missing terminal LF
are passthrough. This deliberately limits the grammar; no all-Git claim.

P2: grep only. Extend P1 with a local dictionary for identical full match text
appearing at least three times, with length >=32 and >=10 local tokens.
Keep each path/line occurrence and exact order. Use explicit literal/reference
row tags. Do not deduplicate merely similar source lines. All dictionary entries,
headers, recovery notation and occurrence references are counted in output tokens.
Compare P1 and P2 independently; never cherry-pick the better candidate per case
to manufacture a pooled metric.

Use a distinct decoder for each framing contract, independently reconstruct
the original UTF-8 bytes, compare SHA-256 and run corruption/ambiguity controls.
If exact reconstruction fails, mark ERROR, not a successful fallback. If a
representation expands local tokens or does not reduce, preserve the original
for that candidate. Report both candidate token count and effective count after
that decision. This is an offline research display; it does not establish
model comprehension or prove production process/storage guarantees.

## Acceptance / interpretation

- Report weighted actual o200k_base tokens per operation/candidate, including
  original-sized passthroughs, non-match and empty observations.
- Separately report per-repository sensitivity, including results excluding
  the fixture-heavy Lean repository. No usage-frequency claim.
- Floor 40%; target 70–90% for representative compressible cohorts. This
  deliberately selected pilot is a triage study, not a product acceptance cohort.
- Exact recovery alone does not establish agent utility. Do not implement
  or register these research candidates until representative holdouts,
  evidence oracles, route semantics, independent review and installed-package
  qualification have passed. Do not trim meaningful source lines or object
  hashes just to meet the floor.
- Reuse the existing pure ripgrep and auto-files factoring seams after review.
  No shared production files are owned by this pilot.

## Ownership

W02-C search: grep representation and its independent decoder/oracle.
W02-B path inventory: ls-files and ls-tree representation and decoder/oracle.
W02-A patch: separate contract; not implemented by this pilot. Existing
guarded Git request research is evidence-only at this boundary.


## 2026-12-08 — P1/P2 measured disposition and frozen P3/P4 follow-up

[Run 48197508266](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48197508266),
candidate `6a72d82daa2e99219753f48789844f2be5b97b4d`, passed the
capture/reconstruction gate (24 candidate observations, zero errors).
[Artifact 16233319217](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48197508266/artifacts/16233319217)
ZIP SHA-256 independently verified:
`5195a8e13849f3f75a5a60f148699a08fedb770ee5e806b3b0ac32321a77c230`.

| Operation | Candidate | Original tokens | Effective tokens | Reduction | Without Lean |
| --- | --- | ---: | ---: | ---: | ---: |
| git ls-files | P1 | 136,310 | 135,406 | 0.66% | 2.09% |
| git ls-tree | P1 | 385,831 | 383,706 | 0.55% | 1.53% |
| git grep | P1 | 1,599,487 | 1,575,675 | 1.49% | 9.81% |
| git grep | P2 | 1,599,487 | 1,575,097 | 1.52% | 10.00% |

Disposition: **HOLD / below 40%**. A green round-trip test is not a compression
PASS. Large Lean and Vite observations refused at least one path/record in the
strict grammar, causing whole-observation passthrough. The admitted nonempty
search cohorts also underperform (e.g. ripgrep grep-test P2 36.26%, Flask 30.23%).
Do not discard refusals, remove fixtures or declare the remaining cohort accepted.

Freeze P3 (all three operations) and P4 (grep only) for the same 16 original
observations and hashes. P1/P2 code and historical results remain independently
comparable.

- P3: parse each native row with the existing strict recognizer. Any unrecognized
  row is emitted as an explicit opaque literal (O), with every original character
  retained; no semantic interpretation, guessed path or silent row removal.
  Reset framing state at opaque boundaries. Valid rows use consecutive directory
  and path grouping. Shared directory prefixes may use an S record specifying
  the exact number of preceding directory components to retain plus the suffix.
  Root transitions and empty suffixes are explicit.
- P4: P3 plus the exact-text dictionary from P2; count only typed matches,
  not opaque rows. No semantic similarity heuristic.
- Decoder independently restores each literal and typed row in its original
  order, and rejects malformed directory deltas. Add controls for mixed
  typed/opaque sequences, empty root and ancestor transitions, dictionary rows,
  malformed frames and exact inverse. Record opaque counts and whole-observation
  fallback separately. Require original hashes, zero reconstruction errors and
  all 48 candidate observations including P1/P2. This is an offline experiment
  only: production unknown-grammar behavior is unchanged.

Do not transfer gains to a different route or change the 40% floor. If a candidate
remains below the floor, retain the evidence and reconsider representation or
scope. The entire cohort remains in the denominator. Before any production
proposal, independently validate model utility and the native process contract.


## P3/P4 disposition and P5 follow-up

[Run 48197891974](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48197891974),
candidate `e16e56f179019dbd6a1d228618f519ee5d6b3de9`, completed all 48
candidate observations with zero capture/reconstruction errors.
[Artifact 16233264755](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48197891974/artifacts/16233264755)
SHA-256 independently verified:
`5e1a6012f7047deb6e8eb3cc03f9028eebac79e027b5cc49006b51fe919f8226`.

| Operation | Candidate | Original tokens | Effective tokens | Reduction | Without Lean |
| --- | --- | ---: | ---: | ---: | ---: |
| git ls-files | P3 | 136,310 | 70,992 | 47.92% | 40.58% |
| git ls-tree | P3 | 385,831 | 292,664 | 24.15% | 20.24% |
| git grep | P3 | 1,599,487 | 1,264,115 | 20.97% | 32.70% |
| git grep | P4 | 1,599,487 | 1,136,298 | 28.96% | 34.08% |

P3 ls-files reaches the numerical floor in this pilot, including the external-only
sensitivity; it does not reach the target and is not production-qualified.
P3 tree and P4 grep remain HOLD. The Lean and Vite paths include 64 and 7
opaque rows in their file/tree listings; the Lean broad search includes 32.
The mixed representation recovers all bytes without discarding these cases.
No declaration that opaque rows are semantically parsed.

P5 is a predeclared notation experiment for files/tree only: use the same P3
directory-delta and exact opaque-row grammar, but represent each ordinary filename
or tree record by a leading tab rather than the per-record "F " marker. Safe paths
exclude tabs and directory records keep explicit tags. A separate decoding branch
requires the tab and rejects malformed rows. This is a bounded syntax improvement,
not an extra product operation. Compare on identical original hashes; retain P1–P4
results and report P5 separately. All 56 candidate observations must be accounted for.
For grep/tree, separately report the token volume of all matched body or object-ID
fields, and unique typed fields as a diagnostic of remaining redundancy; these are
standalone field token counts, not a mathematical lower bound or product savings.
Do not drop source content or shorten unique object IDs to force a gate.


## P5 disposition: proceed to independent holdout; no product promotion

[Run 48198634741](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48198634741)
passed 56 candidate observations with zero capture/reconstruction errors.
Exact candidate `3a5a13d987d0085a2578253bf501c1a3c7d09bc5`.
[Artifact 16235690836](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48198634741/artifacts/16235690836)
independently verified SHA-256
`a9516f26f81f8df6c1df43d456d320d783416ad020ff3cf6d0ad69e7f1521322`.

| Operation | Candidate | Original tokens | Effective tokens | Reduction | Excluding Lean |
| --- | --- | ---: | ---: | ---: | ---: |
| git ls-files | P5 | 136,310 | 67,860 | 50.22% | 44.36% |
| git ls-tree | P5 | 385,831 | 284,383 | 26.29% | 22.55% |
| git grep | P4 (unchanged control) | 1,599,487 | 1,136,298 | 28.96% | 34.08% |

Field diagnostics from the same artifact:

| Operation | Typed field occurrences (standalone tokens) | Unique exact typed fields (standalone tokens) |
| --- | ---: | ---: |
| git grep, P4 | 1,174,512 | 934,052 |
| git ls-tree, P5 | 207,687 | 173,490 |

Unique field tokens are about 58.40% and 44.97% of native totals respectively,
before paths, line numbers, modes, framing and opaque rows. These are
standalone token counts, not mathematical bounds or evidence that a better
semantic representation is impossible. They explain why whole-line/path
factoring alone has limited headroom. Do not shorten full IDs or omit unique
source text merely to improve this number.

P5 ls-files: numerical floor reached on the development cohort; preferred
target missed. Next gate is independently pinned representative holdout and
native process-boundary feasibility, not more cosmetic notation changes.
P5 ls-tree and P4 grep: HOLD below floor. Consider different structural
representations only after an independently frozen utility contract. Retain
all negative evidence; these operations do not count as effective coverage.
