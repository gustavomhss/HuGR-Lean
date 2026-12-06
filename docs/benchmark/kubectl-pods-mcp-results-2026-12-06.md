# Kubectl pods: MCP collection result, 2026-12-06

**K3 remains BLOCKED; activation remains disabled.** All twelve new native
token measurements pass 40%, and the real LeanCTX server produced its actual
approval form. The interactive input returned no choice (`answers: []`), so
no response was written or submitted. The original 55-second controller window
expired. No kubectl child executed through LeanCTX, billing was not attempted,
and the disposable cluster was removed successfully. There is no automatic retry.

The capture and control implementation SHA is
[`3a159cdef2a6db263502d491bfa179d0db7121d0`](https://github.com/gustavomhss/HuGR-Lean/commit/3a159cdef2a6db263502d491bfa179d0db7121d0).
This report belongs to [draft PR #195](https://github.com/gustavomhss/HuGR-Lean/pull/195),
against `delivery/github-ready`. Later workflow/documentation commits do not
inherit this SHA's CI identity. The [K1–K6 contract](../KUBECTL-PODS-BRIEF.md)
and [transport protocol](kubectl-pods-mcp-transport.md) remain unchanged.

## Contract status

| Requirement | Current result | Evidence and remaining boundary |
| --- | --- | --- |
| K1: native admission | Not accepted | Controlled native commands are captured; kubectl process admission and an installed activation are not implemented or proved. |
| K2: evidence and grouping | Partial, controlled prototype | Both workloads preserve literal pod/container evidence and equality witnesses within observed ReplicaSets. Both client jobs pass 57 focused tests. This does not establish arbitrary native ownership or every unsupported-output boundary. |
| K3: measured value | **BLOCKED** | New token gates pass 12/12. The separate `774ea01` experiment wins both native medians at equal correctness. Genuine LeanCTX observations and the new four-arm timing experiment are absent. |
| K4: recovery | Not accepted | External original copies match the captured bytes in all twelve measurements. Their receipts explicitly say `selfContained: false` and `productionReceipt: false`; this is not default self-contained recovery. |
| K5: process safety | Not run for this feature | No kubectl activation proof for pipes, redirects, signals, partial failures, closed descriptors or collector SIGKILL. Successful kind cleanup is not that proof. |
| K6: installed terminal/harness | Not run for this feature | No single `hugr-lean on` activation demonstrated with the same command in a terminal and a harness's native tool. Synthetic MCP interoperability is not a product integration proof. |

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
not from the missing LeanCTX observation. Line numbers are one-based in each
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

## Genuine LeanCTX attempt: blocked without a command execution

[Collection CI 47690640264](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47690640264)
failed at the explicit collection gate. LeanCTX 3.12.13 and official MCP
Inspector 2.18.0 connected successfully and returned a real `ctx_shell` form
for:

```text
kubectl describe pods -n checkout -l app=checkout --show-events=true
```

The actual form and its full schema were shown in the interactive session.
`request_user_input` returned `answers: []`. This session fact is separate
from the GitHub artifact: an empty answer establishes neither consent nor
refusal. No answer was invented, no GitHub response was written, and no
`elicitation/respond` command was issued. Billing was never started.

Artifact evidence records:

- `comparator/summary.json`: `status: blocked`, `K3: BLOCKED`, zero model
  requests and no completed cases.
- `comparator/checkout/native-processes.json`: exactly `[]`; zero native
  kubectl executions **through LeanCTX**. The separate setup/native capture
  commands did execute.
- No `response.json`, `delivery.json`, `DELIVERED` or `consumed.json` exists in
  the actual request's relay directory. Client commands end with disconnect
  and daemon stop, not respond.
- The envelope interval is exactly 55,000 ms. Both the collector and relay
  report expiry without retry. Inspector's configured 130,000 ms is not an
  effective extension of its source-audited 60-second legacy request limit;
  LeanCTX's own elicitation limit is 110 seconds.
- `capture-status.json` reports exit 1 with `cleanupErrorType: null`.
  `captures/kind-delete.txt.receipt.json` reports exit 0.

The pending request is 1,336 bytes, SHA-256
`b2e3bd6769a7133b2789278c828b4241b5526fcfba638cdcf9b3d0ba41705f21`.
Its published request is pinned at
[`a9d55e19f17947fa22a1c38b95b47195d2394467`](https://github.com/gustavomhss/HuGR-Lean/blob/a9d55e19f17947fa22a1c38b95b47195d2394467/requests/47690640264-1/checkout.json),
publication SHA-256 `ec38308d9da621eeee3ae286733bd859be30b14e15cc152f9a79a609ab69a52e`.
The empty native-process receipt SHA-256 is
`37517e5f3dc66819f61f5a7bb8ace1921282415f10551d2defa5c3eb0985b570`.
LeanCTX's installed binary SHA-256 is
`a64962c3a5b6dba64737a9965cdf2c54aa7b12181d593d30a8c7ddaf1586abac`.

This demonstrates delivery of a genuine form, not a completed comparator
observation. No new four-arm timed experiment was run and no partial trial
set can satisfy K3. No allowlist, trust setting, client identity or reviewer
metadata was changed. The attempt is retained and will not be retried in this
handoff.

## Separate transport and earlier inference results

[Control CI 47690640322](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47690640322)
passed on `3a159cd`: **56 offline controls** (17 mailbox, 16 publisher, 7 client,
10 collector, 6 human-relay) and the official client's **three synthetic
exchanges**: acknowledge, decline and cancel. These are fixture checks, not
human authorization or a LeanCTX kubectl execution.

The earlier synthetic transport took **108.491 seconds** on `993cea4d`
([run 47684940577](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47684940577)).
Direct request publication took **29.276 seconds** on `2131d3a`
([run 47687857443](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47687857443)).
These are individual synthetic `ack` observations, include assistant transport
time, and contain no human decision time. They are not answer-speed or K3
measurements.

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

## Artifact identities and review boundary

These ZIPs were downloaded and independently rehashed for this report:

| Artifact | Bytes | ZIP SHA-256 |
| --- | ---: | --- |
| [Real attempt, 3a159cd](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47690640264/artifacts/16005235909) | 149,196 | `2a125d2068a3ef9b226eebd880b681cf32e62ee193231e0e0f39075a5a2ee5cb` |
| [Native 1.37.0, 3a159cd](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47690640251/artifacts/16004497636) | 458,107 | `a30bda3d6fd492756023e91b21252f2dff7c1d41c6bbf34f5d27f6858f1a5ead` |
| [Native 1.32.2, 3a159cd](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47690640251/artifacts/16005346008) | 477,509 | `bf7a28142ef916d21347d65659be19bf9dcb98584aae098f8c097541bbed272a` |
| [Direct synthetic transport, 2131d3a](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47687857443/artifacts/16003901626) | 6,363 | `6167239626b9d4bb04ad0067680d60d5f68641c2fb4616b7a758a0ce33ceaf94` |

The [synthetic MCP artifact on 3a159cd](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47690640322/artifacts/16005550170)
is 33,240 bytes; GitHub reports digest
`13629701e466e2ba04dff48d243988d20817de5eccda6e90c073e9999ca4f4dd`.
That ZIP was not independently downloaded/rehashed for this report.

The manual `ci.yml` verification for the subsequent delivery head is **PENDING
at this report's preparation**. No successful result is assigned to a future
SHA. Capture evidence above belongs to `3a159cd`, synthetic transport evidence
to its stated earlier SHA, and inference evidence to `774ea01`. The PR remains
draft for review, with no merge, tag, release or kubectl activation.
