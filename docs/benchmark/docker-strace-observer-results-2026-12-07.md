# Docker terminal observer: verification and retained failures

**The complete [Linux run 47850119363](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47850119363)
succeeded on exact implementation commit `56f2c18a783c754b0f969c2f9e52877ee204471c`,
tree `cb2f56fcc9390f49c9cc22eeffb07f8601d9749a`, attempt one.** The main suite
contained 2,242 tests: 2,240 passed, zero failed and two skipped. Every step in
the Linux job succeeded, including the installed Docker proof, Bun, ESLint,
TypeScript, Vite/Vitest, package verification and provenance. The separate
OpenCode job was explicitly skipped under the Linux-only dispatch.

Two independent audits verified the complete Docker capture: nine recorded
cases, 31 checks, sixteen native executions and accepted trace/sidecar prefix
pairs, and three normal observer closures. The final global audit receipt is
13,832 bytes, SHA-256
`1144e8e40f61a4412ea1919c0d5d4c5af37cd5e6a4588a947b32389ade9989f1`.
The documentation commit containing this report follows the tested implementation;
the exact implementation identity above is the one qualified by that CI run.

This follow-up corrects the developer proof harness used by the installed
Docker regression checks. Production `src` remains frozen at tree
`7741a7ed5b1de403e2ff96c58b293d407b0e1d00`. It does not activate the new
kubectl route or change either completed model campaign. The separate
[r2 model result](kubectl-pods-json-v2-k3-r2-results-2026-12-07.md) remains
**K3 NOT_PASSED**.

## Why the proof needed another observation channel

The retained [run 47826388988](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47826388988)
recorded an unknown unfinished syscall in a native Docker thread during group
exit. That text alone does not establish whether the syscall executed or
affected output. The old trace has no contemporaneous observer sidecar and
continues to be rejected as incomplete. Its original ZIP SHA-256 remains
`13c07b1490d880b0cc05b053eb0828bb73823805b5f75a14234544c41900f5cc`.

The [observer design](docker-strace-observer.md) records actual ptrace return
values and errno, fresh syscall-state probes, raw waits and their dispatch
identity, and thread generations. A certificate for an unavailable entry
requires evidence of its phase and that this entry is not resumed before the
same generation dies. The decoder binds acceptance to one exact pair of trace and sidecar
prefixes. Closure checks final file hashes and actual observer termination.
Unknown or inconsistent evidence still prevents qualification.

The source is upstream strace v6.19, commit
`1d78a4ce1bfa3754b3b99b1e4bb15790001b77cb`, official archive SHA-256
`e076c851eec0972486ec842164fdc54547f9d17abd3d1449de8b120f5d299143`.
The design records the pinned sources, instrumentation and license provenance.
The tracer is not part of the published TypeScript package.

## Build input correction

The first observer implementation was published at
`085000a8589ff05aa5dc2ccc1fcfdfce2d55d8de`.
[Linux run 47843186616](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47843186616)
completed a suite of 2,242 tests: 2,240 passed, zero failed, two skipped. Identity, structure,
typecheck, benchmark checks, build, smoke, preservation probes and installed
package APIs also passed. The subsequent observer build failed before producing
a binary or native Docker capture.

The build selected the runner's system Linux headers. Their `io_uring` structure
fields and sizes were incompatible with the pinned decoder. The supported
upstream option `--enable-bundled=yes` selects the UAPI headers already inside
the same fixed archive. That correction was published at
`4c2cadd88e8d550f6907a6b17d95d4dfca8bbafb`. Compiler warnings remain errors;
observer source and proof rules are unchanged.

The original [failed build artifact 16071267257](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47843186616/artifacts/16071267257)
contains 11,824 bytes, SHA-256
`bbb5b89153ee5b17f423b67e8c0dd48e993d294e80da086b7a557c1c6cf46ea0`.
Both the failed log and the successful clean local bundled-header build are
retained with their receipts.

## Exact unfinished-record reassembly

[Run 47846547138](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47846547138)
successfully built the corrected observer and captured both terminal sessions.
Both observers exited with status zero and without forced termination. The
installed check still failed when the decoder joined an unfinished/resumed
`exit_group` call while retaining a space added by the strace formatter.

The pinned upstream formatter emits `tprint_space()` immediately before the
literal `<unfinished ...>` marker. The correction at
`56f2c18a783c754b0f969c2f9e52877ee204471c` removes exactly that complete delimiter
from the derived entry text. It preserves raw bytes, offsets, entry/return
boundaries, syscall grammar and descriptor checks. The same correction keeps
interrupted `close(1)` and `close(2)` calls subject to the existing output
descriptor refusal. No general whitespace normalization was added.

Thirty-one offline controls passed, including the preserved native ZIPs. A
mutation restoring the old behavior caused five expected failures, including
the two interrupted-close controls. Typecheck and structure checks passed.
The original observer controls also include 29 cases; removing the no-resume
guard caused seven expected negative failures before restoration.

The 4c2cadd artifact contains five prefix pairs accepted by that CI: three
disabled-session commands and two enabled-session commands. All five pairs
match the retained final trace/sidecar bytes. A later recorded unknown entry
has a valid fresh-ENTRY certificate, independently audited from its own
contemporaneous sidecar. It occurs after those five accepted prefixes.
The alternate fresh-exit/next-stop method was not exercised by that capture.

The corrected decoder reconstructs the six captured commands offline. The
replay compares their source and visible outputs and retains the original
receipt's `captureState: incomplete`. It does not change the original CI result
or establish that the commands after its failure were ever executed.

The original [installed artifact 16071839411](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47846547138/artifacts/16071839411)
contains 3,453,496 bytes, SHA-256
`0554673a208b6c1ce5d2e294c4eab128f281a856d2b04e9d1fa4c41f71c8d5c4`.
Build and capture receipts record build ID
`ed8022f83a0082d7633a0f32786603e543e8cb2c981140d09f8c0eb2923ceb60`
and CI binary SHA-256
`d34f65f037c4e9bc2fc6439f0e2efcd28a32f32aa88005620a2293a8f7cf2345`.
The capture workflow verifies the binary before and after use. The binary
itself is not included in that artifact, so no independent local rehash of
that CI executable is claimed.

## Final exact-candidate evidence

The [installed Docker artifact 16073492724](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47850119363/artifacts/16073492724)
from exact candidate `56f2c18a783c754b0f969c2f9e52877ee204471c` has a complete
receipt: nine native cases and 31 installed checks, including 18 terminal
checks. Independent replay verified all sixteen observed Docker executions:
three before activation, twelve in the enabled session and one after disabling.
Each accepted pair of trace/sidecar prefixes was rechecked against the original
final files. All three observers exited normally with status zero and no forced
termination.

The enabled direct `ps`, `ps -a` and `ps --all` commands each execute once and
produce the expected compact table with equivalent fields. Compound commands,
ordinary pipelines, unsupported flags, redirected output and the disabled route
retain their tested native behavior. The native failure retains status 1 and
its output; the signal check retains SIGTERM/status 143 and exact streams.
Visible-terminal comparisons declare CRLF-to-LF transport normalization and
exclude prompt/command echo; original producer write bytes remain separately
preserved. These terminal comparisons are distinct from the byte-exact kubectl
LF/CRLF recovery checks.

The failure/signal equivalence and redirected-file readback are assertions of
the CI execution. The temporary destination file was not retained in the
artifact; independent review reconstructs its native producer bytes and the
empty visible terminal, without claiming a second readback of that file.

This successful Docker capture includes one real unavailable entry with an independently
verified fresh-ENTRY certificate. Its probe, subsequent upstream ESRCH, absence
of a resume of that entry and same-generation death/drop are all recorded. A
later successful restart belongs to the separately observed terminal exit
stop; it does not resume the unavailable syscall entry. The alternate
fresh-exit/next-stop method was not exercised natively; its evidence remains
limited to offline controls. The original older trace without a sidecar still
fails and has not been augmented with this later capture's evidence.

| Record | Bytes | SHA-256 |
| --- | ---: | --- |
| Original installed Docker ZIP | 8,377,086 | `7f528263c4e70d948fcfaea15c76ce4bde8b6f1c22822e03cac40ea02a523d8f` |
| Complete Docker receipt | 30,012 | `7e7d30727fa69d7cdd1fc230b959fa12ce794f49bb288ea63d87e262f7ac4be4` |
| Independent complete-capture audit | 16,348 | `d2b868a2ac7f0fc21fe3eb26aee8117f004643a6775fa2eaa2ac69f7005f16e9` |
| Second independent replay audit | 47,634 | `efd37c390b1840ff76824869ce350bd3d716bf45f7d56c32ac217d359e15bcdc` |

The bundled-header build ID and actual CI binary hash match those recorded in
the previous section. The original ZIP, full CI logs, build receipts, accepted
prefixes, closure records and independent audits are retained outside Git.
The executable is represented by its CI-verified hashes and provenance; no
independent local rehash of an exported CI binary is claimed.

## Acceptance boundary

These are Linux x86-64 proof-harness results. The dedicated OpenCode Docker
job was excluded from this verification and is not claimed as a completed
normal-harness proof. Kubectl K1/K2/K4/K5/K6 activation and installed-flow
requirements remain separate. The completed r2 model campaign is unchanged,
including its negative latency gate and the independent workload's unmet
70% token target. PR #195 remains draft for lead review; no activation, merge,
tag or release follows from this observer work.
