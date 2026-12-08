# Generic non-TTY GH capture — qualification and delivery record

**Final disposition (8 December 2026):** [PR #233](https://github.com/gustavomhss/HuGR-Lean/pull/233) merged into `delivery/github-ready` at [`cc42120a`](https://github.com/gustavomhss/HuGR-Lean/commit/cc42120a70ebc10bef18dc338c14f87ce8aa5b0a). The route is integrated but not present in published v0.7.0. Earlier candidate statements below are historical snapshots, not pending delivery work. Final qualification and merge identities are recorded at the end.

Owner direction: use Linux GitHub Actions as the execution and validation
environment. Reuse the existing generic process wrapper and relay; no host
identity, tool hooks, command rewriting, provider proxy, permission workaround,
or extra model call.

This isolated candidate composes the existing GH report/recovery function with
the explicitly selected existing generic shell entry (`hugr-lean-shell` or
the `SHELL` entry inherited after `hugr-lean launch`). It deliberately does not
enable the ordinary non-TTY producer shim or PATH shell aliases. Linux native
Bash, literal non-login `-c`, null stdin, distinct captured output sockets and
absence of startup overrides are refusal checks, not evidence of consumer
identity. The caller must explicitly select the existing generic capture entry;
ordinary POSIX pipes, including outer collector pipelines, stay native. The original shell arguments and selected executable remain unchanged.

Reuse the generic relay's independent drain, preserve stderr/failure fallback,
bound the document to the existing 16 MiB/2s idle/12s reduction policy, require
successful EOF and verify the existing exact receipt before replacement. Keep
the control channel open through asynchronous recovery and cancel on parent
disconnect or interruption. Other profile limits stay unchanged.

## Original prospective evidence plan (historical)

Run exact-head Linux CI against the installed tarball. A deterministic synthetic
matrix corpus exceeds the generic 4 MiB limit. Require one unchanged native argv
and byte-exact recall, intact error markers, separate streams and status.
Exercise internal pipelines, fd duplication, redirections, compounds, startup
overrides, input pipes, stderr, nonzero exit, malformed UTF-8, oversize, idle,
failed storage and wrapper death. Retain bounded metrics and digests.

First candidate `1f14f5d`, [run 48054247846](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48054247846), compacted 5,823,771 synthetic bytes to 6,931 with exact recall, but also incorrectly compacted an explicit collector's outer FIFO pipeline. Its immutable [artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48054247846/artifacts/16164686930) remains negative evidence. The next candidate narrows the already explicitly selected entry to socket capture and requires native preservation for that outer FIFO regression. This does not establish arbitrary socket consumer authority.

The genuine-source gate uses pinned gh 2.79.0 and jq matrix run 46908238911 attempt 1, comparing a separately captured pinned native baseline to the recalled bytes and observing the exact executable/argv in the compact invocation. It measures o200k_base tokens separately from bytes. No raw logs, syscall traces or credentials are uploaded. A green focused CI does not authorize arbitrary pipe/host admission, universal agent support, publication or merge. The current delivery #231 and
concurrent release candidate #232 stay untouched. Any proposed production
promotion needs independent review of the actual capture ownership contract,
adversarial signal/lifetime and storage failure qualification, complete Linux
CI and genuine GH source evidence. No new branch-level result may overwrite
the historical negative evidence.

## Recorded second-candidate result

Exact commit `9a93257a5fa6f73ab3fa5c480be182c4ff13cc4b`,
[Linux CI 48055008255](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48055008255)
completed successfully. [Artifact 16165398042](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48055008255/artifacts/16165398042)
is 2,136 bytes; GitHub-advertised SHA-256
`49bd3a15f61b8d7de942803c3ab4b970c8343ae2d3bc3f8d7ba8ee84e31ed8c5`.
This record uses the completed job receipt and artifact metadata; it does not
claim independent re-download of the ZIP.

- Synthetic corpus: 5,823,771 -> 6,931 bytes, exact recall in both explicit
  generic shell and process-launch shell capture. Ordinary outer FIFO pipeline
  and PATH-alias controls preserve native bytes.
- Genuine pinned jqlang/jq run 46908238911, attempt 1: 5,079,086 -> 8,629 bytes;
  native baseline and recalled bytes both match
  `fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9`.
  One successful real gh executable invocation with the original argv was
  independently observed. All 38 rendered source rows in 26 excerpts passed
  the independent rendering oracle. 2,034,193 -> 3,291 local o200k_base output
  tokens (99.8382% reduction). This is first-view output, not model usage,
  end-to-end latency, or a complete agent session.
- The installed candidate, focused controls, typecheck, structure and build
  passed. Full deterministic integration (including the retained research
  partition, PTY/process checks, package smoke and preservation mutation probes)
  is now required on this branch's exact next head, alongside the focused
  candidate and genuine source workflow.

The route remains explicitly selected generic socket capture, not ordinary
non-TTY gh shim support. Prior negative evidence remains binding. No release,
merge, or general consumer-admission claim is authorized.

### Additional lifetime controls

The exact candidate workflow now compares native and wrapped successful signal
handlers (SIGINT, SIGTERM, SIGHUP, SIGQUIT), a descendant that keeps its stdout
open beyond native exit, and real RawStore lock contention. It also interrupts
the wrapper after the producer PID has been reaped while the ambiguous existing
lock prevents verified save/readback, including SIGKILL. The test requires
native bytes, unchanged argv, one producer, exact signal/status and retention of
the ambiguous lock. No modification of the installed package is used for these
controls; passing results must come from the new exact-head CI.

### Global activation follow-up

The ordinary `gh` producer shim must remain native outside its previously
qualified foreground terminal path; neither a PATH alias nor a consumer socket
is sufficient authority. The existing `hugr-lean on` path advertises a
configured generic shell entry, but the earlier candidate only exercised the
explicit collector and the `launch`-inherited shell. The follow-up passes that
already selected configured shell to the same admission/recovery path, using
the existing native preserving bootstrap, active state, and Bash/socket/
literal-command checks. It introduces no installation option, host hook, or
per-agent behavior.

The installed test must obtain the configured shell through ordinary startup
after one activation, verify compact delivery and exact recall, retain native
bytes for internal/outer pipes, file redirection, direct producer and PATH
aliases, and retain native behavior in both existing and new callers after
`off`. A second genuine-source run tests the generated global shell entry with
the pinned native GitHub CLI, the same independently observed one-exec argv,
source hash, exact recall, independent render oracle, and local token measure.
These are prospective gates, not claims about the current delivery. An
unavailable preserving bootstrap or a caller that does not select this
configured shell remains outside the new candidate scope.

The first global-entry candidate `b63168367b59d4c805cba1668882b9bf10bb7bf7`
failed the new installed test ([run 48059433474](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48059433474)):
the configured shell returned all 5,823,771 bytes rather than the compact
view. The genuine global-source test was therefore not run. No success is
transferred from the earlier explicit route. The next fixture records the
runner's inherited descriptor numbers and uses the existing global-shell
test suite's ordinary-descriptor setup, without changing the production
preserving preflight. A deliberate fd142 control must still return all
native bytes; both actual source routes use controlled descriptors.

### Fixture correction and independent observation

Run [48059854264](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48059854264) failed the same global-entry gate at 5,823,771 bytes. Source inspection found that the previous fixture generated `/proc/$/fd` instead of `/proc/$$/fd`, so the cleanup and initial descriptor inventory did not establish their asserted boundary. This is a test defect, not yet the proven cause of the production decline. Fix the literal, assert the actual remaining descriptor inventory, and retain sanitized execve route diagnostics even if the compact assertion fails. Compare traced and untraced installed calls. No production changes or relaxation of inherited-descriptor checks.

## Qualified global-entry snapshot

Exact tested source `0c09c33216382e5f014f7c93d4d5ed04f58f32fd`:
[focused Linux run 48061666694](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48061666694)
and [full deterministic run 48061666751](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48061666751)
both concluded success. This is a new qualification of the explicitly selected
generic shell, not a reclassification of the ordinary Codex direct negatives.

- The actual CI inherited descriptors were 0, 1, 142, 145, 2. The corrected
  fixture measured only 0, 1, 2 after setup. The traced and untraced configured
  entry after one activation both produced 6,931 bytes from 5,823,771 synthetic
  bytes and recalled the exact original. Deliberate fd142, native producer
  shim, ordinary PATH alias, internal and outer FIFO pipes, and redirection
  retained native output. Existing and new callers after `off` retained the
  original. All 49 installed scenarios passed, including 4 compact calls.
- Genuine jq run 46908238911 attempt 1: 5,079,086 native bytes -> 8,629 bytes
  in each generic entry. Original/recall SHA-256:
  `fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9`.
  Each call observed one native gh execution with unchanged argv; 38 rows in
  26 excerpts verified by the independent source oracle. o200k_base
  2,034,193 native output tokens -> 3,295 (explicit shell) or 3,293 (global
  shell), 99.84% rounded reduction. No complete-session or model accuracy
  measurement.
- Full general suite: 3,002 tests, 2,998 passed, 0 failed, 4 skips.
  Research partition and 19 preservation mutations (original sources
  restored) also passed, as did installed PTY/session/handler checks.
- [Focused evidence artifact 16167103304](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48061666694/artifacts/16167103304),
  3,562 bytes, advertised digest
  `9460a25784fa364d7deec38ea0492bd06405ce296b8b926c4b253c15ab36cec5`;
  [deterministic artifact 16168494056](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48061666751/artifacts/16168494056),
  and [research artifact 16166799628](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48061666751/artifacts/16166799628).
  Counts and results are read from completed CI logs; artifact identities are
  GitHub metadata, not an independently verified download.

The failed intermediate fixture `c1655b4` is retained in
[48061601077](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48061601077);
its independent ordinary-descriptor check observed the two extra inherited
descriptors. The exact next head corrected the Bash PID expansion without
relaxing the native bootstrap.

## Review and release boundary

The evidence supports the bounded generic capture contract only. Global
activation automatically advertises a managed shell to callers that honor
`SHELL`; it does not alter the ordinary non-TTY `gh` shim or all consumers.
Arbitrary consumers on sockets are not authenticated or inferred. A caller
requiring raw bytes can use the unmanaged native shell or turn global capture
off. No additional integration or permission changes are involved. Existing
foreground evidence remains historical, and no new agent/model claim is made.
The final documentation-aligned tree passed all three CI gates. The product owner explicitly authorized the implementing session to merge this one PR without a separate lead review; this exception is [recorded in the PR](https://github.com/gustavomhss/HuGR-Lean/pull/233#issuecomment-7519443123) and does not change repository review policy. Release #232 has its own separate gate.

## Final integrated identity and qualification

| Record | Identity / result |
| --- | --- |
| Exact qualified head | `1b7fbb0e83cbdc049e5fc37c3d40f2113582809d` |
| Tested tree | `654f95c5485c50efcea9e3bbf13c226548000594` |
| Delivery merge | [cc42120a70ebc10bef18dc338c14f87ce8aa5b0a](https://github.com/gustavomhss/HuGR-Lean/commit/cc42120a70ebc10bef18dc338c14f87ce8aa5b0a); identical tree, verified after merge |
| General, research and preservation gates | [48067326147](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48067326147): 2,998 passed, 0 failed, 4 skips; 78/78 retained research; 19/19 original mutations killed and restored |
| Installed capture and real-source gates | [48067326186](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48067326186): 49/49 controls, 2/2 additional mutations killed and restored; both real-source routes exact recovery |
| Documentation and skill gate | [48067340017](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48067340017): 55 documents, 788 links, 13/13 tests |
| Exact qualified package | 420,403-byte tarball; SHA-256 `f0d44fb40949af25dc88a65ab3c376d1f27dfa0a7e590afe9dcdfabe76205487` from matching package receipts; development version 0.7.0, not the published artifact |

Final pinned real jq source: 5,079,086 native bytes to 8,629 compact bytes
for both routes. Original/recovered SHA-256 remains
`fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9`.
One observed native invocation per route; 38 verified source rows, 26 excerpts.
Local o200k_base output tokens: 2,034,193 to 3,291 (explicit shell) or 3,290
(global shell), 99.84% rounded. This is not provider usage, a universal rate,
or a model-answer measurement.

Final evidence archives: [focused 16171305490](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48067326186/artifacts/16171305490), [deterministic 16172035509](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48067326147/artifacts/16172035509), and [research 16170931320](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48067326147/artifacts/16170931320). See the [handoff](https://github.com/gustavomhss/HuGR-Lean/pull/233#issuecomment-7518784329) and [campaign closeout](https://github.com/gustavomhss/HuGR-Lean/pull/233#issuecomment-7519518746) for hashes and branch disposition. Historical failures above remain part of the record. No tag or publication followed the merge.
