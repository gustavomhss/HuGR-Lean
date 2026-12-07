# Native harness follow-up

This follow-up began with the production implementation from candidate
`492294706b5bde7ec7f031d4bf1a41c4c03a09c0`. Later candidates changed failure
evidence selection and native-exit acknowledgement, so that historical candidate
does not identify the current package. The purpose is to qualify native terminal
routes and strengthen the unsupported-session boundary.
The [draft PR](https://github.com/gustavomhss/HuGR-Lean/pull/193) and its exact-head
Actions receipts record execution outcomes. A prepared test is not a passing
compatibility claim.

The [qualification contract](gh-actions-qualification.md) separates complete
compact/model-consumption proof from a verified native write boundary. The
historical outcomes below stay attached to their original source SHA. In
particular, a green compatibility check for native fallback does not qualify
compact Codex support or establish that its model received the entire log.

## Routes remain distinct

| Route | Required behavior and evidence |
| --- | --- |
| Bash or Zsh foreground job with a persistent terminal session owner | Existing compact view, independent broker and verified byte-exact recall. |
| Command that is itself the terminal session leader | Native output, argv, status and descendant signals. No compact claim. |
| Ordinary pipe, redirection or captured stdout/stderr | Native bytes and process result. |
| Codex native interactive PTY | Open an ordinary interactive Bash using `exec_command` with `tty: true`, then send the unchanged `gh run view` command through native `write_stdin`. Require actual tool output and a later model answer before qualifying. |
| OpenCode native non-PTY `bash` tool | Existing native command/model-consumption proof. It remains a passthrough route. |
| OpenHands CLI native `terminal` tool | Separate proof using its normal LocalWorkspace and automatically selected tmux terminal. Require the literal provider command, native observation, subsequent inference, installed process chain and exact recall. |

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

The subsequent [7a60442 run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47710533202)
passed all 2,287 acceptance tests. Its separate Codex attempt sent one
LF-terminated command and 63 empty polls, then exceeded the 720-second model
deadline. The full private trace exceeded the admission decoder's 512 MiB
limit, so that attempt still establishes no installed admission conclusion.
The observer now scopes unrelated harness IO out after capture while preserving
all lifecycle records and complete installed CLI, probe, broker and producer
process files. Incomplete selected IO remains unqualified.

The [ab28b98 run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47714872253)
passed all **2,320 acceptance tests**; its separate compact-harness jobs failed.
Codex's installed-chain diagnostic now observed `foreground_group_mismatch`:
the namespace-local process group was 1, the terminal group was -1, and the
corresponding `/proc` record had tty number 0. Explicit namespace birth mappings
and the exact installed dash handoff bound that observation to the installed
CLI. One shim, one installed CLI and one exact native `gh` ran; no document
broker ran. The model transcript was rejected because the native tool truncated
its original output. This qualifies the reported admission limitation in that
configuration, not compact support or all Codex configurations. The retained
artifact contains bounded facts, not the private trace for independent replay.

The pinned [Codex Linux sandbox](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/linux-sandbox/src/bwrap.rs)
requests a new session and a PID namespace. In its
[vendored bubblewrap implementation](https://github.com/openai/codex/blob/b630ce9a4e754d35a1f33e4366ba638d18626142/codex-rs/vendor/bubblewrap/bubblewrap.c),
the new session detaches the controlling terminal. Inherited descriptors can
still be TTYs with normal dimensions. That source behavior is consistent with
the observed foreground-group failure above; the older receipts alone did not
establish that runtime fact.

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

## Separate ordinary OpenHands terminal proof

The native test uses the unmodified
[OpenHands CLI 1.16.0 release](https://github.com/OpenHands/OpenHands-CLI/releases/tag/1.16.0),
source `2963442dacc7cea44e39b7c4e73724295c853465`, with SDK/tools 1.21.0 at
`4110929b788604d50d83ec693bc445ef8e0a3d38`. Both projects use the MIT license.
The current installer follows the pinned CLI's
[ordinary uv/Python installation](https://github.com/OpenHands/OpenHands-CLI/blob/2963442dacc7cea44e39b7c4e73724295c853465/README.md),
with the CLI version constrained to 1.16.0. The console entrypoint remains
`openhands_cli.entrypoint:main`; the native invocation is still the direct
console script with `--headless --json -t` and the unchanged task.

The workflow pins Python and uv, verifies official PyPI wheel hashes and
installed distribution records, and records the resolved dependency versions.
The libtmux and LiteLLM versions used to inspect the native protocol are pinned
from the release lock. The ordinary tool install does not consume that entire
repository lock, and provenance records that distinction. The driver keeps the
initial installation-manifest digest in memory and verifies the console,
interpreter and tool environment again after the native proof. This installer
does not change OpenHands tools, product bytes or provider behavior.

The earlier frozen-binary attempts remain separate observations. Their official
Linux x86-64 binary SHA-256 was
`cb04ee2da91c698733d5201c55cbc08d81dccc9d64b666275abf68a4e0c590e3`.

After the same one-time Lean activation, the ordinary headless CLI receives a
task asking its native `terminal` tool to run the literal jq command once, with
the supported 180-second timeout. When tmux is installed, the
[native terminal executor](https://github.com/OpenHands/software-agent-sdk/blob/4110929b788604d50d83ec693bc445ef8e0a3d38/openhands-tools/openhands/tools/terminal/impl.py)
selects its persistent tmux pool. This is the harness's normal LocalWorkspace
configuration. It is a separate route from Codex's sandbox, whose configuration
and admission requirements remain unchanged.

The first hosted OpenHands attempt at `ab28b98` exited zero after 569,105.5 ms,
but failed at the native-evidence file inventory: the verifier requires 4–100
events and 2–40 completion records. The old diagnostic did not retain counts
after a parsing failure, so that receipt cannot distinguish missing files from
excess files. It observed one shim, one exact native `gh`, two installed CLI
launches and no document broker. Those counts do not identify the backend or
the admission condition. A zero CLI exit also does not establish a successful
inference: the pinned headless runner can report a conversation error and then
exit normally.

The progress observer now retains bounded inventory counts and a fixed failure
stage even when private record parsing fails. Standard-descriptor ioctl facts
are captured privately for admission diagnostics. These observations leave the
literal model command, native terminal, strict evidence bounds and production
foreground checks unchanged. No compact OpenHands coverage is claimed until
the complete hosted proof passes.

The [4b21de2 diagnostic run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47717813102)
passed all 2,328 acceptance tests. OpenHands recorded 72 events and 35 successful
completion records: one exact terminal command and 34 other terminal commands,
with no compact heading or recovery footer. Its exact installed foreground
check passed: bound PGID and terminal group were both 3777, with a consistent
non-session-leader `/proc` record. Two internal `tmux -V` executions had
attributable nonzero exits; no expected tmux sessions or windows appeared.
Their environments had nonempty `LD_LIBRARY_PATH` and absent
`LD_LIBRARY_PATH_ORIG`. The source's automatic fallback behavior is consistent
with these observations, but no specific loader error or zero dimensions was
proved. Strict transcript verification stopped at the combined workspace/
completion-state check. The new receipt records those state predicates as
separate booleans before that check. No strict qualification gate is relaxed.

The same Nemotron model uses OpenRouter's standard Chat Completions endpoint
through normal native agent settings. The provider credential is loaded from
owner-only settings on the ephemeral runner and is absent from the launched
tool environment. The owned settings file is removed on normal completion and
on failed startup. The observation checks the actual native process environments;
configuration alone does not establish containment. Private settings, native
conversation state, completion logs, syscall traces and recovery entries are
disjoint from published artifacts.

Native completion logging provides the provider-generated tool arguments and
the next inference's input messages. The proof joins them to the
[native action and observation events](https://github.com/OpenHands/software-agent-sdk/tree/4110929b788604d50d83ec693bc445ef8e0a3d38/openhands-sdk/openhands/sdk/event/llm_convertible)
using response, tool-call and action IDs. The literal command must already be
correct before native argument normalization. A later real inference must
consume the exact native tool result and answer the six-job evidence question.
Additional commands, clipped output, replayed receipts, missing records and
unrelated responses fail the proof. The final display newline removed by the
native terminal is restored only for display parsing; raw recovery comparisons
use the independent broker byte stream.

The [955ecf5 Python-installation run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47719956422)
passed official wheel/install verification and observed one exact terminal
command, one compact heading and recovery footer, and two successful native
completion records in 20,130.2 ms. Its six events remained within proof bounds.
The ordinary tmux backend created one session and window; the installed
foreground guard passed, and one independent broker and native `gh` ran.
Strict verification stopped at `native task includes additional instructions`.
That initial gate required empty native task extensions and skill names, and an
absent response ID; its receipt does not distinguish the failing predicate.
It stopped before checking subsequent provider input. These counts are not complete native
model-consumption or recovery qualification. The retained ZIP is 6,478 bytes,
SHA-256 `7ce5fd77687e85b17e72337090d68a60e7d63491d11f53e9c9f3bbf03d410e45`.

The native-context proof follows the pinned SDK's
[MessageEvent conversion](https://github.com/OpenHands/software-agent-sdk/blob/4110929b788604d50d83ec693bc445ef8e0a3d38/openhands-sdk/openhands/sdk/event/llm_convertible/message.py):
the submitted task remains exact, and native text extensions are appended in
their original order. System dynamic context follows its native conversion as
well. Both are matched against the actual provider input; they are not ignored
or silently removed. Context metadata is limited to counts and hashes, and the
fresh receipt/digest must still be absent before the terminal result. Activated
skill names alone do not prove a pinned origin: the ordinary CLI can load public
skills independently of the pinned SDK. No native skill or context feature is
disabled to make the proof pass.

Codex's separate 955ecf5 attempt failed literal-input verification at
`command_without_newline`. No compact result or complete trace was available,
so that attempt establishes no installed admission cause. Its 2,722-byte ZIP
has SHA-256 `bbf7307e2f9fded044aa3f36bb555389de0eb59b49f96f32785fa7205563ce66`.

The [bc65cca run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47722461598)
observed the same one-command/two-completion shape in 18,543.5 ms. The verifier
advanced beyond the native-context and configured-shell checks, then failed
with `official OpenHands Python installation integrity differs`. By the
driver's execution order, the transcript, independent stream, exact recall,
six-job answer and installed Lean checks preceded that final host check. This
is an execution-order inference: the failure artifact did not retain those
intermediate proof objects and cannot independently replay them. Its ZIP is
6,585 bytes, SHA-256
`89c67fb5208162ec7f8b20323ac688fcfff5eed33dd0ecadb8768fe91a386122`.
The retained failure does not identify a changed file or distinguish inventory,
RECORD, version, console, identity or read failures. Compact qualification
remains pending.

The host verifier now reports only fixed failure stages and bounded inventory
category counts, byte totals and digests. No paths, file contents, exceptions
or stderr enter that diagnosis. Complete manifest equality, official-wheel
identity and installed RECORD checks still apply to every file, including
bytecode. A read-only check after the ordinary version query detects an earlier
initialization change before model inference. Verified native evidence is
retained before the final host check, while any late failure still leaves the
overall receipt failed and prevents publication of a qualified first view.

The [ac3b199 diagnostic run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47724159106)
failed at that post-version checkpoint, before activation or inference. Its
snapshot comparison identifies only the `bytecode` category as changed: entries
rose from 12,546 to 12,576 and bytes from 130,163,868 to 130,332,399. The other
six category summaries, including Python source and distribution metadata,
remained equal. These aggregate facts do not identify individual changed files
or establish their harmlessness. The 5,553-byte ZIP has SHA-256
`efd94e1d623f23a06864f12854044f2d0377f9599fd24227e35f3df62b85302b`.

The ordinary console now receives Python's standard
[`PYTHONDONTWRITEBYTECODE=1` setting](https://docs.python.org/3.12/using/cmdline.html#envvar-PYTHONDONTWRITEBYTECODE)
for the version query and native harness invocation. This prevents automatic
import-cache writes; it does not exclude bytecode from the manifest, remove
existing files or establish a new baseline after execution. The official
console bytes, native tool, model command and provider remain unchanged. This
is an explicitly configured Python environment, not an untouched-default
environment claim. Full before/after installation equality still determines
whether the hosted native proof passes.

After the harness exits, the private observer omits unrelated startup reads and
writes before decoding the trace. It preserves execution and process-creation
events and the
complete IO of the installed CLI, admission probe, document broker and native
`gh`. No model-visible output is transformed. The proof requires the actual
official CLI, native tmux session, persistent Bash, activated shim, installed
CLI, broker and native producer to belong to the same observed invocation.
When tmux selects the configured Lean shell entry, the observer requires the
complete same-process shim, dash, installed Node, native dispatcher and Bash
sequence. It fingerprints the generated shell record and shim immediately
after activation, keeps those hashes in memory before launching the harness,
and requires unchanged bytes during the proof. Matching edits to a later shim
and its trace cannot redefine that baseline. Every added execution epoch keeps
the existing ancestry, lifetime and credential-containment requirements.

Reproduce the hosted test with the exact installed candidate and verified
OpenHands tool environment created by the workflow:

```sh
python3 scripts/gh-actions-openhands-smoke.py "$(command -v node)" \
  "$INSTALLED_PACKAGE/dist/cli/index.js" --openhands-bin "$OPENHANDS_BIN"
```

The workflow supplies the authorized credential through its existing secret.
Only the bounded, checked view and allowlisted receipt are uploaded. A prepared
workflow and passing synthetic protocol tests do not qualify this route;
the exact-head hosted receipt must pass the native and recovery checks.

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

The compact hosted proof must identify the candidate SHA, complete installed package,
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
model consumption or failed recall cannot qualify compact support. A separately
verified native write boundary has its own explicit status and limitations;
an incomplete native proof still fails. OpenHands remains the required complete
compact/model-consumption gate.
