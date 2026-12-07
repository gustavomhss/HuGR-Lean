# Native Pod JSON integration: installed qualification

**The native qualification passed on all four Linux client/shell combinations.** [Run 47886581837](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47886581837), attempt 1, tested candidate [`0a2c4eb5e5d9be69389097a0a51b3cec33666ea9`](https://github.com/gustavomhss/HuGR-Lean/commit/0a2c4eb5e5d9be69389097a0a51b3cec33666ea9), tree `7f6602c5bab3aae85b4990a68ff42217f9ae50c0`. This qualifies the bounded installed routes below. It does not authorize merge, tagging or release, or change the historical K3 result.

**The complete Linux verification also passed on this exact candidate:** [run 47886602804](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47886602804), job `146865249763`, attempt 1. The preflight passed 32/32 controls; the main suite passed **2,264/2,264**, with zero failures or skips, in 350,546.1255 ms. Offline benchmark suites passed 61 + 10 + 18 tests. Installed kubectl, Docker, Bun, ESLint, TypeScript, Vite/Vitest, package and provenance checks passed. Every step in the Linux check job completed successfully. Its separate native OpenCode Docker job was skipped; the pod-specific OpenCode evidence is in the native matrix above. The Linux package has the same size and SHA-256 as all four native jobs. [Machine-readable result](kubectl-native-summary-2026-12-07.json) records the run, artifact and audit identities.

## Decision and unchanged representation

The user [accepted the observed 67–76% reduction range, conditional on accuracy](https://github.com/gustavomhss/HuGR-Lean/blob/0a2c4eb5e5d9be69389097a0a51b3cec33666ea9/docs/benchmark/kubectl-pods-native-acceptance-2026-12-07.json), and authorized integration without further renderer tuning. The [r2 report](https://github.com/gustavomhss/HuGR-Lean/blob/0a2c4eb5e5d9be69389097a0a51b3cec33666ea9/docs/benchmark/kubectl-pods-json-v2-k3-r2-results-2026-12-07.md) retains **10/10 fully correct reduced-view answers, 10/10 native-JSON answers and 10/10 correct Warning-only abstentions**. The abstentions do not diagnose current readiness. These are fixed observations with five fresh responses per case and arm, not universal accuracy.

The measured range was 67.1187–76.3310%. The original **K3 timing decision remains NOT_PASSED**: cart's adjusted median was 6.09% slower, although dispatch was 22.91% faster. Neither campaign was reopened, retried or regraded for integration. This qualification made zero external model requests.

All 17 source hashes in the [historical freeze](https://github.com/gustavomhss/HuGR-Lean/blob/0a2c4eb5e5d9be69389097a0a51b3cec33666ea9/docs/benchmark/kubectl-pods-json-v2-k3-freeze.json) match, including the view, codecs, recovery decoder and parser dependencies. The surrounding production tree changes for integration; the measured representation does not. The installed package is **310,566 bytes**, SHA-256 `a5db31be72c1f3870417dbc80da75c154c4afea65a471b3862a5d947284b02d7`. Every job binds that package, source commit and workflow commit to the same candidate.

## Matrix and evidence scope

The [protocol](https://github.com/gustavomhss/HuGR-Lean/blob/0a2c4eb5e5d9be69389097a0a51b3cec33666ea9/docs/benchmark/kubectl-native-protocol-2026-12-07.md) separates deterministic producer replay, real pinned kubectl against a controlled loopback API, and real OpenCode transport. The API serves hash-verified prior r2 objects; it is not a new cluster capture or holdout.

| Client / shell | Offline controls | Replay terminal / stream pairs | Real-client terminal / stream pairs | OpenCode transport | Original artifact |
| --- | ---: | ---: | ---: | --- | --- |
| v1.32.2 / Bash | 32/32 | 27 / 26 | 11 / 6 | cart + dispatch pass | [16090690432](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47886581837/artifacts/16090690432) |
| v1.32.2 / Zsh | 32/32 | 27 / 26 | 11 / 6 | Not run | [16090400918](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47886581837/artifacts/16090400918) |
| v1.37.0 / Bash | 32/32 | 27 / 26 | 11 / 6 | cart + dispatch pass | [16090352022](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47886581837/artifacts/16090352022) |
| v1.37.0 / Zsh | 32/32 | 27 / 26 | 11 / 6 | Not run | [16089863177](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47886581837/artifacts/16089863177) |

This is **32 controls repeated in four environments**, not 128 unique controls. Every job also completed typecheck, build, packing and clean installation. Each isolated replay HOME and real-client HOME has one activation; the host reuses the latter. Compiler identity, generated static ELF hashes, effective startup-file copies and observed activated environment are retained. “One activation” does not mean one shared HOME for the entire matrix.

## Scoped K1, K2 and K4 outcomes

**K1 — qualified for the exercised forms and boundaries.** Both real clients exercised explicit namespace, selector and JSON output; `pods`, `pod` and `po`; attached flags, quoting and supported flag order. At the blocked PodList request, `/proc` receipts identify the actual executable, hash, argv and process generation. This is a live producer snapshot, not a trace of every transient exec.

Every real-client before/after pair has an equal multiset of four GET records, including discovery, query and recorded non-secret headers, with multiplicity preserved and cold caches on both sides. Journals retain the observed order; equality of request order is not claimed. Authorization values are omitted. No additional feature lookup appears. Replay covers unsupported forms, aliases/functions, custom command resolution, pipelines and redirects. Its synthetic watch/mutating forms are preservation controls, not actual cluster mutations. See the four artifacts above for complete journals and command receipts.

**K2 — unchanged evidence representation, with bounded prior evaluation.** Integration reuses the frozen renderer and recorded rollout observations. It introduces no new evidence ownership rule or inference about Events. The r2 correctness results remain the semantic evidence; installed transport does not constitute another model-quality evaluation.

**K4 — exact recovery qualified on the supported outputs.** Per job, six replay cases reduce and recover, while 21 preserve their original terminal output. Eight of the 11 real-client terminal cases reduce and recover; warning, forbidden and partial-response cases remain native. Recovery is verified from the displayed bytes through the installed CLI, without RawStore. Truncated views, changed SHA and invalid UTF-8 fail without emitting recovered prefixes. One of those eight cases uses OPOST/ONLCR and checks both LF source recovery and the actual CRLF terminal presentation without normalizing captured records.

## K5: preservation and explicit limits

The stream matrix checks native stdout/stderr, nonzero exits, partial output, warnings, `pipefail`, redirects, closed descriptors and signals. Each job also has two collector SIGKILL cases and four incomplete/invalid protocol responses. Original bytes reach the live terminal exactly once. The exchange-phase kill is supported by the identified socket's non-destructive queue witness, stable process/endpoint bindings, an empty terminal and release-to-kill duration below 1.5 seconds, before the two-second reply deadline. Ctrl-C produces status 130 and identical 32,769-byte terminal records in both paths.

The delayed complete-reader control observes a full parent-created pipe before reading. Blocking descriptors retain full output and exit 0. Deliberately supplied `O_NONBLOCK` remains nonblocking: both paths return status 120 and the same 65,536-byte prefix. Preserving that native failure is the expected outcome. The parent pipe, producer generation, inode, `/proc/fdinfo` and emitter `F_GETFL` receipts agree.

Live partial-response diagnostics contain changing klog fields. The verifier accepts only the two recorded literal message forms, requires one recognized header, binds its PID to the observed producer and its UTC timestamp to that invocation's microsecond window, and compares every other byte. Both raw records remain intact; both exits are 1. This is strict invocation-bound equivalence, distinct from the deterministic partial-output byte comparison.

Generic Python/Node hosts remain native. A retained earlier counterexample had native EPIPE/status 1 versus buffered status 0 after consumer closure. Removing generic-host admission produces native status 1 and no relay in the final control. **This is refusal, not repair of arbitrary downstream closure in the relay.** OpenCode's arbitrary consumer-closure behavior remains outside the qualified scope.

The early-reader baseline status was checked by the original CI assertion, but its standalone baseline status receipt was not saved. Both raw byte streams and the activated status remain available; this evidence limitation is retained.

## K6: actual host to its next request

The [fixed helper](https://github.com/gustavomhss/HuGR-Lean/blob/0a2c4eb5e5d9be69389097a0a51b3cec33666ea9/scripts/kubectl-native-host.mjs) uses real **OpenCode 1.18.17**, configured Bash and its normal shell tool. Four fresh sessions produced **four tool calls and eight deterministic loopback provider requests, with zero external inference**. Zsh has terminal coverage; its normal-host transport is explicitly not run.

| Client / case | Original bytes | Complete model-bound bytes | Installed recovery |
| --- | ---: | ---: | --- |
| v1.32.2 / cart | 193,712 | 22,297 | Exact |
| v1.32.2 / dispatch | 199,231 | 31,051 | Exact |
| v1.37.0 / cart | 222,926 | 23,069 | Exact |
| v1.37.0 / dispatch | 228,840 | 31,973 | Exact |

The completed tool output equals the full tool message in the next host request, with no truncation, and recovers the original exactly. Default clipping remains within its supported boundary. The pinned helper specifies operation without a plugin, command prefix or shell override. A retention limitation matters: `host/{case}/opencode.json` was overwritten by the process-closure receipt. It is not a retained copy of the initial configuration; configuration claims are supported by the pinned helper source. Actual requests, outputs, environment and closure records are preserved.

## Corrections and retained failure history

A separate installed reproduction identified a **product FD bug**: eager `node:util`/`promisify` import reached Node 22's color initialization, opened stderr and introduced `O_NONBLOCK`; merged stdout shared that open-file description. A delayed complete reader exposed truncation and exit 120. [The fix](https://github.com/gustavomhss/HuGR-Lean/commit/2a75f78e5aad24c423d14742eb8b28838773f120) defers this activation-only import. It does not coerce inherited flags or change the C bootstrap, renderer or codec. The original CI merged failure lacked raw bytes, so this reproduction is not retroactively substituted for that missing evidence.

Other corrections were proof fixtures or verifiers: owned prompt framing, isolated Zsh completion startup, restoration of Python-ignored SIGPIPE/SIGXFSZ before PTY shell exec, draining into the same pending buffer before Ctrl-C, identical redirect destinations, and narrowly bound native klog fields. No product guard was removed. Deterministic replay and all non-variable bytes retain exact comparison; live partial timestamp/PID fields use the documented invocation-bound equivalence.

| Preserved native run | Outcome and observed boundary |
| --- | --- |
| [47873105201](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47873105201), `f081de3` | Prompt unobserved; original mechanism indeterminate because pending bytes were not retained. |
| [47876071957](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47876071957), `2fdf899` | Zsh compinit prompt observed. |
| [47877206069](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47877206069), `fb265c3` | Redirect command paths differed; Ctrl-C fixture blocked before its ready marker. |
| [47880059350](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47880059350), `39849c0` | Bash inherited ignored signals; native partial-log variation; merged failure lacked raw/status. |
| [47885339483](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47885339483), `2a75f78` | Both v1.32 jobs passed; v1.37's quoted klog form was correctly refused by the narrower verifier. |
| [47886581837](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47886581837), `0a2c4eb` | All four passed on attempt 1. |

Original ZIPs, failures and raw captures remain outside Git. The final independent audit checked 2,014 retained file entries without executing product code or making new calls. Its receipt, `final-independent-audit.json`, is 34,963 bytes, SHA-256 `6a3a49af1a320191329024749befab7adb5b93adb7fc3c863bd6360453ec7ad0`. Earlier failures and K3 decisions remain unchanged.

The final derived report is published in a documentation-only follow-up. The qualified source, tests and workflow remain the implementation at `0a2c4eb5e5d9be69389097a0a51b3cec33666ea9`; that exact SHA owns the CI results and package receipt. No additional inference or rerun is needed to publish this record.
