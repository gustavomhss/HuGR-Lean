# Readable Node inventories

The 0.10.1 route summarizes one complete Node inventory on the existing
explicitly selected Linux Bash capture route. Every Node keeps its name, full
UID, source ordinal, generation and deletion timestamp. Full original labels,
spec and every status property except the image catalog stay visible as source
spans. This includes conditions and their reasons, messages and timestamps;
taints, scheduling fields, quantities and units; addresses, runtime information
and unknown status/spec properties. The 0.9.0 archive does not contain this route.

The view makes no health or schedulability inference. A Node can declare
`Ready=True` while carrying a `NoSchedule` taint. Missing `unschedulable` does
not become `false`; allocatable capacity does not become free capacity. Missing
values, empty objects/arrays, false and zero retain their separate meanings.

## Supported command and raw recovery

The initial grammar is literal, with this exact argument order:

```sh
kubectl get nodes --chunk-size=0 -o json
```

It uses the same existing configured Linux Bash `-c` capture as
[Deployments](KUBECTL-DEPLOYMENTS.md) and [ReplicaSets](KUBECTL-REPLICASETS.md):
null stdin, distinct output sockets, complete successful stdout and empty
stderr. Existing `hugr-lean on`, explicit `hugr-lean-shell`, and the generic
shell selected by `launch` provide that capture. No new activation is added.

The original is saved and read back before the smaller summary appears. Its
footer includes the complete UTF-8 byte count, SHA-256 and default-store receipt:

```text
[full output: hugr-lean recall <id>]
```

Full, line-range and literal-search recall use that ordinary local record and
its existing retention limits. The full JSON remains appropriate for image
catalog details, administrative metadata or any deeper investigation.

## Image catalog and preserved status

Only `status.images` is replaced with a count of catalog entries and its source
path in the full JSON. This count is not a count of unique image names: one
catalog entry may have several aliases. Absent images remain absent; an empty
array has zero entries.

Catalog summarization requires a bounded known shape: an array of objects
containing only `names` and `sizeBytes`, bounded nonempty names, and an exact
safe nonnegative decimal size. Unknown fields or malformed catalog entries
refuse the entire summary, preserving potentially relevant original details.

Every other status property's entire original value is displayed separately,
with its original quoted key and parent source path. This is a projection of
status, not a claim that the whole status object is unchanged. Labels and spec
remain complete original objects. No quantity conversion, condition rewriting
or truncation is used to meet a percentage target.

## Bounds and native behavior

The source must be a complete `v1 List` of 2–256 `v1 Node` objects, with unique
names and UIDs. A Node namespace must be absent or empty. Partial pagination,
duplicate JSON keys, invalid identities/displayed numbers, unsupported envelopes
and invalid source text refuse the summary. The existing 1 MiB input bound and
2-second idle/reduction deadlines remain in force.

Failed native exits, stderr, invalid UTF-8, incomplete capture, unavailable raw
storage, cancellation and views that are not smaller including their receipt
retain the original output. Aliases, node names, selectors, namespace flags,
watch, other flag forms, shell expansion, ordinary pipes/files, merged
descriptors, startup-sensitive environments and direct producer invocation
retain their existing native behavior. The Pod and foreground routes are unchanged.

## Evidence and scope

The retained `Node-all.json` source has three Nodes and 24,867 bytes. Its original
commands, exit/stream receipts and hash remain in the
[source corpus](../fixtures/kubectl-deployments/SOURCES.md). `Node-single.json`
has one Node and an archived selector command; both the selector form and a
single-item inventory remain native in this packet.

The combined normal installed-package proof now has five archived summary
cohorts and four native controls, while preserving the manifest's historical
Deployment-only expectations. It verifies Node labels/spec/non-image status
spans, catalog counts, full original recall, declared diagnostics, failure,
cancellation and global activation alongside the existing resource/GH checks.

This is installed replay of retained controlled-cluster bytes. The finite
[delivery record](plans/operation-dominance/W04-NODES-DELIVERY.md) identifies the
pins, review and completion criteria. Publication receipts are tracked in
[distribution status](DISTRIBUTION.md).
