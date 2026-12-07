#!/usr/bin/env python3
"""Bound and reap one native research child, including detached descendants."""
import ctypes
import datetime
import json
import os
import pathlib
import signal
import subprocess
import sys
import time

receipt_file = pathlib.Path(sys.argv[1])
runtime_ms, grace_ms = int(sys.argv[2]), int(sys.argv[3])
assert 0 < runtime_ms <= 300000 and grace_ms in (1500, 5000)
started = time.monotonic()
stamp = lambda: datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
libc = ctypes.CDLL(None, use_errno=True)
assert libc.prctl(36, 1, 0, 0, 0) == 0, "PR_SET_CHILD_SUBREAPER refused"
actual = ctypes.c_int()
assert libc.prctl(37, ctypes.byref(actual), 0, 0, 0) == 0 and actual.value == 1
requested_signal = None


def stop(number, _frame):
    global requested_signal
    requested_signal = requested_signal or number


for number in [signal.SIGTERM, signal.SIGINT, signal.SIGHUP]:
    signal.signal(number, stop)


def identity(pid):
    try:
        stat = pathlib.Path(f"/proc/{pid}/stat").read_text()
        parts = stat[stat.rindex(") ") + 2:].split()
        return {"pid": pid, "state": parts[0], "ppid": int(parts[1]), "pgid": int(parts[2]), "starttime": parts[19]}
    except (FileNotFoundError, ProcessLookupError):
        return None


def children(pid):
    found = []
    for item in pathlib.Path("/proc").iterdir():
        if not item.name.isdigit():
            continue
        row = identity(int(item.name))
        if row and row["ppid"] == pid:
            found.append(row)
    return found


def descendants(pid):
    found = []
    for child in children(pid):
        found.append(child)
        found.extend(descendants(child["pid"]))
    return found


def alive_group(pgid):
    try:
        os.killpg(pgid, 0)
        return True
    except ProcessLookupError:
        return False


worker = subprocess.Popen(sys.argv[4:], stdin=sys.stdin, stdout=sys.stdout, stderr=sys.stderr, start_new_session=True)
worker_identity = identity(worker.pid)
assert worker_identity and worker_identity["ppid"] == os.getpid() and worker_identity["pgid"] == worker.pid
ready = {"mechanism": "linux-prctl-child-subreaper", "subreaper": True, "supervisorPID": os.getpid(), "worker": worker_identity}
receipt_file.with_suffix(".ready.json").write_text(json.dumps(ready) + "\n")
deadline = started + runtime_ms / 1000
while worker.poll() is None and requested_signal is None and time.monotonic() < deadline:
    time.sleep(0.01)
timed_out = worker.poll() is None and requested_signal is None
termination_at, termination_elapsed, force_at = None, None, None
forced, killed, reaped = False, [], []
before = descendants(os.getpid())
if worker.poll() is None:
    termination_at, termination_elapsed = stamp(), (time.monotonic() - started) * 1000
    try:
        os.killpg(worker.pid, signal.SIGTERM)
    except ProcessLookupError:
        pass
    graceful_deadline = time.monotonic() + grace_ms / 1000
    while worker.poll() is None and time.monotonic() < graceful_deadline:
        time.sleep(0.005)
    if worker.poll() is None:
        forced, force_at = True, stamp()
        try:
            os.killpg(worker.pid, signal.SIGKILL)
            killed.append(worker.pid)
        except ProcessLookupError:
            pass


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


# Reap a naturally closing descendant; any survivor after this short drain is
# an ownership failure, even when the main child already exited successfully.
cleanup_deadline = time.monotonic() + 0.5
natural_deadline = min(cleanup_deadline, time.monotonic() + 0.1)
while time.monotonic() < natural_deadline:
    reap_available()
    if not children(os.getpid()):
        break
    time.sleep(0.005)
while children(os.getpid()) and time.monotonic() < cleanup_deadline:
    reap_available()
    for row in descendants(os.getpid()):
        current = identity(row["pid"])
        if not current or current["starttime"] != row["starttime"]:
            continue
        try:
            os.kill(row["pid"], signal.SIGKILL)
            if row["pid"] not in killed:
                killed.append(row["pid"])
            forced = True
            force_at = force_at or stamp()
        except ProcessLookupError:
            pass
    reap_available()
    time.sleep(0.005)
reap_available()
remaining = descendants(os.getpid())
group_remaining = alive_group(worker.pid)
code = worker.returncode
receipt = {
    **ready, "spawned": True, "pid": worker.pid,
    "exitCode": code if code is not None and code >= 0 else None,
    "signal": signal.Signals(-code).name if code is not None and code < 0 else None,
    "timedOut": timed_out, "forced": forced, "shutdownGraceMilliseconds": grace_ms,
    "terminationRequestedAt": termination_at, "terminationRequestedElapsedMilliseconds": termination_elapsed,
    "forceRequestedAt": force_at, "requestedSignal": requested_signal,
    "elapsedMilliseconds": (time.monotonic() - started) * 1000,
    "descendantsBeforeCleanup": before, "killedPids": killed, "reapedPids": reaped,
    "remainingChildren": remaining, "remainingProcessGroupObserved": group_remaining,
    "cleanupComplete": code is not None and not remaining and not group_remaining,
    "descendantDrainMilliseconds": 500,
}
receipt_file.write_text(json.dumps(receipt, indent=2) + "\n")
