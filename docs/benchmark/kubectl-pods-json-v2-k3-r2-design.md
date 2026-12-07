# R2 workload design and methodological review

This campaign tests a clarified common question on the unchanged pod JSON v2
renderer and unchanged judge. It does not alter the completed negative
[first campaign](kubectl-pods-json-v2-k3-results-2026-12-07.md). No native r2
capture, renderer measurement of an r2 observation, or model request preceded
the active workload design recorded below.

## Freeze and explicit pre-observation scope correction

The product source, recovery payload and decoder remain frozen at
`31ec4d88b5fcc3fda1934fd143bd13136ebda609`. The original judge, including its
original `QUESTION` constant, also remains byte-identical; its SHA-256 is
`dbacf5d55d5d1d1a0524671a4c6b3ae086507873e573c154adaf49945b61ffa8`.

The initial r2 [proposal](kubectl-pods-json-v2-k3-r2-holdout-proposal.json) was
recorded at `2026-12-07T13:47:21Z` in local checkpoint commit
`8500cb718d54bdd76e5bb9cc6baa5678e0c5f1cc`. Its exact preserved SHA-256 is
`1fdc6065cfc92078c9fd7de8d00f5bd12c5ae5efb6a17d1ae4460b1ebcb72c51`.
Review found a scope defect before observation: two independent Deployments
do not demonstrate old/new ReplicaSets of one Deployment. The inherited cart
`mixed()` recipe also used one ReplicaSet and individual Pod mutations. Neither
description can silently satisfy the brief's mixed-rollout requirement.

The coordinator therefore required an explicit revision before any capture or
inference. The active [revision 2 design](kubectl-pods-json-v2-k3-r2-holdout.json)
was recorded at `2026-12-07T13:59:38Z`, with SHA-256
`dcf803d60b07b8a161f1d26522b5f73f8233d4ef86e8801df3d80cb1c7394db6`.
It records the reason for supersession and zero native captures, renderer
measurements and model calls at the revision. The initial proposal remains
available with unchanged bytes. Earlier captures are not reclassified as
rollout evidence.

## Fixed workloads

Both cases use `maxSurge=1` and `maxUnavailable=0`. A Deployment template image
change creates one new pod whose image cannot be pulled. It cannot become
available, so the old replicas remain while the rollout is blocked. A distinct
baseline pod receives a readiness fault. Another baseline pod experiences and
recovers from a readiness failure, retaining a historical Warning.

| Case | Baseline and observed replicas | Ownership | Fault placement |
| --- | --- | --- | --- |
| cart | Twelve baseline pods, then thirteen observed | One Deployment; distinct old/new ReplicaSets | New pod's `api` waits for its image; second baseline pod's `api` remains running but unready; last baseline pod has recovered |
| dispatch | Five baseline workers and five gateways, then eleven observed | Workers Deployment has old/new ReplicaSets; independent gateway Deployment remains stable, giving three ReplicaSets total | New worker's `journal` waits for its image; second baseline gateway's `router` remains running but unready; last baseline worker has recovered |

Each case has exactly two unready pods and two unready regular containers.
Cart remains an exposed control family, now explicitly extended to a real
rollout. Dispatch is the independent workload: distinct Deployment groups,
different configurations, three regular containers in different declared
orders, successful init containers, shared emptyDir volumes, multiline
environment values and a different fault sequence. It is not presented as an
unseen variant of the previous inventory observation.

The selector decisions are fixed from lexically sorted baseline pod names
before faults. Actual generated names, UIDs, original `/items` positions,
container-status positions, timestamps and current reasons remain native
facts. No generated answer or prior model response supplies an oracle.

Cart creates its historical Warning before updating the Deployment. Dispatch
updates the workers Deployment first, then creates and recovers its historical
Warning. Both apply the current readiness fault last. Each failed image and
every replica count, selection and configuration is fixed in the design.
There is no token-driven increase in healthy replicas or selection of a more
favorable response size after observation.

## Truth and rollout proof

The capture records a healthy baseline PodList and native Deployment/ReplicaSet
objects before the template mutation. It later records updated native owners
and exactly one fixed PodList for the model comparison. Every native record
has unchanged argv, stdout, separate stderr, exit status and byte/hash receipts.
Warning-event output, raw events and the later PodList are separate records.
They never relabel the fixed observation.

Capture-time Python validation and independent benchmark JavaScript validation
both require:

- The declared baseline count is healthy and the same baseline pod UIDs remain
  in the fixed observation, together with exactly one new pod.
- Every pod controller reference binds by name and UID to its native
  ReplicaSet. Every ReplicaSet binds to the intended native Deployment UID.
- Both the old and new ReplicaSets of the rollout Deployment have observed
  pods. Their UIDs, numeric revisions, pod-template hashes and templates differ.
  The image transition is the declared failing image; the old template remains
  unchanged. The separate stable Deployment retains its own owner and template.
- The selected current failures and recovered Warning pod match native status,
  container identity and event-object UID. All other regular containers remain
  ready. Init termination remains natural source data.

`sameDeploymentRolloutVerified` is emitted only after these checks. The
`--verify` path repeats the native proof from the hashed files before emitting
its fresh verification flag. A declared `true` boolean cannot substitute for
owner records, baseline records or the old/new relationship. The model receives
only its assigned original PodList, complete view or Warning listing; owner
records are verification evidence, not additional context supplied to it.

The frozen judge's known completed-init limitation remains a hard precondition.
If an unready pod contains a successful nonrestartable init status with
`ready:false`, preserve the observation and stop before inference. Do not change
the status, change the judge, or recapture to obtain a favorable value.

## Question amendment and fairness

The first campaign produced only one complete correct answer out of five for
each cart arm and zero out of five for each inventory arm. Its diagnostic
dimension passed nineteen of twenty native/candidate answers. The preserved
diagnostic audit found evidence ownership and missing-witness failures in both
arms. A correct literal pod Ready reference placed inside container evidence is
an ownership failure under the frozen contract; it is not automatically a
fabricated factual value. These findings motivate clarifying the common task.

The new question record preserves the original question and adds an explicit
scope instruction: pod Ready evidence belongs in the pod's evidence; each
container's evidence, including additional references, must remain under that
container's original status-object path; original list indices must not be
renumbered. It supplies no case names, failing pod names, current states, answer
JSON or paths selected from the new observation. The same text and settings
apply to every arm, including native JSON and the Warning alternate.

This is a new adaptive experiment, not a retrospective correction of scores.
Because its common question and observations differ, a better result would
not isolate the causal effect of the prompt amendment alone. The renderer and
judge remain fixed, so the trial can still compare native and candidate views
fairly within the newly declared campaign. All negative first-campaign results
remain intact and are never pooled away.

## Temporal protocol and stopping rules

1. Preserve the original renderer/judge freeze and completed campaign.
2. Commit the workload design and its pre-observation scope correction.
3. Commit the common question, independent campaign budget and capture/
   verification sources. Hash the question and campaign records in each
   client's provenance before cluster creation.
4. Capture clients v1.32.2 and v1.37.0 once in separate fresh proof directories.
   Keep the complete baseline, setup, fixed observation, separate warnings,
   after-snapshot and failure records. Setup queries are disclosed; the first
   exposure receipt means the fixed comparison observation, not an assertion
   that readiness polling never occurred.
5. Verify native ownership, original evidence, full-view token counts and
   independent byte recovery. Record all eleven render samples. A failure or
   missed floor remains a failure; do not redesign or replace the observation.
6. Reconstruct and review one exact portable plan before the separately
   authorized model execution. Preserve thirty unique slots, zero-price fixed
   routing, one attempt per slot and conservative unknown-outcome accounting.

The [r2 protocol](kubectl-pods-json-v2-k3-r2-protocol.md) owns the exact common
question, model settings, budget, timing formula and execution admission.
Successful rollout validation does not relax the 40% floor, 70–90% target,
five-slot correctness or time-to-correct requirements. Sixty seconds remains
the declared penalty for noncorrect/unavailable answers, not a claim that each
such request actually timed out.

## Adversarial review perspectives

The following are review perspectives inspired by diagnostic skepticism and
explicit invariants. They are not reviews or endorsements by real people.

**House-style question:** could the proposed improvement be a scoring repair,
an easier case, a hidden answer hint or favorable sampling? The old scores
remain unchanged; the new question is common to all arms; the design precedes
new observation; raw truth supplies all names and values; no replacement or
retuning follows token or answer outcomes. The retained init limitation can
still stop the campaign.

**Lamport-style question:** which observations establish each claim, and in
what order? Design and protocol hashes precede native capture. Baseline and
current owner UID chains establish the actual rollout. The fixed PodList
establishes current state. Independent replay and recovery establish the view's
relation to its original bytes. The prepared plan and reserved-slot journal
bind later requests. A missing link yields refusal, not an inferred success.

Broader K2 coverage remains separate: missing/conflicting controllers, varied
nodes and digests, missing/conflicting status identities, unknown fields and
hostile-input preservation require their own evidence. K1/K4/K5/K6 installed,
process and activation proofs also remain separate. This design does not
authorize activation, merge, tag or release.
