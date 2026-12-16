#!/usr/bin/env python3
"""Deterministic replay executable. This is deliberately NOT a native kubectl.

The test copies this file to an isolated PATH as kubectl, then activates the
installed product normally. Real bytes come from hash-verified prior captures.
Fault variants are explicitly synthetic process/protocol controls.
"""
import hashlib
import fcntl
import json
import os
from pathlib import Path
import signal
import sys
import time


def journal(path, event):
    with path.open("a") as output:
        output.write(json.dumps(event, sort_keys=True) + "\n")
        output.flush()
        os.fsync(output.fileno())


def write(fd, data):
    while data:
        written = os.write(fd, data[:16384])
        data = data[written:]


def publish_ready(area):
    # Readers poll for existence and immediately parse the PID. Publish it
    # only after closing the file, in the same per-invocation directory.
    pending = area / "ready.tmp"
    pending.write_text(str(os.getpid()))
    pending.replace(area / "ready")


def descriptor_flags():
    values = {}
    for fd in range(3):
        try:
            values[str(fd)] = {"open": True, "statusFlags": fcntl.fcntl(fd, fcntl.F_GETFL)}
        except OSError as error:
            values[str(fd)] = {"open": False, "errno": error.errno}
    return values


def main():
    signal.signal(signal.SIGINT, signal.SIG_DFL)
    config = json.loads(Path(os.environ["KUBECTL_NATIVE_REPLAY_CONFIG"]).read_text())
    area = Path(config["area"])
    log = area / "emitter.jsonl"
    body = Path(config["fixture"]).read_bytes()
    assert hashlib.sha256(body).hexdigest() == config["fixtureSha256"]
    mode = config.get("mode", "success")
    journal(log, {"event": "start", "pid": os.getpid(), "parent": os.getppid(), "argv": sys.argv,
                  "descriptorFlags": descriptor_flags(),
                  "mode": mode, "fixtureSha256": config["fixtureSha256"], "executableKind": "deterministic replay"})
    status, error = 0, b""
    if mode in ("one-pod", "empty"):
        value = json.loads(body)
        value["items"] = value["items"][:1] if mode == "one-pod" else []
        body = (json.dumps(value, indent=4) + "\n").encode()
    elif mode == "partial-failure":
        body, error, status = body[:len(body) // 2], b"controlled partial stdout failure\n", 17
    elif mode == "warning":
        error = b"Warning: controlled deterministic replay warning\n"
    elif mode == "invalid-utf8":
        body += b"\xff"
    elif mode == "control":
        body += b"\x1b[0m"
    elif mode == "oversize":
        body += b" " * (4 * 1024 * 1024 + 1 - len(body))
    elif mode in ("signal-int", "signal-term"):
        body = body[:4096]
    journal(log, {"event": "payload", "stdoutSha256": hashlib.sha256(body).hexdigest(),
                  "stdoutBytes": len(body), "stderrSha256": hashlib.sha256(error).hexdigest(),
                  "stderrBytes": len(error), "plannedStatus": status})
    (area / "original.stdout").write_bytes(body)
    (area / "original.stderr").write_bytes(error)
    if mode == "closed-after-start":
        journal(log, {"event": "gate-before-output"})
        publish_ready(area)
        deadline = time.monotonic() + 15
        while not (area / "release").is_file():
            assert time.monotonic() < deadline, "replay producer not released"
            time.sleep(0.005)
    if mode in ("kill-during", "kill-after"):
        split = min(32768, len(body) // 2)
        write(1, body[:split])
        journal(log, {"event": "gate", "prefixBytes": split})
        publish_ready(area)
        deadline = time.monotonic() + 15
        while not (area / "release").is_file():
            assert time.monotonic() < deadline, "replay producer not released"
            time.sleep(0.005)
        write(1, body[split:])
    else:
        write(1, body)
    write(2, error)
    if mode in ("signal-int", "signal-term"):
        sig = signal.SIGINT if mode == "signal-int" else signal.SIGTERM
        signal.signal(sig, signal.SIG_DFL)
        journal(log, {"event": "self-signal", "signal": int(sig)})
        os.kill(os.getpid(), sig)
        raise AssertionError("signal did not terminate replay")
    journal(log, {"event": "exit", "code": status})
    return status


if __name__ == "__main__":
    try:
        sys.exit(main())
    except BrokenPipeError:
        os._exit(1)
