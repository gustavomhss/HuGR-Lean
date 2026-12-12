# W04 Node summary delivery — 12 December 2026

Integration base: `93ab2e6de7a395abdb316626cf7c23cdbf22b026`. Implementation
started from ReplicaSet merge `8d4f80129ba6be1d44e7324b3e1c647941661149`; the
concurrent #256 publication closeout changed metadata/documentation only and was
incorporated before final qualification. The owner approved proceeding to Nodes
after Deployment #257 and ReplicaSet #258 were integrated.

## Product contract and finite scope

Follow the current [product direction](../../../PLAN.md): remove routine noise,
retain original diagnostic details, and make full/partial raw access normal.
The retained three-Node source has substantial status evidence; preserve that
evidence even when the reduction is below the noisy-output 70–90% target. No
universal percentage gate, new model trial, new cluster, codec search or latency
campaign belongs to this delivery.

The [Node route](../../KUBECTL-NODES.md) admits only
`kubectl get nodes --chunk-size=0 -o json` on the existing configured Linux Bash
capture. Keep every Node in source order with its full UID and source path.
Preserve complete original labels/spec and every non-image status value,
including unknown fields. The known image catalog becomes an explicit entry
count and raw source pointer; malformed/unknown catalog entries refuse the
summary. Never infer schedulability, health, free capacity or missing values.

The old #240 candidate was inspected at `8c7d1107a74841f9692df0dbf1a330f83f1445c6`.
Its `src/profiles/kubectl-resources-json-v2.ts` presents an index plus an encoded
full-view inverse; it is not this readable source-span presentation. Its
historical token results and model/recovery requirements are not relabeled as
new evidence. Reuse the retained captures and current qualified capture/recall
boundary instead. The historical research head stays unchanged.

Services remain outside this route. Other campaign lanes, including IaC #242
and SQL #243, keep their existing ownership. Publication #256 closed v0.9.0 at
frozen tag source `493d56c78123c182305ed09e36a02ac6ed3a61e5`; that archive excludes
Deployment, ReplicaSet and Node summaries. The inherited development manifest
now says 0.9.0, but it does not identify that published archive. This packet
does not publish or move tags. Any future publication needs its own final
integrated candidate and archive qualification.

## Implementation ownership and reuse

- The profile worker owns only `src/profiles/kubectl-nodes.ts` and its focused
  pure tests in an isolated worktree.
- The package worker extends the existing installed proof with the third
  resource grammar, one normal pack/install and retained offline evidence.
- The lead owns literal CLI admission, selector registration, shared-boundary
  tests, documentation, mutation probes and exact-candidate Linux workflow.
- An independent reviewer checks implementation and reconciles final CI evidence.

All current donors are from this MIT repository at the original implementation
base `8d4f80129ba6be1d44e7324b3e1c647941661149`:

- `src/profiles/kubectl-deployments.ts` and `kubectl-replicasets.ts`: bounded
  complete-List, identity, exact-number and source-span presentation patterns.
- `src/cli/kubectl-replicasets.ts`: literal-command admission, deferred pure
  profile import, default `RawStore.putVerified()` and measured recovery footer.
- `scripts/kubectl-deployments-package.mjs`: ordinary installed package,
  per-resource source evidence, original recall, native process controls and
  global activation; expanded for Nodes with explicit archive expectations.
- `scripts/kubectl-replicasets-mutation.mjs`: unchanged-condition mutation
  probes, explicit assertion diagnostics, partial TAP and exact restoration.

The shared selector adds only the Node report. Runner, relay, raw store,
captured-shell guard, foreground/Pod admission and global activation stay
unchanged. No external dependency or copied third-party source is added.

## Retained sources and independent oracle

All nine source files originate from commit
`bb36bf0f37fa837025014a09f21a01978e568b03`,
[run 48201784881](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48201784881),
[artifact 16236247234](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48201784881/artifacts/16236247234).
Source ZIP SHA-256: `013192a8946b1535dd59d42bdb9d8a56827c95740f63eb3080a38cacb65c07b9`.

- `Node-all.json`: 3 Nodes, 24,867 bytes, SHA-256
  `88f8e269197a1020e9ff3c9a1869bd561ea4eb3612e3857f82201976f5ce66a3`.
- `Node-single.json`: 1 Node, 8,627 bytes, SHA-256
  `f9e897db0de828b64844a3ccca1a68bcd68ad8e9e6d1086cb5542a174cf72d75`.

The oracle extracts original fragments independently of the production parser
and ties 3 labels, 3 specs and 21 non-image status values to the correct source
name, full UID and ordinal. These contain 12 original conditions and 6 original
capacity/allocatable maps. The first Node is separately corroborated by the
single-Node capture. Lexical fixtures protect diagnostics, unknown fields,
quantity strings, whitespace, escapes and opaque numeric spellings.

The historical source manifest remains unchanged. The installed route expands
from four summaries/five native cases at #258 to five/four here; each receipt
records original and current expected dispositions. The exact archived
single-Node selector stays native.

## Completion

Require a smaller complete installed view including its receipt, original-byte
recall, full retained labels/spec/non-image status and catalog counts, unknown
catalog/namespace/pagination refusal, native failure and pending-store
cancellation, unchanged invocation and existing resource/GH/Pod regressions.
Mutation probes must catch weakened Node scope and reserialized original spec
or status values, then restore exact source bytes. Finish with independent
source/artifact review, Linux CI and a merged tree identical to the qualified
candidate. Record candidate, artifact and merge identities in the delivery PR.
