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

## Runtime binding after the first integrated CI block

The first source candidate, `11c0ea1b0ae95c85c70470f83211d543a7d99164`,
passed 48 tests and all 19 official replay proofs but failed the first normal
native control under Node 22.17.1. Its artifact and independent failure addendum
are preserved under `fixtures/observed-output/codemode/v10/qualification-blocks/source-11c0ea1`.
The raw evidence proves one synthetic request and 49 known tokens. The first
aggregate incorrectly reported zero because it checked worker success before
loading the saved report; the new aggregator preserves failed-worker evidence
and does not convert an unreadable attempted case into a zero count.

Controlled loopback probes separate the runtime issue from OpenCode and show
abort failing after explicit GC on Node 22.17.1 and succeeding on Node 24.22.3.
Primary sources are [Undici issue 4627](https://github.com/nodejs/undici/issues/4627)
and [fix 4750](https://github.com/nodejs/undici/pull/4750), merged as
`a4eaed1124ec084665d215af6395c70439a7dd5a`.
The Node 24.22.3 fetch source at
`deps/undici/src/lib/web/fetch/index.js`, Git blob
`2a63b5bd8aa2718952f49faf45252505aa96dc08`, contains the retention fix;
the corresponding Node 22.17.1 blob is
`b74ccf9deb837e54ff7c954c0ee6eab8783e2f1d`.
No new SSE transport is introduced.

The second source's prospective qualification and inference path required Node 24.22.3,
executable SHA-256
`acbe4b8d9153b841ed0697cbfc4f93e767386620edb745ab9358306c0a6f31aa`.
CI records the actual identity before rejecting a mismatch; pins, manifest and
run guards bind it. The comparison keeps the same model/client, prompts,
reader/executor, caps and cost rules. Historical source records remain intact.
This controlled reproduction does not establish that GC happened during the
failed CI, explain its backend's internal shutdown state, or establish the
cause of Protocol 9's historical failure. Background dependency installation
and signal handling were investigated separately; an unsuccessful attempt to
observe that window is recorded as inconclusive, without relaxing the gates.

## Exact official Node distribution after the bootstrap block

Source `48a441220043ec36f5ee802f3e1ed95a7af5411e`, CI run `47690162068`,
stopped at bootstrap because the CI Node 24.22.3 executable had different bytes
from the platform-provided local executable. No tests, official/native controls
or model requests ran in that attempt. Its actual identity and job log remain
preserved under `qualification-blocks/source-48a44122`.

The prospective pin now selects the official Linux x64 distribution from
`https://nodejs.org/dist/v24.22.3/node-v24.22.3-linux-x64.tar.xz`.
Archive SHA-256 `4f2b175a6d53a5c617a80dba2676238a0688cef28c6da4eba35c7d844e66fcfb`
matches the vendor's `SHASUMS256.txt`; its local executable has SHA-256
`a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01`,
exactly matching the failed CI identity. The strict guard is unchanged. Use
this explicit executable for tests, preparation, validation and inference;
the default platform binary is no longer admitted. The older local proofs
remain linked to their original binary and are not substituted for the complete
new exact-head qualification.

## Complete native dependencies before starting a backend

The third exact-head CI, run `47690710496` at source
`e1cfe7ddd021b0d013730d2bb76208eaa0eab3df`, passed 52 tests and all 19
official controls. Native `normal-a` passed, while `normal-b` required force.
Both owned SSE subscriptions ended in about 3 ms. The failing backend had a
transient SIGTERM handler at termination and retained 24 external TLS sockets;
the successful backend had no observed SIGTERM handler and closed normally.
The new aggregator correctly retained two synthetic requests and 98 known
tokens, left the failed control's primary total unknown and marked the remaining
two controls unattempted. The complete failed artifact remains in
`qualification-blocks/source-e1cfe7dd`.

The pinned OpenCode source starts configuration dependency installation with
`Effect.forkDetach`; instance disposal does not join that detached work. The
explicit join is reached through external-plugin initialization, which is not
used by this disabled-plugin configuration. The source's `Npm.install` fast
path can avoid `Arborist.reify` when a real installation already satisfies the
declared names. These facts justify preparing the exact dependency tree before
startup; the process snapshots still do not identify the observed callback or
prove the cause of the historical run.

The new helper validates a complete real tree, package/lock hashes and the
effective config directory set, copies it into the isolated native configuration
directory and revalidates it before every native command/backend. It rejects
missing or changed files, directory markers, unexpected configuration sources
and links outside the approved tree. The shared bootstrap uses the official
Node/npm pair, a fresh lock-based installation, disabled scripts, explicit npm
configuration and owned bounded process supervision. Every condition uses the
same prepared path; no sleeps, repeated termination signals or relaxed backend
receipt criteria substitute for readiness.

The spec, helper, installer, package and lock are frozen and included in the
qualification, pins and bundle. Preparation also freezes the actual local
installation receipt and its subsequent source validation, separately from CI.
The run must use that same absolute source directory, revalidate the complete
tree and save the installation digest before any native setup. Both installation
records bind all three installer/supervisor/helper source hashes. Setup timing
is retained separately; repeated filesystem checks count inside each workflow
cap. Complete new exact-head official and native qualification remains
mandatory before any real request.

The common supervised installer initially failed with a DNS error when its
environment omitted the existing proxy settings; that failed directory and
receipt remain unqualified and were not reused. The corrected fresh installation
preserves proxy settings only in the child environment, records their digests
without values and completed normally in approximately 9.35 seconds. The npm
implementation, not merely its small CLI loader, is checked before execution.
Its complete tree and the resulting dependency tree match the frozen specs.
Integrated local verification passed 64 tests without skips, 7 grading-helper
tests, typecheck and structure. Omitting the per-submission dependency guard
caused the targeted negative to fail; exact restoration passed. These are
development receipts and do not replace canonical CI qualification.

One complete prepared-path development qualification at local source
`173abc390ad15055b28a5fe493b9f712a0ff1b01` passed the four controls in
31.61 seconds. The two ordinary backends closed 27 ms after SIGTERM, and the
malformed-response backend closed in 47 ms. The deliberately held backend
still required force at the existing bound, retained its known 49-token
synthetic attempt, kept primary cost unknown and blocked the next submission.
All four subreaper receipts completed without remaining descendants. These
four synthetic requests are qualification evidence, not model utility results.

## Matching the complete official distribution in CI

The fourth exact-head run, `47695175166` at
`3e4c959bc4c5ffc4d189e13ba31769d74c04a6a3`, stopped before any dependency
installation attempt or native control. The Node executable matched the official
pin, but the complete npm tree supplied by the CI setup differed:
`01a910a40eeee61b86379d9afe029c473803cf71940bcb4b1696fdf5a4072f77`
versus the frozen official tree `de5b2ac2203960d9aec33385c5b10a8589128b0685709713a9067c9f9fb0e596`.
The retained receipt has `installationAttempts: 0` and `npm: null`; no acceptance
is inferred from the matching Node executable or npm version.

The prospective workflow obtains the same official Node/npm archive used
locally, verifies archive SHA-256
`4f2b175a6d53a5c617a80dba2676238a0688cef28c6da4eba35c7d844e66fcfb`
before extraction, records its identity and selects its `bin` directory for all
subsequent steps. The exact Node and complete npm pins remain unchanged. This
selects a reproducible distribution without accepting the mismatched npm tree
or asserting which cached files caused that difference. Full exact-head
qualification remains required.

The identical safe-extraction recipe was checked offline against the retained
official archive. It reproduced both the exact Node executable and the complete
1926-file npm implementation tree. The read-only validator passed; no npm,
native client, network or model request was executed in that check.
