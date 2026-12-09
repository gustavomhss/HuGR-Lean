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
