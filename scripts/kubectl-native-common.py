"""Installed proof utilities. PTY output processing is byte preserving."""
import contextlib
import errno
import fcntl
import hashlib
import json
import os
from pathlib import Path
import pty
import re
import select
import shlex
import shutil
import signal
import stat
import struct
import subprocess
import sys
import termios
import time

PROMPT = re.compile(rb"\x1eKUBECTL_PROOF:([0-9]+)\x1f")


def sha(value):
    return hashlib.sha256(value).hexdigest()


def save(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def record(path, value):
    path.write_bytes(value)
    return {"path": path.name, "bytes": len(value), "sha256": sha(value)}


def run(args, env, **kwargs):
    kwargs.setdefault("timeout", 40)
    return subprocess.run(args, env=env, capture_output=True, **kwargs)


def environment(directory, shell, native_bin):
    home = directory / "home"
    home.mkdir(parents=True)
    node = shutil.which("node")
    assert node and Path(shell).is_file()
    env = {"HOME": str(home), "ZDOTDIR": str(home), "XDG_CONFIG_HOME": str(home / "config"),
           "XDG_CACHE_HOME": str(home / "cache"), "XDG_DATA_HOME": str(home / "data"),
           "XDG_STATE_HOME": str(home / "state"), "SHELL": shell, "TERM": "dumb", "TZ": "UTC",
           "LC_ALL": "C.UTF-8", "LANG": "C.UTF-8", "NO_PROXY": "127.0.0.1", "no_proxy": "127.0.0.1",
           "PATH": ":".join(dict.fromkeys((str(native_bin), str(Path(node).parent), str(Path(sys.executable).parent), "/usr/bin", "/bin")))}
    for key in ("XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME"):
        Path(env[key]).mkdir()
    # Isolated startup files are fixtures. The product adds its normal activation
    # blocks once; no private admission/context variable is supplied by the proof.
    path = "export PATH=" + shlex.quote(env["PATH"]) + "\n"
    # Own the prompt framing, as the existing terminal proof fixtures do. This
    # controls only this isolated test shell, never the producer's output.
    bash = path + "PS1=$'\\036KUBECTL_PROOF:${?}\\037'\nunset PROMPT_COMMAND\nPS0=''\nset +o emacs\nset +o vi\n"
    zsh = path + "PROMPT=$'\\036KUBECTL_PROOF:%?\\037'\nsetopt NO_BEEP\nunsetopt PROMPT_SP PROMPT_CR ZLE\n"
    (home / ".bashrc").write_text(bash)
    (home / ".bash_profile").write_text(path + ". \"$HOME/.bashrc\"\n")
    # Match the Docker/Bun proof fixtures: completion is not part of this test.
    # Ubuntu reads this before global zshrc would start its compinit audit.
    (home / ".zshenv").write_text("skip_global_compinit=1\n")
    (home / ".zshrc").write_text(zsh)
    return env


def activate(lean, env, directory):
    compiler = Path("/usr/bin/cc")
    compiler_stat = compiler.stat()
    compiler_hash = sha(compiler.resolve().read_bytes())
    version = run([str(compiler), "--version"], {"PATH": "/usr/bin:/bin", "LC_ALL": "C", "HOME": env["HOME"]})
    assert version.returncode == 0 and version.stdout and not version.stderr
    compiler_identity = {"path": str(compiler), "resolved": str(compiler.resolve()),
        "sha256": compiler_hash, "bytes": compiler_stat.st_size, "device": compiler_stat.st_dev,
        "inode": compiler_stat.st_ino, "version": record(directory / "cc-version.txt", version.stdout)}
    activated = run([str(lean), "on"], env)
    receipt = {"calls": 1, "argv": [str(lean), "on"], "compiler": compiler_identity,
        "status": activated.returncode, "stdout": record(directory / "activation.stdout", activated.stdout),
        "stderr": record(directory / "activation.stderr", activated.stderr)}
    save(directory / "activation.json", receipt)
    assert activated.returncode == 0, activated.stderr
    assert (compiler.stat().st_dev, compiler.stat().st_ino, sha(compiler.resolve().read_bytes())) == (
        compiler_stat.st_dev, compiler_stat.st_ino, compiler_hash), "compiler identity changed during activation"
    shell_root = Path(env["XDG_CONFIG_HOME"]) / "hugr-lean/global"
    assert (shell_root / "enabled").is_file()
    route = json.loads((shell_root / "shell.json").read_text())
    assert route["native"] == env["SHELL"]
    startup = directory / "startup-files"
    startup.mkdir()
    receipt["startupFiles"] = []
    for name in (".bashrc", ".bash_profile", ".bash_login", ".profile", ".zshrc", ".zprofile", ".zlogin", ".zshenv"):
        path = Path(env["HOME"]) / name
        if path.exists():
            assert path.is_file() and not path.is_symlink(), "unexpected startup fixture type"
            copy = startup / (name[1:] + ".txt")
            item = record(copy, path.read_bytes())
            item.update(source=str(path), path=str(copy.relative_to(directory)))
            receipt["startupFiles"].append(item)
    receipt["entries"] = {name: entry_identity(shell_root / name) for name in ("bin/kubectl", "shell/" + route["program"])}
    receipt["qualifiedNativeEntries"] = True
    save(directory / "activation.json", receipt)
    return shell_root / "shell" / route["program"]


def entry_identity(path):
    info = path.lstat()
    assert stat.S_ISREG(info.st_mode) and not path.is_symlink(), "positive qualification requires generated native entries"
    assert os.access(path, os.X_OK), "generated native entry is not executable"
    body = path.read_bytes()
    assert body[:6] == b"\x7fELF\x02\x01" and len(body) >= 64, "expected Linux ELF64 little endian entry"
    kind, machine = struct.unpack_from("<HH", body, 16)
    offset = struct.unpack_from("<Q", body, 32)[0]
    size, count = struct.unpack_from("<HH", body, 54)
    assert machine == 62 and kind in (2, 3) and size >= 56 and offset + size * count <= len(body)
    headers = [struct.unpack_from("<I", body, offset + index * size)[0] for index in range(count)]
    assert 3 not in headers, "qualification requires static entry without PT_INTERP"
    return {"path": str(path), "sha256": sha(body), "bytes": len(body), "type": "ELF64-LSB-x86-64-static",
            "elfType": kind, "device": info.st_dev, "inode": info.st_ino, "mode": oct(stat.S_IMODE(info.st_mode)),
            "symlink": False, "interpreterSegment": False}


def verify_activation(directory):
    receipt = json.loads((directory / "activation.json").read_text())
    assert receipt["calls"] == 1 and receipt["qualifiedNativeEntries"]
    for entry in receipt["entries"].values():
        assert entry_identity(Path(entry["path"])) == entry, "generated native entry changed during qualification"
    for file in receipt["startupFiles"]:
        assert sha(Path(file["source"]).read_bytes()) == sha((directory / file["path"]).read_bytes()) == file["sha256"]
    return sha((directory / "activation.json").read_bytes())


def loaded_environment(shell, env):
    keys = ("HOME", "ZDOTDIR", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME",
            "PATH", "SHELL", "KUBECONFIG", "KUBECTL_NATIVE_REPLAY_CONFIG", "TERM", "TZ", "LANG", "LC_ALL", "NO_PROXY", "no_proxy")
    code = "const keys=" + json.dumps(keys) + "; process.stdout.write(JSON.stringify(Object.fromEntries(keys.filter(k=>process.env[k]!==undefined).map(k=>[k,process.env[k]]))));"
    response = run([shell, "-lc", "node -e " + shlex.quote(code)], env)
    assert response.returncode == 0 and not response.stderr, response.stderr
    observed = json.loads(response.stdout)
    assert set(observed) <= set(keys) and all(isinstance(value, str) for value in observed.values())
    assert observed["HOME"] == env["HOME"]
    return observed


def cold_cache(env):
    # These directories belong only to this proof's isolated HOME.
    for path in (Path(env["HOME"]) / ".kube/cache", Path(env["XDG_CACHE_HOME"]) / "kube"):
        if path.exists():
            shutil.rmtree(path)


class Session:
    """A real login shell receiving ordinary command lines on its own PTY."""
    def __init__(self, shell, env, onlcr=False):
        self.shell, self.onlcr, self.last_command = shell, onlcr, None
        self.pid, self.fd = pty.fork()
        if self.pid == 0:
            # Match subprocess restore_signals: Python ignores these for its own
            # I/O, but a normal launched shell must start with their defaults.
            # Change only this child; explicit shell signal controls still apply.
            for name in ("SIGPIPE", "SIGXFZ", "SIGXFSZ"):
                number = getattr(signal, name, None)
                if number is not None:
                    signal.signal(number, signal.SIG_DFL)
            attrs = termios.tcgetattr(0)
            if onlcr:
                attrs[1] |= termios.OPOST | termios.ONLCR
            else:
                attrs[1] &= ~termios.OPOST
            attrs[3] &= ~termios.ECHO
            termios.tcsetattr(0, termios.TCSANOW, attrs)
            fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", 40, 240, 0, 0))
            os.closerange(3, os.sysconf("SC_OPEN_MAX"))
            os.execve(shell, [shell, "-il"], env)
        self.pending = bytearray()
        try:
            initial, status = self.receive()
            assert status == 0 and initial == b"", ("unexpected login output", self.shell, self.onlcr, initial, status)
        except BaseException:
            self.close()
            raise

    def failure(self, reason):
        return AssertionError((reason, {"shell": self.shell, "argv": [self.shell, "-il"],
            "onlcr": self.onlcr, "phase": "startup" if self.last_command is None else "command",
            "command": self.last_command, "pid": self.pid}, bytes(self.pending)))

    def receive(self, timeout=35):
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            match = PROMPT.search(self.pending)
            if match:
                result = bytes(self.pending[:match.start()]), int(match[1])
                del self.pending[:match.end()]
                return result
            if select.select([self.fd], [], [], 0.05)[0]:
                try:
                    part = os.read(self.fd, 65536)
                except OSError as error:
                    if error.errno != errno.EIO:
                        raise
                    part = b""
                if not part:
                    raise self.failure("shell exited before its prompt")
                self.pending.extend(part)
        raise self.failure("installed PTY command timed out")

    def command(self, command):
        assert "\n" not in command and "\r" not in command
        self.last_command = command
        os.write(self.fd, command.encode() + b"\n")
        return self.receive()

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
        if self.fd is None:
            return
        try:
            os.killpg(self.pid, signal.SIGKILL)
        except ProcessLookupError:
            # The owned child may not yet have established its PTY session.
            with contextlib.suppress(ProcessLookupError):
                os.kill(self.pid, signal.SIGKILL)
        os.close(self.fd)
        self.fd = None
        os.waitpid(self.pid, 0)


def process_snapshot(root, executable, args):
    """Kernel identity while the API holds that invocation's first Pod request.

    This is an observed live process, not a trace of every transient exec.
    The API journal separately proves the complete set of API requests.
    """
    listing = {}
    for entry in Path("/proc").iterdir():
        if not entry.name.isdecimal():
            continue
        try:
            stat = (entry / "stat").read_text()
            fields = stat[stat.rindex(")") + 2:].split()
            listing[int(entry.name)] = (int(fields[1]), fields[19])
        except (OSError, ValueError, IndexError):
            continue
    descendants, pending = set(), [root]
    while pending:
        parent = pending.pop()
        children = [pid for pid, (ppid, _) in listing.items() if ppid == parent and pid not in descendants]
        descendants.update(children)
        pending.extend(children)
    matches = []
    for pid in descendants:
        directory = Path("/proc") / str(pid)
        try:
            real = (directory / "exe").resolve(strict=True)
            argv = (directory / "cmdline").read_bytes().rstrip(b"\0").split(b"\0")
            if real != executable.resolve():
                continue
            assert argv[1:] == [os.fsencode(arg) for arg in args], ("native argv changed", argv, args)
            matches.append({"pid": pid, "parent": listing[pid][0], "startTimeTicks": listing[pid][1],
                            "executable": str(real), "executableSha256": sha(real.read_bytes()),
                            "argv": [os.fsdecode(arg) for arg in argv], "ancestorShellPid": root})
        except FileNotFoundError:
            continue
    assert len(matches) == 1, ("expected exactly one matching live native process", matches)
    return matches[0]


def recover(lean, env, original, view, directory):
    assert len(view) < len(original), "eligible installed output was not reduced"
    result = run([str(lean), "recover", "kubectl-pods-json-v2"], env, input=view)
    record(directory / "recovered.stdout", result.stdout)
    record(directory / "recovered.stderr", result.stderr)
    assert result.returncode == 0 and result.stdout == original and not result.stderr, "installed recovery differs"
    assert sha(original).encode() in view, "complete original SHA absent from view"
    # The exact complete document is mandatory; incomplete/altered receipts may
    # not leak a prefix of the original before failing validation.
    header = re.search(rb"# Exact JSON v2 [0-9]+ ([a-f0-9]{64})", view)
    assert header
    damaged = bytearray(view)
    damaged[header.start(1)] = ord("0") if damaged[header.start(1)] != ord("0") else ord("1")
    controls = {}
    for name, body in (("truncated", view[:len(view) // 2]), ("changed-sha", bytes(damaged)), ("invalid-utf8", view + b"\xff")):
        failed = run([str(lean), "recover", "kubectl-pods-json-v2"], env, input=body)
        assert failed.returncode != 0 and failed.stdout == b"", name
        controls[name] = {"status": failed.returncode, "stdoutBytes": len(failed.stdout), "inputSha256": sha(body)}
    return {"originalSha256": sha(original), "viewSha256": sha(view), "bytes": len(view),
            "selfContained": True, "rawStore": "not used", "negativeControls": controls}
