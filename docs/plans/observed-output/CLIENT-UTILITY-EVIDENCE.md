# Native client utility: evidence and limits

This page records the historical Big Pickle arm. The later, explicitly authorized
[OpenRouter continuation](CLIENT-UTILITY-NEMOTRON-EVIDENCE.md) has its own protocol,
model pins and receipts; it does not change the observations below.

Status: **protocol 4 is qualified locally and in exact-SHA Linux CI; real
utility remains blocked by the observed Big Pickle free-usage limit**. The implementation candidate remains
`3e9dc5ef99213efc9616e58ea1674d3b85b990d4`, with
[successful CI155](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47535084432).
Production source tree: `e5a69c3cbfea67883664e379e33161c044b1f9fd`.
This continuation changes evaluation tooling, not production reducers.

The user authorized continuation after the previous instrumentation HOLD.
The [House and Lamport review](HOUSE-LAMPORT-REVIEW.md) records the independent
agent reviews, resolved findings and all failed attempts. The [PR194 receipt](https://github.com/gustavomhss/HuGR-Lean/pull/194)
identifies the current published tooling SHA and its exact-SHA CI verdict;
CI155 must not be relabeled as verification of a later tooling commit.

## Complete local native observation

The [third protocol 4 capture](../../../fixtures/observed-output/utility-client/native-events-v4-qualified/SOURCES.md)
uses the unmodified official OpenCode 1.18.17 Linux binary, an owned temporary
native server, one attached CLI submission and the official server event stream.
The shared helper is the same one used by the corpus runner. Model identity is
explicitly `utility-fixture/boundary`; it is never relabeled as Big Pickle.
The completion endpoint is a deterministic loopback fixture, with no real model.

| Captured observation | Result |
| --- | --- |
| Completion requests | Exactly 1 local fixture request; no tools |
| Native CLI | Exit 0; literal stdout 0 B, stderr 0 B |
| Official event stream | 14,836 original bytes; 72 events; no reconnect |
| SDK observations | 2 spans: 1 outer streamText, 1 doStream attempt |
| Read-only export | Real session export; full identities, parts, order and text reconciled |
| SDK usage | 42 input + 7 output = 49 **synthetic** tokens; attempt counted once |
| Observation and accounting | Complete; no problems; exact fixture JSON answer |
| Owner cleanup | Requested SIGTERM, complete final frame; no deadline, force or truncation |

The empty CLI output stays empty. The native SSE stream is a separately declared
source, not reconstructed CLI output or provider traffic. Readiness precedes
session creation; the fresh session's identity and empty inventory are checked
before the CLI submits its sole prompt. The backend remains alive until both
the native transcript and the SDK inventory reconcile. The telemetry receiver
remains alive through bounded owner cleanup; after the receiver closes, final
analysis includes all received records.

All eighteen original capture files are committed in readable form. The
[manifest](../../../fixtures/observed-output/utility-client/native-events-v4-qualified/manifest.json)
indexes their sizes and hashes and the exact source bytes:
`6bc4a9f715d192876f3859f7f2354dd1e808ad122a102325b055336e06229a00`.
The [report](../../../fixtures/observed-output/utility-client/native-events-v4-qualified/report.json)
SHA-256 is `536ea9ccae8bbfb603d5464b13557921c373e4bfc94c88e847c9c6d954c8f51e`.
This is local Linux/Node 24.22.3 evidence. The separate Linux/Node 22.17.1
[CI run 47556862665, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47556862665)
passed on **434653ed9cb47e69fd2fbac1f64bfd3525fa89cb**: all 36 tests, structure,
typecheck, build, frozen-bundle checks and the same native smoke. Checkout and
workflow SHA equal that source SHA. The [preserved CI artifact](../../../fixtures/observed-output/utility-client/ci-434653ed/SOURCES.md)
contains 20 original files, with 14,599 B / 72 native events, one fixture request,
one SDK attempt and its outer span, and the same 49 synthetic tokens. House
independently reconciled its bytes, export, accounting and owner cleanup.
ZIP SHA-256: `daf4af5cb9d965fbea6139bb2511102493736f7fd28a63adf4a307679861b7bc`.
This later documentary record is not another CI source revision.

## Failed attempts remain failed

| Preserved attempt | Observed failure |
| --- | --- |
| [Standalone CI on 712bfc](../../../fixtures/observed-output/utility-client/failed-ci-712bfc/SOURCES.md) | CLI completed, but no model spans were collected; export barrier not reached |
| [Archived protocol 3 lifecycle](../../../fixtures/observed-output/utility-client/lifecycle-hold/SOURCES.md) | Attached CLI returned empty output; no session identity or complete observation |
| [Protocol 4 first local attempt](../../../fixtures/observed-output/utility-client/native-events-v4-failed/SOURCES.md) | Registry metadata unrecognized; no export; shutdown transport error also recorded |
| [Protocol 4 second local attempt](../../../fixtures/observed-output/utility-client/native-events-v4-integration-failed/SOURCES.md) | Export and spans captured, but integration.updated was unrecognized; primary cost stayed unknown |

Every attempt made one local fixture request, with zero real-model or corpus
calls. Each failed report and its source snapshot remain byte-exact. Offline
replay after a correction does not rewrite any historical verdict.

The pinned source explains why an external observer is needed: standalone CLI
exit does not supply a synchronous SDK export barrier, and the attach path does
not await its CLI event consumer. Protocol 4 keeps the native CLI as the sole
submitter and observes the official server stream directly. Four precise registry
notifications are admitted with their pinned schemas; unknown events and
connection changes remain unsupported. The protocol documents that metadata may
arrive asynchronously and that integration invalidation is not exclusively a
bootstrap event. Owned socket closure is classified only after explicit cleanup,
a complete frame and the matching normal owner receipt; earlier failures remain
failures. The literal transport cause is always retained.

## Big Pickle access and real utility

The user clarified that OpenCode login is unnecessary. The pinned native loader
[supports the ordinary public route for free models](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/provider/provider.ts).
The earlier claim that existing authentication was available was unverified and
is not used as evidence. The historical no-login check submitted one neutral
prompt through the official builtin Big Pickle provider and encountered the
service's free-usage-limit error. It required its 300-second watchdog and retained
0 B stdout / 0 B stderr. Its provider HTTP request count and primary cost are
unknown, not zero.

The [original access capture](../../../fixtures/observed-output/utility-client/access-preflight/manifest.json)
remains intact, manifest SHA-256
`82a61c18652ba1639a6ebc276d5dfabeb85c8abaa7dc7450a7fdc1615b0f511b`.
Its stale inherited PWD is documented. Protocol 4 fixes both PWD and --dir and
verifies the actual exported directory. No subsequent run may silently repair
that original receipt or claim it used the revised method.

After that exact-SHA CI and review, one new ordinary availability preflight
used the same frozen observer and inherited identity. Its four read-only setup
checks passed. The service again reported **free_usage_limit** through the SDK
exception channel, corroborated by a native retry status with free_tier_limit.
One CLI invocation and one failed SDK attempt were observed. The host announced
retry attempt 1; the observer stopped before resumption. No further invocation
followed the block. The provider HTTP request count remains unknown.

The [complete new preflight receipt](../../../fixtures/observed-output/utility-client/access-v4-preflight/SOURCES.md)
preserves all 25 emitted files and the exact reviewed entrypoint. The native
stream has 10,904 B / 62 events; CLI stdout and stderr are both 0 B. CLI and owner
received requested SIGTERM without timeout or force after about 17 seconds.
The quota abort preceded cleanup intent, so the original stream error remains
expected:false. Export and the completion barrier were not reached; missing SDK
usage stays **primaryTokens:null**, not zero.

Report SHA-256: `03ca29f456701cb67c2b15922afdcec6e4ecdb5bd412b2b723b0d52fcff2e1f4`.
Original evidence manifest: `1759d500c94de9b06c76a7664ce0b5e4d3aecfbfcf447611b27e06e78243b021`.
Archive: `8105f4d335c447c532eda418473bf40ef3350dba76df219b2bd49697fb33fadf`.

**Zero of the 34 real corpus sessions ran; all 40 logical cells remain unevaluated.**
There are no semantic grades or measured savings. No login, provider substitution,
endpoint or identity rotation, alternate runner or operator retry was used.
The technical observation gate is now passed; the observed service limit blocks
real utility. A local fixture and green tooling CI do not override that block.

## Frozen protocol 4 bundle

The [committed bundle](../../../fixtures/observed-output/utility-client/prepared/client-bundle.tar.gz)
contains **118 indexed files plus three wrappers: 121 files total**. It retains
all 77 historical files, 34 exact user texts, 40 logical cells, every original
question, no-gain control, condition and two trials. Preparation started no client
or provider. The new files are the observer/protocol and their exact manifest
entries; no outcome-driven question or criterion change was made.

| Frozen artifact | SHA-256 |
| --- | --- |
| [Manifest](../../../fixtures/observed-output/utility-client/prepared/manifest.json) | `42b943bb3fdef83d931710e70db4de833225d114494a6312c0bd06ef0dabf003` |
| Archive | `4c571d0884ccd31d01615000231901842bd8b27aa82bfc0cfbc894e7ddc091ba` |
| Historical source manifest | `e731d61208ec3944474e78747a030dc4d54def7f2d84b722053bd8d9f20b7f0d` |

The deterministic archive has sorted regular paths and zero timestamps/owners.
The Linux workflow checks both artifact hashes, all 121 members and equality of
the three archived harness modules and protocol with the current source. The
previous protocol 2 bundle remains in commit `712bfc90e50aa4e5fac54e12f572898ce356feef`;
its manifest was `602966a8a53cc5d4e5ce619cb5b76844b95cf4c28140b2d7a99f14fa1493ecd3`.

```sh
cd fixtures/observed-output/utility-client/prepared
sha256sum --check archive.sha256
mkdir /absolute/new-review-directory
tar -xzf client-bundle.tar.gz -C /absolute/new-review-directory
```

The extracted client-bundle is already frozen. Extraction is offline. Follow
[CLIENT-UTILITY-PROTOCOL.md](CLIENT-UTILITY-PROTOCOL.md) for execution conditions.

## Accounting and review limits

P2 remains closed: all native session/message/part identities, order, finished
steps and text reconcile with the real export and independent SDK attempt
inventory. Missing or ambiguous cost-bearing observations leave primary cost
unknown. A content-only mismatch or fully observed invalid/capped answer remains
unsuccessful while retaining known positive attempt costs. The compatible adapter
may convert missing provider counters to zero; therefore this nonempty-prompt,
nonempty-answer experiment requires positive safe input and output counters.
Normalized session totals never repair absent primary usage.

SDK telemetry is after the compatible adapter and before OpenCode usage
normalization. It is not raw provider HTTP/SSE, and actual HTTP request count
remains unavailable. Native retries count; outer aggregate spans are not added
again. No native overhead is subtracted. Agent grading must record named reviewers,
answer evidence and the original criteria; it is not human grading or a formal
GitHub approval.

The integrated suite passed 36 tests before the final integration-notification
delta; its two affected tests and typecheck then passed on the final files.
Exact-SHA CI subsequently passed the full 36-test focused suite with no failures,
skips or cancellations. Six targeted mutations across
three new receipts demonstrate rejection of discarded accounting, missing stream
readiness, wrong retry order, unrecognized metadata, premature transport closure
and admitted connection changes; every source was restored exactly. Earlier P2
and usage-counter mutation receipts remain historical.

Dr. House and Leslie Lamport independently reviewed the final code and controls;
[their joint record](HOUSE-LAMPORT-REVIEW.md) records the evidence audit separately.
W1/W3 remain experimental, W2 remains HOLD, and competitive differentiation is
unverified. No real utility pass, promotion, merge or publication follows from
this instrumentation correction.
