# Pod JSON v2 K3 r2: explicit evidence scope and native rollouts

Campaign ID: `kubectl-pods-json-v2-k3-r2-20261207`.

This is a separate additional experiment after the complete negative campaign
recorded in [the r1 report](kubectl-pods-json-v2-k3-results-2026-12-07.md).
That campaign used all thirty requests and remains **K3 NOT_PASSED**. Its
responses, timings, hashes, live branch and scoring are immutable. They are not
excluded as zero-call failures, reused as fresh responses or silently rerun.

The [campaign record](kubectl-pods-json-v2-k3-r2-campaign.json) grants this new
namespace a maximum of **thirty additional requests**: two cases, three arms and
five fresh requests per case/arm. The aggregate maximum is sixty for these two
named campaigns only; unrelated repository campaigns are outside that count.
The record binds the r1 public summary and original results/artifact identities.
No activation, merge, tag or release follows from this authorization.

## Declared changes and preserved sources

The baseline for this continuation is
`8579d242094a38892a64b6530d74515472cb8b50`. The product renderer, recovery CLI,
build dependencies, legacy judge and HTTP settings remain frozen at
`31ec4d88b5fcc3fda1934fd143bd13136ebda609`.

The deliberate r2 change is the common
[question protocol](kubectl-pods-json-v2-k3-r2-question.json), which appends a
general explanation of evidence ownership to the complete original question.
The pod Ready-condition reference belongs only in the pod evidence array.
Every container evidence path must begin with the exact original status-object
prefix, including its trailing slash: `/items/N/status/containerStatuses/M/`
or `/items/N/status/initContainerStatuses/M/`. Original item/container indices
must be retained. Additional references still undergo every ownership and
literal-value check. The clarification supplies no observed index, pod name,
container name, reason, timestamp or answer from either workload.

The exact same question bytes are used in all thirty requests and all three
arms. The system message, observation delimiters, model settings and scoring
remain unchanged. The request adapter receives the explicit question; it does
not change the legacy judge's source or its `QUESTION` global. The plan pins
both the complete question hash and the question-record file hash.

The strict judge still rejects pod-condition references inside a container's
evidence array, references to the status object itself without the required
trailing prefix, incorrect original indices/literals and absent witnesses.
Correct diagnosis alone does not satisfy the evidence contract. The known
completed-init limitation remains a pre-inference refusal condition; native
status bytes must not be edited to accommodate it.

## Design fixed before native observation

The active [holdout design](kubectl-pods-json-v2-k3-r2-holdout.json) was recorded
at `2026-12-07T13:59:38Z`, SHA-256
`dcf803d60b07b8a161f1d26522b5f73f8233d4ef86e8801df3d80cb1c7394db6`.
The earlier proposal is retained byte for byte as
[a superseded proposal](kubectl-pods-json-v2-k3-r2-holdout-proposal.json), SHA-256
`1fdc6065cfc92078c9fd7de8d00f5bd12c5ae5efb6a17d1ae4460b1ebcb72c51`.
Pre-observation review found that proposal did not prove an old/new rollout
inside one Deployment. It had zero native captures, measurements and model
calls. The correction happened before exposure, not in response to outcomes.
The `supersedes.commit` SHA identifies a local design checkpoint, not a
GitHub-published commit. The retained proposal bytes and SHA-256 identify its
contents independently; no GitHub commit link is claimed for that checkpoint.

Cart remains the exposed control, with its r2 recipe revised to include a real
template rollout. It has twelve baseline replicas and one surge replica, two
ReplicaSets owned by the same Deployment. Dispatch is the new workload: five
old worker replicas, one new worker replica and five stable gateway replicas;
the workers' two ReplicaSets have one Deployment owner, with a separate gateway
Deployment. Each case expects two currently unready pods/regular containers
and retains a historical Warning from a recovered old pod. These are design
expectations; names, order, status, literals and counts must be observed.

Both cases must prove old/new ReplicaSets for the **same Deployment UID** from
native evidence, on both clients. The verifier reads the baseline PodList and
owner inventory plus the current PodList and owner inventory, checks their
separate command receipts and stderr, then resolves pod-to-ReplicaSet and
ReplicaSet-to-Deployment ownerReferences by UID. Old/new ReplicaSet UIDs,
revisions and template images must differ, and current observations must
contain the respective old and new pods. A second unrelated Deployment or a
pod-image mutation is not a substitute for this proof.

`sameDeploymentRolloutVerified` in metrics is only a recorded result. Admission
runs the independent verifier again over the exact native bytes and requires
that property in its freshly computed receipt for both cases and both clients.
A stored boolean cannot authorize inference without this replay.

## Native capture, tokens and recovery

Use the existing pinned v1.32.2/v1.37.0 clients, kind versions/node images and
workload images. Capture once per client in a proof directory with sibling
`captures` and `measurements` directories. Capture has no model credential and
makes no model request. The complete source and both new protocol records are
committed before observation; their hashes and the design hash are bound to
the clean candidate and both client provenances.

```sh
python3 scripts/kubectl-pods-json-v2-k3-r2-capture.py \
  --output "$PROOF/captures" --kubectl "$TOOLS/kubectl" --kind "$TOOLS/kind"
node --import tsx scripts/kubectl-pods-json-v2-k3-r2-benchmark.mjs \
  "$PROOF/captures" "$PROOF/measurements" "$TOKENIZER_DEPS"
node --import tsx scripts/kubectl-pods-json-v2-k3-r2-benchmark.mjs \
  --verify "$PROOF/measurements/metrics.json" "$TOKENIZER_DEPS"
```

Metrics schema: `hugr-lean/kubectl-pods-json-v2-k3-r2-metrics/1`.
Provenance schema: `hugr-lean/kubectl-pods-json-v2-k3-r2-provenance/1`.
Verifier schema: `hugr-lean/kubectl-pods-json-v2-k3-r2-input-verification/1`.
Paths remain relative to `metrics.json` with `artifactPathBase` set to
`metrics-directory`; whole artifacts can be relocated without changing bytes.
Private kubeconfig stays outside uploaded evidence. Controlled native captures
and all partial/failure evidence remain outside Git in original artifacts.

Both complete views on both clients must meet the **40% admission floor**.
Report the **70–90% target** separately. Token counts use pinned
`@dqbd/tiktoken` 1.0.22, `o200k_base`, and include all reconstruction data and
the real installed recovery instruction. They are not provider usage counts.
Standalone and clean-installed decoders must recover every original byte under
LF and CRLF view transport. Refusal, missing rollout proof or failed token floor
blocks inference and remains a result; it does not authorize retuning or silent
recapture. The renderer remains unchanged after exposure.

## Portable plan and fixed request contract

The primary timed observations are v1.37.0; v1.32.2 supplies compatibility,
token and recovery controls. Arms are native JSON, complete Lean view and the
separate Warning-events listing. Seed 69819 shuffles the thirty unique slots.

```sh
python3 scripts/kubectl-pods-json-v2-k3-r2.py \
  --metrics "$PRIMARY/measurements/metrics.json" \
  --compatibility-metrics "$COMPATIBILITY/measurements/metrics.json" \
  --tokenizer-deps "$TOKENIZER_DEPS" --model-endpoints "$PUBLIC_CATALOG" \
  --output "$FRESH_PREPARED_DIRECTORY" --prepare-only
```

Preparation verifies source identity, the complete prior campaign accounting,
both native artifacts, their independently reconstructed rollout/recovery proof,
the exact question and the public endpoint catalog. The portable plan binds
candidate/tree, input hashes, oracle hashes/counts, every source hash, campaign
and question-record hashes, prior campaign identity, thirty-slot budget and
schedule. It publishes no native oracle payloads. Review its exact bytes and
SHA-256 before any credential-bearing execution step.

Model: `nvidia/nemotron-3-ultra-550b-a55b:free`, Nvidia only, temperature zero,
maximum 4096 output tokens, reasoning disabled and zero maximum prices. The
official non-streaming HTTPS transport has a sixty-second request deadline,
no tools, no recall, no client retries and no provider fallback. Invalid
model/provider/usage evidence, a provider block or an interrupted request stops
the campaign. An unknown outcome consumes its reserved slot and is never retried.

The runner removes `OPENROUTER_API_KEY` from its environment before any Git,
Node or decoder subprocess. Only the HTTP transport receives its in-memory
value. Credentials are excluded from request/response evidence and never saved.
Provider usage and actual HTTP durations remain separate from controlled token
counts and the penalized scoring metric.

Before transport, a slot is durably reserved in the summary and hash-chained
journal. Even SIGKILL leaves it counted as unknown rather than zero attempts.
Every journal row identifies this campaign. The new budget is at most thirty;
the retained prior budget remains thirty in a separate accounting field. An
existing output directory, prior slot or prior workflow execution cannot resume.

## Single CI execution through the existing credential

The new workflow is `.github/workflows/kubectl-pods-json-v2-k3-r2-model.yml`.
It accepts only branch creation on `ci/kubectl-v2-k3-live-20261207-r2`, attempt
one, with marker `[kubectl-v2-k3-r2-model]`. It uses serial concurrency without
cancellation. There is no prior-run exception in the r2 namespace.

The admission commit has the captured candidate as its only parent and adds
exactly three files beneath `docs/benchmark/kubectl-pods-json-v2-k3-r2-execution/`:
`admission.json`, `reviewed-plan.json` and `endpoint-catalog.json`. The admission
pins the candidate/tree, workflow/helper hashes, campaign/question-record hashes,
capture run/attempt, both artifact IDs/ZIP hashes and reviewed plan/catalog hashes.
The workflow checks out the captured candidate for execution.

Before any model credential is available, CI rechecks the original r1 run and
artifact identity and records its thirty requests, verifies that this r2 workflow
has only the current first run, downloads both original captures and rebuilds
a byte-identical plan. GitHub artifact authorization is removed before child
processes and never forwarded across the signed-storage redirect. The sole final
execution step receives the existing `LEAN_OPENROUTER_NATIVE_TEST_KEY` secret;
the log pipe explicitly removes the model environment variable from `tee`.
No auth probe, credential file or new stored secret is needed.

Execution uses `--approved-plan-sha` with the reviewed hash and a fresh output
directory. All completed and interrupted receipts are uploaded even on failure.
The old live branch and workflow are not rerun or modified. A green workflow
means completion of the experiment; its recorded K3 value determines the gate.

## Acceptance and reporting

K3 requires complete acceptable evidence for all thirty responses and verified
native rollout scope in both cases/clients. Each case must have candidate
correctness at least equal to native, at least three correct candidate answers,
and lower candidate median time to correct plus worst measured render budget.

Each arm retains five planned slots in its denominator. Wrong, unavailable,
timed-out or unattempted answers receive **60,000 ms** time to correct. This
penalty is not an observed timeout. Report raw elapsed HTTP time independently.
The render budget is the largest of eleven recorded samples; report the warm
median too. Native command execution, process/module startup and installed
terminal/harness transport are excluded and require their own evidence.

Report format, diagnosis and evidence separately, plus mean/worst time, every
attempt, provider usage and the complete ledger. Warning-only correctness means
abstention about current readiness. Five repeats describe this sample, not
universal performance. Do not regrade this campaign with a later question or
weaker evidence rule. K1/K2/K4/K5/K6 and installed/process proofs remain separate;
activation stays disabled, and no merge, tagging or release is authorized.

## Offline controls

```sh
python3 scripts/kubectl-pods-json-v2-k3-r2-test.py
python3 scripts/kubectl-pods-json-v2-k3-r2-ci-test.py
node --import tsx --test scripts/kubectl-pods-json-v2-k3-r2-benchmark-test.mjs
```

These use synthetic observations and mocked responses. They are not native
captures, provider calls or acceptance evidence. Reused utilities and copied
transport/test material are MIT code from this repository, with donor paths,
commits and changes recorded in their module docstrings. All r1 sources and
evidence remain byte-identical to the recorded continuation baseline.
