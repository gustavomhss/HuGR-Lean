# W04-A — independent disposable Kubernetes cluster capture

Status: CONTRACT_FROZEN; research-only. Follow-up to
[controlled real-client results](W04-KUBE-RESOURCE-CLIENT.md).
No production registration or process-boundary change.

## Frozen candidate and cohort

Reuse exactly the generator-independent resource index, oracle and existing JSON v2
codec frozen at `ca0fef789de0817f0be0df0a5686f6313db291db`. Only a measurement
mode and external capture/score scripts may change. Do not tune against this cohort.

Use one disposable three-node kind cluster in a Linux GitHub Actions runner:
kind v0.30.0 and kubectl v1.32.2, the existing verified binary/image pins from
`scripts/kubectl-pods-capture.py` and the prior capture workflow. No cloud cluster,
user kubeconfig, credentials, external production workload or model provider.
Reuse the existing MIT capture lifecycle. Keep kubeconfig and cluster config private;
delete only the newly created, uniquely named cluster in cleanup.

This is a real Kubernetes API server and real controller output, but a deliberately
constructed CI workload, not a customer/production sample. Design independently
of the previous synthetic JSON generator:

- Two namespaces: lean-dom-similar (16 deployments and services), lean-dom-varied
  (12 deployments and services). Use create, not client-side apply, so no artificial
  last-applied annotation inflates repeated data. Most deployments have zero desired
  replicas, two per namespace have one, and one varied deployment is deliberately
  unscheduled using a nonexistent node label. The two actual workers and control
  plane create naturally different Node records. Workloads use pinned busybox only.
  Vary selector, resource requests, ports, strategy, labels, sidecars and Service
  port/selector/headless shape in the varied namespace; retain actual server defaults,
  UIDs, statuses, conditions, owner references and timestamps.
- Wait for real controller observation and one owned ReplicaSet per deployment.
  Verify healthy and unscheduled workload states before taking the measured captures.
- Exactly nine measured client invocations: deployments, replicasets and services in
  each namespace (6), all Nodes (1), one Node selected by its hostname label (1),
  and deployments in an empty namespace (1). For each, get with explicit
  `--chunk-size=0 -o json`, no intermediate rewriting. The last two are small/empty
  controls, not selected compression successes. Service remains a separate below-floor
  candidate; no family is waived by pooling.

## Evidence and gates

Capture stdout/stderr/exit once per planned invocation, with hashes and literal argv.
Record source fixture manifest, cluster/client versions, actual count/identities,
deployment/ReplicaSet ownership and observed ready/pending status. Verify expected
names/counts and relationships independently of the compression oracle. The score
must use the exact captured bytes (no JSON reserialization), validate the entire
candidate and exact inverse, count all visible index/recovery tokens with
o200k_base @dqbd/tiktoken@1.0.22, include failures and passthroughs, and report each
family separately with global and eligible totals. No external model calls.
Fail closed on missing/truncated/nonzero or semantic/capture mismatch.
Capture errors are not measured zero savings.

Floor 40%, preferred 70–90%. Three-node results are not proof of large-fleet
performance. A numerical pass only permits further installed native route and
model utility qualification. No production feature or release is authorized.


## Completed independent cluster holdout

[Run 48201784881](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48201784881)
passed at `bb36bf0f37fa837025014a09f21a01978e568b03`. Frozen representation and
runtime equivalence passed. The disposable three-node cluster was created,
all workload/controller relationship and ready/pending checks passed, nine
planned native observations captured, zero errors. Cleanup ran through the
existing capture lifecycle.

[Artifact 16236247234](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48201784881/artifacts/16236247234).
ZIP SHA-256 independently verified:
`013192a8946b1535dd59d42bdb9d8a56827c95740f63eb3080a38cacb65c07b9`.
All nine archived stdout hashes, empty stderr, exit status, invocation counts,
item counts and CI-reported reconstruction hashes reconciled against the ZIP
bytes. Independent decoder reexecution was not performed outside CI.

| Family | Scope | Native tokens | Effective tokens | Reduction |
| --- | --- | ---: | ---: | ---: |
| Deployment | two namespace lists | 25,004 | 6,066 | 75.74% |
| ReplicaSet | two namespace lists | 23,160 | 7,095 | 69.37% |
| Node | three-node list | 5,138 | 1,975 | 61.56% |
| Service | two namespace lists | 8,579 | 7,293 | 14.99% |
| All | seven eligible | 61,881 | 22,429 | 63.75% |
| Small/empty controls | two | 1,815 | 1,358 | 25.18% |
| All | nine global | 63,696 | 23,787 | 62.66% |

Per-case reduction: Deployment similar 79.49%, varied 70.89%; ReplicaSet
similar 72.81%, varied 64.97%; Service similar 15.64%, varied 14.15%;
three-node list 61.56%; single-node control 25.69%; empty Deployment 0%.
The three candidate families passing the numerical floor account for
53,302 → 15,136 tokens (71.60%) on their five eligible cases.
That is a separately labeled candidate subset, not the overall result.

Disposition: Deployment meets target; ReplicaSet and Node pass minimum
but not preferred target on this cohort. Service remains HOLD and must not
enter any proposed native route. No pooling can waive the Service failure.
Three Nodes are a limited inventory, not fleet-scale qualification.
Next gates: independent model task utility (no provider call authorized
by this study), bounded performance and installed native process/recovery
proof. Native design must reuse the explicitly opted-in generic captured
shell or an independently qualified terminal route; no expansion of the
legacy OpenCode-specific admission path. No production source modified.
