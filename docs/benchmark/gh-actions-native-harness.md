# Native harness follow-up

This follow-up keeps the production implementation from candidate
`492294706b5bde7ec7f031d4bf1a41c4c03a09c0`. Its purpose is to qualify a native
interactive terminal route and strengthen the unsupported-session boundary.
The [draft PR](https://github.com/gustavomhss/HuGR-Lean/pull/193) and its exact-head
Actions receipts record execution outcomes. A prepared test is not a passing
compatibility claim.

## Routes remain distinct

| Route | Required behavior and evidence |
| --- | --- |
| Bash or Zsh foreground job with a persistent terminal session owner | Existing compact view, independent broker and verified byte-exact recall. |
| Command that is itself the terminal session leader | Native output, argv, status and descendant signals. No compact claim. |
| Ordinary pipe, redirection or captured stdout/stderr | Native bytes and process result. |
| Codex native interactive PTY | Open an ordinary interactive Bash using `exec_command` with `tty: true`, then send the unchanged `gh run view` command through native `write_stdin`. Require actual tool output and a later model answer before qualifying. |
| OpenCode native non-PTY `bash` tool | Existing native command/model-consumption proof. It remains a passthrough route. |

The interactive route uses the harness's existing tools and a normal persistent
shell. No shell-tool adapter, provider shim, command rewriting, harness identity
exception or weaker foreground check is added to HuGR-Lean. Opening the shell
and sending its command are separate native tool calls; this does not qualify a
single-call, session-leading `exec_command` invocation.

The selected inference model is
`nvidia/nemotron-3.5-super-vl:free`, through OpenRouter's standard Responses
API and the official Codex provider configuration, within the requested Nemotron
family. The previous Ultra attempt on `5e525f5` sent the command without its LF,
then polled the idle terminal; the trace observed no installed shim or native
`gh` launch. Trying a different model leaves the exact-command and later-answer
gates unchanged. It does not establish a terminal or product defect.

The proof requests `reasoning.effort=none` for this bounded evidence-reading task.
It uses the official top-level `model_supports_reasoning_summaries=true`,
`model_reasoning_effort="none"` and `model_reasoning_summary="none"` options.
The pinned [Codex request builder](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/core/src/client.rs)
otherwise supplies no effort for an unknown model's default metadata. The
[OpenRouter catalog](https://openrouter.ai/api/v1/models), checked on 2026-12-06,
lists Responses, tools, free prompt/completion pricing and non-mandatory reasoning
for Super VL. Its [model page](https://openrouter.ai/nvidia/nemotron-3.5-super-vl:free)
says reasoning can be disabled; its catalog does not enumerate accepted effort
levels. The [generic reasoning contract](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens)
describes `none` as disabling reasoning. Endpoint-specific acceptance of this
configuration remains an execution question. The receipt records the requested
setting; provider wire data is not captured.
The official `features.shell_snapshot=false` configuration prevents the harness
from restoring a parent shell environment after the tool environment policy has
filtered it. The proof checks complete private `execve` environments for the
model-opened Bash, installed shim and CLI, document broker, and native `gh`:
the provider variable and credential bytes must be absent, while the GitHub read
credential must remain exact. Only the checked roles, PIDs and Boolean results
are published. Raw logs, traces (including harness environment values) and
raw-store entries remain outside the artifact directory.

The model has a hard execution deadline of 720 seconds, recorded in the receipt.
A timeout remains failed and unqualified. Its bounded diagnosis reports only
elapsed time, harness exit status, live event counts and, when a fresh rollout
can be validated, native tool-call/result counts and compact heading/footer
counts. It publishes no prompts, arguments, terminal text or model answers.
Completed harness runs also retain these progress counts and a fixed proof-stage
label before strict transcript verification, so a parser failure is attributable.
Diagnostic inspection keeps the fresh rollout available for the actual proof;
only the normal proof cleanup or a verified timeout cleanup removes it.
Successful native launch counts also distinguish an absent activation or broker
from a conversation failure; these counts explicitly do not qualify support.
The prompt supplies the exact stdin command as a JSON string with an LF escape
and ends polling when the shell has returned without a compact receipt. Input
diagnostics publish fixed categories, including literal backslash-n input, while
the strict proof still requires the exact command bytes and native argv.

## Observe admission before attributing a native fallback

The completed `889abcc` attempt sent the command with its real LF and observed
one installed shim, one installed CLI and one exact native `gh` execution. It
observed no document broker or compact receipt. Those execution counts alone
do not identify which terminal admission condition declined the command.

The pinned [Codex Linux sandbox](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/linux-sandbox/src/bwrap.rs)
requests a new session and a PID namespace. In its
[vendored bubblewrap implementation](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/vendor/bubblewrap/bubblewrap.c),
the new session detaches the controlling terminal. Inherited descriptors can
still be TTYs with normal dimensions. This is a source-supported explanation
to test, not a runtime conclusion from the older receipt.

The private observer now requests strace's `--decode-pids=pidns` annotation and
decodes the existing admission command, `/bin/ps -o pgid=,tpgid=,stat= -p PID`,
before trace cleanup even if conversation verification fails. The
[strace PID translator](https://github.com/strace/strace/blob/v6.8/src/pidns.c)
prints a tracee PID and, when translated, its tracer-namespace PID. This avoids
treating a small PID inside the sandbox as the same process as a trace-file
suffix outside it. An absent or ambiguous translation cannot establish that
identity. Matching descriptor numbers is insufficient too: pinned
[Node/libuv stdio](https://github.com/nodejs/node/blob/v22.17.1/deps/uv/src/unix/process.c)
uses a socket pair whose endpoints can have different inode numbers.

The diagnostic publishes only validated numeric process fields, fixed status
categories and Boolean observations. It requires explicit process attribution
before identifying the installed foreground check; otherwise that attribution
remains unknown. The diagnostic is separate from compatibility qualification.
It never publishes raw process output, environments or arbitrary paths, and
does not change the model command, harness, sandbox or product admission checks.

## Why the session-owner experiment was rejected

A local experiment replaced a session-leading Node shim with a persistent Ruby
owner and delegated reduction to another Node worker. It passed 56 controlled
mechanics checks, including worker SIGKILL, signals, byte-exact recall and
startup faults. Those observations used an isolated runtime-path substitution
and were never qualification of an installed, byte-identical candidate.

An independent descendant-lifecycle test then rejected all four combinations
of a 50/400 ms delayed writer and default/ignored SIGHUP. When the original
session leader exits, native descendants receive SIGHUP. Keeping the replacement
owner alive changed that event. Default-HUP children consequently added 19 bytes
that were absent from native output; HUP-ignoring children kept the same bytes
but still lost the signal. Checking output and status alone would miss the
second defect.

The [bounded counterexample](../evidence/gh-actions-logs/native-harness-followup/session-leader-rejected.json)
records both streams' hashes, lengths, statuses, events and the runtime-path
substitutions. The experiment is excluded from the production branch. The
permanent session-boundary smoke instead requires native behavior, including
descendant SIGHUP, from the unchanged installed product.

## Local model access does not establish tool execution

The local Codex 0.107.0 probe reached Nemotron through OpenRouter after disabling
optional analytics through official configuration. Its attempted native tool
execution was blocked before the command started: the environment requires a
network proxy bridge, while an AF_UNIX listener is unavailable. The read-only
configuration directory also prevents initialization of later tested releases.
No protection, requirement, authentication file or home directory was changed.

The [pinned source comparison](../evidence/gh-actions-logs/native-harness-followup/local-runtime-compatibility.json)
found identical proxy-bridge code in official versions 0.107.0 through 0.117.0.
That investigation rules out attributing tool support to those local attempts;
it does not predict hosted behavior. Hosted execution uses an ordinary fresh
Linux runner, the pinned official harness and the exact installed PR candidate.

## Qualification gates

The hosted proof must identify the candidate SHA, complete installed package,
Codex binary and model; record one activation; observe the installed shim and
real `gh` with unchanged arguments; retain the bounded native tool view; and
observe a distinct subsequent model answer using the displayed evidence.
An independently observed original stream must match the printed receipt's
recall byte for byte. The ordinary pipe/redirection controls remain native.

For jq run `46908238911`, the model is asked to identify Windows failure evidence
and the corresponding observed Linux/macOS results without being given their
locations. `UNKNOWN STEP` remains the native label. The independent script
oracle verifies the displayed six-job comparison against that same invocation.
This is separate from the [earlier fresh-session readability measurement](gh-actions-matrix-readability.md),
and does not by itself establish a human or statistical speedup.

The final exact-head CI artifact and PR coverage table determine which gates
passed. A missing credential, blocked command, absent compact output, missing
model consumption or failed recall is reported as unqualified, never a pass.
