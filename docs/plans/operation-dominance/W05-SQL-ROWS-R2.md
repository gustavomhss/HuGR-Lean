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


## R2 completed development replay

[Run 48228745966](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48228745966)
passed at `fc158456431c25b44ef291979dcb6329e2cf52fc`. R1 source and
capture/scoring code remained frozen; R1 archived views were reproduced
exactly. No producer reruns. R2: all 48 observations, 20 exact reduced
views, 28 native observations (including eight nonzero controls),
14 explicit controls and zero errors. [Artifact 16249501701](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48228745966/artifacts/16249501701),
ZIP SHA-256 independently verified:
`98a55510d35cb6e24aaf51497b4584a57eb83d14b7d4875b9530b4948e7eccfe`.
Local inspection reconciled all 48 source stdout/stderr digests with
the original archives, all 20 reduced-view digests and exact original/
recovered hash receipts, and all 28 native token counts. Actual
encoding, inverse execution and tokenizer measurement ran in CI.

| Cohort | Original tokens | R1 effective | R2 effective | R2 reduction |
| --- | ---: | ---: | ---: | ---: |
| Initial repeated JSON | 49,954 | 3,006 | 3,200 | 93.59% |
| Initial repeated CSV | 32,540 | 2,958 | 3,152 | 90.31% |
| Initial varied JSON | 30,624 | 6,022 | 4,856 | 84.14% |
| Initial varied CSV | 19,972 | 6,195 | 4,845 | 75.74% |
| Grouped JSON | 68,866 | 8,816 | 2,550 | 96.30% |
| Grouped CSV | 40,287 | 6,105 | 2,509 | 93.77% |
| Mixed JSON | 52,028 | 22,362 | 18,682 | 64.09% |
| Mixed CSV | 34,198 | 23,472 | 18,630 | 45.52% |
| Correlated high-cardinality JSON | 54,976 | 46,458 | 19,502 | 64.53% |
| Correlated high-cardinality CSV | 47,656 | 46,726 | 19,438 | 59.21% |
| Initial eligible | 133,090 | 18,181 | 16,053 | 87.94% |
| Former holdout eligible | 298,011 | 153,939 | 81,311 | 72.72% |
| All eligible | 431,101 | 172,120 | 97,364 | 77.42% |
| All incl. controls | 515,631 | 256,650 | 181,894 | 64.72% |

Every eligible replay case now passes the 40% floor (lowest individual
case: DuckDB mixed CSV, 45.44%). Initial repeated views regress
slightly from R1, and mixed/high-cardinality shapes remain below
70%. Former-holdout CSV aggregate 66.78%, also below target.
The high-cardinality improvement is due to exact correlations among
existing source columns, not generic compression of independent random
identifiers. R2 is a development candidate, not a second independent
holdout. All original views remain available; no historical winner
selection. Exploratory R2 encoder timings across 20 accepted cases:
46.18–119.78 ms, median 95.62 ms (not p95 or installed-route overhead).
The new representation introduces bounded substring planning and
additional inverse complexity; independent resource, utility and native
qualification remain open. A further unseen cohort with genuinely
independent identifiers is needed before promotion. No production source,
dependency, runtime registration, merge or release change.
