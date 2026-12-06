#!/usr/bin/env python3
"""Own/reap detached descendants of exactly one research Node worker on Linux."""
import ctypes
import json
import os
import pathlib
import signal
import subprocess
import sys
import time

out = pathlib.Path(sys.argv[1])
cap = int(sys.argv[2]) / 1000
assert 1 <= cap <= 300
libc = ctypes.CDLL(None, use_errno=True)
assert libc.prctl(36, 1, 0, 0, 0) == 0, "PR_SET_CHILD_SUBREAPER refused"
actual = ctypes.c_int()
assert libc.prctl(37, ctypes.byref(actual), 0, 0, 0) == 0 and actual.value == 1
started = time.monotonic()
deadline = started + cap
work_deadline = deadline - min(5, cap / 2)
requested_signal = None

def stop(signum, _frame):
    global requested_signal
    requested_signal = signum

for number in [signal.SIGTERM, signal.SIGINT, signal.SIGHUP]:
    signal.signal(number, stop)

def children(pid):
    found = []
    # Some Linux sandboxes omit task/*/children. PPid in procfs is independently
    # checked against the actual freshly spawned worker before any execution.
    for item in pathlib.Path("/proc").iterdir():
        if not item.name.isdigit():
            continue
        try:
            status = (item / "status").read_text()
            parent = next(int(line.split()[1]) for line in status.splitlines() if line.startswith("PPid:"))
            if parent == pid:
                found.append(int(item.name))
        except FileNotFoundError:
            pass
    return sorted(found)

def descendants(pid):
    found = []
    for child in children(pid):
        try:
            found.append({"pid": child, "pgid": os.getpgid(child), "name": pathlib.Path(f"/proc/{child}/comm").read_text().strip()})
            found.extend(descendants(child))
        except (FileNotFoundError, ProcessLookupError):
            pass
    return found

worker = subprocess.Popen(sys.argv[3:])
if worker.poll() is None and worker.pid not in children(os.getpid()):
    worker.kill()
    worker.wait()
    raise RuntimeError("procfs cannot prove ownership of the actual child")
while worker.poll() is None and requested_signal is None and time.monotonic() < work_deadline:
    time.sleep(0.01)
timed_out = worker.poll() is None and requested_signal is None
before = descendants(os.getpid())
killed, reaped = [], []
def reap_available():
    while True:
        try:
            pid, status = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            return
        if pid == 0:
            return
        reaped.append(pid)
        if pid == worker.pid:
            worker.returncode = os.waitstatus_to_exitcode(status)

# Browser grandchildren may already be zombies adopted when their parent exits.
# Reaping a natural exit is not a forced kill; give closing pipe readers 1s.
natural_deadline = min(deadline, time.monotonic() + 1)
while not timed_out and requested_signal is None and time.monotonic() < natural_deadline:
    reap_available()
    if not children(os.getpid()):
        break
    time.sleep(0.01)
# Killing the Node worker reparents every orphaned detached Chromium child here.
# A subreaper only adopts its own descendants; no unrelated process is enumerated.
while children(os.getpid()) and time.monotonic() < deadline:
    reap_available()
    for pid in children(os.getpid()):
        try:
            os.kill(pid, signal.SIGKILL)
            if pid not in killed:
                killed.append(pid)
        except ProcessLookupError:
            pass
    reap_available()
    time.sleep(0.01)
remaining = children(os.getpid())
receipt = {
    "mechanism": "linux-prctl-child-subreaper", "subreaper": True,
    "pid": os.getpid(), "workerPid": worker.pid, "workerReturnCode": worker.returncode,
    "timedOut": timed_out, "requestedSignal": requested_signal,
    "capMilliseconds": cap * 1000, "executionReserveMilliseconds": min(5, cap / 2) * 1000,
    "elapsedMilliseconds": (time.monotonic() - started) * 1000,
    "descendantsBeforeCleanup": before, "killedPids": killed, "reapedPids": reaped,
    "remainingChildren": remaining, "cleanupComplete": not remaining,
}
(out / "descendants.json").write_text(json.dumps(receipt, indent=2) + "\n")
sys.exit(124 if timed_out else 125 if requested_signal or remaining else 0 if worker.returncode == 0 else 1)
