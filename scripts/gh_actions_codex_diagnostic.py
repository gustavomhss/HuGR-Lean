"""Bounded observations from rejected native traces; never an acceptance oracle.

Paths, argv, environment values and IO buffers stay private. Hashes identify exact
bytes, not trust. File fingerprints describe the observer's filesystem AFTER the
run, not the executable image mapped by the tracee. Clone groups are inferred from
explicit CLONE_THREAD edges, not observed kernel TGIDs or terminal process groups.
"""
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import re
import stat

from docker_ps_trace import events, executable
from gh_actions_admission_diagnostic import _descriptor
from gh_actions_codex_proof import clone_pid_mapping, exec_environment

SHA = lambda value: hashlib.sha256(value).hexdigest()
NAMES = frozenset(b"gh git bash sh dash env ps stty tty cat less more pager sed grep awk gawk nawk tr cut head tail sort wc xargs find printf echo true false dircolors tput dirname basename uname date id whoami hostname readlink realpath which clear_console locale loginctl xdg-open xdg-settings open brew node npm npx corepack bun deno python python3 ruby perl ssh curl wget nc busybox dpkg rpm apt apt-get snap yum dnf openssl kill timeout sleep ls pwd printenv tee script setsid dbus-send gpg security pass git-credential-manager git-credential-cache git-credential-store codex".split())
NAMES = NAMES | {b"infocmp"}
OPTIONS = {value.encode(): value for value in (
    "--prefix", "--version", "--help", "--exec-path", "--show-toplevel", "--git-dir", "--is-inside-work-tree",
    "--get", "--get-regexp", "--list", "--global", "--system", "--local", "--null", "--format", "--pretty",
    "--log", "--attempt", "--repo", "--no-pager", "--quiet", "--norc", "--noprofile", "--login",
    "-c", "-p", "-i", "-o", "-l", "-s", "-n", "-v", "-h", "-R", "-F", "-X", "-q", "-r", "-e",
    "config", "remote", "rev-parse", "log", "show", "run", "view", "core.pager", "credential.helper", "-1", "dumb")}
PHASES = ("before_pipe", "before_redirect", "after_pipe", "after_redirect")
MAX_EXECS, MAX_NODES, MAX_GROUPS, MAX_STREAMS = 8, 64, 12, 12


def _section(action, *args):
    try:
        return action(*args)
    except Exception:
        return {"status": "unavailable"}


def _name(path):
    name = path.rsplit(b"/", 1)[-1]
    if name in NAMES:
        return name.decode("ascii")
    return "python_versioned" if re.fullmatch(rb"python3\.[0-9]{1,2}", name) else "other"


def _argv_hash(argv):
    # Length framing distinguishes [ab, c] from [a, bc], including empty args.
    digest = hashlib.sha256(b"codex-exec-argv-v1\0")
    digest.update(len(argv).to_bytes(8, "big"))
    for arg in argv:
        digest.update(len(arg).to_bytes(8, "big"))
        digest.update(arg)
    return digest.hexdigest()


def _arg(arg):
    if arg in OPTIONS:
        return OPTIONS[arg]
    if arg.split(b"=", 1)[0] in OPTIONS and b"=" in arg:
        return OPTIONS[arg.split(b"=", 1)[0]] + "=<value>"
    return ("empty" if not arg else "other_option" if arg.startswith(b"-") else
            "absolute_path" if arg.startswith(b"/") else "other_text")


def _environment(event):
    env = exec_environment(event)
    return {"status": "observed", "ciNonempty": bool(env.get(b"CI")),
            "noUpdateNotifierNonempty": bool(env.get(b"GH_NO_UPDATE_NOTIFIER")),
            "ghPagerIsCat": env.get(b"GH_PAGER") == b"cat", "pagerIsCat": env.get(b"PAGER") == b"cat"}


def _fingerprint(path, budget):
    result = {"status": "unavailable", "scope": "post_run_observer_filesystem_not_exec_image"}
    if not path.startswith(b"/") or path.startswith((b"/proc/", b"/sys/", b"/dev/")):
        return {**result, "reason": "relative_or_virtual_path"}
    try:
        resolved = os.path.realpath(path)
        if resolved.startswith((b"/proc/", b"/sys/", b"/dev/")):
            return {**result, "reason": "virtual_target"}
        result["canonicalPathSHA256"] = SHA(resolved)
        descriptor = os.open(resolved, os.O_RDONLY | os.O_NONBLOCK | getattr(os, "O_NOFOLLOW", 0))
        with os.fdopen(descriptor, "rb") as file:
            before = os.fstat(file.fileno())
            if not stat.S_ISREG(before.st_mode) or not before.st_mode & 0o111:
                return {**result, "reason": "not_regular_executable"}
            if before.st_size > min(128 * 1024**2, budget[0]):
                return {**result, "reason": "size_bound"}
            digest, size, head = hashlib.sha256(), 0, b""
            while chunk := file.read(min(1024**2, before.st_size - size + 1)):
                if not head:
                    head = chunk[:4096]
                size += len(chunk)
                if size > before.st_size:
                    return {**result, "reason": "changed_during_read"}
                digest.update(chunk)
            after = os.fstat(file.fileno())
        budget[0] -= size
        fields = lambda value: (value.st_dev, value.st_ino, value.st_size, value.st_mtime_ns, value.st_ctime_ns)
        if size != before.st_size or fields(before) != fields(after):
            return {**result, "reason": "changed_during_read"}
        kind = "elf" if head.startswith(b"\x7fELF") else "script" if head.startswith(b"#!") else "other"
        result.update(status="observed", bytes=size, sha256=digest.hexdigest(), kind=kind)
        if kind == "script":
            header = head.split(b"\n", 1)[0]
            parts = header[2:].split()
            result["shebangComplete"] = b"\n" in head or size <= len(head)
            result["shebangSHA256"] = SHA(header)
            result["interpreterClass"] = _name(parts[0]) if parts else "other"
            result["interpreterPathSHA256"] = SHA(parts[0]) if parts else None
        return result
    except (OSError, ValueError):
        return {**result, "reason": "unreadable"}


def _identity(launch, budget):
    path, argv = launch
    return {"pathSHA256": SHA(path), "pathBytes": len(path), "basenameClass": _name(path),
            "argvSHA256": _argv_hash(argv), "argumentCount": len(argv),
            "argumentClasses": [_arg(arg) for arg in argv[1:17]], "omittedArguments": max(0, len(argv) - 17),
            "argv0Relation": "missing" if not argv else "exact_path" if argv[0] == path else
                             "basename" if argv[0] == path.rsplit(b"/", 1)[-1] else "other",
            "file": _section(_fingerprint, path, budget)}


def _birth(pid, incoming, native_time):
    event = incoming.get(pid)
    if event is None:
        return {"status": "not_observed"}
    body, mapping = event["body"], clone_pid_mapping(event["body"])
    flags = re.search(r"\bflags=([^,})]+)", body)
    tokens = flags[1].split("|") if flags else []
    known = ("CLONE_THREAD", "CLONE_VM", "CLONE_FILES", "CLONE_FS", "CLONE_VFORK", "CLONE_NEWPID",
             "CLONE_SIGHAND", "CLONE_SYSVSEM", "CLONE_SETTLS", "CLONE_PARENT_SETTID", "CLONE_CHILD_SETTID",
             "CLONE_CHILD_CLEARTID", "CLONE_PIDFD", "CLONE_PARENT", "SIGCHLD")
    return {"status": "observed", "cloneCallerPid": event["pid"], "afterNativeExecNs": event["time"] - native_time,
            "operation": "clone3" if body.startswith("clone3(") else "clone",
            "innerPid": mapping[0], "explicitPidNamespaceMapping": mapping[2],
            "flags": [flag for flag in known if flag in tokens],
            "unknownFlagTokens": sum(token not in known for token in tokens), "flagsParsed": bool(flags)}


def _group(pid, incoming):
    seen = set()
    while pid in incoming and "CLONE_THREAD" in incoming[pid]["body"]:
        if pid in seen or len(seen) >= 4096:
            return None
        seen.add(pid)
        pid = incoming[pid]["pid"]
    return pid


def _sink(body):
    match = re.match(r"(read|write|writev)\(([0-9]+)(?:<([^>]+)>)?,", body)
    if not match:
        return None
    value = _descriptor(match[3]) if match[3] else None
    kind = "unattributed"
    if value is not None:
        kind = ("pipe" if re.fullmatch(rb"pipe:\[[0-9]+\]", value) else
                "socket" if re.fullmatch(rb"socket:\[[0-9]+\]", value) else
                "pty_slave" if re.fullmatch(rb"/dev/pts/[0-9]+", value) else
                "controlling_tty" if value == b"/dev/tty" else "dev_null" if value == b"/dev/null" else
                "anonymous_inode" if value.startswith(b"anon_inode:") else
                "proc_file" if value.startswith(b"/proc/") else "file_path" if value.startswith(b"/") else "other")
    return {"fd": int(match[2]), "direction": "read" if match[1] == "read" else "write",
            "sinkClass": kind, "sinkSHA256": SHA(value) if value is not None else None}


def _io_priority(item):
    return (item["fd"] not in (1, 2), item["phase"] != "after_native_exec", item["sinkClass"] != "pipe", item["fd"])


def _io_add(rows, event, native_time):
    item = _section(_sink, event["body"])
    if not item or "fd" not in item:
        return 1
    item["phase"] = "before_native_exec" if event["time"] < native_time else "after_native_exec"
    key = (item["fd"], item["direction"], item["sinkSHA256"], item["phase"])
    omitted = 0
    if key not in rows and len(rows) >= 256:
        worst = max(rows, key=lambda value: _io_priority(rows[value]))
        if _io_priority(item) >= _io_priority(rows[worst]):
            return 1
        omitted = rows.pop(worst)["calls"]
    row = rows.setdefault(key, {**item, "pids": [], "calls": 0, "returnedBytes": 0, "errorReturns": 0, "unparsedReturns": 0})
    if event["pid"] not in row["pids"]:
        row["pids"].append(event["pid"])
    row["calls"] += 1
    result = re.search(r"\)\s+= ([0-9]+)$", event["body"])
    if result:
        row["returnedBytes"] += int(result[1])
    elif re.search(r"\)\s+= (?:-1 |\? ERESTARTSYS )", event["body"]):
        row["errorReturns"] += 1
    else:
        row["unparsedReturns"] += 1
    return omitted


def _groups(observed, pids, incoming, native_begin):
    mapping = {pid: _group(pid, incoming) for pid in pids}
    leaders = list(dict.fromkeys(mapping.values()))[:MAX_GROUPS]
    groups = {leader: {"cloneThreadGroupLeaderPid": leader, "members": [], "exitGroupCalls": 0,
                      "zeroExitGroupCalls": 0, "nonzeroExitGroupCalls": 0, "unparsedExitRecords": 0,
                      "threadExitCalls": 0, "exitMarkers": 0, "killedMarkers": 0,
                      "exitRecords": [], "omittedExitRecords": 0, "io": {}, "omittedIoRecords": 0}
              for leader in leaders}
    for pid, leader in mapping.items():
        if leader in groups:
            groups[leader]["members"].append(pid)
    for event in observed:
        if event["pid"] not in mapping or mapping[event["pid"]] not in groups:
            continue
        row, body = groups[mapping[event["pid"]]], event["body"]
        if body.startswith(("read(", "write(", "writev(")):
            row["omittedIoRecords"] += _io_add(row["io"], event, native_begin["time"])
        if not body.startswith(("exit(", "exit_group(", "+++ exited", "+++ killed")):
            continue
        call = re.fullmatch(r"(exit_group|exit)\((-?[0-9]+)\)\s+= \?", body)
        marker = re.fullmatch(r"\+\+\+ exited with ([0-9]+) \+\+\+", body)
        kind = call[1] if call else "exit_marker" if marker else "killed_marker" if body.startswith("+++ killed") else "unparsed"
        code = int(call[2]) if call else int(marker[1]) if marker else None
        if code is not None and not -2**31 <= code < 2**31:
            kind, code = "unparsed", None
        if kind == "exit_group":
            row["exitGroupCalls"] += 1
            row["zeroExitGroupCalls" if code == 0 else "nonzeroExitGroupCalls"] += 1
        if kind == "unparsed":
            row["unparsedExitRecords"] += 1
        for event_kind, count_key in (("exit", "threadExitCalls"), ("exit_marker", "exitMarkers"), ("killed_marker", "killedMarkers")):
            if kind == event_kind:
                row[count_key] += 1
        record = {"pid": event["pid"], "afterNativeExecNs": event["time"] - native_begin["time"], "kind": kind, "code": code}
        if len(row["exitRecords"]) < 8:
            row["exitRecords"].append(record)
        else:
            row["omittedExitRecords"] += 1
            rank = lambda value: (value["kind"] != "exit_group", value["kind"] != "killed_marker", value["code"] in (0, None))
            worst = max(range(8), key=lambda index: rank(row["exitRecords"][index]))
            if rank(record) < rank(row["exitRecords"][worst]):
                row["exitRecords"][worst] = record
    for row in groups.values():
        streams = sorted(row["io"].values(), key=_io_priority)
        row["omittedIoRecords"] += sum(item["calls"] for item in streams[MAX_STREAMS:])
        row["io"] = streams[:MAX_STREAMS]
    return {"status": "observed", "groups": list(groups.values()), "omittedGroups": len(set(mapping.values())) - len(groups),
            "groupSemantics": "clone_time_CLONE_THREAD_edges_only_not_kernel_TGID_or_PGID",
            "ioSemantics": "provided_records_only_syscall_return_counts_buffers_and_fd_inheritance_not_proved"}


def _controls(prefixes):
    result = {}
    for phase in PHASES:
        if not prefixes or phase not in prefixes:
            result[phase] = {"status": "not_supplied"}
            continue
        metadata = {"status": "unavailable", "reason": "trace_read_unavailable"}
        try:
            prefix = Path(prefixes[phase])
            files = list(prefix.parent.glob(prefix.name + ".[0-9]*"))
            metadata["traceFiles"] = len(files)
            if not files or len(files) > 128:
                metadata["reason"] = "no_trace_files" if not files else "file_count_bound"
                result[phase] = metadata
                continue
            metadata["traceBytes"] = sum(file.stat().st_size for file in files)
            if metadata["traceBytes"] > 16 * 1024**2:
                metadata["reason"] = "byte_count_bound"
                result[phase] = metadata
                continue
            metadata["reason"] = "trace_decode_rejected"
            launches = [launch for event in events(prefix) if (launch := executable(event)) is not None]
            result[phase] = {**metadata, "status": "observed", "reason": "complete_exec_trace",
                             "launches": [(SHA(path), _argv_hash(argv)) for path, argv in launches]}
        except Exception:
            result[phase] = metadata
    return result


def unexpected_exec_diagnostic(unexpected, native_members, native_begin, observed, incoming, shell_family,
                               control_prefixes=None):
    """Return only bounded fixed fields/hashes; a diagnostic failure never qualifies."""
    result = {"version": 1, "qualification": False, "compact": False, "modelVisible": False, "rawUploaded": False,
              "status": "partial", "successfulUnexpectedExecs": len(unexpected),
              "nativeFamilyExecs": sum(event["pid"] in native_members for event, _ in unexpected),
              "beforeNativeExecs": sum(event["time"] < native_begin["time"] for event, _ in unexpected),
              "classes": dict(sorted(Counter(_name(path) for _, (path, _) in unexpected).items())),
              "argvHashFormat": "SHA256(codex-exec-argv-v1_NUL_then_u64be_argc_then_each_u64be_length_and_bytes)",
              "ordering": "strace_syscall_entry_records_not_physical_delivery", "executions": []}
    try:
        budget, controls = [256 * 1024**2], _controls(control_prefixes)
        result["nativeExecutable"] = _identity(executable(native_begin), budget)
        result["nativeEnvironment"] = _section(_environment, native_begin)
        native_group = _group(native_begin["pid"], incoming)
        priority = [native_begin["pid"], *(event["pid"] for event, _ in unexpected[:MAX_EXECS])]
        for pid in list(priority):
            depth = 0
            while pid in incoming and depth < 32:
                pid, depth = incoming[pid]["pid"], depth + 1
                if pid in shell_family:
                    priority.append(pid)
        pids = list(dict.fromkeys([*priority, *sorted(native_members), *sorted(shell_family)]))[:MAX_NODES]
        result["lineage"] = [{"pid": pid, "nativeFamily": pid in native_members,
                              "cloneThreadGroupLeaderPid": _group(pid, incoming),
                              "birth": _section(_birth, pid, incoming, native_begin["time"])} for pid in pids]
        result["omittedLineageNodes"] = len(set(shell_family) - set(pids))
        result["lifecycleAndIo"] = _section(_groups, observed, pids, incoming, native_begin)
        for event, launch in unexpected[:MAX_EXECS]:
            identity = _identity(launch, budget)
            group = _group(event["pid"], incoming)
            matched = {}
            for phase, control in controls.items():
                pairs = control.get("launches", [])
                matched[phase] = {"status": control["status"],
                                  **{key: control[key] for key in ("reason", "traceFiles", "traceBytes") if key in control},
                                  "scope": "exec_matches_anywhere_in_control_no_ancestry_or_IO_claim",
                                  "exactPathMatches": sum(path == identity["pathSHA256"] for path, _ in pairs),
                                  "exactArgvMatches": sum(args == identity["argvSHA256"] for _, args in pairs),
                                  "exactLaunchMatches": pairs.count((identity["pathSHA256"], identity["argvSHA256"]))}
            result["executions"].append({**identity, "pid": event["pid"], "recordIndex": event["index"],
                "afterNativeExecNs": event["time"] - native_begin["time"], "nativeFamily": event["pid"] in native_members,
                "cloneThreadGroupLeaderPid": group, "sharesNativeCloneThreadGroup": group == native_group,
                "execFromNonleaderCloneThread": group != event["pid"],
                "environment": _section(_environment, event), "ordinaryControlMatches": matched})
        result["omittedExecutions"] = max(0, len(unexpected) - MAX_EXECS)
        result["status"] = "observed"
    except Exception:
        # Already collected independent sections survive an unsupported detail.
        pass
    # A hard serialized limit also covers unusual numeric trace fields. Omission
    # is explicit and cannot change the caller's already determined rejection.
    if len(json.dumps(result).encode()) > 128 * 1024:
        return {"version": 1, "qualification": False, "compact": False, "modelVisible": False,
                "rawUploaded": False, "status": "over_bound", "detailsOmitted": True}
    return result
