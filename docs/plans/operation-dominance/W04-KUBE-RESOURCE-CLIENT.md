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


## Controlled-client result — complete, 2026-12-08

[Run 48200916270](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48200916270)
passed at `22d9836e1e4ef0413835b3357440b412313538ab`.
CI verified the unchanged generator, resource index, oracle and production tree.
Both pinned binaries were verified; all 16 captures passed, exactly one
resource-list GET and one producer invocation per capture, empty stderr,
zero capture/reconstruction errors.
[Artifact 16236411238](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48200916270/artifacts/16236411238),
CI-reported ZIP SHA-256 `a64cec0a963bb65efe35d748d4b7b2a242af7db9d0cb253e27244c31073518b9`.

| Family | Cases | Original tokens | Effective tokens | Reduction | Disposition |
| --- | ---: | ---: | ---: | ---: | --- |
| Deployment | 4/4 | 77,674 | 14,368 | 81.50% | TARGET, controlled real-client |
| ReplicaSet | 4/4 | 79,702 | 15,698 | 80.30% | TARGET, controlled real-client |
| Node | 4/4 | 89,106 | 22,616 | 74.62% | TARGET, controlled real-client |
| Service | 4/4 | 31,452 | 20,584 | 34.55% | HOLD below floor |
| All | 16/16 | 277,934 | 73,266 | 73.64% | diagnostic aggregate |

Each client has the same measured totals for the respective family.
The three qualifying families combined: 246,482 → 52,682 tokens (78.63%).
This is a subset summary by family disposition, not a replacement for the full
cohort. No Services acceptance. These are real client bytes against a synthetic
controlled API, not actual cluster holdouts or native Lean interception.
Remaining: representative authorized cluster captures, independent model utility,
performance bounds, installed native process and recovery proof, and integration
review. W04-A and W00 remain incomplete. No runtime activation or release.
