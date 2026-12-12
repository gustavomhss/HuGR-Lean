# Deployment summary source corpus

All nine JSON files are exact stdout captures from this repository's disposable
three-node Kubernetes CI study. They are not production/customer data and were
not regenerated or reformatted for this integration. The package proof replays
these bytes; it does not claim to create a new live cluster.

- Repository/license: `gustavomhss/HuGR-Lean`, MIT (`LICENSE`).
- Capture commit: `bb36bf0f37fa837025014a09f21a01978e568b03`.
- [Capture run 48201784881](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48201784881).
- [Artifact 16236247234](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48201784881/artifacts/16236247234).
- Artifact ZIP SHA-256: `013192a8946b1535dd59d42bdb9d8a56827c95740f63eb3080a38cacb65c07b9`.
- Original archive paths: `w04-cluster/<filename>`; original receipt records
  were taken from `w04-cluster/captures.json`.
- Clients/workload: kind v0.30.0, kubectl v1.32.2, two controlled namespaces,
  real API/controller output and one deliberately unscheduled Deployment.
- Changes: copied JSON bytes unchanged; retained count, namespace, literal argv,
  exit/stderr facts and stdout byte/hash receipts in `manifest.json`; added
  this new integration's `expected` disposition separately.

For the original Deployment-only packet, only the two Deployment lists were
eligible. The manifest's `expected` field still describes that pure profile;
the other seven observations remain its refusal controls.

The subsequent ReplicaSet packet reuses both unchanged ReplicaSet files and
checks their references against the retained Deployments by namespace/name/UID.
Its pure profile has its own two-summary/seven-refusal expectation. At #258 the
combined installed proof had four summaries and five native controls. The Node
packet additionally summarizes `Node-all.json`, with original labels/spec and
non-image status values, while `Node-single.json` and its selector remain native.
The current combined proof therefore has five summaries and four native controls.
Neither source bytes nor historical manifest dispositions/measurements change.
Historical W04 codec results remain on their source branch.

Source-code donors are separately pinned in
[the delivery packet](../../docs/plans/operation-dominance/W04-DEPLOYMENTS-DELIVERY.md).
