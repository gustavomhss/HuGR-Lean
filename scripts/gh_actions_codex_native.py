"""Narrow Codex fallback proof at the native accepted-write boundary.

This is NOT a PTY merged-stream, recovery, first-view or model-delivery oracle.
Per-fd hashes concatenate accepted buffers in strace syscall-entry record order;
cross-thread physical delivery order is not claimed. The ordinary stdout control
is a separate invocation. All trace files and payloads remain private.
"""
from pathlib import Path
import re
import shutil

from docker_ps_trace import HEX, decode, events, executable
from gh_actions_admission_diagnostic import _binding, _chain, _descriptor, _ps_observation, _ps_target
from gh_actions_codex_proof import ARGV, SHA, ProofError, check, clone_pid_mapping, tool_environment_proof
from gh_actions_codex_diagnostic import unexpected_exec_diagnostic
from gh_actions_codex_probe_diagnostic import foreground_probe_write_diagnostic
from gh_actions_codex_ps_setup import foreground_pipe_setup_proof, original_auxiliary_events
from gh_actions_codex_auxiliary import auxiliary_proof, infocmp_candidate, native_threads
from gh_actions_openhands_trace import installed_cli_calls, scoped_trace
from gh_actions_trace import _descriptor_path, _terminal_write


def _read(prefix):
    try:
        files = list(prefix.parent.glob(prefix.name + ".[0-9]*"))
        check(files and len(files) <= 4096 and sum(file.stat().st_size for file in files) <= 512 * 1024**2,
              "native write proof trace exceeds its private bounds")
        return events(prefix)
    except ProofError:
        raise
    except Exception:
        raise ProofError("private native write trace could not be decoded") from None


def complete_native_scope(raw, target, native, node, lean):
    """Retain COMPLETE CLI/gh family files, including PIDNS runtime threads.

    The shared scope intentionally omits unrelated runtime IO. It is sufficient
    for compact broker reads, but cannot alone qualify native family writes.
    Missing mappings/files are errors, never permission to discard a writer.
    """
    raw, target = Path(raw), Path(target)
    result = scoped_trace(raw, target, native, node, lean)
    observed = _read(target)
    launches = [(event, executable(event)) for event in observed]
    launches = [(event, launch) for event, launch in launches if launch is not None]
    installed = installed_cli_calls(launches, node, lean)
    selected = {event["pid"] for event, _ in installed}
    # Scope is a conservative superset; the proof binds the exact shim chain.
    # Starting at Node would discard a silent dash subshell's earlier IO.
    starts = {pid: min(event["time"] for event, _ in launches if event["pid"] == pid) for pid in selected}
    for event in observed:
        if event["pid"] not in selected or event["time"] < starts[event["pid"]]:
            continue
        mapping = clone_pid_mapping(event["body"])
        if mapping:
            check(mapping[2], "native write scope lacks an explicit PID namespace mapping")
            child = mapping[1]
            check(child not in selected, "native write scope contains reused process IDs")
            selected.add(child)
            starts[child] = event["time"]
    family = set(selected)
    pipe_sinks = set()
    for pid in family:
        source = Path(str(raw) + "." + str(pid))
        check(source.is_file() and not source.is_symlink(), "native scope is missing an activated family file")
        with source.open() as lines:
            for line in lines:
                write = re.match(r"[0-9]+\.[0-9]+ writev?\([0-9]+<([^>]+)>", line)
                sink = _descriptor(write[1]) if write else None
                if sink is not None and re.fullmatch(rb"pipe:\[[0-9]+\]", sink):
                    pipe_sinks.add(sink)
                    check(len(pipe_sinks) <= 256, "native scope has too many auxiliary output pipes")
    # A missing birth edge must not silently discard an orphan terminal writer.
    # Retain its whole file too; the proof will reject any writer at the chosen
    # sink outside the bound family (except the shell's surrounding prompts).
    terminal_writers, pipe_writers, pipe_readers = set(), set(), set()
    for file in raw.parent.glob(raw.name + ".[0-9]*"):
        with file.open() as lines:
            for line in lines:
                io = re.match(r"[0-9]+\.[0-9]+ (read|writev?)\([0-9]+<([^>]+)>", line)
                if not io:
                    continue
                pid = int(file.name.rsplit(".", 1)[1])
                if io[1] != "read" and re.fullmatch(r"/dev/pts/[0-9]+", _descriptor_path(io[2])):
                    terminal_writers.add(pid)
                if _descriptor(io[2]) in pipe_sinks:
                    (pipe_readers if io[1] == "read" else pipe_writers).add(pid)
    selected.update(terminal_writers | pipe_writers | pipe_readers)
    for pid in selected:
        source, destination = Path(str(raw) + "." + str(pid)), Path(str(target) + "." + str(pid))
        check(source.is_file() and destination.is_file() and not source.is_symlink() and not destination.is_symlink(),
              "native write scope is missing a complete process file")
        shutil.copyfile(source, destination)
    result.update({"scope": "lifecycle_complete_cli_native_family_and_terminal_writer_io",
                   "completeFamilyFiles": len(family), "completeTerminalWriterFiles": len(terminal_writers - family),
                   "completeAuxiliaryPipeWriterFiles": len(pipe_writers - family),
                   "completeAuxiliaryPipeReaderFiles": len(pipe_readers - family)})
    return result


def _births(observed):
    incoming, targets = {}, set()
    for event in observed:
        mapping = clone_pid_mapping(event["body"])
        if mapping is None:
            continue
        inner, child, translated = mapping
        # Untranslated harness ancestors can exist outside the sandbox. Their
        # edges cannot establish any supported sandbox process relationship.
        if not translated:
            continue
        check(child != event["pid"] and child not in incoming and (event["pid"], inner) not in targets,
              "native write lineage has ambiguous or reused PID mappings")
        incoming[child] = event
        targets.add((event["pid"], inner))
    return incoming


def _family(observed, begin, incoming):
    members = {begin["pid"]: begin["time"]}
    for event in observed:
        if event["pid"] not in members or event["time"] < members[event["pid"]]:
            continue
        mapping = clone_pid_mapping(event["body"])
        if mapping:
            child = mapping[1]
            check(mapping[2] and incoming.get(child) == event and "CLONE_NEWPID" not in event["body"],
                  "native write lineage lacks an unambiguous explicit PID namespace edge")
            check(child not in members, "native write lineage contains a cycle")
            members[child] = event["time"]
    return members


def _exit(observed, members, after, label):
    exits = [event for event in observed if event["pid"] in members and event["time"] > after and
             event["body"].startswith("exit_group(")]
    check(len(exits) == 1 and re.fullmatch(r"exit_group\(0\)\s+= \?", exits[0]["body"]),
          label + " did not exit successfully exactly once")
    return exits[0]


def _shell_completion(observed, shell):
    ended, marker = False, False
    for event in observed:
        if event["pid"] != shell["pid"] or event["time"] < shell["time"]:
            continue
        body = event["body"]
        if body.startswith("+++ exited"):
            check(not marker and re.fullmatch(r"\+\+\+ exited with 0 \+\+\+", body),
                  "interactive Bash has a contradictory exit marker")
            ended, marker = True, True
            continue
        check(not ended and not body.startswith("+++ killed by"),
              "interactive Bash has an incomplete or contradictory lifetime")
        if body.startswith(("exit(", "exit_group(")):
            check(re.fullmatch(r"exit(?:_group)?\(0\)\s+= \?", body), "interactive Bash exit differs")
            ended = True


def _write(event):
    body = event["body"]
    if not body.startswith(("write(", "writev(")):
        return None
    start = re.match(r"(writev?)\(([0-9]+)(?:<([^>]+)>)?,", body)
    check(start is not None, "native write descriptor could not be decoded")
    fd = int(start[2])
    sink = _descriptor_path(start[3]) if start[3] else None
    terminal = bool(sink and re.fullmatch(r"/dev/pts/[0-9]+", sink))
    if fd not in (1, 2) and not terminal:
        return None
    check(terminal, "native stdout or stderr is not bound to an exact PTY slave")
    check(fd in (1, 2), "native terminal output used an unattributed descriptor")
    plain = re.sub(r"^(writev?\([0-9]+)<[^>]+>", r"\1", body)
    check(re.search(r"\)\s+= (?:[0-9]+|-1 (?:EINTR|EAGAIN|EWOULDBLOCK) \([^\n]*\)|"
                    r"\? ERESTARTSYS \(To be restarted if SA_RESTART is set\))$", plain),
          "native terminal write returned an unsupported result")
    try:
        value, restarted = _terminal_write(plain)
        check(value is not None and value[0] == fd, "native write descriptor changed while decoded")
    except Exception:
        raise ProofError("native terminal write is incomplete or malformed") from None
    return fd, sink, value[1], restarted


def _complete_ps_reads(observed, ps, target, end):
    # The diagnostic deliberately ignores unrelated/unrecognized reads. A proof
    # must additionally reject malformed target reads even beside a good record.
    for event in observed:
        if event["pid"] != ps["pid"] or not ps["time"] < event["time"] < end["time"]:
            continue
        body = event["body"]
        if not body.startswith("read("):
            continue
        descriptor = re.match(r"read\([0-9]+<([^>]+)>,", body)
        check(descriptor is not None, "foreground probe read has no attributable descriptor")
        path = _descriptor(descriptor[1])
        if path != f"/proc/{target}/stat".encode():
            continue
        match = re.fullmatch(r'read\([0-9]+<[^>]+>, "(' + HEX + r')", ([0-9]+)\)\s+= ([0-9]+)', body)
        check(match is not None and len(decode(match[1])) == int(match[3]) <= int(match[2]),
              "foreground probe target stat read is incomplete or malformed")


def _probe_write(event, destinations):
    """Validate ps output privately through its existing spawnSync pipes only."""
    body = event["body"]
    if not body.startswith(("write(", "writev(")):
        return
    start = re.match(r"writev?\(([12])<([^>]+)>,", body)
    check(start is not None, "foreground probe write has no supported bound descriptor")
    fd, sink = int(start[1]), _descriptor(start[2])
    check(re.fullmatch(rb"(?:pipe|socket):\[[0-9]+\]", sink),
          "foreground probe write is not bound to a private pipe or socket")
    check(destinations.setdefault(fd, sink) == sink, "foreground probe write destination changed")
    plain = re.sub(r"^(writev?\([12])<[^>]+>", r"\1", body)
    check(re.search(r"\)\s+= (?:[0-9]+|-1 (?:EINTR|EAGAIN|EWOULDBLOCK) \([^\n]*\)|"
                    r"\? ERESTARTSYS \(To be restarted if SA_RESTART is set\))$", plain),
          "foreground probe write returned an unsupported result")
    try:
        value, _ = _terminal_write(plain)
        check(value is not None and value[0] == fd, "foreground probe write descriptor changed")
    except Exception:
        raise ProofError("foreground probe write is incomplete or malformed") from None


def native_write_proof(prefix, native, node, lean, global_root, *, exec_script, expected_shim_sha256, baseline_stdout,
                       provider_credential, github_credential, control_prefixes=None,
                       infocmp_binary=None, expected_infocmp_sha256=None):
    """Qualify only one observed unsupported foreground route, never a failure catch."""
    prefix, native, node, lean, global_root = map(Path, (prefix, native, node, lean, global_root))
    observed = _read(prefix)
    try:
        launches = [(event, executable(event)) for event in observed]
    except Exception:
        raise ProofError("native fallback execution trace could not be decoded") from None
    launches = [(event, launch) for event, launch in launches if launch is not None]
    expected = [arg.encode() for arg in ARGV]
    shim_bytes = (global_root / "bin/gh").read_bytes()
    check(isinstance(expected_shim_sha256, str) and re.fullmatch(r"[a-f0-9]{64}", expected_shim_sha256) and
          SHA(shim_bytes) == expected_shim_sha256, "installed gh shim changed after trusted activation")
    native_calls = [(event, launch) for event, launch in launches if Path(launch[0].decode()).resolve() == native.resolve()]
    check(len(native_calls) == 1 and native_calls[0][1][1] == [b"gh", *expected],
          "native fallback changed or repeated gh execution")
    begin, native_exec = native_calls[0]
    status, collector = _chain(launches, native, node, lean, global_root)
    check(status == "observed" and len(installed_cli_calls(launches, node, lean)) == 1,
          "native fallback installed activation chain is unverified")
    check(begin["pid"] == collector["pid"] and collector["time"] < begin["time"],
          "native fallback did not replace the installed CLI in place")
    shim = next(event for event, launch in launches if Path(launch[0].decode()).resolve() == (global_root / "bin/gh").resolve())
    chain = [(event, launch) for event, launch in launches if event["pid"] == begin["pid"]]
    check(isinstance(exec_script, str) and 0 < len(exec_script.encode()) <= 128 * 1024,
          "installed native exec script is unavailable")
    bash_dispatch = (b"/bin/bash", [b"/bin/bash", b"-p", b"-c", exec_script.encode(), b"gh", str(native).encode(), *expected])
    check(len(chain) == 5 and chain[0][0] == shim and chain[2][0]["time"] == collector["time"] and
          chain[3][1] == bash_dispatch and chain[4][0] == begin,
          "native fallback exec chain has a missing or unexpected intermediary")
    check(not any(path == b"/usr/bin/ruby" and any(b"LeanTerminalDocument" in arg for arg in argv)
                  for _, (path, argv) in launches), "native fallback unexpectedly launched a document broker")
    shells = [event for event, launch in launches if launch == (b"/bin/bash", [b"/bin/bash", b"-i"])]
    check(len(shells) == 1, "native fallback interactive shell is ambiguous")
    shell = shells[0]
    incoming = _births(observed)
    birth = incoming.get(begin["pid"])
    check(birth is not None and birth["pid"] == shell["pid"] and
          shell["time"] < birth["time"] < shim["time"] and
          not any(flag in birth["body"] for flag in ("CLONE_THREAD", "CLONE_NEWPID")),
          "native fallback is not the model-opened shell's explicitly mapped child")
    members = _family(observed, shim, incoming)
    members[begin["pid"]] = birth["time"]
    native_family = _family(observed, begin, incoming)
    native_members = native_threads(observed, begin, incoming)
    ps_calls = [(event, launch) for event, launch in launches if launch[0] == b"/bin/ps"]
    check(len(ps_calls) == 1, "native fallback foreground check is ambiguous or absent")
    ps, ps_exec = ps_calls[0]
    target = _ps_target(ps_exec[1])
    check(target is not None, "native fallback foreground check arguments differ")
    try:
        facts, ps_end = _ps_observation(observed, ps, target)
        if ps_end is not None:
            _complete_ps_reads(observed, ps, target, ps_end)
    except ProofError:
        raise
    except Exception:
        raise ProofError("native fallback foreground observation is incomplete or malformed") from None
    check(_binding(observed, collector, ps, target, ps_end) and facts.get("status") == "observed" and
          facts.get("procStatus") == "consistent" and facts.get("observedGuard") == "foreground_group_mismatch" and
          facts.get("terminalGroup") == -1 and facts["proc"]["ttyNumber"] == 0,
          "native fallback lacks the supported bound foreground rejection")
    shell_family = _family(observed, shell, incoming)
    permitted = [event for event, _ in chain] + [ps]
    unexpected = [(event, launch) for event, launch in launches if event["pid"] in shell_family and
                  event["time"] >= shim["time"] and event not in permitted]
    helpers = [(event, launch) for event, launch in unexpected if infocmp_candidate(launch, infocmp_binary)]
    if len(helpers) != len(unexpected):
        error = ProofError("native fallback shell family executed an unexpected program")
        error.nativeDiagnostic = unexpected_exec_diagnostic(unexpected, native_family, begin, observed, incoming,
                                                           shell_family, control_prefixes)
        raise error
    try:
        native_end = _exit(observed, native_members, begin["time"], "native gh")
        auxiliary_pids, auxiliary = auxiliary_proof(prefix, original_auxiliary_events(observed), incoming, members, native_members, begin, chain,
            ps, native_end, helpers, infocmp_binary, expected_infocmp_sha256)
    except ProofError as error:
        error.nativeDiagnostic = unexpected_exec_diagnostic(unexpected, native_family, begin, observed, incoming,
                                                           shell_family, control_prefixes)
        raise
    auxiliary["syscallSubset"] = ["execve", "read", "write", "writev", "clone", "clone3", "exit", "exit_group"]
    auxiliary["additionalDataOperationsRejected"] = ["sendmsg", "sendmmsg"]
    permitted += [event for event, _ in helpers]
    try:
        setup_writes, setup = foreground_pipe_setup_proof(observed, ps, incoming[ps["pid"]], collector)
    except ProofError as error:
        rejected = next((event for event in observed if event["pid"] == ps["pid"] and event["time"] < ps["time"] and
                         event["body"].startswith(("write(", "writev("))), ps)
        error.nativeDiagnostic = foreground_probe_write_diagnostic(observed, ps, incoming[ps["pid"]],
                                                                   ps_end, auxiliary, rejected)
        raise
    check(not any(event["pid"] == shell["pid"] and event["time"] > shell["time"] for event, _ in launches),
          "native fallback interactive shell replaced itself")
    for pid, started in members.items():
        if pid == begin["pid"] or pid in auxiliary_pids:
            continue
        born = incoming[pid]
        if pid == ps["pid"]:
            check(collector["time"] < born["time"] < ps["time"], "foreground process birth is out of order")
        else:
            check("CLONE_THREAD" in born["body"] and started > collector["time"],
                  "native fallback spawned an unsupported process")
            check(born["pid"] != ps["pid"] and (pid in native_members or started < chain[3][0]["time"]),
                  "native fallback thread birth belongs to an unexpected executable")
        check(Path(str(prefix) + "." + str(pid)).is_file(), "native fallback is missing a process file")
    shell_end = _exit(observed, {shell["pid"]}, shell["time"], "interactive Bash")
    _shell_completion(observed, shell)
    check(native_end["time"] < shell_end["time"], "interactive Bash exited before native gh")
    chunks, writers, calls, sinks = {1: [], 2: []}, {1: set(), 2: set()}, {1: 0, 2: 0}, set()
    interrupted, exited, exit_markers, probe_destinations = 0, set(), set(), {}
    for event in observed:
        pid, stamp, body = event["pid"], event["time"], event["body"]
        if pid not in members or pid in auxiliary_pids:
            continue
        check(stamp >= members[pid], "native fallback process has events before its mapped birth")
        check(not body.startswith("+++ killed by"), "native fallback process was killed")
        if body.startswith("+++ exited"):
            check(re.fullmatch(r"\+\+\+ exited with 0 \+\+\+", body) and pid not in exit_markers,
                  "native fallback has a contradictory process exit marker")
            exited.add(pid)
            exit_markers.add(pid)
            continue
        check(pid not in exited, "native fallback process has events after its exit")
        pre_native = stamp < begin["time"]
        check(pre_native or pid in native_members, "pre-native process outlived the in-place native exec")
        check(stamp <= native_end["time"], "native writer outlived group exit")
        check(pid in (begin["pid"], ps["pid"]) or pid in native_members or stamp < chain[3][0]["time"],
              "installed CLI thread outlived its exec replacement")
        if body.startswith("execve("):
            check(event in permitted, "native fallback has an unexpected exec attempt")
        if body.startswith(("exit(", "exit_group(")):
            check(re.fullmatch(r"exit(?:_group)?\(0\)\s+= \?", body), "native fallback process exit differs")
            check(not pre_native or pid == ps["pid"] or body.startswith("exit("),
                  "installed CLI group exited before its native replacement")
            exited.add(pid)
        mapping = clone_pid_mapping(body)
        if mapping:
            check(mapping[1] not in exited, "native fallback cloned a previously exited process identity")
        # ps stdout/stderr stay in the complete private trace, never the receipt.
        if pid == ps["pid"]:
            if event in setup_writes:
                continue  # Individually proved fresh CLOEXEC pipe seed, never arbitrary pre-exec output.
            try:
                _probe_write(event, probe_destinations)
            except ProofError as error:
                error.nativeDiagnostic = foreground_probe_write_diagnostic(observed, ps, incoming[ps["pid"]],
                                                                           ps_end, auxiliary, event)
                raise
            continue
        write = _write(event)
        if write is None:
            continue
        fd, sink, data, restarted = write
        sinks.add(sink)
        if pre_native:
            check(not data, "installed Lean chain emitted bytes before native exec")
        else:
            chunks[fd].append(data)
            writers[fd].add(pid)
            calls[fd] += 1
            interrupted += int(restarted)
    check(len(sinks) == 1 and calls[1] > 0, "native stdout/stderr sinks are missing or inconsistent")
    sink = next(iter(sinks))
    for event in observed:
        descriptor = re.match(r"writev?\([0-9]+<([^>]+)>", event["body"])
        if event["pid"] in members or not descriptor or _descriptor_path(descriptor[1]) != sink:
            continue
        check(event["pid"] == shell["pid"] and shell["time"] < event["time"] < shell_end["time"] and
              (event["time"] < shim["time"] or event["time"] > native_end["time"]),
              "native terminal has an unattributed or overlapping writer")
        _write(event)  # Surrounding shell output must itself be fully decodable.
    streams = {fd: b"".join(chunks[fd]) for fd in (1, 2)}
    check(isinstance(baseline_stdout, dict) and set(baseline_stdout) == {"pipe", "redirect"} and
          all(isinstance(data, bytes) and data and data == streams[1] for data in baseline_stdout.values()),
          "native stdout differs from the separate ordinary controls")
    environment = tool_environment_proof(
        [("interactiveBash", shell), ("activatedShim", shim), ("shimDispatcher", chain[1][0]),
         ("installedCli", chain[2][0]), ("foregroundPs", ps), ("nativeDispatcher", chain[3][0]), ("nativeGh", begin)] +
        [("nativeInfocmp", event) for event, _ in helpers],
        provider_credential, github_credential)
    return {"qualification": True, "scope": "native accepted-write boundary only", "reason": "foreground_group_mismatch",
            "compact": False, "modelVisible": False, "physicalMergedPTYStreamProved": False,
            "nativeExecutions": 1, "nativeArgv": [arg.decode() for arg in native_exec[1]], "nativePid": begin["pid"],
            "nativeExitCode": 0, "interactiveExitCode": 0, "interactiveShellOutlivedNative": True,
            "sameProcessInstalledExecChain": True, "installedChainPreNativeOutputBytes": 0, "brokerExecutions": 0,
            "installedShimSHA256": expected_shim_sha256, "installedShimUnchangedAfter": True,
            "explicitPIDNamespaceEdges": True, "completeNativeFamilyFiles": len(native_family),
            "nativeThreadGroupMembers": sorted(native_members), "auxiliaryProcesses": auxiliary,
            "foregroundRuntimeSetup": setup,
            "admission": facts, "terminalSink": next(iter(sinks)), "toolEnvironment": environment,
            "bufferOrder": "per fd, accepted buffers concatenated in strace syscall-entry record order",
            "baselineInvocation": "separate ordinary pipe/redirection controls", "interruptedZeroByteWrites": interrupted,
            "stdout": {"bytes": len(streams[1]), "sha256": SHA(streams[1]), "acceptedWriteCalls": calls[1],
                       "writers": sorted(writers[1]), "baselineByteExact": True},
            "stderr": {"bytes": len(streams[2]), "sha256": SHA(streams[2]), "acceptedWriteCalls": calls[2],
                       "writers": sorted(writers[2]), "scope": "accepted native buffers; no separate stderr equality claim"},
            "installedExecScriptSHA256": SHA(exec_script.encode()), "rawUploaded": False}
