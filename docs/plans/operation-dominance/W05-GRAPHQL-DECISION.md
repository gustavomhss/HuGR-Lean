# W05 GraphQL — engineering disposition and handoff

**Disposition: HOLD for native promotion; retain qualified offline fact-preservation evidence.** Source candidate fdcdf3514c559d34b2f413b8e22bf55711f51a1e; PR #245, stacked on #239 at 32bbcc5776e3f3764d12ee0beeea7a09b2cb5d7c. Research-only scope; not merged, released, installed, or an additional feature ledger entry.

## Immutable evidence

| Gate | Evidence | Disposition |
| --- | --- | --- |
| Initial GraphQL.js SDL feasibility | [48644884752](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48644884752), 83,334 -> 19,750 eligible tokens (76.30%) | Offline PASS |
| Independent holdout | [48645641107](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48645641107), 86,702 -> 20,651 (76.18%), 40 operation validation probes | Offline PASS |
| Actual model usage, original V2 display | [48646928583](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48646928583), 16/16 completed, USD 0, 56/56 native vs 55/56 compact facts/operations, 119,392 -> 41,884 actual total tokens (64.92%) | FIRST_SCREEN_HOLD |
| Independent discrepancy audit | [48654358094](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48654358094), all original grades reproduced; wrong runtime type selection on an uncovered union member | Regression confirmed; historical HOLD unchanged |
| Dependency-free direct projection vs GraphQL.js reconstruction | [48662668875](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48662668875), 30 observations, 16 reduced, 22 integrity controls, zero errors | Offline PASS |
| Independent inverse, exact query and raw readback | [48664969921](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48664969921), 30 observations, all 16 eligible, all 14 native controls, 27 controls, zero errors | Offline PASS |
| Post-capture latency and local recovery | [48667503412](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48667503412), 480 observations (256 eligible), 3 failure controls, zero errors | Measurement PASS; latency target missed |

Latest independent inverse: eligible 170,036 -> 39,760 tokens (76.62%; 130,276 saved); compact 65,008 -> 19,890 (69.40%); pretty 105,028 -> 19,870 (81.08%). All four predeclared development/holdout layout cohorts pass the 40% floor; compact cohorts narrowly miss the preferred 70% threshold. Include every native control: 228,473 -> 98,197 tokens (57.02%). The two size scenarios differ by generated recovery ID tokenization only at this precision. These are local output-token measurements, not full-task savings. Inverse evidence artifact 16463308801, SHA-256 d8f7cfe313a5f172bc6377c5867193d24b5d7df1570e3e5992accafed78135ca. Direct evidence artifact 16463392479, SHA-256 6ebeabac9b910c8b2e7283d5eed38246ec80745ed9d1971a549521950b3a415f.

The independent latency study on hosted Ubuntu 24.04, Linux x64, AMD EPYC 9V74, four logical CPUs, Node 22.17.1, observed eligible p95 in milliseconds:

| Stage | Fresh store | Growing store |
| --- | ---: | ---: |
| Projection and inverse proof | 3.99 | 3.23 |
| Put | 10.25 | 15.74 |
| Get | 1.61 | 1.48 |
| Digest/footer assembly | 0.26 | 0.22 |
| Total post-capture | 14.37 | 19.38 |

Stage quantiles are not additive. Total includes exact UTF-8, query binding, projection/inverse, digest/footer, verified local store and readback. Token counting is separate. No native capture or delivery timing. Both scenarios missed the <10 ms target; the measured persistence tail, not the renderer, dominates. Artifact 16465002649, SHA-256 081e604c74e0a7efe56d52128e9b54f7892b1dc319613cda071024bc4f2e8d5e. Do not weaken verified recovery, change shared RawStore or optimize the renderer on the basis of this measurement. Coordinate any shared persistence improvement separately, with existing locking, bounds, TTL, atomic publication and failure preservation retained.

## Native contract review at the pinned source

The actual capture experiment ran a local HTTP POST with piped stdin (`--data-binary @-`), once per synthetic observation. It does not establish native terminal admission. The existing [curl terminal profile](../../../src/cli/curl-json.ts) recognizes only three arguments, literal `-q -fsS` and one HTTPS URL, with further restrictions. It returns the generic JSON reference view; the [CLI manual](../../../src/cli/MANUAL.md#http-json-terminal-view) explicitly does not promise a curl-specific byte-exact recovery command. No existing GraphQL POST or query-bound recovery route is established.

The [native process contract](../../NATIVE-PROCESS-CONTRACT.md) and [generic shell qualification](../GH-GENERIC-CAPTURE-CANDIDATE.md) qualify only their exact scope. GH-specific explicit Bash socket capture with null stdin is not authority for the fixture's piped request body, and generic capture ownership does not prove an arbitrary consumer is a model. A recognized schema body alone does not prove the actual query; a caller-supplied matching string in the research function is also not native evidence of what curl executed. Do not rewrite argv, read/consume/replay stdin to recognize a request, broaden the existing curl gate, infer consumer identity, add a harness-specific hook, or repurpose GH-only recall routing. The [actual recall dispatcher](../../../src/cli/index.ts) currently supports plain raw IDs and the GH namespace, not the research `graphql-introspection:` receipt. Keep all unknown/incomplete/unsupported routes native. These are blockers, not requests to bypass controls.

The direct renderer and inverse remain in `scripts/dominance/`. Exact reconstruction proves source facts for the closed grammar, not complete schema validity for arbitrary inputs. Existing CLI/core/profile/RawStore interfaces, architecture and dependency boundaries are untouched. All evidence is synthetic, locally generated and bounded; no live external GraphQL target is needed or authorized.

## Remaining promotion gates (lead-owned)

1. Freeze the precise native command and qualified output destination before implementation; only an owner-approved existing capture boundary with preserved argv/environment/cwd/descriptors/status/signals, complete stdout and genuine query identity can be considered. Prove exact installed recovery using an existing supported receipt contract, with unknown routes, failures, redirections/pipes and storage/consumer failures preserved. No new capture mechanism.
2. Obtain independent review of closed grammar completeness, bounds and admissible input validity. The offline inverse proves equality, not a general GraphQL validation implementation. Keep the unchanged GraphQL.js oracle independent and outside runtime.
3. Qualify utility of the actual direct SDL display on a genuinely new frozen synthetic corpus and complete tasks, with explicit authorization before new model calls. Account for all actual prompt/completion, retries, recall and corrections, and require no material paired regression. Preserve the previous HOLD, do not rerun the same matrix for a lucky PASS.
4. Address shared recovery overhead in its own authorized lane if worthwhile; measure installed incremental overhead by predeclared size class, including controls and tail latency. Preserve all atomicity/recovery checks. No GraphQL-specific storage bypass.
5. Obtain the existing architecture, installed native, regression, documentation and lead review gates before promotion. Keep #236 published ledger, #237 integration, #239 foundation and #243 SQLite scope unchanged. No merge/release.

This handoff closes the current offline research iteration. Further productive work requires one of those distinct gates, not more replays of the same passing corpus. Lead review requested on PR #245; keep draft and HOLD.
