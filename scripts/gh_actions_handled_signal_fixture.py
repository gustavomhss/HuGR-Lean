#!/usr/bin/env python3
"""Controlled gh-shaped producer: catch the requested signal, finish bytes, exit 0."""
import json
import os
from pathlib import Path
import signal
import sys
import time


def body():
    return b"".join(
        (f"{job}\tBuild\t2026-12-05T12:00:00.000Z " +
         ("##[error] original controlled Windows failure" if job == "windows" and i == 75
          else "shared original payload " * 6) + "\n").encode()
        for job in ("linux", "windows", "macos") for i in range(80))


def publish_ready(area):
    ready = area / "ready.json"
    pending = area / "ready.json.pending"
    # Existence is the observer's signal gate. Publish only a closed, complete
    # record; opening ready.json directly would expose an empty/partial file.
    with pending.open("x", encoding="utf-8") as stream:
        json.dump({"pid": os.getpid(), "timeNS": time.monotonic_ns()}, stream)
    pending.replace(ready)


def main():
    area = Path(os.environ["LAMPORT_SIGNAL_AREA"])
    signum = int(os.environ["LAMPORT_SIGNAL_NUMBER"])
    received = None

    def handled(number, _):
        nonlocal received
        received = number
        (area / "handled.json").write_text(json.dumps({
            "signal": number, "pid": os.getpid(), "timeNS": time.monotonic_ns()}))

    signal.signal(signum, handled)
    with (area / "calls.jsonl").open("a") as stream:
        stream.write(json.dumps({"argv": sys.argv[1:], "pid": os.getpid()}) + "\n")
    raw = body()
    split = raw.index(b"\n") + 1
    os.write(1, raw[:split])
    publish_ready(area)
    deadline = time.monotonic() + 8
    while received is None and time.monotonic() < deadline:
        time.sleep(.005)
    if received != signum:
        os._exit(91)
    # Make the handler completion and native exit observably distinct.
    time.sleep(.03)
    offset = split
    while offset < len(raw):
        offset += os.write(1, raw[offset:])
    (area / "exiting.json").write_text(json.dumps({"code": 0, "timeNS": time.monotonic_ns()}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
