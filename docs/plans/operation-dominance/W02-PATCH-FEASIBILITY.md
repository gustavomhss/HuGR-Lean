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
