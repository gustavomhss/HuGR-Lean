# W05 — independent scalar-row holdout

Status: CONTRACT_FROZEN before capture. R1 codec at
cd1d0b8579b40b532ffa743a1b3c4f4ee33e829b remains unchanged.
New synthetic logistics workloads, not customer data or external databases.
Use the previous exact DuckDB 1.3.2 and SQLite 3.45.1 binary identities;
fail the version gate if runner SQLite drifts. Same pinned o200k_base.
Local disposable database; setup only writes synthetic data, all measured
queries are read-only SELECTs. Verify database bytes unchanged. No provider,
credentials, extension downloads, remote data or native runtime integration.

| Scenario | Rows | Projected columns | Order | Disposition |
| --- | ---: | ---: | --- | --- |
| grouped | 336 | 16 | zone then sequence descending | eligible |
| mixed | 257 | 12 | deterministic shuffled rank | eligible |
| high-cardinality | 160 | 7 | deterministic shuffled rank | eligible |
| tiny | 2 | 7 | shuffled | control |
| empty | 0 | 7 | shuffled | control |
| over-row-limit | 513 | 7 | shuffled | control |
| invalid-column | n/a | n/a | n/a | nonzero control |

Different projections, aliases containing spaces/Unicode/comma/quotes,
row orders, exact signed integers beyond JS precision, NULL, empty,
escaped quotes, LF/CRLF within text and independently generated
nonsequential identifiers. Grouped data has repeated categories and
bounded runs; mixed data has intermittent repeats and many distinct
numeric/text cells; high-cardinality includes unique SHA-256-derived
synthetic identifiers and signed values. This last cohort is eligible,
not excluded for low compression. Truth from fixture rows sorted by the
same explicit order, but no codec assumptions in the oracle. Preserve
native lexical representation of every scalar and CSV field; compare
Python exact integers and CSV values to truth. All 28 original stdout/
stderr/status receipts (two engines x two formats x seven scenarios).
12 eligible, 16 controls. Every fallback contributes native tokens.
R1 may refuse unsupported layouts and >512 rows. No codec changes,
no per-case cherry-picking. Four controls per engine/format remain native.
All visible definitions/headers counted. Report per scenario, engine,
format, global and combined streams. Floor 40%, target 70–90% for eligible
cohorts; a green preservation CI alone does not waive numerical misses.
Record actual latency (exploratory, not p95). No production registration,
dependency, model calls, merge or release. New controlled data is not an
external independent reviewer or a proof of production frequency.


## Initial capture attempt — fixture transport correction

Run [48227983774](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48227983774)
at `eaa563c10e95c19021dc26ec035a2263ef25ef4c` retained all 28 captures but
failed 12 independent fixture comparisons. Both CLI setup input paths
normalized embedded CRLF in SQL string literals to LF before storing the
fixture values. The untouched Python truth still required CRLF. Verified
the discrepancy in the archived native JSON and original manifest.
[Artifact 16248920588](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48227983774/artifacts/16248920588)
ZIP SHA-256 independently checked:
`d67ed5fe19a6abeb856f30feed771b31706e59d58eafbd15c779e4a02ac39b1e`.
The incomplete scoring report is not a qualified overall result. The
four high-cardinality cases that did pass their capture oracles measured
15.49% JSON and 1.95% CSV reduction (both below floor); preserve this
negative evidence.

Correct only setup transport: express CR and LF using native char()/chr()
integer literals, rather than embedding physical CRLF in the SQL script.
No change to fixture data, row counts, order, measured query, or frozen R1
encoder/decoder. Rerun the exact planned corpus; require original truth
and database hash checks for every case. No silent normalization or
removal of failed cases. The original failed artifact remains retained.


## Corrected frozen R1 holdout — completed

[Run 48228199637](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48228199637)
passed at `a4bccd913a545ea9e61973b4c4dda9a68c6dd0dd`. Both binary pins,
frozen R1 source, exact original fixture truth (including embedded CRLF),
and read-only database hash gates passed. All 28 observations, 14 explicit
controls, zero capture/scoring errors. 12 eligible reduced views and 16
unchanged controls. [Artifact 16247534974](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48228199637/artifacts/16247534974),
ZIP SHA-256 independently checked:
`1cdd8c494df399e377bff539ca1e0646e11113300e9b85957b6eb03922f88c00`.
Local ZIP inspection reconciled all 28 stdout/stderr lengths and hashes,
12 reduced-view hashes and original/recovered digests, and 16 unchanged
effective token counts. Actual fixture and decoder execution ran in CI.

| Cohort | Original | Effective | Reduction |
| --- | ---: | ---: | ---: |
| Grouped JSON | 68,866 | 8,816 | 87.20% |
| Grouped CSV | 40,287 | 6,105 | 84.85% |
| Mixed JSON | 52,028 | 22,362 | 57.02% |
| Mixed CSV | 34,198 | 23,472 | 31.36% |
| High-cardinality JSON | 54,976 | 46,458 | 15.49% |
| High-cardinality CSV | 47,656 | 46,726 | 1.95% |
| All eligible | 298,011 | 153,939 | 48.34% |
| Global incl. controls | 381,665 | 237,593 | 37.75% |

Global combined stdout/stderr 37.73%. Eligible JSON 55.86%, CSV 37.53%.
Grouped passes target; mixed JSON passes minimum, mixed CSV and both
high-cardinality formats fail even the minimum. Do not exclude these
eligible cohorts after seeing results. The earlier 86.34% development
aggregate does not generalize to this distribution. The over-row-limit
controls contribute their native volume to global accounting.

Inspection of actual archived views: repeated large numeric prefixes and
signed magnitudes remain explicit. The high-cardinality synthetic fixture
has real lexical correlations: long manifest values recur in other columns
with exact affixes or slices. These are not independent random values.
Generic bounded, exact cross-column string relations and integer deltas
can exploit such structure without claiming arbitrary entropy reduction.
The holdout becomes development data for any further optimization.
No runtime registration, release or merge.
