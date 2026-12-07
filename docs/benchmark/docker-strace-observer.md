# Native Docker observer qualification

This developer-only capture tool addresses an unavailable syscall identity in
the installed Docker terminal proof. It changes no production source, Docker
command, model question, model setting, input fixture or acceptance threshold.
Native OpenCode is outside this observer qualification; its existing capture
remains unchanged.

The failed run [47826388988](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47826388988)
and its original `terminal-on.strace` remain incomplete. No receipt is added to
that historical execution. Its trace SHA-256 is
`4b9ca43c85e7f6e79d9660393429edfccce38dd8ce7360631a92b7e6577ded6d`.

## Pinned observer and source provenance

The build uses the official
[strace v6.19 archive](https://github.com/strace/strace/releases/download/v6.19/strace-6.19.tar.xz),
2,743,524 bytes, SHA-256
`e076c851eec0972486ec842164fdc54547f9d17abd3d1449de8b120f5d299143`,
corresponding to upstream commit
[`1d78a4ce1bfa3754b3b99b1e4bb15790001b77cb`](https://github.com/strace/strace/commit/1d78a4ce1bfa3754b3b99b1e4bb15790001b77cb).
The modified upstream paths are `src/ptrace.h`, `src/strace.c` and
`src/syscall.c`. Their original SHA-256 values and every replacement anchor are
fixed in `scripts/docker_strace_build.py`; changed/missing source anchors fail
the build. Added `docker_strace_observer.c` is MIT. The upstream tracer and
modified files are LGPL-2.1-or-later; the source archive retains upstream
copyright and license files, including separate test and Linux UAPI notices.
The observer is not added to the published TypeScript package.

The build explicitly selects upstream's `--enable-bundled=yes` option, using
the Linux UAPI headers already inside that same pinned archive. In run
[47843186616](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47843186616),
candidate `085000a8589ff05aa5dc2ccc1fcfdfce2d55d8de` stopped before any observer
capture: upstream's default header selection chose the runner's system
headers, whose `io_uring` structures differ from the v6.19 decoder. The preserved
build log records the incompatible fields and size assertion. Pinning the
bundled headers fixes that build input without changing the observer, decoding
rules or failure checks; compiler warnings remain errors. That failed run has
no observer binary receipt or new native Docker proof.

The modifications wrap actual `ptrace` requests, record raw waits and dispatch
identities, track TID allocation/drop/rekey, and identify the exact byte offset
at which upstream prints an unavailable syscall name. A private, zero-initialized
`PTRACE_GET_SYSCALL_INFO` query runs at every syscall-stop, including exits
upstream omits due to its output filter. This query never supplies or modifies
upstream's cache. The original request results and `errno` are preserved.
PEEK return values, tracee buffers, pointers and environment values are not
written to the observer log.

Capture uses `--kill-on-exit`: if the observer dies, its tracees are killed and
the capture is invalid. This is an explicit failure policy of the qualification
tool, not a claim that all tracing behavior is identical to the earlier system
tracer. The tool adds read-only observations and recording overhead; it never
changes a tracee's syscall number, arguments, registers or normal resume policy.

## Two narrowly defined cancellation proofs

The producer's stdout and stderr still come from fully decoded successful
`write`/`writev` returns, with existing ordering, descriptor identity and process
membership checks. No output bytes are inferred from the terminal or from a
second Docker execution. An incomplete write or exit-side query remains a
failure.

A textual `???( <unfinished ...>` can receive a distinct **unexecuted entry**
classification only with receipts from its own execution:

1. **Fresh ENTRY:** a full private kernel query reports ENTRY with the required
   size and x86-64 architecture at the same syscall-stop, before upstream's
   separate query fails with ESRCH.
2. **Fresh EXIT followed by the next stop:** if the private entry query also
   fails with ESRCH, the previous wait must be a freshly observed EXIT. A real,
   successful `PTRACE_SYSCALL` with signal zero must lead directly to the next
   syscall-stop of that same TID generation. No intervening signal, exec,
   seccomp, group-stop or other wait is accepted. The previous EXIT must have a
   bound `Seccomp=0` observation. Any pending or racing `seccomp`/`prctl` call
   observed in any thread defeats this conservative alternation proof. Failed
   or incomplete probes, x32-tagged numbers and numbers outside the qualified
   ABI64 range remain unknown until a fresh EXIT or generation closure.

Both cases require complete raw-wait/dispatch linkage, one unambiguous upstream
failed query, no mutation or successful resumption of the unknown entry, and
an independently recorded terminal wait followed by closure of that TID
generation. `PTRACE_EVENT_EXIT` alone is insufficient: a later resume may only
continue that explicitly recorded terminal stop. A terminal wait already
queued before decode is handled in kernel-wait order. Numeric PIDs alone do
not identify generations. Duplicate, missing or reordered receipts fail.

The underlying semantics are documented in the primary
[Linux ptrace manual](https://man7.org/linux/man-pages/man2/ptrace.2.html) and
the pinned upstream
[ptrace notes](https://github.com/strace/strace/blob/1d78a4ce1bfa3754b3b99b1e4bb15790001b77cb/doc/README-linux-ptrace).
Qualification is limited to Linux x86-64 kernels at least 4.8. It does not infer
current identity from `-n`, upstream `true_scno`, ESRCH alone or another thread's
`exit_group` text. The original unknown line is retained byte-for-byte.

## Capture and replay binding

Before launch, the harness verifies the actual observer binary hash/version
against its build receipt and records its exact arguments, build materials,
kernel, architecture and native Docker binary hash. The PTY fork PID is bound
to the observer header. A random capture ID binds the original trace, observer
log and capture receipt; it is removed from the tracee environment.

Each accepted command carries the exact pair of recorder prefixes used by the
decoder: lengths, SHA-256 values and cancellation certificates. Persisting that
checkpoint never rereads live recorder files. A partial or advanced recorder
prefix yields incomplete evidence and permits only another recorder read, not
another command execution. When the shell closes, the harness checks every
accepted prefix against the final files and retains their final hashes. Closure
alone is not a passed output proof. The real observer wait status and any forced
termination are retained; a signal, nonzero exit or forced timeout invalidates
the capture even if earlier command checkpoints passed.

## Build and integration interface

```sh
python3 scripts/docker_strace_build.py "$OBSERVER_ROOT"
LEAN_DOCKER_OBSERVER_MANIFEST="$OBSERVER_ROOT/observer-build.json" \
  python3 scripts/docker-ps-native-smoke.py "$INSTALLED_LEAN" --output "$PROOF_ROOT"
```

The build requires an empty output path, Linux x86-64, a C toolchain and make.
`--archive PATH` uses an already downloaded archive with the same fixed hash.
The build runs no traced child. Without the manifest setting, legacy capture
remains strict; a configured manifest that fails validation never falls back.
Set this variable only for the Docker terminal proof step. Keep the build
receipt, archive/licenses, build log and terminal observer receipts as evidence.

Focused controls are `scripts/docker-ps-observer-test.py` and
`tests/docker-native-observer.test.ts`. Local regression can include the
preserved historical trace using `--failed-trace PATH`; that trace must remain
incomplete. Synthetic controls validate rejection rules, not installed/native
acceptance. A new exact Linux CI execution is required to qualify the new
observer with the original installed candidate flow.

Run [47846547138](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47846547138)
compiled that pinned observer and retained a valid fresh-ENTRY receipt for a
real unavailable syscall. The run still failed: the decoder joined a paired
`exit_group` entry/return while retaining the formatter's separator space.
Upstream `src/strace.c` emits `tprint_space()` immediately before
`tprints_string("<unfinished ...>")` in both `printleader` and
`print_event_exit`. Reassembly removes exactly the complete literal delimiter
` <unfinished ...>` from the derived entry text. It does not trim other
whitespace or change raw records, byte offsets, prefixes, syscall grammars or
descriptor checks. This also keeps resumed `close(1)` and `close(2)` subject to
the existing output-descriptor rejection. The original CI receipt remains
incomplete; an offline replay is not a replacement for a successful new CI run.
