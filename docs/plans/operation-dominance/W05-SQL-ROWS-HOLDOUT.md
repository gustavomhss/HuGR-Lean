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
