# Kubernetes replica comparison: K3 protocol and blocked comparator

This protocol implements the work order in [K1–K6](../KUBECTL-PODS-BRIEF.md).
It describes a prototype measurement, not a supported `hugr-lean on` route.
No kubectl activation may be added until **every** required K3 comparison passes.

## Observed comparator blocker

On 2026-12-05 the official LeanCTX 3.12.13 Linux executable ran successfully for
`--version`. Its actual command path was then invoked once against a controlled
replay executable with the command `kubectl describe pods -n kserve -l app=kserve`.
The replay executable would emit the authentic, unchanged historical KServe
capture; it would not access a cluster. LeanCTX rejected the command before that
executable ran, with exit status **126** and empty stdout. Its own shell allowlist
reported that `kubectl` is excluded from the default infrastructure command set.
This was a product policy refusal, **not** ChatGPT automatic approval review.
The policy was not changed and the rejected command was not retried.

The complete diagnostic stderr has SHA-256
`9963b0f7ad0271187d2a7df0aec0f590f0146e209c1e3fa76d249543420c14ed`.
The evidence package retains `leanctx-blocker.json`, exact stdout/stderr, and the
absence of the replay argv receipt. The measured approximately 40 ms rejection
is an environment diagnostic; it is not a time-to-answer result.

| Component | Pin / provenance |
| --- | --- |
| LeanCTX release | [v3.12.13](https://github.com/yvgude/lean-ctx/releases/tag/v3.12.13) |
| Source commit | `d47f9783f1c214b81bd0e2111d6db7edccdbb1ce` |
| Archive | `lean-ctx-x86_64-unknown-linux-gnu.tar.gz` |
| Archive SHA-256 | `252352ac1515125176e0adb327dbdf998d37ad13a1ed1eadb5830dec4b84ba6e` |
| Executable SHA-256 | `a64962c3a5b6dba64737a9965cdf2c54aa7b12181d593d30a8c7ddaf1586abac` |
| Licensing | [Public host path-level license statement](https://github.com/yvgude/lean-ctx/blob/d47f9783f1c214b81bd0e2111d6db7edccdbb1ce/LICENSE.md); binary used for comparison, no donor code copied |

The supported stdin-only `compress diff - --shell <command> --json` preview also
ran on the historical KServe input. It reported 18,938 original bytes and 3,475
compressed bytes. Its output is retained as a **preview diagnostic only**. It
does not execute the native command and cannot establish the required LeanCTX
command-path comparison. Its internal token estimates are not the benchmark's
pinned tokenizer counts. No result from this preview can change K3 to PASS.

Because the required comparator is blocked, the present delivery must stop at
the prototype and native baselines, as K3 explicitly requires. A later authorized
comparison must preserve the product's policy rather than silently disabling it.

An independent infrastructure probe with the official OpenCode 1.18.17 binary
also reached the real `opencode/big-pickle` provider, which returned an
`AI_APICallError` reporting **Free usage limit reached**. No assistant text or
provider token usage was obtained before the 60-second harness deadline. This
probe is retained separately and is not one of the rollout benchmark trials.
There are consequently no valid timed baseline medians to report from this
environment. The runner now stops the experiment immediately if that explicit
quota error appears, keeps the attempted failure, and reports remaining trials
as unattempted. It does not retry through another route or change accounts.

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

The second round corrected that warning-only scorer check and clarified the fixed
question before any valid trial was run. Three offline scorer controls pass; restoring
the earlier permissive check makes the invented-availability test fail. This change
does not revise historical scores: there were zero valid timed model trials.

The pinned LeanCTX [approval documentation](https://github.com/yvgude/lean-ctx/blob/d47f9783f1c214b81bd0e2111d6db7edccdbb1ce/docs/reference/13-security-and-governance.md#22-approving-a-command-outside-the-allowlist-shell_approval)
describes a genuine human `Allow once` flow through MCP `ctx_shell`. No such grant
was requested, synthesized or obtained in this continuation. No comparator policy,
account or model-provider quota was changed. The original command-path blocker remains.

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
| Model | `opencode/big-pickle`; record provider catalog/backend metadata when available |
| Agent temperature | `0`, same for every trial |
| Tools | Disabled for this first-view trial; extra calls and recall are zero |
| Sessions | Five fresh, isolated sessions per renderer and capture; no resumed conversations |
| Ordering | Seeded random schedule, seed `69819`, saved before inference |
| Answer deadline | 60 seconds from harness launch |
| Tokenizer | `@dqbd/tiktoken@1.0.22`, `o200k_base` |

The full required experiment has native describe, candidate, LeanCTX and warning
events: 40 trials for two cases. The blocked-comparator baseline runner plans
30 trials, excludes LeanCTX entirely, and always writes `K3: BLOCKED`. It does
not invent ten missing results. It can evaluate either default or explicit-true
captures in a separately recorded run; never pool modes or client versions to
hide a weak case.

Each attempted wrong, timed-out, invalid-provider or infrastructure-failed trial
remains in its attempted denominator and is assigned 60,000 ms. Unattempted
trials are reported as missing and cannot satisfy the five-session requirement.
For a correct answer the timer records receipt of the first complete JSON answer
that passes the oracle. Final real provider export, exact model identity, token
usage, one user message and no tool call must also validate. Harness startup is
included identically for all renderers; export time after the answer is not.
This is a real model comparison, not a scripted response or a mock provider.

First-view tokens include the candidate's recall hint. Token counts are computed
on the literal UTF-8 view; raw bytes and SHA-256 are retained. Full-workflow
provider tokens are kept separately as input/output/reasoning and cache read/write
categories, without assuming undocumented overlap between provider categories.
Parser/process latency is measured separately by the prototype benchmark.

The proof is a **fixed-observation offline comparison**. It does not prove native
K6 tool consumption, global activation, process interception, or recovery after
collector death. No inference should be drawn from these baselines about K4–K6.

## Running the baseline after captures exist

The views directory must mirror the capture tree and replace `.txt` with
`.lean.txt`. For example, `checkout/pods-default.txt` corresponds to
`checkout/pods-default.lean.txt`. Each case also needs `truth.json` and
`warnings.txt`. The caller provides the actual blocker receipt, exact OpenCode
binary and an isolated install containing the pinned tokenizer.

```bash
python3 scripts/kubectl-pods-k3-run.py \
  --captures "$CAPTURE_ROOT" --views "$VIEW_ROOT" \
  --output "$RESULT_ROOT" --tokenizer-deps "$BENCH_DEPS" \
  --opencode-bin "$OPENCODE_BIN" \
  --leanctx-blocker "$LEANCTX_BLOCKER_JSON"
```

`--prepare-only` writes the plan without inference. `--limit 1` is an explicitly
incomplete infrastructure smoke and cannot pass K3. Neither option manufactures
measurements. The runner does not install, configure or retry LeanCTX and cannot
modify its allowlist. Re-running a baseline must use a fresh output directory.

## Gate record and remaining acceptance

A complete future gate must require **each case** to have candidate first-view
tokens at most 60% of native, five genuine sessions per required renderer,
candidate correctness at least native and LeanCTX correctness, and candidate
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
| K3 | Actual token counts and retained native/candidate baseline answers | Success against the policy-blocked LeanCTX command path |
| K4 | Source-range validation and separate artifact readback | Default self-contained recovery, RawStore faults, expiry/capacity |
| K5 | Existing invariants remain unmodified | kubectl-specific SIGKILL/exactly-once terminal proof |
| K6 | A compiling package, focused checks and exact-SHA CI | One activation in terminal and a harness without an adapter |

Do not group across ReplicaSets, infer full desired replica counts, attach an
unattributed event to a container, or turn missing events into an absence claim.
Multiline user values can resemble headings; parser admission must establish
boundaries before any reduction. A failed or ambiguous parse preserves native
output. These are acceptance obligations, not reasons to alter K3's stop rule.
