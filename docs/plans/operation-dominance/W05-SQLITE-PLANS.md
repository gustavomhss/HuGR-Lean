# W05 — SQLite query-plan feasibility

Status: CONTRACT_FROZEN before first capture. This is a separate operation packet within W05, not a replacement for the failed SQL result-row cohort. No runtime or package changes.

## Result-row checkpoint

R5 [48235671381](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48235671381): 108/108 replay observations, 17 controls, zero errors; 425,970 effective / 1,084,158 native eligible tokens (60.71%), versus R3 424,754 (60.82%). R5 REJECT_NO_GAIN, R4 also rejected. Independent identifiers remain FAIL_FLOOR (R3 5.92% across eight observations). R5 literal-array pressure diagnostic: 185,640 / 224,308 native tokens (82.76%) for long high-cardinality columns in that cohort; not an entropy bound or exemption. Preserve all receipts. R3 remains reference research, not native admission or shipped coverage. Model utility and task-specific verified recovery views remain separately gated.

## Plan packet

Pin SQLite 3.45.1, binary SHA-256 as in the previous holdout. Use a disposable local database with three indexed synthetic tables, local SELECTs only and explicit read-only CLI. EXPLAIN does not execute the SELECT; use literal `.explain off` to capture tabular output as JSON and CSV. Official format references: [query plan](https://www.sqlite.org/eqp.html), [bytecode](https://www.sqlite.org/opcode.html); do not infer opcode semantics from a different SQLite version.

Freeze 32 planned observations (8 queries x 2 operations x 2 formats). Six eligible query families: join/aggregation, window report, recursive CTE, six-way UNION report, correlated subqueries, DISTINCT/materialized CTE. A simple indexed lookup and invalid-column failure are predeclared native controls (8 observations). All six eligible query families count even when the plan is small, unsupported, too large or unprofitable. No recapture to improve a number. Each capture occurs once; JSON and CSV are separately planned native formats. Full ordered bytecode includes addr/opcode/p1–p5/comment. Query-plan nodes include id,parent,auxiliary integer,detail. Independently parse native CSV and JSON in Python; verify address progression, opcode presence, tree identity and acyclic parents, JSON/CSV row parity, original database hash, status and diagnostics. Retain exact raw bytes and canonical fact hashes. Format drift fails capture rather than redefining the cohort.

Reuse R3 frozen at 83a66f163a8968edacc7898fac749b55d0ecd062 unchanged. Count complete selected view, original and stderr with pinned o200k_base; verify byte-exact inverse and report reduction per operation, format and cohort. Fail CI on correctness or capture errors; numerical FAIL_FLOOR (<40%) and minimum/target are distinct. Do not aggregate tree and bytecode to claim either qualifies. No new activation, model/provider call, production registration, release or merge. First selection study only; independent holdout/native route and model utility remain required.
