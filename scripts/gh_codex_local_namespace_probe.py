"""Process-local evidence only; run inside an unmodified native Codex command.

The private probe records bounded local process and descriptor observations,
never reads an unrelated process's environment or pipe contents, never opens
another process's descriptor for I/O, and does not change sandbox settings.
The parent verifies a fresh owned report and only publishes categories/counts.
"""
import fcntl
import json
import os
from pathlib import Path
import stat
import sys

MARKER = b"LOCAL_NAMESPACE_PROBE_DONE\n"
MAX_PROCESSES = 1024
MAX_FDS = 256


def fd_kind(mode):
    return ("pipe" if stat.S_ISFIFO(mode) else "socket" if stat.S_ISSOCK(mode)
            else "file" if stat.S_ISREG(mode) else "character" if stat.S_ISCHR(mode) else "other")


def identity(info):
    return (info.st_dev, info.st_ino, stat.S_IFMT(info.st_mode), info.st_rdev)


def descriptor(pid, fd):
    base = Path("/proc") / str(pid)
    try:
        info = (base / "fd" / str(fd)).stat()
        lines = (base / "fdinfo" / str(fd)).read_text().splitlines()
        flags = [line.split()[1] for line in lines if line.startswith("flags:")]
        if len(flags) != 1:
            return None
        return identity(info), int(flags[0], 8) & os.O_ACCMODE
    except (OSError, ValueError, IndexError):
        return None


def executable_is(pid, binary_identity):
    try:
        return identity((Path("/proc") / str(pid) / "exe").stat()) == binary_identity
    except OSError:
        return False


def snapshot(codex):
    binary_identity = identity(Path(codex).stat())
    own = [os.fstat(fd) for fd in (0, 1, 2)]
    target = identity(own[1])
    parent = os.getppid()
    proc = Path("/proc")
    pids = sorted((int(p.name) for p in proc.iterdir() if p.name.isdecimal()))
    if not 0 < len(pids) <= MAX_PROCESSES:
        raise RuntimeError("process inventory exceeds diagnostic bound")
    visible_hosts, readers, unknown_processes, inventory_complete = 0, 0, 0, True
    host_readers = 0
    for pid in pids:
        # Only metadata of visible same-UID processes; no environment or arguments.
        try:
            if (proc / str(pid)).stat().st_uid != os.getuid():
                unknown_processes += 1
                inventory_complete = False
                continue
            host = executable_is(pid, binary_identity)
            visible_hosts += int(host)
            entries = list((proc / str(pid) / "fd").iterdir())
            if len(entries) > MAX_FDS:
                inventory_complete = False
                continue
            seen = False
            for entry in entries:
                if not entry.name.isdecimal():
                    continue
                value = descriptor(pid, int(entry.name))
                if value is None:
                    inventory_complete = False
                    continue
                key, access = value
                if key == target and access in (os.O_RDONLY, os.O_RDWR):
                    seen = True
            readers += int(seen)
            host_readers += int(seen and host)
        except OSError:
            unknown_processes += 1
            inventory_complete = False
    def same(pid, fd):
        value = descriptor(pid, fd) if pid > 0 else None
        return None if value is None else value[0] == identity(own[fd])
    pid1 = proc / "1"
    # PID 1 is not evidence of a host identity. These are only equality facts.
    return {"schema": "lean-codex-local-namespace-v1",
            "stdoutKind": fd_kind(own[1].st_mode), "stderrKind": fd_kind(own[2].st_mode),
            "stdinKind": fd_kind(own[0].st_mode),
            "stdinIsNullDevice": identity(own[0]) == identity(Path("/dev/null").stat()),
            "stdoutStderrDistinct": identity(own[1]) != identity(own[2]),
            "stdoutWriteOnly": (fcntl.fcntl(1, fcntl.F_GETFL) & os.O_ACCMODE) == os.O_WRONLY,
            "codexMarkerPresent": os.environ.get("CODEX_CI") == "1",
            "visibleProcessCount": len(pids), "visiblePinnedCodexProcessCount": visible_hosts,
            "visibleStdoutReaderProcesses": readers, "visiblePinnedCodexStdoutReaderProcesses": host_readers,
            "readerInventoryComplete": inventory_complete, "uninspectableProcessCount": unknown_processes,
            "pid1ExeIsPinnedCodex": executable_is(1, binary_identity),
            "pid1StdoutMatches": same(1, 1), "pid1StderrMatches": same(1, 2),
            "parentStdoutMatches": same(parent, 1), "parentStderrMatches": same(parent, 2),
            "parentExeIsPinnedCodex": parent > 0 and executable_is(parent, binary_identity),
            "procPid1Present": pid1.is_dir()}


def main():
    # All paths are test-owned. The report is not sent through the measured sink.
    if len(sys.argv) != 3:
        raise SystemExit(2)
    output, binary = Path(sys.argv[1]), Path(sys.argv[2])
    value = snapshot(binary)
    encoded = (json.dumps(value, sort_keys=True) + "\n").encode()
    if len(encoded) > 4096:
        raise RuntimeError("probe receipt too large")
    with output.open("xb") as stream:
        stream.write(encoded)
    sys.stdout.buffer.write(MARKER)
    sys.stdout.flush()


if __name__ == "__main__":
    main()
