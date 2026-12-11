# W05 GraphQL — verified publication result

## Disposition and evaluated source

**Implementation regression, paired installed correctness and fresh bounded native controls PASS. Empty-store p95 improves 13.87% against the same-run batch-four control. Growing-store p95 is 0.82% higher and still misses 10 ms. Both holdout floors remain below 70%. Production qualification remains HOLD.**

Evaluated source and first compiling commit: [`48b45e7be59794eec0b4a650a4ff69732e36543a`](https://github.com/gustavomhss/HuGR-Lean/commit/48b45e7be59794eec0b4a650a4ff69732e36543a). Frozen control: `723eb0e73fb862d0890f335f26d8837402b095aa`. Common package base: `ff7cb68c7c93f34333799517f0421d96b6913ece`.

One prospective Linux [CI run, 48847631453](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48847631453), completed. All implementation and measurement steps passed. The independent final engineering gate failed for the growing-store latency and the two holdout floors; artifact upload succeeded. No rerun, source correction or changed acceptance criterion was used. This result record and the [protocol](W05-GRAPHQL-VERIFIED.md) execution pointer are subsequent documentation only.

## Change and preservation boundary

`RawStore.putVerified(text)` publishes and reads the actual new disk record inside one existing lock lifecycle. It applies the unchanged expiry predicate and compares exact JavaScript strings before planned unexpired eviction. The ID becomes observable only after lock cleanup succeeds. This removes the second root/owner/lock lifecycle formerly used by `get`; it does not remove another historical scan, because there was only one.

The old `put` action is factored without changing its behavior, and `get`, the reader, the batch-four scan, ownership, permissions, capacity and recovery machinery are unchanged. No cache is hoisted into the persistent benchmark worker. The installed disposable GraphQL overlay replaces only the old `put`/`get` block with `putVerified`, retaining admission, complete bodies, query, native route and fallback behavior.

A verification failure preserves prior unexpired eviction victims, while a complete new record may remain. Earlier expired cleanup is not rolled back. A later eviction or lock-cleanup failure may reject after old records were removed. These outcomes, including aggregate errors, are documented in the [raw manual](../../../src/raw/MANUAL.md#verified-publication).

## Regression and mutation evidence

- **130/130 raw and plugin tests PASS**, zero failures or skips: the prior 114 plus 16 new verified-publication cases.
- **14/14 architecture and documentation regression tests PASS**, zero failures or skips. Typecheck, structure, architecture, documentation, source preflight and all three builds passed.
- The focused cases cover actual disk corruption/missing records, exact strings including lone surrogates, expiry boundaries, blocking contenders, read/close/cleanup errors, expired-record removal failure, and a real child killed while verification is pending.
- Disabling only the verification block in an isolated copy made the named real-text-corruption witness fail with `ERR_ASSERTION` and `Missing expected rejection`: exactly one failed test, exit 1, no signal or loader error. The actual candidate source hash remained unchanged.
- Preflight confirmed exact normalization of the recovery overlay and unchanged native control bodies. The historical scan workflow's job steps remain intact; only its automatic push trigger was removed when this replacement workflow landed.

## Same-run paired latency

The primary rows include **all 176 admitted calls per arm and scenario**, across eight rounds. Quantiles use nearest rank; no observations were removed. Empty store means the RawStore is emptied before each call, with the worker and imports already initialized.

| Scenario | Arm | p50 | p95 | Maximum | Samples at least 10 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Empty store | Batch-four control | 6.447214 ms | 9.202594 ms | 23.456118 ms | 4 |
| Empty store | Verified publication | 5.682353 ms | 7.926248 ms | 16.266112 ms | 4 |
| Growing store | Batch-four control | 27.955015 ms | 39.154817 ms | 45.651550 ms | 163 |
| Growing store | Verified publication | 27.288323 ms | 39.475089 ms | 43.639832 ms | 156 |

Empty-store p50 decreases **11.8634%**, p95 decreases **13.8694%**, and the candidate is faster in **149/176 pairs**. Median paired difference is **-0.883200 ms**. It wins 72/88 baseline-first and 77/88 candidate-first admitted pairs.

Growing-store p50 decreases **2.3849%**, but p95 **increases 0.817963%**. The candidate is faster in **109/176 pairs**, with median paired difference **-0.917838 ms**; order-specific wins are 51/88 and 58/88. This experiment does not demonstrate a growing-store tail-latency improvement. Both stores reach **176 records / 9,074,840 serialized bytes**.

**Both empty-store arms already satisfy p95 <10 ms in this run.** The previous scan run used reported AMD EPYC/Azure hardware; this run reports Intel Xeon/AWS hardware. The earlier empty-store p95 is not the control for this comparison, and crossing 10 ms between runs cannot be attributed solely to this patch. The growing-store requirement still fails, so the combined latency gate fails.

## Paired correctness and token floors

The experiment completed **608 matched pairs / 1,216 actual reducer calls**, preserving all 38 cases: 24 originally eligible, 22 admitted, 14 native controls and both laboratory refusals. It produced **704 distinct actual CLI recoveries**, all exact byte matches, and **512 exact native refusals**, with no refusal record created. All admitted bodies match the pinned historical bodies. Full record histories, serialized occupancy and absence of lock residue agree with each call and recall.

All four workers exit zero without a signal or stderr. Every case goes first in either arm four times per scenario; admitted first order is balanced 88/88. Only one measured reducer call is active at a time. The 152 trailing pure diagnostics are separate and are not subtracted from installed timings. Each arm passes **616 grouped evidence checks**.

Actual complete visible outputs, including fresh recall footers, are counted with the pinned tokenizer in CI. These ranges span all 16 scenario/round decisions per original eligible cohort in the candidate arm.

| Cohort | Native tokens | Actual output tokens | Reduction range | Passing decisions |
| --- | ---: | ---: | ---: | ---: |
| Development compact | 31,854 | 7,702–7,714 | 75.7833–75.8209% | 16/16 |
| Development pretty | 51,480 | 7,700–7,711 | 85.0214–85.0427% | 16/16 |
| Holdout compact | 33,154 | 14,265–14,277 | 56.9373–56.9735% | 0/16 |
| Holdout pretty | 53,548 | 19,323–19,333 | 63.8959–63.9146% | 0/16 |
| V3 compact | 26,646 | 7,294–7,309 | 72.5700–72.6263% | 16/16 |
| V3 pretty | 42,568 | 7,290–7,303 | 82.8439–82.8745% | 16/16 |

Both arms fail **32/96** decisions, exclusively the two holdout cohorts. Every gate is recomputed using the exact integer inequality `after * 10 <= before * 3`. Aggregate savings cannot replace the cohort floors, and footer variation is not a codec improvement.

The [prospective holdout investigation](W05-GRAPHQL-VERIFIED.md#holdout-feasibility-under-the-unchanged-contract) remains applicable: the compact laboratory refusal leaves only 1,677 tokens for all three admitted complete views. Opaque custom-scalar defaults would change the semantic guarantee, so the frozen refusal and admission policy were retained.

## Fresh bounded native qualification

All **67 foreground controls** and **eight lifecycle controls** passed against the changed installed recovery path. They used **102 + 12 requests** to a local HTTPS fixture and actual native curl/PTY execution. All 38 foreground cases were replayed. This is fresh evidence for the current candidate, not a transfer of the old unchanged-store qualification.

The checks cover original argument/environment/descriptor receipts, complete admitted bodies and real installed recalls, exact refusal/failure output, truncated responses, SIGINT/SIGTERM before body, SIGTERM after a separately observed prefix, an ambiguous storage lock, and signals after native reaping while the wrapper remains alive. The lock witness returned the complete original source with exit zero in 1,038.232444 ms after send, within its frozen 700–4,000 ms bound. These witnessed process cases do not qualify arbitrary producer hard kill, consumer closure or late descendants.

The native replay independently retains both failing holdout cohorts:

| Native replay cohort | Native tokens | Visible tokens | Reduction | 70% floor |
| --- | ---: | ---: | ---: | --- |
| Development compact | 31,854 | 7,707 | 75.805236% | PASS |
| Development pretty | 51,480 | 7,707 | 85.029138% | PASS |
| Holdout compact | 33,154 | 14,268 | 56.964469% | FAIL |
| Holdout pretty | 53,548 | 19,323 | 63.914619% | FAIL |
| V3 compact | 26,646 | 7,294 | 72.626285% | PASS |
| V3 pretty | 42,568 | 7,303 | 82.843920% | PASS |

## Actual installation and independent audit

Both lanes actually pack/install the same common package SHA-256 `073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717` and exact historical nine-file GraphQL overlay. That historical proof is explicitly a **base-stage proof**. Both lanes then receive the batch-four control RawStore, and the candidate receives its compiled RawStore, declaration and new recovery overlay.

Complete compiled inventories differ exactly at `raw/index.js` and `raw/index.d.ts`. Complete final installed inventories differ exactly at `dist/raw/index.js`, `dist/raw/index.d.ts` and `dist/cli/w05-graphql-composition-overlay.mjs`. The other historical overlay paths remain unchanged. Final inventory digests are checked after the paired, foreground and lifecycle studies; both native proofs equal the paired proof exactly. Each installed inventory contains 402 files; each compiled inventory contains 266 files. This does not qualify a newly packed release tarball.

An independent paired reviewer checked all persisted original/output/recall/record bytes, both record-set histories, the full schedule, worker receipts, source/proof bindings, cohort arithmetic and paired statistics. All three audit scripts passed on their first execution without checker or evidence changes. A separate native reviewer passed 3,146 assertions, including the 39 persisted visible outputs, 16 exact native refusals, 23 pinned bodies and 23 native recall receipts. Root independently recomputed the primary quantiles, cohort sums and final decisions and checked the CI logs.

The audit scope is explicit: native recall bytes and several native-control/lifecycle outputs are retained as hashes and fresh in-run byte assertions, not full files for a second offline replay. Installed filesystem trees are not archived; their complete-inventory digest/delta receipts and in-run assertions were cross-checked, not independently rehashed offline. Token arithmetic was independently recomputed, but local `o200k_base` re-tokenization was not performed. The paired artifact does contain full recall bytes for all 704 paired recoveries.

## Immutable evidence

Workflow job: `150204274844`. Artifact: **`16555643814`**, `dominance-w05-graphql-verified-48b45e7be59794eec0b4a650a4ff69732e36543a`, **10,219,155 bytes / 2,687 entries**. The downloaded ZIP matches GitHub's advertised digest.

| Evidence | SHA-256 |
| --- | --- |
| Artifact ZIP | `e0871226fb401ebf958aec7d3b0c4ca04f7eb5204826ebdde7707b199354c6da` |
| Paired report | `59c1f13ed291e8b923c8b3b5ed88a9f2ef95ad25202748bbec11eb535afedfac` |
| Qualification | `adf01f7dfead79620caff3374f264273c445e26825e336db3b5ddcf584f9988a` |
| Installation proof | `86e0bdab9efab624af5c8ebb7901c215d7e80279b4679da6d58cb1f58fbef8d5` |
| Pair schedule | `b06b59dfdbc9361f47268eda95c727d43e2712393f56e776f74e60cb6432c324` |
| Mutation report | `4d74c161368e156af068a36a056a11ef2191903f552b8ee075c1e4fb3626c048` |
| Foreground report | `30d2ea557c5495539497a3a148e50de33401a8c24d82358ee0634bb334ee7da8` |
| Lifecycle report | `31457a09336406081f957326717ea1ede81d7223f79e274bee11c310fb574806` |
| Preflight | `589aeb3e3455f1f0533a86ac8be9966dfcd952eefb100c8099f0f31d2f025c1b` |
| RawStore source | `fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4` |
| Compiled RawStore | `dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b` |
| Final recovery overlay | `48b32b3381ac448864287574170f084d4e4b2ba68f949d604724396714fd581c` |

## Limits and remaining work

The runner reports Ubuntu 24.04, Node v22.17.1, Linux x64 `7.0.0-1018-aws`, Intel Xeon 6975P-C, four logical CPUs and 16,464,269,312 bytes of memory. Repeated cases share process history and filesystem caches. This is one run, not a cold-cache or universal performance claim, and 176 repeated admitted calls do not represent 176 independent schemas.

The clock includes the actual installed reducer, real storage and readback. It excludes producer/capture, imports/decode, IPC, external inventories, CLI recalls and tokenization. No causal storage-stage decomposition, complete native-process or full post-capture latency is claimed. There were zero provider/model calls; the 114 native requests went only to the local fixture.

The remaining blockers are growing-store p95, both original holdout floors, current-display model utility and production/release integration. The fresh native evidence is bounded to the exercised HTTPS GET foreground PTY route; the original archived POST transport and broader process/stream contract remain separate. Return this implementation and result for lead review under the repository instructions. Keep PR #245 draft; no merge or release was performed.
