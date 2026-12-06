# Kubernetes replica prototype: third review round

## Decision and scope

**Keep the feature unregistered. The token component now passes on all 12 fixed
variants and all 12 fresh variants; full K3 has not passed.** The worst fixed case
uses 40.5295% fewer tokens and the worst fresh case uses 40.2678% fewer tokens.
These are small margins, with 81 and 41 tokens of headroom respectively. The
complete ownership warning, reference legends and original-file recall hint are
included in every count. Arbitrary native source ownership remains unproved, and
production recovery and process integration remain unimplemented.

The user-selected Nemotron 3 Ultra experiment completed **30 of 30 preregistered
timed requests** on the fixed kubectl 1.37.0 explicit-events inputs. Every request
returned a validated API response. In each workload, native and candidate scored
0/5 against the fixed answer contract; warning-only events scored 2/5. Every arm's
median time-to-correct is the 60,000 ms failure penalty, not its observed response
duration. The experiment did not demonstrate a strict-score timing advantage.
The required LeanCTX command comparison still awaits genuine human authorization.
The native and candidate responses did identify the expected objects and containers;
their strict failures concern identity format and required evidence. See
[comparator status](#comparator-status-and-model-identity).

Draft [PR #195](https://github.com/gustavomhss/HuGR-Lean/pull/195) remains against
`delivery/github-ready`. The handoff is
`e698e19ae313e6985b38edaffd449488a51569cc`. The third layout was first published in
`18136439994f8c6e91065721b29981e5a283d6d5`, tree
`9a88096295b29d20b86e6e40355421866e23c3b4`, after compilation checks. Both measurement
series use that exact clean candidate. The parser, model and renderer at the
documentation base, `d35ff1f37628344dfd925aac4b2e1951d8c9b943`, have the same source
hashes as the measured candidate. No Actions-feature commits were imported.

The [machine-readable evidence](kubectl-pods-round-3-evidence-2026-12-05.json)
contains all 24 original/view hashes and counts, native command receipts, complete
parser/renderer timing samples, external recovery checks, audit receipts, source
pins and selected exact source examples. Raw captures and credentials are not
committed. This report does not claim a future report commit or its CI has passed.

## What changed in the third layout

The existing view starts with a complete `Pn` index containing the literal
namespace/pod, current pod and container readiness, and event availability. Group
identity remains the observed namespace, ReplicaSet, compatible labels and container
identities. Old and new ReplicaSets stay separate. The original occurrence of each
displayed observation remains addressable by pod, container kind, container name,
source line, literal bytes and multiplicity.

The third layout factors identical whole fields across **regular containers in the
same observed group**, with each container written explicitly in the reference:

```text
# Containers
@ app[P2:120-121 P12:951-952] sidecar[P2:141-142 P12:972-973]
    State:          Running
      Started:      Sat, 05 Dec 2026 17:18:19 +0000
```

This actual fixed-corpus block records four separate occurrences. It remains under
`Differences and observed events`: P2 and P12 do not stand for every pod in the
group. Factoring does not cross `Init Containers` and `Containers`, does not combine
events across containers, and does not alter whether a field qualifies as shared
by the whole group. Fields must already qualify for their own container before a
combined block can appear under `Exactly equal in every observed pod`.

No common prefixes are clipped and no values are normalized. Different event age,
reporter or message bytes remain distinct. Original multiline context and order are
recoverable through every occurrence's original line range. The extra reference
legend is included in the measurement. This reduces repetition, but readers must
interpret an index and container-qualified references. Mechanical reconstruction
does not prove that this additional reading step is faster or easier.

## Fixed corpus: primary before/after experiment

The primary corpus is still the original native output from
[run 47546935996](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546935996).
It contains checkout, with 12 observed pods, and the held-out billing rollout, with
14 observed pods across two ReplicaSets. Two kubectl clients and three event modes
produce 12 views. No fresh capture replaces an unfavorable fixed input.

Tokenizer: `@dqbd/tiktoken@1.0.22`, encoding `o200k_base`. A client-specific capture
root preserves the same relative recall-file hint used in the second-round
comparison. All numbers count the entire visible string, including that hint,
the ownership warning and the container-reference legend. Reduction is
`100 × (native tokens − view tokens) / native tokens`.

| Client | Workload | Events | Native | Round 2 | Round 3 | Reduction | ≥40% |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| 1.32.2 | billing | default | 21,649 | 10,843 | 10,478 | 51.6005% | PASS |
| 1.32.2 | billing | true | 21,649 | 10,843 | 10,478 | 51.6005% | PASS |
| 1.32.2 | billing | false | 16,224 | 8,378 | 8,013 | 50.6102% | PASS |
| 1.32.2 | checkout | default | 14,950 | 8,684 | 8,308 | 44.4281% | PASS |
| 1.32.2 | checkout | true | 14,950 | 8,684 | 8,308 | 44.4281% | PASS |
| 1.32.2 | checkout | false | 10,431 | 5,375 | 4,999 | 52.0755% | PASS |
| 1.37.0 | billing | default | 16,215 | 8,850 | 8,417 | 48.0913% | PASS |
| 1.37.0 | billing | true | 22,584 | 12,032 | 11,599 | 48.6406% | PASS |
| 1.37.0 | billing | false | 16,215 | 8,851 | 8,418 | 48.0851% | PASS |
| 1.37.0 | checkout | default | 10,350 | 5,474 | 5,045 | 51.2560% | PASS |
| 1.37.0 | checkout | true | 15,374 | 9,572 | 9,143 | **40.5295%** | PASS |
| 1.37.0 | checkout | false | 10,350 | 5,475 | 5,046 | 51.2464% | PASS |

The change saves another 365–433 tokens per view. The formerly failing checkout
1.37.0 explicit-events case saves 429: 9,572 → 9,143. Its integer threshold is
`floor(0.6 × 15,374) = 9,224`; headroom is 81 tokens. This closes the frozen token
experiment without changing its native bytes, prompt or original-file hint.

The event modes are measured independently. In these multiple-pod captures,
kubectl 1.32.2 renders events by default; 1.37.0 omits them by default. Explicit
`--show-events=true` supplies events in both clients. An absent section remains
`events=unavailable`, including `--show-events=false`; only a rendered
`Events: <none>` is empty. Default and false have identical native tokens in the
1.37.0 captures but slightly different view counts because their literal recall
filenames differ. Neither hint is shortened for scoring.

## Fresh native captures: separate corroboration

[Run 47558875498](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47558875498)
completed successfully for both pinned clients. Both artifact identity receipts
record candidate and workflow SHA
`18136439994f8c6e91065721b29981e5a283d6d5`, event `push`, attempt 1. These new captures
also pass the token component in 12 of 12 variants, with their own native hashes.

| Client | Workload | Events | Native | Round 3 | Reduction | ≥40% |
| --- | --- | --- | ---: | ---: | ---: | --- |
| 1.32.2 | billing | default | 21,667 | 11,106 | 48.7423% | PASS |
| 1.32.2 | billing | true | 21,667 | 11,106 | 48.7423% | PASS |
| 1.32.2 | billing | false | 16,242 | 8,374 | 48.4423% | PASS |
| 1.32.2 | checkout | default | 14,951 | 8,619 | 42.3517% | PASS |
| 1.32.2 | checkout | true | 14,951 | 8,619 | 42.3517% | PASS |
| 1.32.2 | checkout | false | 10,438 | 5,065 | 51.4754% | PASS |
| 1.37.0 | billing | default | 16,194 | 8,524 | 47.3632% | PASS |
| 1.37.0 | billing | true | 22,563 | 11,786 | 47.7640% | PASS |
| 1.37.0 | billing | false | 16,194 | 8,525 | 47.3570% | PASS |
| 1.37.0 | checkout | default | 10,354 | 5,090 | 50.8403% | PASS |
| 1.37.0 | checkout | true | 15,382 | 9,188 | **40.2678%** | PASS |
| 1.37.0 | checkout | false | 10,354 | 5,091 | 50.8306% | PASS |

The fresh worst-case threshold is 9,229 tokens, leaving 41 tokens of headroom.
There is no evidence here of a comfortable margin over workload, event-volume or
tokenizer changes. Both series retain complete literal events; their successful
counts are limited to these observed inputs.

One material distinction must remain visible. In fresh checkout 1.37.0, pod
`checkout-75fc6785dc-bk6sz`, container `app`, currently says `State: Waiting` and
`Reason: CrashLoopBackOff` at lines 25–26, with `Ready: False` at line 32. Historical
events still mention `ImagePullBackOff` at line 89 and `ErrImagePull` at line 93.
Those events cannot replace the current waiting reason. Each capture's material
state was stable between its own before/after truth observations; that does not
make the fresh workload state identical to the frozen corpus.

### Capture identity and environment

| Client | Capture artifact | ZIP bytes | ZIP SHA-256 |
| --- | --- | ---: | --- |
| 1.32.2 | [15949201178](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47558875498/artifacts/15949201178) | 376,931 | `6a40d716e31a327d263d60239fc16bb2506da4fb5695d8a59f8b58ac3d5df818` |
| 1.37.0 | [15948602620](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47558875498/artifacts/15948602620) | 363,239 | `5835ba24dd73f6c4e5c7dc54c0f30f2aa1e9f239f7e24104caf7ff0e98e02433` |

Each ZIP's size and digest match its downloaded artifact; CRC and extraction paths
were checked, including rejection of links and special or escaping paths. Each
archive contains 92 members. The two identity receipts have SHA-256
`3633e79f92bc02e453e949c83493bcf3b9c1be8247702dee566faedea9b7cef3`.

The client versions and disposable kind node images are pinned in the captured
provenance. Client 1.32.2 used kind 0.30.0; client 1.37.0 used kind 0.33.0 for its
kubeadm support. Both used Linux/amd64 and the same digest-pinned BusyBox application
image. The JSON records the complete client build identities, kind versions, node
and application image digests, runner platform and Python version. The recipe is
the MIT-licensed [handoff benchmark](kubectl-pod-describe.md), adapted with a held-out
rollout, init containers, retained old warnings, separate stdout/stderr/exit receipts
and material-state checks. This is native capture CI, not global activation or an
installed harness test.

## Independent preservation audit

A separate Python decoder inspected the already captured originals and views
without importing the production parser or its verifier. It reconstructed the
visible observation multiset by pod, container kind/name, field, original line,
bytes and multiplicity. It checked source UTF-16 spans, all original/view hashes,
independent truth, the full identity/readiness index and every whole-group equality
claim. It also recounted native and view tokens using the pinned tokenizer.

| Check | Fixed | Fresh | Total |
| --- | ---: | ---: | ---: |
| Views and original byte readbacks | 12 | 12 | 24 |
| Native/view token strings recounted | 24 | 24 | 48 |
| Source evidence spans | 8,725 | 8,725 | 17,450 |
| Whole-group shared-field claims | 678 | 669 | 1,347 |
| Reconstructed observation-line occurrences | 13,033 | 13,033 | 26,066 |
| Referenced block occurrences | 4,153 | 4,443 | 8,596 |
| Blocks referencing multiple containers | 198 | 207 | 405 |
| Visible pod-index entries, summed over views | 156 | 156 | 312 |
| Stable before/after material sets | 4 | 4 | 8 |

Both audits report `PASS`; the combined receipt reports
`PASS_WITH_CAPTURE_VARIATION_NOTE`, retaining the current-reason difference above.
The receipt SHA-256 is
`8f950535420ec09b8f9b90dd1908bd7eda4b6972e9f3f7d72bbcd5fe5b9f783f`.
The fixed and fresh audit SHA-256 values are, respectively,
`26c71352516444af7d53ce498485607ea98cc5e51b4294ae424ea05f68c5bf8b` and
`aea190fac5c9ec1d31b62a8adacc110157f39907f11be839ca4ea87edc3acf53`.

The preservation mutation removed the verifier's all-pod coverage check for a
visible shared claim. The test failed; restoring the original bytes passed, with
restored verifier SHA-256
`cf2ef87203826c0cfaa5b53b86102b2bd9eb8830293875de9d20891c2ef989b1`.
This checks a consequential equality error. It does not validate arbitrary native
boundaries or count as a collector-death test.

Parser/renderer medians span 4.251–9.079 ms on the fixed replay and 3.757–15.158 ms
on fresh captures. Each case has ten samples after an excluded warmup. These times
exclude command interception, persistence, harness startup and model inference;
they cannot establish a faster correct answer under K3.

### Benchmark safeguards and focused validation

The benchmark code and protocol were frozen and published at
`35dd7f7dacf4c22b2840c1a579a3f6c067514f7b` before the Nemotron rollout requests.
This is the measurement runner's source identity; the 24 layout measurements above
still belong to renderer candidate `18136439994f8c6e91065721b29981e5a283d6d5`.
The later [capture CI run 47562607874](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47562607874)
also completed successfully at `35dd7f7`. It does not replace either measured
series, provide final documentation-head CI, or establish installed activation.

| Focused offline suite | Passed | Scope |
| --- | ---: | --- |
| TypeScript parser and view | 19 | Controlled parsing, literal observations and renderer preservation. |
| TypeScript visible-observation decoder | 4 | Container/line/byte ownership and whole-group equality in the visible view. |
| TypeScript input preflight | 16 | Candidate/source binding, original/view/truth/recall integrity, exact hint and native Warning-events receipt. |
| **TypeScript subtotal** | **39** | These three focused suites; not the repository-wide CI test total. |
| Python oracle and export/consumed-input checks | 42 | Complete controlled truth, strict answer evidence, the actual consumed bytes and required session/message/part identities. |
| Python direct-API runner | 8 | Fresh request shape, exact returned model/provider, explicit usage, completion, redirect rejection and failure penalties. |

The preflight verified all 24 existing capture/view combinations, including each
warning alternative's native command, namespace, successful exit and captured
stdout/stderr hashes. That offline receipt records its then-dirty development
runtime explicitly; it is not a claim that inference ran from that tree. Real
inference requires the frozen clean runtime and repeats the input checks before
consuming the bytes.

The consumed-input/export suite rejected three preservation mutations: accepting
changed same-size bytes after preflight, defaulting a missing assistant parent, and
accepting a live part with the wrong session identity. Removing the warnings
receipt's exit-zero check failed its control. Removing the direct-API response
model/provider check also failed its control. Every mutation was restored byte for
byte and the relevant suite passed again. These were offline controls; the API
runner mutation receipt records zero network requests.

The machine-readable report records these four receipts by path and SHA-256:
`k3-consumed-binding-round3/result.json`,
`k3-input-preflight-validation/existing-corpus-warnings.json`,
`k3-input-preflight-validation/warnings-mutation.json`, and
`round3-openrouter-mutation/receipt.json`. Source-contract checks use official
OpenCode 1.18.17; no fabricated successful export is counted as live execution.

## Concrete source evidence

All line numbers below are 1-based within the indicated original native file.
The JSON supplies exact source spans and bytes for these examples. In fixed
`v1.37.0/checkout/pods-events.txt`, original SHA-256
`7c7773a9f1b1c10cb5a02622214a69d321cea2947f0ccd1a046f94a86c6253e4`, the observations
include:

| Pod | Container | Original lines | Literal evidence and interpretation |
| --- | --- | --- | --- |
| `checkout-75fc6785dc-2tkq7` | `app` | 25–26; 32 | `State: Waiting`, `Reason: ImagePullBackOff`; `Ready: False`. The current container is unready. |
| `checkout-75fc6785dc-6bgwb` | `app` | 120–122 | `State: Running` and a start time, followed by `Ready: False`. Running does not establish readiness. |
| `checkout-75fc6785dc-6bgwb` | `app` | 177 | `Warning Unhealthy`, age/count `29s (x25 over 75s)`, reporter `kubelet`, message prefix `spec.containers{app}: Readiness probe failed:`. The event remains historical evidence. |
| `checkout-75fc6785dc-6bgwb` and `checkout-75fc6785dc-wz6lp` | each pod's `app` and `sidecar` | 120–121, 141–142, 951–952, 972–973 | The identical Running/start-time block shown earlier has four explicitly owned occurrences. It is a partial cohort, not a claim about every pod. |

The complete view maps P2 to `checkout/checkout-75fc6785dc-6bgwb` and P12 to
`checkout/checkout-75fc6785dc-wz6lp` before displaying their differences. A truly
shared configuration example is the app readiness-probe line:

```text
    Readiness:    exec [test ! -f /tmp/not-ready] delay=0s timeout=1s period=2s successThreshold=1 failureThreshold=1
```

It occurs exactly at P1:38, P2:128, P3:212, P4:295, P5:378, P6:461, P7:544, P8:627,
P9:710, P10:793, P11:876 and P12:959. The full view prints it once under the
whole-group shared section for `ReplicaSet/checkout-75fc6785dc`; every occurrence
is retained. Identical probe configuration does not imply identical current probe
results.

The held-out fixed billing file keeps `ReplicaSet/billing-77798f6588` (two observed
pods) separate from `ReplicaSet/billing-7d4df49654` (12 observed pods), despite the
shared workload label. Init container `prepare-cache` remains distinct from regular
containers `ledger` and `metrics`. The new ReplicaSet's observations include:

| Pod | Container | Original lines | Literal evidence |
| --- | --- | --- | --- |
| `billing-77798f6588-dlw92` | `ledger` | 46–47; 53 | `State: Waiting`, `Reason: ErrImagePull`; `Ready: False`. |
| `billing-77798f6588-qplbs` | `ledger` | 164–166 | `State: Running`, its start time, then `Ready: False`. |
| `billing-77798f6588-dlw92` | `ledger` | 111 | `Warning Unhealthy`, `2s (x18 over 34s)`, `kubelet`, explicit `spec.containers{ledger}` readiness-probe message. |
| `billing-77798f6588-qplbs` | `ledger` | 223 | A separate `Warning Unhealthy` row with `1s (x18 over 34s)`. Its different age prevents collapse into line 111. |

The table excerpts above identify relevant text; the view and JSON preserve the
original whitespace and newlines. An event without an unambiguous rendered
container path keeps `container unknown`. Old warnings do not turn a currently
ready sibling into a failure, and missing events do not become a successful empty
lookup.

## Why K2 still blocks production admission

The [second-round boundary record](kubectl-pods-round-2-evidence-2026-12-05.json)
already demonstrated identical native stdout from different authored API object
sets: two pods versus one pod with a multiline image value. The official 1.32.2 and
1.37.0 clients rendered the same 1,204 bytes for the same argv, SHA-256
`8e8ba00fbbb583db1cd0296be43bdd737da85931c34475c75dd64d50140ba183`. This is an
official-client rendering observation over authored loopback API fixtures. It is
**not proof that a real Kubernetes API server admits the constructed object**.

The additional real-server boundary work was stopped by automatic approval review,
which stated a possible cybersecurity risk. It remains `NOT_RUN`; the blocked
action was not retried or rerouted in this round. The existing ambiguity means a
parser cannot authenticate arbitrary source ownership from those rendered bytes
alone. More header heuristics would not distinguish byte-identical inputs.

The third round improves the view of controlled, independently known captures. It
does not change the parser, add an admission signal or claim a general boundary
solution. The visible warning remains:

```text
Controlled capture only; native text does not authenticate pod boundaries.
```

## Comparator status and model identity

### LeanCTX: a human policy decision is still required

The pinned comparator is official LeanCTX 3.12.13 at
`d47f9783f1c214b81bd0e2111d6db7edccdbb1ce`. The recorded command-path attempt exited
126 before executing its offline replay command. This was LeanCTX's own shell
allowlist, distinct from the automatic review stop on boundary work. No agent has
run `allow` or `trust`, disabled policy, manufactured a grant or retried the denied
command. An earlier stdin-only compression preview remains ineligible as a native
command-path comparator.

Read-only inspection of the pinned official
[allow implementation](https://github.com/yvgude/lean-ctx/blob/d47f9783f1c214b81bd0e2111d6db7edccdbb1ce/rust/crates/lean-ctx/src/cli/allow_cmd.rs)
supports a literal multi-token allow entry without a wildcard. That is additive
global policy, and existing broader entries can still apply. A workspace config
can narrow its commands, but the
[trust store](https://github.com/yvgude/lean-ctx/blob/d47f9783f1c214b81bd0e2111d6db7edccdbb1ce/rust/src/core/workspace_trust.rs)
and [shell policy](https://github.com/yvgude/lean-ctx/blob/d47f9783f1c214b81bd0e2111d6db7edccdbb1ce/rust/src/core/config/shell_policy.rs)
are anchored to the real OS home. Redirecting general configuration/data directories
does not isolate authorization. The
[self-configuration boundary](https://github.com/yvgude/lean-ctx/blob/d47f9783f1c214b81bd0e2111d6db7edccdbb1ce/rust/crates/lean-ctx-shell-policy/src/self_config.rs)
explicitly reserves the grant for the user's own terminal. The genuine MCP
`Allow once` flow concerns `ctx_shell`; no transferable CLI `-c` grant has been
obtained. The human step remains outstanding.

### Model probes are not diagnostic trials

| Stage | Selected request model | Observed result | K3 diagnostic trials |
| --- | --- | --- | ---: |
| Earlier OpenCode infrastructure attempt | `opencode/big-pickle` | Free-usage refusal; no completed assistant answer or provider usage. | 0 |
| Historical direct OpenRouter probe | `google/gemma-4-31b-it:free` | HTTP 429, `upstream_provider_shared_pool`, 7,727.3044 ms; one request, zero retries; no response model, answer or usage. | 0 |
| User-selected direct OpenRouter probe | `nvidia/nemotron-3-ultra-550b-a55b:free` | HTTP 200 in 6,346.7076 ms; one request, zero retries; returned model ID matches, provider field `Nvidia`, 27 input + 6 output tokens, reported cost 0 and reasoning tokens 0. | 0 |

Nemotron's successful probe establishes access to that returned model/provider for
that one request. Its short infrastructure response is not an answer about either
rollout. The prior Gemma error's upstream provider label is error metadata, not a
successful backend receipt. Missing usage is kept null rather than reported as zero.
The model choices and results are separate; no valid trial set is switched or pooled.

### Completed fixed-input Nemotron baseline

The preregistered experiment used the fixed kubectl 1.37.0 explicit-events corpus,
with five fresh requests per arm and workload: native describe, the candidate's
complete first view, and warning-only events. All 30 sequential requests completed.
The renderer remains `18136439994f8c6e91065721b29981e5a283d6d5`; the clean benchmark
runtime and protocol were frozen at
`35dd7f7dacf4c22b2840c1a579a3f6c067514f7b`. No question, oracle, scoring rule or result
was changed after seeing the answers.

Each request used the same diagnostic question, model, temperature 0, maximum 4,096
output tokens and disabled reasoning. The complete randomized schedule, seed
69819, was saved first. Provider routing required `nvidia`, disabled fallbacks and
capped prices at zero. Each request had one system message and one user observation,
with no conversation history, tools, recall, client retries or HTTP redirects.
Timing starts immediately before the official OpenRouter HTTP request and ends when
the complete non-streaming response has arrived. It includes network and model time;
it excludes local view generation, token counting and preflight validation.

All 30 responses reported the selected model ID and provider `Nvidia`, had distinct
generation IDs and normal completion, and supplied explicit usage. All reported
zero cost and zero reasoning tokens. These are response-level API reports, distinct
from a catalog's advertised prices or a harness's selected identity. No OpenCode
inference or native shell-tool execution is asserted for this experiment.

| Workload | Arm | First-view tokens | Correct under fixed contract | Penalized median time-to-correct | Observed HTTP median | Observed HTTP range |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| billing | native | 22,584 | 0/5 | 60.000 s | 11.455 s | 9.889–15.898 s |
| billing | candidate | 11,599 | 0/5 | 60.000 s | 15.791 s | 8.952–20.712 s |
| billing | warnings | 284 | 2/5 | 60.000 s | 11.494 s | 6.786–16.004 s |
| checkout | native | 15,374 | 0/5 | 60.000 s | 16.153 s | 13.835–19.152 s |
| checkout | candidate | 9,143 | 0/5 | 60.000 s | 10.990 s | 9.510–20.535 s |
| checkout | warnings | 312 | 2/5 | 60.000 s | 10.442 s | 6.030–16.209 s |

The 60-second value is assigned to an answer that fails the declared contract.
All observed responses arrived in 6.030–20.712 seconds; none of these failures was
an observed 60-second response. Faster raw HTTP completion in one workload is not
a faster correct answer. Neither workload passes the declared candidate-versus-native
test. The warning arm's four accepted answers correctly abstained from determining
current readiness; that practical alternative does not diagnose the failing pods.

### What the strict failures mean

All 30 assistant answers parse as JSON objects. An independent descriptive audit
found that native and candidate each named the expected two unready objects and
their implicated containers in all 10 responses. **The official 0/5 per workload
measures compliance with the complete fixed answer contract**, including literal
identity and evidence requirements. It does not establish inability to recognize
the affected objects. The audit did not normalize answers for scoring or change
any recorded result.

The observed failure patterns are concrete:

- All 10 candidate responses used `namespace/pod` where the fixed contract expected
  the literal pod name. Four of five billing candidate responses also cited the
  generated P1/P2 index as pod evidence; the fifth omitted pod evidence.
- All 10 native responses omitted the required pod-level evidence and put events
  or condition lines into container evidence outside the accepted container block.
  All 45 quotations rejected for that location do exist literally elsewhere in
  the same pod. Their rejection does not establish invented or altered text.
- Three billing warning responses treated the currently healthy
  `billing-7d4df49654-2pg5h`, which retained an old warning, as unready. Two checkout
  warning responses named the expected objects/containers but still inferred
  current readiness from historical warnings; another had a wrong or missing
  container. Those six answers failed the warning-only abstention requirement.

These are post-run descriptions of the existing answers, not rescoring. They show
why literal source attribution and the answer schema matter to this benchmark,
and why a stricter measured outcome cannot be summarized as every diagnosis being
materially wrong. Neither the renderer, prompt nor scorer was changed to improve
these completed scores.

The public JSON includes the parsed answers, parsed API responses and each original
result receipt. Full request bodies, which contain the raw captures, remain external;
only their paths and SHA-256 values are included. Headers and credentials are excluded.

### Provider usage, cache and interpretation limits

| Workload | Arm | API-reported input tokens, five requests | Output tokens | Total tokens |
| --- | --- | ---: | ---: | ---: |
| billing | native | 143,880 | 1,175 | 145,055 |
| billing | candidate | 78,455 | 2,695 | 81,150 |
| billing | warnings | 3,060 | 1,520 | 4,580 |
| checkout | native | 98,120 | 2,905 | 101,025 |
| checkout | candidate | 62,150 | 965 | 63,115 |
| checkout | warnings | 3,155 | 1,209 | 4,364 |

Across the 30 requests, the API reported 388,820 input and 10,469 output tokens,
399,289 total. These counters include the question and system message, use the
provider's accounting, and are separate from the `o200k_base` first-view counts.
The infrastructure probes are excluded. Sixteen responses report positive cached
prompt tokens, totaling 263,040, despite the captured endpoint catalog declaring
`supports_implicit_caching: false`. Cache counters are retained as reported rather
than added again to total tokens. Fresh conversation requests do not establish a
cold provider cache; these timings must not be labeled cold-cache measurements.

The saved plan SHA-256 is
`d9db18588012ac13d31110c3ba0426b264cd687c6fcd68179a6962c42add9a06`.
The completed results SHA-256 is
`d2a6cc3b359c5000f374c9c9227f05088826ddeeab470f7b2ac24cd3052b5301`.
The question SHA-256 remains
`b2a04678ef06f09dce77d3a8f99f2a94262722318b93a15d509aee213be21b3f`.
The independent completed-trial audit SHA-256 is
`96ad2a7c6f995d327d5607d4ca749b29d6ee544a634a48fd7cea7c24d30bef3c`.
It completed 1,160 checks without a mismatch, verifying the saved schedule, all
request/response hashes, consumed input bindings, returned identity/usage, fixed
scores and medians. The separately
rejected preparation directory issued zero requests and is excluded from the 30.
These 30 completed requests cannot satisfy full K3 because the genuine LeanCTX arm
is missing, and they did not demonstrate a strict-score timing advantage
over native. They cover one client/event mode only; they do not substitute for
timed default-command results, other clients, or K6 installed-tool consumption.

### What the official OpenCode source does and does not prove

Read-only source review pinned OpenCode 1.18.17 at
`02546dfc2e4515a4f90aaf9ceb3890df2ac2b479` and OpenRouter SDK 2.9.0. The source archive
SHA-256 is `d56a3f68a1368625175b6aec5528572378411c8356138733977a020f131c590b`;
this differs from the executable archive recorded in the earlier protocol.
The JSON records file-level hashes and pinned official URLs.

The version-1 runtime forwards model routing options through
[request construction](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/llm/request.ts)
and [provider transformation](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/provider/transform.ts).
`provider.only`, `order`, `allow_fallbacks=false` and zero `max_price` are request
constraints, not observations of an executed backend. Reasoning options and a
maximum output budget must likewise be distinguished from returned usage.

The SDK streaming retry count defaults to zero, but the surrounding
[processor](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/processor.ts)
has a separate [retry policy](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/retry.ts)
with up to five retries and no identified official CLI/config switch to disable
that loop at this pin. Setting an SDK retry option to zero would not establish a
one-request experiment. An explicit title avoids automatic title generation;
it does not disable the outer inference retry policy.

Finally, exported `providerID` and `modelID` are assigned from the selected model
before inference. The
[session accounting](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/session.ts)
can normalize absent usage fields to zero and computes cost from local price
metadata. An export's selected identity, zero counter or computed zero cost cannot
independently prove the actual upstream backend or a provider billing receipt.
These limitations motivated keeping direct provider receipts separate; no OpenCode
model invocation was performed during the source review or the two direct probes.

## External review package

`kubectl-round3-evidence.tar.gz` contains the external benchmark evidence, including
the raw captures and full requests omitted from Git. Its size is 1,498,162 bytes and
its SHA-256 is
`1b2bb3967cb75d064e7b132f8779f4b0054a1e835c7728cc8f6431664e5823e2`.
The manifest SHA-256 is
`40e2653480b0f04e69c26d5e08550c8803cc7278f921c249c6f3721e2661b0f8`.
The bundle receipt records 523 payload files, 525 archive members, verification of
every member and zero credential-pattern matches. Private delivery URLs are kept
outside the repository. This review artifact does not turn the prototype's view
into self-contained default recovery under K4.

## K1–K6 acceptance record

| Gate | Third-round evidence | Outcome and remaining work |
| --- | --- | --- |
| **K1 · Identity/admission** | Pure parser/renderer evaluated on two pinned native clients and controlled captures. | **NOT IMPLEMENTED.** No installed Bash/Zsh argv, executable identity, descriptor routing or global activation proof. Parsing success in a measurement is not production admission. |
| **K2 · Replica evidence** | All 24 views preserve the independently decoded observations, identities, exact shared claims and event distinctions; 17,450 source spans checked. | **CONTROLLED CAPTURES VERIFIED; ARBITRARY OWNERSHIP BLOCKED.** The prior rendered-boundary ambiguity remains; no production safety claim. |
| **K3 · Measured value** | Fixed 12/12 and fresh 12/12 reach ≥40%, with every hint counted. All 30 fixed 1.37.0 explicit-events API trials completed. | **VALUE GATE NOT MET; LEANCTX BLOCKED.** Native and candidate both score 0/5 per workload under the fixed answer contract; penalized medians are equal at 60,000 ms. No faster correct answer is demonstrated, and the required LeanCTX arm remains missing. |
| **K4 · Recoverability** | 24 external original-file readbacks match original SHA-256 and bytes; exact spans verified. | **EXTERNAL ARTIFACT ONLY.** The view is not lossless self-contained default output; no production receipt, RawStore fault/expiry/capacity or hostile-byte proof. |
| **K5 · Process safety** | No kubectl process integration was introduced. | **NOT RUN.** No feature-specific pipes, redirects, stderr/exit, signals, collector SIGKILL or exactly-once live terminal proof. |
| **K6 · Installed proof** | Exact-SHA native capture CI succeeds on the measured implementation; preservation mutation fails and restores correctly. | **NOT RUN.** No packed one-activation terminal/native-harness experiment without an adapter. Native capture CI is not that proof. |

The collector, launcher, dispatcher, core I/O and RawStore are unchanged by this
layout work. K2 and full K3 remain prerequisites to integration; successful token
counts do not waive them. The final candidate's canonical CI must be linked by its
exact SHA in the PR after the documentation commit exists. Keep PR #195 in draft
for review, with no merge, tag or release.
