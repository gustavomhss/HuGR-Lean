"""Qualify ordinary installed TypeScript compiler commands in a real login terminal."""
import errno
import fcntl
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
import subprocess
import sys
import tempfile
import termios
import time

CLOCK = re.compile(rb"^(?P<color>\[\x1b\[90m)?(?P<time>\d{1,2}:\d\d:\d\d(?:(?: |\xe2\x80\xaf)[AP]M)?)(?(color)\x1b\[0m\] | - )", re.M)
COMPILERS = [
    ("classic", "tsc", "5.9.3"),
    ("native", "tsc", "7.0.2"),
    ("preview", "tsgo", "7.0.0-dev.20260707.2"),
]
FRAME = re.compile(rb"\x1eBEGIN ([a-z-]+) (\d+)\r\n([\s\S]*?)\x1eEND \1 (\d+)\r\n")
OUTPUT_FILES = ("dist/index.js", "dist/index.d.ts")
CAPTURES = pathlib.Path(__file__).resolve().parents[1] / "fixtures/profiles/tsc/native-compiler/terminal-captures.json"


def fixture(path):
    members = ["lib", "café", "app"]
    path.mkdir(parents=True)
    (path / "tsconfig.json").write_text(json.dumps({
        "files": [], "references": [{"path": part} for part in members],
    }))
    for part in members:
        child = path / part
        child.mkdir()
        (child / "tsconfig.json").write_text(json.dumps({
            "compilerOptions": {"composite": True, "outDir": "dist", "lib": ["ES5"], "types": []},
            "include": ["index.ts"],
        }))
        (child / "index.ts").write_text("export const n: number = 42;\n", encoding="utf-8")
    (path / "broken.txt").write_text('export const n: number = "café";\n', encoding="utf-8")


def capture(shell, env, body, observe=None, timeout=300):
    pid, fd = pty.fork()
    if pid == 0:
        os.closerange(3, os.sysconf("SC_OPEN_MAX"))
        fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", 40, 120, 0, 0))
        os.execve(shell, [shell, "-lic", body], env)
    data = bytearray()
    deadline = time.monotonic() + timeout
    quiet = time.monotonic() + 45
    try:
        while time.monotonic() < min(deadline, quiet):
            if not select.select([fd], [], [], 0.2)[0]:
                continue
            try:
                chunk = os.read(fd, 32768)
            except OSError as exc:
                if exc.errno != errno.EIO:
                    raise
                break
            if not chunk:
                break
            data.extend(chunk)
            if observe:
                observe(data)
            quiet = time.monotonic() + 45
        else:
            os.kill(pid, signal.SIGKILL)
            raise AssertionError(("compiler PTY timed out", bytes(data[-4096:])))
    finally:
        os.close(fd)
        _, status = os.waitpid(pid, 0)
    assert os.waitstatus_to_exitcode(status) == 0, bytes(data)
    frames = FRAME.findall(data)
    assert len({shell_pid for _, shell_pid, _, _ in frames}) == 1, bytes(data)
    return {key.decode(): (value, int(code)) for key, _, value, code in frames}


def canonical(output, root):
    return output.replace(os.fsencode(root), b"<project-root>")


def canonical_clock(output):
    return CLOCK.sub(lambda m: m[0].replace(m["time"], b"<clock>"), output)


def assert_compacted(before, after, key):
    # The two actual builds can cross different seconds. Check the projection
    # independently here. Fixed captures separately check exact group placement.
    native_clocks = list(CLOCK.finditer(before))
    active_clocks = list(CLOCK.finditer(after))
    assert native_clocks and active_clocks and active_clocks[0].start() == 0, (key, before, after)
    assert len(active_clocks) < len(native_clocks) and len(after) < len(before), (key, before, after)
    assert all(a[0] != b[0] for a, b in zip(active_clocks, active_clocks[1:])), key
    assert CLOCK.sub(b"", after) == CLOCK.sub(b"", before), (key, before, after)
    styles = {(m["color"], m[0].split(m["time"])[1]) for m in native_clocks}
    assert all((m["color"], m[0].split(m["time"])[1]) in styles for m in active_clocks), key


def frame(key, command):
    return (f"printf '\\036BEGIN {key} %s\\n' \"$$\"\n{command}\n"
            f"printf '\\036END {key} %s\\n' \"$?\"")


def main():
    lean, native_bin, classic_bin = [pathlib.Path(arg) for arg in sys.argv[1:4]]
    shell = sys.argv[4] if len(sys.argv) > 4 else "/bin/bash"
    locale = sys.argv[5] if len(sys.argv) > 5 else "C"
    assert all(p.is_absolute() for p in (lean, native_bin, classic_bin))
    assert shell in ("/bin/bash", "/bin/zsh")
    node_bin = str(pathlib.Path(shutil.which("node")).parent)
    with tempfile.TemporaryDirectory(prefix="lean-compilers-tty-") as temp:
        root = pathlib.Path(temp).resolve()
        home, config = root / "home", root / "config"
        home.mkdir()
        managed = config / "hugr-lean/global/bin"
        tools = f"{node_bin}:/usr/bin:/bin"
        env = dict(os.environ, HOME=str(home), ZDOTDIR=str(home), XDG_CONFIG_HOME=str(config),
                   PATH=f"{native_bin}:{classic_bin}:{tools}", SHELL=shell, LC_ALL=locale, TZ="UTC",
                   TERM="xterm-256color")
        for key in ("BASH_ENV", "ENV", "NO_COLOR", "FORCE_COLOR", "GITHUB_ACTIONS", "NODE_OPTIONS"):
            env.pop(key, None)
        (home / ".profile").write_text("export PATH=" + shlex.quote(env["PATH"]) + "\n")
        assert subprocess.check_output([lean, "on"], env=env) == b"on\n"
        assert subprocess.check_output([lean, "off"], env=env) == b"off\n"
        lean_command = shlex.quote(str(lean))
        body = ['lean_prefix="${PATH%%:*}"',
                f'test "$lean_prefix" = {shlex.quote(str(managed))} || exit 90',
                f'test "$({lean_command} status)" = off || exit 91']
        replay = pathlib.Path(root, "replay")
        replay.mkdir()
        replay_record = json.loads(CAPTURES.read_text(encoding="utf-8"))[0]
        (replay / "report.txt").write_bytes(replay_record["output"].encode())
        emitter = replay / "tsc"
        emitter.write_text('''#!/bin/sh
[ -t 0 ] && [ -t 1 ] && [ -t 2 ] || exit 97
cat ./report.txt
exit "${LEAN_REPLAY_STATUS:-0}"
''')
        emitter.chmod(0o700)
        expected = {}
        for mode in ("native", "active"):
            if mode == "active":
                body.append(f'test "$({lean_command} on)" = on || exit 92')
            body.extend(['export PATH="$lean_prefix"' + shlex.quote(f":{replay}:{tools}"),
                         "cd " + shlex.quote(str(replay)) + " || exit 94",
                         frame(f"{mode}-replay", replay_record["command"]),
                         frame(f"{mode}-replay-failure", "LEAN_REPLAY_STATUS=17 " + replay_record["command"])])
            for name, cli, version in COMPILERS:
                area = root / mode / name
                fixture(area)
                binaries = f"{classic_bin}:{native_bin}" if name == "classic" else f"{native_bin}:{classic_bin}"
                body.append('export PATH="$lean_prefix"' + shlex.quote(f":{binaries}:{tools}"))
                body.append(f'test "$(command -v {cli})" = {shlex.quote(str(managed / cli))} || exit 93')
                body.append("cd " + shlex.quote(str(area)) + " || exit 94")
                prefix = f"{mode}-{name}-"
                commands = {
                    "version": f"{cli} --version",
                    "cold": f"{cli} -b --verbose",
                    "warm": f"{cli} -b --verbose",
                    "force": f"{cli} -b --verbose --force",
                    "redirected": f"{cli} -b --verbose > report.stdout 2> report.stderr",
                    "check": f"{cli} -p lib --noEmit",
                    "failure": f"{cli} -b --verbose --force",
                    "type-error": f"{cli} -p lib --noEmit",
                }
                expected[name] = version
                for label, command in commands.items():
                    if label == "failure":
                        body.append("cp broken.txt lib/index.ts")
                    body.append(frame(prefix + label, command))
        body += [f'test "$({lean_command} off)" = off || exit 95',
                 'printf "export const n: number = 42;\\n" > lib/index.ts',
                 "tsgo -b --force >/dev/null || exit 96", frame("off", "tsgo -b --verbose")]
        observed = capture(shell, env, "\n".join(body))
        assert len(observed) == 2 * len(COMPILERS) * 8 + 5, observed.keys()
        native_replay = replay_record["output"].encode().replace(b"\n", b"\r\n")
        expected_replay = replay_record["expected"].encode().replace(b"\n", b"\r\n")
        assert observed["native-replay"] == (native_replay, 0)
        assert observed["active-replay"] == (expected_replay, 0)
        assert observed["native-replay-failure"] == observed["active-replay-failure"] == (native_replay, 17)
        for name, cli, _ in COMPILERS:
            native_area, active_area = root / "native" / name, root / "active" / name
            for label in commands:
                native, status = observed[f"native-{name}-{label}"]
                active, active_status = observed[f"active-{name}-{label}"]
                assert active_status == status, (name, label, status, active_status)
                native, active = canonical(native, native_area), canonical(active, active_area)
                if label in {"cold", "warm", "force"}:
                    assert status == 0
                    assert_compacted(native, active, (name, label))
                else:
                    assert canonical_clock(active) == canonical_clock(native), (name, label, native, active)
                    if label in {"failure", "type-error"}:
                        assert status > 0 and b"TS2322:" in active and b"index.ts" in active, (name, active)
                    else:
                        assert status == 0
                    if label == "version":
                        assert active.rstrip() == f"Version {expected[name]}".encode()
                    if label == "check":
                        assert active == b""
            for output in ("report.stdout", "report.stderr"):
                reference = canonical((native_area / output).read_bytes(), native_area)
                result = canonical((active_area / output).read_bytes(), active_area)
                assert canonical_clock(reference) == canonical_clock(result), (name, output)
            for project in ("café", "app"):
                for output in OUTPUT_FILES:
                    assert (native_area / project / output).read_bytes() == (active_area / project / output).read_bytes()
            print(f"{shell}: {cli} {expected[name]} reduced cold, warm and forced build reports and preserved artifacts and failures")
        native, native_status = observed["native-preview-warm"]
        off, off_status = observed["off"]
        assert off_status == native_status
        assert canonical_clock(canonical(off, root / "active/preview")) == canonical_clock(
            canonical(native, root / "native/preview"))


if __name__ == "__main__":
    main()
