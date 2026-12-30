# Dot handoff · Progressive investigation with four agents

## Five axioms fixed before execution

1. **Invariants.** Preserve the original bytes, source status and native command contract. Never change product behavior, user shell settings or another checkout. Same evidence, task, provider, model, budget and general tools in each matched block. No scoring with secrets, private logs or paid inference.
2. **Success.** Resolve the whole investigation correctly with evidence. Track input, output, calls, additional reads, reruns, context growth and elapsed time through the final decision. A smaller first response alone cannot win.
3. **Quality.** Freeze scenarios and independent answers before inference. Prove activation and byte recovery separately. Blind agents to the key and to other runs. No coaching, grading feedback, outcome-based exclusions or retries.
4. **Completeness.** All eight investigations, all four arms and all four counterbalanced repetitions. Include unsuccessful runs, unknown output, skips, warnings, failures and bypasses. Separate repository captures, controlled fixtures and live integration diagnostics.
5. **Done.** Reproducible evidence tied to exact commits and artifacts, stable replay, independent checks and review. Missing evidence means incomplete. Never merge, publish packages, post externally or change the website.

## Start here

Use your own checkout of branch `codex/lean-dot-four-arm` based on `d0518999bdf4c6414a072c5cf52c20af04e8bb92`. Fetch and inspect the latest PR head first. The earlier [pipe replay](https://github.com/gustavomhss/HuGR-Lean/pull/310) is a separate draft. Do not merge it into this branch. Read AGENTS.md, PLAN.md and src/types.ts. Own only this directory, scripts/agent-tasks/progressive/ and .github/workflows/lean-progressive.yml. Keep proofs outside the checkout until reviewed.

Preparation includes a frozen task definition, offline pack builder, deterministic judge, balanced schedule, input checks and a mutation test. No model has been called. Dot owns the agent driver, integration preflight, collection and reporting. The older [study](../agent-tasks/selective/protocol.md) and scripts/agent-tasks/collect.mjs are references. They implement different arms. Do not dispatch the old workflow as this experiment.

From the repository root with Node 22.17.1 and Python 3.11+:

```sh
study=docs/benchmark/progressive
python3 "$study/pack.py" check
study_root=$(mktemp -d)
python3 "$study/pack.py" build "$study_root/pack"
```

Build once per study. Preserve pack/manifest.json and verify every digest before each block. Dynamic TAP timestamps vary across builds. Never rebuild per arm. The controller owns the pack. **Never mount the pack, checkout, answer key, script, sibling logs or provider credentials in a trial.** Release only the current question, job names and observations. Use the judge inside the controller after a conversation ends. Score every phase, even if an earlier answer was wrong. Do not feed corrections to the agent.

See [execution contract](protocol.md) and [task definitions](pack.py). The generated jobs run locally in temporary directories. They are fault injections, separate from previously recorded jobs. No provider access is needed to check or build.

## Reuse the qualified pack

Download the successful workflow artifact once into an empty directory. Replace PINNED_DIGEST and RUN_ID with the pinned run in the handoff. Compare the printed SHA-256 with the one recorded in that handoff, including before resuming a run. Never substitute a fresh build for a missing artifact.

```sh
export STUDY_MANIFEST_SHA256=PINNED_DIGEST
evidence=$(mktemp -d)
gh run download RUN_ID -n offline-pack -D "$evidence"
python3 -B docs/benchmark/progressive/pack.py verify "$evidence/pack"
# Set LEAN and RTK to absolute executable paths for the verified releases.
export LEAN RTK
python3 -B docs/benchmark/progressive/preflight.py "$evidence/pack"
```

The [workflow](../../../.github/workflows/lean-progressive.yml) pins Linux package hashes and shows installation. Check the tool versions before replay. Do not run Python with assertions disabled.
