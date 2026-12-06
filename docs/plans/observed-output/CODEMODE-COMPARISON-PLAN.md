# Completed copy receipts: official Code Mode comparison

## Authorized continuation

The user authorized continuation after the completed local-group feasibility
investigation. That result and protocols 6–8 remain closed. This work addresses
the **previously unexecuted Code Mode task-workflow comparison** identified in
`CONTINUATION.md`; it does not introduce another Kafka compression grammar.

Base: `4d915bc60066dc8d6263b2a374050160d0b79b1c`, draft PR #198.
Production source tree stays `78ee9ba04ac329c27ca20937eb1373f949d84be1`.
The delivery branch was independently checked: its normal automatic registry
does not contain the experimental Kafka reducers. No live release rollback is
needed. All new work is research tooling, fixtures, documentation and Linux CI,
with temporary dependencies outside the product package.

The original product question is whether an engineer can correctly identify
observed occurrences, differences and unresolved parts of an investigation at
lower complete model cost. A smaller JSON string alone does not answer it.
Both House and Lamport independently recommended qualifying the official
executor against the four existing copy batches before attempting this missing
comparison. New user workload data is not a prerequisite for that limited test.

## Stage A: qualify the official runtime and historical replay

Use the published `@cloudflare/codemode@0.5.7` browser entry point from source
commit `fdaa297333fd51877eedd91eca9d4590e7f3a990` (MIT). The executable route is
`createBrowserCodeTool(...).execute({code})` with `IframeSandboxExecutor` in a
real Chromium process. No hand-written `eval`, VM or look-alike executor may
replace it. The public browser descriptor invokes official `runCode`; it is
distinct from the package's MCP wrapper and its 24,000-character shaping.

The research runtime pins Code Mode 0.5.7, acorn 8.17.0, esbuild 0.28.2 and
Playwright 1.62.1. Its complete dependency lock includes `@types/json-schema`
7.0.15 and transitive/platform integrities. The selected browser is Chromium
headless shell 151.0.7922.34, Playwright revision 1234. Record the actual browser
binary digest and effective versions before calling this qualified. Node
22.17.1 on Ubuntu 24.04 is the CI target; local setup evidence is separate.

The sole exposed function is explicitly named and described as **reading an
already captured copy result**, not performing `copy_message`. It is bound to
one frozen original producer call (`name: "copy_message"` and exact argument
structure) and one complete `content[0].text` string. The recorded original
request bytes remain retained. Object-key order is not an argument semantic;
types, presence, fields and array order must match exactly. No Kafka backend,
producer binary, connection credential, write callback or hidden oracle is
available to the program.

The host reader must enforce these rules in code: the official JSON Schema
descriptor only generates types and does not validate runtime arguments.

- Exactly one positional argument containing the bound call object.
- Exactly one accepted read per execution, returning the original text string.
- Persistent violations for changed calls or extra reads, even if program code
  catches the thrown error and returns apparently valid output.
- Zero reads or unsuccessful runtime execution cannot qualify a replay.
- Fresh isolated execution, including reader state, per program.

Freeze all four original batches and source hashes before running the proof:
versions, partial fanout, unrelated equal values, and the no-gain preview.
They total 43,412 bytes, including a 31,098-byte result. They are previously seen
native captures, not newly executed Kafka operations or a fresh holdout.

### Required deterministic proof

A generic manual program reads the bound historical result once, emits a fixed
log marker, and returns the entire string. It contains only the original call;
it has no question-specific extraction or expected answer. For all four cases,
compare returned text length and SHA-256 with the original and retain the
official descriptor, program, reader events, runtime output/logs and cleanup.

Required negative controls cover a changed argument, an extra field, a changed
tool name, no read, a second read caught by the program, an unknown tool, an
intentional runtime error and an asynchronous timeout. Controls are admission
and lifecycle tests, not additional economic samples. Keep the partial-fanout
data error inside the successfully returned receipt; it must not discard the
other applied results. Keep the preview's `applied: false` and absent failed
receipts intact. The complete-string round trip protects all these facts.

The executor uses an iframe sandbox and CSP, but its timeout removes the frame
and listeners without cancelling an already-started host function. Do not claim
universal cancellation or synchronous-JavaScript preemption. Expose only a
bounded immutable read. Use a Node watchdog outside the browser event loop,
owned browser-process cleanup and an external qualification-process/CI cap.
Record which timeout or cleanup actually occurred. No model/provider request is
part of Stage A.

### Qualification evidence

The exact published commit and workflow SHA must match. CI verifies unchanged
production/history, the frozen source inventory, runtime lock/integrities,
actual browser identity, focused boundary tests, typecheck, structure and build.
Retain raw programs, inputs, outputs/errors, reader attempts, logs and process
receipts. Mutate a load-bearing reader preservation rule, observe the protecting
test fail, restore exact code bytes and rerun green. Independent reviews must
distinguish a successful manual integration proof from model utility.

An environment/bootstrap-only checkpoint is explicitly **not** runtime
qualification. Installing packages or producing a green setup job cannot pass
the four-case replay and refusal requirements. A local browser download was
refused by the execution environment; the already-planned Linux CI installation
is the next preparation path. Do not replace the pinned browser with an
unrecorded version to make a proof pass.

## Stage B: freeze a separately reviewed comparative study

If Stage A qualifies, prepare the exact new protocol, prompts, candidate views,
program interface, counters and bundle before any real model request. The
original four questions, critical criteria and full-cost gate remain unchanged.
Keep the user-selected Nemotron 3 Ultra through the pinned native OpenRouter
client with the existing free-only/provider constraints. Do not substitute a
model, shorten inputs, remove controls or reuse old condition costs as a new
paired baseline.

The intended upper bound is four cases × three conditions × two trials: 24
logical workflows, comparing original complete result, frozen Lean copy view,
and official Code Mode processing of the complete original result. Native/Lean
conditions need one model request. Code Mode needs code generation, actual
execution and a final answer; every request, code, tool description/schema,
return, log/error and final answer counts. The precise request loop, failure
handling, limits and accounting must be resolved in the separately frozen
protocol, not left to operator choice during the trials.

A benchmark-controlled generation/execution/final-answer bridge must be named
as evaluation infrastructure. It does not establish native Code Mode tool
calling in OpenCode or live multi-hop orchestration. Manual Stage-A programs
must never substitute for model-generated programs in the utility condition.

The original producer call uses `copy_message`; earlier host replays used the
registered alias `kafka_copy_message`. The new protocol must declare its chosen
boundary consistently for all conditions and preserve original arguments and
results. No alias change alters an old prompt or result.

Subject to the fixed caps, keep every failed program/answer and its known cost.
Unknown accounting, access/policy failure or incomplete evidence stops execution
and leaves incomplete totals unknown. No operator retries, favorable subsets,
post-answer rubric changes or silent interpretation of old HOLDs are allowed.

## Decision and scope limits

Stage A can establish that the missing competitor path actually executes on
complete historical data. Only a reviewed and completed Stage B can measure its
comparative answers and SDK costs. A competitor success may support preferring
that workflow; it cannot rescue a Lean candidate that still fails its own
critical criteria. A competitor failure is not evidence of Lean superiority.

These retained cases support a bounded, explicitly seen-data comparison.
Workload prevalence, daily-session savings and generalization require other
evidence. W2 remains held on producer limitations; no collector, global
activation, cross-call merge, new public package or production feature enters
this continuation. Publish an isolated draft PR and exact-SHA CI evidence;
stop for lead review before merge or release.
