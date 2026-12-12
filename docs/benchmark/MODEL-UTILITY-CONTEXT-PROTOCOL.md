# Contextual work replay with the unchanged candidate

## Purpose and frozen product

This prospective round asks whether the same product helps with five concrete
developer decisions. It separates those work tasks from the detailed
reconstruction and preservation tests retained in #250 and #251. Those earlier
results remain unchanged, including negative costs.

The product is frozen at `215750db5e37893fa8c94079f6ced98116991acc`; its installed
tarball has SHA-256
`9897ed8edf14ccf229f173eb9bd3bd4d26de7a83aa0550fbee20a3fef73398bd`.
No product source change belongs to this round. The five source documents and
selection boundaries were chosen before local rendering and remain unchanged.
Preflight review clarified wording about retained originals versus supplied
views and removed unnecessary grading requirements. It did not select or
replace cases by observed savings. The final
[catalog](../../scripts/model-utility-context/catalog.json), including context,
questions and rubrics, and the execution plan are frozen before the first
inference. No model answers informed this revision; the final wording is not
represented as predating every local preview.

## Five selected tasks

| ID | Complete selected evidence | Work decision |
| --- | --- | --- |
| `read-retention` | `src/raw/index.ts` | Whether a thirty-day reader extends a record written with the default seven-day lifetime; consistent future configuration. |
| `read-curl-admission` | `src/cli/curl-json.ts` | Whether adding `-L` remains admitted by this formatter; a small complete-read control. |
| `shell-resume` | One complete failed collection step from run `48881161840` | Diagnose the executor limit and continue pending work while preserving completed results and incurred usage. |
| `json-qualification` | Whole `c87c89f/github-actions-metadata.json` | Decide whether the recorded candidate satisfies the stated qualification checklist. |
| `json-artifact` | Whole `5fd4876/github-actions-metadata.json` | Identify the remaining failed job and the relevant artifact to inspect next. |

All source files are pinned by commit and SHA-256 in the catalog. The shell
selection starts with the complete line containing
`Run python3 scripts/model-utility-fixes/run.py` and ends with the first
subsequent complete line containing `Process completed with exit code 2`.
Both lines and their original line endings are included: **7,074 bytes**,
SHA-256 `31d7d3b87c7305ee9a1f46d48275f2da3091a3169a936fa47d874b6d883dcfcf`.
This is the entire selected execution step, not an answer-specific excerpt.

The JSON sources are curated historical metadata documents, not raw HTTP
captures. Their complete retained bytes are used without selecting fields for
the question. The code files and historical step are also used without editing
their contents. Framing a code file as a read observation is declared replay
preparation, not a newly observed native host read. Repository material is MIT;
original paths, commits, selection boundaries and hashes remain available.

## Equal work context and access

Each pair receives the same system instruction, context, question, tool schema
and model settings. Only the observation presentation changes: original versus
the installed candidate's view. The formatter receives source text and declared
presentation metadata, never the question or rubric. Existing presentation
headers and recovery receipts remain part of the measured observations.

The prompt format is `context-recovery-shared-v1`: context, question, the shared
access line when recovery is available, then `BEGIN OBSERVATION`, the selected
arm, and `END OBSERVATION`. Both arms receive the identical access line:

`Recovery available for this observation: hugr-lean recall <rawId>`

This gives both arms the same original-record access without requiring either
to use it. It does not remove or rewrite a recovery receipt emitted by the
product. Actual recalls use the installed CLI and retain arguments, original
stdout/stderr, result bytes and receipts. Both arms have the same recovery
capability and bounds.

This is a contextualized replay ending in a recommendation and proposed action,
not an executed development journey. Recovery may create additional model turns;
there is no artificial follow-up merely to repeat the question or restate an
answer. No external command, artifact download, deployment or code edit is
performed as the model's proposed next action.

## Collection and accounting

There are **five cases × two arms × three repetitions = 30 tasks**. Case order
rotates by seven positions modulo five for each repetition. Within each case,
native/Lean order alternates using the case index plus repetition; the exact
30-slot schedule is frozen in the plan.

| Setting | Frozen value |
| --- | --- |
| Model / provider | `meta/muse-ember-1.1:free` / Meta only |
| Temperature / maximum output per generation | 0 / 4,096 tokens |
| Reasoning / seed | Provider's unchanged default reasoning; no reasoning or seed override |
| Maximum generations per task / tool calls per generation | 6 / 8 |
| Campaign limits | 180 requests; 350,000 known tokens; 1,800 seconds |
| Concurrency / minimum request spacing / request timeout | 1 / 3.1 seconds / 90 seconds |
| Client HTTP retries / answer retries | 0 / 0 |

The first final answer ends the task and is judged afterward. No expected answer,
review feedback or correction prompt is sent to the model. Additional generations
are for recovery only. A truncated final answer or task/tool bound is retained
as such; it does not trigger a replacement answer. Invalid provider identity,
request protocol, usage or campaign-budget conditions stop collection with the
raw attempt preserved. A token limit checked after a response can include the
last call that crossed it; that cost must remain recorded.

Start this round's counters at zero. Sum official input plus output across every
unique generation, including recovery continuations, unsuccessful attempts and
partial tasks. Reasoning is a subset of output; cached input is a subset of
input. Report unknown usage explicitly, along with request counts, tool calls,
completion status and provider-reported monetary cost. Historical #250/#251
costs stay in their own records and are not counted as new work.

## Quality review before cost disclosure

Two independent reviewers assess the first final answers using the catalog's
required criteria, unacceptable claims and acceptable alternatives. They receive
neutral answer IDs, the question/context, original evidence and rubric, without
arm labels, costs or compact-view metadata. They may infer presentation from an
answer's wording; the answer itself must not be edited to hide that possibility.
Keep the mapping separate and retain both reviews and any disagreement.

Grade the minimum functional decision actually requested. Paraphrases and
legitimate alternative next actions count. No exact JSON, source-line number,
specific wording or inventory reconstruction is required. In particular, the
artifact's unique name **or** ID suffices; the shell log does not reveal an exact
tool-call count; and the curl source proves formatter rejection, not subprocess
blocking. Helpful optional detail is not a hidden requirement. Public progress
and integrity logs omit arm/cost results until the two blind reviews are fixed.

## Reporting and limits

Publish each pair's quality assessment and complete input/output/total costs,
each case's median and range, and totals for this predeclared basket. Preserve
negative, inconclusive, identity and incomplete outcomes. An observation's
70% token-reduction floor is measured separately on the complete presentation,
including product headers/receipts; it neither proves task savings nor selects
which tasks survive. For every case, publish original and Lean observation
tokens, percentage reduction and the 70% indicator. Identity is explicitly
0% reduction. A result below that floor remains below it even if answer quality
or complete-task economy is favorable; no case is excluded or replaced for
that reason. Include the common access line in both arms' prompt costs.

The basket contains retrospective work decisions and a small control; it is not
a random sample of development work. Three repeats at temperature zero do not
establish broad statistical independence, provider generality or session-wide
economy. This round makes no new native-delivery, current-service, whole-session
or general product-approval claim. Its result is the observed quality and cost
of these five decisions with the unchanged installed candidate.
