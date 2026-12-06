# Protocol 10 implementation and source record

## Purpose and preserved boundary

Protocol 9 is closed at `18649abdc95f48699a93992ac6063afa7f4ac5b2`.
The follow-up adds new files only. The product source tree remains
`78ee9ba04ac329c27ca20937eb1373f949d84be1`, with no package/dependency change.
The existing captures, semantic rubric, reconstruction oracle, previous
observers, study planner/driver, protocols and results remain unchanged.

The new protocol declares three changes: an explicit nested generation
envelope, a bounded owned native lifecycle, and uniform clarification of the
earlier captured operation in Code Mode final prompts. It makes no claim to
isolate the causal effect of any one change. Qualification uses local synthetic
provider responses; real model inference requires the separate frozen admission.

## Reused repository implementation

Repository donor: `gustavomhss/HuGR-Lean`, MIT license, immutable parent commit
`18649abdc95f48699a93992ac6063afa7f4ac5b2`.

| Existing donor | Follow-up use and modification |
| --- | --- |
| `scripts/observed-output/utility-codemode-plan.mjs` | Reuse corpus validation, matrix/order, pure file/hash helpers and runtime identity checks. A new versioned planner adds the three declared changes, exact native qualification and separately hashed prompt contracts. |
| `scripts/observed-output/utility-codemode.mjs` | Reuse strict generation parsing, observation classification, official runtime checks and complete-cost accounting. A new orchestration loop binds the new final prompt instead of importing the old closure-bound loop. |
| `scripts/observed-output/utility-client.mjs` | Reuse client/model/configuration constants and checks. New observer/process/receiver modules preserve evidence semantics while adding bounded ownership and explicit shutdown order. The old file is untouched. |
| `scripts/observed-output/utility-client-native-events.mjs` | Reuse native session/event inventory, framing and transcript reconciliation. Explicit normal-backend validation remains independent of intentional stream cancellation. |
| `scripts/observed-output/utility-client-evidence.mjs` | Reuse SDK span and native/export reconciliation; known physical usage is retained even when cleanup invalidates observation. |
| `scripts/observed-output/codemode-process-supervisor.py` | Reuse the unchanged Linux subreaper around each synthetic qualification worker. The native path has its own separately versioned process supervision; the fixture wrapper alone is insufficient. |
| `scripts/observed-output/codemode-qualification.mjs` | Rerun the unchanged nineteen official runtime proofs against the new exact-head Linux build. |
| `.github/workflows/codemode-comparison.yml` | A new workflow retains exact-head checkout, pinned runtime/browser identities and artifact retention, and adds the new contract/lifecycle tests and serial synthetic native controls. |

The Code Mode vendor dependency remains the existing isolated research lock,
`@cloudflare/codemode@0.5.7`, source
`cloudflare/agents@fdaa297333fd51877eedd91eca9d4590e7f3a990`, MIT.
There is no vendor fork or replacement executor. The browser factory, complete
descriptor, iframe executor, neutral reader, lossless delivery and Chromium
identity remain pinned by the unchanged official runtime qualification.

## Native source inspection and limits of the diagnosis

The native binary remains OpenCode 1.18.17, SHA-256
`2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2`.
Primary source: `anomalyco/opencode` at
`02546dfc2e4515a4f90aaf9ceb3890df2ac2b479`:

- [`packages/opencode/src/cli/cmd/serve.ts`](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/cli/cmd/serve.ts)
- [`packages/opencode/src/server/server.ts`](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/server/server.ts)

The retained local legacy baseline completed normally with SSE still open
during backend termination. This refutes treating the open stream alone as a
reproduction of the Protocol 9 failure. Neither the source inspection nor a
passing synthetic control establishes the historical backend's internal cause.
The record continues to say that cause is unknown.

Review identified two concrete gaps in the old harness's cleanup bounds:
an incomplete OTLP connection could keep `server.close` pending, and a detached
descendant holding inherited output pipes could keep a child `close` promise
pending after its leader exited. The new modules must close actual owned
resources and retain failure receipts. A timer racing an otherwise live
promise, or an outer timeout used only by a fixture, is not sufficient.

The native grace limits stay 5000 ms for the backend and 1500 ms for other
children. The in-phase cleanup reserve is now 10000 ms; generation and workflow
caps remain 120000 and 300000 ms. Every real native child follows the qualified
owned-process path. Forced cleanup still invalidates the observation and stops
the matrix; an independently known SDK attempt still contributes to diagnostic
physical usage.

## Qualification and review records

The new Ubuntu 24.04 workflow checks the exact source/workflow commit, unchanged
product source tree, strict contract tests, cleanup regression controls and the
nineteen existing official runtime proofs. It then runs native synthetic cases
serially: two normal sessions, one malformed answer and one completed response
followed by a deliberately hung backend. It retains the native body delivered,
raw event/SDK/export evidence, receiver and process receipts, and the forced
case's complete matrix-stop/accounting record.

The final source candidate and artifact identifiers belong in the separate
qualification and admission records after CI finishes. A green source check,
this implementation note, or a passing manual program does not admit inference
or establish model utility. Independent House method and Lamport technical
reviews remain required before the new manifest is activated.

All publication is through an isolated draft PR stacked on the closed result
branch. No merge, release or product promotion is part of this work.
