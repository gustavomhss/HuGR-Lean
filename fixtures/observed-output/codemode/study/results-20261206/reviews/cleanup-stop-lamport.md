# Protocol 9 native cleanup stop: independent narrow review

Date: 2026-12-06.

Reviewer: Lamport independent adversarial review agent.

Decision: **the frozen hard-stop rule was triggered; do not resume or retry
this matrix.** The demonstrated failure is forced shutdown of the owned native
backend after its fixed grace period. These receipts do not establish why
normal native shutdown failed.

## Scope

Only the six authorized files under
`/tmp/l99-codemode-study-run-metadata-20261206/multihop-case-4-no-gain-codemode-1-final/`
were read: `backend-process.json`, `process.json`,
`native-events-status.json`, `telemetry-status.json`, `backend.stdout` and
`backend.stderr`. The review also read the frozen protocol and unchanged
observer/study cleanup checks from `/tmp/l99-codemode-study-prepared-3`.

No result, session, raw event stream, SDK span, final answer or cost artifact
was consulted. No credential access, model call, test, probe, process action,
repair or resubmission was performed. The root's separate observations about
current PID absence and credential cleanup were not independently rechecked
by this deliberately restricted review.

## Observed facts

- The attached CLI, PID 958, exited with code 0, no signal, no timeout,
  no truncation and no forced termination.
- The backend, PID 943, records `cleanupRequested: true`, a fixed
  `shutdownGraceMilliseconds: 5000`, `forced: true`, `exitCode: null` and
  terminal signal `SIGKILL`. Its receipt reports neither execution timeout
  nor truncation.
- Termination was requested at `2026-12-06T17:28:16.383Z`. The observer's
  unchanged `kill()` implementation first requests SIGTERM and, if its close
  receipt has not arrived, requests SIGKILL after the configured grace.
- `forceRequestedAt` is `2026-12-06T17:28:21.384Z`, 5,001 milliseconds after
  the initial termination request. The backend close receipt is timestamped
  `2026-12-06T17:28:21.410Z`.
- `evidenceReadyAt` is present and equals the initial termination-request
  timestamp. The SSE stream records an intentional close, then a socket
  termination with `frameComplete: true`, `afterIntentionalClose: true`,
  `expected: false`, zero reconnects and a cleanup qualification error.
- The telemetry status has empty `errors` and `accessBlocks` arrays. Backend
  stdout contains only its startup warning and loopback listening address;
  backend stderr is empty. They supply no internal diagnosis of the shutdown
  failure.

The SSE error text mentions the combined requirement of complete framing and
normal owned-backend cleanup. Because `frameComplete` is explicitly true, it
must not be reported as evidence of a truncated SSE frame. The missing
qualification here is the normal cleanup receipt: the backend was forcibly
killed. Likewise, empty telemetry error/access-block arrays must not be
reinterpreted as a proof that all possible late accounting evidence survived.

## Why the stop is required

The frozen protocol explicitly says, at lines 49-52, to retain every slot,
record unattempted stages after a stop and **not resume an interrupted matrix**
or discard failed workflows. Lines 193-197 require stopping the remaining
matrix on forced or unproved cleanup. The separately stated prohibition on
operator retry also remains in effect.

The unchanged observer retains its receivers until the backend closes,
records the backend receipt and then reanalyzes the final evidence. Its
`forced` flag adds the cleanup fault. `observationStatus` additionally
requires a nonforced backend exit and an expected native-stream termination;
the frozen study sets its persistent `blocked` state when that qualification
fails. CLI exit 0 and a complete SSE frame do not satisfy these additional
lifecycle requirements.

This is an evidence-supported lifecycle failure under the prespecified rule,
not a demonstrated provider access block, generated-code failure or official
Code Mode executor failure. The backend is OpenCode's native server. The
underlying reason it did not complete normal supervised shutdown inside the
grace remains **unknown** from the allowed files. The review does not assert
actual lost tokens, missing SDK attempts or successful full accounting.
Known evidence must remain retained under the existing accounting rules;
unqualified or unattempted observations must not be converted into successful
or zero-cost results.

## Evidence bindings

| Authorized file | SHA-256 |
| --- | --- |
| `backend-process.json` | `c04b85e6bd532396ffb1b77eeec9109341ae453d394b7b52f6cb2e0cd94b8419` |
| `process.json` | `42df410990fa833a6adf04cd7ae0ec81dcee2b3646ae52845cb5bd0e25a9960a` |
| `native-events-status.json` | `d61e24d8c0ce2caa14860e72ae2d403034de8fbf7666607c6d15da2cb6abffe2` |
| `telemetry-status.json` | `2630f4c82e0625599c3e93de65bb01b89c84b94b6151f5ed539232bf163cb5f1` |
| `backend.stdout` | `ca384972cf88c2dd5c3e1b102843584eedf0d819bf3369bd1415a86d91dc166d` |
| `backend.stderr` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |

Frozen main protocol SHA-256:
`0151b7ac86fb32d3114a5148c3583bae1eaa8a13e112b1f5f3d3f8b3c842bd9d`.

Frozen native observer SHA-256:
`d63e307a0b6b93e330e35337f34bf7a18bf6f7a9d247cff0534cefdb10fdf68f`.

Frozen study harness SHA-256:
`217d632d272a90611e78cd89e3bf5b65b230cc0a38b6aafd2ac4694f63ad4a2a`.

No change to the grace, observation acceptance, stop rule or historical verdict
is recommended. Preserve the stopped run and proceed only with the separately
authorized read-only accounting and independent grading work.
