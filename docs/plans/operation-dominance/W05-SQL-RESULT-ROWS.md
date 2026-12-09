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
