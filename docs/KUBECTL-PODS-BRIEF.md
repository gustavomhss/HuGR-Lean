# Compare Kubernetes replicas in native pod JSON

**Delivery update (2026-12-07):** [PR #195](https://github.com/gustavomhss/HuGR-Lean/pull/195)
was merged in [1604bab6](https://github.com/gustavomhss/HuGR-Lean/commit/1604bab6e47cb1b3db82fb2ecfdba9a33024cdb4)
after exact combined candidate c22a8a5 passed Linux verification and the four-job
native matrix. The [final integration index](benchmark/EXTENSION-RESULTS.md#kubernetes-pod-json)
records the final package and CI identities, skips, merge and limits; the
[extension guide](EXTENSIONS.md#kubernetes-compare-observed-pod-replicas) describes current source usage.
No tag or release occurred. The original work-order and qualification notes below
are historical; the original negative K3 timing outcome remains unchanged.


**Implementation owner** Astra. **Product base** `delivery/github-ready` at `0639699d0db929d31ba139e3785dfdab2b0237bf` with #191 merged. **Work branch** `codex/lean-kubectl-pods`. The [Actions package](https://github.com/gustavomhss/HuGR-Lean/tree/codex/lean-ci-matrix-logs) is independent. Keep these patches separate. Both features may touch the global launcher and hosted workflow. Inspect the current base before final integration and coordinate overlap if the Actions feature lands while this work is open.

## Product behavior

After one `hugr-lean on`, run the explicit native command `kubectl get pods -n checkout -l app=checkout -o json`. Show which observed pods or containers differ, the exact JSON path and original literal source for each, and a single copy of configuration fields demonstrably shared inside the observed replica group. Keep the original available byte for byte. Use only the command's existing output. Keep the command line, executable, kubeconfig, context, permissions and API traffic the same as native execution. A pod can be unready while its phase is Running. Events are unavailable in this Pod JSON observation; do not infer their absence or fetch them implicitly. [Native CLI](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/)

Start with a finite, literal `get pod|pods|po` selector in one explicit namespace and explicit JSON output. Admit equivalent short and long selector, namespace and output forms only after comparing behavior against each pinned client version. Keep argv unchanged. Require a complete supported JSON List/PodList containing Pod objects; reject duplicate keys, malformed input and ambiguous identities. Use namespace plus the observed ReplicaSet controller reference and UID, when available, together with compatible labels/container identities to group. Keep missing or conflicting identities separate. Avoid inferring a full controller replica count, desired rollout state, a causal verdict or container association from a name prefix. Scope claims to the observed result and use the JSON member path to distinguish same-named fields under different containers.

`kubectl describe pods` remains native. Do not rewrite it into `get`, add API requests or enable its research parser. The earlier describe prototype and its client-version/event-mode measurements remain historical evidence. The JSON comparison requires its own K3 measurements and installed proofs.

## Acceptance and work order

**Current work-order decision, 2026-12-07, after r2:** the user accepted the
observed 67.12–76.33% reduction, conditional on accurate answers. Continue with
the unchanged v2 representation and qualify its native integration; further
compression solely to reach 70% is not required for this candidate. R2 recorded
20/20 correct current-state answers with complete evidence and 10/10 correct
Warning-only abstentions. These are measured results for the fixed inputs,
not a guarantee for every future workload.

The K3 protocols and their historical scores below remain unchanged. In r2,
cart's adjusted median was 6.09% slower and dispatch's was 22.91% faster; the
original all-cases speed criterion remains `NOT_PASSED`. Prospective integration
work follows the user's accuracy-and-preservation priority without relabeling
that outcome or claiming a general speedup. Native identity, exact recovery,
process preservation and installed evidence are still required. This decision
does not reopen either completed model campaign or authorize merge, tagging or
publication. See the [decision record](benchmark/kubectl-pods-native-acceptance-2026-12-07.json).

**Native qualification scope:** the implementation now stages the unchanged
view through finite Linux Bash/Zsh foreground admission and a narrower normal
tool route for the identified real OpenCode executable with configured Bash.
Generic interpreter parents, unknown boundaries and ordinary pipelines stay
native. The [installed protocol](benchmark/kubectl-native-protocol-2026-12-07.md)
records the earlier generic-host EPIPE/status divergence, the resulting refusal
scope and the remaining limit on arbitrary consumer closure. Neither that
negative control nor the historical timing result is converted into a pass.
The exact candidate `0a2c4eb5e5d9be69389097a0a51b3cec33666ea9` passed the
four-job native matrix and complete Linux verification. The
[installed results](benchmark/kubectl-native-results-2026-12-07.md) and
[machine-readable summary](benchmark/kubectl-native-summary-2026-12-07.json)
record the bounded K1/K2/K4/K5/K6 outcomes, actual host coverage and retained
limits. The historical K3 result remains unchanged. No new external model
campaign was allocated or executed, and this remains a draft for lead review.

| ID | Evidence required |
| --- | --- |
| K1 · Identity and admission | Run the same literal `get ... -o json` argv once through global activation. Cover supported short/long flags, quoting, the resource aliases `pod`, `pods` and `po` and supported value/order forms in Bash and Zsh. Route ambiguous flags, name/prefix and manifest inputs, mixed kinds, all namespaces, unknown boundaries and one-pod/empty results to native output initially. Preserve unrecognized options, describe, watch/mutating commands and all other kubectl forms. Preserve aliases, functions, custom executable identity and pipe/redirect/binary behavior. Test the candidate against real kubectl client versions and the minimum and maximum versions claimed. |
| K2 · Replica evidence | Exercise healthy siblings, two different failures including an image pull failure and a readiness failure, same labels across old/new ReplicaSets, missing controllers, varied node/image/digest, multiple app containers and init containers. Keep literal pod and container identity, reason, Ready, restart count and last termination as present. Keep absent fields unknown. Cover same named fields under different containers, escaped multiline values and missing/conflicting status identities. Events remain unavailable for this observation, including reporter, age/count and event-derived container attribution. Use exact equality for declared shared fields, preserving each exception, original JSON literals, source spans/lines and member paths. Retain unknown JSON fields in the recoverable representation. |
| K3 · Measured value | Produce a scratch view for two real native JSON mixed rollout captures, including a held-out workload, following the pinned cluster methodology in the [original benchmark](benchmark/kubectl-pod-describe.md). Target 70–90% fewer input tokens than native JSON for each complete first view, including the real installed recovery instruction and all reconstruction material. The 40% reduction is only the minimum admission floor, not the product target. Proceed to process integration only after each view meets that floor and timed comparisons show a faster median correct answer than native JSON at equal or better correctness. Report floor and target attainment separately; crossing 40% must not be presented as achieving the 70–90% target. Use the same fixed prompt and Nemotron 3 Ultra settings in five fresh sessions per case and renderer. Report raw counts and results, retaining wrong and timed-out answers in the denominator and time-to-correct metric. Measure `kubectl events --types=Warning` as a practical alternate workflow. A third-party comparison is not an acceptance requirement. If the prototype misses the bar, report the result and narrow the design before touching activation. Changed first-view contents require their own token counts and evidence of answer quality/time; historical describe results describe only their recorded inputs. |
| K4 · Recoverability | Validate source ranges and complete original SHA-256. Require lossless self-contained output for one-activation acceptance with default settings. Test a separately opted-in receipt if useful. For a local receipt, use the existing owner-only bounded RawStore and its chosen TTL with explicit raw opt-in. Prove persistence and readback before emitting a view that omits bytes. Test disabled storage, save/read faults, capacity, expiry, invalid UTF-8, hostile controls, partial output and oversize. Raw records stay local and out of telemetry. Keep original output when an equivalent recoverable view cannot be emitted. |
| K5 · Process safety | Observe original stdout and stderr independently for native pipe, redirect and `pipefail` tests. Test auth/API errors, genuine partial stdout with nonzero exit, successful command with native warning, Ctrl-C and closed descriptors. Test SIGKILL of the Lean collector while capturing and during receipt/response exchange, plus incomplete replacement, and prove the live original terminal gets all bytes exactly once. For terminal capture compare the combined PTY stream of that same invocation, with raw readback verified against it. For live reruns timestamp/age can vary. Use a deterministic replay fixture with fixed bytes to prove byte identity across invocations. |
| K6 · Installed proof | Use the packed candidate, one activation, direct terminal and a real harness's normal shell tool with a supported route. Show model-visible output without a prefix or adapter. Prove matching ordinary pipelines remain native. Keep ambiguous descriptors on the native path and record held-back harness coverage. Run focused tests, typecheck, a preservation mutation and restoration, and hosted CI on the implementation SHA. Record kubectl client/server, shell, platform, harness, command, package and artifact. |

**First approved amendment, 2026-12-06:** the user removed only the external-comparison requirement from K3, retaining the native baseline, the 40% per-case threshold, equal-or-better correctness, faster observed median, fixed-model fresh sessions and the Warning-events alternative. The [native-gate re-evaluation](benchmark/kubectl-pods-native-gate-2026-12-06.md) audits the earlier describe experiment under that amendment; it is not a JSON model campaign or activation approval.

**Second approved amendment, 2026-12-06:** after an explicit explanation of the describe ownership limitation, the user approved changing the supported command to native `kubectl get pods ... -o json`. K1 now identifies that explicit command; K2 uses JSON member paths and original literals, and Events are unavailable. Describe remains untouched. K3 must be rerun on the JSON view. K4, K5, K6, the one-activation requirement, independent Actions branch, exact-SHA CI and the stop-before-merge instruction are unchanged. Historical reports retain their original criteria and outcomes.

**Target clarification, 2026-12-06:** the user specified that 40% is the floor and the intended reduction is 70–90% of the complete first-view tokens. This does not waive correctness, speed, provenance, exact recovery or the activation proofs. Existing negative observations retain their original values and exposure status. No prototype or decoder was retuned for this clarification.

Capture K1–K6 outcomes before and after code. Product-view checks start red, existing process invariants should already pass. Repeat cleanly as each piece lands. Report judged readability separately from mechanically checked correctness.

The [first JSON evaluation](benchmark/kubectl-pods-json-results-2026-12-06.md) did not meet K3: complete-view token reductions were 28.2384–38.7455% across the two cases and two clients. Exact recovery passed; model trials and process activation did not proceed. The [JSON protocol](benchmark/kubectl-pods-json-protocol.md) records the frozen view, scoring and remaining gate.

## Integration seams

- Start with a pure parser/view and native JSON captures from clients v1.32.2 and v1.37.0. Use UTF-16 source spans and UTF-8 admission/output sizes. Validate the complete JSON grammar, unique object keys, Pod identities and container/status ownership. Preserve original token spelling, whitespace and line endings through the self-contained decoder. Require explicit source ownership and safe emitted display text. The historical describe renderer is not an admission shortcut for this route.
- Where evidence supports runtime integration, use [global shims](../src/cli/global.ts), [native dispatch](../src/cli/global-run.ts) and [curl admission](../src/cli/curl-json.ts) for native argv and executable resolution. Keep the existing [foreground checks](../src/cli/foreground-terminal.ts) and [independent broker](../src/cli/foreground-document-child.ts). The broker owns complete PTY output through collector disconnect and commits only complete replacement frames. Keep default capture bounds unless measured evidence requires a route-specific change. If using [RawStore](../src/raw/MANUAL.md), extend the currently synchronous reducer response path deliberately with bounded async save/readback.
- Use [curl SIGKILL](../scripts/curl-terminal-sigkill-smoke.py) for process-death proof and [Docker OpenCode](../scripts/docker-ps-opencode-smoke.py) as a pattern for model-visible native-tool proof. The current workflow's dedicated harness job covers Docker. Add feature-specific proof on the same candidate SHA. The [verify workflow](../.github/workflows/ci.yml) is manual. Dispatch it on the candidate branch with `gh workflow run ci.yml --ref codex/lean-kubectl-pods -f candidate_sha="$(git rev-parse HEAD)"` and verify the candidate identity in its receipt. Keep raw captures out of the repo. Pin repository, commit, path, CLI/server or runner provenance, license, hash and modifications for any copied material.
- Start with a pure view benchmark, then grammar and preservation, then native activation/receipt with the installed and hosted proof. Push the first compiling commit and open a draft PR against `delivery/github-ready`. Return the PR, exact SHA, K1–K6 outcomes, hashes, timings and CI run. Stop for lead review before merge, tagging or publication.
