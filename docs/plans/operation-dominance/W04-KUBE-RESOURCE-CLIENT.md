# W04-A — controlled real-client resource-list follow-up

Status: CONTRACT_FROZEN; research-only.
Prerequisite: [controlled-data feasibility](W04-KUBE-RESOURCE-FEASIBILITY.md).
Freeze the exact candidate resource index, oracle and unchanged JSON v2 codec
from `ca0fef789de0817f0be0df0a5686f6313db291db`. The transport/measurement
harness may change, not the representation. No production files or registration.

## Scope and controls

Use actual pinned kubectl Linux amd64 clients v1.32.2 and v1.37.0; the binary
SHA-256 pins are already established in scripts/kubectl-native-fixtures.py.
For each, capture one invocation of each of four resource kinds (Deployment,
ReplicaSet, Service, Node) for two new controlled fixture sizes: 24 similar
and 19 varied items. These reuse the frozen generator and are not independent
representative cluster data. The API listens on loopback only, and receives
only the frozen fixture data. No real credentials or external cluster.
Use an isolated kubeconfig, HOME and cache, explicit server resource discovery,
and literal `kubectl get <resource> --all-namespaces -o json --chunk-size=0`
for namespaced resources; omit --all-namespaces for nodes. Capture exact
stdout/stderr/status and request journal. Each capture requires exit zero,
empty stderr and exactly one resource-list GET (discovery GETs separately).
The captured List must contain the exact fixture items, in order, including
identity/spec/status. No modification to the captured bytes before scoring.

Verify one invocation per capture, source hash, client hash, argv, list
identity/count, fixture equivalence and full original reconstruction. Use
the unchanged resource-index oracle; no implicit claim about model utility.
Measure all 16 planned captures, per resource/client and overall; keep
Service's previous miss in the matrix. If capture fails, retain the failure
and mark the candidate result missing, not zero. Include full view/recovery
cost in o200k_base token measurements. Separate controlled-client proof
from genuine cluster holdout and native Lean interception proof.

40% floor, 70–90% target; no runtime changes, no new hooks or adapters.
