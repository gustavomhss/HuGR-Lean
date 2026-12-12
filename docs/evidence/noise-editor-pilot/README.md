# First noise-editor task: offline repair feasibility

**The repair can be exercised as real work: the historical checkout fails the intended checks, and the historical source correction makes the same checks pass.** This is a known, inspected feasibility exercise. No model ran, no native/Lean A/B ran, and no token or compression benefit was measured.

## Human objective and observed work

The task is to fix a CI failure in production code while preserving the behavior of unaffected inputs. The historical JSON formatter could emit an `@N` definition when the original JSON also contained that exact decoded string. The existing correction declines that ambiguous presentation so the caller can retain the original. It continues handling noncolliding inputs.

The proposed agent task is in [task/TASK.md](task/TASK.md). A future agent must reproduce the failing check, inspect the checkout, edit production code and run verification. Its final explanation alone will not establish success. The task is no longer a question about a saved log.

For this offline exercise, two separate source copies were created from commit `624da70d48e601b9e602790db987ecf7e57284d3`. Five acceptance tests were selected from the existing tests at `5364aa31ce0e8c52f0d0954b01f58408fc327458`. The test bodies were retained verbatim, with imports/shared constants isolated into a small test file; the independent expansion helper was copied byte-for-byte. No `assert False`, fabricated log padding or observation-reduction target was added.

The red copy keeps the historical production source. The green copy applies only the historical change to `src/profiles/json-references.ts`. The correction is reference evidence, not an agent attempt.

| Observed command/check | Result | Evidence |
|---|---|---|
| Historical source, frozen acceptance | **2 pass, 3 fail; 0 skips** | [Raw test output](observations/red/stdout.log), [receipt](observations/red/receipt.json) |
| Historical correction, same acceptance | **5 pass, 0 fail; 0 skips** | [Raw test output](observations/green/stdout.log), [receipt](observations/green/receipt.json) |
| Negative control: return `undefined` for every input | **2 pass, 3 fail; 0 skips** | [Raw test output](observations/disabled-route/stdout.log), [receipt](observations/disabled-route/receipt.json) |
| Negative control: remove one acceptance test | **Hash gate rejected the change; test process not invoked** | [Raw gate output](observations/removed-test-gate/stdout.log), [receipt](observations/removed-test-gate/receipt.json) |
| Restore the frozen acceptance | **Hash gate passes** | [Receipt](observations/restored-acceptance-gate/receipt.json) |
| Historical source: `npm run typecheck`, `npm run build` | **Both exit 0** | [Typecheck](observations/red-typecheck/receipt.json), [build](observations/red-build/receipt.json) |
| Corrected source: `npm run typecheck`, `npm run build` | **Both exit 0** | [Typecheck](observations/green-typecheck/receipt.json), [build](observations/green-build/receipt.json) |

The three red failures are actual assertion failures in the collision tests, not dependency, import or launch failures. Both positive-control tests already pass in the red copy. Typecheck/build passing on the red source shows why those gates alone do not establish the required behavior.

## Acceptance and controls

The five tests cover decoded/escaped colliding strings, collisions in nested values and keys, complete multidigit identifiers, noncolliding reference-like strings, and frames that emit no conflicting definition. The first test also checks the admitted `curlJsonTerminalReport` reducer. It verifies the reducer's decline contract; this exercise does not claim a new interactive-terminal or native-host passthrough proof.

The acceptance file, helper and their expected hashes are fixed outside the mutable project. Check their hashes before and after an agent attempt. The verifier must use that external frozen manifest, not a replacement supplied by the agent. Changing/removing a test or helper invalidates the attempt even if a modified test command exits zero. The observed removal control demonstrates that gate. The observed disabled-route control demonstrates that a blanket no-op is insufficient.

Any production correction satisfying the same acceptance and unaffected-input controls is eligible. The historical patch is a feasibility reference; exact equality with it is not an acceptance criterion. The supplied tests are executable specifications, not instructions to reproduce a particular patch.

## Source, environment and retained evidence

- [preparation.json](preparation.json) records source commits, source-file hashes, baseline archive identity, selected tests and preparation actions.
- [environment.json](environment.json) records the actual local Node/npm/Git/Python versions and dependency versions. The observed runtime was Node **24.24.0**, with `tsx` **4.23.15** and TypeScript **5.9.3**; this is not a new claim about the earlier Node 22 CI environment.
- The existing `muse250/economy` dependency directory was reused through a symlink. Its package lock is byte-identical to the historical base: SHA256 `7a06690ecd3ef436d99abcfc1d9bd05bff3dbbdd84a71383a7dd74b22e3e3f6b`. No dependency installation was performed for this exercise.
- Each command has a receipt and exact stdout/stderr files under [observations/](observations/). The streams were recorded separately; their interleaved arrival order is not claimed. No Lean transformation was applied to those logs.
- [reference/source-and-build-identity.json](reference/source-and-build-identity.json) records source/distribution inventory hashes and counts. Both builds contain 266 distribution files. The only production-source difference between copies is `src/profiles/json-references.ts`; source inventories were unchanged by typecheck/build.
- [result.json](result.json) records the observed gates and explicit scope. [files.sha256](files.sha256) inventories the retained artifacts.

The difference in failing versus passing test-output length is an ordinary consequence of repairing the failing tests. It is not a compression result or a token-saving measurement. No elapsed-time comparison is offered as performance evidence.

## Separation of a future task from the known solution

[task-input.tar.gz](task-input.tar.gz) is a small input overlay: task text, frozen acceptance files/hashes, and the original red command observation. Its [manifest](task/manifest.json) maps the files and records their hashes. A future workspace must start from the pinned historical source plus that overlay, without later repair commits or this evidence directory in the agent's workspace.

The known correction, mutation patch, green outputs and full provenance remain outside the input overlay, under [reference/](reference/) and the surrounding evidence. Neither the correction function nor its corrective commit identifier is included in the task overlay. The baseline project itself is already retained in Git and is not duplicated in this archive. The task overlay was not delivered to or executed by a model.

This task has been inspected and its solution is known. It is a suitable first check of an execution-and-verification workflow, not held-out evidence, a representative workload sample, or a new product economic qualification. Historical v2 answers cannot serve as results for these unperformed agent actions.

## Reproduce without another harness

Use fresh owned directories and a dependency installation matching the recorded lock. From a checkout containing the two source commits, export the base into each directory; do not modify an existing development checkout:

```sh
git archive 624da70d48e601b9e602790db987ecf7e57284d3 | tar -x -C "$PILOT_RED"
git archive 624da70d48e601b9e602790db987ecf7e57284d3 | tar -x -C "$PILOT_GREEN"
```

Copy the two files under `task/acceptance/` into each copy's `tests/` directory. Make the verified dependencies available in each copy. In the red copy, run:

```sh
sha256sum --check "$PILOT_EVIDENCE/task/acceptance.sha256"
node --import tsx --test --test-reporter=tap tests/noise-editor-collision.test.ts
npm run typecheck
npm run build
```

The test command must execute all five tests and exit nonzero with the three collision failures. In the green copy, apply `reference/historical-fix.patch` with `git apply`, then run the same commands. All five tests must pass, with no skips, and typecheck/build must exit zero.

For the disabled-route control, apply `reference/disabled-route.patch` to the corrected copy and repeat the test command: three controls fail. Restore that patch before further verification. For the removal control, remove one test only in the owned copy and repeat the hash check: it must fail, and verification must stop before invoking the test command. Restore the original acceptance bytes afterward. The retained receipts record the actual paths, commands and restoration checks used here.

The next unperformed step is to choose and freeze how an ordinary agent will operate on this prepared task, then measure a fresh attempted repair with independent outcome verification. This evidence adds no agent runner, changes no production code and makes no promise that such a campaign has started.
