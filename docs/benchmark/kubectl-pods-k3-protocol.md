# Kubernetes replica comparison: K3 protocol and blocked comparator

This protocol implements the work order in [K1–K6](../KUBECTL-PODS-BRIEF.md).
It describes a prototype measurement, not a supported `hugr-lean on` route.
No kubectl activation may be added until **every** required K3 comparison passes.
The [third-round receipt](kubectl-pods-round-3-2026-12-05.md) supersedes the earlier
token measurements: all 12 fixed and all 12 fresh variants now meet the token
threshold. The completed Nemotron baseline does not establish faster correct
answers, and the external comparator remains unavailable; token success alone is not K3 PASS.

## Observed comparator blocker

The external command-path comparison remains unavailable. The recorded attempt
exited **126** with empty stdout before executing its controlled replay command.
No qualifying comparator observation or timed answer was obtained. The refusal
was retained, and its policy was not changed or retried through another route.

The original diagnostic stderr SHA-256 is
`9963b0f7ad0271187d2a7df0aec0f590f0146e209c1e3fa76d249543420c14ed`.
The approximately 40 ms rejection is an environment diagnostic, not a
response-time measurement. A separate stdin-only preview reported 18,938 original
bytes and 3,475 compressed bytes. That preview did not execute the native command,
used its own token estimates and cannot supply a required command-path trial.

The [historical records](kubectl-pods-records.md) preserve the original commands,
stdout, stderr, executable provenance and their hashes outside the tracked tree.
Those records were archived intact; their fields and bytes were not rewritten.
K3 still requires a genuine, authorized external comparison and remains blocked.

An independent infrastructure probe with the official OpenCode 1.18.17 binary
also reached the real `opencode/big-pickle` provider, which returned an
`AI_APICallError` reporting **Free usage limit reached**. No assistant text or
provider token usage was obtained before the 60-second harness deadline. This
probe is retained separately and is not one of the rollout benchmark trials.
There are consequently no valid timed baseline medians to report from this
environment. The runner now stops the experiment immediately if that explicit
quota error appears, keeps the attempted failure, and reports remaining trials
as unattempted. This stops new benchmark trials; it does not prove that the
unmodified harness made only one upstream request. The retry limitation below
must be resolved or explicitly accounted for before a timed experiment.

### Third-round OpenRouter infrastructure probe

The user subsequently authorized OpenRouter access with a separate temporary
credential. Its authentication check returned HTTP 200. Before inference, the
public catalog and model endpoints identified `google/gemma-4-31b-it:free`,
canonical slug `google/gemma-4-31b-it-20260402`, context 262,144, and a single
`google-ai-studio` endpoint priced at zero for input and output. This was a newly
declared infrastructure probe, separate from the earlier Big Pickle refusal.

One direct request to the official OpenRouter chat-completions endpoint asked
only for `{"ok":true}`. It fixed temperature 0, `max_tokens:64`, reasoning off,
that exact model and upstream, disabled provider fallback, capped input/output/
request prices at zero, and disabled HTTP redirects and client retries. It
returned **HTTP 429 after 7,727.3044 ms**, with
`limit_source: upstream_provider_shared_pool`. There was no assistant response
or provider usage. The Gemma probe was not retried. Its first temporary credential
copy was removed after checking tracked files and probe artifacts for its contents.
The user subsequently chose **Nemotron 3 Ultra explicitly**; that separate
selection and protocol are recorded below. No funding or quota was changed.

This is not a rollout trial, a speed-to-correct-answer sample, or evidence of an
executing backend. There were **zero valid K3 model trials at that point**. The response
body SHA-256 is `9a1c361e5c24323c2be07519af414f701c5d86b783be709e03a6f625c0e57b9d`;
the exact request body, without authentication material, hashes to
`e824058b080e8d7bb7ad739c02f949c083f21df7feb0d8aab8e35b835d108cc7`.
The receipt records the requested model separately from any returned identity.
The existing runner's Big Pickle constant is unchanged; no untested OpenRouter
configuration has been silently substituted into its historical plans.

Sources: [model endpoints](https://openrouter.ai/api/v1/models/google/gemma-4-31b-it:free/endpoints),
[provider routing](https://openrouter.ai/docs/guides/routing/provider-selection),
and [official chat API](https://openrouter.ai/docs/api/reference/chat-completion).

### User-selected Nemotron experiment, fixed before rollout trials

The user then requested `nvidia/nemotron-3-ultra-550b-a55b:free`. Its public
endpoint catalog reported one `nvidia` endpoint, zero input/output price,
context 1,000,000 and maximum completion 65,536. A single fresh infrastructure
probe returned HTTP 200 in 6,346.7076 ms, literal `{"ok":true}`, the requested
model and provider `Nvidia`, 27 input tokens, 6 output tokens, zero reasoning
tokens and reported cost zero. It is not a timed rollout trial. Its response
SHA-256 is `b788dff020a215bee773586643f6719a2d8762be3ab55a66857dbaf8bd75dfda`.

The separately implemented
[`kubectl-pods-k3-openrouter.py`](../../scripts/kubectl-pods-k3-openrouter.py)
freezes this protocol before the first rollout request:

| Setting | Nemotron baseline experiment |
| --- | --- |
| Input population | Original fixed corpus, kubectl 1.37.0, explicit `--show-events=true`, checkout and held-out billing |
| Model | `nvidia/nemotron-3-ultra-550b-a55b:free`; no alternative model |
| Upstream | `only/order: [nvidia]`, `allow_fallbacks:false`, all price caps zero |
| Question and scoring | The unchanged `QUESTION` and complete controlled oracle from the existing runner |
| Request settings | Temperature 0; maximum 4,096 output tokens; reasoning disabled |
| Sessions | Independent requests, one system message and one user observation, no history or resume identifier |
| Arms | Native describe, candidate first view including full hint, Warning events |
| Repetitions and order | Five per arm/case, 30 total; seed 69819; complete schedule saved first |
| Transport | Official OpenRouter HTTPS API, non-streaming; no harness, tools, recall, HTTP redirects or client retries |
| Timing | Request start through complete HTTP response; 60-second total deadline; wrong/invalid/failed attempts receive 60,000 ms |
| Rate | At least 3.1 seconds between request starts; first provider/infrastructure refusal stops remaining requests |
| Response proof | API-reported exact model and provider, unique generation ID, one complete choice, explicit usage and zero reported cost/reasoning |

The timer includes DNS/TLS/network/model response time. It excludes local view
generation, token counting and validation performed before the request. This is
an offline comparison of the same first observation, not command-to-answer timing
inside OpenCode or proof of K6. It avoids the pinned harness's hidden retry loop.
The previous Big Pickle and Gemma infrastructure probes are not pooled with it.
No timed result from one client or event mode substitutes for another.

The same source/byte/receipt preflight runs before this experiment. Response
tokens are retained exactly as reported by the API, separately from `o200k_base`
first-view counts. Missing counters are rejected rather than filled in. The
runner always reports full K3 as **BLOCKED** because the genuine external comparator command
arm is unavailable, even if the native comparison succeeds. The Warning-only
arm measures correct abstention, not identification of currently failing pods.

```bash
python3 scripts/kubectl-pods-k3-openrouter.py \
  --captures "$CAPTURE_ROOT" --views "$VIEW_ROOT" \
  --output "$RESULT_ROOT" --tokenizer-deps "$BENCH_DEPS" \
  --candidate-sha "$CANDIDATE_SHA" --variant pods-events \
  --model-endpoints "$NEMOTRON_ENDPOINTS_JSON" \
  --comparator-blocker "$COMPARATOR_BLOCKER_JSON"
```

The credential is provided only in the child process environment as
`OPENROUTER_API_KEY`; no command argument or artifact contains it.
`--prepare-only` writes the plan with no network request or credential requirement.

The frozen runtime `35dd7f7dacf4c22b2840c1a579a3f6c067514f7b` completed all 30
planned requests. All returned HTTP 200 and the declared model/provider with
reported cost zero. Under the unchanged rubric, native and candidate each scored
0/5 in each workload; Warning events scored 2/5 correct abstentions per workload.
The penalty-based median is therefore 60,000 ms for every arm, not an observed
60-second response latency. No native comparison passes. Complete timings, raw
usage categories, failure explanations and the distinction between object
recognition and literal evidence compliance are in the third-round receipt.
The plan hashes to `d9db18588012ac13d31110c3ba0426b264cd687c6fcd68179a6962c42add9a06`;
the results hash to `d2a6cc3b359c5000f374c9c9227f05088826ddeeab470f7b2ac24cd3052b5301`.
Provider-reported prompt caching occurred despite the endpoint catalog advertising
no implicit cache support. These timings must not be described as cold-cache
measurements. No model, question, scorer or settings were changed after responses
were observed, and no failed trial was discarded.

### External comparison availability

The required command-path observation has not been obtained. No authorization
response was synthesized and no trust or allowlist change was made. An incomplete
comparison remains incomplete even when all native token checks succeed.

## Inputs and boundaries

Generate native captures using [the benchmark recipe](kubectl-pod-describe.md).
There are two workloads: `checkout` has healthy siblings plus image-pull and
readiness failures; held-out `billing` contains two ReplicaSets and a currently
ready pod with an old warning. Raw outputs, stderr, exit receipts, versions,
workloads, pod status truth, event truth and cryptographic hashes remain in the
benchmark artifact, outside Git. No synthetic fixture may be labeled native.

For both kubectl 1.32.2 and 1.37.0, capture the untouched default command and
explicit `--show-events=true` and `--show-events=false`. Verify the material pod
and container status against truth before scoring. Differences in event age
between separate live calls do not establish a byte-recovery failure.

The [1.32.2 command source](https://github.com/kubernetes/kubectl/blob/v0.32.2/pkg/cmd/describe/describe.go)
initializes events to true. The
[1.37.0 command source](https://github.com/kubernetes/kubectl/blob/v0.37.0/pkg/cmd/describe/describe.go)
tracks whether the flag was explicitly set and disables default events when
multiple objects match or name resolution uses prefix matching. The unchanged
argv is therefore part of every receipt. Missing event sections always mean
unavailable evidence, including exit-zero results; `Events: <none>` is a separate
observed fact.

### Input integrity before inference

`--candidate-sha` is mandatory. The Node preflight binds relocated capture bytes,
view bytes, truth, original readback, the exact recall hint and metrics to that
commit. It checks the three prototype source files against the candidate's Git
blobs and the files executing now, regenerates the view byte for byte, and runs
the visible-observation decoder. It requires clean measurement metadata and
records the current runtime commit and working-tree state. A dirty current tree
is allowed only with `--prepare-only`; real inference requires a clean tree.

The warning-only alternative is bound to its own native command receipt, stdout,
stderr, namespace, argv and successful exit. The Python caller rechecks hashes and
sizes of the raw, view, truth and warning bytes it actually consumes after the
preflight. An ordinary metadata edit cannot stand in for a regenerated view.
These checks establish controlled-artifact consistency, not signed provenance or
arbitrary native ownership. Token counts are recomputed by the pinned tokenizer.

The controlled truth oracle checks the complete pod set, namespace, every rendered
condition, regular/init container identities and readiness, including healthy
siblings. Missing or unknown readiness does not become healthy by default.
The scorer requires nonempty pod evidence and literal, correctly owned container
readiness lines. Python optimized mode is rejected before it can disable rubric
assertions. Offline negative controls cannot be counted as real model trials.

## Fixed question and scoring

[`kubectl-pods-k3-run.py`](../../scripts/kubectl-pods-k3-run.py) contains the exact
`QUESTION` constant. The plan stores that string and its SHA-256 before trials.
It asks which observed pods are unready now, which containers are implicated,
and which original lines support the answer. It requests literal container
readiness evidence and accurate unavailable-events reporting. Every renderer
gets the same question, model, temperature, JSON answer shape and first-view-only
instruction. Renderer identity and ground truth are not supplied to the model.

The controlled-workload scorer checks all of the following:

1. The exact set of current unready pods matches the native pod-status truth.
2. Every implicated container is the corresponding unready container in the
   native observation; ready siblings and an old warning cannot create failures.
3. Quoted readiness lines are present inside that pod's actual container block.
4. Unavailable event sections are identified exactly; they are not scored empty.
5. Warning-only observations correctly state that current readiness cannot be
   determined and return empty `unready` and `events_unavailable` arrays. A warning
   listing does not establish per-pod describe-section availability. Invented
   unavailable-pod names cannot receive correct credit. This is a practical
   alternative, not equivalent diagnostic proof.

The second round corrected the warning-only scorer and clarified the fixed
question before any valid trial. The third round adds complete truth binding,
input integrity and export checks. The question remains unchanged. Preservation
mutations fail their relevant offline controls, followed by exact restoration.
No historical model scores are revised: there were zero valid timed trials.

No qualifying external-comparator command-path observation was obtained. The
separate model-access probes above do not supply that missing observation.

This is mechanically checked task correctness. Subjective readability is a
separate judgment and must not be reported as mechanically proved. The scorer
is purposefully limited to the controlled workload. It is not a production
kubectl parser and does not expand the supported input grammar.

## Timed trial protocol

| Setting | Fixed value |
| --- | --- |
| Harness | Official OpenCode 1.18.17 |
| OpenCode source | `02546dfc2e4515a4f90aaf9ceb3890df2ac2b479` |
| OpenCode archive SHA-256 | `3f14a4c61c7f6b0d3b6d933d1d212e64e19683eba6fa453ad98e46303afe144a` |
| Model in existing runner | `opencode/big-pickle`; unchanged historical plan; separate OpenRouter probe above |
| Agent temperature | `0`, same for every trial |
| Tools | Disabled for this first-view trial; extra calls and recall are zero |
| Sessions | Five fresh, isolated sessions per renderer and capture; no resumed conversations |
| Ordering | Seeded random schedule, seed `69819`, saved before inference |
| Answer deadline | 60 seconds from harness launch |
| Tokenizer | `@dqbd/tiktoken@1.0.22`, `o200k_base` |

The full required experiment has native describe, candidate, the external comparator and warning
events: 40 trials for two cases. The blocked-comparator baseline runner plans
30 trials, excludes the external comparator entirely, and always writes `K3: BLOCKED`. It does
not invent ten missing results. It can evaluate either default or explicit-true
captures in a separately recorded run; never pool modes or client versions to
hide a weak case.

Each attempted wrong, timed-out, invalid-provider or infrastructure-failed trial
remains in its attempted denominator and is assigned 60,000 ms. Unattempted
trials are reported as missing and cannot satisfy the five-session requirement.
For a correct answer the timer records receipt of the first complete JSON answer
that passes the oracle. The official harness export, selected model identity, token
usage, one user message and no tool call must also validate. Harness startup is
included identically for all renderers; export time after the answer is not.
This is a real model comparison, not a scripted response or a mock provider.

First-view tokens include the candidate's recall hint. Token counts are computed
on the literal UTF-8 view; raw bytes and SHA-256 are retained. Full-workflow
provider tokens are kept separately as input/output/reasoning and cache read/write
categories, without assuming undocumented overlap between provider categories.
Parser/process latency is measured separately by the prototype benchmark.

### What the pinned OpenCode export proves

The verifier requires explicit session/message/part ownership, a fresh session
without a parent, exactly one literal user prompt, matching streamed and exported
assistant text, required token fields, normal completion, and no tool/error parts.
It does not invent missing IDs or counters. Every emitted part is checked against
the same exported part and owning message. A valid shape alone is not an upstream
identity attestation.

In OpenCode 1.18.17, assistant `providerID`/`modelID` are the locally selected
identity recorded before inference. `getUsage()` normalizes absent upstream
counters to zero, and cost can be computed from local catalog prices. The export
therefore does not independently attest the provider that answered, reported
reasoning/cache categories or charged cost. Its counters must be labeled
**harness-normalized**, with response-level evidence collected separately where
required. See [identity assignment](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/prompt.ts)
and [usage normalization](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/session.ts).

The official SDK path defaults to no SDK retry, but the enclosing session has up
to five retries and exposes no reviewed configuration to turn them off.
`run --format json` does not emit retry status. An external log watcher cannot
guarantee prevention because a provider can request an immediate retry. The
OpenRouter probe consequently used one direct HTTP request and is kept outside
the harness benchmark. No OpenCode inference was launched in that probe. Source:
[session retry policy](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/retry.ts),
[processor](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/processor.ts),
and [JSON event output](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/cli/cmd/run.ts).

The proof is a **fixed-observation offline comparison**. It does not prove native
K6 tool consumption, global activation, process interception, or recovery after
collector death. No inference should be drawn from these baselines about K4–K6.

## Running the baseline after captures exist

The views directory must mirror the capture tree and replace `.txt` with
`.lean.txt`. For example, `checkout/pods-default.txt` corresponds to
`checkout/pods-default.lean.txt`. Each case also needs `truth.json` and
`warnings.txt` with its native stdout/stderr/argv receipt. The caller provides
the actual blocker receipt, exact candidate commit, exact OpenCode
binary and an isolated install containing the pinned tokenizer.

```bash
python3 scripts/kubectl-pods-k3-run.py \
  --captures "$CAPTURE_ROOT" --views "$VIEW_ROOT" \
  --output "$RESULT_ROOT" --tokenizer-deps "$BENCH_DEPS" \
  --candidate-sha "$CANDIDATE_SHA" \
  --opencode-bin "$OPENCODE_BIN" \
  --comparator-blocker "$COMPARATOR_BLOCKER_JSON"
```

`--prepare-only` writes the plan without inference. `--limit 1` is an explicitly
incomplete infrastructure smoke and cannot pass K3. Neither option manufactures
measurements. The runner does not install, configure or retry the external comparator and cannot
modify its allowlist. Re-running a baseline must use a fresh output directory.

## Gate record and remaining acceptance

A complete future gate must require **each case** to have candidate first-view
tokens at most 60% of native, five genuine sessions per required renderer,
candidate correctness at least native and external-comparator correctness, and candidate
median time strictly below both comparators with 60-second failure penalties.
Native warning-events results must also be reported, including their inability
to establish current readiness. A missing renderer, changed question, model,
settings, source input or source oracle makes the gate incomplete.

The current baseline runner intentionally cannot promote the feature. Further
implementation remains gated:

| Acceptance | What prototype evidence can establish | What it cannot establish |
| --- | --- | --- |
| K1 | A pure grammar can preserve unrecognized inputs | Installed Bash/Zsh/executable/descriptor identity |
| K2 | Source-owned differences and exact shared fields on tested captures | Untested native versions, malformed boundaries or arbitrary workloads |
| K3 | Actual token counts and retained native/candidate baseline answers | Success against the policy-blocked external comparator command path |
| K4 | Source-range validation and separate artifact readback | Default self-contained recovery, RawStore faults, expiry/capacity |
| K5 | Existing invariants remain unmodified | kubectl-specific SIGKILL/exactly-once terminal proof |
| K6 | A compiling package, focused checks and exact-SHA CI | One activation in terminal and a harness without an adapter |

Do not group across ReplicaSets, infer full desired replica counts, attach an
unattributed event to a container, or turn missing events into an absence claim.
Multiline user values can resemble headings; parser admission must establish
boundaries before any reduction. A failed or ambiguous parse preserves native
output. These are acceptance obligations, not reasons to alter K3's stop rule.

## Historical source records

Original reports, protocols and diagnostic JSON records are preserved unchanged
in the [historical records archive](kubectl-pods-records.md). Public documentation
uses neutral comparison labels and the current CLI argument names. Recorded
trial counts, scores, failures and hashes still identify their original runs;
these editorial changes do not create a new experiment or revise an old score.
