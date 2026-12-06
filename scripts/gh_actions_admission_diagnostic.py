"""Observation-only terminal admission facts from a private native strace.

No command, environment, pathname, stdout or exception text leaves this helper.
Only explicit --decode-pids=pidns clone mappings can bind ps to the installed
CLI. Bare clone IDs and matching argv alone never establish that relationship.
This diagnostic is not a replacement for the compact harness proof.
"""
from pathlib import Path
import re

from docker_ps_trace import HEX, decode, events, executable, output_write
from gh_actions_codex_proof import ARGV, clone_pid_mapping
from gh_actions_openhands_trace import installed_shim_dispatch

MAX_TRACE_BYTES = 512 * 1024 * 1024
MAX_TRACE_FILES = 4096
MAX_PID = 2**31 - 1
STATES = "DIRSTtWXZ"


def _number(value, minimum=0, maximum=MAX_PID):
    if not re.fullmatch(rb"-?[0-9]{1,10}", value):
        raise ValueError
    result = int(value)
    if not minimum <= result <= maximum:
        raise ValueError
    return result


def _end(observed, begin):
    for event in observed:
        if event["pid"] != begin["pid"] or event["time"] <= begin["time"]:
            continue
        if executable(event) is not None or event["body"].startswith("exit_group("):
            return event
    return None


def _chain(launches, native, node, lean, global_root):
    def path(value):
        return Path(value.decode()).resolve()
    shims = [(event, argv) for event, (file, argv) in launches
             if path(file) == (global_root / "bin/gh").resolve()]
    collectors = [(event, argv) for event, (file, argv) in launches
                  if path(file) == node.resolve() and len(argv) > 1 and
                  argv[1] == str(lean.with_name("global-run.js")).encode()]
    if not shims or not collectors:
        return "missing", None
    if len(shims) != 1 or len(collectors) != 1:
        return "ambiguous", None
    shim, shim_args = shims[0]
    collector, args = collectors[0]
    expected = [arg.encode() for arg in ARGV]
    if not (shim["pid"] == collector["pid"] and shim["time"] < collector["time"] and
            shim_args[1:] == expected and len(args) == 5 + len(expected) and
            args[2:4] == [str(global_root / "enabled").encode(), b"gh"] and
            path(args[4]) == native.resolve() and args[5:] == expected):
        return "invalid", None
    between = [(event, launch) for event, launch in launches if event["pid"] == collector["pid"] and
               shim["time"] < event["time"] < collector["time"]]
    try:
        valid = len(between) == 1 and between[0][1] == installed_shim_dispatch(global_root / "bin/gh")
    except Exception:
        valid = False
    return ("observed", {**collector, "activationTime": shim["time"]}) if valid else ("invalid", None)


def _ps_target(argv):
    if len(argv) != 5 or argv[:4] != [b"/bin/ps", b"-o", b"pgid=,tpgid=,stat=", b"-p"]:
        return None
    try:
        return _number(argv[4], 1)
    except ValueError:
        return None


def _descriptor(value):
    if re.fullmatch(HEX, value):
        return decode(value)
    return value.encode("ascii")


def _proc_stat(data, target):
    if len(data) > 4096 or not data.endswith(b"\n"):
        raise ValueError
    first, separator, rest = data.partition(b" (")
    boundary = rest.rfind(b") ")
    if not separator or boundary < 0 or _number(first, 1) != target:
        raise ValueError
    fields = rest[boundary + 2:].split()
    if len(fields) != 50 or fields[0] not in [state.encode() for state in STATES] or not all(
            re.fullmatch(rb"-?[0-9]+", field) for field in fields[1:]):
        raise ValueError
    return {"pid": target, "parentPid": _number(fields[1]), "processGroup": _number(fields[2]),
            "session": _number(fields[3]), "ttyNumber": _number(fields[4], -(2**31)),
            "terminalGroup": _number(fields[5], -1), "processState": fields[0].decode()}


def _ps_observation(observed, begin, target):
    end = _end(observed, begin)
    result = {"status": "incomplete", "procStatus": "unavailable"}
    if end is None:
        return result, None
    exit_match = re.fullmatch(r"exit_group\(([0-9]{1,3})\)\s+= \?", end["body"])
    if not exit_match or int(exit_match[1]) > 255:
        return result, end
    result["exitCode"] = int(exit_match[1])
    if result["exitCode"] != 0:
        result["status"] = "nonzero_exit"
        return result, end
    chunks, records = [], []
    for event in observed:
        if event["pid"] != begin["pid"] or not begin["time"] < event["time"] < end["time"]:
            continue
        body = event["body"]
        if re.match(r"writev?\(1(?:<[^>]*>)?,", body):
            plain = re.sub(r"^(writev?\(1)<[^>]*>", r"\1", body)
            write = output_write(plain)
            if write is None or write[0] != 1:
                raise ValueError
            chunks.append(write[1])
            if sum(map(len, chunks)) > 256:
                raise ValueError
        read = re.fullmatch(r'read\([0-9]+<([^>]+)>, "(' + HEX + r')", ([0-9]+)\)\s+= ([0-9]+)', body)
        if read and _descriptor(read[1]) == f"/proc/{target}/stat".encode():
            data = decode(read[2])
            if len(data) != int(read[4]) or int(read[4]) > int(read[3]):
                raise ValueError
            if data:
                records.append(_proc_stat(data, target))
    row = re.fullmatch(rb"[ \t]*([0-9]{1,10})[ \t]+(-?[0-9]{1,10})[ \t]+([DIRSTtWXZ])([<NLsl+]{0,6})[ \t]*\n", b"".join(chunks))
    if row is None or len(set(row[4])) != len(row[4]):
        result["status"] = "invalid_output"
        return result, end
    group, terminal = _number(row[1]), _number(row[2], -1)
    leader = b"s" in row[4]
    decision = "zero_process_group" if group == 0 else "foreground_group_mismatch" if group != terminal else \
        "session_leader" if leader else "foreground_guard_passed"
    result.update({"status": "observed", "processGroup": group, "terminalGroup": terminal,
                   "processState": row[3].decode(), "sessionLeader": leader,
                   "foregroundGroupMatches": group != 0 and group == terminal,
                   "observedGuard": decision})
    if records:
        consistent = all(record == records[0] for record in records) and all(
            record["processGroup"] == group and record["terminalGroup"] == terminal and
            (record["session"] == target) == leader and record["processState"] == row[3].decode()
            for record in records)
        result["procStatus"] = "consistent" if consistent else "inconsistent"
        if consistent:
            result["proc"] = records[0]
    return result, end


def _binding(observed, collector, ps, target, ps_end):
    if collector is None or ps_end is None:
        return False
    end = _end(observed, collector)
    if end is None or not collector["time"] < ps["time"] < ps_end["time"] < end["time"]:
        return False
    edges = []
    for event in observed:
        mapping = clone_pid_mapping(event["body"])
        if mapping and mapping[2]:
            edges.append((event, mapping))
    incoming = [(event, mapping) for event, mapping in edges if mapping[1] == collector["pid"]]
    children = [(event, mapping) for event, mapping in edges if mapping[1] == ps["pid"]]
    if len(incoming) != 1 or len(children) != 1:
        return False
    parent, identity = incoming[0]
    child, child_identity = children[0]
    # CLONE_NEWPID changes which namespace the child's own PID belongs to;
    # CLONE_THREAD is not a new independently identified process. Neither is
    # sufficient for this deliberately narrow process-to-process diagnostic.
    if any(flag in event["body"] for event in (parent, child) for flag in ("CLONE_NEWPID", "CLONE_THREAD")):
        return False
    for source, mapping in ((parent, identity), (child, child_identity)):
        if source["pid"] == mapping[1] or sum(event["pid"] == source["pid"] and entry[0] == mapping[0]
                                             for event, entry in edges) != 1:
            return False
    return (identity[0] == target and parent["time"] < collector["activationTime"] and
            child["pid"] == collector["pid"] and collector["time"] < child["time"] < ps["time"])


def admission_diagnostics(prefix, native, node, lean, global_root):
    """Return fixed enums, bounded numbers and booleans even for hostile traces."""
    result = {"qualification": False, "rawDiagnosticUploaded": False, "traceStatus": "unavailable",
              "installedChain": "unknown", "psBinding": "unverified", "installedAdmission": "unknown"}
    try:
        prefix, native, node, lean, global_root = map(Path, (prefix, native, node, lean, global_root))
        files = list(prefix.parent.glob(prefix.name + ".[0-9]*"))
        if not files:
            result["traceStatus"] = "absent"
            return result
        if len(files) > MAX_TRACE_FILES or any(file.is_symlink() or not file.is_file() for file in files) or \
                sum(file.stat().st_size for file in files) > MAX_TRACE_BYTES:
            result["traceStatus"] = "over_limit"
            return result
        observed = events(prefix)
        launches = [(event, executable(event)) for event in observed]
        launches = [(event, launch) for event, launch in launches if launch is not None]
        result["traceStatus"] = "complete"
        result["installedChain"], collector = _chain(launches, native, node, lean, global_root)
        candidates = [(event, _ps_target(argv)) for event, (path, argv) in launches if path == b"/bin/ps"]
        candidates = [(event, target) for event, target in candidates if target is not None]
        result["psCandidates"] = len(candidates)
        if len(candidates) != 1:
            return result
        ps, target = candidates[0]
        observation, end = _ps_observation(observed, ps, target)
        result["psObservation"] = observation
        if _binding(observed, collector, ps, target, end):
            result["psBinding"] = "explicit_pidns_clone_edges"
            if observation["status"] == "nonzero_exit":
                result["installedAdmission"] = "ps_nonzero_exit"
            elif observation["status"] == "observed" and observation["procStatus"] != "inconsistent":
                result["installedAdmission"] = observation["observedGuard"]
        return result
    except Exception:
        # Existing trace helpers can include raw syscall text in exceptions.
        # Never stringify them, and discard partial observations on failure.
        return {"qualification": False, "rawDiagnosticUploaded": False, "traceStatus": "unavailable",
                "installedChain": "unknown", "psBinding": "unverified", "installedAdmission": "unknown"}
