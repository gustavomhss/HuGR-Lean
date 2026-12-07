"""A delayed complete reader must retain native descriptor flags and bytes.

This is an installed deterministic process control, not a native kubectl/API
measurement. The parent owns the pipe and selects its initial flags. /proc and
the emitter's F_GETFL receipt independently observe the flags before writing.
"""
import fcntl
import importlib
import json
import os
from pathlib import Path
import select
import struct
import subprocess
import termios
import time

common = importlib.import_module("kubectl-native-common")
replay = importlib.import_module("kubectl-native-replay")
exchange = importlib.import_module("kubectl-native-exchange")
COMMAND = "kubectl get pods -n cart -l app=cart -o json"


def queued(fd):
    return struct.unpack("I", fcntl.ioctl(fd, termios.FIONREAD, struct.pack("I", 0)))[0]


def snapshot(pid, child_pid):
    before = exchange.process(pid)
    parent, chain = before, []
    while parent["pid"] != child_pid:
        assert parent["pid"] not in chain and len(chain) < 16 and parent["parent"] > 1
        chain.append(parent["pid"])
        parent = exchange.process(parent["parent"])
    fds = {}
    for fd in (1, 2):
        path = Path(f"/proc/{pid}/fd/{fd}")
        info = path.stat()
        raw = Path(f"/proc/{pid}/fdinfo/{fd}").read_text()
        flags = int(next(line.split()[1] for line in raw.splitlines() if line.startswith("flags:")), 8)
        fds[str(fd)] = {"device": info.st_dev, "inode": info.st_ino, "target": os.readlink(path),
                        "flags": flags, "fdinfo": raw}
    assert exchange.process(pid) == before, "producer generation changed at descriptor boundary"
    return {"process": before, "rootPid": child_pid, "ancestorChain": chain, "fds": fds}


def drain(fd, output, timeout):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if select.select([fd], [], [], 0.02)[0]:
            data = os.read(fd, 65536)
            if not data:
                return True
            output.extend(data)
    return False


def capture(shell, env, fixture, area, nonblocking):
    replay.configure(Path(env["KUBECTL_NATIVE_REPLAY_CONFIG"]), area, fixture, "closed-after-start")
    read, write = os.pipe()
    receipt = {"command": COMMAND, "nonblockingSupplied": nonblocking, "merged": True}
    try:
        flags = fcntl.fcntl(write, fcntl.F_GETFL)
        if nonblocking:
            fcntl.fcntl(write, fcntl.F_SETFL, flags | os.O_NONBLOCK)
        supplied = fcntl.fcntl(write, fcntl.F_GETFL)
        info, capacity = os.fstat(write), fcntl.fcntl(write, fcntl.F_GETPIPE_SZ)
        receipt.update(suppliedFlags=supplied,
                       pipe={"device": info.st_dev, "inode": info.st_ino, "capacity": capacity})
        assert len(fixture.read_bytes()) > capacity, "control needs a document larger than its pipe"
        child = subprocess.Popen([str(shell), "-c", COMMAND], env=env, stdin=subprocess.DEVNULL, stdout=write, stderr=write)
    except BaseException as error:
        os.close(read)
        os.close(write)
        receipt["failure"] = {"type": type(error).__name__, "message": str(error), "started": False}
        common.save(area / "receipt.json", receipt)
        raise
    os.close(write)
    body, eof, forced = bytearray(), False, False
    try:
        deadline = time.monotonic() + 5
        while not (area / "ready").is_file():
            assert child.poll() is None and time.monotonic() < deadline, "producer did not reach pre-write gate"
            time.sleep(0.005)
        receipt["snapshot"] = snapshot(int((area / "ready").read_text()), child.pid)
        common.save(area / "descriptor-boundary.json", receipt)
        (area / "release").write_text("release\n")
        deadline = time.monotonic() + 3
        while queued(read) < capacity and child.poll() is None:
            assert time.monotonic() < deadline, "producer did not fill the controlled pipe"
            time.sleep(0.005)
        if nonblocking:
            # The deliberate nonblocking producer owns EAGAIN. Do not start a
            # reader that could hide it, and never coerce its flags to blocking.
            child.wait(timeout=3)
        else:
            time.sleep(0.05)
        receipt["queueBeforeRead"] = queued(read)
        receipt["statusBeforeRead"] = child.poll()
        receipt["readerDelaySeconds"] = 0 if nonblocking else 0.05
        eof = drain(read, body, 10)
        assert eof, "delayed complete reader did not reach EOF"
        child.wait(timeout=3)
    except BaseException as error:
        receipt["failure"] = {"type": type(error).__name__, "message": str(error)}
        raise
    finally:
        (area / "release").write_text("release\n")
        if child.poll() is None:
            forced = True
            child.kill()
        child.wait(timeout=3)
        if not eof:
            eof = drain(read, body, 1)
        os.close(read)
        receipt.update(status=child.returncode, forcedTermination=forced, eof=eof,
                       stdout=common.record(area / "stdout.bin", bytes(body)), stderr=None)
        log = area / "emitter.jsonl"
        receipt["journal"] = [json.loads(line) for line in log.read_text().splitlines()] if log.exists() else []
        common.save(area / "receipt.json", receipt)
    return receipt


def verify(receipt):
    assert receipt["eof"] and not receipt["forcedTermination"] and "failure" not in receipt
    starts = [row for row in receipt["journal"] if row["event"] == "start"]
    assert len(starts) == 1 and starts[0]["pid"] == receipt["snapshot"]["process"]["pid"]
    expected, pipe = receipt["suppliedFlags"], receipt["pipe"]
    assert bool(expected & os.O_NONBLOCK) == receipt["nonblockingSupplied"]
    assert receipt["queueBeforeRead"] == pipe["capacity"], "delayed reader did not observe a full pipe"
    for fd in ("1", "2"):
        observed = receipt["snapshot"]["fds"][fd]
        assert (observed["device"], observed["inode"]) == (pipe["device"], pipe["inode"]), "native output descriptor was rebound"
        assert observed["target"] == f"pipe:[{pipe['inode']}]"
        assert observed["flags"] & ~os.O_CLOEXEC == expected, "native descriptor flags changed"
        assert starts[0]["descriptorFlags"][fd] == {"open": True, "statusFlags": expected}, "producer flags differ from boundary receipt"


def prove(native_shell, configured, env, fixture, directory):
    pairs = []
    for nonblocking in (False, True):
        rows = []
        for label, shell in (("native", native_shell), ("active", configured)):
            call_env = dict(env)
            if label == "native":
                call_env["PATH"] = ":".join(part for part in env["PATH"].split(":") if "/hugr-lean/global/" not in part)
            area = directory / ("nonblocking" if nonblocking else "blocking") / label
            rows.append(capture(shell, call_env, fixture, area, nonblocking))
        for row in rows:
            verify(row)
        assert rows[0]["command"] == rows[1]["command"]
        assert rows[0]["pipe"]["capacity"] == rows[1]["pipe"]["capacity"]
        assert rows[0]["status"] == rows[1]["status"], "delayed complete reader changed native exit"
        assert rows[0]["stdout"]["sha256"] == rows[1]["stdout"]["sha256"], "delayed complete reader changed native bytes"
        if not nonblocking:
            assert all(row["status"] == 0 and row["stdout"]["sha256"] == common.sha(fixture.read_bytes()) for row in rows)
        pairs.append({"nonblockingSupplied": nonblocking, "rows": rows})
    common.save(directory / "descriptor-proof.json", {"scope": "deterministic merged pipe and delayed complete reader", "pairs": pairs})
    return pairs
