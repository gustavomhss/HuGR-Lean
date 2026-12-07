# Tool-output quality evaluation

**Current results index (2026-12-07):** the [extension results](benchmark/EXTENSION-RESULTS.md) consolidate the Docker and Turborepo byte measurements, HTTP JSON lexical/token comparison and Kubernetes model-quality and latency outcomes. The [research ledger](RESEARCH.md) retains negative and incomplete utility evaluations. The planned same-workload study below is not a claim that those separate studies have been run.

## Comparison on the same workload

Status is planned. The primary question is whether a person or agent can identify
the right issue and next action with fewer follow-up calls.

- Start with real `cargo clippy` and ESLint outputs where progress or formatting
  competes with diagnostics. Include a successful run with warnings, a failure,
  an unfamiliar output and a quiet control. Pin commands, tool versions, inputs,
  Git state and environments. Record stdout, stderr, exit status and completeness.
- Compare native output, Lean and equivalent supported external comparison paths.
  Reuse the same captured execution where the filters accept it. If a product
  runs a different command or reporter, record that difference and report that
  result separately. Include the default behavior and pin product versions.
- Give the same diagnostic question to the same model and harness in fresh
  sessions. Vary the order, repeat trials and grade exact source location,
  diagnostic details and next action against an independently written answer.
  Count follow-up calls, raw reads, retries and time to a correct answer. Report
  bytes and model token use separately, including any follow-up output.
- Keep all controls and passthroughs in the denominator. Check unknown and failed
  results against Lean's existing preservation contract. Track scope separately
  for pure replay, native terminal and the model-visible harness result.

## Turborepo validation

Compact the combined output of parallel monorepo checks by package and task.
For an eligible complete `turbo run lint build` report, retain every substantive
diagnostic inline with its original task, file, line, message and related context.
Preserve the final task and cache totals. Fold only validated repeated prefixes
and progress. Keep unsupported, incomplete, machine-readable and failed output
on the existing native passthrough path. This is a presentation change at the
outer command result. Preserve the original command, repository config and runner.

A Turborepo user reports difficulty following individual tasks in interleaved
output. Turbo documents task-level verbosity, and Nx's agent summary reports
counts and links to failing task logs. Lean's view keeps diagnostics from
successful tasks visible alongside the totals using the existing reporter.
The [Hexclave replay](benchmark/turbo-warnings.md) verifies inventory reduction
and diagnostic preservation. A smaller workspace verifies the native Bash and
OpenCode shell paths. Adoption and time to a correct diagnosis remain unmeasured.

Dejavu already replaces repeated command results with a delta. Its approach is
a reference for repeat-run compression. The Turborepo view works on a single
combined report, including the first run.

[Turborepo user report](https://github.com/vercel/turborepo/discussions/11368) · [Turborepo logging options](https://turborepo.dev/docs/reference/configuration#outputlogs) · [Nx output styles](https://nx.dev/docs/reference/nx-commands#nx-run-many)

[Dejavu](https://github.com/Salnika/dejavu#how-it-works)
