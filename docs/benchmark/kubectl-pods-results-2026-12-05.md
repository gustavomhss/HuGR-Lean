# kubectl replica comparison: prototype review, 2026-12-05

This is the historical first-round report. The [second-round report](kubectl-pods-round-2-2026-12-05.md)
records the later layout, fixed-input replay and continuing acceptance blockers.

## Decision

**Do not activate this prototype.** The first native two-workload experiment misses
K3's 40% token-reduction bar in both default-command cases. The required external comparator
command-path comparison is policy-blocked, and the fixed real model provider
refused the independent inference probe because its free usage limit was reached.
There are no valid model-answer timings or correctness scores to report.

The prototype also has a demonstrated source-ownership limitation: a complete pod
record embedded in an unescaped multiline event message can be mistaken for a real
second pod. Controlled fixture results do not establish arbitrary-input K2 safety.
This is a research result and a review checkpoint, not supported kubectl behavior.

Draft PR: [#195](https://github.com/gustavomhss/HuGR-Lean/pull/195), based on
`delivery/github-ready`. Worktree originated at handoff
`e698e19ae313e6985b38edaffd449488a51569cc`. No Actions-branch commits were imported.
The launcher, dispatcher, core I/O, RawStore, package exports and existing verify
workflow remain unchanged. No merge, tag or release is authorized by this report.

## What is implemented

`prototypeKubectlPods` is a pure offline parser and view. It groups observed pods
only when namespace, literal ReplicaSet controller, labels and container identities
are compatible. Each differing field retains its pod, container when known, exact
original text, one-based line number and half-open UTF-16 source range. Exactly
equal fields appear once per group, with source witnesses for every group member.
Counts always describe observed pods; no desired replica count or causal diagnosis
is inferred.

Current readiness comes from the rendered Conditions and container Ready fields,
not phase Running or the existence of an old warning. Missing fields stay unknown.
An absent Events section is unavailable; a rendered `Events: <none>` means kubectl
listed none. Every rendered event remains literal, including distinct repeated
events, age/count and reporter. Container attribution requires the native message
column to begin with an explicit, recognized container field path. Quoted or
interior paths, an unknown container and v1.32.2 unattributed messages stay unknown.

The parser is intentionally not registered. It accepts known-complete successful
captures as input, not arbitrary live stdout. It does not authenticate command
identity, resource aliases, namespace/selector flags, termination or descriptors.
It does not modify the command, kubeconfig, context, permissions or API traffic.

## Acceptance before and after

| Gate | Before this change | Current outcome and limit |
| --- | --- | --- |
| K1 · Identity/admission | No kubectl feature; native execution | **NOT IMPLEMENTED.** No runtime route, Bash/Zsh admission or alias/function/custom-executable claim. Native capture commands are recorded unchanged; installed identity remains held back. |
| K2 · Replica evidence | No comparison view | **PARTIAL / adversarial boundary FAIL.** Controlled two-workload evidence, exact equality, readiness and event handling are checked. Full-record multiline spoof remains unsafe; it blocks activation independently of K3. |
| K3 · Measured value | No candidate measurements | **FAIL + BLOCKED.** Default 1.32.2 reduction was 24.49% / 29.18% in the first run. External comparator exit 126; real model quota refusal. No faster-correct-answer claim. Final per-client measurements are below. |
| K4 · Recoverability | Existing RawStore mechanisms | **PROTOTYPE COPY VERIFIED ONLY.** Exact saved bytes are read back and SHA-256 checked before rendering; every source span/equality witness is validated. The view is not self-contained. Default/opt-in receipts, invalid UTF-8/capacity/expiry/read/save faults for a kubectl route are unproved. |
| K5 · Process safety | Existing global/raw process invariants | **NOT IMPLEMENTED for kubectl.** Baseline focused suite passed 68/68. No new collector, pipe/redirect behavior or signal routing. Kubectl-specific SIGKILL, response exchange, exactly-once PTY and stderr/exit proofs were not run because K3 blocks integration. |
| K6 · Installed proof | No installed kubectl comparison | **PROTOTYPE VALIDATION ONLY.** Typecheck, build, structure, focused tests, mutation/restoration and hosted exact-SHA checks are recorded. One activation in terminal plus a real harness shell tool remains unproved and held back. |

Passing generic CI means the research code compiles and preserves existing tested
behavior. It does not promote any blocked acceptance row to PASS.

## Native capture method

The isolated kind recipe creates `checkout` with 12 observed siblings, then changes
one pod's app image and fails another pod's readiness probe. Held-out `billing`
uses different pod/container names, an init container, 12 old ready replicas and
two new unready replicas from a second ReplicaSet. An old pod is briefly made
unready and restored before capture, leaving a genuine historical warning.

For each client, the scripts capture the untouched default `describe pods` command,
explicit `--show-events=true`, explicit false, and `kubectl events --types=Warning`.
Original stdout, stderr, exit code, argv, hashes, client/server versions, workloads,
pod truth before/after and event truth are kept outside Git in CI artifacts. No
synthetic text is presented as a native capture. Kubeconfig remains outside the
artifact root and is removed with the disposable cluster.

The 1.32.2 pair uses kind 0.30.0 from the handoff recipe. Kind 0.30.0 failed against
Kubernetes 1.37.0 because it generated the removed kubeadm v1beta3 configuration.
That failed run is retained. The 1.37.0 pair now uses pinned kind 0.33.0, whose
[official release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
names the same pinned 1.37.0 image; the client and server image were not downgraded.

## Measurements

See [archived machine-readable evidence](kubectl-pods-records.md#historical-json-records) for all hashes,
per-input counts, pure-renderer latency samples, source/readback checks and run IDs.
The final table is generated from original capture artifacts and counts the actual
recall hint in the first view. Tokenizer: `@dqbd/tiktoken@1.0.22`, `o200k_base`.
The 40% threshold is applied per case, not to an aggregate average.

| Client | Case | Events flag | Native tokens | First-view tokens | Reduction | ≥40% |
| --- | --- | --- | ---: | ---: | ---: | --- |
| v1.32.2 | billing | omitted | 21,649 | 14,626 | 32.44% | FAIL |
| v1.32.2 | billing | true | 21,649 | 14,626 | 32.44% | FAIL |
| v1.32.2 | billing | false | 16,224 | 8,773 | 45.93% | PASS |
| v1.32.2 | checkout | omitted | 14,950 | 11,322 | 24.27% | FAIL |
| v1.32.2 | checkout | true | 14,950 | 11,322 | 24.27% | FAIL |
| v1.32.2 | checkout | false | 10,431 | 6,560 | 37.11% | FAIL |
| v1.37.0 | billing | omitted | 16,215 | 9,398 | 42.04% | PASS |
| v1.37.0 | billing | true | 22,584 | 16,341 | 27.64% | FAIL |
| v1.37.0 | billing | false | 16,215 | 9,399 | 42.04% | PASS |
| v1.37.0 | checkout | omitted | 10,350 | 6,506 | 37.14% | FAIL |
| v1.37.0 | checkout | true | 15,374 | 11,875 | 22.76% | FAIL |
| v1.37.0 | checkout | false | 10,350 | 6,507 | 37.13% | FAIL |

Capture and measurement run: [47546935996](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546935996), both jobs successful on exact code SHA `ccdbd5bed0a1b9d8fe9427f974817a631e9cd904`.

Artifacts: [kubectl 1.32.2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546935996/artifacts/15944056440), [kubectl 1.37.0](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546935996/artifacts/15944501240).

Pure parser/view median latency ranged from 0.882 to 5.583 ms in these hosted measurements; this excludes process interception, storage, shell/harness and model inference.

| Client | Case | Warning-events bytes | Tokens | SHA-256 |
| --- | --- | ---: | ---: | --- |
| v1.32.2 | checkout | 1,222 | 365 | `f64c55f4eecfe256485f78df3ce512fbb61278c7e15906bdd59e3c55de20c1ed` |
| v1.32.2 | billing | 1,216 | 339 | `1d30a73c92c5b8ba0331192c72024d2116aaedcca2c5b56dfefa1c1b0c3cb61a` |
| v1.37.0 | checkout | 1,029 | 312 | `251e85a6b230a218438b9af93b97be73c825e636380459d1f75a96d24bd6b2a3` |
| v1.37.0 | billing | 1,017 | 284 | `add1608a59ffbe4564f08b991c186d5f3b41212d8e8f4afd8686d4e43cdb1869` |

The initial run at `ab133302f59f7a2de2db36da78eaee78075ca7df` also remains available:
[run 47546352069](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546352069).
On 1.32.2, checkout default used 14,952 native tokens and 11,291 view tokens
(24.49% reduction); billing used 21,793 and 15,433 (29.18%). Both were below target.
Explicit true also failed both cases. Explicit false passed billing only (41.75%);
checkout was 37.21%. Event ages can change between live calls; byte recovery is
compared with the original from the same captured invocation, not a different run.

### Practical warning-events alternate

Native warning events are much shorter, but do not contain current pod/container
readiness. The held-out workload deliberately retains an older warning for a pod
whose current Ready is true. The warning-only workflow therefore cannot answer
the fixed current-readiness question by itself. Its measured input sizes and hashes
are included in the evidence JSON; no model comparison was completed.

### Actual source examples

**checkout: Image pull; pod `checkout-75fc6785dc-2tkq7`, container `app`.**

`pods-events.txt`, original lines 32 and 90:

```text
    Ready:          False
  Warning  Failed     16s (x2 over 44s)  kubelet            spec.containers{app}: Error: ImagePullBackOff
```

**checkout: Readiness; pod `checkout-75fc6785dc-6bgwb`, container `app`.**

`pods-events.txt`, original lines 122 and 177:

```text
    Ready:          False
  Warning  Unhealthy  29s (x25 over 75s)  kubelet            spec.containers{app}: Readiness probe failed:
```

The `app` Command field is shown once for its 12-pod group. All 12 original source blocks are exactly equal; the first witness is pod `checkout-75fc6785dc-2tkq7`, line 22.

**billing: Image pull; pod `billing-77798f6588-dlw92`, container `ledger`.**

`pods-events.txt`, original lines 53 and 114:

```text
    Ready:          False
  Warning  Failed     2s                 kubelet            spec.containers{ledger}: Error: ErrImagePull
```

**billing: Readiness; pod `billing-77798f6588-qplbs`, container `ledger`.**

`pods-events.txt`, original lines 166 and 223:

```text
    Ready:          False
  Warning  Unhealthy  1s (x18 over 34s)  kubelet            spec.containers{ledger}: Readiness probe failed:
```

The `ledger` Command field is shown once for its 12-pod group. All 12 original source blocks are exactly equal; the first witness is pod `billing-7d4df49654-2pg5h`, line 268.


## Comparator and model blockers

[The K3 protocol](kubectl-pods-k3-protocol.md) records fresh-session scheduling,
scoring and the unresolved comparison. The external command-path attempt exited
126 with empty stdout before executing its controlled replay. Its policy was not
changed and the command was not retried. A separate stdin-only preview does not
count as the required command-path comparison. The [historical records](kubectl-pods-records.md)
preserve the exact original diagnostics and hashes.

Official OpenCode 1.18.17 reached `opencode/big-pickle`, but the provider returned
`Free usage limit reached`. No assistant answer or provider token usage was
obtained. This infrastructure probe is not a benchmark trial or a 60-second
native/candidate score. Five-session correctness, median time to correct answer,
recall costs and full-workflow model tokens are **NOT MEASURED** for all renderers.

## Verification and reproduction

Historical corpus: all six SHA-256, byte and line counts in the handoff reproduced
exactly. All six remain native in this prototype: unrelated owners do not make a
replica group; empty/single-pod inputs are not reduced; unsupported Istio multiline
annotation grammar declines. There is no claimed reduction for those controls.

Local checks: typecheck/build/structure pass; 12 focused prototype tests pass;
68 baseline global-shell/global-Docker/raw-fault/TTL tests pass. The preservation
probe removed exact field equality, failed the protecting shared-fields test,
restored the original file byte for byte, then passed the test. The restored source
SHA-256 is `621370a30686a1e4a96b96145eea787459ffcee7340d73bad3b4bbdb2414b1d4`.
Partial-spoof tests are not a proof against the full-record attack documented above.

```bash
npm ci
npm run typecheck
npm run build
node --import tsx --test tests/kubectl-pods.test.ts

# Needs Docker plus the pinned kubectl/kind pair; output directory must be new.
bash scripts/kubectl-pods-capture.sh --output "$CAPTURE_ROOT" \
  --kubectl "$KUBECTL_BIN" --kind "$KIND_BIN"
npm install --prefix "$BENCH_DEPS" --ignore-scripts --no-save @dqbd/tiktoken@1.0.22
node --import tsx scripts/kubectl-pods-benchmark.mjs \
  "$CAPTURE_ROOT" "$VIEW_ROOT" "$BENCH_DEPS"
```

Hosted captures and final exact-SHA CI are linked from the PR. Raw capture files
are not committed. Review artifacts include the full first views and matching
`.original.bin` recovery copies. The package version is unchanged.

## Narrowed next design

Before any activation work, resolve the full-record multiline ownership problem
using only allowed evidence. Another heading heuristic is insufficient. Retain
the current failing inputs and hashes as controls. Investigate a smaller first-view
layout that factors display overhead and equal configuration without hiding
required differences or claiming self-contained recovery from an external file.
Re-measure both workloads with the recall/reconstruction cost included. Only a
legitimate, complete K3 experiment may authorize work on K1/K4/K5/K6 integration.

**Stop for review at this draft. Do not merge, tag or release.**
