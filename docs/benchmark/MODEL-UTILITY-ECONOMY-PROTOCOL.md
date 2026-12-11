# Focused read and JSON economy experiment

## Decision and scope

This is a new candidate on top of PR #250 at
`172f2deac511aae6f9ddcef0c2c01fee7ae735af`. The preceding
[results](MODEL-UTILITY-FIXES-RESULTS.md) remain unchanged. In that experiment,
the read case cost 1.32% more in total tokens and noncolliding JSON cost 24.77%
more, using the median of three native/Lean pairs. Smaller observations did
not guarantee smaller complete tasks.

The candidate makes two general presentation changes. A read that already
needs a partial view targets half the configured cap, admitting at least one
complete row when possible. Complete views that fit the original cap remain
complete. Identical JSON object/array fields of at most 256 UTF-8 bytes may
appear once in the existing fixed-field definition. Exact scalar spellings,
nested order, strings and numeric lexemes remain source-backed.

These are semantic replays of controlled observations through the installed
candidate. They do not prove fresh native host delivery, broad command coverage,
whole-session economy, or model-independent performance. The product's native
process and recovery contracts remain separate acceptance requirements.

## Frozen cases

| Case | Purpose | Original and question |
| --- | --- | --- |
| `summarize-read-recall` | Original negative read case; target line 177 | Unchanged from the immutable audit |
| `read-prefix-visible` | Target remains in the shorter prefix | Unique declaration on source line 25 |
| `read-prefix-omitted` | Target was visible in the prior larger prefix and now requires recovery | Unique declaration on source line 65 |
| `native-curl-json-no-collision` | Original negative JSON case | Retained #250 substitution of 12 item literals `@1` → `@99`; question unchanged |
| `native-curl-json-lexemes` | Original lexical-risk JSON control | Unchanged original/question, including literal `@1` |

The two read probes share one derived original. Only source lines 25 and 65
are replaced, before inference, by `previewVisiblePolicy` and
`previewOmittedPolicy`. Each asks the original question shape about its named
declaration and returns path, source line, batch, minimumCopies and region.
Their values are declared in `prepare.mjs`. Unique declarations prevent the
uniform placeholder pattern from supplying an answer without the source.
The original target on line 177 and its original case remain unchanged.

Rendering receives only original text and tool metadata; it cannot inspect
the question or oracle. Every read has a genuine installed RawStore record,
verified by full installed CLI recall before inference. The two probes use
the same record and identical observations. The task fixture carries the
oracle solely for deterministic grading after a model response.

The `@1` JSON control is no longer presumed to be an identity control. If fixed
compound fields remove all emitted `@N` definitions, the literal no longer
collides and compaction is legitimate. Classification compares actual bytes.
Separate product tests retain a real emitted-reference collision and require
exact passthrough, including escaped strings and nested keys.

The JSON view preserves value lexemes, structure and order. Insignificant layout
whitespace is not byte-recoverable from this notation, and this JSON route
does not supply a RawStore receipt. The read cases do retain the entire original.

## Execution and accounting

Five cases × two arms × three repetitions = **30 tasks / 15 pairs**. Ordering
uses the same deterministic rotation and arm alternation as #250. This is a
fresh collection; none of the previous generations is reused as a new result.

- Model: `meta/muse-ember-1.1:free`; provider: Meta only, no fallback.
- Temperature 0; 4,096 maximum generated tokens per request; mandatory default
  reasoning unchanged; no reasoning override or seed.
- At most three generations per task, eight recall requests per generation
  and 90 total requests. The stopping thresholds are 250,000 known tokens and
  1,800 seconds: usage is known after a response and time is checked before
  the next request, so the final in-flight request can cross a threshold and
  is still counted in full.
- One request in flight, at least 3.1 seconds between requests, 90-second
  timeout and no client HTTP retries.
- A provider/configuration/budget failure stops the collection and retains
  the attempt. Quality and economic failures remain results, not discarded pairs.

The runner imports the frozen #250 fanout-eight task function. The reconciler
imports its raw-response readers and grading/accounting functions. The original
four modules remain byte-identical, as do the task and accounting source at
`fc19ab2459ccaf0d40ac6f663a9174f25298563b`. New files compose these functions;
they do not replace the historical evidence or its replay path.

The installed distribution, package manifest/tarball, case originals, rendered
views, questions, oracles, raw records, new scripts and reused module hashes are
frozen into the plan before the provider secret is available to the inference
step. A no-provider check validates the entire plan first. CI calls Muse only
on attempt 1 of a commit explicitly marked `[lean-utility-economy-muse]`.
Documentation commits and workflow reruns do not silently repeat inference.

Every request/response, attempt receipt, CLI stdout/stderr and recovery result
is retained. Total tokens are input + output. Reasoning is a subset of output;
cached input is a subset of input. Do not add either subset a second time.
Unknown usage and duplicates are explicit. The historical 1,947-token blocked
attempt remains in #250's inclusive accounting and is not added to this new A/B.

## Acceptance and reporting

Preservation and accounting integrity must pass. An altered receipt must fail
the checker; a worse answer or larger total must be reported as a negative
measurement. For a nonidentity case, the inherited utility gate requires three
valid pairs, both arms correct, and a lower complete-task total in every pair.
Partial or mixed outcomes are not promoted by averaging them away.

Report each case's input, output and total, reasoning/cache subsets, correct
answers, recalls, retries, median/range and all counterexamples. Compare the two
original negative cases with their historical results as context, clearly
separating experiments; the old candidate is not a concurrent third arm.
The selected transformed observations must also meet the 70% reduction floor,
measured on the complete observation text with `@dqbd/tiktoken@1.0.22`, encoding
`o200k_base`. For read this includes the recovery line. Calculate
`100 × (1 − tokens(lean) / tokens(native))` without removing headers or receipts.
This local tokenizer is a declared proxy, separate from provider token usage.
An exact identity control has zero reduction and no economic-compression claim.
Report this floor separately; it cannot replace the complete-task token gate.
No lower acceptance threshold is introduced.

Three repetitions of five selected cases are a bounded diagnostic, not a
statistical population claim. A shorter prefix can cost an extra recovery on
the newly omitted declaration. JSON's smaller input can still increase model
reasoning. Both possibilities are measured rather than assumed away.
