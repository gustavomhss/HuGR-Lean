# W05 — independent R2 scalar-row qualification

Status: CONTRACT_FROZEN before capture. Frozen R1 at
cd1d0b8579b40b532ffa743a1b3c4f4ee33e829b and R2 at
fc158456431c25b44ef291979dcb6329e2cf52fc. Neither codec changes in this
packet. Use the same previously verified SQLite 3.45.1 and DuckDB 1.3.2
binary hashes and pinned o200k_base tokenizer. Local synthetic metering
and billing records, not real customer data. Setup local databases only.
Measured SELECTs are read-only, one invocation per observation. Preserve
all rows, original ordering, exact scalar lexemes, raw CSV cells and both
streams. Confirm database hashes unchanged and compare to an independent
Python exact-integer/CSV oracle.

| Scenario | Rows | Columns | Disposition |
| --- | ---: | ---: | --- |
| batches | 320 | 16 | eligible |
| mixed-links | 231 | 12 | eligible |
| independent | 144 | 7 | eligible |
| tiny | 3 | 7 | control |
| empty | 0 | 7 | control |
| over-row-limit | 513 | 7 | control |
| invalid-column | n/a | n/a | nonzero control |

Batches use realistic repeated labels, finite blocks and signed meter
readings in a new ordering. Mixed-links contains some exact lexical
relationships and variable suffixes, shuffled rows, intermittent
missing values and independently generated nonsequential fields.
Independent contains four separate domain-separated SHA-256 synthetic
identifiers per row, independent signed large integers, and unique
nonsequential row IDs. Never derive an identifier from a digest seed or
store a pseudorandom generator in a view. This cohort has no deliberately
shared identifier payloads and is included in all eligible denominators.
Test Unicode and aliases with spaces/quotes/comma, CRLF within text,
NULL versus empty, integers beyond JS safe range and exact row ordering.
All shapes differ from the earlier development datasets.

28 native captures, 56 arm observations, 24 eligible arm observations
and 32 native control arm observations. Compare each frozen arm separately
on every original source; no best-per-observation policy. Every refusal
contributes zero saving. Count complete visible views with actual tokens,
validate exact inverse and source digests, and record timing as exploratory.
Report per format and scenario (including independent identifiers) and
global/eligible/combined streams. Floor 40%, target 70–90%. Record a
numeric miss even when exact preservation passes. No post-hoc exclusion.
Independent identifiers may be intrinsically incompressible; a general
guarantee of 70% exact compression would be false. No opaque encoding,
lossy substitution or hidden external retrieval to manufacture savings.
No source registration, external model call, package change, merge or release.


## Independent result — preservation PASS, general efficiency target FAIL

[Run 48229631315](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48229631315)
passed at `a2cea3eb13f1199b133b170900b12a351001ab70`. The frozen codec,
source and binary gates passed. 28 native captures, 56 arm observations
and 19 explicit controls; zero capture/scoring errors. Each arm reduced
ten eligible outputs, kept two eligible independent CSV outputs native
and retained all sixteen predeclared controls. No measured query changed
its local database hash.

[Artifact 16249817790](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48229631315/artifacts/16249817790)
ZIP SHA-256 independently verified:
`6677e1bd4a7c520ebf66f51f3ce40e6dd14ace2b1d5d203a0eeee18bc8dc88bb`.
Local ZIP inspection checked all 28 original stdout/stderr byte lengths
and SHA-256 pairs, all 20 reduced-view hashes and original/recovered
digest receipts, and unchanged token counts for 36 native observations.
CI performed actual fixture comparisons, inverse execution and tokenization.

| Cohort | Native | R1 effective | R2 effective | R1 saving | R2 saving |
| --- | ---: | ---: | ---: | ---: | ---: |
| Batches JSON | 73,800 | 8,772 | 2,862 | 88.11% | 96.12% |
| Batches CSV | 44,130 | 6,202 | 2,834 | 85.95% | 93.58% |
| Mixed-links JSON | 78,132 | 53,140 | 29,474 | 31.99% | 62.28% |
| Mixed-links CSV | 60,446 | 54,142 | 29,420 | 10.43% | 51.33% |
| Independent JSON | 57,478 | 49,874 | 50,066 | 13.23% | 12.90% |
| Independent CSV | 50,350 | 50,350 | 50,350 | 0.00% | 0.00% |
| All eligible | 364,336 | 222,480 | 165,006 | 38.94% | 54.71% |
| All incl. controls | 471,384 | 329,528 | 272,054 | 30.09% | 42.29% |

R2 combined stdout/stderr global saving: 42.27%. R2 eligible JSON
60.65%, CSV 46.68%. Both engines show the same qualitative result.
Batches exceed the target; mixed-links pass the minimum but miss target;
independent JSON fails minimum and independent CSV has no profitable
representation. R2's independent JSON regression versus R1 is 192 tokens.
The eligible corpus stays intact; no reclassification or replacement
with per-observation historical winners. Exploratory median encoding
times R1/R2 64.76/89.27 ms across twelve eligible observations per arm;
R2 observed range 51.29–127.49 ms. Not installed p95 or CPU/RSS proof.

Disposition: R2 generalizes strong repeated-row and exact lexical-relation
savings, but fails the predeclared universal numerical gate. Preserve
it as an offline candidate, not qualified general SQL coverage. The
independent identifiers contain genuinely distinct payloads; do not
attempt to manufacture an exact compression target by omitting them,
recoding them opaquely, relying on generation seeds, or changing the
denominator. The next useful codec work is projection-order-independent
exact relations and lower overhead on genuinely compressible columns;
further entropy-heavy optimization is not a production promotion gate.
Any narrower deployment claim needs a prospective independently
qualified admission policy and unchanged-output evidence outside it,
with all global denominators reported. Native process/utility/resource
qualification, dependency decision and lead review remain outstanding.
No product files changed, no registration, merge, release or model calls.
