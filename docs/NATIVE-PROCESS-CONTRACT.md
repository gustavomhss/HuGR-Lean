# Native process contract

**Status: binding product-owner direction, 8 December 2026.** Lean is a standalone
process-boundary wrapper, not a coding-agent integration. Native extensions must
reuse the existing executable selection, shell/terminal entry, process collectors,
pure profile and recovery contracts. One package, one native activation model.

## Non-negotiable rules

- Keep the caller's native command, executable selection, argument values/order,
  environment semantics, working directory, descriptors, exit status, signals and
  process lifecycle. Never rewrite a harness tool request or require different
  commands/model instructions. Keep existing process-level opt-in and native
  shell activation; do not add a second activation mechanism per harness.
- No agent-harness hooks (including pre/post-tool hooks), adapters, plugins,
  interception services, provider proxies, per-harness configuration edits,
  external model calls or changes to sandbox/approval/authorization rules to
  obtain native output. Ordinary shell activation, explicit selection of the
  existing generic shell entry and generic process collectors are not harness
  hook integrations. Do not bypass a caller's security policy.
- Admit a replacement only for a documented, independently demonstrated
  process/stream contract. Producer grammar, completeness, termination and
  output destination must all be qualified. A host name, environment marker,
  mutable argv, ancestry, namespace or descriptor shape is not sufficient
  authority. Ordinary pipes, redirections and ambiguous destinations keep
  their exact native behavior. Do not infer that an arbitrary pipe belongs to
  an LLM. Selection of Lean's existing generic captured-shell entry is an
  opt-in to its bounded display contract, not evidence of a particular
  consumer identity. Its qualified capture transport may produce a compact
  display; a caller requiring raw machine-readable stdout must use the native
  shell or disable the capture. Do not extend that contract to an arbitrary
  producer invocation based on socket shape.
- Capture each producer once; no replay of the original invocation on failure.
  Preserve unknown, unsupported, incomplete and failed output. Where the view
  omits bytes, retain the original and verify exact readback before replacement.
  Preserve native status/signals and exact fallback when capture, reducer,
  storage or transport fails. Do not claim a token/byte result without its
  actual measurement and original/recovery proof.
- New native activation and capture admission belong to the CLI/process boundary,
  not the core, pure profiles, historical host compatibility module or a new
  integration module. Pure grammar, rendering and recovery codecs remain in
  their existing layers; they must not acquire host or process I/O. Existing explicit library and OpenCode APIs remain supported under
  their own historical contracts; they are not requirements or extension
  mechanisms for the native path. Do not expand host-specific routing.
  Existing narrowly qualified process-admission exceptions (such as the
  current Kubernetes Bash/OpenCode parent check) are not precedent for new
  host coupling; removal/migration of those existing routes requires its own
  compatibility proof.

## GH Actions correction

Delivery [#217](https://github.com/gustavomhss/HuGR-Lean/pull/217) is intact.
The `gh` producer shim retains only its qualified foreground-terminal
compaction path and otherwise replaces itself with native execution. Ordinary
non-TTY direct execution remains passthrough. Tests exercise direct pipes,
last-stage pipelines, redirection, descriptor duplication, compounds and
nonzero exit even with synthetic harness environment hints.

The bounded [generic shell follow-up](plans/GH-GENERIC-CAPTURE-CANDIDATE.md)
(merged #233) separately qualifies the existing captured-shell entry on Linux Bash:
one literal non-login invocation, null stdin, distinct output sockets,
complete successful stdout, empty stderr and verified raw recovery. The
integrated, not yet published exact Jest JSON addition inherits producer stderr unchanged
instead; no other document route relaxes its empty-stderr gate. It uses
the same report/recovery code and the existing independent shell relay.
`hugr-lean on` advertises the existing preserving configured shell; a caller
that honors that entry opts into capture under its documented contract.
Explicit `hugr-lean-shell` and inherited `SHELL` after `launch` use the same
report. Native Bash/sh PATH aliases, ordinary FIFO pipes and output files do
not acquire this GH capture authority. No generic socket-consumer identity or
universal agent support is established.

The experimental native Codex hook [#230](https://github.com/gustavomhss/HuGR-Lean/pull/230)
was rejected and closed unmerged by product-owner direction. Its [permission
test](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47993916324)
demonstrated a forbidden inert test executable running after the rewrite.
No actual denied GH request was executed. The result is not a product
compact-coverage claim. Preserve prior experimental records, not their
architecture. The [prior process collision evidence](evidence/gh-actions-logs/codex-direct-disposition-20261208.md)
also remains binding: descriptors alone do not authorize an ambiguous route.

## Enforcement

The existing architecture checker rejects known harness-specific native CLI
entry names and host hook/rewrite/policy protocol symbols, with negative
mutation fixtures. This is a narrow static tripwire; it cannot prove all
semantic behavior or detect every disguised implementation. The full native
route tests, installed-package and preservation checks, and reviewer inspection
remain mandatory. A future generic process-boundary extension must first
demonstrate that the caller explicitly and safely owns the relevant capture
boundary without altering the command or its permissions, then prove native
preservation and exact recovery. Otherwise retain passthrough.

No new release, provider call, automatic installation or removal of an existing
public compatibility API follows from this correction.
