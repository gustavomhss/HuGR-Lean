# Native client utility: evidence and limits

Status: **P2 corrected; native instrumentation HOLD; real utility remains blocked**.
The implementation candidate stays at `3e9dc5ef99213efc9616e58ea1674d3b85b990d4`,
with [successful CI155](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47535084432).
This continuation adds evaluation tooling, not another production reducer.

The final [House and Lamport review](HOUSE-LAMPORT-REVIEW.md) records a failed
exact-SHA native CI and one unsuccessful official lifecycle experiment. The
21 offline checks passed, but the current tooling CI on `712bfc` is **red**.
Quota is therefore not the only unresolved gate: complete native observations
are also unqualified. The successful local controls below remain historical;
they do not override the failed captures.

## No-login access check

The user clarified that OpenCode login is unnecessary. The pinned client itself
[supports public access to free models](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/provider/provider.ts).
The earlier claim that existing authentication was available was unverified and
is not used as evidence. No browser login or new credential was needed for this check.

The unmodified official client was installed and its binary hash matched the
original pin. A neutral synthetic prompt was submitted through `opencode run`
using `opencode/big-pickle`, a primary agent with all tools disabled, no MCP,
an explicit title and the ordinary builtin provider. No question from the
frozen corpus was submitted.

| Observation | Actual result |
| --- | --- |
| Client | OpenCode 1.18.17; binary `2fee0aef…a28c2` |
| Access run | One CLI invocation; actual provider HTTP request count unknown |
| Provider observation | Client log reports `AI_APICallError` with a free-usage-limit message |
| stdout / stderr | Both exactly zero bytes |
| Process lifetime | Did not finish after the logged error; terminated by the 300-second watchdog with SIGTERM |
| Exported usage | Normalized zeros; primary cost is **unknown**, not zero |
| Utility corpus | Zero trials, no semantic grades, no promotion |

The [complete access capture](../../../fixtures/observed-output/utility-client/access-preflight/manifest.json)
retains the prompt, supplied and effective configurations, original log, streams,
process receipt and session export. Manifest SHA-256:
`82a61c18652ba1639a6ebc276d5dfabeb85c8abaa7dc7450a7fdc1615b0f511b`.
[Provenance and limits](../../../fixtures/observed-output/utility-client/access-preflight/SOURCES.md)
explain each file. The original raw streams were not edited to inject the error
from the separate log.

The first access check also exposed inherited `PWD`: the CLI selected that value
for the session even though its process was spawned in a neutral directory.
The [pinned CLI](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/cli/cmd/run.ts)
explains the behavior. Future runs explicitly set `--dir` and `PWD` to the same
neutral directory and check the actual exported session directory.

No provider retry was initiated by the operator after observing the block.
No model, identity, runner or endpoint was rotated to circumvent it.

## Historical local observation controls

The separate [smoke script](../../../scripts/observed-output/utility-client-smoke.mjs)
runs the same official binary against a local deterministic completion endpoint.
That endpoint returns a known JSON answer and deliberately synthetic usage:
42 input tokens and 7 output tokens. It does not call Big Pickle or another real
model. These 49 fixture tokens are never used to claim savings.

The initial local probe with export batch size 1 received 72 OTLP posts but no
AI spans before the CLI exited. Changing the batch to 512 and queue to 65,536
with a 1 ms export schedule yielded 534 spans in 22 posts, including one
`ai.streamText.doStream` and its `ai.streamText` parent. This closed the observed
local instrumentation failure in that individual sample.
It is not a guarantee that every future process exit flushes every span.

The reproducible smoke now checks all of the following in one local run:

- Exactly one local completion request, no tools, the exact stdin prompt,
  effective temperature 0 and output limit 4,096.
- The exact JSON answer in the SDK span and CLI events.
- One completed SDK attempt and its correctly linked parent, with no reported
  dropped attributes, events or links.
- Input 42, output 7 and total 49, counting the attempt once rather than adding
  the aggregate parent again.
- A consistent session ID and the intended neutral directory in the SDK prompt.
- Complete CLI/export part identities and order, matching finished SDK attempts,
  and the exact answer, using the analyzer's own transcript reconciliation.

The local control passed before the failed `712bfc` CI. Its retained artifacts contain request bodies,
model spans, stdout/stderr, configuration, a read-only native session export and
a report. It omits unrelated
telemetry resources/logs, request headers and user IDs. The later Linux CI
attempt received no model spans and correctly failed before export. A subsequent
`serve` + `run --attach` fixture produced no CLI events and remained HOLD.
Both attempts and the unqualified prototype are preserved in the linked review.

## Accounting and protocol review

The reviewed [client bundle is committed](../../../fixtures/observed-output/utility-client/prepared/client-bundle.tar.gz)
so it does not depend on the CI 155 artifact's retention period. It contains the
117 hashed files, including all 77 historical files, plus its manifest, checksum
and prepared report: 120 files total. The archive is deterministic (sorted paths,
zero timestamps and owners), contains no credentials, and was prepared without
starting any client or provider. Its [manifest](../../../fixtures/observed-output/utility-client/prepared/manifest.json)
is `602966a8a53cc5d4e5ce619cb5b76844b95cf4c28140b2d7a99f14fa1493ecd3`;
archive SHA-256 is `dd6a9fe336943d5576a8a71c15732669a977f492f38a10406cd93de42fe3e704`.
The Linux workflow verifies both identities, every archived file and equality
between the archived and current runner/protocol. To inspect or resume it:

```sh
cd fixtures/observed-output/utility-client/prepared
sha256sum --check archive.sha256
mkdir /absolute/new-review-directory
tar -xzf client-bundle.tar.gz -C /absolute/new-review-directory
```

The resulting `client-bundle` is already frozen. Follow the client protocol's
execution conditions; extraction alone is offline and starts no model call.
The earlier bundle (`8152da2d…4934baf`) remains in commit `b04d2bc` as history.
The corrected bundle changes only the helper/protocol and their manifest
entries; all historical files, 34 exact user texts and 40 logical cells remain
unchanged. Both bundles were prepared before any corpus trial.

The new [client protocol](CLIENT-UTILITY-PROTOCOL.md) preserves the historical
questions, corpus, arguments, candidate text, no-gain controls, two trials and
per-family promotion target. The historical HTTP bundle remains unchanged.

The native SDK's adapter can convert a partially missing usage object into zero
totals before telemetry sees it. The revised accounting therefore requires both
primary counters to be positive safe integers for these nonempty prompts and
answers. Missing, zero or invalid counters remain unknown. It never recovers a
missing counter from a synthesized total or the normalized session export.
Known costs of malformed or capped answers remain in the totals even though
their answer outcome is unsuccessful.

Observations are at the SDK layer after the compatible adapter and before
OpenCode's session normalization. They are not raw HTTP/SSE captures and cannot
audit a discarded provider field. Per-run prompt, attempt, session and export
checks remain mandatory; the local fixture and a green tooling CI do not pass
the real-model utility gate. Semantic grading will be attributed to agents,
with answer evidence and the original criteria, not described as human grading.

The earlier `b04d2bc` integration passed 17 tests but did not detect incomplete
transcript reconciliation. The [House and Lamport review](HOUSE-LAMPORT-REVIEW.md)
records that P2, its counterexamples and the correction. Current integration
passed structure, typecheck, build and all **21 focused tests** (19 client-tooling
checks plus 2 frozen-corpus checks). Structure's existing size warnings remain.
The earlier [mutation receipt](../../../fixtures/observed-output/utility-client/mutation.json)
records that removing the positive-counter guards failed the preservation test
(`20 !== null`), followed by an exact hash restoration and 15 passing tests.

Dr. House (`dr_house_client_review`) and Leslie Lamport
(`leslie_lamport_review`) independently approved the corrected helper and tests.
Both reran 19 client tests and checked the reconciliation against real saved
native fixture records. Two additional [mutation probes](../../../fixtures/observed-output/utility-client/transcript-mutation.json)
failed when transcript accounting problems were discarded or divergent CLI text
was ignored; exact restoration returned 19/19 passing tests. The generic audit
of `b04d2bc` remains historical and is not relabeled as a Lamport review.
The approvals cover the technical experimental implementation and the P2
correction. **Native observation qualification remains HOLD.** The separate
lifecycle prototype was approved only for archival as an unsuccessful experiment,
not for adoption or execution of the matrix. No real utility or promotion passed.
The final tooling SHA, CI result and review verdict belong in the PR receipt.
No merge, package publication or real-model utility pass is recorded here.
