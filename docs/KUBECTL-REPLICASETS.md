# Readable ReplicaSet inventories

The 0.10.1 route summarizes a complete, successful ReplicaSet inventory
on the existing explicitly selected Linux Bash capture route. Every resource
retains its namespace/name, full UID, requested replicas, generation and
deletion timestamp. Its complete original `ownerReferences` array and `status`
object remain visible, including whitespace, JSON escapes, unknown fields and
numeric spelling.

When exactly one owner reference declares `controller: true`, `kind:
Deployment` and `apiVersion: apps/v1`, the summary identifies that Deployment
reference by name and full UID. It does not derive ownership from a ReplicaSet
name or query another resource. A reference in this output does not establish
the referenced Deployment's current existence, rollout state or health.

`not declared` means no reference explicitly sets `controller: true`; it does
not mean that the resource has no owners. Absent `ownerReferences`, an empty
array and references with an absent/false controller flag remain distinguishable
in the original section. Missing status/counts remain absent, never inferred
as zero or healthy.

## Supported command and original recovery

The initial command grammar is literal, with this exact argument order:

```sh
kubectl get replicasets -n example --chunk-size=0 -o json
```

The namespace must be a lowercase DNS label. Admission uses the same existing
configured capture as [Deployments](KUBECTL-DEPLOYMENTS.md): Linux Bash `-c`,
null stdin, distinct output sockets, complete successful stdout and empty
stderr. Existing `hugr-lean on`, explicit `hugr-lean-shell`, and the generic
shell selected by `launch` provide that capture. No new activation is added.

The view ends with the original UTF-8 byte count, SHA-256 and a normal default
raw receipt:

```text
[full output: hugr-lean recall <id>]
```

The original is saved and read back before the summary appears. Existing full,
line-range and literal-search recall work with this ID under the ordinary local
retention limits. Full JSON is appropriate for investigating pod templates,
selectors, annotations or other metadata omitted from the initial display.

## Bounds and native fallback

The source must be a complete `v1 List` of 2–256 `apps/v1 ReplicaSet` items,
all from the requested namespace, with unambiguous names and UIDs. Pagination,
duplicate JSON keys, invalid displayed numbers, unsupported envelopes,
ambiguous owner references and malformed/incomplete input refuse the summary.
Multiple declared controllers, duplicate/self owner identities and a declared
controller outside the supported Deployment grammar also refuse.

The existing document boundary keeps its 1 MiB capture limit and 2-second idle
and reduction deadlines. Native failed exits, stderr, invalid UTF-8, incomplete
capture, unavailable storage, cancellation, or a complete summary that is not
smaller leave the original output intact. Status and owner-reference blocks
are never truncated to meet a percentage target.

Ordinary pipes, files, merged descriptors, startup-sensitive environments,
aliases, quoting/expansion, watch, alternate flag forms and direct producer
invocations retain native behavior. The Pod route and foreground admission
are unchanged. Nodes and Services have no new summary in this packet.

## Evidence

The two retained ReplicaSet captures contain 16 and 12 resources. Their
controller references correspond by namespace/name/UID to the independently
retained Deployment captures from the same controlled cluster study. This
corroborates these fixtures; the runtime does not perform that extra lookup.
All source JSON bytes and hashes remain unchanged in the
[existing corpus](../fixtures/kubectl-deployments/SOURCES.md).

The combined installed proof uses the ordinary npm tarball, with one build and
installation and no overlays. At #258 it had four summary cohorts (two
Deployment and two ReplicaSet) and five native controls. The later
[Node delivery](KUBECTL-NODES.md) adds Node-all, making the current proof five
summaries and four native controls. It checks all three resource routes,
existing GH capture, exact original recovery, failure and
descriptor behavior, activation and pending-storage cancellation. Dedicated
pure tests verify original owner/status spans and ambiguous reference refusal.

This is installed replay of retained real-cluster bytes, not another live-cluster
or model-utility study. See the [delivery packet](plans/operation-dominance/W04-REPLICASETS-DELIVERY.md)
for the exact source pins, ownership and finite completion criteria. Publication
receipts are tracked in [distribution status](DISTRIBUTION.md).
