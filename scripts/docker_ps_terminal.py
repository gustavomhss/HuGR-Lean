"""Real interactive Bash proof; strace observes the original Docker execution."""
import errno
import fcntl
import hashlib
import json
import os
import pathlib
import pty
import re
import select
import shlex
import shutil
import signal
import struct
import tempfile
import termios
import time

from docker_ps_trace import TraceIncomplete, docker_executions, trace_arguments
from docker_strace_capture import bind_owner, checkpoint, finish as finish_observer, launch as launch_observer

PROMPT = re.compile(rb"\x1eLEAN_DOCKER_PROMPT:(\d+)\x1f ")


class Terminal:
    def __init__(self, env, output, label, docker, trace=True):
        self.output, self.label, self.docker = output, label, pathlib.Path(docker)
        self.trace = output / (label + ".strace") if trace else None
        self.raw, self.sent, self.pending = bytearray(), [], bytearray()
        trace_argv, trace_env = launch_observer(self.trace, env, docker, trace_arguments(self.trace)) if trace else (None, env)
        pid, fd = pty.fork()
        if pid == 0:
            os.closerange(3, os.sysconf("SC_OPEN_MAX"))
            fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", 40, 400, 0, 0))
            if self.trace:
                os.execve(trace_argv[0], [*trace_argv, "/bin/bash", "-il"], trace_env)
            os.execve("/bin/bash", ["bash", "-il"], env)
        self.pid, self.fd = pid, fd
        if self.trace:
            bind_owner(self.trace, pid)
        try:
            self.read_prompt()
        except BaseException:
            self.close()
            raise

    def read_prompt(self):
        deadline = time.monotonic() + 60
        while time.monotonic() < deadline:
            found = PROMPT.search(self.pending)
            if found:
                before = bytes(self.pending[:found.start()])
                status = int(found[1])
                del self.pending[:found.end()]
                return before, status
            if not select.select([self.fd], [], [], 0.2)[0]:
                continue
            try:
                chunk = os.read(self.fd, 65536)
            except OSError as error:
                if error.errno != errno.EIO:
                    raise
                chunk = b""
            assert chunk, ("Interactive shell ended before its next prompt", bytes(self.raw[-8192:]))
            self.raw.extend(chunk)
            self.pending.extend(chunk)
        raise AssertionError(("Interactive shell prompt timed out", bytes(self.raw[-8192:])))

    def command(self, command):
        assert "\n" not in command and "\r" not in command
        self.sent.append(command)
        os.write(self.fd, command.encode() + b"\n")
        visible, status = self.read_prompt()
        echo = command.encode() + b"\r\n"
        assert visible.startswith(echo), ("Unexpected readline echo", command, visible)
        self.last_transport_bytes = len(visible) - len(echo)
        self.save()
        return visible[len(echo):].replace(b"\r\n", b"\n"), status

    def observe(self, command, argv):
        before = self.sources()
        visible, status = self.command(command)
        # The Docker process has returned before Bash emitted its next prompt.
        after = self.sources(minimum=len(before) + 1)
        assert len(after) == len(before) + 1, ("Docker execution count differs", command, before, after)
        source = after[-1]
        assert source["argv"] == argv, ("Native argv changed", source["argv"], argv)
        assert source["status"] == status, ("Native exit status changed", source, status)
        checkpoint(self.trace, source.get("observerCheckpoint"))
        source["terminalTransportBytes"] = self.last_transport_bytes
        source["terminalTranscript"] = self.label + ".transcript"
        return visible, source

    def sources(self, minimum=0):
        # Wait only for recorder flushing, without running the command again.
        deadline = time.monotonic() + 3
        while time.monotonic() < deadline:
            try:
                sources = docker_executions(self.trace, self.docker)
                if len(sources) >= minimum:
                    return sources
            except TraceIncomplete:
                pass
            time.sleep(0.02)
        raise AssertionError("Native strace boundary did not become complete")

    def save(self):
        (self.output / (self.label + ".transcript")).write_bytes(self.raw)
        (self.output / (self.label + ".commands.json")).write_text(json.dumps(self.sent, indent=2) + "\n")

    def close(self):
        self.save()
        observer_status, forced = None, False
        try:
            try:
                os.write(self.fd, b"exit 0\n")
            except OSError as error:
                if error.errno != errno.EIO:
                    raise
            deadline = time.monotonic() + 5
            while time.monotonic() < deadline:
                completed, status = os.waitpid(self.pid, os.WNOHANG)
                if completed:
                    observer_status = status
                    return
                if select.select([self.fd], [], [], 0.1)[0]:
                    try:
                        chunk = os.read(self.fd, 65536)
                    except OSError:
                        chunk = b""
                    self.raw.extend(chunk)
            forced = True
            os.kill(self.pid, signal.SIGKILL)
            _, observer_status = os.waitpid(self.pid, 0)
        finally:
            os.close(self.fd)
            self.save()
            if self.trace:
                finish_observer(self.trace, observer_status, forced)


def record(output, key, command, visible, source, reduced, activations=1):
    for stream in ("stdout", "stderr"):
        (output / (key + ".native." + stream)).write_bytes(source[stream])
    (output / (key + ".visible")).write_bytes(visible)
    return {"name": key, "command": command, "nativeArgv": source["argv"], "nativePid": source["pid"],
            "nativeThreads": source["threads"], "executions": 1, "status": source["status"],
            "inputBytes": len(source["stdout"]) + len(source["stderr"]), "outputBytes": len(visible),
            "nativeStdoutSHA256": hashlib.sha256(source["stdout"]).hexdigest(),
            "nativeStderrSHA256": hashlib.sha256(source["stderr"]).hexdigest(),
            "visibleSHA256": hashlib.sha256(visible).hexdigest(),
            "fieldEquivalence": True, "reduced": reduced, "onActivations": activations,
            "visibleTransportBytes": source["terminalTransportBytes"],
            "measurementBoundary": {
                "input": "original producer stdout/stderr write syscall bytes",
                "output": "visible UTF-8 text; terminal CRLF transport normalized to LF",
                "excluded": ["readline command echo", "prompt"],
                "shellFraming": "owned .profile clears PS0 and unsets PROMPT_COMMAND before Lean startup",
                "rawTranscript": source["terminalTranscript"],
            },
            "sourceBoundary": "strace of this exact native Docker exec and its Go threads"}


def verify(lean, output, env, commands, oracle, run, interrupted_native):
    checks, docker = [], shutil.which("docker", path=env["PATH"])
    assert docker and shutil.which("strace"), "Docker and strace must be available"
    with tempfile.TemporaryDirectory(prefix="lean-docker-user-") as temp:
        area = pathlib.Path(temp)
        home, config = area / "home", area / "config"
        home.mkdir()
        isolated = dict(env, HOME=str(home), XDG_CONFIG_HOME=str(config), SHELL="/bin/bash",
                        TERM="xterm-256color", LC_ALL="C", TZ="UTC")
        for key in ("BASH_ENV", "ENV", "NODE_OPTIONS", "HUGR_LEAN_LAUNCH_SHELL", "PS0", "PS1", "PROMPT_COMMAND"):
            isolated.pop(key, None)
        (home / ".profile").write_text(
            "export PATH=" + shlex.quote(isolated["PATH"]) + "\n"
            # Own the shell's framing before Lean appends its startup block.
            # No producer bytes or terminal escape sequences are stripped.
            "unset PROMPT_COMMAND\nPS0=''\n"
            "PS1=$'\\036LEAN_DOCKER_PROMPT:${?}\\037 '\nPS2='continuation> '\n"
            "bind 'set enable-bracketed-paste off'\n")
        assert run([str(lean), "status"], isolated).stdout == b"off\n"
        failed = dict(isolated, DOCKER_HOST="unix://" + str(area / "missing.sock"))
        failure_off = run(["bash", "-c", "docker ps"], failed, check=False)
        signal_off = interrupted_native(isolated)
        native = Terminal(isolated, output, "terminal-off", docker)
        try:
            for name, argv in commands.items():
                command = " ".join(argv)
                visible, source = native.observe(command, argv)
                assert source["status"] == 0 and not source["stderr"]
                assert visible == source["stdout"]
                checks.append(record(output, "terminal-off-" + name, command, visible, source, False, activations=0))
        finally:
            native.close()
        # Exactly one activation; the next ordinary interactive login shell loads it.
        assert run([str(lean), "on"], isolated).stdout == b"on\n"
        inherited_path = run(["/bin/bash", "-lc", 'printf "%s" "$PATH"'], isolated).stdout.decode()
        inherited = dict(isolated, PATH=inherited_path)
        failure_on = run(["bash", "-c", "docker ps"], dict(failed, PATH=inherited_path), check=False)
        assert failure_off.returncode == failure_on.returncode != 0
        assert (failure_off.stdout, failure_off.stderr) == (failure_on.stdout, failure_on.stderr)
        assert failure_on.stderr
        (output / "failure-global.stdout").write_bytes(failure_on.stdout)
        (output / "failure-global.stderr").write_bytes(failure_on.stderr)
        checks.append({"name": "global-native-failure", "exact": True, "command": "docker ps",
                       "stdoutBytes": len(failure_on.stdout), "stderrBytes": len(failure_on.stderr),
                       "status": failure_on.returncode})
        signal_on = interrupted_native(inherited)
        assert signal_on == signal_off
        checks.append({"name": "global-native-signal", "exact": True, "command": "docker ps",
                       "signal": "SIGTERM", "returncode": signal_on[2],
                       "stdoutBytes": len(signal_on[0]), "stderrBytes": len(signal_on[1]),
                       "endpoint": "controlled blocked TCP connection; no successful Docker response"})
        active = Terminal(isolated, output, "terminal-on", docker)
        try:
            for name, argv in commands.items():
                command = " ".join(argv)
                visible, source = active.observe(command, argv)
                assert source["status"] == 0 and not source["stderr"]
                assert visible == oracle(source["stdout"]), (name, source, visible)
                assert len(visible) < len(source["stdout"])
                checks.append(record(output, "terminal-on-" + name, command, visible, source, True))
            exact = {
                "semicolon": ("docker ps -a; true", ["docker", "ps", "-a"]),
                "and": ("docker ps -a && true", ["docker", "ps", "-a"]),
                "or": ("docker ps -a || true", ["docker", "ps", "-a"]),
                "pipe": ("docker ps -a | cat", ["docker", "ps", "-a"]),
                "quiet": ("docker ps -q", ["docker", "ps", "-q"]),
                "format": ("docker ps --format json", ["docker", "ps", "--format", "json"]),
                "no-trunc": ("docker ps --no-trunc", ["docker", "ps", "--no-trunc"]),
                "filter": ("docker ps --filter status=running", ["docker", "ps", "--filter", "status=running"]),
            }
            for name, (command, argv) in exact.items():
                visible, source = active.observe(command, argv)
                assert source["status"] == 0 and not source["stderr"]
                assert visible == source["stdout"], (name, source, visible)
                checks.append(record(output, "terminal-exact-" + name, command, visible, source, False))
            redirect = "docker ps -a > " + shlex.quote(str(area / "redirect.stdout"))
            redirect += " 2> " + shlex.quote(str(area / "redirect.stderr"))
            visible, source = active.observe(redirect, ["docker", "ps", "-a"])
            assert visible == b"" and source["status"] == 0
            assert (area / "redirect.stdout").read_bytes() == source["stdout"]
            assert (area / "redirect.stderr").read_bytes() == source["stderr"] == b""
            checks.append({"name": "redirected", "exact": True, "status": 0, "executions": 1,
                           "stdoutBytes": len(source["stdout"]), "stderrBytes": len(source["stderr"])})
        finally:
            active.close()
        assert run([str(lean), "off"], isolated).stdout == b"off\n"
        disabled = Terminal(isolated, output, "terminal-disabled", docker)
        try:
            visible, source = disabled.observe("docker ps -a", ["docker", "ps", "-a"])
            assert source["status"] == 0 and not source["stderr"]
            assert visible == source["stdout"]
            checks.append(record(output, "terminal-disabled", "docker ps -a", visible, source, False))
        finally:
            disabled.close()
    (output / "terminal-checks.json").write_text(json.dumps(checks, indent=2) + "\n")
    return checks
