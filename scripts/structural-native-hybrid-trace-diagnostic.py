"""Diagnostic only: cold helper lifetime in the unchanged full observer.

Never use this as proof of a Docker result; the independent native observer,
retained raw bytes and 70% gate remain authoritative. No observer exclusion
or filtering is introduced. Keep completed and killed helpers separately.
"""
import collections
import json
import pathlib
import re
import sys

folder = pathlib.Path(sys.argv[1])
trace = folder / "structural-scale.strace"
# The shared trace contains timestamped records for all descendants. Keep
# exact executable argument identity and explicit exit records; do not infer
# missing exit/status from the next command.
pattern = re.compile(rb"^(\d+)\s+(\d+\.\d+)\s+(.*)$")
hexbyte = re.compile(rb"\\x([0-9a-f]{2})")
pids = {}
for line in trace.read_bytes().splitlines():
    m = pattern.match(line)
    if not m:
        continue
    pid, ts, body = int(m[1]), float(m[2]), m[3]
    if body.startswith(b"execve("):
        decoded = hexbyte.sub(lambda x: bytes.fromhex(x[1].decode()), body)
        if b'/cli/structural-docker-child.js"' in decoded and decoded.endswith(b"= 0"):
            assert pid not in pids
            pids[pid] = {"pid": pid, "start": ts, "singleThreaded": b'"--single-threaded"' in decoded,
                         "poolSize1": b'"--v8-pool-size=1"' in decoded,
                         "heap128": b'"--max-old-space-size=128"' in decoded,
                         "end": None, "disposition": None, "resultWrites": 0}
    if pid not in pids:
        continue
    row = pids[pid]
    if body.startswith(b"write(") or body.startswith(b"writev("):
        # This counts only a positively observed marker in an IPC write.
        # Absence is not used to infer whether a reducer produced a view.
        decoded = hexbyte.sub(lambda x: bytes.fromhex(x[1].decode()), body)
        if b"docker-hybrid-result" in decoded:
            row["resultWrites"] += 1
    if body.startswith(b"+++ killed by ") or body.startswith(b"+++ exited with "):
        assert row["end"] is None
        row["end"] = ts
        row["disposition"] = body.decode("ascii")
rows = list(pids.values())
for row in rows:
    row["elapsedMs"] = round((row["end"] - row["start"]) * 1000, 3) if row["end"] is not None else None
summary = {"schema": "hugr-lean/native-hybrid-reducer-trace-diagnostic/1",
           "scope": "full shared trace; process lifetime, not semantic acceptance",
           "rows": rows, "count": len(rows),
           "dispositions": dict(collections.Counter(row["disposition"] or "UNKNOWN" for row in rows))}
(folder / "reducer-trace-diagnostic.json").write_text(json.dumps(summary, indent=2) + "\n")
print(json.dumps(summary))
assert rows and all(row["singleThreaded"] and row["poolSize1"] and row["heap128"] for row in rows)
assert all(row["end"] is not None for row in rows), "unclosed reducer process"
