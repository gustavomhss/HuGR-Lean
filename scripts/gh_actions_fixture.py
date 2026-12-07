"""Controlled producer for boundary faults; this is not a native gh compatibility claim."""
import json
import os
from pathlib import Path
import time


def matrix_bytes():
    rows = []
    for job in ("build (ubuntu-latest)", "build (windows-latest)", "build (macos-latest)"):
        rows.append(f"{job}\tUNKNOWN STEP\t2026-12-01T12:00:00.0000000Z ##[group]Run go test ./...\n")
        for index in range(120):
            rows.append(f"{job}\tUNKNOWN STEP\t2026-12-01T12:00:01.0000000Z ok\texample.invalid/shared/package{index:03d}\t0.014s — café\n")
        result = "FAIL\texample.invalid/project/windows\t0.123s" if "windows" in job else "ok\texample.invalid/project/windows\t0.123s"
        rows.append(f"{job}\tUNKNOWN STEP\t2026-12-01T12:00:02.0000000Z {result}\n")
        if "windows" in job:
            rows.append(f"{job}\tUNKNOWN STEP\t2026-12-01T12:00:02.1234567Z ##[error]TestWindowsPath: expected café; received unknown\n")
        rows.append(f"{job}\tUNKNOWN STEP\t2026-12-01T12:00:03.0000000Z ##[endgroup]\n")
    return "".join(rows).encode()


BODY = matrix_bytes()


def install_fixture(directory):
    native = directory / "native"
    native.mkdir()
    producer = native / "gh"
    producer.write_text("#!/usr/bin/python3\n" + r'''
import json, os, signal, sys, time
from pathlib import Path
area = Path(os.environ["GH_MATRIX_AREA"])
with (area / "calls.jsonl").open("a") as handle:
    handle.write(json.dumps({"argv": sys.argv[1:], "pid": os.getpid()}) + "\n")
body = (area / "body").read_bytes()
mode = os.environ.get("GH_MATRIX_MODE", "normal")
if mode == "invalid": body = body[:111] + b"\xff\xfe" + body[111:]
if mode == "unknown": body += b"unknown native boundary\n"
if mode == "ansi": body = body.replace(b"expected", b"\x1b[31mexpected\x1b[0m")
if mode == "bom-crlf": body = b"\xef\xbb\xbf" + body.replace(b"\n", b"\r\n")
if mode == "large": body *= (7198130 // len(body)) + 1
if mode == "oversize": body *= (16 * 1024 * 1024 // len(body)) + 2
if mode == "failure":
    os.write(1, b"native partial stdout\n")
    os.write(2, b"gh: synthetic request failed\n")
    sys.exit(7)
half = len(body) // 2
def emit(data):
    while data:
        size = os.write(1, data[:16384])
        data = data[size:]
emit(body[:half])
if mode in ("gated", "signal", "ctrl-c"):
    (area / "ready").write_text(str(os.getpid()))
    if mode == "ctrl-c": signal.signal(signal.SIGINT, signal.SIG_DFL)
    deadline = time.monotonic() + 30
    while not (area / "release").exists():
        if time.monotonic() > deadline: sys.exit(99)
        time.sleep(.01)
if mode == "stall": time.sleep(2.4)
if mode == "warning": os.write(2, b"native warning between stdout chunks\n")
emit(body[half:])
''')
    producer.chmod(0o755)
    (directory / "body").write_bytes(BODY)
    return producer


def invocations(directory):
    path = directory / "calls.jsonl"
    return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []


def reset_gate(directory):
    for name in ("ready", "release", "readback"):
        (directory / name).unlink(missing_ok=True)


def wait_file(path, timeout=8):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if path.exists():
            return path.read_text()
        time.sleep(.01)
    raise AssertionError("missing test boundary: " + str(path))
