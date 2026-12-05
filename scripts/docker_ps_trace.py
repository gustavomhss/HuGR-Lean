"""Strict developer-only decoder for Docker's own exec/write events in strace.

Never traces environment values. clone/clone3 identify Go runtime threads.
Unknown, truncated, unfinished, or multi-writer streams fail this proof.
"""
import pathlib
import re

HEX = r"(?:\\x[0-9a-fA-F]{2})*"
STRING = re.compile('"(' + HEX + ')"')


class TraceIncomplete(Exception):
    """The live tracer has not yet flushed the command boundary."""


def decode(value):
    assert re.fullmatch(HEX, value), "Unknown strace string encoding"
    return bytes.fromhex(value.replace("\\x", ""))


def events(prefix):
    result = []
    for file in prefix.parent.glob(prefix.name + ".[0-9]*"):
        pid = int(file.name.rsplit(".", 1)[1])
        unfinished = None
        content = file.read_text()
        if content and not content.endswith("\n"):
            raise TraceIncomplete(file.name)
        for index, raw in enumerate(content.splitlines()):
            match = re.fullmatch(r"(\d+)\.(\d+) (.*)", raw)
            assert match, ("Unknown trace line", file.name, raw)
            timestamp = int(match[1]) * 1_000_000_000 + int(match[2].ljust(9, "0"))
            body = match[3]
            if "<unfinished ...>" in body:
                assert unfinished is None, "Overlapping unfinished syscalls"
                unfinished = (timestamp, index, body.replace("<unfinished ...>", ""))
                continue
            resumed = re.match(r"<\.\.\. ([a-z_0-9]+) resumed>(.*)", body)
            if resumed:
                assert unfinished and unfinished[2].startswith(resumed[1] + "("), "Unmatched resumed syscall"
                timestamp, index, before = unfinished
                body, unfinished = before + resumed[2], None
            result.append({"pid": pid, "time": timestamp, "index": index, "body": body})
        if unfinished is not None:
            raise TraceIncomplete(file.name)
    return sorted(result, key=lambda event: (event["time"], event["pid"], event["index"]))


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
    simple = re.fullmatch(r'write\((\d+), "(' + HEX + r')", (\d+)\)\s+= (-?\d+)(?: .*)?', body)
    if simple:
        fd, payload, requested, written = int(simple[1]), decode(simple[2]), int(simple[3]), int(simple[4])
        assert requested == len(payload), "Truncated write buffer"
    else:
        vector = re.fullmatch(r"writev\((\d+), \[(.*)\], (\d+)\)\s+= (-?\d+)(?: .*)?", body)
        assert vector, ("Unknown or truncated native write", body)
        item = re.compile(r'\{iov_base="(' + HEX + r')", iov_len=(\d+)\}')
        parts = list(item.finditer(vector[2]))
        assert ", ".join(part[0] for part in parts) == vector[2], "Unknown writev buffers"
        assert len(parts) == int(vector[3]), "Truncated writev vector"
        assert all(len(decode(part[1])) == int(part[2]) for part in parts), "Truncated writev buffer"
        fd, payload, written = int(vector[1]), b"".join(decode(part[1]) for part in parts), int(vector[4])
        requested = len(payload)
    assert written <= requested, "Invalid write return length"
    return fd, payload[:max(0, written)]


def docker_executions(prefix, docker):
    observed = events(prefix)
    paths = {str(docker).encode(), str(docker.resolve()).encode()}
    runs = []
    for begin in observed:
        launched = executable(begin)
        if launched is None or launched[0] not in paths:
            continue
        members, writes, exit_code = {begin["pid"]}, {1: [], 2: []}, None
        for event in observed:
            if event["time"] < begin["time"] or event["pid"] not in members:
                continue
            body = event["body"]
            current_exec = executable(event)
            if current_exec is not None:
                assert event is begin, "Docker member replaced its executable; output attribution declined"
                continue
            if body.startswith(("clone(", "clone3(")):
                child = re.fullmatch(r"clone3?\(.*\)\s+= (\d+|-1 [A-Z0-9_]+ \(.*\))", body)
                assert child, ("Unknown native thread creation", body)
                if child[1].isdigit():
                    assert "CLONE_THREAD" in body, "Native Docker forked a separate process; attribution declined"
                    members.add(int(child[1]))
                continue
            write = output_write(body)
            if write is not None:
                if write[0] in writes and write[1]:
                    writes[write[0]].append((event["pid"], write[1]))
                continue
            exit_event = re.fullmatch(r"exit_group\((\d+)\)\s+= \?", body)
            if exit_event:
                exit_code = int(exit_event[1])
                break
            if re.fullmatch(r"--- SIG[A-Z0-9]+(?: \{.*\})? ---", body):
                continue
            if body.startswith("execve(") and re.search(r"= -1 [A-Z0-9_]+ \(.*\)$", body):
                continue
            raise AssertionError(("Unknown event in native Docker process", body))
        if exit_code is None:
            raise TraceIncomplete("Docker exit boundary " + str(begin["pid"]))
        for fd, stream in writes.items():
            assert len({pid for pid, _ in stream}) <= 1, ("Ambiguous multiple native writers", fd)
        runs.append({"pid": begin["pid"], "threads": sorted(members),
                     "argv": [item.decode("utf-8") for item in launched[1]],
                     "stdout": b"".join(data for _, data in writes[1]),
                     "stderr": b"".join(data for _, data in writes[2]), "status": exit_code})
    return runs
