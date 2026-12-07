# Frozen pod JSON v2: native usefulness qualification

This is the next experiment for PR #195. It does not activate the profile.
The product renderer, recovery CLI, dependencies and original question remain
frozen at `31ec4d88b5fcc3fda1934fd143bd13136ebda609`. The source freeze is recorded
in `kubectl-pods-json-v2-k3-freeze.json`; the previously exposed cart and
fulfillment observations remain regression evidence.

## Independent workload, fixed before observation

The design in `kubectl-pods-json-v2-k3-holdout.json` was recorded after the source
freeze and before any native observation or model answer from the new workload.
Its SHA-256 is `db62ffdd095542498e656c603619fadd684e346dad4dd736292e014b92994151`.
The two cases are cart (the exposed control) and inventory (the new workload).

Inventory starts with eight healthy replicas, three regular containers and a
successful init container preparing an emptyDir volume. A restored old pod
retains an historical Warning. A second ReplicaSet adds two surge replicas whose
worker readiness requires an absent release marker. The first new pod also has
an image-pull fault in its metrics container. The expected observation contains
ten pods, two ReplicaSets, two currently unready pods and three unready regular
containers. Actual names, paths, status ordering, state reasons and timestamps
come from the unchanged native observation. No token or answer outcome may be
used to redesign, relabel or silently recapture this workload.

The question and judge are inherited unchanged from
`scripts/kubectl-pods-json-judge.py`. The judge has a known limitation: a completed
nonrestartable init container with `ready:false` in an unready pod would be
misclassified. The runner refuses such observations before inference. Preserve
the natural status and record the limitation; do not edit native bytes or change
the workload to force a favorable status. A scorer amendment would require a
separate explicitly documented pre-inference protocol.

## Native capture and complete first view

Use the existing pinned clients, kind releases, node images and BusyBox image.
Run each client once in its own client proof directory, with sibling `captures`
and `measurements` directories. No capture helper calls a model or renderer.

```sh
python3 scripts/kubectl-pods-json-v2-capture.py \
  --output "$PROOF/captures" --kubectl "$TOOLS/kubectl" --kind "$TOOLS/kind"
node --import tsx scripts/kubectl-pods-json-v2-k3-benchmark.mjs \
  "$PROOF/captures" "$PROOF/measurements" "$TOKENIZER_DEPS"
node --import tsx scripts/kubectl-pods-json-v2-k3-benchmark.mjs \
  --verify "$PROOF/measurements/metrics.json" "$TOKENIZER_DEPS"
```

The primary timed client is v1.37.0; v1.32.2 supplies the second token/recovery
control. Each capture stores separate stdout, stderr, native argv, exit code,
binary/client provenance, the exact source/design hashes, and same-observation
truth. Warning events are a separate native workflow. Before/after state changes
remain visible and cannot relabel the earlier Pod JSON. Private kubeconfig stays
outside the artifact directory. Cleanup runs after success or failure.

The new benchmark uses the frozen renderer and independent source/ownership
checks. Its standalone decoder receives only the view on stdin and must recover
every original byte under LF and CRLF view transports. The count includes the
real `hugr-lean recover kubectl-pods-json-v2 < view.txt` instruction and every
reconstruction datum. Tokenizer: `@dqbd/tiktoken` 1.0.22, `o200k_base`. These are
controlled comparison counts, not a claim that the provider uses that encoding.
Provider-reported usage is recorded independently during inference.

Metrics use schema `hugr-lean/kubectl-pods-json-v2-k3-metrics/1` and
`artifactPathBase: "metrics-directory"`. File paths are relative to the directory
containing `metrics.json`, so a downloaded client artifact can be verified
without editing the evidence. The verifier rechecks native command receipts,
separate stderr, capture provenance, source hashes, complete-view tokens,
original evidence, deterministic replay and independent byte recovery.

All eleven renderer samples are retained: one cold sample and ten warm samples.
Report the warm median separately; the timing gate adds the **largest** observed
sample to candidate HTTP time to correct. Native command execution, shell
interception, process/module startup and installed transport are outside this
measurement and require the later K5/K6 proofs.

## Thirty fresh responses

Both cases and both clients must meet the **40% admission floor** before any
model request. Report the **70–90% product target** separately. A result between
40% and 70% is not achievement of the target. A refused view or failed floor
remains a recorded failure; no inference or process integration follows it.

The model campaign uses the v1.37.0 observations: native JSON, complete candidate
view and Warning-events listing; five fresh requests per arm per case, thirty
requests total. The inherited question is identical in every request. Shuffle
the fixed schedule once using seed 69819. Freeze the exact prepared plan hash,
source hashes, endpoint catalog, inputs and oracle before sending a request.

Model: `nvidia/nemotron-3-ultra-550b-a55b:free`, Nvidia provider only, temperature
zero, maximum 4096 output tokens, reasoning disabled, zero-price route, no tools,
no recall, no client retries and no provider fallback. Wrong answers and timeouts
are retained. Provider blocks or invalid model/provider/usage evidence stop the
campaign. An in-flight request with an unknown outcome is never silently retried.
Unattempted slots remain explicit; all five planned slots remain in each arm's
denominator and time-to-correct summary with 60,000 ms for noncorrect/unavailable
slots. A wrong answer's elapsed HTTP time remains available separately.

K3 passes only after all thirty planned trials have complete acceptable provider
evidence, and **each case** has at least as many correct candidate responses as
native responses, at least three correct candidate responses, and a lower
candidate median HTTP time to correct plus worst render budget than the native
median. Report mean, worst value, raw attempts, usage and separate
format/diagnosis/evidence dimensions. Warning abstentions are measured separately
and do not establish current readiness. Five repeats describe this observed
sample; they do not establish universal speed or correctness.

Passing K3 permits subsequent process integration. K1/K2/K4/K5/K6, one activation,
normal terminal/harness tools, original argv/API behavior, pipes/signals,
collector-death preservation and exact-candidate CI remain separate acceptance
requirements. This protocol does not authorize merge, tag or release.

## Reviewed execution through the existing CI credential

Native capture runs have no model credential and make no inference requests.
After both artifacts pass independent replay and installed recovery, prepare the
portable thirty-slot plan and review its exact bytes. The dedicated model
workflow accepts a single branch-creation event on
`ci/kubectl-v2-k3-live-20261207`, on its first attempt only. Its admission commit
must have the captured candidate as its sole parent and add only the admission,
reviewed plan and public endpoint catalog. Artifact IDs, ZIP hashes, capture run
and attempt, candidate tree, orchestration sources and plan hash are pinned.

The model workflow checks out that captured candidate, refuses prior model
workflow runs, verifies both original artifacts, and reconstructs a byte-identical
plan before its final execution step can receive the existing repository secret.
The runner removes the credential from its environment before spawning any
preflight subprocess; only the Python HTTP transport receives the in-memory
value. No credential is written to a file or included in a request artifact.
The GitHub artifact-read token is separately removed from subprocess environments
and is never forwarded to signed artifact storage URLs.

Before entering HTTP transport, the runner durably reserves the slot in both its
summary and hash-chained journal. A hard interruption therefore leaves an explicit
unknown outcome counted against the thirty-slot budget even when no exception
handler can run. A completed response replaces that reservation. Existing output
directories, interrupted slots and prior workflow runs cannot be silently reused.
A green workflow means the experiment completed; only the recorded `K3` result
determines whether the value gate passed.

## Offline controls

```sh
node --import tsx --test scripts/kubectl-pods-json-v2-k3-benchmark-test.mjs
python3 scripts/kubectl-pods-json-v2-k3-test.py
```

The controls use synthetic objects and mocked responses. They are never relabeled
as native captures, successful model responses or installed acceptance evidence.
