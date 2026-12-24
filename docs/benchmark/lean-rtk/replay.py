"""Replay existing public utility captures. Run from repository root."""
from pathlib import Path
import hashlib
import json
import os
import re
import statistics
import subprocess
import tempfile
import time

import tiktoken

codec = tiktoken.get_encoding("o200k_base")
out = Path(os.environ.get("RESULTS", "results")).resolve()
out.mkdir(exist_ok=False)
lean, rtk = [str(Path(os.environ[k]).resolve()) for k in ("LEAN", "RTK")]
rows = []


def tokens(data):
    return len(codec.encode_ordinary(data.decode()))


def run(args, env, data=b""):
    start = time.perf_counter_ns()
    result = subprocess.run(args, input=data, capture_output=True, env=env,
                            cwd=env["HOME"], timeout=30, check=True)
    return result.stdout, result.stderr, (time.perf_counter_ns() - start) / 1e6


def replay(path, family, mode, home):
    receipt = json.loads((path / "receipt.json").read_bytes())
    code = receipt["facts" if family == "pytest" else "exitCode"]
    if isinstance(code, dict):
        code = code["exitCode"]
    raw = (path / "original.log").read_bytes()
    key = family + "-" + path.name
    env = dict(PATH=os.environ["PATH"], HOME=home, XDG_DATA_HOME=home + "/data",
               XDG_CACHE_HOME=home + "/cache", XDG_CONFIG_HOME=home + "/config",
               RTK_TELEMETRY_DISABLED="1", DO_NOT_TRACK="1", NO_COLOR="1", LANG="C.UTF-8")
    commands = dict(lean=[lean, "filter", "--receipt", "--complete", "--command",
                          receipt["command"], "--exit-code", str(code)],
                    rtk=[rtk, "pipe", "--filter", mode])
    row = dict(case=key, command=receipt["command"], exit=code, raw=tokens(raw),
               inputSHA256=hashlib.sha256(raw).hexdigest())
    samples = {tool: [] for tool in commands}
    for i in range(12):  # warm-up pair, then 11 pairs with alternating order
        for tool in (list(commands) if i % 2 else list(reversed(commands))):
            data, err, ms = run(commands[tool], env, raw)
            if i:
                samples[tool].append(round(ms, 3))
            if not i:
                row[tool] = dict(tokens=tokens(data), stderrTokens=tokens(err), exact=data == raw)
                for suffix, blob in (("out", data), ("err", err)):
                    (out / f"{key}.{tool}.{suffix}").write_bytes(blob)
            else:
                assert data == (out / f"{key}.{tool}.out").read_bytes(), key
            if tool == "lean" and data != raw:
                lean_id = json.loads(err)["id"]
    for tool, times in samples.items():
        row[tool].update(ms=times, median=statistics.median(times))
    if code:
        assert row["lean"]["exact"], key
    if not row["lean"]["exact"]:
        full, _, elapsed = run([lean, "recall", lean_id], env)
        assert full == raw, key
        row["lean"].update(recallVerified=True, recallMs=round(elapsed, 3))
    listing, errors, _ = run([rtk, "recall", "--list"], env)
    listing = listing + errors
    (out / f"{key}.recall-list").write_bytes(listing)
    row["rtk"]["listEmpty"] = b"no recall entries" in listing.lower() or not listing.strip()
    if not row["rtk"]["listEmpty"]:
        match = re.search(rb"\b[0-9a-f]{8,64}\b", listing)
        if match:
            recovered, _, _ = run([rtk, "recall", match[0].decode(), "--full"], env)
            row["rtk"]["recallVerified"] = recovered == raw
    if key == "cargo-full":
        query = "passing_00_original_dependency"
        target = [s for s in raw.splitlines() if query.encode() in s]
        assert target and not row["lean"]["exact"]
        page, _, elapsed = run([lean, "recall", lean_id, "--find", query, "--context", "0"], env)
        got = "".join(r["text"] for r in json.loads(page)["ranges"]).encode().splitlines()
        assert got == target
        (out / "lookup.json").write_bytes(page)
        row["lookup"] = dict(query=query, matches=len(got), tokens=tokens(page), ms=round(elapsed, 3))
    print(key, row["raw"], row["lean"]["tokens"], row["rtk"]["tokens"], flush=True)
    return row


for family, mode in (("cargo", "cargo-test"), ("go", "go-test"), ("pytest", "pytest")):
    base = Path("fixtures/utility", family)
    if family == "go":
        base /= "captures"
    for file in sorted(base.glob("*/original.log")):
        with tempfile.TemporaryDirectory() as home:
            rows.append(replay(file.parent, family, mode, home))
assert len(rows) == 15 and sum(bool(r["exit"]) for r in rows) == 3
(out / "report.json").write_text(json.dumps(rows, indent=2) + "\n")
