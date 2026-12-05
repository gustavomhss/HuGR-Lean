# Kubernetes replica prototype: second review round

## Decision

**Keep the feature unregistered and stop for review.** The new layout substantially
improves the fixed-input experiment: 11 of 12 captured variants meet the 40% token
threshold, including both default-command workloads on both clients. Checkout on
kubectl 1.37.0 with explicit events still fails at 37.74%. Timed correctness versus
native and LeanCTX remains unmeasured. Native text ownership is not established;
there is no K2 or full K3 approval and no activation work.

Fresh captures on the same implementation reach 40% in all 12 variants. Those are
reported separately because their native bytes and one observed waiting reason
differ from the frozen corpus; they do not replace its remaining failed case.

Draft [PR #195](https://github.com/gustavomhss/HuGR-Lean/pull/195) remains against
`delivery/github-ready`. The work started at handoff
`e698e19ae313e6985b38edaffd449488a51569cc`; the first review stopped at
`a2d47164bd96233b5fa04ae7345def0aff48ed8f`. The second layout was first published as
`5e5cc4cf6a68680d7e36e4209a9623c2b86353b3` after compilation checks. No Actions-feature
commits were imported. Launcher, dispatcher, core I/O, RawStore and package exports
remain unchanged. The canonical verify workflow gained an opt-in `linux_only` input;
its complete Linux job is used for this round's final candidate.

## What changed

The view begins with a complete index from `Pn` to literal namespace/pod identity,
current pod/container readiness and event availability. Differences are ordered by
readiness, state, image/node and events. Exact matching blocks can appear once with
every original occurrence identified by pod and source-line interval. Factoring is
confined to one observed group, field and container. Partial cohorts are never
called configuration shared by every member.

Multiline fields can share whole original lines when that reduces display cost.
Original whitespace, line endings and per-occurrence ranges remain intact. Event
rows stay indivisible: distinct age, reporter or message bytes remain distinct.
Only fields literally equal in every observed member appear in the whole-group
shared section. The text explicitly limits its claims to controlled captures.

The benchmark now requires independent truth to match before granting its token-only
threshold. A separate decoder checks the visible pod/readiness index and reconstructs
the exact multiset of parsed observation lines from the text: pod, container, source
line, bytes and multiplicity. This validates preservation of the parser's observations;
it is not proof that arbitrary native input was assigned to the correct pod.

## Fixed-input replay: comparable before/after measurements

The primary comparison reuses the original native artifacts from
[run 47546935996](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546935996).
It executes the publicly committed implementation in a clean detached worktree.
This isolates layout changes from live event-age, restart and timestamp variation.

Tokenizer: `@dqbd/tiktoken@1.0.22`, `o200k_base`. Every count includes the actual
complete recovery hint and the native-ownership warning. One client capture root is
used per invocation, preserving the original relative hint shape such as
`checkout/pods-events.original.bin`. An earlier exploratory run nested the client
directory in that hint, costing 14 additional tokens per view; it is not the primary
comparison below. No hint is removed or discounted.

| Client | Workload | Events | Native | First layout | Second layout | Second reduction | ≥40% |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| 1.32.2 | billing | default | 21,649 | 14,626 | 10,843 | 49.91% | PASS |
| 1.32.2 | billing | true | 21,649 | 14,626 | 10,843 | 49.91% | PASS |
| 1.32.2 | billing | false | 16,224 | 8,773 | 8,378 | 48.36% | PASS |
| 1.32.2 | checkout | default | 14,950 | 11,322 | 8,684 | 41.91% | PASS |
| 1.32.2 | checkout | true | 14,950 | 11,322 | 8,684 | 41.91% | PASS |
| 1.32.2 | checkout | false | 10,431 | 6,560 | 5,375 | 48.47% | PASS |
| 1.37.0 | billing | default | 16,215 | 9,398 | 8,850 | 45.42% | PASS |
| 1.37.0 | billing | true | 22,584 | 16,341 | 12,032 | 46.72% | PASS |
| 1.37.0 | billing | false | 16,215 | 9,399 | 8,851 | 45.41% | PASS |
| 1.37.0 | checkout | default | 10,350 | 6,506 | 5,474 | 47.11% | PASS |
| 1.37.0 | checkout | true | 15,374 | 11,875 | 9,572 | 37.74% | FAIL |
| 1.37.0 | checkout | false | 10,350 | 6,507 | 5,475 | 47.10% | PASS |

The remaining case needs at least 348 fewer tokens to reach the integer limit of
9,224. Keeping that failing case visible prevents a favorable fresh capture or an
aggregate average from replacing the fixed experiment. Literal event rows and
readable occurrence references were retained.

The [machine-readable second-round evidence](kubectl-pods-round-2-evidence-2026-12-05.json)
records original/view hashes, exact counts, source hashes, median execution samples,
verification receipts and fresh-capture results separately. Parser/renderer timing
does not include process interception, storage, harness or model inference.

### Fresh native captures, reported separately

[Run 47552390642](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47552390642)
succeeded for both pinned clients on the measured public implementation.

| Client | Workload | Events | Native | Second layout | Reduction |
| --- | --- | --- | ---: | ---: | ---: |
| 1.32.2 | billing | default | 21,733 | 11,033 | 49.23% |
| 1.32.2 | billing | true | 21,733 | 11,033 | 49.23% |
| 1.32.2 | billing | false | 16,223 | 8,560 | 47.24% |
| 1.32.2 | checkout | default | 14,942 | 8,928 | 40.25% |
| 1.32.2 | checkout | true | 14,942 | 8,928 | 40.25% |
| 1.32.2 | checkout | false | 10,428 | 5,432 | 47.91% |
| 1.37.0 | billing | default | 16,170 | 8,788 | 45.65% |
| 1.37.0 | billing | true | 22,549 | 12,115 | 46.27% |
| 1.37.0 | billing | false | 16,170 | 8,789 | 45.65% |
| 1.37.0 | checkout | default | 10,352 | 5,438 | 47.47% |
| 1.37.0 | checkout | true | 15,444 | 9,134 | 40.86% |
| 1.37.0 | checkout | false | 10,352 | 5,439 | 47.46% |

Artifacts: [1.32.2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47552390642/artifacts/15946895214),
ZIP SHA-256 `a6fbd1da1badb162e159eb77bccba20f765db9e3a920136d0876c4ca74a47efc`;
[1.37.0](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47552390642/artifacts/15946357130),
ZIP SHA-256 `722e157e158d0f9a21a8e93dadbf8685a89e7c4056d6e0fe89be7294ba6e2674`.

Independent audit found no integrity or preservation mismatch. Before/after material
state was equal in all four fresh workload/client sets. In fresh checkout 1.37.0,
however, pod `checkout-75fc6785dc-4r88g`, container `app`, currently has
`Waiting / CrashLoopBackOff` at original lines 25–26 and `Ready=False` at line 32.
Its invalid image and historical pull errors are preserved: ImagePullBackOff at
event line 90 and ErrImagePull at line 94. The frozen counterpart was currently
ImagePullBackOff. The fresh current reason must not be renamed to the historical one.
This is genuine capture variation, not a parser/truth mismatch.

## Source evidence in the new layout

This excerpt uses the unchanged original kubectl 1.37.0 checkout capture. `P1` is
`checkout/checkout-75fc6785dc-2tkq7`; `P2` is
`checkout/checkout-75fc6785dc-6bgwb`. The complete view indexes all 12 pods first.

```text
# Container app
@ P1:32 P2:122
    Ready:          False
```

Each reference denotes a separate original observation. The corresponding event
rows remain complete and retain their own pod, line, age/count and reporter:

```text
# Events; container app
@ P1:90
  Warning  Failed     16s (x2 over 44s)  kubelet            spec.containers{app}: Error: ImagePullBackOff
@ P2:177
  Warning  Unhealthy  29s (x25 over 75s)  kubelet            spec.containers{app}: Readiness probe failed:
```

The `app` command block is shown once in the group-wide section, with all 12
source witnesses. Billing keeps its two observed ReplicaSets separate and includes
its init container and the historical warning on a currently ready pod. Missing
Events remains unavailable, including successful exit-zero captures; it is distinct
from an explicit native `Events: <none>`.

## K2 ownership investigation and limits

The previously documented multiline Event counterexample remains unresolved. A
later local experiment used official pinned kubectl clients against an authored
loopback API fixture. Two different fixture object sets produced byte-identical
stdout with the same `describe pods` argv and events disabled. One fixture supplied
two pod objects; the other supplied one object with multiline Image data. Both
clients, 1.32.2 and 1.37.0, produced 1,204 bytes with SHA-256:

`8e8ba00fbbb583db1cd0296be43bdd737da85931c34475c75dd64d50140ba183`

This is an observed official-client rendering ambiguity over the local fixture.
**It is not proof that a real Kubernetes API server admitted the constructed object.**
The parent independently checked the saved byte equality and hashes. Existing source
spans remained mechanically valid while the parser assigned a second pod identity
that was absent from that fixture's object list. No production safety claim follows.

Further generator/control preparation was stopped by automatic security review,
which reported possible cybersecurity risk. New boundary generators and payloads
were not integrated, executed against a real cluster, or published in this round.
Real-API-server admission is **NOT_RUN**. The observation above is retained at its
actual scope; the stopped work was not retried through another route.

The practical consequence is narrow: rejecting only Events does not establish
safe ownership for the demonstrated rendered text. The feature remains research
only. Another header heuristic is not a demonstrated correction. A future design
must establish trustworthy boundaries within the original contract or explicitly
propose a contract change for review; this round makes no such change.

## Comparators and scoring

LeanCTX's recorded command-path refusal remains blocked. Its documented `Allow once`
path requires a genuine human MCP approval; no grant was requested or manufactured.
The provider's earlier quota refusal also remains recorded. No comparator/model call
was repeated and no model was silently substituted. There are still **zero valid
timed trials**, so speed-to-correct-answer, accuracy and model-workflow tokens are
not measured.

The warning-only scorer previously accepted invented `events_unavailable` names.
It now requires empty `unready` and `events_unavailable` arrays plus explicit inability
to determine current readiness. The fixed question states this rule. Three offline
tests pass; restoring the old permissive check fails its regression test. No previous
score changes because there were no valid trials. See the [K3 protocol](kubectl-pods-k3-protocol.md).

## K1–K6 disposition after the second round

| Gate | First-round state | Second-round result |
| --- | --- | --- |
| K1 | Not implemented | Still held back; no argv/identity/descriptor admission or activation route |
| K2 | Controlled evidence partial; multiline failure | Layout preserves each parsed observation; arbitrary native ownership remains unproved, with a broader local-fixture ambiguity observed |
| K3 | Token failure plus blocked comparators | 11/12 fixed and 12/12 fresh token cases pass; required timed comparisons remain blocked; full gate NOT PASSED |
| K4 | Separate original readback only | Exact readback plus visible-observation reconstruction verified; complete native recovery still external and not default self-contained |
| K5 | Existing process baseline only | No kubectl collector, pipes/signals/exit or SIGKILL integration; these proofs remain NOT_RUN |
| K6 | Prototype compilation/CI only | Updated research code/tests and exact-SHA Linux verification; one activation in terminal and native harness remains NOT_RUN |

## Verification and CI

- 16 focused TypeScript tests pass, including four new observation reconstruction tests.
- Typecheck, build and structure pass.
- Removing literal equality from the layout's cohorts fails all four new tests;
  restoring the formatter byte for byte returns the focused suite to green.
- All 12 fixed replay views reconstruct the complete multiset of parsed nonidentity
  observation lines. An independent benchmark decoder also checks displayed readiness
  and rejects five altered-view controls (readiness, literal bytes, missing identity,
  missing witness and changed container ownership).
- A separate Python audit decoded all 24 fresh/replayed views, verified 17,451
  evidence spans and 1,350 shared-field claims, and independently recounted all
  48 original/view token strings. Its receipt SHA-256 is
  `3f9722157bed7d6bb87076966eba375461f8c718d67ba73f737a190c9fa9a44f`;
  summary assertions and the capture-variation note are included in the evidence JSON.
- The three warning-only scorer controls and their mutation/restoration pass offline.
- Fresh ordinary native captures on the new implementation succeeded for both clients
  in [run 47552390642](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47552390642).
- The final candidate's canonical verify run, package identity and digest are linked
  in the PR receipt. Its `linux_only=true` setting retains the complete Linux job.

The later scorer/decoder/report changes leave the formatter/parser/model bytes equal
to the measured implementation; the evidence JSON records those hashes. Raw native
captures stay outside Git. All six historical corpus controls retain their original
hashes and first-round disposition; this round does not claim new coverage for them.

Reproduce the fixed replay separately for each client, using its original artifact
capture root and a new output directory:

```bash
npm ci
node --import tsx --test tests/kubectl-pods.test.ts tests/kubectl-pods-view.test.ts
python3 scripts/kubectl-pods-k3-judge-test.py
node --import tsx scripts/kubectl-pods-benchmark.mjs \
  "$CLIENT_CAPTURE_ROOT" "$NEW_VIEW_ROOT" "$PINNED_TOKENIZER_DEPS"
```

**Leave the PR draft. Stop for review without merge, tag or release.**
