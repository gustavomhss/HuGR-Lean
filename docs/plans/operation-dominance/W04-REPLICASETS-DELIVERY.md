# W04 ReplicaSet summary delivery — 12 December 2026

Base: `a80fc575d3286c14e422f37db10cb0eaf62c5552`, the merged Deployment
delivery in #257. The owner approved this next bounded packet after the
Deployment and GraphQL integrations. It implements one ReplicaSet command,
preserving its explicit Deployment controller reference, original owner/status
blocks and verified full raw recovery.

## Product and scope

Use the existing [product direction](../../../PLAN.md): make repetitive output
readable while retaining original diagnostic details and ordinary full/partial
raw access. No universal 70% gate, new model trial, broad codec search or latency
campaign is part of this packet.

The [supported route](../../KUBECTL-REPLICASETS.md) is one literal command:
`kubectl get replicasets -n <namespace> --chunk-size=0 -o json`, under the existing
explicit generic Linux Bash capture. Every ReplicaSet remains in source order.
Only an explicit, unambiguous `controller: true` Deployment reference creates a
displayed controller association. The full original `ownerReferences` and
`status` remain visible. Runtime ownership lookup or inferred health is absent.

Nodes, Services, IaC #242 and SQL #243 remain separate research packets. Docker,
TAP and utility lanes retain the ownership recorded in the
[Deployment delivery record](W04-DEPLOYMENTS-DELIVERY.md). Release #256 is owned
by the publication session; this packet does not change its branch, workflow,
version, tag or runner policy. Any eventual publication must qualify its final
integrated candidate rather than reuse a package built before new delivery.

## Implementation ownership and reused seams

- The profile worker owns `src/profiles/kubectl-replicasets.ts` and its focused
  pure tests, in an isolated worktree.
- The package worker extends `scripts/kubectl-deployments-package.mjs` to verify
  both resource routes with one normal tarball/install. The filename is retained
  for existing callers; its receipt now identifies the combined scope.
- The lead owns the ReplicaSet CLI report, shared selector wiring, namespace
  tests, documentation, mutation probes and exact-candidate Linux workflow.
- An independent reviewer checks the source and the retained CI evidence.

`captured-document.ts` selects GH, Deployment or ReplicaSet reports. The runner
reuses that selector only for a literal `kubectl` command before applying the
unchanged captured-shell transport guard. The relay already uses the same
selector. No collector, raw storage implementation, process lifecycle, global
activation, Pod admission or existing pure Deployment behavior changes.

## Provenance and historical evidence

All donors are from this MIT repository, with modifications scoped here:

- `src/profiles/kubectl-deployments.ts` at `a80fc575`: existing bounded List,
  identity, pagination, exact-number, status-span and smaller-body checks,
  adapted to ReplicaSet with complete owner-reference validation/preservation.
- `src/cli/kubectl-deployments.ts` at `a80fc575`: finite literal command and
  deferred profile/default RawStore `putVerified()` publication, adapted to
  the separate ReplicaSet grammar.
- `scripts/kubectl-deployments-package.mjs` at `a80fc575`: normal package,
  installed capture/recovery, process and activation proof; expanded to retain
  invocation logs/redirected bytes and exercise both supported resource kinds.
- Existing parser, Pod-model helpers, RawStore and captured-shell guard are
  reused unchanged. No external dependency or copied third-party source is added.

The nine archived JSON files come from commit
`bb36bf0f37fa837025014a09f21a01978e568b03`,
[run 48201784881](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48201784881),
[artifact 16236247234](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48201784881/artifacts/16236247234).
ZIP SHA-256: `013192a8946b1535dd59d42bdb9d8a56827c95740f63eb3080a38cacb65c07b9`.
No fixture bytes or original stdout/argv/exit receipts are changed.

`manifest.json`'s historical `expected` field remains the Deployment-only pure
profile disposition. The new pure ReplicaSet tests use their separate explicit
two-case expectation. The combined installed proof records the intentional
expansion to four summary cases and five native controls. The seven native
observations in #257 remain valid historical evidence at that candidate pin.

## Finite completion criteria

Require every source identity and complete original owner/status span, an
independent fixture association oracle, clear absent/empty/false controller
semantics, rejection of ambiguous owners and namespace mismatches, and exact
default raw readback before smaller-output publication. Mutation probes must
detect weakened namespace binding and reserialized original blocks, then
restore all source bytes.

The ordinary installed package must exercise both original Deployment cohorts
and both ReplicaSet cohorts, preserve native controls/failures/descriptors,
recover the original exactly, and preserve cancellation during pending raw
storage. Existing GH/Pod/GraphQL preservation receives focused regression
coverage. Completion is a reviewed integration with exact-candidate Linux CI
and the post-merge source identity recorded in the PR. Publication is separate.
