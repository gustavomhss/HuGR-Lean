# Codex native helper provenance and proposed proof contract

## Diagnostic outcome

[Run 47829862322, attempt 1][run] tested candidate
`44d40821add3538c310d8cc5c926cfc7dd951968`. Artifact `16063014320`
is a 7,651-byte ZIP with SHA-256
`fa0e97ea1a6708e307fd2180ac0f5e626bad307e2f10796916f5c04dd3fb0dfd`.
The receipt reports **failed**: the native fallback family executed an unexpected
program. It establishes neither native-harness qualification nor model consumption.
The contract below is a proposed verifier change, not a later hosted green result.

## Confirmed launch and pinned source explanation

The observed executable path matches `/usr/bin/infocmp`, with argv
`["infocmp", "-1", "dumb"]`. Both hashes were independently reproduced:

| Input | SHA-256 |
| --- | --- |
| Path bytes | `917f5926cdd65b8a4f0b7b9e0038679ee6a20ecc2eb5edc9a6cbe73626e21f88` |
| Framed argv | `706db107fe3a85f356257173c43ced3da1c10238d625c6d9f8ebd979441441a7` |
| Observed 68,040-byte helper file | `610cf3147881fe21f3dff73ad7edc601b03f75ec280a563397935c17d357d972` |

The argv framing is `codex-exec-argv-v1` plus NUL, then unsigned 64-bit
big-endian argument count, then each byte length and argument bytes.
PID 4028 executed this helper after native `gh` and exited zero. Pipe write/read
counts both total 142 bytes; this diagnostic does not compare their buffers.
The recorded file digest describes the observer's filesystem after the run,
not the executable image measured at the instant of exec.

The [gh 2.79.0 dependency pins][ghmod] select tview commit
`a4a78f1e05cbdedca1e2a5f2a1120fea713674db` and tcell v2.8.1, commit
`eed6a79409ffa38c919dc4daf0ca4958e56cb5d4`. [tview's package initializer][tview]
looks up `TERM`; [tcell's lookup][lookup] falls back to dynamic terminfo;
[that loader][dynamic] runs `infocmp -1 <name>` and captures stdout.
This pinned initialization path explains the observed launch; no call stack was captured.

The [official Linux amd64 release archive][release] was downloaded and its
SHA-256 checked against [published provenance][attestation]:
`e7af0c72a607c0528fda1989f7c8e3be85e67d321889002af0e2938ad9c8fb68`.
Its 54,603,960-byte `gh` ELF hashes to
`da5b8b030353dab06e1f170a40967abece3ee78166723fa66141ba02c3234790`,
equal to the diagnostic's observed native file. Reading `.go.buildinfo` without
executing that binary confirmed **go1.24.6**, CLI revision
`6b19a854710ff2c81070f109f35434cd20e40115`, and `vcs.modified=false`.

Go 1.24.6 is pinned at `7f36edc26d4e3becb6d9c9008ff00f260bb19055`.
Its [process-start path][start] invokes the [PIDFD support check][pidfd] before
launching a program. The [clone probe][clone] uses exactly
`CLONE_VM|CLONE_VFORK|CLONE_PIDFD`, without `SIGCHLD`; its child immediately
calls `exit_group(0)`. PID 4027 had those flags and exited zero 131 microseconds
after creation, before the helper. This is compatible with the pinned probe;
elapsed time is not an identity or admission criterion.

## Proposed narrow contract

- Keep same-image `CLONE_THREAD` writers in the native thread group; process
  children require separate qualification. Ancestry alone grants no writer trust.
- Pin `/usr/bin/infocmp` before the model runs, then recheck its fixed regular,
  executable, non-symlink file and SHA-256 while verifying the trace. The verifier
  limits it to 4 MiB; a missing or mismatched anchor cannot qualify the helper.
- Admit at most one exact `infocmp -1 dumb` launch with `TERM=dumb` in both
  native and helper environments, born from a native thread with exactly
  `CLONE_VM|CLONE_VFORK|CLONE_PIDFD|SIGCHLD`; reject additional execs or children.
- Require helper stdout on fd 1 of one pipe, 1–65,536 bytes of complete decoded
  buffers, exact byte consumption by native threads on one fd greater than 2,
  and EOF. Forbid helper stderr/PTY writes and require its own zero exit before
  native-group termination. Retain independent native stdout/stderr/status checks.
- Admit at most one silent dispatcher child compatible with the installed
  [`ascii_args` subshell][dispatcher]: exact `CLONE_CHILD_SETTID|CLONE_CHILD_CLEARTID|SIGCHLD`
  clone flags, direct shim caller, birth after dash exec and exit before Node exec.
- Admit at most one silent native child compatible with the Go probe: exact
  `CLONE_VM|CLONE_VFORK|CLONE_PIDFD` flags, native-thread caller, birth after native exec and
  exit before helper birth. In both silent classes, require only `exit_group(0)`
  (plus an optional zero exit marker) in the complete selected trace file;
  reject other captured syscalls, descendants, omissions or ambiguous records.

## Evidence boundary

The syscall selection is `execve,read,write,writev,clone,clone3,exit,exit_group`.
The proposed scope starts at the installed process's first exec, retains its
descendants and external writers to the relevant terminal and stdout/stderr pipes.
“Silent” is limited to these captured operations. The trace omits `waitid`,
`pidfd_open`, `pidfd_send_signal`, `close` and other syscalls; it cannot prove the
whole PIDFD protocol, function identity, fd inheritance or every possible effect.
Filesystem pins before/after observation are not an exec-image measurement.
These exceptions must not authorize other helpers, changed terminal bytes,
uncertain process exits or an answer that fails the independent model oracle.

[run]: https://github.com/gustavomhss/HuGR-Lean/actions/runs/47829862322
[ghmod]: https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/go.mod
[tview]: https://github.com/rivo/tview/blob/a4a78f1e05cbdedca1e2a5f2a1120fea713674db/util.go#L31-L38
[lookup]: https://github.com/gdamore/tcell/blob/eed6a79409ffa38c919dc4daf0ca4958e56cb5d4/tscreen.go#L50-L62
[dynamic]: https://github.com/gdamore/tcell/blob/eed6a79409ffa38c919dc4daf0ca4958e56cb5d4/terminfo/dynamic/dynamic.go#L119-L130
[release]: https://github.com/cli/cli/releases/download/v2.79.0/gh_2.79.0_linux_amd64.tar.gz
[attestation]: https://github.com/cli/cli/attestations/10498094
[start]: https://github.com/golang/go/blob/7f36edc26d4e3becb6d9c9008ff00f260bb19055/src/os/exec_posix.go#L26-L55
[pidfd]: https://github.com/golang/go/blob/7f36edc26d4e3becb6d9c9008ff00f260bb19055/src/os/pidfd_linux.go#L132-L192
[clone]: https://github.com/golang/go/blob/7f36edc26d4e3becb6d9c9008ff00f260bb19055/src/syscall/exec_linux.go#L764-L846
[dispatcher]: https://github.com/gustavomhss/HuGR-Lean/blob/44d40821add3538c310d8cc5c926cfc7dd951968/src/cli/global.ts#L83-L94
