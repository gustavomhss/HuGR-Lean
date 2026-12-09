"""Strict developer-only decoder for Docker's own exec/write events in strace.

Never traces environment values. clone/clone3 identify Go runtime threads.
Unknown, truncated, unfinished, or ambiguously ordered streams fail this proof.
New captures use one -f output: unfinished/resumed records bound each syscall
in recorder order. Wall-clock timestamps never establish cross-thread order.
Legacy -ff captures still require one writer per stream.
"""
import pathlib
import re

from docker_strace_capture import certificates
from docker_strace_proof import ObserverIncomplete

HEX = r"(?:\\x[0-9a-fA-F]{2})*"
STRING = re.compile('"(' + HEX + ')"')
SYSCALLS = "execve,execveat,write,writev,exit,exit_group,clone,clone3,fork,vfork,close,close_range,dup,dup2,dup3,fcntl,unshare"


def trace_arguments(prefix):
    # A status filter would delay entry records until return and destroy this
    # proof. Keep all statuses and one shared output, not -ff or log merging.
    return ["-qq", "-f", "-ttt", "-s", "1048576", "-xx", "-e", "trace=" + SYSCALLS, "-o", str(prefix)]


class TraceIncomplete(Exception):
    """The live tracer has not yet flushed the command boundary."""


class ObservedEvents(list):
    def __init__(self, rows, checkpoint):
        super().__init__(rows)
        self.observer_checkpoint = checkpoint


def decode(value):
    assert re.fullmatch(HEX, value), "Unknown strace string encoding"
    return bytes.fromhex(value.replace("\\x", ""))


def trace_records(prefix):
    separate = sorted(prefix.parent.glob(prefix.name + ".[0-9]*"))
    shared = prefix.is_file()
    assert not (shared and separate), "Mixed shared and per-thread traces"
    result = []
    for file in [prefix] if shared else separate:
        content = file.read_bytes().decode("utf-8")
        if content and not content.endswith("\n"):
            raise TraceIncomplete(file.name)
        offset = 0
        for index, raw in enumerate(content.splitlines(keepends=True)):
            line = raw[:-1]
            if shared:
                leading = re.fullmatch(r"(\d+)\s+(.*)", line)
                assert leading, ("Missing shared-trace PID", file.name, index + 1)
                pid, line = int(leading[1]), leading[2]
            else:
                pid = int(file.name.rsplit(".", 1)[1])
            match = re.fullmatch(r"(\d+)\.(\d{1,9}) (.*)", line)
            assert match and pid > 0, ("Unknown trace line", file.name, index + 1)
            timestamp = int(match[1]) * 1_000_000_000 + int(match[2].ljust(9, "0"))
            result.append({"pid": pid, "time": timestamp, "index": index, "body": match[3], "raw": raw, "offset": offset})
            offset += len(raw.encode("utf-8"))
    return shared, result


def events(prefix, *, legacy_mcp_nonreturning_exit=False):
    shared, records = trace_records(prefix)
    try:
        approved = certificates(prefix, b"".join(r["raw"].encode("utf-8") for r in records)) if shared else {}
    except ObserverIncomplete as error:
        raise TraceIncomplete(str(error)) from error
    result, unfinished, closed_nonreturning = [], {}, set()
    for record in records:
        pid, body, index = record["pid"], record["body"], record["index"]
        assert pid not in closed_nonreturning, "Record after nonreturning terminal boundary"
        start, timestamp = index, record["time"]
        nonreturning = None
        if record["offset"] in approved:
            assert pid not in unfinished, "Certified entry cannot hide an unfinished syscall"
            assert body == "???( <unfinished ...>"
            result.append({"pid": pid, "time": timestamp, "index": index, "start": index, "finish": index,
                           "body": body, "shared": shared, "cancelledEntry": approved[record["offset"]]})
            continue
        if body.endswith("<unfinished ...>"):
            assert pid not in unfinished, "Overlapping unfinished syscalls in one thread"
            # strace's formatter adds this one space with the marker. Remove
            # only that exact delimiter; raw records and offsets stay intact.
            assert body.endswith(" <unfinished ...>"), "Malformed unfinished syscall marker"
            unfinished[pid] = (timestamp, index, body.removesuffix(" <unfinished ...>"))
            continue
        resumed = re.fullmatch(r"<\.\.\. ([a-z_0-9]+) resumed>(.*)", body)
        if resumed:
            pending = unfinished.pop(pid, None)
            assert pending and pending[2].startswith(resumed[1] + "("), "Unmatched resumed syscall"
            timestamp, start, before = pending
            body = before + resumed[2]
        else:
            pending = unfinished.get(pid)
            # Legacy MCP -ff captures can end a nonreturning exit_group(0)
            # directly with the same TID's terminal wait record. Admit only the
            # observed adjacent zero-exit pair; no syscall return is invented.
            # Shared Docker traces and default callers retain their old gate.
            if (legacy_mcp_nonreturning_exit and not shared and pending
                    and pending[2] == "exit_group(0" and index == pending[1] + 1
                    and body == "+++ exited with 0 +++"):
                assert timestamp >= pending[0], "Reversed nonreturning terminal boundary"
                unfinished.pop(pid)
                closed_nonreturning.add(pid)
                nonreturning = {"entryIndex": pending[1], "terminalIndex": index,
                                "entry": pending[2] + " <unfinished ...>", "terminal": body}
            else:
                assert pid not in unfinished or body.startswith("--- SIG"), "New syscall before pending return"
        event = {"pid": pid, "time": timestamp, "index": start, "body": body,
                 "start": start, "finish": index, "shared": shared}
        if nonreturning is not None:
            event["nonreturningExit"] = nonreturning
        result.append(event)
    if unfinished:
        raise TraceIncomplete("Unfinished syscall in threads " + str(sorted(unfinished)))
    key = (lambda event: event["start"]) if shared else (lambda event: (event["time"], event["pid"], event["index"]))
    return ObservedEvents(sorted(result, key=key), getattr(approved, "checkpoint", None))


def executable(event):
    body = event["body"]
    if not body.startswith("execve(") or not re.search(r"= 0$", body):
        return None
    match = re.fullmatch(r'execve\("(' + HEX + r')", \[(.*)\], .*\)\s+= 0', body)
    assert match, ("Unknown successful execve", body)
    arguments = STRING.findall(match[2])
    assert ", ".join('"' + item + '"' for item in arguments) == match[2], "Truncated or unknown argv"
    return decode(match[1]), [decode(item) for item in arguments]


def output_write(body):
    if not body.startswith(("write(", "writev(")):
        return None
    simple = re.fullmatch(r'write\((\d+), "(' + HEX + r')", (\d+)\s*\)\s+= (-?\d+)(?: .*)?', body)
    if simple:
        fd, payload, requested, written = int(simple[1]), decode(simple[2]), int(simple[3]), int(simple[4])
        assert requested == len(payload), "Truncated write buffer"
    else:
        vector = re.fullmatch(r"writev\((\d+), \[(.*)\], (\d+)\s*\)\s+= (-?\d+)(?: .*)?", body)
        assert vector, ("Unknown or truncated native write", body)
        item = re.compile(r'\{iov_base="(' + HEX + r')", iov_len=(\d+)\}')
        parts = list(item.finditer(vector[2]))
        assert ", ".join(part[0] for part in parts) == vector[2], "Unknown writev buffers"
        assert len(parts) == int(vector[3]), "Truncated writev vector"
        assert all(len(decode(part[1])) == int(part[2]) for part in parts), "Truncated writev buffer"
        fd, payload, written = int(vector[1]), b"".join(decode(part[1]) for part in parts), int(vector[4])
        requested = len(payload)
    assert written <= requested, "Invalid write return length"
    assert fd not in (1, 2) or written >= 0, "Failed native output write; proof declined"
    return fd, payload[:max(0, written)]


def restart_transition(event, process, pending):
    """Admit only the observed shared-trace Go SIGURG / exact full-write restart."""
    pid, body = event["pid"], event["body"]
    if pid in pending:
        call, count, previous, signalled = pending[pid]
        assert event["start"] > previous, "Overlapping restarted write"
        if not signalled:
            assert event["start"] == event["finish"], "Ambiguous restart signal"
            signal = re.fullmatch(r"--- SIGURG \{si_signo=SIGURG, si_code=SI_TKILL, si_pid=(\d+), si_uid=\d+\} ---", body)
            assert signal and int(signal[1]) == process, "Restart lacks same-process SIGURG"
            pending[pid] = (call, count, event["finish"], True)
            return True
        assert re.fullmatch(re.escape(call) + r"\s+= " + str(count), body), "Restart lacks exact successful write"
        del pending[pid]
        return False  # Count bytes only at the successful return.
    suffix = " = ? ERESTARTSYS (To be restarted if SA_RESTART is set)"
    if not body.endswith(suffix):
        return False
    match = re.fullmatch(r'(write\(([12]), "(' + HEX + r')", (\d+)\s*\))\s+= \? ERESTARTSYS \(To be restarted if SA_RESTART is set\)', body)
    assert event["shared"] and event["start"] == event["finish"] and match, "Unknown restart observation"
    count = int(match[4])
    assert count > 0 and len(decode(match[3])) == count, "Truncated restart buffer"
    pending[pid] = (match[1], count, event["finish"], False)
    return True


def child_pid(body):
    if not body.startswith(("clone(", "clone3(", "fork(", "vfork(")):
        return None
    match = re.fullmatch(r"(?:clone3?|v?fork)\(.*\)\s+= (\d+|-1 [A-Z0-9_]+ \(.*\))", body)
    assert match, "Unknown process/thread creation"
    return int(match[1]) if match[1].isdigit() else None


def thread_flags(body):
    match = re.search(r"\bflags=([A-Z0-9_|]+)(?:[,})])", body)
    return set(match[1].split("|")) if match else set()


def verify_writer_origins(observed):
    # Foreign host processes have different endpoints even if the fd number
    # matches. Recognize their generations, but never add their output to Docker.
    live, seen = {}, set()
    for event in observed:
        pid, body = event["pid"], event["body"]
        if executable(event) is not None:
            assert pid in live or pid not in seen, "Exec in reused TID without creation receipt"
            group = live.get(pid, pid)
            live = {tid: owner for tid, owner in live.items() if owner != group}
            live[pid] = pid
            seen.add(pid)
        child = child_pid(body)
        if child is not None:
            assert pid in live and child not in live, "Missing or reused process/thread origin"
            live[child] = live[pid] if "CLONE_THREAD" in thread_flags(body) else child
            seen.add(child)
        if re.match(r"writev?\([12],", body):
            assert pid in live, "Output writer lacks observed process/thread origin"
        if re.fullmatch(r"exit_group\(\d+\)\s+= \?", body):
            group = live.get(pid)
            live = {tid: owner for tid, owner in live.items() if owner != group}
        elif re.fullmatch(r"exit\(\d+\)\s+= \?", body):
            live.pop(pid, None)


def descriptor_event(body):
    # Closing/rebinding stdout/stderr or splitting the shared descriptor table
    # invalidates attribution. Unrelated descriptor operations remain visible.
    if not body.startswith(("close(", "close_range(", "dup(", "dup2(", "dup3(", "fcntl(", "unshare(")):
        return False
    returned = re.search(r"\)\s+= (-?(?:0x[0-9a-f]+|\d+))(?: (?:[A-Z0-9_]+ \(.*\)|\(flags .*\)))?$", body)
    assert returned, "Unknown descriptor operation"
    assert not body.startswith("unshare("), "Native descriptor-table unshare; attribution declined"
    assert not re.match(r"close\([12]\)", body), "Native output descriptor closed"
    if body.startswith("close_range("):
        first = re.match(r"close_range\((\d+),", body)
        assert first and int(first[1]) > 2, "Native output descriptor range closed"
        assert "CLOSE_RANGE_UNSHARE" not in body, "Native descriptor-table split; attribution declined"
    if body.startswith(("dup(", "dup2(", "dup3(")) or re.match(r"fcntl\(\d+, F_DUPFD", body):
        assert int(returned[1], 0) not in (1, 2), "Native output descriptor rebound"
    return True


def ordered_output(stream, shared, boundary, fd):
    if not shared:
        assert len({event["pid"] for event, _ in stream}) <= 1, ("Ambiguous multiple native writers", fd)
    else:
        previous = -1
        for event, _ in stream:
            assert previous < event["start"], ("Overlapping native output writes", fd)
            assert event["finish"] < boundary, "Native write crosses the exit boundary"
            previous = event["finish"]
    return b"".join(payload for _, payload in stream)


def docker_executions(prefix, docker):
    observed = events(prefix)
    verify_writer_origins(observed)
    paths = {str(docker).encode(), str(docker.resolve()).encode()}
    runs = []
    for position, begin in enumerate(observed):
        launched = executable(begin)
        if launched is None or launched[0] not in paths:
            continue
        members, threads, retired = {begin["pid"]}, {begin["pid"]}, set()
        native_records = set()
        writes, exit_code, boundary = {1: [], 2: []}, None, None
        pending_restarts = {}
        for event in observed[position:]:
            assert event["pid"] not in retired, "Native TID reused after exit; attribution declined"
            if event["pid"] not in members:
                continue
            native_records.update(((event["pid"], event["start"]), (event["pid"], event["finish"])))
            body = event["body"]
            if restart_transition(event, begin["pid"], pending_restarts):
                continue
            if "cancelledEntry" in event:
                continue
            current_exec = executable(event)
            if current_exec is not None:
                assert event is begin, "Docker member replaced its executable; output attribution declined"
                continue
            if body.startswith(("clone(", "clone3(", "fork(", "vfork(")):
                child = child_pid(body)
                if child is not None:
                    assert {"CLONE_THREAD", "CLONE_FILES"} <= thread_flags(body), "Native Docker forked or split descriptors; attribution declined"
                    assert child not in threads, "Native TID reused; attribution declined"
                    members.add(child)
                    threads.add(child)
                continue
            write = output_write(body)
            if write is not None:
                if write[0] in writes and write[1]:
                    writes[write[0]].append((event, write[1]))
                continue
            exit_event = re.fullmatch(r"exit_group\((\d+)\)\s+= \?", body)
            if exit_event:
                assert not pending_restarts, "Unresolved native write restart at group exit"
                exit_code = int(exit_event[1])
                boundary = event
                break
            if re.fullmatch(r"exit\(\d+\)\s+= \?", body):
                members.remove(event["pid"])
                retired.add(event["pid"])
                continue
            if descriptor_event(body):
                continue
            if re.fullmatch(r"--- SIG[A-Z0-9]+(?: \{.*\})? ---", body):
                continue
            if body.startswith("execve(") and re.search(r"= -1 [A-Z0-9_]+ \(.*\)$", body):
                continue
            raise AssertionError(("Unknown event in native Docker process", body))
        if exit_code is None:
            raise TraceIncomplete("Docker exit boundary " + str(begin["pid"]))
        runs.append({"pid": begin["pid"], "threads": sorted(threads),
                     "argv": [item.decode("utf-8") for item in launched[1]],
                     "stdout": ordered_output(writes[1], begin["shared"], boundary["start"], 1),
                     "stderr": ordered_output(writes[2], begin["shared"], boundary["start"], 2), "status": exit_code,
                     "traceBoundary": {"shared": begin["shared"], "records": sorted(native_records)}})
        if observed.observer_checkpoint is not None:
            runs[-1]["observerCheckpoint"] = observed.observer_checkpoint
    return runs


def retain_native_trace(prefix, destination, sources):
    shared, records = trace_records(prefix)
    native_records = {tuple(record) for source in sources for record in source["traceBoundary"]["records"]}
    selected = [record for record in records if (record["pid"], record["index"]) in native_records]
    if shared:
        # Preserve exact recorder lines and relative order, excluding host or
        # provider writes and earlier/later generations that reuse a native TID.
        destination.write_text("".join(record["raw"] for record in selected))
    else:
        by_pid = {}
        for record in selected:
            by_pid.setdefault(record["pid"], []).append(record["raw"])
        for pid, lines in by_pid.items():
            pathlib.Path(str(destination) + "." + str(pid)).write_text("".join(lines))
