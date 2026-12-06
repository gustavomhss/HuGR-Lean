# Four-arm K3 preparation in Linux CI

This continuation adds **preparation and offline scoring**, not a new timed
experiment. The LeanCTX observation is missing, every prepared plan keeps
`K3: BLOCKED` and `activationAllowed: false`, and no model or comparator is
invoked. The renderer and the historical R3/R4 runners remain unchanged.

The work addresses a concrete gap recorded in the
[resume handoff](https://github.com/gustavomhss/HuGR-Lean/pull/195): the existing
runners contain only native, candidate and Warning-events arms. The new module
represents all four arms and checks the comparison arithmetic, while leaving
the absent comparator absent. It does not change the [K1–K6 contract](../KUBECTL-PODS-BRIEF.md).

## What runs in CI

The existing `kubectl-pods-prototype.yml` workflow still uses Linux, pinned
kubectl 1.32.2 and 1.37.0, and the existing disposable kind recipe. After native
capture and offline rendering, it prepares a separate plan for each mode:

| Plan | Native command suffix | Interpretation |
| --- | --- | --- |
| `pods-default` | no event flag | Preserve the client version's observed default. |
| `pods-events` | `--show-events=true` | Explicit event request. |
| `pods-no-events` | `--show-events=false` | Explicit unavailable-events control. |

Each plan covers checkout and billing, with five schedule slots per arm and
workload: **40 planned slots, zero attempted trials**. The four arms are native,
candidate, LeanCTX and Warning events. Three modes on two clients yield six
separate readiness artifacts, not six completed experiments or 240 model calls.

The workflow uploads the plans beside its original captures and measurements.
Each file is `four-arm-preparation/<variant>/readiness.json`, with schema
`hugr-lean/kubectl-k3-four-arm-readiness/1`. The workflow verifies each file's
blocked status, missing comparator and zero-attempt counts before summarizing.
Its summary explicitly reports blocked K3 and zero model/comparator calls. A
successful workflow means the checks and preparation completed; it cannot stand
in for a speed comparison or native activation acceptance.

The manual `ci.yml` also runs the new offline Python tests in its Linux check
job. Dispatch it with `linux_only=true`, `native_harness_only=false` and the
exact candidate SHA. The separate Docker harness job is not a kubectl proof.

## What is checked before writing a plan

The preparer requires a clean runtime checkout, an exact candidate SHA, exactly
the two declared workloads and a new output directory outside the inputs. It
uses the existing Node input preflight to bind the original, view, truth,
Warning-events listing and external recovery copy. It then verifies the actual
consumed buffers, recreates the controlled R4 oracle and counts the complete
available views with `@dqbd/tiktoken` 1.0.22 and `o200k_base`.

The new code additionally checks the describe command receipt. The existing
preflight already checks the Warning-events command, but did not validate
describe argv/exit/stderr. The new checks require the exact namespace, selector
and event-mode arguments, exit zero and matching stdout/stderr hashes and byte
counts. The actual executable path is retained rather than replaced.

The plan records source hashes, runtime/candidate identities, input evidence,
full first-view counts, the fixed R4 question, requested Nemotron model/settings
and the complete deterministic schedule. Model/settings fields are declarations,
not returned provider identity or evidence that inference occurred. LeanCTX is
explicitly unavailable; no native text or stdin compression preview fills its
slot.

These checks establish **consistency of controlled captured data**. Hashes and
receipts do not authenticate who ran a command, prove a human approval, establish
arbitrary native source ownership or turn external copies into self-contained
recovery.

## Offline scoring controls

The pure scorer uses the existing R4 answer rubric on supplied answer text and
the controlled source oracle. It checks current readiness and literal evidence;
old warnings do not establish a current failure. Warning-only success is correct
abstention, not identification of currently unready pods.

It requires valid case/arm/repetition identities and rejects duplicates or
out-of-schedule results. Missing trials remain unattempted. Wrong, failed,
invalid or timed-out attempts receive the 60,000 ms time-to-correct penalty;
caller-supplied penalty values cannot replace that calculation.

A numerical comparison needs all five trials in each compared arm, candidate
correctness at least as high as the comparator, a strictly smaller median
time-to-correct and the 40% candidate first-view token reduction. Native and
LeanCTX comparisons are evaluated separately for both workloads. Equal medians,
four of five trials, lower correctness or one failed workload cannot complete
the numerical requirement.

Even favorable authored unit fixtures cannot produce full K3 acceptance or
enable activation. The scorer does not validate model transport, comparator
authorization or independent capture provenance. It has no inference CLI,
credential argument, comparator subprocess or policy-setting operation.

## Run the existing-input preparation

Install the repository's locked development dependencies and provide the pinned
tokenizer dependency directory. Use a clean committed checkout. The capture and
view directories must refer to the same population, and the expected candidate
must match the view metrics. Historical metric paths may be relocated without
relabelling their candidate.

```bash
python3 scripts/kubectl-pods-k3-four-arm.py \
  --captures "$k3_captures" --views "$k3_views" \
  --tokenizer-deps "$k3_tokenizer_deps" \
  --candidate-sha "$k3_candidate_sha" \
  --variant pods-default --output "$k3_new_plan"
```

Use distinct nonexistent output directories for explicit true and false. This
command performs preparation only. It does not accept a LeanCTX observation,
ask for a model credential or execute the generated schedule.

## Remaining work and unchanged results

A qualifying LeanCTX command-path observation still needs an environment with
the supported human authorization route. Moving the previously refused command
to an unattended CI job does not create that grant. This continuation does not
retry it, change trust/allowlists or synthesize a human decision. The pinned
[LeanCTX approval implementation](https://github.com/yvgude/lean-ctx/blob/d47f9783f1c214b81bd0e2111d6db7edccdbb1ce/rust/crates/lean-ctx-server/src/server/shell_approval.rs)
and [documented flow](https://github.com/yvgude/lean-ctx/blob/d47f9783f1c214b81bd0e2111d6db7edccdbb1ce/docs/reference/13-security-and-governance.md#22-approving-a-command-outside-the-allowlist-shell_approval)
remain the reference.

Once genuine comparator evidence is available, a separately reviewed change
must bind that actual observation, freeze the full experiment and implement its
model execution path. This preparer deliberately has no switch that accepts an
`approved: true` assertion as authority. No new timed trial is preregistered by
a readiness artifact with a missing observation.

[R5](kubectl-pods-round-5-offline-2026-12-05.md) remains an offline result: its 36
reused variants pass the 40% token threshold, but its model timing is NOT_RUN.
The valid R4 medians remain 5.9913% slower for billing and 8.9247% slower for
checkout. New hosted captures belong to a separate population; the workload
designs are reused and no unseen holdout is claimed.

K1 admission, general K2 ownership, K4 native recovery, K5 process safety and K6
one-activation terminal/native-harness proof remain unaccepted. The previously
refused native-boundary investigation is outside this change. The PR remains
draft for review; no merge, tag or release.

