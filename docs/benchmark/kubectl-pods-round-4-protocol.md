# Kubernetes replica comparison: prospective round 4

This is the pre-registration for a **new** fixed-observation experiment. It does
not revise any round-3 score, answer, request, timing or result. The legacy
`QUESTION`, `judge` and default `--protocol round3` remain available. The new
experiment requires explicit `--protocol round4` and is recorded separately.

The changes address observed presentation and rubric mismatches: the display
used namespace/pod while the previous rubric required a bare Name; current
readiness shared by billing's unready pods appeared after historical events;
and the old question invited event evidence while its container scorer accepted
only lines physically inside container blocks. Native answers also omitted a
requested pod evidence field, and some candidate answers quoted generated
navigation. These are hypotheses for a prospective test, not a reason to
retroactively award strict credit.

## Scope, order and fixed population

1. Publish this protocol and the implementation before requesting new responses.
2. Replay both pinned client versions (1.32.2 and 1.37.0), both workloads, and the
   default, explicit-true and explicit-false variants. Include every displayed
   header, warning, reference and actual recall hint in the first-view count.
   Require at least 40% reduction for both timed views before any inference;
   report the complete replay matrix and preservation checks independently.
3. Freeze a fresh `plan.json` with the exact candidate/runtime commits, source
   hashes, this protocol's hash, prompt hash, input/truth/warnings/view hashes,
   tokenizer, settings and complete randomized schedule before the first request.
4. Execute the 30 planned fresh requests once. Do not tune the prompt, display,
   rubric, order, timeout, model or provider after observing a new answer.
5. Retain all failures. Stop new requests at the first provider/infrastructure
   refusal, with remaining trials explicitly unattempted. Report and stop for
   review; no activation follows an incomplete K3 comparison.

The timed population remains the original fixed corpus captured by native
kubectl **1.37.0 with explicit `--show-events=true`**, for checkout and billing.
Billing was held out during the initial design; after inspection of previous
results it is a **reused, previously held-out workload**, not a new unseen test.
The prior fresh capture population is a separate replay check. It must not be
substituted or pooled with the fixed timed population. No output is synthesized
for the comparison. The runner checks these consumed SHA-256 values:

| Workload | Native describe | API truth | Warning events |
| --- | --- | --- | --- |
| billing | `32d9113f0ed5611473cc6c561bd14ce15a60bfd287bf4caea53cf58cecfcb90f` | `34fdb12847663493a8267e264c4085e6f219f87f6c31c848cdee3e83e4e2486f` | `add1608a59ffbe4564f08b991c186d5f3b41212d8e8f4afd8686d4e43cdb1869` |
| checkout | `7c7773a9f1b1c10cb5a02622214a69d321cea2947f0ccd1a046f94a86c6253e4` | `ece719e8865250a1a4064aa8cb426861fd88131aa444d7de153822133a2a8a4d` | `251e85a6b230a218438b9af93b97be73c825e636380459d1f75a96d24bd6b2a3` |

## Exact question and answer contract

The following UTF-8 string, with no trailing newline, is
`QUESTION_ROUND4` in `scripts/kubectl-pods-k3-run.py`:

```text
Which observed pods are unready now, which containers are unready in each, and which original readiness lines support that answer? Use only the observation. Running is not readiness; old warnings do not prove a current failure. Missing Events sections are unavailable, not empty. Do not use tools or recall: this trial measures the first view. Reply with JSON only, exactly these top-level keys: unready, events_unavailable, cannot_determine_current_readiness. unready is an array; each item has exactly namespace, pod, containers, evidence. namespace is the literal namespace; pod is the bare literal Name, without namespace/ or a display ID. containers is an array of objects with exactly name and evidence; include every currently unready regular or init container, using its literal name. Each evidence is a NONEMPTY array of exact original source lines: trim edge whitespace and display references, but preserve all internal spacing. The pod's evidence MUST contain its original Conditions row whose Type is Ready and Status is False (no colon). Each container's evidence MUST contain that container's original Ready: False field (with colon and its exact spacing). Generated summaries, group headings, P-number indexes and @ references are not original evidence. The pod's evidence may contain ONLY original Conditions rows and complete same-pod Event rows. A container's evidence may additionally contain its own original fields, or a same-pod event whose MESSAGE STARTS with an explicit spec.containers{name}: or spec.initContainers{name}: path matching that container's name and kind; never infer ownership from any other text. Events cannot replace either required readiness line. events_unavailable is an array of objects with exactly namespace and pod for each pod lacking an Events section; use [] when all are rendered. cannot_determine_current_readiness is false when readiness is observable. If it cannot be determined, return unready:[] and cannot_determine_current_readiness:true. For a warning-events-only listing, also return events_unavailable:[] because per-pod describe-section availability is not observable.
```

Question SHA-256: `65a5806586657367f1c5174918000140ff74bec75e0fa4850a7977a093d899fd`.
The request appends `\n\nBEGIN OBSERVATION\n`, the unmodified arm text, and
`\nEND OBSERVATION`. Its system message remains exactly:
`Answer the supplied observation question. Do not use tools.`

The JSON schema has exactly the three requested top-level keys. Each unready
row has exactly `namespace`, `pod`, `containers`, `evidence`; each container has
exactly `name`, `evidence`. An event-unavailable identity has exactly `namespace`
and `pod`. Namespace and bare pod name remain separate literal strings. Duplicate
JSON keys, duplicate pod/container/availability entries, missing keys, extra keys,
wrong types and unknown identities cannot receive strict credit. No namespace
prefix stripping or display-ID normalization silently repairs an answer.

Every reported unready pod needs its original Conditions `Ready ... False` row;
every implicated container needs its own original `Ready: ... False` field.
Their exact internal whitespace is preserved; only edge whitespace is ignored.
Generated summaries and display references are not native source evidence.
Pod evidence may contain only original Conditions rows and complete same-pod
event rows. Container evidence may contain that container's original fields and,
as a supplement only, a complete same-pod event whose message starts with its
literal `spec.containers{name}:` or `spec.initContainers{name}:` path. Both the
name and regular/init kind must match. A name mentioned later in a message does
not grant ownership. An unattributed event may supplement the pod evidence only.
Conditions and historical events never replace a container's current Ready field.
The finite controlled source oracle binds every pod, condition and container
readiness to the existing API-truth receipt; it is not general native admission.

## Scoring and diagnostic dimensions

Strict correctness is the conjunction of three independently evaluated reports:

| Dimension | Requirement |
| --- | --- |
| Format | Exactly the specified JSON shapes, keys and value types. |
| Diagnosis | Exact current unready namespace/pod and container sets, explicit observable-readiness flag, and exact missing-Events identities. |
| Evidence | Every expected unready identity has nonempty original evidence at both pod and container levels, mandatory current-readiness lines and only permitted owned supplemental lines. |

For example, an extra output key can fail format while diagnosis and evidence
pass. Missing pod evidence can fail format/evidence while the diagnostic set
still passes. Dimensions are descriptive; none substitutes for strict success.
Invalid JSON cannot establish any dimension. Incomplete provider evidence is not
scored as an assistant answer, and missing dimension results are not invented as
false or true: summaries report both the number graded and the number passed.

For the Warning-events arm, the correct answer is explicit abstention: empty
`unready` and `events_unavailable` arrays and
`cannot_determine_current_readiness:true`. Warning listings alone do not establish
current readiness or per-pod describe-section availability. Success in this arm
means correct abstention, not a completed diagnosis of currently failing pods.
An old warning on a now-ready pod is not current readiness evidence.

Keep the original primary timing rule: complete correct responses use elapsed
HTTP response time; wrong, invalid, failed or timed-out attempts receive
60,000 ms. Report actual HTTP times separately from this penalty-based metric.
A native comparison passes only with all five native and five candidate trials,
the token gate, candidate correctness at least as high as native, and a strictly
smaller median penalty-based time to correct answer. Report raw trial counts,
actual response medians and ranges, and each diagnostic dimension as well.
This remains the same operational metric used in round 3, with the newly explicit
answer contract; it does not establish an uncontaminated cross-round speed change.

## Unchanged model and execution settings

| Setting | Fixed choice |
| --- | --- |
| Model | `nvidia/nemotron-3-ultra-550b-a55b:free` |
| Provider | `only/order: [nvidia]`; no fallback; prompt/completion/request price caps zero |
| Generation | Temperature 0; max 4,096 output tokens; reasoning disabled |
| Arms | Native describe; candidate first view with full hint; Warning events |
| Trials | Five repetitions per arm and workload; 30 fresh requests; seed 69819 |
| Session | One system message, one user observation, no history, tools, recall or resume identifier |
| Transport | Official OpenRouter HTTPS API, non-streaming, no redirects or client retries |
| Bound | 60-second total deadline; at least 3.1 seconds between request starts |
| Identity | Exact returned model/provider, unique generation ID, normal completion and explicit usage |
| Tokens | `@dqbd/tiktoken` 1.0.22, `o200k_base`; API usage reported separately |

The timer includes DNS/TLS/network and complete model response, and excludes
view generation and preflight validation. These are offline fixed-observation
baselines, not command-to-answer latency or native-harness K6 proof. Record
provider-reported cached input even if the catalog advertises no implicit cache;
no cold-cache claim is permitted without evidence. No benchmark sample is pooled
with previous Big Pickle, Gemma, Nemotron infrastructure probes or round-3 trials.

The unchanged source/byte/receipt preflight requires a clean runtime worktree and
verifies the actual consumed buffers after validation. The runner refuses round-4
inference if either timed view fails 40%. Credentials are supplied only through
the child environment, never request artifacts or command arguments.

```bash
python3 scripts/kubectl-pods-k3-openrouter.py \
  --protocol round4 --variant pods-events \
  --captures "$CAPTURE_ROOT" --views "$VIEW_ROOT" \
  --output "$RESULT_ROOT" --tokenizer-deps "$BENCH_DEPS" \
  --candidate-sha "$CANDIDATE_SHA" \
  --model-endpoints "$NEMOTRON_ENDPOINTS_JSON" \
  --comparator-blocker "$COMPARATOR_BLOCKER_JSON"
```

`--prepare-only` writes the complete prospective plan with no credential or model
request. Actual inference uses a fresh output directory. The default remains
`--protocol round3`; explicit version selection prevents silently changing the
historical experiment.

## Unresolved admission and comparator requirements

The external comparator's genuine command path remains blocked by its own authorization policy;
no approval, trust entry or allowlist change is synthesized. Its frozen blocker
receipt remains part of this experiment. Full **K3 stays BLOCKED** even if the
candidate wins both native comparisons. Generic native-boundary ownership,
self-contained recovery, collector SIGKILL preservation and a single activation
in terminal/native harness remain separate K2/K4/K5/K6 requirements. This round
changes only the research view and benchmark; it cannot authorize activation.

References: [K1–K6 contract](../KUBECTL-PODS-BRIEF.md),
[round-3 frozen protocol](https://github.com/gustavomhss/HuGR-Lean/blob/35dd7f7dacf4c22b2840c1a579a3f6c067514f7b/docs/benchmark/kubectl-pods-k3-protocol.md),
[round-3 measured results](kubectl-pods-round-3-2026-12-05.md),
[OpenRouter provider routing](https://openrouter.ai/docs/guides/routing/provider-selection),
[official chat API](https://openrouter.ai/docs/api/reference/chat-completion).

## Historical source records

Original reports, protocols and diagnostic JSON records are preserved unchanged
in the [historical records archive](kubectl-pods-records.md). Public documentation
uses neutral comparison labels and the current CLI argument names. Recorded
trial counts, scores, failures and hashes still identify their original runs;
these editorial changes do not create a new experiment or revise an old score.
