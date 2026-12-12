# Readable Deployment inventories

The 0.10.1 route summarizes a successful, complete Deployment inventory
on the existing explicitly selected Linux Bash capture route. It lists every
Deployment in source order, retains its namespace/name, full UID, generation,
deletion timestamp and requested replicas, and shows its complete original
`status` object. Conditions, messages, reasons, timestamps, unknown status
fields and their JSON spelling remain as produced.

Missing values are labeled `absent`; they are never reported as zero or healthy.
An empty status object remains different from a missing status. The summary
omits Deployment templates and other bulky metadata from the initial display.
The exact original JSON is saved and read back before the view is published.

## Supported command and capture

The initial grammar is one literal command, with this exact argument order:

```sh
kubectl get deployments -n example --chunk-size=0 -o json
```

The namespace must be a valid lowercase DNS label. The invocation is never
rewritten or repeated. The existing `hugr-lean on` configured shell, or the
existing explicitly selected `hugr-lean-shell`/`launch` shell, must own the
capture. The route requires Linux `/bin/bash -c`, null stdin, distinct captured
output sockets, successful exit, complete stdout and empty stderr. A native
Bash PATH alias or direct `kubectl` invocation does not select this capture.

Ordinary pipes, files, merged sinks, startup-sensitive shell environments,
quoted/expanded commands, selectors, watch, all-namespaces, alternate flag
spellings and other argument orders retain their native behavior. This packet
does not add a foreground-terminal route or change the existing Pod route.

## Original output

The view ends with the original UTF-8 byte count, SHA-256 and a normal receipt:

```text
[full output: hugr-lean recall <id>]
```

Use that exact command to retrieve the complete original. Existing line-range
and literal-search recall also work with this ID. Raw lookup is normal use when
the task needs templates, selectors, annotations or other omitted metadata.
Existing local retention limits apply; an expired or unavailable record is
reported as unavailable by recall. No separate recovery codec is required.

## Bounds and exact fallback

Admission requires a `v1` `List` of 2–256 `apps/v1` Deployments, all from the
requested namespace, with unique names and UIDs. The existing bounded JSON
parser rejects duplicate keys and retains source spans. Pagination markers
indicating remaining items, unsupported envelope fields, invalid identities,
malformed displayed generation/replica values, partial JSON and unsafe text
refuse the summary. Numeric spellings inside status remain unchanged.

Capture is limited to 1 MiB, with 2-second idle and reduction deadlines. Failed
commands, stderr, invalid UTF-8, incomplete output, unavailable storage,
cancellation and a summary that is not smaller all preserve the original.
No status object or diagnostic message is truncated to meet a size target.
ReplicaSets, Nodes, Services and single/empty inventories are outside this
addition's scope.

ReplicaSets now have their own separately admitted
[summary and original-reference contract](KUBECTL-REPLICASETS.md). A ReplicaSet
response still refuses the Deployment report; the actual command selects the
appropriate report.

## Evidence and interpretation

The [corpus manifest](../fixtures/kubectl-deployments/manifest.json) pins all nine
archived real-cluster observations. Two Deployment lists exercise this pure
summary; seven sources exercise its refusal. The original #257 installed proof
also preserved those seven other commands. The #258 combined proof added both
ReplicaSet cohorts. The later [Node delivery](KUBECTL-NODES.md) adds Node-all,
bringing the current combined proof to five summaries and four native controls.
Each resource report keeps its separate source grammar. Pure tests inspect
complete original status substrings and lexical edge cases. The installed proof packs
and installs the ordinary package, then exercises the shell boundary, exact
recall, activation, cancellation and native fallback using local producer
replay. It also checks the existing GH document route after the shared selector
refactor. No package overlays or external model calls are part of this proof.

These are finite engineering checks, not a universal coverage or model-token
savings claim. See the [delivery and campaign record](plans/operation-dominance/W04-DEPLOYMENTS-DELIVERY.md)
for source pins, ownership and historical results. Publication receipts are
tracked in [distribution status](DISTRIBUTION.md).
