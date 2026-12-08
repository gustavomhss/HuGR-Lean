# Generic non-TTY GH capture — candidate, not an activated delivery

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

## Prospective evidence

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
