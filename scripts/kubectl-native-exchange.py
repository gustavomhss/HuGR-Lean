"""Read-only witness that broker -> stopped collector transfer has begun.

Node's child stdio uses AF_UNIX socketpairs on qualified Linux. NETLINK_SOCK_DIAG
queries only the identified endpoints; it never opens, reads, or writes the data
channel. ABI and queue meaning: Linux man-pages sock_diag(7), UNIX domain sockets,
https://man7.org/linux/man-pages/man7/sock_diag.7.html (man-pages 6.19).
Constants/layout match Linux UAPI linux/{netlink,sock_diag,unix_diag}.h.
"""
import os
from pathlib import Path
import re
import socket
import stat
import struct
import time


def process(pid, stopped=False):
    root = Path("/proc") / str(pid)
    raw = (root / "stat").read_text()
    fields = raw[raw.rindex(")") + 2:].split()
    tasks = {}
    for task in (root / "task").iterdir():
        text = (task / "stat").read_text()
        values = text[text.rindex(")") + 2:].split()
        if stopped:
            assert values[0] == "T", "collector thread is not stopped"
        tasks[int(task.name)] = values[19]
    if stopped:
        assert fields[0] == "T", "collector is not stopped"
    return {"pid": pid, "parent": int(fields[1]), "startTimeTicks": fields[19], "tasks": tasks}


def wait_stopped(pid):
    deadline = time.monotonic() + 1
    while True:
        try:
            return process(pid, stopped=True)
        except AssertionError:
            assert time.monotonic() < deadline, "collector did not stop completely"
            time.sleep(0.001)


def endpoint(pid, fd):
    path = Path(f"/proc/{pid}/fd/{fd}")
    info = path.stat()
    assert stat.S_ISSOCK(info.st_mode), "broker channel is not a socket"
    assert os.readlink(path) == f"socket:[{info.st_ino}]"
    assert 0 < info.st_ino <= 0xffffffff
    return {"pid": pid, "fd": fd, "device": info.st_dev, "inode": info.st_ino}


def decode(raw, inode, sequence, port):
    assert len(raw) >= 32, "short diagnostic reply"
    length, kind, flags, seq, pid = struct.unpack_from("=IHHII", raw)
    assert length == len(raw) and kind == 20 and flags == 0, "incomplete/error diagnostic reply"
    assert seq == sequence and pid in (0, port), "diagnostic sequence or port mismatch"
    family, type_, state, padding, actual, low, high = struct.unpack_from("=BBBBIII", raw, 16)
    assert family == socket.AF_UNIX and type_ == socket.SOCK_STREAM and padding == 0
    assert actual == inode and (low, high) != (0xffffffff, 0xffffffff), "socket identity unavailable"
    attributes = {}
    position = 32
    while position < len(raw):
        assert position + 4 <= len(raw), "partial diagnostic attribute"
        size, name = struct.unpack_from("=HH", raw, position)
        assert size >= 4 and position + size <= len(raw) and name not in attributes
        attributes[name] = raw[position + 4:position + size]
        aligned = (size + 3) & ~3
        assert position + aligned <= len(raw) and not any(raw[position + size:position + aligned])
        position += aligned
    assert 4 in attributes and len(attributes[4]) == 8, "receive queue length missing"
    queued, send = struct.unpack("=II", attributes[4])
    assert 2 not in attributes or len(attributes[2]) == 4
    peer = struct.unpack("=I", attributes[2])[0] if 2 in attributes else None
    return {"inode": actual, "cookie": [low, high], "state": state, "peerInode": peer,
            "queuedBytes": queued, "sendQueue": send, "attributes": {str(key): value.hex() for key, value in attributes.items()}}


def query(inode, cookie=None):
    # An exact inode query, never a dump of unrelated host sockets.
    with socket.socket(socket.AF_NETLINK, socket.SOCK_RAW, 4) as diagnostic:
        diagnostic.bind((0, 0))
        diagnostic.settimeout(1)
        port = diagnostic.getsockname()[0]
        sequence = time.monotonic_ns() & 0xffffffff
        identity = cookie or [0xffffffff, 0xffffffff]
        body = struct.pack("=BBHIIIII", socket.AF_UNIX, 0, 0, 0xffffffff, inode, 0x14, *identity)
        request = struct.pack("=IHHII", 16 + len(body), 20, 1, sequence, port) + body
        assert diagnostic.sendto(request, (0, 0)) == len(request)
        raw, ancillary, flags, sender = diagnostic.recvmsg(4096)
        assert sender == (0, 0) and not ancillary and flags == 0, "non-kernel or truncated diagnostic reply"
        result = decode(raw, inode, sequence, port)
        if cookie is not None:
            assert result["cookie"] == cookie, "socket cookie changed"
        result.update(requestHex=request.hex(), replyHex=raw.hex(), sequence=sequence, netlinkPort=port,
                      kernelSender=list(sender))
        return result


def bind(collector, broker):
    stopped = process(collector, stopped=True)
    owner = process(broker)
    assert owner["parent"] == collector, "broker is not this collector's child"
    writer = endpoint(broker, 1)
    sender = query(writer["inode"])
    assert sender["state"] == 1 and sender["peerInode"], "broker stdout is not a connected socket"
    matches = []
    for descriptor in Path(f"/proc/{collector}/fd").iterdir():
        try:
            info = endpoint(collector, int(descriptor.name))
            if info["inode"] == sender["peerInode"]:
                matches.append(info)
        except (OSError, AssertionError):
            continue
    assert len(matches) == 1, "collector endpoint is missing or ambiguous"
    receiver = query(matches[0]["inode"])
    assert receiver["state"] == 1 and receiver["peerInode"] == writer["inode"]
    assert receiver["queuedBytes"] == 0, "exchange began before the intended release boundary"
    assert process(collector, stopped=True) == stopped and process(broker) == owner
    assert endpoint(broker, 1) == writer and endpoint(collector, matches[0]["fd"]) == matches[0]
    return {"collector": stopped, "broker": owner, "writer": writer, "reader": matches[0],
            "initialWriter": sender, "initialReader": receiver}


def observe(binding):
    collector, broker = binding["collector"]["pid"], binding["broker"]["pid"]
    assert process(collector, stopped=True) == binding["collector"], "collector generation or task set changed"
    assert process(broker) == binding["broker"], "broker generation changed"
    assert endpoint(collector, binding["reader"]["fd"]) == binding["reader"], "receiver FD was rebound"
    receiver = query(binding["reader"]["inode"], binding["initialReader"]["cookie"])
    # The broker may finish send_original and close its stdout endpoint while
    # waiting for the reply. Pending bytes on the SAME stopped receiver still
    # prove transfer began; closure cannot create bytes in that incoming queue.
    assert receiver["peerInode"] in (None, 0, binding["writer"]["inode"]), "receiver peer changed"
    assert receiver["state"] in (1, 7), "unexpected receiver state"
    writer = None
    if receiver["peerInode"]:
        writer = query(binding["writer"]["inode"], binding["initialWriter"]["cookie"])
        assert writer["peerInode"] == binding["reader"]["inode"], "reciprocal peer changed"
    assert process(collector, stopped=True) == binding["collector"]
    assert process(broker) == binding["broker"]
    assert endpoint(collector, binding["reader"]["fd"]) == binding["reader"]
    return {"receiver": receiver, "writer": writer, "collectorRevalidated": True, "brokerRevalidated": True,
            "readerRevalidated": True, "peerState": "connected" if receiver["peerInode"] else "closed after initial binding",
            "exchangeStarted": receiver["queuedBytes"] > 0, "observedWithoutReadingChannel": True}


def assert_deadline(witness):
    release, before, after = (witness[key] for key in ("releaseMonotonicNs", "killCallBeforeNs", "killCallAfterNs"))
    assert all(type(value) is int and value >= 0 for value in (release, before, after))
    assert release <= before <= after, "non-monotonic exchange timing"
    assert witness["terminalStillEmpty"] is True, "terminal was already released"
    assert after - release < 1_500_000_000, "kill missed the exchange phase"
