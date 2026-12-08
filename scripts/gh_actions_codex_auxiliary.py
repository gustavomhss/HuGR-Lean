"""Narrow observed auxiliary processes; no pager or general child allowance.

Sources inspected, not copied: gh 6b19a854710ff2c81070f109f35434cd20e40115;
tview a4a78f1e05cb util.go init -> tcell v2.8.1 terminfo/dynamic/dynamic.go
exec.Command("infocmp", "-1", name). Go 1.24.6 (7f36edc26d4e3becb6d9c9008ff00f260bb19055)
syscall/exec_linux.go doCheckClonePidfd explains the separate zero-IO vfork child.
The proof claims its observed syscall shape, not the untraced PIDFD protocol.
"""
import os
from pathlib import Path
import re
import stat

from docker_ps_trace import HEX, decode
from gh_actions_admission_diagnostic import _descriptor as _raw_descriptor
from gh_actions_codex_proof import SHA, ProofError, check, clone_pid_mapping, exec_environment
from gh_actions_trace import _terminal_write

INFO_ARGS = [b"infocmp", b"-1", b"dumb"]
VFORK_FLAGS = {"CLONE_VM", "CLONE_VFORK", "CLONE_PIDFD"}
DASH_FLAGS = {"CLONE_CHILD_SETTID", "CLONE_CHILD_CLEARTID", "SIGCHLD"}


def _descriptor(value):
    try:
        return _raw_descriptor(value)
    except Exception:
        raise ProofError("auxiliary descriptor could not be decoded") from None


def native_threads(observed, begin, incoming):
    """Only explicitly mapped threads born under the native image share its exit."""
    members = {begin["pid"]: begin["time"]}
    for event in observed:
        if event["pid"] not in members or event["time"] < members[event["pid"]]:
            continue
        mapping = clone_pid_mapping(event["body"])
        if mapping and "CLONE_THREAD" in event["body"]:
            check(mapping[2] and incoming.get(mapping[1]) == event and "CLONE_NEWPID" not in event["body"],
                  "native thread lacks an explicit unchanged PID namespace edge")
            check(mapping[1] not in members, "native thread identity is reused")
            members[mapping[1]] = event["time"]
    return members


def infocmp_candidate(launch, binary):
    return binary is not None and launch == (os.fsencode(binary), INFO_ARGS)


def _flags(event, expected):
    found = re.search(r"\bflags=([^,)]+)", event["body"])
    parts = found[1].split("|") if found else []
    return event["body"].startswith("clone(") and len(parts) == len(expected) and set(parts) == expected


def _file_identity(binary, expected):
    check(isinstance(expected, str) and re.fullmatch(r"[a-f0-9]{64}", expected),
          "infocmp lacks a trusted pre-harness executable identity")
    try:
        path = Path(binary)
        info = path.lstat()
        check(path.is_absolute() and path.name == "infocmp" and stat.S_ISREG(info.st_mode) and
              info.st_mode & 0o111 and info.st_size <= 4 * 1024**2,
              "infocmp identity is not a bounded regular executable")
        descriptor = os.open(path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0))
        with os.fdopen(descriptor, "rb") as source:
            opened = os.fstat(source.fileno())
            check((info.st_dev, info.st_ino) == (opened.st_dev, opened.st_ino), "infocmp identity changed while opened")
            data = source.read(4 * 1024**2 + 1)
            check(len(data) == opened.st_size and SHA(data) == expected,
                  "infocmp differs from its trusted pre-harness executable identity")
    except ProofError:
        raise
    except Exception:
        raise ProofError("infocmp executable identity is unavailable") from None


def _lifetime(observed, pid, birth, boundary, permitted_exec=None):
    rows = [event for event in observed if event["pid"] == pid]
    check(rows and all(birth["time"] < event["time"] < boundary["time"] for event in rows),
          "auxiliary process has an incomplete or out-of-order lifetime")
    ended, marker, end = False, False, None
    for event in rows:
        body = event["body"]
        if body.startswith("+++ exited"):
            check(ended and not marker and body == "+++ exited with 0 +++", "auxiliary process exit marker differs")
            marker = True
            continue
        check(not ended and not body.startswith("+++ killed"), "auxiliary process outlived its exit or was killed")
        if body.startswith(("exit(", "exit_group(")):
            check(re.fullmatch(r"exit_group\(0\)\s+= \?", body), "auxiliary process did not exit successfully")
            ended, end = True, event
        if body.startswith("execve("):
            check(event == permitted_exec, "auxiliary process executed an unexpected program or attempt")
        check(not body.startswith(("clone(", "clone3(")), "auxiliary process created another task")
    check(end is not None, "auxiliary process exit is missing")
    return rows, end


def _silent_child(observed, pid, birth, boundary):
    rows, end = _lifetime(observed, pid, birth, boundary)
    check(all(event == end or event["body"] == "+++ exited with 0 +++" for event in rows),
          "auxiliary zero-IO child has an unsupported operation")
    return end


def _read(event):
    body = event["body"]
    start = re.match(r"read\(([0-9]+)<([^>]+)>,", body)
    check(start is not None, "auxiliary read lacks a bound descriptor")
    fd, sink = int(start[1]), _descriptor(start[2])
    match = re.fullmatch(r'read\([0-9]+<[^>]+>, "(' + HEX + r')", ([0-9]+)\)\s+= ([0-9]+)', body)
    if match:
        data = decode(match[1])
        check(len(data) == int(match[3]) <= int(match[2]), "auxiliary read buffer is incomplete or contradictory")
        return fd, sink, data, int(match[2]) > 0 and not data
    value = r'(?:0x[0-9a-f]+|NULL|"' + HEX + r'")'
    check(re.fullmatch(r'read\([0-9]+<[^>]+>, ' + value + r', [0-9]+\)\s+= '
                      r'(?:-1 (?:EAGAIN|EWOULDBLOCK|EINTR) \([^\n]*\)|'
                      r'\? ERESTARTSYS \(To be restarted if SA_RESTART is set\))', body),
          "auxiliary read returned an unsupported result")
    return fd, sink, b"", False


def _infocmp(observed, event, birth, native_end, threads):
    rows, end = _lifetime(observed, event["pid"], birth, native_end, event)
    check(rows[0] == event, "infocmp performed an operation before its bound exec")
    chunks, sink, last_write = [], None, None
    for row in rows[1:]:
        body = row["body"]
        if row == end or body == "+++ exited with 0 +++":
            continue
        if body.startswith("read("):
            fd, source, _, _ = _read(row)
            check(fd > 2 and source.startswith(b"/") and not source.startswith((b"/dev/", b"/proc/", b"/sys/")),
                  "infocmp read an unsupported input descriptor")
            continue
        start = re.match(r"writev?\(1<([^>]+)>,", body)
        check(start is not None, "infocmp emitted an unsupported operation or output descriptor")
        destination = _descriptor(start[1])
        check(re.fullmatch(rb"pipe:\[[0-9]+\]", destination) and sink in (None, destination),
              "infocmp stdout is not one bound pipe")
        check(re.search(r"\)\s+= (?:[0-9]+|-1 (?:EINTR|EAGAIN|EWOULDBLOCK) \([^\n]*\)|"
                        r"\? ERESTARTSYS \(To be restarted if SA_RESTART is set\))$", body),
              "infocmp write returned an unsupported result")
        try:
            value, _ = _terminal_write(re.sub(r"^(writev?\(1)<[^>]+>", r"\1", body))
            check(value is not None and value[0] == 1, "infocmp write descriptor differs")
        except Exception:
            raise ProofError("infocmp output buffer is incomplete or malformed") from None
        sink, last_write = destination, row["time"]
        chunks.append(value[1])
    output = b"".join(chunks)
    check(sink is not None and 0 < len(output) <= 64 * 1024, "infocmp pipe output is missing or oversized")
    reads, eof, fds, readers = [], False, set(), set()
    for row in observed:
        match = re.match(r"(?:read|writev?)\([0-9]+<([^>]+)>,", row["body"])
        if not match or _descriptor(match[1]) != sink or row["pid"] == event["pid"]:
            continue
        check(row["pid"] in threads and birth["time"] < row["time"] < native_end["time"] and
              row["body"].startswith("read("), "infocmp pipe has an unattributed reader or writer")
        fd, _, data, ended = _read(row)
        check(fd > 2 and not (eof and data), "infocmp pipe read follows EOF or uses a standard descriptor")
        check(not ended or row["time"] > last_write, "infocmp pipe EOF preceded its writer")
        fds.add(fd)
        readers.add(row["pid"])
        reads.append(data)
        eof = eof or ended
    check(eof and len(fds) == 1 and b"".join(reads) == output,
          "native gh did not read the complete infocmp pipe byte for byte through EOF")
    return {"pid": event["pid"], "exitCode": 0, "stdoutBytes": len(output), "stdoutSHA256": SHA(output),
            "nativeReaders": sorted(readers), "nativeReadByteExact": True, "nativeReadEOF": True,
            "terminalWrites": 0, "stderrWrites": 0, "pipeIdentitySHA256": SHA(sink),
            "pipeScope": "observed_buffers_equal_and_EOF_not_physical_order_or_external_reader_exclusivity"}


def auxiliary_proof(prefix, observed, incoming, members, threads, begin, chain, ps, native_end,
                    infocmp_calls, infocmp_binary, expected_infocmp_sha256):
    """Qualify complete files for exactly the narrowly identified child shapes."""
    excluded = {ps["pid"], begin["pid"], *threads}
    children = {pid: incoming[pid] for pid in members if pid not in excluded and
                "CLONE_THREAD" not in incoming[pid]["body"]}
    pids, summary = set(), {"dispatcherZeroIoChildren": 0, "nativeZeroIoVforkChildren": 0, "infocmp": None}
    check(len(infocmp_calls) <= 1, "native gh repeated its infocmp helper")
    helper = infocmp_calls[0][0] if infocmp_calls else None
    helper_birth = incoming.get(helper["pid"]) if helper else None
    if helper:
        _file_identity(infocmp_binary, expected_infocmp_sha256)
        check(helper_birth is not None and helper["pid"] in children and helper_birth["pid"] in threads and
              begin["time"] < helper_birth["time"] < helper["time"] and _flags(helper_birth, VFORK_FLAGS | {"SIGCHLD"}),
              "infocmp lacks its exact native process birth")
        check(exec_environment(begin).get(b"TERM") == exec_environment(helper).get(b"TERM") == b"dumb",
              "infocmp terminal selection differs from native gh")
    for pid, birth in children.items():
        file = Path(str(prefix) + "." + str(pid))
        check(file.is_file() and not file.is_symlink(), "auxiliary process is missing its complete trace file")
        if helper and pid == helper["pid"]:
            summary["infocmp"] = _infocmp(observed, helper, birth, native_end, threads)
        elif birth["pid"] == begin["pid"] and chain[1][0]["time"] < birth["time"] < chain[2][0]["time"]:
            check(_flags(birth, DASH_FLAGS) and summary["dispatcherZeroIoChildren"] == 0,
                  "dispatcher zero-IO child has an unsupported birth")
            _silent_child(observed, pid, birth, chain[2][0])
            summary["dispatcherZeroIoChildren"] += 1
        elif helper and birth["pid"] in threads and begin["time"] < birth["time"] < helper_birth["time"]:
            check(_flags(birth, VFORK_FLAGS) and summary["nativeZeroIoVforkChildren"] == 0,
                  "native zero-IO vfork child has an unsupported birth")
            _silent_child(observed, pid, birth, helper_birth)
            summary["nativeZeroIoVforkChildren"] += 1
        else:
            raise ProofError("native fallback spawned an unsupported process")
        pids.add(pid)
    if helper:
        _file_identity(infocmp_binary, expected_infocmp_sha256)
        summary["infocmp"].update(executableSHA256=expected_infocmp_sha256, executableBeforeAfterEqual=True)
    summary["scope"] = "complete_selected_syscalls_no_full_PIDFD_protocol_or_physical_pipe_order_claim"
    return pids, summary
