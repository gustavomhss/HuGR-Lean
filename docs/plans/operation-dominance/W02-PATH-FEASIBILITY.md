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
