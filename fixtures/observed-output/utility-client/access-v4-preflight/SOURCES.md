# Protocol 4 ordinary Big Pickle access preflight — blocked

After successful exact-SHA CI on 434653ed9cb47e69fd2fbac1f64bfd3525fa89cb and
independent review, the root executed one ordinary availability preflight through
the unchanged native client and shared frozen observer. The existing bundle
manifest is 42b943bb3fdef83d931710e70db4de833225d114494a6312c0bd06ef0dabf003.
No new bundle, provider, model, endpoint, runner or access identity was selected.
There was no login or operator retry. The synthetic question is outside the
34-session corpus; the common system instruction stayed unchanged.

The separate preflight entrypoint is a preserved execution receipt, not a new
production command or a claim that this later file was part of the source CI.
Lamport reviewed its exact hash before execution. It imports the already tested
observer from the frozen bundle, validates every file and the same native setup,
then invokes observeNativeSession once. HOME, the native data directory and
existing access identity remain inherited. Its four read-only setup checks
(version, model metadata, effective configuration and agent) all passed.

The service reported free_usage_limit in the SDK exception channel. The native
stream also announced session.status/retry attempt 1 with free_tier_limit.
Only one doStream attempt and its outer span were observed, both failed; the
observer aborted before retry resumption. This is not a claim that no retry event
occurred, nor that the underlying provider made exactly one HTTP request.
The actual provider HTTP request count stays unknown.

The owned backend ran for about 17 seconds of observation. CLI and backend were
terminated by requested SIGTERM, without timeout, force or truncation. Literal
CLI stdout and stderr are both 0 B. The native SSE has 10,904 bytes / 62 events.
The access abort ended that stream before cleanup intent, so AbortError remains
expected:false. No export or completion barrier was reached. The SDK counters
are absent; primary cost remains null, not zero. Secondary reconciliation errors
in the report reflect this intentionally incomplete evidence, not a completed
answer that can be graded. No further provider invocation followed the block.

The archive preserves all 25 emitted files, including the exact entrypoint,
prompt, frozen manifest, requested config, model metadata, four setup receipts,
native streams, SDK spans, cleanup receipts, report and evidence manifest.
The adjacent report, entrypoint, prompt and evidence manifest are byte-exact
readable copies. Runtime directories and inherited environment are not included.
The deterministic archive uses sorted regular paths with zero timestamps and
owners. All file bytes and hashes match the originals.

Result: zero real corpus trials and no semantic grades. W1/W3 remain experimental;
W2 and competitive differentiation remain held/unverified. Successful fixture CI
and complete instrumentation do not override a real access block or authorize
promotion, merge or publication.
