# Kubernetes replica prototype: fourth review round

## Decision and scope

The fourth round keeps kubectl support at the research prototype. The first view
passes the 40% token threshold in all 24 replays of the two existing capture
populations and all 12 newly captured variants. **The K3 value gate still does not pass:** native and candidate each produced
10/10 strictly correct diagnoses, but candidate median correct-answer time was
**5.9913% slower in billing and 8.9247% slower in checkout**. The genuine LeanCTX
command-path comparison is also still blocked. No kubectl activation is added.

The runtime and prospective protocol were published at
`799b1ffef72598fd21f17d6583b5f11ea2841d40`, tree
`80ab6683612743b028fa1b60a0fff82cfbba0f1f`, before new model responses were requested.
This is a new experiment under explicit `--protocol round4`. The round-3 question,
scorer, 30 answers, timings and scores remain unchanged. Billing is a **reused,
previously held-out workload**, not an unseen fourth-round test.

The [frozen protocol](https://github.com/gustavomhss/HuGR-Lean/blob/799b1ffef72598fd21f17d6583b5f11ea2841d40/docs/benchmark/kubectl-pods-round-4-protocol.md)
defines the prompt, canonical namespace/name identity, evidence placement,
strict scoring, diagnostic dimensions, randomized schedule and model settings.
The accompanying [machine-readable evidence](kubectl-pods-round-4-evidence-2026-12-05.json)
contains the complete results, parsed API responses, answers, audit receipts,
capture provenance and hashes. Full native captures and request payloads remain
in the external evidence bundle.

## Presentation and rubric changes

The revised view labels its pod index as generated navigation and prints each
literal bare pod Name under an explicit group namespace. Original `Conditions`
and container readiness/state evidence appear before historical events, including
fields shared by every observed pod. All declared shared fields still appear
once per group, with a source occurrence for every pod and explicit container
qualifiers when regular-container text is factored together.

The first implementation split shared readiness/state from adjacent configuration.
It compiled, passed its preservation tests and was published as
`49698f0844931f109f78aaa4287a1fec1dd89db0`. The fixed checkout 1.37.0 explicit-events
view grew to **9,268 of 15,374 tokens**, only **39.7164%** reduction. That failure is
retained. Splitting the original contiguous fields repeated source references.

The subsequent general layout rule keeps adjacent shared source fields together:
first differing readiness/state, then all shared fields with `Conditions` first,
then remaining differences and events. It was published as
`1c7879a6f45ce1cde0758953a6ea05d2dbb56809`; the frozen runtime contains identical
renderer source. No field, warning, occurrence reference or recall hint was
removed to recover the threshold. In round 4, the prior-fresh population was
measured only after this design change passed the fixed matrix.

The development receipts identify local commits `63683efb0667766effe0349c2d618eed3d3008d3`
and `79f9f6033591adc6d0131a5edff85c2f2fcac783`. They have the same trees as the
published first and narrowed commits respectively: `74af48d76014f265b7676c32197f571adaceba1a`
and `0624d6c9e2bc3c1c3c243789a31fa0be9cf84d28`. All canonical replay and model
results below bind the combined public runtime `799b1ffef72598fd21f17d6583b5f11ea2841d40`.

The new question asks for separate literal `namespace` and bare `pod` strings,
nonempty pod evidence containing the original Conditions `Ready ... False` row,
and nonempty container evidence containing that container's original
`Ready: ... False` field. Generated navigation is explicitly ineligible as a
source quote. Pod evidence may additionally quote original same-pod condition or
event rows; container evidence may additionally quote its own fields or an event
whose message starts with a matching literal container field path. An event
cannot replace either mandatory current-readiness line.

Format, diagnosis and evidence are reported separately, but strict success still
requires all three. These changes address previously observed mismatches; they do
not justify retrospective credit or a causal comparison between rounds. The
display and prompt changed together, so this experiment cannot isolate the effect
of either change.

## Complete first-view token measurements

All counts use `@dqbd/tiktoken` **1.0.22**, encoding **o200k_base**. They include the
entire first observation: title, scope warning, generated index, legends, source
references, every rendered block and the actual external readback hint. The
integer margin is `floor(0.6 × native tokens) − view tokens`. Provider-reported
prompt usage is a separate measurement and is not substituted for these counts.

### Original fixed population

These inputs are unchanged from
[native capture run 47546935996](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546935996).
Only the checkout and billing views from kubectl **1.37.0 with
`--show-events=true`** were timed. The 1.32.2, default and explicit-false variants
are token and preservation replays.

| kubectl | Workload | Event option | Native tokens | View tokens | Reduction | Margin |
| --- | --- | --- | --- | --- | --- | --- |
| 1.32.2 | billing | default | 21,649 | 10,484 | 51.5728% | 2505 |
| 1.32.2 | billing | `--show-events=true` | 21,649 | 10,484 | 51.5728% | 2505 |
| 1.32.2 | billing | `--show-events=false` | 16,224 | 8,019 | 50.5732% | 1715 |
| 1.32.2 | checkout | default | 14,950 | 8,309 | 44.4214% | 661 |
| 1.32.2 | checkout | `--show-events=true` | 14,950 | 8,309 | 44.4214% | 661 |
| 1.32.2 | checkout | `--show-events=false` | 10,431 | 5,000 | 52.0660% | 1258 |
| 1.37.0 | billing | default | 16,215 | 8,423 | 48.0543% | 1306 |
| 1.37.0 | billing | `--show-events=true` | 22,584 | 11,605 | 48.6141% | 1945 |
| 1.37.0 | billing | `--show-events=false` | 16,215 | 8,424 | 48.0481% | 1305 |
| 1.37.0 | checkout | default | 10,350 | 5,046 | 51.2464% | 1164 |
| 1.37.0 | checkout | `--show-events=true` | 15,374 | 9,144 | 40.5230% | 80 |
| 1.37.0 | checkout | `--show-events=false` | 10,350 | 5,047 | 51.2367% | 1163 |

All 12 fixed variants pass. The narrowest margin is **80 tokens**, at
40.5230% reduction for checkout 1.37.0 with explicit events.

### Previous fresh capture population, replayed separately

These inputs came from
[run 47558875498](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47558875498)
and were already inspected in round 3. They are a separate replay check, not fresh
model trials or an unseen holdout. Their pod names, timestamps, event age/count
and current reasons can differ from the fixed population; the raw inputs are
never substituted into the timed comparison.

| kubectl | Workload | Event option | Native tokens | View tokens | Reduction | Margin |
| --- | --- | --- | --- | --- | --- | --- |
| 1.32.2 | billing | default | 21,667 | 11,112 | 48.7146% | 1888 |
| 1.32.2 | billing | `--show-events=true` | 21,667 | 11,112 | 48.7146% | 1888 |
| 1.32.2 | billing | `--show-events=false` | 16,242 | 8,380 | 48.4054% | 1365 |
| 1.32.2 | checkout | default | 14,951 | 8,620 | 42.3450% | 350 |
| 1.32.2 | checkout | `--show-events=true` | 14,951 | 8,620 | 42.3450% | 350 |
| 1.32.2 | checkout | `--show-events=false` | 10,438 | 5,066 | 51.4658% | 1196 |
| 1.37.0 | billing | default | 16,194 | 8,530 | 47.3262% | 1186 |
| 1.37.0 | billing | `--show-events=true` | 22,563 | 11,792 | 47.7374% | 1745 |
| 1.37.0 | billing | `--show-events=false` | 16,194 | 8,531 | 47.3200% | 1185 |
| 1.37.0 | checkout | default | 10,354 | 5,087 | 50.8692% | 1125 |
| 1.37.0 | checkout | `--show-events=true` | 15,382 | 9,185 | 40.2873% | 44 |
| 1.37.0 | checkout | `--show-events=false` | 10,354 | 5,088 | 50.8596% | 1124 |

All 12 prior-fresh replays pass. Their narrowest margin is **44 tokens**, at
40.2873% for checkout 1.37.0 with explicit events. These small margins are
reported directly; extra uncounted display text would invalidate the gate.

### New native captures on the frozen runtime

[Run 47587450397](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47587450397),
attempt 1, succeeded on exact runtime `799b1ffef72598fd21f17d6583b5f11ea2841d40`.
Both client jobs completed all 18 steps successfully. This third population is
reported separately from the fixed and prior-fresh replays and supplies no model
timing samples.

| kubectl | Workload | Event option | Native tokens | View tokens | Reduction | Margin |
| --- | --- | --- | --- | --- | --- | --- |
| 1.32.2 | billing | default | 21,745 | 11,215 | 48.4249% | 1832 |
| 1.32.2 | billing | `--show-events=true` | 21,745 | 11,211 | 48.4433% | 1836 |
| 1.32.2 | billing | `--show-events=false` | 16,270 | 8,396 | 48.3958% | 1366 |
| 1.32.2 | checkout | default | 14,978 | 8,229 | 45.0594% | 757 |
| 1.32.2 | checkout | `--show-events=true` | 14,978 | 8,229 | 45.0594% | 757 |
| 1.32.2 | checkout | `--show-events=false` | 10,449 | 4,976 | 52.3782% | 1293 |
| 1.37.0 | billing | default | 16,213 | 8,334 | 48.5968% | 1393 |
| 1.37.0 | billing | `--show-events=true` | 22,598 | 11,395 | 49.5752% | 2163 |
| 1.37.0 | billing | `--show-events=false` | 16,213 | 8,335 | 48.5906% | 1392 |
| 1.37.0 | checkout | default | 10,363 | 5,002 | 51.7321% | 1215 |
| 1.37.0 | checkout | `--show-events=true` | 15,470 | 9,031 | 41.6225% | 251 |
| 1.37.0 | checkout | `--show-events=false` | 10,363 | 5,003 | 51.7225% | 1214 |

All 12 new variants pass; the minimum is **41.6225%**, leaving **251 tokens**
for checkout 1.37.0 with explicit events. No new input replaced a pre-registered
timed input, and no new timed trial was added.

The native matrices exercise the literal default command, explicit true and
explicit false on both pinned clients. The 1.32.2 default renders Events in these
multi-pod captures; the 1.37.0 default omits them. Missing sections remain
**unavailable**, including explicit false. A rendered `Events: <none>` remains a
distinct empty observation. Neither an old Warning row nor Running phase changes
current readiness.

| Client | Artifact | ZIP bytes | ZIP SHA-256 |
| --- | --- | --- | --- |
| 1.32.2 | [15960783178](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47587450397/artifacts/15960783178) | 378,242 | `ac95a20c9cd20e2d2304d15979ab935bfecf9734b7b9238fc57120eccab4de99` |
| 1.37.0 | [15960508536](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47587450397/artifacts/15960508536) | 364,922 | `5b3edcbb55ae231ef6f5e30c3516bd820e89ba090cf3d8fe9118820410eb1734` |

Both archives contain 92 safe members; ZIP CRCs, candidate/workflow identity,
capture manifests and literal command receipts were independently verified.
Client and server versions match 1.32.2 and 1.37.0 respectively. Linux/amd64 uses
kind 0.30.0 for 1.32.2 and kind 0.33.0 for 1.37.0. Their node images are:

- `kindest/node:v1.32.2@sha256:f226345927d7e348497136874b6d207e0b32cc52154ad8323129352923a3142f`
- `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5`

Both workloads use
`busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec`.
The complete client build identities, executable checksums, server identities,
platform, Python version and 40 command stdout/stderr/exit receipts are included
in the JSON. The source recipe is the MIT-licensed
[handoff benchmark](https://github.com/gustavomhss/HuGR-Lean/blob/e698e19ae313e6985b38edaffd449488a51569cc/docs/benchmark/kubectl-pod-describe.md);
the capture modifications record the second rollout, init containers, old-warning
control, separate streams and material-state checks.

Pure parser/renderer medians, after one excluded warmup and ten measured calls,
range from **3.976–12.689 ms** for the fixed replay, **3.753–9.885 ms** for the
prior-fresh replay and **3.100–15.064 ms** for the new CI captures. These local
processing measurements exclude API/model latency and are not the K3 timing
comparison.

## Concrete original evidence

The following excerpts come from the unchanged fixed 1.37.0 explicit-events
inputs. Each line number is in its complete native describe file, not a generated
summary. Original whitespace and complete event age/count/reporter fields are
retained in the machine-readable excerpts and external original.

| Namespace / pod | Container | Original lines | Observation |
| --- | --- | --- | --- |
| checkout / `checkout-75fc6785dc-2tkq7` | `app` | 25–26, 32 | `State: Waiting`, `Reason: ImagePullBackOff`, `Ready: False`. |
| checkout / `checkout-75fc6785dc-6bgwb` | `app` | 120–122, 177 | Running with `Ready: False`; historical Warning explicitly names `spec.containers{app}`. |
| billing / `billing-77798f6588-dlw92` | `ledger` | 46–47, 53, 83, 111 | Waiting with `ErrImagePull`, container and pod readiness False; attributed readiness Warning retained. |
| billing / `billing-77798f6588-qplbs` | `ledger` | 164–166, 196, 223 | Running with container and pod readiness False; attributed readiness Warning retained. |

For checkout pod `checkout-75fc6785dc-6bgwb`, these are the actual source lines
120–122 and 177. They show why phase/state alone cannot establish readiness:

```text
    State:          Running
      Started:      Sat, 05 Dec 2026 17:18:19 +0000
    Ready:          False
  Warning  Unhealthy  29s (x25 over 75s)  kubelet            spec.containers{app}: Readiness probe failed:
```

In billing, the two unready pods belong to observed
`ReplicaSet/billing-77798f6588`. Their equal original Conditions block appears once
at view line 27, with occurrences `P1:79-85 P2:192-198`. The `ledger Ready: False`
field appears at view line 76 with original occurrences 53 and 166; both precede
the first event heading at view line 107. The other twelve observed billing pods
belong to `ReplicaSet/billing-7d4df49654` and remain a separate equality group.
No full controller replica count, owner UID or desired rollout state is inferred.

The app readiness-probe configuration in checkout is exactly equal across its
twelve observed pods. It is emitted once with all twelve source occurrences
38, 128, 212, 295, 378, 461, 544, 627, 710, 793, 876 and 959:

```text
    Readiness:    exec [test ! -f /tmp/not-ready] delay=0s timeout=1s period=2s successThreshold=1 failureThreshold=1
```

The JSON maps every occurrence to the full literal pod name, container and UTF-16
span. This equality claim concerns the rendered probe configuration, not equal
readiness outcomes. Repeated event rows retain every individual occurrence;
distinct age/count, reporter or message values are not collapsed into an invented
common event. An absent Events section remains unavailable and is not evidence
that no event happened.

Fixed checkout original SHA-256:
`7c7773a9f1b1c10cb5a02622214a69d321cea2947f0ccd1a046f94a86c6253e4`.
Fixed billing original SHA-256:
`32d9113f0ed5611473cc6c561bd14ce15a60bfd287bf4caea53cf58cecfcb90f`.

## Independent preservation and validation

The independent decoder verified all 24 replay views and recounted 48 token
strings. It checked 17,450 UTF-16 source spans, 1,347 whole-group shared-field
claims and 26,066 visible nonidentity observation-line occurrences, with zero
mismatches. It independently resolves group namespace plus bare pod identity,
checks complete regular/init container sets and verifies that 5,976 observed
readiness/state lines precede historical event blocks. Exact line text,
multiplicity, ownership and every shared-field witness remain intact.

All 24 external original-file readbacks match their raw inputs byte for byte.
The new native capture audit adds 12 readbacks, 24 independent token-string
counts, four stable before/after material-state sets and a separate complete
visible-observation check. These are controlled-source and external-artifact
proofs. They do not authenticate arbitrary native boundaries or make the visible
view a lossless self-contained replacement.

The focused TypeScript parser/view/visible/preflight suite passed **43 tests**.
Typecheck, build and structure passed. A preservation mutation removing shared
Conditions was detected; the source was restored byte for byte. The prospective
rubric's mutations removed the event-kind check, required container readiness and
required pod readiness in turn; each was detected and restored exactly. The
protocol review confirms that the historical question and judge/oracle ASTs were
not modified and that the published round-4 question exactly matches the runner.

The offline Python rubric/input/export suite passed **61 tests**, and the direct
OpenRouter runner suite passed **10 tests** locally before publication. Native
capture CI also ran 61 Python tests and 46 focused TypeScript tests per client;
the latter includes three profile-selection controls in addition to the 43
kubectl-focused cases. No extra model calls were used for these checks.

The replay audit receipt has SHA-256
`7ae4f208fcc4cdd709a7776c72afd16270be0331ca328dda6abfa48229c76bad`;
the new native CI audit receipt has SHA-256
`9fe426a7ec0216a63575d7a751bfdd6866106d79e974e5f3593bcf0bada7e8d8`.
The two preservation receipts hash to
`43bad24899cab08410fda818e6ef30c4a5d6de436ec7148735fcf5b0da161c70`
for the view and
`cf0965980e3e37b4046010d56d56c6534b7ade47ffcd9d75824a2d22d7ddc510`
for the rubric. The evidence JSON embeds these receipts, their source hashes and
the full matrix of checks.

## Completed Nemotron comparison

All **30/30 planned requests** completed with HTTP 200, unique generation IDs,
normal completion, API-reported model
`nvidia/nemotron-3-ultra-550b-a55b:free`, provider `Nvidia`, explicit usage,
zero reasoning tokens and reported cost zero. Native describe and candidate each
produced **10/10 strictly correct diagnoses**. Warning events produced **10/10
correct abstentions**, which do not identify currently failing pods.

The same frozen prompt and settings were used for every arm, with five fresh
requests per arm/workload and seed 69819 order. Each request contained one system
message and one observation, without conversation history, tools, recall,
redirects, client retries or provider fallback. Temperature was 0, completion
limit 4,096 tokens, reasoning disabled and all price caps zero.

The timing interval runs from HTTP request start to complete non-streaming
response, including transport and provider latency but excluding local view
generation and preflight. The protocol assigns 60,000 ms to a wrong, invalid,
failed or timed-out attempt. Every answer here passed, so the penalty-based
median equals the actual response median; no timeout penalty was applied.

| Workload | Arm | Strict correct | Time-to-correct median (s) | HTTP median (s) | HTTP range (s) |
| --- | --- | --- | --- | --- | --- |
| billing | native | 5/5 | 8.516 | 8.516 | 8.113–10.358 |
| billing | candidate | 5/5 | 9.026 | 9.026 | 8.076–10.520 |
| billing | warnings | 5/5 | 6.676 | 6.676 | 5.978–7.904 |
| checkout | native | 5/5 | 7.813 | 7.813 | 7.774–32.204 |
| checkout | candidate | 5/5 | 8.510 | 8.510 | 7.993–14.114 |
| checkout | warnings | 5/5 | 6.874 | 6.874 | 6.314–7.039 |

Both required native comparisons **fail the speed condition**. Billing candidate
median is 9,026.327335 ms versus native 8,516.100064 ms: **5.9913% slower**.
Checkout candidate median is 8,509.765927 ms versus native 7,812.522214 ms:
**8.9247% slower**. Equal correctness and reduced input tokens therefore do not
meet K3. The 32.204-second native checkout response remains in the data; it was
neither removed nor substituted. Five samples per arm provide the declared
operational comparison, not a broad statistical performance claim.

The Warning-only first observations contain 284 tokens for billing and 312 for
checkout. Their shorter correct responses are explicit abstentions about current
readiness and per-pod describe-event availability. They cannot replace the full
diagnosis task or serve as a missing LeanCTX command-path arm.

An independent completed-trial audit verified **1,447 assertions**, all 120 trial
files, exact submitted observations, API identities/usage, strict answers,
diagnostic dimensions and aggregate arithmetic, with zero mismatches. No
renderer, question, scorer, model settings or schedule changed after the run
started; no trial was retried or re-scored under a revised rubric.

After all 30 results were saved, the outer wrapper failed during its credential
artifact scan because `git ls-files` quoted a Unicode fixture path. The wrapper
exit is **1**; the child's exit code was not persisted and remains **unknown**.
This bookkeeping failure does not replace the independently verified request and
response records with an inferred successful process exit. A separate repair
used NUL-delimited paths, scanned 3,706 files with zero credential-pattern matches
or read errors, verified the unchanged plan and clean runtime, and made **zero
additional inference requests**. The original failure and repair receipt are
retained in the evidence JSON and external bundle.

### Strict correctness and diagnostic dimensions

| Workload | Arm | Format | Diagnosis / abstention | Evidence |
| --- | --- | --- | --- | --- |
| billing | native | 5/5 | 5/5 | 5/5 |
| billing | candidate | 5/5 | 5/5 | 5/5 |
| billing | warnings | 5/5 | 5/5 | 5/5 |
| checkout | native | 5/5 | 5/5 | 5/5 |
| checkout | candidate | 5/5 | 5/5 | 5/5 |
| checkout | warnings | 5/5 | 5/5 | 5/5 |

All three dimensions pass for every scored answer. Native and candidate answers
provide the exact canonical namespace/pod and implicated-container sets and
literal current-readiness evidence at both levels. The native and candidate
answers are not credited for generated index text. In the Warning arm, the
dimension labels assess the required abstention, not readiness diagnosis.

The dimensional report is descriptive and does not relax the strict primary
score. In particular, empty evidence arrays have valid array types but fail the
evidence requirement, and wrong or missing identity cannot earn strict credit.
No round-3 answer was repaired, normalized or regraded. The new prompt and new
layout were tested together on reused inputs, so cross-round score differences
cannot establish the isolated value of the layout change.

### Provider usage, cache and interpretation

| Workload | Arm | Prompt tokens, five requests | Completion tokens | Reported cached prompt tokens |
| --- | --- | --- | --- | --- |
| billing | native | 144,800 | 1,010 | 105,216 |
| billing | candidate | 79,410 | 1,010 | 52,608 |
| billing | warnings | 3,980 | 140 | 0 |
| checkout | native | 99,040 | 949 | 70,144 |
| checkout | candidate | 63,135 | 965 | 35,072 |
| checkout | warnings | 4,075 | 140 | 0 |

The provider reports **394,440 prompt tokens**, **4,214 completion tokens** and
**398,654 total tokens**, with cost zero. Every response explicitly reports a
cache counter; **16/30** report positive cached input, totaling **263,040 tokens**.
The catalog advertised `supports_implicit_caching:false`, but the observed usage
counters take precedence over assuming cold requests. These are not cold-cache
latency measurements. Stateless conversation requests do not guarantee an empty
provider prefix cache.

API prompt totals include the common instruction and provider token accounting;
they differ from the pinned o200k first-observation counts used by the token gate.
The actual cached contribution and HTTP/network variance remain part of this
experiment's limits. No hidden internal provider timing or retry behavior is
inferred from the public response.

## K1–K6 acceptance record

| Gate | Fourth-round evidence | Outcome and remaining requirement |
| --- | --- | --- |
| **K1 · Identity/admission** | Literal default/true/false commands captured with pinned native clients; original argv receipts retained. | **NOT IMPLEMENTED.** No installed Bash/Zsh alias/flag/executable/descriptor routing or one-activation admission proof. |
| **K2 · Replica evidence** | All 36 controlled views preserve exact observations, pod/container identities, full-group equality and version-specific event availability. | **CONTROLLED CAPTURES VERIFIED; ARBITRARY OWNERSHIP UNRESOLVED.** No general native-boundary admission claim. |
| **K3 · Measured value** | Fixed 12/12, prior-fresh 12/12 and new-capture 12/12 pass ≥40%. All 20 full-observation model answers pass strict diagnosis/evidence; 10 warning answers correctly abstain. | **VALUE GATE NOT MET; LEANCTX BLOCKED.** Candidate correct-answer medians are slower than native in both workloads; the required LeanCTX command arm is unavailable. |
| **K4 · Recoverability** | 36 exact external original-file readbacks and UTF-16 source checks. | **EXTERNAL ARTIFACT ONLY.** No lossless self-contained default view, production receipt or RawStore fault/capacity/expiry acceptance. |
| **K5 · Process safety** | No kubectl process integration was added. | **NOT RUN.** Feature-specific pipe/redirect/stderr/exit/signal/SIGKILL and exactly-once terminal preservation remain unproved. |
| **K6 · Installed proof** | Frozen-runtime native capture CI succeeds; focused tests and preservation mutations pass. | **NOT RUN.** No packed one-activation terminal/native-harness proof without an adapter. |

LeanCTX 3.12.13 remains pinned to source
`d47f9783f1c214b81bd0e2111d6db7edccdbb1ce`. Its prior native command-path attempt
exited 126 before executing the controlled replay command. Its policy grant
requires the genuine human authorization route; no allowlist, trust entry,
manufactured approval or retry of the denied command was used. The stdin-only
preview is not a qualifying comparator. Its preserved diagnostic stderr hashes to
`9963b0f7ad0271187d2a7df0aec0f590f0146e209c1e3fa76d249543420c14ed`.

The previous controlled boundary observation remains a limitation; it did not
prove that a real Kubernetes API server admits the authored ambiguous object.
Additional boundary work previously stopped by automatic approval review remains
unperformed and was not retried or rerouted in this round. This report makes no
new boundary or production ownership claim. See the
[third-round limitation record](kubectl-pods-round-3-2026-12-05.md#why-k2-still-blocks-production-admission).

The collector, launcher, dispatcher, core I/O and RawStore remain unchanged by
this round. Native capture CI does not prove a packed one-activation terminal or
native-harness route. The final documentation commit receives its own exact-SHA
verification receipt in the PR; the runtime capture run above is not relabeled
as that later verification. Keep [PR #195](https://github.com/gustavomhss/HuGR-Lean/pull/195)
in draft for review, with no merge, tag or release.

## Evidence identities and delivery

| Identity | Value |
| --- | --- |
| Frozen runtime | `799b1ffef72598fd21f17d6583b5f11ea2841d40` |
| Runtime tree | `80ab6683612743b028fa1b60a0fff82cfbba0f1f` |
| Renderer SHA-256 | `07ec741c73087c03c70325c520012e5929696a8c6c3d88a0f208e07609d8cc6c` |
| Protocol document SHA-256 | `0970231f2d8bc01edc8f80377ac1188e2728050fbbdbd21476c274bf5a9908f2` |
| Question SHA-256 | `65a5806586657367f1c5174918000140ff74bec75e0fa4850a7977a093d899fd` |
| Frozen plan SHA-256 | `ac7526dc09c24895a33aa1b2f0772e2d63a1903d2a24b06c83a6ae4a4bbe7978` |
| Completed results SHA-256 | `225cbd1ac0148b27e20db3617ccdf8773715e91b91c0038c6d4aa35c4ff9954e` |
| Independent trial audit SHA-256 | `8a0406cf2e81269ebb8bd2a7dc53654cd7d7dd8134677ebd6bcd878864ac9576` |
| Execution/scan repair receipt SHA-256 | `76cb7b8b490ed617a00b266c1ebe88f4942998235852378e0eaec6b5f75efcab` |
| This evidence JSON SHA-256 | `a0d48d2a38e5045a03a64019605abaa87de23e5a49ac0261a51b3848a5fa12c6` |

The JSON contains complete source hashes, every raw/view/truth/recall identity,
all six arm/case results, all 30 parsed API responses and answers, all 120 trial
file hashes, the full schedule and audit receipts. Its plan projection excludes
the complete source oracle and raw capture text. Request bodies are referenced
by path, size and hash rather than copied into Git; the external bundle retains
them with the unchanged native captures and proof logs.

The complete external `kubectl-round4-evidence.tar.gz` bundle is **4,277,900 bytes**,
with 824 payload files and 826 archive members. Its SHA-256 is
`af1f9f423ace2db4c0d1941f004a3720b219b6b59b31a3ea9162979f520982e3`;
the manifest SHA-256 is
`33380467a65e01ed96f6d46a26338be81d4b7a78cbfaff84b4dd97bf4d162f7c`.
Every payload hash and archive member was verified. The delivery scan found no
credential or signed-URL patterns. The bundle includes the raw fixed/prior-fresh
inputs, new native captures, all 30 request/response pairs, trial answers/results,
audit notes and the wrapper-failure/repair receipts. Repository-backed source and
documentation are delivered through Git instead of duplicated in this archive.

The final documentation SHA, exact-SHA Linux verification and packed artifact
identity belong to the final PR receipt. This report binds
the frozen experimental runtime and does not claim that a later documentation
commit was already tested when these measurements were taken. Work remains on
`codex/lean-kubectl-pods`, independently of the Actions feature branch, against
`delivery/github-ready` at `0639699d0db929d31ba139e3785dfdab2b0237bf`, from handoff
`e698e19ae313e6985b38edaffd449488a51569cc`.
