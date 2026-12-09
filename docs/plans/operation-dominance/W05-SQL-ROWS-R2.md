# W05 R2 — exact cross-column and integer feasibility

Status: CONTRACT_FROZEN before replay. The initial and first holdout
are development data now. R1 remains immutable. R2 retains exact
homogeneous scalar JSON and strict CSV layout and source SHA-256.

New column representations:
- I: CSV unquoted canonical integer field lexemes carried as integers,
  not inferred database types. D: base+exact integer offsets. M: exact
  signed magnitudes plus explicit sign bits. G: finite consecutive
  arithmetic runs. All use BigInt, 24-digit limits and exact source
  spelling; no float rounding or precision loss.
- B: bounded exact lexical relation to an earlier column. A fixed
  UTF-16 substring offset/length, prefix, literal suffix column and
  optional explicit match mask and unmatched cells. No transformation
  of opaque identifiers or inferred hash/numeric relationship.
  Every selected string must exactly match its original lexical JSON.
  Candidate search samples a bounded set of pairs, maximum substring
  length 256, minimum 8; require at least four and 20% matching rows.
  Nonmatches remain explicit. Decoder prohibits forward references
  and nested derived relations. Cumulative 4 MiB cell expansion and
  1 MiB original source limit retained. Planning substring budget
  8 Mi logical units, 50,000 tokenizer calls / 32 MiB tokenizer input.
  These are research bounds, not installed CPU/RSS guarantees.

Use actual token costs for individual choices and the complete view;
native fallback on refusal or no token/byte savings. No R1 historical
per-case winner selection. Replay all 48 original observations from
artifacts 16247764982 and 16247534974, including all 28 controls.
Verify original hashes, prior receipts, exact inverse and precision.
Test independent B relation with mixed matching/nonmatching rows,
forward-reference, mask, wrong offsets and exact signed integer
controls. Retain all negative evidence. Floor 40%, target 70–90%;
report every cohort and format separately. High-cardinality fixture
contains correlated identifiers; do not imply this compression applies
to independent random hashes. Another independent cohort required
after R2 selection. No new production source, dependencies, registry,
native admission, model calls, release or merge.
