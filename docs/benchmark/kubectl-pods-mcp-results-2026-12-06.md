# Kubectl pods: prototype measurements, 2026-12-06

> Historical report under the original K3 requirement. The user subsequently
> approved the [native-only gate amendment and re-evaluation](kubectl-pods-native-gate-2026-12-06.md).
> The recorded measurements and the historical statuses below are unchanged.
> The revised prototype value gate passes; native source ownership and activation
> remain unaccepted. New self-contained views have separate measurements.

**K3 remains BLOCKED; activation remains disabled.** All twelve new native
token measurements pass 40%. The required external command-path comparison did
not complete, and no new four-arm timed experiment was run. The disposable
collection resources were removed successfully. The retired collection and
transport implementation is not part of the product feature.

The capture and control implementation SHA is
[`3a159cdef2a6db263502d491bfa179d0db7121d0`](https://github.com/gustavomhss/HuGR-Lean/commit/3a159cdef2a6db263502d491bfa179d0db7121d0).
This report belongs to [draft PR #195](https://github.com/gustavomhss/HuGR-Lean/pull/195),
against `delivery/github-ready`. Later workflow/documentation commits do not
inherit this SHA's CI identity. The [K1–K6 acceptance requirements](../KUBECTL-PODS-BRIEF.md) remain unchanged.
Original collection diagnostics are retained in the [historical records](kubectl-pods-records.md).

## Contract status at this recorded round

| Requirement | Current result | Evidence and remaining boundary |
| --- | --- | --- |
| K1: native admission | Not accepted | Controlled native commands are captured; kubectl process admission and an installed activation are not implemented or proved. |
| K2: evidence and grouping | Partial, controlled prototype | Both workloads preserve literal pod/container evidence and equality witnesses within observed ReplicaSets. Both client jobs pass 57 focused tests. This does not establish arbitrary native ownership or every unsupported-output boundary. |
| K3: measured value | **BLOCKED** | New token gates pass 12/12. The separate `774ea01` experiment wins both native medians at equal correctness. Genuine external comparator observations and the new four-arm timing experiment are absent. |
| K4: recovery | Not accepted | External original copies match the captured bytes in all twelve measurements. Their receipts explicitly say `selfContained: false` and `productionReceipt: false`; this is not default self-contained recovery. |
| K5: process safety | Not run for this feature | No kubectl activation proof for pipes, redirects, signals, partial failures, closed descriptors or collector SIGKILL. Successful kind cleanup is not that proof. |
| K6: installed terminal/harness | Not run for this feature | No single `hugr-lean on` activation demonstrated with the same command in a terminal and a harness's native tool. Generic test infrastructure is not a product integration proof. |

## New native token measurements

[Native capture CI 47690640251](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47690640251)
passed on the capture SHA above for kubectl 1.32.2 and 1.37.0. Each job passed
57/57 focused tests, with zero failures or skips. The four case/client capture
validations report unchanged material state; all twelve truth checks report
`verified` with no mismatches. These are fresh captures of reused workload
designs, not new unseen holdouts or model trials.

Counts use `@dqbd/tiktoken` 1.0.22, `o200k_base`, and include the entire first
view and its actual recovery hint. Reduction is `1 - view/native`.

| kubectl | Case | Event option | Native tokens | View tokens | Reduction |
| --- | --- | --- | ---: | ---: | ---: |
| 1.32.2 | billing | default | 21,664 | 10,609 | 51.0294% |
| 1.32.2 | billing | `--show-events=true` | 21,664 | 10,609 | 51.0294% |
| 1.32.2 | billing | `--show-events=false` | 16,241 | 8,039 | 50.5018% |
| 1.32.2 | checkout | default | 14,948 | 8,246 | 44.8354% |
| 1.32.2 | checkout | `--show-events=true` | 14,948 | 8,246 | 44.8354% |
| 1.32.2 | checkout | `--show-events=false` | 10,429 | 4,849 | 53.5047% |
| 1.37.0 | billing | default | 16,176 | 7,703 | 52.3801% |
| 1.37.0 | billing | `--show-events=true` | 22,543 | 10,821 | 51.9984% |
| 1.37.0 | billing | `--show-events=false` | 16,176 | 7,704 | 52.3739% |
| 1.37.0 | checkout | default | 10,371 | 5,076 | 51.0558% |
| 1.37.0 | checkout | `--show-events=true` | 15,396 | 9,185 | **40.3416%** |
| 1.37.0 | checkout | `--show-events=false` | 10,371 | 5,077 | 51.0462% |

The smallest margin above the threshold is only 0.3416 percentage points.
No general savings guarantee follows from this finite corpus. In 1.32.2,
default and explicit true each render Events for all 12 checkout and 14 billing
pods. In 1.37.0, default renders none of those sections; explicit true renders
all of them. Explicit false renders none in either version. Missing sections
remain **unavailable**, not empty. Identical native bytes can have different
view counts because the recovery hint names the exact variant's original file.

The versioned artifacts contain complete byte counts, raw/view hashes,
truth receipts, equality witnesses and the external recovery copies in
`kubectl-pods-v<version>/{captures,measurements}`. Their `measurements/metrics.json`
SHA-256 values are:

- 1.32.2: `1dba9a5a9577ba0528a667a68f74464b96a5cf5bcaee859ac4f654a4d40a1815`.
- 1.37.0: `0706dab3d1289f09649754bb94ab79e42c6f7d642b6e5c104c8a206631be58b5`.

### Current literal evidence examples

These examples come from the new **1.37.0 explicit-events native captures**,
not from the missing external comparator observation. Line numbers are one-based in each
artifact's `captures/<case>/pods-events.txt`.

| Namespace/pod | Container | Original container Ready line | Original pod Conditions line |
| --- | --- | --- | --- |
| `checkout/checkout-75fc6785dc-874sk` | `app` | 122 | 152 |
| `billing/billing-77798f6588-txm8b` | `ledger` | 166 | 196 |

Both selected containers render `State: Running` while their current Ready
field is False. The exact readiness lines, JSON-escaped to preserve indentation,
the final newline and the condition row's trailing space, are:

```json
"    Ready:          False\n"
"  Ready                       False \n"
```

The checkout source SHA-256 is
`6413d65e3e32d3921cfdb0eed020904ec1e687cdf5861df5d3832b127b072338`;
the billing source SHA-256 is
`fc5e3ee6d0b5e4048166f106b76c4d96e314b64ec7f3ae570520f88b4d98eacb`.

As an equality example, the exact field `Priority:         0\n` has 12
source witnesses in checkout's `ReplicaSet/checkout-75fc6785dc` group. Billing
keeps separate groups for `ReplicaSet/billing-77798f6588` (2 witnesses) and
`ReplicaSet/billing-7d4df49654` (12 witnesses). It displays the proven-equal
field once per group. The `measurements/<case>/pods-events.evidence.json`
files retain every witness's pod, field, source line and span; equal text does
not merge the two billing ReplicaSets.

## Incomplete comparison

The external collection did not produce a qualifying command-path observation:
no kubectl child executed through the comparator and no model request was made.
The first collection window expired without a submitted response. A later
attempt also expired; its relay recorded a transport GET failure at that limit.
Both failed observations remain recorded. No response was invented or reused.

These are collection diagnostics, not time-to-correct-answer samples. They do
not satisfy K3 or permit activation. Original requests, process receipts,
transport diagnostics, binary provenance and unmodified collection artifacts
remain in the [historical records](kubectl-pods-records.md). The retired transport
checks are not included as product acceptance evidence.

## Earlier inference results, kept separate

The [explicit-identity experiment](kubectl-pods-explicit-identities-2026-12-06.md)
reported in [PR #195](https://github.com/gustavomhss/HuGR-Lean/pull/195) remains a
**separate 30-request experiment at
`774ea01c72c90e3f495926a49c2a8480c5996cad`**, on the original fixed native corpus.
It used Nemotron 3 Ultra, Nvidia only, five fresh requests per arm/case and the
unchanged R4 question. All native/candidate diagnoses were correct; Warning
answers were correct abstentions, not diagnoses.

| Case | Fixed native → candidate tokens | Reduction | Correct native / candidate | Median HTTP time-to-correct, ms |
| --- | --- | ---: | --- | --- |
| billing | 22,584 → 11,374 | 49.6369% | 5/5 / 5/5 | 9,078.122743 → 8,385.019865 |
| checkout | 15,374 → 9,011 | 41.3881% | 5/5 / 5/5 | 10,716.636255 → 10,362.317575 |

The candidate medians were 7.6349% and 3.3062% faster. Checkout's candidate
**mean was worse**: 12,389.267759 ms versus native 11,475.269066 ms; candidate
maximum 21,690.134287 ms versus native 15,467.212788 ms. No uniform or tail-speed
improvement is claimed. Those timings exclude command execution/view generation;
16/30 provider responses reported positive cache usage. They are not pooled
with the fresh captures or the expired MCP attempt.

That experiment's frozen plan SHA-256 is
`6bb2690f889a4c4c8c979d86ee48bce52f9b2d9a46101aa60ffe4a03d0a61b20`;
raw results SHA-256 is
`3e75f60993899d161803e536cabc0711b46ef9a5f16de32a3dcd7a3fa75498da`.

## Native artifact identities and review boundary

The native ZIPs were downloaded and independently rehashed:

| Artifact | Bytes | ZIP SHA-256 |
| --- | ---: | --- |
| [Native 1.37.0, 3a159cd](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47690640251/artifacts/16004497636) | 458,107 | `a30bda3d6fd492756023e91b21252f2dff7c1d41c6bbf34f5d27f6858f1a5ead` |
| [Native 1.32.2, 3a159cd](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47690640251/artifacts/16005346008) | 477,509 | `bf7a28142ef916d21347d65659be19bf9dcb98584aae098f8c097541bbed272a` |

[Linux CI 47692607110](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47692607110)
subsequently passed on `365a20b98fe5f394f4e025e73649f79ab3734789`:
2,180 main tests passed, zero failed and two were skipped; the historical eight
Python suites passed 145 offline tests. That run includes the now-retired
collection test infrastructure and belongs only to its stated commit. The
separate Docker harness job was skipped and supplies no kubectl K6 proof.

The installed `hugr-lean-0.7.0.tgz` from that run is 283,565 bytes, SHA-256
`842d41ac517493f1c63d5c4d6f6dc28068a4da94fc2a3f825200f00dae97d837`.
The identity receipt verifies candidate, workflow, event and checkout at the
same commit. Documentation or tooling cleanup does not inherit this CI identity;
validation of a later commit must be recorded with its exact SHA in the PR.

The [historical records index](kubectl-pods-records.md) identifies the intact
original reports and diagnostics, including their hashes. Capture evidence
belongs to `3a159cd`; inference evidence belongs to `774ea01`. The PR remains
draft for review, with no merge, tag, release or kubectl activation.
