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
