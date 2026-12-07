"""Private process and original-stream proof for native OpenHands.

Primary sources inspected, not copied: OpenHands-CLI 2963442dacc7cea44e39b7c4e73724295c853465
uv.lock; software-agent-sdk 4110929b788604d50d83ec693bc445ef8e0a3d38 tmux_pane_pool.py;
libtmux v0.53.0 server.py and session.py; PyInstaller v6.15.0 pyi_utils_posix.c.
No command, provider or product is adapted. No smoke-module imports.
"""
import json
import os
from pathlib import Path
import re
import shlex
import stat
import subprocess

from docker_ps_trace import events, executable
from gh_actions_trace import inspect_trace
from gh_actions_preserving_shell import MAX_ENTRY_BYTES, validate_preserving_elf, rebuild_preserving_elf
from gh_actions_codex_proof import ARGV, SHA, ProofError, check, clone_pid_mapping, exec_environment, tool_environment_proof


def process_birth(body):
    """Python's native Popen can use vfork; never infer a missing birth edge."""
    if body.startswith(("clone(", "clone3(")):
        return clone_pid_mapping(body)
    if not body.startswith(("fork(", "vfork(")):
        return None
    match = re.fullmatch(r"v?fork\(\)\s+= ([0-9]+)", body)
    if match:
        pid = int(match[1])
        check(pid <= 2**31 - 1, "native process birth PID is outside bounds")
        return (pid, pid, False) if pid else None
    if re.fullmatch(r"v?fork\(\)\s+= -1 [A-Z][A-Z0-9_]* \([^\n]*\)", body):
        return None
    raise ProofError("native process birth framing is unsupported")


def _events(prefix):
    try:
        return events(prefix)
    except Exception:
        raise ProofError("private native process trace could not be decoded") from None


def _scoped_trace(prefix, target, native, node, lean):
    """Keep lifecycle records and entire installed CLI/ps/broker/gh PID files.

    Reusable for Codex diagnostics. Other processes' IO includes startup, tmux,
    shell and runtime threads; it is not an original-byte oracle. Incomplete IO
    in those processes is omitted too. Selected process files are copied whole,
    so incomplete oracle/admission IO is never repaired or authorized here.
    """
    prefix, target, native, node, lean = map(Path, (prefix, target, native, node, lean))
    check(prefix != target, "native trace input and observation prefixes overlap")
    files = list(prefix.parent.glob(prefix.name + ".[0-9]*"))
    check(files and len(files) <= 4096, "native trace file count is unsupported")
    check(all(re.fullmatch(r"[0-9]+", file.name.rsplit(".", 1)[1]) and file.is_file() and
              not file.is_symlink() for file in files), "native trace has an unsafe file")
    total = sum(file.stat().st_size for file in files)
    check(total <= 6 * 1024**3, "native private trace exceeded its byte limit")
    for file in files:
        destination = Path(str(target) + "." + file.name.rsplit(".", 1)[1])
        with file.open() as source, destination.open("x") as output:
            for line in source:
                check(len(line) <= 8 * 1024**2, "native trace record exceeded its framing limit")
                io = re.match(r"[0-9]+\.[0-9]+ (?:(?:read|write|writev)\(|<\.\.\. (?:read|write|writev) resumed>)", line)
                if io is None:
                    output.write(line)
    observed = _events(target)
    selected = set()
    for event in observed:
        launch = executable(event)
        if launch is None:
            continue
        path, argv = launch
        if (Path(path.decode()).resolve() == native.resolve() or path == b"/bin/ps" or
            (Path(path.decode()).resolve() == node.resolve() and len(argv) > 1 and
             argv[1] == str(lean.with_name("global-run.js")).encode()) or
            (path == b"/usr/bin/ruby" and len(argv) > 3 and argv[1:3] == [b"--disable=gems", b"-e"])):
            selected.add(event["pid"])
    for file in files:
        if int(file.name.rsplit(".", 1)[1]) not in selected:
            continue
        destination = Path(str(target) + "." + file.name.rsplit(".", 1)[1])
        check(destination.is_file() and not destination.is_symlink(), "native observation destination is unsafe")
        with file.open("rb") as source, destination.open("wb") as output:
            while chunk := source.read(1024 * 1024):
                output.write(chunk)
    return {"traceFiles": len(files), "privateCapturedBytes": total,
            "completeIOProcessFiles": len(selected), "scope": "lifecycle_and_complete_oracle_process_files",
            "otherProcessIOOmittedAfterCapture": True, "rawUploaded": False}


def scoped_trace(prefix, target, native, node, lean):
    try:
        return _scoped_trace(prefix, target, native, node, lean)
    except ProofError:
        raise
    except Exception:
        raise ProofError("private native observation trace could not be prepared") from None


class ProcessGraph:
    """Host PID incarnations; reused or multiply-parented IDs are unqualified."""
    def __init__(self, observed):
        self.births, self.exits, self.launches, self.groups = {}, {}, {}, {}
        group_endings = []
        for event in observed:
            pid = event["pid"]
            if executable(event) is not None:
                self.launches.setdefault(pid, []).append(event)
            mapping = process_birth(event["body"])
            if mapping:
                check(not mapping[2] and "CLONE_NEWPID" not in event["body"],
                      "unexpected PID namespace in native LocalWorkspace lineage")
                child = mapping[1]
                check(child != pid and child not in self.births, "native trace has ambiguous or reused process IDs")
                self.births[child] = event
                self.groups[child] = pid if "CLONE_THREAD" in event["body"] else child
            if event["body"].startswith(("exit(", "exit_group(", "+++ killed by", "+++ exited")):
                self.exits.setdefault(pid, event["time"])
                if event["body"].startswith(("exit_group(", "+++ killed by")):
                    group_endings.append((pid, event["time"]))
        self.group_exits = {}
        for pid, stamp in group_endings:
            group = self.group(pid)
            self.group_exits[group] = min(stamp, self.group_exits.get(group, stamp))
        for child, birth in self.births.items():
            check(all(event["time"] >= birth["time"] for event in self.launches.get(child, [])),
                  "native process executed before its observed birth")
            check(self.alive(birth["pid"], birth["time"]), "native child was created after parent exit")

    def group(self, pid):
        seen = set()
        while pid in self.groups and self.groups[pid] != pid:
            check(pid not in seen, "native process graph contains a cycle")
            seen.add(pid)
            pid = self.groups[pid]
        return pid

    def alive(self, pid, stamp):
        return stamp < min(self.exits.get(pid, float("inf")), self.group_exits.get(self.group(pid), float("inf")))

    def descends(self, origin, target, allowed_execs=()):
        if target["time"] < origin["time"] or not self.alive(target["pid"], target["time"]):
            return False
        identity = lambda event: (event["pid"], event["time"], event["index"], event["body"])
        allowed = {identity(event) for event in (origin, target, *allowed_execs)}
        def unchanged(pid, start, end):
            return not any(start <= event["time"] <= end and identity(event) not in allowed
                           for event in self.launches.get(pid, []))
        pid, before, seen = target["pid"], target["time"], set()
        while pid != origin["pid"]:
            if pid in seen:
                return False
            seen.add(pid)
            birth = self.births.get(pid)
            if birth is None or not origin["time"] <= birth["time"] < before:
                return False
            if not unchanged(pid, birth["time"], before):
                return False
            pid, before = birth["pid"], birth["time"]
            if not self.alive(pid, before):
                return False
        return self.alive(pid, before) and unchanged(pid, origin["time"], before)

    def unchanged_until(self, origin, until):
        return self.alive(origin["pid"], until) and not any(
            origin["time"] < event["time"] <= until for event in self.launches.get(origin["pid"], []))


def installed_document_program(node, lean):
    """Read exact installed exports outside the model harness, without credentials.

    Returns the private {program, execScript} expectation accepted by the proof.
    """
    script = r'''
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const root = process.argv[1];
const load = name => import(pathToFileURL(join(root, name)).href);
const [document, lines, gh, global] = await Promise.all([
  load("foreground-document-child.js"), load("foreground-terminal-child.js"),
  load("gh-actions.js"), load("global.js")]);
const report = gh.ghActionsTerminalReport(JSON.parse(process.argv[2]));
const { maxBytes, idleMs, replyMs } = report.document;
const program = `LEAN_DOCUMENT_LIMIT = ${maxBytes}\nLEAN_DOCUMENT_IDLE = ${idleMs / 1000}\nLEAN_DOCUMENT_REPLY = ${replyMs / 1000}\n` + document.documentTerminalProgram + lines.outputTerminalProgram;
process.stdout.write(JSON.stringify({ program, execScript: global.nativeBashExec }));
'''
    env = {key: os.environ[key] for key in ("PATH", "HOME", "USER", "LOGNAME", "LANG", "LC_ALL") if key in os.environ}
    try:
        result = subprocess.run([str(node), "--input-type=module", "-e", script, str(Path(lean).parent), json.dumps(ARGV)],
                                env=env, stdin=subprocess.DEVNULL, capture_output=True, timeout=15)
        check(result.returncode == 0 and not result.stderr and len(result.stdout) <= 256 * 1024,
              "installed terminal program exports could not be read")
        expected = json.loads(result.stdout)
        check(isinstance(expected, dict) and set(expected) == {"program", "execScript"} and all(
              isinstance(value, str) and 0 < len(value.encode()) <= 128 * 1024 for value in expected.values()),
              "installed terminal program export shape differs")
        return expected
    except ProofError:
        raise
    except Exception:
        raise ProofError("installed terminal program exports could not be read") from None


def installed_shim_dispatch(shim):
    """Return the exact dash handoff encoded by the installed gh shim, privately."""
    try:
        data = Path(shim).read_bytes()
        check(len(data) <= 128 * 1024 and data.startswith(b"#!/bin/dash\n") and b"\x00" not in data,
              "installed gh shim framing differs")
        source = data.decode("utf-8")
        parts = shlex.split(source[len("#!/bin/dash\n"):], comments=False, posix=True)
        check(len(parts) == 6 and parts[:3] == ["exec", "/bin/dash", "-c"] and parts[4:] == ["gh", "$@"],
              "installed gh shim dispatch differs")
        quoted = "'" + parts[3].replace("'", "'\\''") + "'"
        check(source == '#!/bin/dash\nexec /bin/dash -c ' + quoted + ' gh "$@"\n',
              "installed gh shim quoting differs")
        return b"/bin/dash", [b"/bin/dash", b"-c", parts[3].encode(), b"gh", *[arg.encode() for arg in ARGV]]
    except ProofError:
        raise
    except Exception:
        raise ProofError("installed gh shim dispatch could not be decoded") from None


def _installed_shell_bytes(path, limit):
    with open(path, "rb", opener=lambda name, flags: os.open(name, flags | os.O_NOFOLLOW | os.O_NONBLOCK)) as source:
        before = os.fstat(source.fileno())
        check(stat.S_ISREG(before.st_mode) and before.st_uid == os.getuid() and before.st_size <= limit,
              "installed configured shell file is unsafe")
        data, after = source.read(limit + 1), os.fstat(source.fileno())
    fields = lambda value: (value.st_dev, value.st_ino, value.st_size, value.st_mtime_ns, value.st_ctime_ns)
    check(len(data) <= limit and len(data) == before.st_size and fields(before) == fields(after) == fields(path.lstat()),
          "installed configured shell file changed while observed")
    return data


def _configured_bash_route(global_root, node, lean):
    """The exact global activation record and its generated Dash or preserving entry."""
    record = _installed_shell_bytes(global_root / "shell.json", 4096)
    route = json.loads(record)
    check(isinstance(route, dict) and set(route) == {"version", "native", "program"} and
          type(route["version"]) is int and route["version"] == 1 and route["program"] == "bash" and
          isinstance(route["native"], str), "installed configured Bash record differs")
    native = Path(route["native"])
    check(native.is_absolute() and native.name == "bash" and native.resolve() == Path("/bin/bash").resolve() and
          record == (json.dumps({"version": 1, "native": str(native), "program": "bash"},
                                separators=(",", ":"), ensure_ascii=False) + "\n").encode(),
          "installed configured Bash record is not canonical")
    shim = global_root / "shell/bash"
    data = _installed_shell_bytes(shim, MAX_ENTRY_BYTES)
    if data.startswith(b"\x7fELF"):
        validate_preserving_elf(shim, data)
        return shim, str(native).encode(), None, record, data
    check(len(data) <= 128 * 1024 and data.startswith(b"#!/bin/dash\n") and b"\x00" not in data,
          "installed configured Bash shim framing differs")
    source = data.decode()
    parts = shlex.split(source[len("#!/bin/dash\n"):], comments=False, posix=True)
    check(len(parts) == 6 and parts[:3] == ["exec", "/bin/dash", "-c"] and
          parts[4:] == [str(native), "$@"], "installed configured Bash shim dispatch differs")
    quote = lambda value: "'" + str(value).replace("'", "'\\''") + "'"
    check(source == '#!/bin/dash\nexec /bin/dash -c ' + quote(parts[3]) + ' ' + quote(native) + ' "$@"\n' and
          parts[3].startswith("target=" + quote(native) + "\n") and
          "  exec " + quote(node) + " " + quote(lean.with_name("global-run.js")) + " --shell-entry " +
          quote(global_root / "enabled") + ' bash "$target" "$@"\n' in parts[3],
          "installed configured Bash shim does not bind its installed entry")
    return shim, str(native).encode(), parts[3].encode(), record, data


def installed_shell_expectation(global_root, node, lean):
    """Capture generated files immediately after trusted activation, before the harness.

    Hold these two hashes in memory. The observation verifier must not reconstruct
    its trust anchor from the same post-harness files it is asked to check.
    """
    try:
        global_root, node, lean = map(Path, (global_root, node, lean))
        shim, native, dispatch, record, data = _configured_bash_route(global_root, node, lean)
        snapshot = {"shellRecordSHA256": SHA(record), "shellShimSHA256": SHA(data)}
        if dispatch is None:
            rebuild_preserving_elf(shim, Path(os.fsdecode(native)), node, lean, data)
            check(_installed_shell_bytes(shim, MAX_ENTRY_BYTES) == data and
                  _installed_shell_bytes(global_root / "shell.json", 4096) == record,
                  "installed preserving Bash changed during trusted rebuild")
            snapshot["shellEntryKind"] = "static_preserving_bash"
        return snapshot
    except ProofError:
        raise
    except Exception:
        raise ProofError("installed configured shell expectation could not be read") from None


def _tmux_bash_ancestry(tmux, shell, launches, graph, global_root, node, lean, exec_script, expected_shell):
    direct = [event for event, launch in launches if launch == (b"/bin/bash", [b"bash", b"-c", b"/bin/bash"])]
    if graph.descends(tmux, shell, direct):
        return [], {"kind": "direct_native_bash", "installedShellEntryExecutions": 0}
    check(isinstance(expected_shell, dict) and
          all(isinstance(expected_shell.get(key), str) and re.fullmatch(r"[a-f0-9]{64}", expected_shell[key])
              for key in ("shellRecordSHA256", "shellShimSHA256")),
          "trusted configured shell expectation is unavailable")
    shim, native, dispatch, record, data = _configured_bash_route(global_root, node, lean)
    identity = {"shellRecordSHA256": SHA(record), "shellShimSHA256": SHA(data)}
    if dispatch is None:
        identity["shellEntryKind"] = "static_preserving_bash"
    check(expected_shell == identity, "installed configured shell changed after trusted activation")
    arguments = [b"-c", b"/bin/bash"]
    if dispatch is None:
        # tmux's observed argv0 is the basename "bash", not the managed
        # absolute entry. The preserving bootstrap therefore MUST bypass Node
        # and exec the native Bash with the original argv, after restoring SHELL.
        # Only this observed three-epoch route is admitted; a Node or symlink
        # variant needs its own qualification, not a permissive subsequence.
        expected = [
            (str(shim).encode(), [b"bash", *arguments]),
            (native, [b"bash", *arguments]),
            (b"/bin/bash", [b"/bin/bash"]),
        ]
        roles = ("configuredShellPreservingEntry", "configuredShellHandoff")
        before_native = 1
        ancestry = {"kind": "installed_preserving_bash", "installedShellEntryExecutions": 1,
                    "installedShellCliExecutions": 0, "preModelRebuildByteExact": True, **identity}
    else:
        node_path, entry = str(node).encode(), str(lean.with_name("global-run.js")).encode()
        expected = [
            (str(shim).encode(), [b"bash", *arguments]),
            (b"/bin/dash", [b"/bin/dash", b"-c", dispatch, native, *arguments]),
            (node_path, [node_path, entry, b"--shell-entry", str(global_root / "enabled").encode(), b"bash", native, *arguments]),
            (b"/bin/bash", [b"/bin/bash", b"-p", b"-c", exec_script.encode(), native, native, *arguments]),
            (native, [native, *arguments]),
            (b"/bin/bash", [b"/bin/bash"]),
        ]
        before_native = 2
        roles = ("configuredShellShim", "configuredShellDash", "configuredShellCli", "configuredShellDispatcher", "configuredShellHandoff")
        ancestry = {"kind": "installed_configured_bash", "installedShellEntryExecutions": 1, **identity}
    starts = [event for event, launch in launches if event["pid"] == shell["pid"] and
              tmux["time"] < event["time"] < shell["time"] and launch == expected[0]]
    check(len(starts) == 1, "native configured Bash activation is missing or ambiguous")
    sequence = [(event, launch) for event, launch in launches if event["pid"] == shell["pid"] and
                starts[0]["time"] <= event["time"] <= shell["time"]]
    epochs = [event for event, _ in sequence]
    check([launch for _, launch in sequence] == expected and graph.descends(tmux, epochs[0]) and
          graph.descends(epochs[0], shell, epochs), "native configured Bash execution sequence differs")
    check(all(exec_environment(event).get(b"SHELL") == (str(shim).encode() if index < before_native else native)
              for index, event in enumerate(epochs)), "native configured Bash shell environment differs")
    return list(zip(roles, epochs[:-1])), ancestry


def installed_cli_calls(launches, node, lean):
    return [(event, launch) for event, launch in launches if Path(launch[0].decode()).resolve() == Path(node).resolve() and
            len(launch[1]) > 1 and launch[1][1] == str(Path(lean).with_name("global-run.js")).encode()]


def installed_cli_role(argv):
    """Parse only global-run's fixed option positions; never publish a supplied word."""
    args = argv[2:]
    shell = bool(args and args[0] == b"--shell-entry")
    if shell:
        args = args[1:]
    if args and args[0] == b"--docker-context":
        args = args[2:]
    if len(args) < 3:
        return "unknown"
    if args[1] == b"gh":
        return "gh"
    if shell and args[1] in (b"bash", b"zsh"):
        return "shell_entry"
    return "other"


def gh_collector_calls(installed, shim):
    # Keep changed/malformed same-process activation candidates, so narrowing the
    # role does not turn altered gh argv into an ignored unrelated startup call.
    return [(event, launch) for event, launch in installed if installed_cli_role(launch[1]) == "gh" or
            (shim is not None and event["pid"] == shim["pid"] and event["time"] > shim["time"])]


def installed_cli_counts(installed):
    roles = [installed_cli_role(launch[1]) for _, launch in installed]
    return {"allInstalledCli": len(roles), "ghCliCandidates": roles.count("gh"),
            "shellEntryCli": roles.count("shell_entry"), "otherCommandCli": roles.count("other"),
            "unknownCli": roles.count("unknown")}


def _tmux_session(path, argv, binary):
    if Path(path.decode()).resolve() != binary.resolve() or len(argv) != 13 or argv[0] != path:
        return False
    return (argv[1:5] == [b"-Lopenhands", b"new-session", b"-P", b"-F#{session_id}"] and
            re.fullmatch(rb"-sopenhands-pool-None-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}", argv[5]) is not None and
            argv[6:8] == [b"-d", b"-c"] and Path(argv[8].decode()).is_absolute() and
            argv[9:] == [b"-x", b"1000", b"-y", b"1000"])


def _tmux_window(path, argv, binary):
    return (Path(path.decode()).resolve() == binary.resolve() and len(argv) == 13 and argv[0] == path and
            argv[1:4] == [b"-Lopenhands", b"new-window", b"-t"] and re.fullmatch(rb"\$[0-9]+:", argv[4]) is not None and
            argv[5:7] == [b"-d", b"-P"] and argv[7].startswith(b"-c/") and
            argv[8:10] == [b"-F#{window_id}", b"-n"] and re.fullmatch(rb"pane-[0-9]+", argv[10]) is not None and
            argv[11:] == [b"-t" + argv[4], b"/bin/bash"])


def native_backend_counts(observed, launches, graph, tmux_binary):
    """Observed fixed argv shapes only; these counts do not qualify a backend."""
    binary = Path(tmux_binary)
    probes = [event for event, (path, argv) in launches if Path(path.decode()).resolve() == binary.resolve() and
              argv == [b"tmux", b"-V"]]
    exits = {"zero": 0, "nonzero": 0, "unverified": 0}
    environments = []
    for begin in probes:
        try:
            env = exec_environment(begin)
            environments.append({"ldLibraryPathPresent": b"LD_LIBRARY_PATH" in env,
                "ldLibraryPathNonempty": bool(env.get(b"LD_LIBRARY_PATH")),
                "ldLibraryPathOrigPresent": b"LD_LIBRARY_PATH_ORIG" in env,
                "ldLibraryPathOrigNonempty": bool(env.get(b"LD_LIBRARY_PATH_ORIG"))})
        except Exception:
            pass
        ends = [(event, re.fullmatch(r"exit_group\(([0-9]{1,3})\)\s+= \?", event["body"])) for event in observed
                if graph is not None and graph.group(event["pid"]) == graph.group(begin["pid"]) and event["time"] > begin["time"]]
        ends = [(event, match) for event, match in ends if match is not None and int(match[1]) <= 255]
        valid = len(ends) == 1 and graph.group_exits.get(graph.group(begin["pid"])) == ends[0][0]["time"] and \
            graph.unchanged_until(begin, ends[0][0]["time"] - 1)
        exits["zero" if valid and int(ends[0][1][1]) == 0 else "nonzero" if valid else "unverified"] += 1
    bash = [argv for _, (path, argv) in launches if Path(path.decode()).resolve() == Path("/bin/bash").resolve()]
    environment = {"status": "unavailable", "completeExecEnvironments": len(environments)}
    if environments and len(environments) == len(probes):
        if all(value == environments[0] for value in environments):
            environment.update({"status": "observed", **environments[0]})
        else:
            environment["status"] = "conflicting"
    return {"tmuxAvailabilityProbes": len(probes), "tmuxProbeExits": exits,
            "tmuxProbeEnvironment": environment,
            "tmuxNewSessions": sum(_tmux_session(path, argv, binary) for _, (path, argv) in launches),
            "tmuxNewWindows": sum(_tmux_window(path, argv, binary) for _, (path, argv) in launches),
            "plainBash": sum(len(argv) == 1 and argv[0] in (b"/bin/bash", b"bash", b"-bash") for argv in bash),
            "bashCommand": sum(len(argv) >= 3 and argv[1] == b"-c" for argv in bash),
            "tmuxBashHandoffs": bash.count([b"bash", b"-c", b"/bin/bash"])}


def _native_trace_proof(prefix, native, node, lean, global_root, provider, github,
                        host_binary, tmux_binary, expected_prompt, expected_program, expected_shell):
    observed = _events(prefix)
    graph = ProcessGraph(observed)
    launches = [(event, executable(event)) for event in observed]
    launches = [(event, launch) for event, launch in launches if launch is not None]
    shim, entry = global_root / "bin/gh", lean.with_name("global-run.js")
    def matching(predicate):
        found = [(event, launch) for event, launch in launches if predicate(*launch)]
        check(len(found) == 1, "native installed process identity is missing or ambiguous")
        return found[0]
    shim_event, shim_exec = matching(lambda path, argv: Path(path.decode()).resolve() == shim.resolve())
    collectors = gh_collector_calls(installed_cli_calls(launches, node, lean), shim_event)
    check(len(collectors) == 1, "native installed gh identity is missing or ambiguous")
    collector, collector_exec = collectors[0]
    gh, gh_exec = matching(lambda path, argv: Path(path.decode()).resolve() == native.resolve())
    expected = [arg.encode() for arg in ARGV]
    check(shim_event["pid"] == collector["pid"] and shim_event["time"] < collector["time"] and
          shim_exec[1] == gh_exec[1] == [b"gh", *expected], "native activation or gh arguments changed")
    shim_dispatch = [(event, launch) for event, launch in launches if event["pid"] == collector["pid"] and
                     shim_event["time"] < event["time"] < collector["time"]]
    check(len(shim_dispatch) == 1 and shim_dispatch[0][1] == installed_shim_dispatch(shim),
          "native activation differs from the installed dash handoff")
    args = collector_exec[1]
    check(len(args) == len(expected) + 5 and args[2:4] == [str(global_root / "enabled").encode(), b"gh"] and
          Path(args[4].decode()).resolve() == native.resolve() and args[5:] == expected,
          "installed CLI changed the native arguments")
    collector_native = args[4]
    program = installed_document_program(node, lean) if expected_program is None else expected_program
    check(isinstance(program, dict) and set(program) == {"program", "execScript"} and all(
          isinstance(value, str) and value for value in program.values()), "installed terminal expectation is invalid")
    broker, broker_exec = matching(lambda path, argv: path == b"/usr/bin/ruby" and len(argv) > 3 and
                                   argv[1:3] == [b"--disable=gems", b"-e"])
    args = broker_exec[1]
    check(len(args) == 16 + len(expected) and args[:5] == [b"/usr/bin/ruby", b"--disable=gems", b"-e",
          program["program"].encode(), b"--"] and all(re.fullmatch(rb"[1-9][0-9]{0,4}", size) and
          int(size) <= 65535 for size in args[5:7]) and args[7:9] == [b"document", b"/bin/bash"] and
          args[11:15] == [b"-p", b"-c", program["execScript"].encode(), b"gh"] and
          args[15] == collector_native and args[16:] == expected,
          "native broker program or dispatch differs from installed exports")
    dispatchers = [event for event, launch in launches if launch == (b"/bin/bash",
        [b"/bin/bash", b"-p", b"-c", program["execScript"].encode(), b"gh", collector_native, *expected])]
    check(len(dispatchers) == 1 and dispatchers[0]["pid"] == gh["pid"] and graph.descends(dispatchers[0], gh) and
          graph.descends(collector, broker) and
          graph.unchanged_until(collector, broker["time"]) and graph.descends(broker, gh, dispatchers),
          "native gh is not descended from the installed document broker")
    try:
        source = inspect_trace(prefix, native, None)
    except Exception:
        raise ProofError("private native original-stream trace could not be decoded") from None
    check(source["brokerStream"] is not None and source["brokerEOF"] and source["brokerPid"] == broker["pid"] and
          source["nativePid"] == gh["pid"], "native tool did not use its exact independent document collector")
    native_group = graph.group(gh["pid"])
    native_exits = [event for event in observed if graph.group(event["pid"]) == native_group and event["time"] > gh["time"] and
                    re.fullmatch(r"exit_group\(0\)\s+= \?", event["body"])]
    check(len(native_exits) == 1 and graph.group_exits.get(native_group) == native_exits[0]["time"],
          "native gh did not exit successfully")
    check(not any(graph.group(event["pid"]) == native_group and gh["time"] < event["time"] <= native_exits[0]["time"]
                  for event, _ in launches), "native gh replaced itself before its observed exit")
    last_read = max(event["time"] for event in observed if event["pid"] == broker["pid"] and event["body"].startswith("read("))
    cutoff = max(last_read, native_exits[0]["time"])
    check(graph.unchanged_until(broker, last_read), "native broker replaced itself before its original stream completed")
    shells = [(event, launch) for event, launch in launches if Path(launch[0].decode()).resolve() == Path("/bin/bash").resolve()
              and len(launch[1]) == 1 and launch[1][0] in (b"/bin/bash", b"bash", b"-bash") and
              event["pid"] != collector["pid"] and graph.descends(event, shim_event)]
    check(len(shells) == 1, "native persistent Bash ancestry is missing or ambiguous")
    shell = shells[0][0]
    check(graph.unchanged_until(shell, cutoff), "native terminal owner did not outlive collection")
    tmux, _ = matching(lambda path, argv: _tmux_session(path, argv, tmux_binary))
    shell_epochs, shell_ancestry = _tmux_bash_ancestry(tmux, shell, launches, graph, global_root, node, lean,
                                                    program["execScript"], expected_shell)
    host_argv = [str(host_binary).encode(), b"--headless", b"--json", b"-t", expected_prompt.encode()]
    hosts = [(event, launch) for event, launch in launches if Path(launch[0].decode()).resolve() == host_binary.resolve()]
    check(hosts and all(launch[1] == host_argv for _, launch in hosts), "official native harness invocation differs")
    first = hosts[0][0]
    host_restarts = [event for event, _ in hosts]
    check(all(graph.descends(first, event, host_restarts) for event, _ in hosts[1:]) and graph.descends(first, tmux, host_restarts),
          "native tmux is not descended from the exact official harness invocation")
    environment = tool_environment_proof([*shell_epochs, ("nativeBash", shell), ("activatedShim", shim_event),
        ("activatedDispatcher", shim_dispatch[0][0]),
        ("installedCli", collector), ("documentBroker", broker), ("nativeGh", gh)], provider, github)
    return source["brokerStream"], {"nativeExecutions": 1, "nativeArgv": ARGV, "shimExecutions": 1,
        "installedGhCliExecutions": 1, "sameProcessShimToCli": True, "nativeAndBrokerDescendFromActivation": True,
        "nativeGhDescendsFromExactBroker": True, "activationDescendsFromNativeTmuxBash": True,
        "nativeTmuxDescendsFromOfficialHarness": True, "officialHarnessExecs": len(hosts),
        "nativeShellAncestry": shell_ancestry,
        "nativeShellOutlivedCapture": True, "nativeGhExitCode": 0, "brokerReadCalls": source["brokerReadCalls"],
        "brokerEOF": True, "brokerProgramSHA256": SHA(program["program"].encode()),
        "toolEnvironment": environment, "shimSHA256": SHA(shim.read_bytes()), "installedGlobalRunSHA256": SHA(entry.read_bytes())}


def native_trace_proof(prefix, native, node, lean, global_root, provider, github,
                       host_binary, tmux_binary, expected_prompt, expected_program=None, expected_shell=None):
    try:
        prefix, native, node, lean, global_root, host_binary, tmux_binary = map(
            Path, (prefix, native, node, lean, global_root, host_binary, tmux_binary))
        return _native_trace_proof(prefix, native, node, lean, global_root, provider, github,
                                   host_binary, tmux_binary, expected_prompt, expected_program, expected_shell)
    except ProofError:
        raise
    except Exception:
        raise ProofError("private native process trace could not be verified") from None
