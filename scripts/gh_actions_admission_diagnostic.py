"""Observation-only terminal admission facts from a private native strace.

No command, environment, pathname, stdout or exception text leaves this helper.
Codex requires explicit --decode-pids=pidns clone mappings to bind ps to the
installed CLI. Declared namespace-free LocalWorkspace uses observed process
births and bounded execution lifetimes. Matching argv alone never binds ps.
Neither diagnostic replaces the compact harness proof.
"""
import json
from pathlib import Path
import re

from docker_ps_trace import HEX, decode, events, executable, output_write
from gh_actions_codex_proof import ARGV, clone_pid_mapping, exec_environment
from gh_actions_openhands_trace import (ProcessGraph, gh_collector_calls, installed_cli_calls,
    installed_cli_counts, installed_shim_dispatch, native_backend_counts)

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
        if executable(event) is not None or event["body"].startswith(("exit(", "exit_group(", "+++ killed by", "+++ exited")):
            return event
    return None


def _chain(launches, native, node, lean, global_root):
    def path(value):
        return Path(value.decode()).resolve()
    shims = [(event, argv) for event, (file, argv) in launches
             if path(file) == (global_root / "bin/gh").resolve()]
    if not shims:
        return "missing", None
    if len(shims) != 1:
        return "ambiguous", None
    shim, shim_args = shims[0]
    collectors = gh_collector_calls(installed_cli_calls(launches, node, lean), shim)
    if not collectors:
        return "missing", None
    if len(collectors) != 1:
        return "ambiguous", None
    collector, (_, args) = collectors[0]
    expected = [arg.encode() for arg in ARGV]
    if not (shim["pid"] == collector["pid"] and shim["time"] < collector["time"] and
            shim_args == [b"gh", *expected] and len(args) == 5 + len(expected) and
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


def _package_environment(collector):
    try:
        env = exec_environment(collector)
        event = env.get(b"npm_lifecycle_event", b"").decode("utf-8", "strict")
        raw = env.get(b"npm_config_argv", b"").decode("utf-8", "strict")
        within = len(raw.encode("utf-16-le", "surrogatepass")) // 2 <= 65536
        classic = False
        if event and raw and within:
            try:
                data = json.loads(raw, parse_constant=lambda _: (_ for _ in ()).throw(ValueError()))
                classic = (isinstance(data, dict) and data.get("remain") == [] and
                           isinstance(data.get("original"), list) and isinstance(data.get("cooked"), list) and
                           data["cooked"] == ["run", event])
            except (ValueError, TypeError, RecursionError):
                pass
        package, script = b"npm_package_json" in env, b"npm_lifecycle_script" in env
        berry, project = bool(env.get(b"BERRY_BIN_FOLDER")), bool(env.get(b"PROJECT_CWD"))
        return {"status": "observed", "lifecycleEventNonempty": bool(event), "classicArgvNonempty": bool(raw),
                "classicArgvWithinLimit": within, "classicRunRecordMatches": classic,
                "packageJsonPresent": package, "lifecycleScriptPresent": script,
                "berryBinNonempty": berry, "projectCwdNonempty": project,
                "inPackageScript": bool(event) and (classic or package and (script or berry and project))}
    except Exception:
        return {"status": "unavailable"}


def _ioctl_facts(observed, collector, end):
    facts = {}
    for fd, role in enumerate(("stdin", "stdout", "stderr")):
        types = {"TCGETS": [], "TIOCGWINSZ": []}
        sizes = []
        for event in observed:
            if event["pid"] != collector["pid"] or not collector["time"] < event["time"] < end["time"]:
                continue
            body = event["body"]
            start = re.match(r"ioctl\(" + str(fd) + r"(?:<[^>]*>)?, (TCGETS|TIOCGWINSZ), ", body)
            if start is None:
                continue
            operation = start[1]
            match = re.fullmatch(r"ioctl\([0-2](?:<[^>]*>)?, (?:TCGETS|TIOCGWINSZ), (.*)\)\s+= (0|-1 [A-Z][A-Z0-9_]* \([^\n]*\))", body)
            status = "unrecognized"
            if match:
                if match[2] == "0":
                    status = "success"
                    if operation == "TIOCGWINSZ":
                        size = re.fullmatch(r"\{ws_row=([0-9]{1,5}), ws_col=([0-9]{1,5}), ws_xpixel=([0-9]{1,5}), ws_ypixel=([0-9]{1,5})\}", match[1])
                        if size and all(int(value) <= 65535 for value in size.groups()):
                            sizes.append((int(size[1]), int(size[2])))
                        else:
                            status = "unrecognized"
                elif match[2].startswith("-1 ENOTTY "):
                    status = "not_tty"
                elif match[2].startswith("-1 EBADF "):
                    status = "invalid_fd"
                else:
                    status = "other_error"
            types[operation].append(status)
        result = {}
        for operation, label in (("TCGETS", "tcgets"), ("TIOCGWINSZ", "winsize")):
            values = types[operation]
            result[label + "Calls"] = len(values)
            result[label + "Status"] = "unobserved" if not values else values[0] if len(set(values)) == 1 else "conflicting"
        if sizes and result["winsizeStatus"] == "success":
            if len(set(sizes)) == 1:
                result["rows"], result["columns"] = sizes[0]
            else:
                result["winsizeStatus"] = "conflicting"
        facts[role] = result
    return facts


def _local_binding(observed, graph, collector, ps, target, ps_end):
    if graph is None or ps_end is None or target != collector["pid"]:
        return False
    end, birth = _end(observed, collector), graph.births.get(collector["pid"])
    return bool(end and birth and birth["time"] < collector["activationTime"] and
                collector["time"] < ps["time"] < ps_end["time"] < end["time"] and
                graph.descends(collector, ps) and graph.unchanged_until(collector, ps_end["time"]) and
                graph.unchanged_until(ps, ps_end["time"] - 1))


def _local_observation(result, observed, launches, collector, tmux_binary):
    try:
        graph = ProcessGraph(observed)
        result["localLineage"] = "observed"
    except Exception:
        graph = None
        result["localLineage"] = "unavailable"
    result["nativeBackend"] = native_backend_counts(observed, launches, graph, tmux_binary)
    candidates = [(event, _ps_target(argv)) for event, (path, argv) in launches if path == b"/bin/ps"]
    candidates = [(event, target) for event, target in candidates if target is not None]
    result["psCandidates"] = len(candidates)
    if collector is None:
        return result
    result["installedEnvironment"] = _package_environment(collector)
    end = _end(observed, collector)
    result["collectorWindow"] = "observed" if end else "incomplete"
    if end:
        result["standardFds"] = _ioctl_facts(observed, collector, end)
    owned = [(ps, target, _end(observed, ps)) for ps, target in candidates if graph is not None and
             target == collector["pid"] and graph.descends(collector, ps)]
    result["boundPsCandidates"] = len(owned)
    if len(owned) != 1:
        return result
    ps, target, ps_end = owned[0]
    observation, end = _ps_observation(observed, ps, target)
    result["psObservation"] = observation
    if _local_binding(observed, graph, collector, ps, target, ps_end):
        result["psBinding"] = "namespace_free_process_graph"
        if observation["status"] == "nonzero_exit":
            result["installedAdmission"] = "ps_nonzero_exit"
        elif observation["status"] == "observed" and observation["procStatus"] != "inconsistent":
            result["installedAdmission"] = observation["observedGuard"]
    return result


def _admission_diagnostics(prefix, native, node, lean, global_root, tmux_binary=None):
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
        result["installedCli"] = installed_cli_counts(installed_cli_calls(launches, node, lean))
        if tmux_binary is not None:
            return _local_observation(result, observed, launches, collector, tmux_binary)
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


def admission_diagnostics(prefix, native, node, lean, global_root):
    """Codex: explicit PID-namespace translations remain mandatory for ps binding."""
    return _admission_diagnostics(prefix, native, node, lean, global_root)


def openhands_admission_diagnostics(prefix, native, node, lean, global_root, tmux_binary):
    """Observer facts for declared namespace-free LocalWorkspace, never qualification.

    Exact-gh exec environments and standard-fd ioctl results are separate facts;
    they cannot identify an absent ps call's guard or prove terminal eligibility.
    """
    return _admission_diagnostics(prefix, native, node, lean, global_root, tmux_binary)
