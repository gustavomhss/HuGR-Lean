# Six current presentation residuals — frozen utility replay

## Purpose and boundary

The 12 December evidence reconciliation already linked model evaluations to
38/38 transforming contracts in the core and 49/55 in the expanded inventory.
This finite study addresses only the six remaining presentations. It does not
restart the historical campaign or claim that all workloads benefit equally.

The product source is `fc5f8ef87497d207f5458a29c9f3e93afc1b9744` from
`delivery/github-ready`. The executor lives on a separate research branch.
No runtime, selector, grammar, version or release behavior is changed here.
The concurrent 0.10.0 preparation in #261 remains outside this study.

The measured package is built and installed from that source. Its manifest still
says 0.9.0, but it is **not the published npm 0.9.0 archive**: it contains the
three later Kubernetes presentations. The package digest and distribution
inventory are recorded before inference.
The exact archive is retained with the receipts. Live inference runs only on
the creation push of the dedicated branch, attempt 1, with the explicit
`[lean-residual-model]` marker. Later pushes and workflow reruns do not collect
another cohort.

The execution branch is `ci/musember-residual-six-live-20261212`; the research PR
tracks the same reviewed commit. Initial run `49034059491` was rejected before
job creation because runner-dependent paths appeared in job-level `env`.
It created zero jobs and made zero model calls. Those paths now initialize in
a runner step. Product, reviewed cases, model configuration and executor are
unchanged by this launch correction.
The execution branch receives the new commit before the research reference;
its creation trigger has no path filter. The earlier corrected commit produced
no workflow run when its already-referenced SHA was used to create the first
CI branch. No model collection occurred in either launch preparation.

## Six presentations and useful decisions

| Presentation | Retained source | Task |
|---|---|---|
| Bun install in separate pipes | Bun 1.4.5 install-dependencies capture | Decide whether to continue to build and report installation/lockfile status |
| Bun build in separate pipes | Bun 1.4.5 build capture | Identify the main artifact for a smoke test |
| Kubernetes Deployment | Deployment-varied JSON | Distinguish unavailable desired replicas from intentional scale zero |
| Kubernetes ReplicaSet | ReplicaSet-varied JSON | Distinguish created replicas from readiness evidence and identify the declared controller |
| Kubernetes Node | Node-all JSON | Identify the scheduling restriction and avoid treating allocatable as free capacity |
| Failed flat TAP | Retained real mixed failure capture | Decide whether the recorded candidate can advance and identify a focused next investigation |

There is one task per presentation and three pairs per task: **36 initial
tasks**. These are six bounded presentations, not six independent production
incidents. The TAP capture describes a historical failed candidate; it does not
assert that its defect exists in current main.

Each task uses the same question and model configuration in both arms. The
native arm receives the retained original; the Lean arm receives the current
installed renderer's complete presentation, including any product recovery
receipt. Ordering is alternated and rotated according to the frozen schedule.

The source oracle is derived independently from raw capture bytes and metadata,
never from the summary or expected-output golden. The reviewed case template
contains the exact question, original, presentation, oracle/rubric and source
provenance. It is frozen before inference. CI may replace only the opaque
32-character RawStore identifier generated during fresh publication;
every other field and byte must match the reviewed template.

## Optional original access

Raw access is normal investigation. The model may request it when relevant;
the tasks do not demand reconstructing the full log or force a recall.
Existing product receipts use the installed CLI with full, range or literal
find access. Successful original recovery is verified before inference.
Conservative Bun formatting retains its supported evidence and does not gain
an invented product recovery receipt in this study.

The study measures presentation utility. A renderer replay is not a new native
agent-host activation proof. The earlier installed and native qualifications
remain separate, reusable evidence.

## Model, stopping and accounting

- Model: `meta/muse-ember-1.1:free`, provider Meta only.
- Provider fallback is disabled; prompt, completion and request prices have a
  zero ceiling. Unknown/nonzero reported cost or provider/model mismatch stops
  the study.
- Reasoning uses the model's mandatory default. No disabled-reasoning override
  or seed is introduced.
- Output limit: 8,192 tokens per generation, explicitly increased from the
  historical 4,096 limit to reduce avoidable truncation. Truncation remains a
  recorded outcome, not a reason to retry an answer.
- Stop on the **first final answer**. No expected answer is supplied to the
  model, no correctness-based feedback is given, and no answer repair retry is
  performed.
- At most three generations per task, with later generations allowed only
  after model-requested original access. At most 108 requests, 750,000 reported
  total tokens and 1,800 seconds overall; one request in flight, at least 3.1
  seconds between requests, 90-second request timeout, no HTTP retries.
- Keep every attempted request, raw response, generation identity, usage,
  interruption and tool receipt. Report input, output, total and reasoning
  subcounts without counting reasoning twice.
- Evaluate completed answers against the frozen semantic rubric after
  collection, using packets with arm labels removed. Accept equivalent correct
  formulations; do not require incidental output order or literal prose.

Task correctness, unsupported claims, recalls, latency and full observed token
consumption are reported separately. There is no universal 70% gate. A recall,
a small saving, a tie or an observed increase is retained as measured evidence.
The two small Bun captures intentionally expose that formatting may save only
a few bytes. This protocol does not predeclare an economic win.

## Reuse and provenance

`transport-248.py` is copied **unchanged** from this repository's MIT-licensed
`scripts/model-utility-080/run-muse-r2.py` at
`fc19ab2459ccaf0d40ac6f663a9174f25298563b`.
SHA-256: `c6abda864245a5de1dc1ca76cfd32a92a140d1fc07d50ff6ad2f6691aa1507b5`.
Its historical trailing blank line is deliberately retained for byte identity;
the new-file whitespace check records that single pinned-source exception.
The new executor reuses its transport, receipt, deadline and usage functions;
the old model study and workflows remain unchanged. The first-final stopping
approach follows the contextual executor retained in #252, with the new source,
cases, budget and output limit declared here.

## Completion

Completion means a frozen six-case packet, one bounded collection or a precise
provider block, retained receipts, independent semantic review, and an honest
per-presentation result. It does not require positive results, blanket approval
of all main routes, a new release, new producer captures, or an automatic second
campaign. Any later targeted fix must identify the concrete observed defect.
