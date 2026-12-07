"""Validate the narrow no-resume entry boundary from an instrumented observer.

An ESRCH, a cached number or a nearby exit_group is never sufficient. Existing
traces without contemporaneous observer receipts retain their old rejection.
"""
import errno
import json
import os
import re

SC_INFO, SYSCALL, CONT = 0x420E, 24, 7
RESTART = {7, 9, 17, 24, 31, 32, 0x4208}
READ_ONLY = {1, 2, 3, 12, 14, 0x4201, 0x4202, 0x4204, 0x4209, 0x420A, SC_INFO}
SYSGOOD, EXIT_STOP, ARCH = 0x857F, 0x6057F, 0xC000003E


class ObserverIncomplete(Exception):
    """A live observer has not supplied a complete boundary yet."""


def unique_object(pairs):
    value = {}
    for key, item in pairs:
        assert key not in value, "Duplicate observer field"
        value[key] = item
    return value


def records(raw, capture):
    if not raw or not raw.endswith(b"\n"):
        raise ObserverIncomplete("Observer receipt is not complete")
    rows = [json.loads(line, object_pairs_hook=unique_object) for line in raw.splitlines()]
    header = rows[0]
    assert header["kind"] == "header" and header["schema"] == "hugr-lean/strace-observer/1"
    assert header["captureId"] == capture["captureId"] and header["buildId"] == capture["buildId"], "Observer identity differs"
    assert header["owner"] == capture["ownerPid"] and header["owner"] > 0, "Observer process identity differs"
    generations, waits, active, last, dispatched = {}, {}, {}, {}, set()
    for index, row in enumerate(rows, 1):
        assert row["seq"] == index, "Missing or reordered observer receipt"
        assert row["kind"] in {"header", "alloc", "drop", "wait", "dispatch", "ptrace", "probe", "unavailable"}, "Unknown observer event"
        for key in ("seq", "pid", "generation", "activeWait", "lastWait"):
            assert type(row[key]) is int and row[key] >= 0, "Invalid observer identity field"
        pid, kind = row["pid"], row["kind"]
        numeric = {"result", "error", "request", "signal", "bytes", "op", "arch", "seccomp", "tgid",
                   "nr", "rval", "isError", "offset", "unknown", "status", "options", "event", "wait", "entering", "owner"}
        assert all(type(row[k]) is int for k in row.keys() & numeric), "Noninteger observer field"
        if kind == "probe":
            before = rows[index - 2] if index > 1 else {}
            assert before.get("kind") == "dispatch" and before.get("pid") == pid
            assert before.get("event") == 3 and before.get("status") == SYSGOOD
            assert row["request"] == SC_INFO, "Private probe is not a syscall-info query"
        if kind == "alloc":
            assert pid > 0 and generations.get(pid, 0) == 0, "Overlapping TID generations"
            generations[pid], active[pid] = row["seq"], 0
        assert row["generation"] == generations.get(pid, 0), "Wrong TID generation"
        if kind == "wait" and row["result"] > 0:
            assert row["result"] == pid and row["error"] == 0
            assert type(row["status"]) is int and row["status"] >= 0
            waits[index], last[pid] = row, index
        if kind == "dispatch":
            wait = waits.get(row["wait"])
            assert wait and wait["pid"] == pid and wait["status"] == row["status"], "Dispatch lacks its raw wait"
            assert wait["generation"] in (0, row["generation"]), "Dispatch crossed a TID generation"
            assert row["wait"] not in dispatched, "A wait was dispatched twice"
            dispatched.add(row["wait"])
            active[pid] = row["wait"]
        assert row["lastWait"] == last.get(pid, 0), "Wrong latest wait identity"
        assert row["activeWait"] == active.get(pid, 0), "Wrong active stop identity"
        if kind == "drop":
            assert generations.get(pid, 0) > 0, "Unknown TID dropped"
            generations[pid], active[pid] = 0, 0
    for index, row in enumerate(rows):
        if row["kind"] == "dispatch" and row["event"] == 3 and row["status"] == SYSGOOD:
            if index + 1 == len(rows):
                raise ObserverIncomplete("Fresh syscall-stop probe not yet recorded")
            assert rows[index + 1]["kind"] == "probe", "Missing fresh probe at syscall-stop"
    return rows


def terminal(status):
    return os.WIFEXITED(status) or os.WIFSIGNALED(status)


def one(items, reason):
    assert len(items) == 1, reason
    return items[0]


def exit_anchor(rows, own, waits, entry, begin):
    position = waits.index(entry)
    assert position > 0, "No prior exit anchor"
    previous = waits[position - 1]
    assert previous["status"] == SYSGOOD, "Intervening non-syscall stop"
    before = one([r for r in own if r["kind"] == "dispatch" and r["wait"] == previous["seq"]], "Missing exit dispatch")
    assert before["event"] == 3 and before["entering"] == 0, "Phase is not exit then entry"
    assert previous["seq"] < before["seq"] < entry["seq"] <= begin["seq"]
    anchor = one([r for r in own if r["kind"] == "probe" and r["request"] == SC_INFO
                  and r["activeWait"] == previous["seq"]], "Exit anchor was not a unique real query")
    assert before["seq"] < anchor["seq"] < entry["seq"]
    assert anchor["result"] >= 33 and anchor["bytes"] >= 33 and anchor["error"] == 0
    assert anchor["op"] == 2 and anchor["arch"] == ARCH and anchor["isError"] in (0, 1), "Prior query is not a fresh complete EXIT"
    assert anchor["seccomp"] == 0 and anchor["tgid"] > 0, "Exit anchor has no unfiltered process receipt"
    for query in (r for r in own if r["kind"] == "ptrace" and r["request"] == SC_INFO and r["activeWait"] == previous["seq"]):
        assert query["result"] >= 33 and query["bytes"] >= 33 and query["op"] == 2 and query["arch"] == ARCH, "Conflicting exit metadata"
    between = [r for r in own if anchor["seq"] < r["seq"] < entry["seq"] and r["kind"] == "ptrace"]
    resume = one([r for r in between if r["request"] in RESTART], "Missing or extra resume after EXIT")
    assert resume["request"] == SYSCALL and resume["result"] == resume["error"] == resume["signal"] == 0, "Resume was not successful PTRACE_SYSCALL with signal zero"
    assert all(r is resume or r["request"] in READ_ONLY for r in between), "Observer mutated the stopped thread"
    # A fresh Seccomp=0 snapshot is not a lifetime guarantee. Track all probes,
    # including filtered syscalls: a pending or racing TSYNC-capable call in
    # any thread invalidates this deliberately conservative alternation proof.
    pending = {}
    for r in rows:
        if r["seq"] >= entry["seq"]:
            break
        key = (r["pid"], r["generation"])
        if r["kind"] == "probe" and r["request"] == SC_INFO:
            fresh = r["error"] == 0 and r.get("arch") == ARCH
            if fresh and r.get("op") == 1 and r["result"] >= 80 and r.get("bytes", 0) >= 80:
                # x32 shares AUDIT_ARCH_X86_64 but tags syscall numbers. Its
                # prctl/seccomp must never look like harmless 64-bit calls.
                pending[key] = not 0 <= r["nr"] < 512 or r["nr"] in (157, 317)
            elif fresh and r.get("op") == 2 and r["result"] >= 33 and r.get("bytes", 0) >= 33:
                pending.pop(key, None)
            else:
                # A failed probe must not hide another thread's filter install,
                # even if upstream subsequently gets enough data to resume it.
                pending[key] = True
        if r["kind"] == "drop":
            pending.pop(key, None)
        if r["seq"] >= anchor["seq"]:
            assert not any(pending.values()), "Concurrent filter-capable syscall invalidates alternation"
    return anchor


def certificate(rows, unavailable):
    pid, generation = unavailable["pid"], unavailable["generation"]
    assert generation > 0 and unavailable["result"] < 0 and unavailable["unknown"] == 1
    own = [r for r in rows if r["pid"] == pid and r["generation"] == generation]
    waits = [r for r in own if r["kind"] == "wait"]
    entry = one([r for r in waits if r["seq"] == unavailable["activeWait"]], "Unknown stop lacks its wait")
    assert entry["status"] == SYSGOOD, "Unknown stop is not a syscall stop"
    begin = one([r for r in own if r["kind"] == "dispatch" and r["wait"] == entry["seq"]], "Missing entry dispatch")
    assert begin["event"] == 3 and begin["entering"] == 1, "Unavailable decoder was not entering"
    assert entry["seq"] < begin["seq"] < unavailable["seq"]
    failed = one([r for r in own if r["kind"] == "ptrace" and r["request"] == SC_INFO
                  and r["activeWait"] == entry["seq"]], "Repeated or missing query at unavailable stop")
    assert begin["seq"] < failed["seq"] < unavailable["seq"]
    assert failed["result"] == -1 and failed["error"] == errno.ESRCH, "Unknown query is not ESRCH"
    assert failed["bytes"] == 0 and failed["op"] == 255, "Unavailable query carries stale metadata"
    probe = one([r for r in own if r["kind"] == "probe" and r["activeWait"] == entry["seq"]], "Missing fresh entry observation")
    assert probe["request"] == SC_INFO and begin["seq"] < probe["seq"] < failed["seq"]
    anchor = None
    if probe["result"] < 0:
        assert probe["result"] == -1 and probe["error"] == errno.ESRCH and probe["bytes"] == 0 and probe["op"] == 255
        anchor = exit_anchor(rows, own, waits, entry, begin)
    else:
        # A successful, complete, private kernel query proves ENTRY directly.
        # It neither borrows an upstream cache nor needs phase alternation.
        assert probe["error"] == 0 and probe["result"] >= 80 and probe["bytes"] >= 80
        assert probe["op"] == 1 and probe["arch"] == ARCH, "Fresh probe contradicts entry phase"
    following = waits[waits.index(entry) + 1:]
    if not following or not any(terminal(r["status"]) for r in following):
        raise ObserverIncomplete("Unknown entry has no terminal wait")
    end = next(r for r in following if terminal(r["status"]))
    intervening = [r for r in following if r["seq"] < end["seq"]]
    assert len(intervening) <= 1 and all(r["status"] == EXIT_STOP for r in intervening), "Unknown entry had an intervening nonterminal event"
    exit_stop = intervening[0] if intervening else None
    dropped = [r for r in own if r["kind"] == "drop" and r["seq"] > max(end["seq"], unavailable["seq"])]
    if not dropped:
        raise ObserverIncomplete("No final TID generation closure")
    final_dispatch = one([r for r in own if r["kind"] == "dispatch" and r["wait"] == end["seq"]], "Terminal wait lacks dispatch")
    assert final_dispatch["event"] in (5, 7) and end["seq"] < final_dispatch["seq"] < dropped[0]["seq"]
    for request in (r for r in own if r["kind"] == "ptrace" and entry["seq"] < r["seq"] < dropped[0]["seq"]):
        if request["request"] in RESTART:
            if request["seq"] > end["seq"]:
                assert request["result"] == -1 and request["error"] == errno.ESRCH, "Resume succeeded after terminal wait"
                continue
            assert exit_stop and request["activeWait"] == exit_stop["seq"], "Unknown entry was resumed"
            exit_dispatch = one([r for r in own if r["kind"] == "dispatch" and r["wait"] == exit_stop["seq"]], "Exit transition lacks dispatch")
            assert exit_dispatch["event"] == 9 and exit_dispatch["seq"] < request["seq"], "Resume preceded terminal-stop transition"
            assert request["request"] in (SYSCALL, CONT) and request["result"] == request["error"] == request["signal"] == 0
        else:
            assert request["request"] in READ_ONLY, "Observer changed unknown-stop state"
    assert not [r for r in waits if r["seq"] > end["seq"]], "A terminal generation produced another wait"
    return {"pid": pid, "generation": generation, "offset": unavailable["offset"],
            "method": "fresh-entry" if anchor is None else "fresh-exit-next-stop",
            "entryProbe": probe["seq"], "exitInfo": anchor["seq"] if anchor else None,
            "entryWait": entry["seq"], "failedQuery": failed["seq"],
            "terminalWait": end["seq"], "closedGeneration": dropped[0]["seq"]}


def cancelled_entries(trace, raw, capture):
    assert capture["architecture"] == "x86_64" and capture["system"] == "Linux"
    version = re.match(r"(\d+)\.(\d+)", capture["kernel"])
    assert version and tuple(map(int, version.groups())) >= (4, 8), "Unqualified kernel stop semantics"
    rows = records(raw, capture)
    result = {}
    for row in rows:
        if row["kind"] != "unavailable" or row["unknown"] != 1:
            continue
        proof = certificate(rows, row)
        offset = proof["offset"]
        assert type(offset) is int and offset >= 4, "Invalid unavailable trace offset"
        if offset > len(trace):
            raise ObserverIncomplete("Observer receipt is ahead of flushed trace")
        assert trace[offset - 4:offset] == b"???(", "Unavailable receipt does not bind exact trace bytes"
        start = trace.rfind(b"\n", 0, offset) + 1
        end = trace.find(b"\n", offset)
        if end < 0:
            raise ObserverIncomplete("Unknown line not flushed")
        assert re.fullmatch(rb"" + str(proof["pid"]).encode() + rb"\s+\d+\.\d{1,9} \?\?\?\( <unfinished \.\.\.>", trace[start:end]), "Unavailable trace form differs"
        assert start not in result, "Two observer receipts claim one trace line"
        result[start] = proof
    return result
