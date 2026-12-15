# CI investigation study

Both conditions use the same [frozen reports](captures.json), Node.js 22.17.1 and
the published 0.11.0 filter. These are generated checkout and refund examples.
The job also checks a separate invocation through the installed generic Bash shell.
Only elapsed durations may differ in that smoke check.

The [first collection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49463292479)
used 2,048 requested completion tokens per generation. Eight of sixteen trials
terminated with a length limit, including all four presentations of the unchanged
failure. Count them as incomplete. Keep the entire pilot, including their usage.

The follow-up tests sensitivity to that limit. Use **8,192 requested tokens**,
the same model, temperature, original observations, task order, answers, correctness
rules, optional reads, four-generation limit and two paired repetitions per task.
Evaluate all sixteen trials once, including those that succeeded at 2,048.
No grading feedback, replacements or quality retries. Stop after this cohort.
Report each cohort separately. Always show total observed use and completion.
Compare efficiency at equal correctness only on jointly correct pairs. An
unanswered request is never a saving. Model usage includes all generations,
including input history, originals, cached tokens and reasoning already counted
by the provider. The supplied first job counts as one report read.

## Labeled reports

Run one new pair of conditions on the frozen 0.11.0 reports. Keep the
8,192-token budget, model and provider, temperature zero, questions, judge,
reversed order, two repetitions, optional reads and four-generation limit
above. Cap the cohort at 48 provider calls. Retain interruptions and stop
without replacing any trial. The two earlier cohorts stay unchanged.

The sole prompt change is a suffix after the exit status on every observation.
Append ` | full original (already complete)` for the exact original text,
including unchanged Lean failures and explicit original requests. Append
` | summary (details omitted)` otherwise. Never disclose the arm or answer.
Both arms can request an original even if it was supplied before. Include
the header and every follow-up in provider usage.

Report complete correct answers, incomplete trials, calls, requests for an
original, redundant requests, input, generation and total tokens per arm.
A redundant request asks for a job's original after the agent has already
seen that job in full in this trial. The initial observation is a read,
never a request for an original. Compare the two labeled arms on jointly
correct pairs. Use earlier runs as historical context only. This separate
collection cannot isolate model or service drift between runs.

To import a completed job, run `node scripts/agent-tasks/replay.mjs ARTIFACT_DIR 8192-labeled`.
It rebuilds every request, checks the hashes and scores before exclusively
creating the new receipt file. No model calls are needed to replay it.

## Repository workflows

Run one paired study of the current CLI candidate on Node 24.24.0 under
Linux. Capture the public repository's unmodified core suite (21 tests)
and command plus line handling suites (7 tests) with the TypeScript loader
in `NODE_OPTIONS` and the default Node reporter. Run the same two CLI
regression checks on the registry 0.12.1 tarball and this build. One
asserts that filtering the actual core report returns only the footer,
the other checks preservation on nonzero exit. The old build should fail
the new requirement. This is not a historical failure of an existing test.

The [capture script](../../../scripts/agent-tasks/capture-repository.mjs)
feeds identical observations to the original and candidate conditions.
Assert the old CLI keeps every report unchanged, compare candidate output
to the actual footer on success and to the full input on failure. Measure
UTF-8 bytes, whole output tokens with o200k_base, runner and CLI elapsed
time separately. The comparison uses explicit filters. It does not test
automatic shell integration.

Freeze [four questions and exact answers](../../../scripts/agent-tasks/repository.mjs)
before calling the provider. Check a single suite, decide a merge across two
suites, inspect test coverage and verify the regression across two builds.
Require both relevant jobs for each cross-job answer. Keep the labeled
protocol above with two passes in reversed arm order, the same free model,
optional raw reads, 8,192 tokens per generation and 48 calls maximum.
No retries or substitutions. The provider receives only public test reports.
Report correct answers, original requests, calls, total usage and observed
request times, including errors. Request times exclude deliberate spacing
between calls. Report joint correctness separately if accuracy differs.
These are decisions over real tests in one repository. They do not measure
autonomous coding, production traffic or time spent writing the fix.
