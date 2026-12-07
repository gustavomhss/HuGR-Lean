# Native backend follow-up after P12

## Result and decision

P12 remains **STOP with unknown actual provider usage and an unknown cause for
the backend SIGKILL**. This follow-up adds diagnostic evidence and prospective
instrumentation. It does not reopen P12, qualify the 32-workflow comparison, or
promote Kafka experiments into the default registry.

One local synthetic baseline ran on 7 December 2026 at approximately
00:33:31–00:33:44 UTC, using the unmodified historical observer. It delivered the
23,712-byte first prompt, recovered one SDK attempt and the exact synthetic
answer, and shut the backend down normally. The overall observation was **FAIL**:
the event parser rejected `project.directories.updated`. The complete attempt
reported synthetic usage 42 + 7 = 49 and cost 0, but the qualified total remained
null because the observation barrier was incomplete. These synthetic numbers are
not Nemotron performance, OpenRouter billing, or P12 usage.

The baseline cwd was empty but nested inside the checkout. Its native project ID
therefore differed from the `global` project recorded by P12 and the prior
qualification. The event carried that same repository project ID. The new
preparation corrects this difference by creating a fresh runtime directly under
`/tmp`, rejecting Git ancestors and verifying the native session's actual project
ID. The historical parser remains unchanged and unknown events remain errors.

## Evidence that remains separate

| Evidence | What it supports | What it does not establish |
| --- | --- | --- |
| P12 original receipts | Premature local backend loss, worker SIGKILL, socket reset, incomplete observation | Signal sender, delivery time, OOM, provider acceptance, actual usage |
| Source audit | Neither instrumented supervisor SIGKILL path matches P12's complete receipt; an SSE failure can trigger a later JS SIGTERM request | Which actor originally killed the backend |
| Local baseline | One exact synthetic delivery and response; normal backend cleanup; strict event rejection | A successful qualification or reproduction of P12's cause |
| Resource snapshots | Visible process memory and unavailable cgroup/PSI counters in the sampled executor | An effective container memory limit or historical OOM attribution |
| Prospective instrumented observer | Separate metadata for the first JS stop request, without overwriting native results | A receipt of external signal delivery or a fix for P12's unknown cause |

The source audit and project-event audit are retained in [audits](audits).
The [baseline report](results/baseline-20261207/README.md) describes all scope
differences, measured resources, exclusions and original hashes. Independent
review reproduced its analyzer result without executing a native host.

## Baseline source and receipt preservation

The original [receipts.zip](results/baseline-20261207/receipts.zip) contains 51
byte-exact receipts and logs. Its SHA-256 is
`f9ed932d016bf75916b4079811cc4b01fb0618a92301f296a6e14705aa80ef94`.
The original report SHA-256 is
`66d9a25ecd3c78195567336a8c4ce3f15f51507503f33340df2d66a7854b8a08`.
The full index records 3,708 files; reproducible dependencies, fresh runtime data
and temporary files are explicitly excluded from the receipt ZIP.

The local source commit was
`468dcaacf9ad843f865cf69501f89dff78d8478c`, tree
`4ef0c7d3d28b5118ac61fc30e24cb5c8a56652ae`, based on delivered
`80c272530e37173669b3d5192e2d7b6d383e447d`. The separate
[baseline-source.zip](results/baseline-20261207/baseline-source.zip) retains all
ten source/preparation additions and the exact Git commit object. Its SHA-256 is
`7eeeef47020ab49b846f09f3a7df198f4757013c1c2dfc3eb4f510169234d695`.
The [source manifest](results/baseline-20261207/baseline-source-manifest.json)
records each blob and byte hash. Reproducing the source does not depend on that
local commit ID being published with the same GitHub commit metadata. Later
runtime preparation changes do not replace these original source bytes.

## Prospective changes

The additive `native-stop-diagnostic/process.mjs` keeps a `stopRequest` object
separate from the original Python worker and supervisor receipts. It records the
first fixed reason, UTC and monotonic time, supervisor PID, whether its exit had
already been observed, requested signal, `kill()` return and sanitized error
code. Unknown caller reasons become `abort-signal`; arbitrary content is not
serialized. A `kill()` return is not treated as proof of signal reception.

The additive observer uses fixed reasons for its own abort paths and directly
reuses the historical cleanup bounds, acceptance predicates and shutdown order.
It has no hook that makes a forced or incomplete observation acceptable. The
original observer, parser, evidence analyzer and Python supervisor are unchanged.

Seven process/SSE regressions passed, including a synchronized secondary stop
after worker death, preservation of the original SIGKILL, premature exit 0,
unknown-reason sanitization and fetch abort reasons. A preservation mutation
that erased the original worker signal was rejected; the file was restored
byte for byte and the tests passed again. Three additional Python guard tests
reject Git-scoped runtimes and prove independence from an ambient `TMPDIR`.

The fresh runtime records its device/inode, lives outside the checkout, and owns
the native cwd, config, data, cache, state, test-home and temporary directories.
The launcher forwards only fixed safe environment keys and a synthetic local
key. The native children and local controller use a private network namespace
containing loopback only. The default local profile creates a user namespace;
the explicit hosted-CI profile preserves it and drops the short administrative
bootstrap back to the original nonzero runner IDs before executing the fixture.
All capability sets and supplementary groups are empty and `NoNewPrivs` is 1.
The actual profile and identities are retained and independently checked.
No real provider route is enabled by this driver, and no new external campaign
is authorized by a successful local test.

## Required Linux qualification

The dedicated workflow binds candidate, checkout and workflow SHA, requires
ancestry from the delivered P12 closure, and permits only additions relative to
that base. Production source, package metadata, lockfile and native dependency
specification must retain their original Git identities.

Its single synthetic workflow must satisfy the unmodified historical
observation gates, exact answer and SDK accounting, `projectID:"global"`, complete
owned cleanup and valid resource/process captures. The independent result checker
also requires the real prospective observer's `owned-backend-close` stop request,
compares helper hashes, and checks the original worker/supervisor outcomes.
The original failed baseline cannot satisfy these gates.

The PR records the exact-candidate Linux run, independent final review and merge
verification. Passing that gate supports this diagnostic path only. A future
external campaign still requires its own prospective scope, source identity,
budget and authorization; P10 HOLD, P11 STOP and P12 STOP remain intact.

## Preserved CI preparation failure

[CI run 47725011664](results/ci-preparation-47725011664/README.md), on candidate
`2c135bfdb4f8f9ac19f48f37b9052c692f495ad8`, passed structure, typecheck, build,
15 TypeScript regressions, three Python guard tests, and input/runtime verification.
It stopped at `unshare: write failed /proc/self/uid_map: Operation not permitted`.
The only fixture outputs were launch intention and fresh runtime preparation;
no controller, native client or model request started. The result checker
correctly rejected the absent report. The exact 26-member GitHub artifact is
retained with its manifest, SHA-256 and job metadata.

The prospective CI profile uses the hosted runner's documented administrative
capability for a network-only bootstrap, then removes that authority before the
fixture. It never repeats the denied UID mapping, changes host security policy,
or falls back to the host network. This is an explicit change in preparation,
not evidence about P12's original SIGKILL and not a successful qualification
until its own exact-candidate CI and independent result checks pass.
