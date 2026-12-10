# W05 R3 — projection-independent exact relation planning

Status: CONTRACT_FROZEN before replay. R1/R2 and all previous evidence
remain immutable. All three existing datasets are development data for R3.
Source donor: internal MIT R2, scripts/dominance/w05-r2-sql-rows-codec.mjs
at fc158456431c25b44ef291979dcb6329e2cf52fc, blob
afdfa30de9ec3eeca22a00820e0419f9b6e93120. Keep exact lexical parsers,
scalar formats, layout, digest and existing bounded inverse rules.

R3 adds an explicit permutation of original column indices, only for
serialization and recovery order, never for native SELECT order. Build
ordinary column candidates first, then consider exact pairwise relations
in both directions. Score individual representations with the pinned
local tokenizer; select profitable directed edges deterministically,
at most one dependency per target and no cycles. Emit a stable
topological order. B references are zero-based earlier serialized
column positions. Decoder validates the complete permutation and restores
each column to its original position before reconstructing rows.

Add Y, an exact many-to-one categorical relation: enumerate the
distinct source-column raw cell lexemes by first occurrence; retain
one target raw cell per source value if the relationship holds in
every row. Require 2–128 unique source values and at least four repeated
rows. Encode the mapping with an ordinary column representation; no
nested dependency. No hashing or guessing target values. Add A, exact
integer base plus positive gcd stride times explicit signed offsets,
only canonical integers, BigInt, <=24 digits. No rounding or inference
of SQL types. Preserve literal fallback. Shorten repetitive legend text
only while explicitly describing every mode and original layout.

Keep 1 MiB source/view, 512 rows, 32 columns, 4 MiB cumulative expanded
cell lexemes, 50,000 tokenizer calls, 32 MiB tokenizer input and
8 Mi logical substring search work. At most one candidate per pair,
bounded existing R2 search. Charge pairwise categorical and graph
planning work with a separate 2 Mi logical unit ceiling. Unsupported
or unprofitable results remain native. No selecting R1/R2 historical
winners per input. R3 is a separately measured arm.

Replay all 76 original observations (20 initial, 28 first holdout,
28 independent R2 holdout), including the original 44 controls, using
archived hashes and exact R2 receipts. Verify original byte recovery,
unchanged controls, actual complete-view token costs; independent
reverse-projection, categorical relation, integer stride, invalid
permutation and forward/cycle references controls. Record per cohort,
format, engine, and global/eligible counts. Keep independent identifier
failures in denominator, do not invent their values. Floor 40%, target
70–90%; green preservation is not numeric qualification. No producer
reruns, product files, native admission, dependency, model/provider
calls, merge or release. New independent validation is separate.
