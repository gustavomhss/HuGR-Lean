# GitHub Actions matrix logs — supported integration scope

Date: 8 December 2026  
Integration candidate lineage: `28c54590f83046041fb45e9efc2090247926d59c`  
Qualified executable package before documentation-only closeout: 416,979 bytes, SHA-256 `d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5`

This document preserves the frozen foreground surface integrated by #217 and
defines the separately qualified bounded generic-shell extension in #233.
Neither a failed observation nor an earlier package receipt is reclassified.
See the [exact-head Linux qualification record](plans/GH-GENERIC-CAPTURE-CANDIDATE.md).
The additional route merged on 8 December 2026 in [#233](https://github.com/gustavomhss/HuGR-Lean/pull/233) at `cc42120a70ebc10bef18dc338c14f87ce8aa5b0a`, with the exact qualified tree. Both routes are integrated delivery source, not present in published v0.7.0. No new release or universal agent claim follows.

## Product route

The original compact product route is the conservative foreground-terminal path after one normal `hugr-lean on`:

- one literal admitted `gh run view ... --log` or `--log-failed` invocation;
- complete successful native producer output;
- verified local save and byte-for-byte readback before replacement;
- a bounded evidence-first view with an executable recall receipt;
- exact recovery of the original stream;
- native fallback for failed/incomplete fetches, unsupported grammar, ambiguous forms, storage/readback failure, limits, pipelines and files.

The pure parser/view is not registered as a generic conservative profile. Neither route authorizes interception of arbitrary shell output.

### Qualified noninteractive generic shell

The #233 follow-up uses the existing explicitly selected captured-shell entry,
not the ordinary producer shim. The caller uses the configured `SHELL` already
advertised by `hugr-lean on`, the inherited shell entry after
`hugr-lean launch`, or the existing explicit `hugr-lean-shell` entry. For
Linux Bash, only literal non-login `-c` with null stdin and distinct output
sockets is admitted; startup overrides and ambiguous commands are refused.
The global native bootstrap must first pass its existing argv, environment,
signal and descriptor guards. A caller using ordinary PATH shell aliases or
an absolute unmanaged shell does not thereby select this capture contract.

The compact representation is a display, not the producer's native log
protocol. Ordinary FIFO pipelines (including outside the collector), file
redirections, merged streams, nonzero status, stderr, interrupted/incomplete
output and failed verification remain native. The shell relay applies the
same 16 MiB capture, 2s output-idle and 12s reduction deadline, with a separate
local verified receipt. Use the real shell or turn off global activation if
an external consumer requires native stdout; socket shape by itself is not
consumer authority. This qualification does not establish transparent
compression for arbitrary non-TTY processes.

## Host claims

| Host or route | Final disposition |
| --- | --- |
| Foreground Bash/Zsh terminal | Integrated compact route (#217). Requires the exact terminal/session/descriptor/process checks and installed-package qualification. |
| OpenHands native terminal harness | Compact delivery and strict model-answer evidence exist for the exact 416,979-byte package in `47952779343/1`; any final evidence admission must independently prove unchanged executable and verifier identity. |
| OpenCode | Native boundary only. Exact ordinary tool bytes and a distinct subsequent model response were observed; ordinary non-PTY compact delivery is not claimed. |
| Codex interactive transcript experiments | Historical positive and negative observations remain attributed to their exact runs. They are not required product behavior and do not substitute for the normal direct route. |
| Codex ordinary non-TTY `unified_exec` | Exact native passthrough. It is explicitly **not** a compact-output route. The fail-closed disposition and all counterexamples remain required evidence. |
| Existing generic captured-shell entry, Linux Bash | Integrated compact route (#233) under the explicit capture contract above; installed real-gh, exact recall, global on/off and adverse lifetime proof. No specific agent/model claim. |
| Other non-TTY or unqualified hosts | Native passthrough until their actual process/stream boundary is independently qualified before truncation. |

## Why Codex direct remains native

The direct-route investigation proved that local facts cannot authorize semantic command interception. Process names, environment markers, argv, namespace metadata, ancestry, pipe shape and descriptor identity were progressively tested and falsified as authority. The final challenge `47982102868/1` showed that a last-stage pipeline, explicit stdout duplication, explicit stdin redirection and a compound command could share the direct command's validated host output endpoints. Its receipt records:

- `descriptorWitnessAloneFalsified=true`;
- `literalInvocationAuthorityEstablished=false`;
- `runtimeAdmissionEstablished=false`;
- `compactQualified=false`.

Artifact `16133835305` is 2,486 bytes with SHA-256 `af35c5dd0b3339643630a8bc9404cd40566c51774ed7f98775bdff01fba0052c`. The detailed disposition is retained at [codex-direct-disposition-20261208.md](evidence/gh-actions-logs/codex-direct-disposition-20261208.md).

No further variant of these local heuristics may be used as an admission rule. The current [native process contract](NATIVE-PROCESS-CONTRACT.md) prohibits agent-harness hooks, adapters and command rewrites. The separate Codex hook experiment [#230](https://github.com/gustavomhss/HuGR-Lean/pull/230) was rejected and closed unmerged. Future non-TTY support must reuse the generic wrapper, prove its process/stream ownership and preserve permissions, descriptor lifetime, signals/status, exact recovery and actual consumption. If that cannot be proved, the existing native path is the correct result; do not add a harness-specific exception.

## Final integration conjunction

A final SHA may merge only when all applicable axes below bind to that exact source/package/verifier, or when immutable earlier artifacts are admitted through an independent equivalence check that itself runs on the final SHA:

1. **Deterministic product:** typecheck, build, complete general and pinned-research partitions, installed package, process/session/signal proofs, recovery, structure, smoke and all preservation mutations.
2. **Public source:** independently pinned genuine native log source, exact capture/recovery, named evidence, installed Bash/Zsh route and unchanged selection rules.
3. **Supported compact harness:** actual foreground compact delivery plus strict downstream model answer for every model-consumption claim retained in user-facing documentation.
4. **Native-only harness boundary:** any claimed native compatibility remains explicitly distinct from compact delivery.
5. **Codex direct negative:** official normal direct execution remains byte-exact native passthrough; pipelines, redirections and nonliteral collisions cannot activate the renderer.
6. **Documentation and package identity:** feature ledger, manual, acceptance report and release boundary agree; package bytes are measured again after the final tree is assembled.
7. **Additional generic capture:** exact installed Linux generic/managed-shell proof, real pinned source and token measurement, one native execution, verified recall, on/off and descriptor refusal, adverse signals and recovery lifetime. This axis does not substitute for a model-consumption or arbitrary host claim.

The obsolete five-lane experimental aggregate remains historical evidence. Its Codex failure is preserved. Final integration may not describe that failed lane as a compact pass; instead it must enforce the narrower supported surface above and keep the direct route native.

## Excluded claims

This scope does not establish universal host support, ordinary Codex or OpenCode pipe compaction, Windows/macOS execution, complete GitHub CLI version coverage, statistical model reliability, human speedup, release publication or a new npm version.

No tag, release or publication is authorized by this document.
