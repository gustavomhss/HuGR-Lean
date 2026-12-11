# W05 GraphQL — literal-body POST result

## Decision

**The declared literal-body HTTPS POST route, complete-output token gates and exact recovery PASS. Overall W05 remains HOLD.** The original HTTP POST with `--data-binary @-` remains exact native passthrough; this result does not qualify its GraphQL compaction.

Evaluated source: **`bca809927f8465e9e9bee9d438072df8ce1299d6`**. The [first prospective Linux run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48896529889), attempt **1**, completed successfully. Job **150376365129** passes the source freeze, repository checks, builds, parser controls, installed/native execution and independent persisted-byte audit. There was no correction or favorable-result rerun.

The [prospective protocol](W05-GRAPHQL-POST-LITERAL.md) was published with the evaluated source. This result-documentation commit changes no evaluated implementation and is not a separate CI execution. Numeric semantic qualification from `18420f6eef7b05e0e2dcedb413d806ea015ff90e` is reused under exact source and input hashes; its 178 controls are not counted as newly executed tests.

## Admitted route and resulting behavior

The candidate recognizes exactly nine actual argv entries after curl: `-q`, `-fsS`, `--request`, `POST`, `--header`, `Content-Type: application/json`, `--data-raw`, the canonical sole-member JSON object containing the frozen introspection query, and a canonical HTTPS address. Recognition reads argv only. The existing foreground terminal boundary still decides whether capture is admitted.

The original query, numeric projection and verified recovery block remain unchanged. All 38 archived response sources are replayed through that actual POST command in both disposable installations. The numeric-only baseline supports none of these POST reductions and retains all 38 full sources. The new candidate admits the same 24 eligible numeric bodies and retains the original 14 native controls. Existing GET selection and generic GET behavior remain intact.

Unsupported POST shapes remain outside this exact route. The recorded original HTTP invocation supplies its request through piped stdin using `--data-binary @-`, with separate nonterminal output channels. It is exercised separately and retained unchanged. No stdin read, request-file inspection, command rewrite, synthetic GET, additional request or broker/harness modification was introduced to admit it.

## Complete-output token gates

Pinned `@dqbd/tiktoken@1.0.22` with `o200k_base` re-encodes the saved complete outputs, including each actual fresh recovery footer. Each of the original six eligible cohorts still contains four observations. The fixed integer gate is `after * 10 <= before * 3`.

| Cohort | Native / baseline tokens | Candidate tokens | Integer 70% budget | Reduction | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| Development compact | 31,854 | 7,709 | 9,556 | 75.7990% | PASS |
| Development pretty | 51,480 | 7,708 | 15,444 | 85.0272% | PASS |
| Holdout compact | 33,154 | 8,054 | 9,946 | 75.7073% | PASS |
| Holdout pretty | 53,548 | 8,045 | 16,064 | 84.9761% | PASS |
| V3 compact | 26,646 | 7,301 | 7,993 | 72.6000% | PASS |
| V3 pretty | 42,568 | 7,294 | 12,770 | 82.8651% | PASS |

The **24 eligible observations total 239,250 → 46,111 tokens, a reduction of 80.7269%**. Including the 14 deliberately native controls, the **entire 38-case fixture totals 297,687 → 104,548 tokens, a reduction of 64.8799%**. Neither aggregate replaces the six original eligible-cohort gates. Small differences from the prior numeric GET totals reflect actual newly generated footer IDs; this route extension does not change the rendered numeric bodies.

The 24 candidate bodies alone total **44,264 tokens**. Their complete visible outputs total **46,111**, an incremental **1,847 tokens** included in the measured gates. No body-only number substitutes for a complete-output result.

## Executed controls and persisted evidence

The new pure parser suite passes **56 controls**, including instrumented zero filesystem/process/network/stdin I/O during recognition and refusal. An isolated mutation deletes only canonical JSON equality: the unchanged module passes its one witness, while the mutant fails with the intended `ERR_ASSERTION: duplicate query members must be rejected`, exit 1 and no signal. The original six bound module hashes are identical before and after the probe. A loader or syntax failure is not substituted for the intended assertion.

Installed execution passes the prospectively fixed **65 native controls / 119 actual loopback requests**, with zero reported errors or missed cohorts:

| Evidence group | Executed / retained result |
| --- | --- |
| Original paired POST corpus | 38 cases / 76 complete visible outputs |
| Accepted candidate POST | 24 actual CLI recalls, each equal to its source byte-for-byte |
| Exact archive refusals | 52: all 38 baseline outputs and 14 candidate controls |
| Existing admitted GET | Two additional actual CLI recalls, one from each installation |
| Existing generic GET | One paired wrong-query control with identical 4,368-token visible output |
| Original HTTP stdin POST | Five paired controls / ten actual requests; complete source, separate stderr and statuses preserved |
| Request archive | All 119 received request bodies, captured stdout and separate stderr records hash-checked |
| Total actual CLI recovery | 26 distinct recall files: 24 POST and two GET |

Every request binds the server-observed method, target, content type and received body to the observed executable, argv digest, cwd, selected harmless environment, descriptors and fixture process identities. The archive's 76 POST requests use the literal canonical body, status zero and HTTP 200. The baseline has no compression wrapper for them; the accepted candidate route uses the existing foreground wrapper. One invocation corresponds to one received request.

For PTY execution, the saved output is the combined terminal stream and the separate stderr file is empty. The original piped-stdin controls retain independently captured stdout and stderr channels. These different channel boundaries are preserved in the evidence.

The five original stdin pairs cover both laboratory layouts, a partial GraphQL response, a protocol-error response and HTTP 503. Each pair preserves its full source bytes and request-body digest with no capture wrapper and three distinct nonterminal descriptors. The first four retain exit zero and empty stderr. The HTTP 503 pair retains exit **22**, the complete response body and matching separate stderr. These are passthrough witnesses, not successful GraphQL reductions.

Additional controls cover unsupported query bodies, duplicate query keys, noncanonical JSON, extra variables, redirection/pipes and descriptor changes, HTTP failure, truncation, observed idle flush, signals, ambiguous-lock fallback and final disable. The ordinary GET numeric projection remains unchanged; its two actual complete outputs contain different fresh recovery IDs but the same projected body. Wrong-query GET parity is the existing generic JSON route and is not labeled exact-source passthrough.

Truncation retains exit **18** and identical **16,446-byte** output. Before-body SIGINT/SIGTERM retain **130/143** and matching output. SIGTERM after an observed prefix retains **143** and identical **15,371-byte** output. Both post-native signal controls witness the native child already reaped while the wrapper remains alive, retain **130/143**, and confirm child termination. The ambiguous-lock control returns the full **32,892-byte** source with exit zero. The idle control observes the source prefix before completion; disabling the candidate returns native output. These individual lifecycle observations do not constitute a latency distribution or p95 qualification.

## Source reuse and installed boundary

The source freeze confirms no tracked production source, existing test, package dependency or historical W05 implementation change. The six new POST modules, audit, workflow and protocol are additive research material. The separate rejected scan-validation prototype is not installed in either POST lane.

All **64 files / 1,709,811 bytes** under the archived `semantic/` directory are byte-identical to the numeric input artifact. Its report retains evaluated candidate `18420f6eef7b05e0e2dcedb413d806ea015ff90e`; new POST reports identify `bca809927f8465e9e9bee9d438072df8ce1299d6`. The two copied numeric input reports also retain their original hashes. The reused **178 controls = 105 historical + 31 numeric + 42 original mutations** establish numeric semantics from the prior execution, with `historicalControlsRerun: false` recorded explicitly.

Both installations retain package tarball SHA-256 `073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717`, package base `ff7cb68c7c93f34333799517f0421d96b6913ece`, verified control `2a0d1b6648cd1f349827177f2febccacbfe6e104` and the qualified numeric projection. The 266-file current runtime build equals the verified control build.

The baseline contains **405 installed files**, digest `d84833748bc7411b825daa1d2f9d3d055e2df0a04d1cdc1082a5ad8dcf9c71e3`. The candidate contains **407 files**, digest `96d7abf6367fd1824de95be42462bbe0931999807d69be638e4d1d09b2c64a45`. Only these three installed paths differ:

- `dist/cli/curl-json.js`: compose the POST selector with the preserved existing selector.
- `dist/cli/w05-graphql-post-overlay.mjs`: add the POST recovery composition.
- `dist/profiles/w05-graphql-post-projection.mjs`: add the exact argv/body recognition and reuse the numeric projection.

Both final inventory digests equal their initial values. Installed RawStore SHA-256 remains `dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b`; the old pinned module, numeric projection and recovery block remain unchanged. The persisted-byte audit checks all reports, bodies, visible outputs, actual recall files, request-body bindings and original integer gates.

The archive contains original sources, semantic bodies, complete visible output, actual CLI recall bytes, received request bodies, stdout/stderr records, reports and mutation TAP logs. It does not contain the disposable installation trees, raw-record JSON files or redirected target files. Their in-run assertions and inventory receipts are not independent offline reinstall, raw-record replay or fresh redirect evidence. This qualification concerns the exercised Linux foreground route and targeted native boundaries; `fullNativeQualified` remains false.

After CI, an independent read-only output review compared every extracted file with the original ZIP, re-encoded all 76 complete corpus views with the pinned tokenizer, and reproduced the six gates and both aggregates. It checked all 38 sources, 26 distinct-ID actual recalls, 52 full-source archive retentions, 119 sets of request/body/output records, GET parity and all five original stdin pairs. No mismatch or new producer request was observed.

A separate author provenance review compared all 64 reused semantic files, both copied input reports, all 14 frozen source modules and six new study modules with their committed identities. It reconstructed the original/mutated parser, import-relocated modules, generated test source and witness hashes without executing them; all matched the saved mutation report and TAP files. It is explicitly an author review, not a second independent implementation review.

A second independent read-only review reconciled the native/lifecycle receipts with every archived request/output file and the committed harness, checked the 405-to-407 installation proof and selector/module hashes, and confirmed the five original stdin pairs and signal/exit preservation. No blocking discrepancy was found. Exact argv, selected environment, process ancestry, descriptor state and termination observations remain reviewed in-run `/proc` assertions: their digests and receipts are archived, but the original live `/proc` snapshots are not. The local output recount used Node v24.24.0 with the pinned tokenizer; neither post-CI review reran native execution or a benchmark.

## Immutable evidence

Artifact **16581860201**, name `dominance-w05-graphql-post-bca809927f8465e9e9bee9d438072df8ce1299d6`: **1,033,307 ZIP bytes / 533 files**, containing **8,371,234 uncompressed bytes**. ZIP SHA-256 **`a66bd149ef551475f5362c94d5dbfb3a90878ffcd1f3c707016401f48bd2e9e3`** matches GitHub's artifact digest. Downloaded size, unique paths and extraction boundaries were checked; the complete original ZIP is retained.

| Evidence path | SHA-256 |
| --- | --- |
| `qualification.json` | `1c434b0c822355be2518135260753d8c476d537bbc6acdc180a4eccc7ed31ec0` |
| `native/report.json` | `765a9f6e039249231d0472f5824b4223502ea0d1ed48b4d8e56c2a55fd597014` |
| `controls/report.json` | `a9e7d7e2b8804c6a8b4a2a2b1fa4194ca345d2ff09f9a56bf699b331e522dd5f` |
| `controls/mutation-report.json` | `d07fadb42b426955393a4fc8b8a85e63d1e8c3f7e7e483dfb3c5106a4c521dda` |
| Reused `semantic/report.json` | `180ca4d001342217d2aca8e185af6d0df9bab5e2a8f363013004273a4237bb7e` |
| Reused `semantic/manifest.json` | `bbe15b563e9fd099940e669427a347e488fc5727509236f50e9a9149d7d50a3e` |
| Published persisted-byte auditor source | `5a696055bc0b5098e22024d684b267c6a672c5331a916f6cea3b6aa153c43929` |

Environment: **Ubuntu 24.04 / Node v22.17.1**. Typecheck, structure, 14 architecture/documentation checks and all three builds pass. Provider/model calls: **0**. The run does not benchmark storage performance or a new release tarball.

## Remaining work and review status

The exact literal-body POST route is qualified within this experiment. Original piped-stdin POST compaction, current-display model utility, broader native boundaries and production/release integration remain open. The unchanged **p95 <10 ms** target is not met by any new evidence in this run.

The contemporaneous [full-byte scan validation study](W05-RAW-SCAN-VALIDATION.md) is a preserved negative result. Its three local CPU pairs yield median **14.545062 → 13.258188 ms**, two wins out of three and a ratio of **0.911525**. It fails the predeclared requirement of three wins and a median at most two-thirds of baseline. No full-list/native measurement, timing-guided adjustment, rerun or RawStore adoption follows. The timings are local Node v24.24.0 CPU observations, not this CI's p95 or an impossibility bound.

Keep [PR #245](https://github.com/gustavomhss/HuGR-Lean/pull/245) draft for lead review under `AGENTS.md`; no merge or release. `literalPostQualified` and `originalStdinPostPassthroughQualified` are true; `originalPostRouteQualified`, `latencyQualified`, `utilityQualified` and `productionQualified` remain false.
