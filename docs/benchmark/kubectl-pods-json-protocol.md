# Explicit pod JSON: native replica comparison protocol

**Current campaign: stopped before inference.** The first published frozen codec
`28c000efeb7c57dce44fe43e14ba00eca92c7fd2` missed the per-case 40% token
threshold on both v1.37.0 inputs: cart 27,389 → 16,777 tokens (38.74548% fewer),
and fulfillment 56,491 → 37,716 tokens (33.23538% fewer). The runner below is
prepared tooling, not an executed model experiment. No model requests or
activation followed that failed gate. Preserve the initial measurements and
the formerly withheld case's first-exposure status; do not retune on it and
continue calling it unseen holdout data.

The user approved changing the observed command to explicit native structured
output. The original `describe` experiment remains historical research. This
protocol does not rewrite any command, activate a profile, or issue additional
API requests on behalf of a production command.

```sh
kubectl get pods -n cart -l app=cart -o json
```

A second workload uses its own namespace and selector. Its setup is separately
frozen in `scripts/kubectl-pods-json-capture.py`. The implementation agent must
freeze its first codec commit before receiving that workload's exact definition
or captures. Record the source commit and the first exposure. If later changes
use those inputs, report them as validation/regression data; do not continue
calling them unseen holdout inputs.

## What an observation can prove

The exact JSON object boundaries identify each pod and each named regular/init
container. Evidence includes its original RFC6901 pointer, literal JSON value,
UTF-16 source span, and source line. A declared shared field needs equal literal
values from every member of its declared group. Grouping requires compatible
namespace, ReplicaSet owner identity/UID, labels and container identities.
Running does not establish readiness. A missing value remains unknown.

Events are unavailable in this observation: the PodList contains no Event list.
The warning-only command below is measured as a separate practical workflow.
Warnings alone cannot prove current readiness and must produce an abstention
under the common question. Fixture setup, warning comparison and status checks
are separate capture operations; they are not part of feature execution.

## Capture genuine native inputs

Use the already pinned Linux matrix from the native describe experiment:

| kubectl | kind | node image |
| --- | --- | --- |
| v1.32.2 | v0.30.0 | `kindest/node:v1.32.2@sha256:f226345927d7e348497136874b6d207e0b32cc52154ad8323129352923a3142f` |
| v1.37.0 | v0.33.0 | `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5` |

```sh
python3 scripts/kubectl-pods-json-capture.py \
  --output "$PROOF_ROOT/captures" \
  --kubectl "$TOOL_ROOT/kubectl" --kind "$TOOL_ROOT/kind"
```

Each case captures one unchanged `get pods -n CASE -l app=CASE -o json` call,
with separate stdout, stderr, exit status, elapsed time, binary provenance and
SHA-256. The captured `pods.json` itself supplies current-state truth. A later
snapshot cannot relabel an earlier state. The setup verifies the two expected
faults against their exact pod/container identities in that observation.

The alternate is a distinct native command:

```sh
kubectl events -n cart --types=Warning
```

The capture helper retains before/after material changes for review. An image
pull failure transitioning to another state is reported; output is not edited
to retain a more convenient reason. Kubeconfig remains in a private temporary
directory and is excluded from artifacts. Workloads and command receipts are
retained. The cluster is removed on completion or failure.

## First-view measurement and recovery

After building the exact candidate and its recovery CLI:

```sh
node --import tsx scripts/kubectl-pods-json-benchmark.mjs \
  "$PROOF_ROOT/captures" "$PROOF_ROOT/measurements" \
  "$TOKENIZER_DEPS" "$FROZEN_CODEC_SHA"
```

The tokenizer is `@dqbd/tiktoken` 1.0.22 with `o200k_base`. Count the complete
first view, including the real recovery instruction and all reconstruction
material. Keep byte counts separate from token counts. The product target is
70–90% fewer tokens in each complete view. Both cases must use at least 40%
fewer tokens before inference or process integration is considered; that is
only the admission floor. Report both floor and target attainment. Crossing
the floor is not achievement of the product target. A missed threshold remains
in the report.

The decoder is a separate process receiving only serialized view bytes on
stdin through the real CLI entry point:

```sh
hugr-lean recover kubectl-pods-json < view.txt
```

Compare its output byte for byte with the exact observed original. Source spans
must match the AST node of the claimed pointer, not merely another occurrence
of the same literal value. JSON.parse supplies a separate semantic value check.
Validate pod/container ownership and actual group membership independently of
the renderer. Record source hashes, frozen-codec identity and whether the codec
still equals that freeze. The measurement is a pure codec proof, not installed
native shell/harness activation proof.

Retain all eleven measured build/decode times, including the first cold call.
Report the ten subsequent samples and their median separately. The K3 speed gate
adds the worst observed cold/warm render time to candidate HTTP response time.
This conservatively accounts for measured view work; it does not claim to time
native command execution, module startup, shell interception or process I/O.
Those costs need the later installed proof.

## Freeze and execute the 30-request comparison

Use v1.37.0 for the timed experiment, and both versions for token/recovery
controls. Run five fresh requests for each of native JSON, candidate and native
Warning-events output, on each of the two cases: 30 requests total. Shuffle
once with seed 69819. Use the exact question from
`scripts/kubectl-pods-json-judge.py` for every arm and case.

The question asks for current unready pod/container identities, current state
and literal reason, pod Ready=false evidence, container ready=false evidence,
and a current-state witness. Evidence values are parsed JSON values: formatting
and key order may differ. Original pointer ownership and values must match.
Generated summaries and another pod's equal-looking value cannot substitute.
Do not infer a readiness-probe cause absent from Pod status. Events remain
unavailable for both JSON views.

The model is `nvidia/nemotron-3-ultra-550b-a55b:free`, Nvidia provider only, through
the official OpenRouter chat completions endpoint. Pin temperature 0, maximum
4096 output tokens, reasoning disabled, zero-price route, no fallback, no tools,
no recall and no client retries. Keep the current official endpoint catalog and
its hash with the plan. The credential is supplied through the process
environment, never embedded in commands, plans, source or artifacts.

Prepare the exact plan without inference:

```sh
python3 scripts/kubectl-pods-json-k3.py \
  --metrics "$METRICS" --tokenizer-deps "$TOKENIZER_DEPS" \
  --model-endpoints "$MODEL_CATALOG" --output "$PREPARED_PLAN" --prepare-only
```

Before inference, the runner replays the current renderer, repeats independent
CLI recovery, and verifies source/observation hashes and all token counts. The
runtime tree must be clean and match the measurement candidate. Execution
requires the SHA-256 of the reviewed exact prepared `plan.json`:

```sh
python3 scripts/kubectl-pods-json-k3.py \
  --metrics "$METRICS" --tokenizer-deps "$TOKENIZER_DEPS" \
  --model-endpoints "$MODEL_CATALOG" --output "$FRESH_RUN" \
  --approved-plan-sha "$PLAN_SHA256"
```

Every trial records request, response, answer, provider generation identity,
usage, hashes and separate format/diagnosis/evidence judgments. Wrong and timed
out answers remain in the denominator of five and receive 60,000 ms for the
time-to-correct metric. Keep means and worst cases beside medians. Retain
provider caching information from reported usage. A blocked provider or invalid
identity stops without a retry or route substitution; unattempted slots stay
explicitly unattempted. An interrupted in-flight request remains an unknown
outcome and is never silently repeated.

K3 passes only when both complete candidate views meet the token threshold,
candidate correctness is at least native correctness, and candidate median
HTTP time to correct plus measured render budget is below native's median.
The warning alternate is reported separately. Passing K3 permits subsequent
integration work; it does not accept K1, K2, K4, K5 or K6 automatically.

## Offline controls

```sh
python3 scripts/kubectl-pods-json-judge-test.py
node --import tsx --test scripts/kubectl-pods-json-benchmark-test.mjs
python3 scripts/kubectl-pods-json-k3-test.py
```

These controls validate the scorer/verifier, not model performance. Native
capture, the packed candidate, terminal/harness behavior, SIGKILL survival and
exact-SHA CI each retain their own receipts.
