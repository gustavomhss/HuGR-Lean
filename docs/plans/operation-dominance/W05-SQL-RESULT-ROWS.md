# W05 — SQLite and DuckDB exact SQL result rows

Status: CONTRACT_FROZEN before capture. Isolated research branch stacked
on #239. Covers only successful, completed scalar-row JSON and CSV CLI
output, not SQL execution, command rewriting, schema discovery, database
credentials, remote services or streaming interception.

## Corpus

Linux ubuntu-24.04, Node 22.17.1, o200k_base @dqbd/tiktoken@1.0.22.
Use runner-provided sqlite3, recording observed binary SHA-256 and version
(no assertion of a pre-pinned SQLite binary); DuckDB CLI 1.3.2 official
linux amd64 gz, SHA-256
`6156fb4e80828f04f0dde5c33d343ba230fddae0c4bc8f376e3590d255ffb999`.
Only disposable local fixture databases, no extensions, remote I/O,
external data or secrets. Create synthetic inventory rows once per engine.
Execute exact read-only SELECTs in explicit JSON and CSV/header modes.

| Cohort | Rows | Disposition |
| --- | ---: | --- |
| tiny | 3 | control |
| repeated | 300 | eligible |
| varied | 180 | eligible |
| empty | 0 | control |
| invalid-column | n/a | nonzero control |

12 ordered scalar columns: record_id, warehouse, status, currency, sku,
quantity, amount_cents, note, serial, tag, event_day, enabled. Repeated
and varied populations use different category distributions, unique IDs,
large exact signed integers, integer cents, NULL, empty text, commas,
quotes, Unicode and embedded LF. Verify decoded JSON with Python exact
integers and CSV with csv.reader against independent fixture truth
(in CSV compare the chosen native null display, not typed database values).
Header order, every row and scalar value must match. Capture each producer
once through EOF; record argv, version, bytes, status, original stdout/stderr
SHA-256. Use local CLI flags for explicitly selected output format and
read-only mode; no changes to a caller's invocation. Twenty observations
(two engines x two formats x five scenarios), eight eligible; all nonzero
and small/empty control observations remain native.

## R1 candidate

Separate exact row codec for homogeneous ordered JSON scalar objects with
verified identical lexical row layout and separators, and strict CSV
with complete header, consistent record endings and exact raw cell lexemes.
No normalization of strings, numeric precision, quoting, row order, headers
or line endings. Preserve CSV null/empty display exactly, without inferring
database types. Reject duplicate fields, malformed/heterogeneous grammar,
over-limit sources and incomplete data. Bounds: 1 MiB source/view, <=512
data rows, <=32 columns, bounded lexical scans and incremental expansion.
Column alternatives: literal values, exact constant, local categorical
dictionary and indices, run lengths, canonical integer progression and
verified common prefix (original string lexemes must be reproduced).
For JSON use original scalar lexemes; for CSV represent raw cell lexemes
as JSON strings. Full readable schema/layout/column legends and original
byte count/digest are counted in actual tokenizer measurement. Independent
inverse must recover the exact source before any profitable replacement.
Compare actual token cost and bytes; native when not smaller or unsupported.
No opaque binary compression or omission of distinct values.

Report by engine/format/scenario, eligible/global weighted totals, native
fallbacks and combined stderr. Small/nonzero controls unchanged. 40% floor
and 70–90% target per eligible family and format. First controlled corpus
is development evidence only. Separate unseen holdout, task utility,
resource bounds and native installed-route proof remain required.
No production changes, dependencies, provider/model requests or merge.


## R1 completed — real CLI capture and exact recovery

[Run 48227354900](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48227354900)
passed at `cd1d0b8579b40b532ffa743a1b3c4f4ee33e829b`. The production
source and dependency guard passed. Observed SQLite 3.45.1 binary
SHA-256 `09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573`;
DuckDB 1.3.2 binary SHA-256
`0edfa6da2e39bb26610ec1d1932b66f13dbff9752d0f2af355b0b80379c844c0`.
The native producer and independent Python data oracle passed in all
20 observations. All read-only queries retained the original database
hash. Eight eligible views were reduced and recovered byte for byte;
12 tiny/empty/nonzero observations remained native. Fourteen explicit
precision/layout/bounds/corruption controls passed.

[Artifact 16247764982](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48227354900/artifacts/16247764982),
ZIP SHA-256 independently checked:
`289628966f5f5f2d8af4ef2fd8dc7f9c202ff0dc8c0d21b11d5c4d31d6a577dc`.
Local ZIP inspection reconciled all 20 stdout/stderr byte lengths and
SHA-256 pairs, all eight reduced view hashes, exact original/recovered
digest receipts and the 12 native effective token counts. The actual
inverse and source-data oracle executed in CI.

| Cohort | Original tokens | Effective tokens | Reduction |
| --- | ---: | ---: | ---: |
| JSON repeated | 49,954 | 3,006 | 93.98% |
| JSON varied | 30,624 | 6,022 | 80.34% |
| CSV repeated | 32,540 | 2,958 | 90.91% |
| CSV varied | 19,972 | 6,195 | 68.98% |
| All JSON eligible | 80,578 | 9,028 | 88.80% |
| All CSV eligible | 52,512 | 9,153 | 82.57% |
| All eligible | 133,090 | 18,181 | 86.34% |
| All including controls | 133,966 | 19,057 | 85.77% |

Combined stdout/stderr global reduction: 85.68%. SQLite eligible
86.31%; DuckDB eligible 86.37%. Varied CSV per-engine: SQLite 68.78%,
DuckDB 69.19%. Both clear the minimum but neither reaches 70%.
The source rows are synthetic controlled data; repeated categories and
integer progressions are intentionally present. Do not generalize these
results to arbitrary database queries, production usage or competitive
superiority. Exploratory R1 encode durations on eight eligible reports
were 18.85–55.36 ms, not a p95 or installed-runtime guarantee.

Disposition: strong offline development result, no candidate promotion
yet. Freeze R1 before a distinct native holdout. Vary cardinality, row
order, field count and numeric/string distributions; include a less
compressible cohort in the denominator. Reuse the observed exact SQLite
binary identity or explicitly account for runner version drift. Evaluate
the full column view's task utility, resource bounds and native process
admission separately. No registry, CLI, dependency, merge or release change.
