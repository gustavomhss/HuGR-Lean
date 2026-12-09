# W04-A — native route qualification packet

Status: PREPARED / not implemented. Depends on the
[actual cluster holdout](W04-KUBE-RESOURCE-CLUSTER.md) and frozen process contract.
Scope is Deployments, ReplicaSets and Nodes only. Service remains HOLD.
No change to existing Pod route, legacy host compatibility or global installation.
W00 remains incomplete; any runtime work must be in a separate reviewed packet.

## Source seams verified at 0.8.0 baseline

- `src/cli/runner.ts:admittedShellCommand` selects existing configured capture.
- `src/cli/gh-actions.ts:admittedGhActionsShellCommand` proves the existing
  explicitly selected non-login Linux Bash capture, null stdin and distinct
  output sockets; its host-independent transport guard can be shared rather
  than copied or weakened. Command identity and resource grammar stay separate.
- `src/cli/runner.ts:runObserved` and `src/cli/shell-relay.ts:relay` currently
  use ghActionsShellReport for the document path. A future generic document
  selector must retain its completion, cancellation, bounded capture, timeout,
  native failure and downstream behavior. Do not introduce another relay.
- `src/cli/global-run.ts` and `src/cli/shell.ts` are the existing activation
  entrypoints. Do not edit startup scripts, install new shims, or infer capture
  authorization from a harness name. Ordinary direct kubectl non-TTY execution
  and pipes remain unchanged.
- `src/profiles/kubectl-pods-json-v2-codec.ts` is the unchanged exact JSON codec.
  Resource identity/index validation and the full-view recovery validator
  belong in a pure profile module. Reuse existing parser spans/lexemes;
  do not rely on JSON.parse rounding as evidence of exact numeric facts.
- `src/cli/index.ts` and the existing kubectl v2 recovery command establish
  the separate CLI boundary. Add an explicit, versioned resource recovery
  command only if its full original-byte inverse and framing are verified.
  Include every recovery instruction in the measured visible output.

## Initial route and acceptance

Start with the explicit generic Linux Bash captured-shell entry only; the
foreground terminal and other host/OS routes stay out of scope until separately
qualified. Require one literal `kubectl get deployments|replicasets -n <namespace>
--chunk-size=0 -o json` or `kubectl get nodes --chunk-size=0 -o json` with the
exact documented argument ordering, safe namespace, complete stdout, zero exit,
empty stderr, verified item kind/API version and matching namespace. Require
at least two resources and the existing codec bounds. Reject all other spellings,
mixed resources, redirection, shell expansion, compound commands, alternate
output modes, conflicting flags, unknown destination, nonzero exit, unexpected
identity/shape, oversized input and partial/invalid UTF-8; never reexecute.
Supported argument forms may expand only with their own evidence.

Resource index must distinguish absent vs present and actual status values,
preserve every item, UID, namespace, order, desired/ready/available counts or
node conditions; restore the original exactly. Validate a complete serialized
view, including index/header and original digest, before publication.
No shortening unique IDs, no compression of arbitrary resource kinds.

Required packet proofs: (1) exact codec and independent source-lexeme evidence
checks on retained real cluster captures, malformed/empty/one-resource/unknown
controls; (2) installed package on Linux with one existing activation,
explicit managed shell entry, unchanged executable/argv/status/signal and no
second activation; (3) observed original vs compact consumer bytes, byte-exact
recovery, pipe/file/merged descriptor and failed command equivalence, large
input and cancellation controls; (4) mutation probes and current Pod/GH
regressions; (5) actual token measurements including recovery notation, bounds
and measured latency; (6) independently evaluated model task utility.
No paid provider calls without explicit authorization. Floor remains 40%,
target 70–90%, and the actual-cluster misses below target stay visible.
No feature-ledger promotion, release, or merge before all relevant gates.


## Isolated implementation — initial qualification

Implementation branch `dominance/w04-resource-native`, [PR #240](https://github.com/gustavomhss/HuGR-Lean/pull/240),
stacked on #239. Concurrent #237 modifies the shared runner, shell relay and
CLI dispatch; keep this packet isolated until those shared seams are reviewed
against the final integrated tree. No registration or native activation yet.
The new pure resource profile, finite command report, and bounded recovery
entrypoint are built and testable without changing the existing process layer.
The profile validates source lexemes, identities, namespace and counts, rejects
Services, and verifies a complete canonical view and exact source bytes.

[Run 48205546792](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48205546792)
passed at `1ede5a53cd3744da11bf5b151d1794ec746993f0`: structure, typecheck,
34 focused tests (including existing Pod/codec/admission regressions), build
and all nine exact archived cluster cases; zero errors. The archive-based test
invoked the built recovery implementation directly in a subprocess and checked
the recovered bytes, as well as rejection of a modified index. This does not
exercise the public CLI dispatch or an installed native shell route.

[Artifact 16237742042](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48205546792/artifacts/16237742042),
ZIP SHA-256 independently verified:
`6b869e54b42c235512cc770304e7605b5369d0c7118fb87a407d4c8178dcf238`.

| Family | Eligible cases | Native tokens | Effective tokens | Reduction |
| --- | ---: | ---: | ---: | ---: |
| Deployment | 2 | 25,004 | 6,106 | 75.58% |
| ReplicaSet | 2 | 23,160 | 7,135 | 69.19% |
| Node | 1 | 5,138 | 1,995 | 61.17% |
| Eligible total | 5 | 53,302 | 15,236 | 71.42% |
| Global, including Services and small/empty controls | 9 | 63,696 | 25,630 | 59.76% |

The recovery instruction is included in every compressed output. Services and
single/empty inventory controls remain exact. All three eligible families
pass the numerical floor; only Deployment meets the preferred range.
Five warm samples per eligible case give medians of 12.51–57.56 ms; they are
exploratory local timings, not a p95 qualification or proof of interactive
overhead. The implementation performs redundant encoding during verification;
a subsequent optimization at `1f0d8f26ada0baf3a4f29e3c1c138c3b62487477`
preserves the representation and serialized index/exact-inverse check while
avoiding the redundant encode on generation. Qualification of that new commit
is separate. External recovery still validates the canonical full document.


## Optimized candidate — exact output parity

[Run 48205755620](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48205755620)
passed at `1f0d8f26ada0baf3a4f29e3c1c138c3b62487477` with 34/34 focused tests,
nine archived observations, zero errors and unchanged shared-runtime diff gate.
[Artifact 16236604664](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48205755620/artifacts/16236604664)
ZIP SHA-256 independently checked:
`b879a5d1b0c9d0f9bd71683e3bdaf1ef2bc41d57d4257ce213ba3f8914743121`.
Independent comparison of both downloaded reports confirms identical output
SHA-256 for all five reduced cases, identical dispositions and token counts for
all nine cases. Recovery byte checks and modified-index refusal passed again.

| Case | Initial warm median (ms) | Optimized warm median (ms) |
| --- | ---: | ---: |
| Deployment similar | 57.56 | 29.30 |
| Deployment varied | 43.08 | 24.73 |
| ReplicaSet similar | 46.88 | 28.36 |
| ReplicaSet varied | 38.71 | 22.46 |
| Node all | 12.51 | 7.65 |

These are five samples per case from separate CI runs, not a controlled speedup
or p95 claim. Compression numbers are unchanged: Deployment 75.58%,
ReplicaSet 69.19%, Node 61.17%, eligible aggregate 71.42%; global 59.76%.
The profile is still unregistered. Native wrapper wiring awaits shared-file
integration review with #237; installed route proof and independent model
utility remain pending. No merge or release.
