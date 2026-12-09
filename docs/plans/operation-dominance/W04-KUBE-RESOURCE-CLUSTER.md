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
