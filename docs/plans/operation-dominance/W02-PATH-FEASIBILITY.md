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
