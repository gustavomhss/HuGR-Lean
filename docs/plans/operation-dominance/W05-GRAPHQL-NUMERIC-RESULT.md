# W05 GraphQL — numeric coverage result

## Disposition: coverage gates pass; overall qualification stays on hold

**The explicit canonical numeric custom-scalar subset passes semantics, installed recovery, the targeted native controls and all six original 70% complete-output gates.** The two previously failing holdout cohorts now pass. The measured source is retained as a research candidate; this result does not activate GraphQL in the published package.

Evaluated commit: [`18420f6eef7b05e0e2dcedb413d806ea015ff90e`](https://github.com/gustavomhss/HuGR-Lean/commit/18420f6eef7b05e0e2dcedb413d806ea015ff90e). [Prospective protocol](https://github.com/gustavomhss/HuGR-Lean/blob/18420f6eef7b05e0e2dcedb413d806ea015ff90e/docs/plans/operation-dominance/W05-GRAPHQL-NUMERIC.md). [Linux run 48889639767](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48889639767), job **150352503183**, attempt **1**. The first prospective run completed successfully, without a source correction or rerun.

Typecheck, structure, 14 architecture/documentation checks, frozen-source proof, all three builds, semantic qualification, the isolated mutation, actual installation/native qualification and the persisted-byte audit passed. The final machine-readable disposition is `NUMERIC_COVERAGE_GATES_PASS_OVERALL_HOLD`.

## Complete visible outputs and unchanged denominators

The same **38 original source cases**, **24 originally eligible observations** and **six cohorts of four eligible observations** are retained. All original source hashes, byte lengths and native-token counts match. No case was dropped or reclassified to obtain a passing denominator.

Every count below is measured from the complete persisted CLI output, including its actual fresh recovery ID, original-length line and SHA-256 footer. Tokenization uses pinned `@dqbd/tiktoken@1.0.22` / `o200k_base`. The unchanged integer gate is `after * 10 <= before * 3`.

| Cohort | Original native tokens | Old-policy visible tokens | Numeric visible tokens | Old reduction | Numeric reduction | 70% gate |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Development compact | 31,854 | 7,710 | 7,706 | 75.7958% | 75.8084% | PASS |
| Development pretty | 51,480 | 7,698 | 7,712 | 85.0466% | 85.0194% | PASS |
| Holdout compact | 33,154 | 14,272 | 8,041 | 56.9524% | 75.7465% | PASS |
| Holdout pretty | 53,548 | 19,329 | 8,040 | 63.9034% | 84.9854% | PASS |
| V3 compact | 26,646 | 7,300 | 7,302 | 72.6038% | 72.5963% | PASS |
| V3 pretty | 42,568 | 7,294 | 7,294 | 82.8651% | 82.8651% | PASS |

The old-policy arm fails exactly the two holdout gates in this same run. All six candidate gates pass independently; the aggregate is not used to hide a failed cohort. Across these 24 eligible observations, native output totals **239,250 tokens**, the old-policy arm **63,603**, and the numeric arm **46,095**, a descriptive weighted reduction of **80.7335%**. This corpus result does not measure total agent-context use, model quality or arbitrary future schemas.

Including the 14 deliberately native control observations, the entire 38-case fixture totals **297,687 native tokens / 104,532 candidate visible tokens**, or **64.8853%** reduction. Those controls remain in the artifact and unchanged; the prospectively frozen 70% gates apply to the six eligible cohorts above. An 80.7335% claim must therefore retain its eligible-corpus scope.

The 22 previously admitted display bodies remain byte-identical. Small differences in their complete-output totals come from the independently generated recovery footer IDs. The only changed admissions are:

| Original holdout case | Source bytes | Old-policy/native tokens | Numeric full-output tokens | Numeric body tokens |
| --- | ---: | ---: | ---: | ---: |
| `laboratory-compact` | 32,892 | 8,269 | 2,044 | 1,965 |
| `laboratory-pretty` | 68,221 | 13,327 | 2,040 | 1,965 |

Both numeric bodies have SHA-256 `e5d3106941d40dfc405be7813e9811bbf0da949f12efe784e3d914411b321ff2`. The gate uses the full-output column, not the body-only number.

## What changed and what the semantic evidence proves

The old policy refused the laboratory schemas because a nested application `Decimal` default contains numbers. The new subset admits finite numeric leaves only when `String(Number(token)) === token`, under the existing bounded parser and declared input structure. The literal string is preserved. This does not assert arbitrary-precision arithmetic or arbitrary custom-scalar support.

The original defaults validator is recovered byte-for-byte by removing one marked numeric branch. The guard's sole normalized difference is its validator import. The wrapper retains the immutable existing standard manifest, renderer, inverse and compact codec. Built-in scalar checks, unknown shapes, nullability, list/input structure, ordering, required/defaulted fields and OneOf rules remain in force.

All **178 semantic controls** pass:

- **105 historical controls**, with one explicit policy change: the formerly unsupported `LocalDecimal = 1.25` witness must now pass exact source and display reintrospection. All other historical control logic remains unchanged.
- **31 numeric/context controls** covering canonical numbers, unsupported spellings and constants, declared lists and nested inputs.
- **42 original mutations** replayed with the numeric custom default retained, including positive supported witnesses so that an unrelated refusal cannot conceal a structural defect.

All **32 hash-bound original invalid admissions** remain refused. These witnesses are included in the historical controls, not added to the 178 count. All 24 candidate corpus admissions pass the unchanged source/display oracles and exact compact fact inversion.

The pinned oracle is **GraphQL.js 16.11.0**. It rebuilds a client schema and checks exact reintrospection of the source and display. That supports preservation of the supplied printed introspection facts; it does not prove a remote server's custom coercion, resolver execution or arbitrary runtime-value acceptance.

The isolated preservation mutation deletes only the numeric canonical-equality condition. The unmodified control passes its one witness; the mutant fails that same witness with the intended `ERR_ASSERTION: Missing expected exception`, exit 1 and no signal. Source hashes before and after are identical. Loader/parser failure is not counted as mutation detection.

## Executed native and recovery evidence

The installed study passes **62 controls / 114 actual loopback HTTPS requests**. Its 38 original paired cases produce **76 persisted full views**, **46 distinct actual CLI recoveries** (22 old-policy plus 24 numeric) and **30 exact full-source refusals** (16 old-policy plus 14 numeric). Every persisted recall equals its corresponding original source byte-for-byte. All 14 original native-control cases retain their source in both lanes.

The additional controls exercise laboratory redirection, piping, descriptor changes, unsupported/noncanonical defaults, changed standard descriptions, the existing non-introspection routes, HTTP failure, truncation, before-body and post-native signals, ambiguous storage-lock fallback, and disable behavior. Wrong-query and duplicate-query cases prove parity with the unchanged existing generic JSON route; their outputs are not represented as exact-original GraphQL passthrough.

Truncation retains exit **18** and identical **16,446-byte** native/candidate output. Before-body SIGINT/SIGTERM retain **130/143** and matching output. Prefix SIGTERM retains **143** and identical **15,371-byte** output. Both post-native signal controls record native-reaped/wrapper-alive witnesses, retain **130/143**, and terminate the tested children. Ambiguous-lock fallback returns the original **32,892 bytes** with exit zero; disabling the candidate also returns the original source.

These are actual foreground PTY/HTTPS GET controls on one Linux installation. The run does not replay every historical native control, qualify original POST transport, or establish every process/stream boundary. Individual lifecycle durations in receipts are not a new latency benchmark.

## Installation boundary and independently checkable bytes

Both lanes use the same package tarball SHA-256 `073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717`, package base `ff7cb68c7c93f34333799517f0421d96b6913ece`, frozen historical GraphQL overlay and verified RawStore from `2a0d1b6648cd1f349827177f2febccacbfe6e104`.

The built runtime inventories are identical: **266 files**. Installed inventories contain **402 old-policy files / 405 candidate files**, differing only at three added numeric modules and one projection-import substitution. The old pinned module remains present. RawStore source SHA-256 is `fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4` in both lanes; installed RawStore SHA-256 is `dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b`. Both final installation inventory digests match their initial values.

The separate persisted-byte audit re-tokenizes all 76 complete views, binds every actual footer to its original source and recall ID, compares all 46 recall files and 30 refusals, checks all 114 request-output files, and recomputes all six integer gates. Source/report/manifest digests and mutation TAP files are bound to the evaluated commit.

After CI, a read-only semantic/provenance review independently reproduced all 178 controls and compared **1,395,537 source bytes across all 38 cases** against the earlier frozen artifact. It confirmed the same eligibility and denominators, all 24 exact inverses, all 22 unchanged old bodies, only the two intended admission changes, and the intended mutation failure. That local review used Node 24; rejected-input diagnostic wording was not substituted for acceptance or failure-phase evidence from CI's Node 22.

A separate read-only output review independently re-encoded all 76 complete views with the pinned tokenizer, compared every extracted byte with the original ZIP, and reproduced all six denominators, gate budgets and visible-token totals. It verified all 46 distinct recall files, all 30 exact refusals and all 114 persisted request outputs. The 24 candidate bodies total **44,264 tokens**, while their actual complete views total **46,095**; the measured gate includes that **1,831-token** difference. Neither post-CI review reran native execution or modified the evidence.

A third read-only review reconciled the executed native receipts, signal/exit/argv pairs, fixture process identities, disable transitions, module/import hashes and unchanged RawStore against the committed source. Its archive comparison also passed. The review confirmed native/candidate output equality even where curl's truncation diagnostic is interleaved with the source; no contiguous-prefix assumption replaces the actual bytes.

The artifact includes source bodies, displayed bodies, complete CLI views, complete CLI recall bytes, request outputs, reports and mutation logs. It does not archive the disposable installed trees, raw-record JSON files or redirected target files. Their in-run assertions and persisted inventory/digest receipts are not relabeled as an independent offline reinstall, raw-record replay or fresh redirect execution.

## Immutable evidence

Artifact **16575154717**, name `dominance-w05-graphql-numeric-18420f6eef7b05e0e2dcedb413d806ea015ff90e`: **945,756 ZIP bytes / 305 entries**. SHA-256 **`c6676c0bbd53d864d34c89ac03cc14873b4d09daaa00ae95107101e0e1b1c625`**. The downloaded ZIP agrees with GitHub's artifact digest; its size and extraction paths were verified. The complete original ZIP is retained with the session's evidence.

| Evidence path | SHA-256 |
| --- | --- |
| `qualification.json` | `949a25b796b7f4b373a93b2c662a14ae3b7fa8961536926c4a3d54a03b485356` |
| `semantic/report.json` | `180ca4d001342217d2aca8e185af6d0df9bab5e2a8f363013004273a4237bb7e` |
| `semantic/manifest.json` | `bbe15b563e9fd099940e669427a347e488fc5727509236f50e9a9149d7d50a3e` |
| `native/report.json` | `9af72a35f13cdad4cc7e985051f1b08ba98c48d6f7b7ee6d9891f054e80235f3` |
| `mutation/report.json` | `2a30ac48de5c95876f4db2382a4e3721aeca93cd9801eda9d24378b27703006a` |

Environment: Ubuntu 24.04, Node **v22.17.1**, Linux. Dependency versions, original source artifacts and oracle blocks remain pinned in the prospective protocol and semantic manifest. Provider/model calls: **0**.

## Remaining work and review status

The token-floor and canonical numeric coverage blockers are closed for this frozen corpus and exercised route. The unchanged **p95 <10 ms** target remains open: the previous sized-read run measured verified-control p95 **13.529007 ms fresh / 47.363285 ms growing**. Those are historical measurements, not remeasured numeric-candidate latency. The rejected reader and the separately documented dictionary/storage diagnostics are not installed in this candidate.

Current-display model utility, original POST transport, broader native boundaries, and production/release integration remain open. Keep [PR #245](https://github.com/gustavomhss/HuGR-Lean/pull/245) draft for lead review under `AGENTS.md`; no merge or release. The result-documentation commit does not change the evaluated code and is not presented as a separate CI execution.
