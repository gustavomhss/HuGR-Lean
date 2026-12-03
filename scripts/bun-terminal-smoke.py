"""Compare real Bun reports in one foreground interactive Bash per activation."""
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

COLS, ROWS = 120, 37
TIME = re.compile(rb"(?:[0-9]+(?:\.[0-9]+)?)(?=ms\b)")
CASES = [
    ("install", "bun install", 0),
    ("build", "bun build src/main.ts src/short.ts --outdir dist", 0),
    ("test", "bun test ./tests/pass.test.ts", 0),
    ("log", "bun test ./tests/log.test.ts", 0),
    ("test-fail", "bun test ./tests/fail.test.ts", 1),
    ("build-fail", "bun build src/invalid.ts --outdir dist", 1),
    ("install-fail", "(cd broken && bun install)", 1),
    ("input", "bun test ./tests/input.test.ts", 0),
    ("reopen", "bun test ./tests/reopen.test.ts", 0),
    ("modes", "bun test ./tests/modes.test.ts", 0),
    ("resize", "bun test ./tests/resize.test.ts", 0),
    ("typeahead", "bun test ./tests/typeahead.test.ts\nIFS= read -r -t 5 queued && [ \"$queued\" = next-shell-input ]"
     " && printf 'Queued input reached Bash\\n'", 0),
    ("suspend", "bun test ./tests/suspend.test.ts\n"
     f'test "$?" = {128 + signal.SIGTSTP} || exit 93\nfg', 0),
    ("interrupt", "bun test ./tests/interrupt.test.ts", 130),
    ("external", "bun test ./tests/external.test.ts", 130),
    ("late", "bun test ./tests/late.test.ts", 0),
    ("late-check", "printf 'Foreground returned\\n'; : > late-release\n"
     "while [ ! -e late-delivered ]; do sleep 0.05; done", 0),
    ("killed", "bun test ./tests/killed.test.ts\nlean_killed=$?\nsleep 1\n"
     'test ! -e escaped-artifact || exit 92\n(exit "$lean_killed")', 137),
]

def fixture(path):
    files = {
        "package.json": json.dumps({"name": "bun-tty-proof", "private": True,
                                    "dependencies": {"local-a": "file:./a", "local-b": "file:./b"}}),
        "a/package.json": '{"name":"local-a","version":"1.0.0","type":"module","exports":"./index.ts"}',
        "b/package.json": '{"name":"local-b","version":"1.0.0","type":"module","exports":"./index.ts"}',
        "a/index.ts": "export const a = 3;\n",
        "b/index.ts": "export const b = 8;\n",
        "broken/package.json": '{"name":"broken","dependencies":{"broken":"file:./missing"}}',
        "src/main.ts": 'import { a } from "local-a"; console.log(a);\n',
        "src/short.ts": "console.log(1);\n",
        "src/invalid.ts": 'import "./missing-module";\n',
        "tests/pass.test.ts": 'import {expect,test} from "bun:test";\n' +
            "".join(f'test("café 🔥 {idx}", () => expect(1).toBe(1));\n' for idx in range(8)),
        "tests/fail.test.ts": 'import {expect,test} from "bun:test";\ntest("failure 🔥",()=>expect(41).toBe(42));\n',
        "tests/log.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("logs",()=>{console.log("user stdout");console.error("diagnostic on stderr");expect(1).toBe(1);});\n',
        "tests/input.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("input",async()=>{process.stderr.write("LEAN_PTY_INPUT>");'
            'const v=await new Promise(r=>process.stdin.once("data",r));process.stdin.pause();'
            'expect(v.toString().trim()).toBe("yes");},4000);\n',
        "tests/modes.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("modes",()=>{const mode=[process.stdin.isTTY,process.stdout.isTTY,process.stderr.isTTY,'
            'process.stdout.columns,process.stdout.rows];console.error("TTY",JSON.stringify(mode));'
            'expect(mode).toEqual([true,true,true,120,37]);});\n',
        "tests/resize.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("resize",async()=>{const size=new Promise(r=>process.stdout.once("resize",()=>r([process.stdout.columns,process.stdout.rows])));'
            'process.stderr.write("LEAN_PTY_RESIZE>");expect(await size).toEqual([100,31]);},4000);\n',
        "tests/suspend.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("suspend",async()=>{process.on("SIGCONT",()=>process.stderr.write("LEAN_PTY_RESUMED>"));'
            'process.stderr.write("LEAN_PTY_SUSPEND>");const v=await new Promise(r=>process.stdin.once("data",r));'
            'process.stdin.pause();expect(v.toString().trim()).toBe("yes");},6500);\n',
        "tests/reopen.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("reopen",async()=>{const child=Bun.spawn(["/bin/sh","-c",'
            + json.dumps('printf "LEAN_PTY_REOPEN>" >&2; IFS= read -r value </dev/tty; test "$value" = go') + '],'
            '{stdin:"inherit",stdout:"inherit",stderr:"inherit"});expect(await child.exited).toBe(0);},4000);\n',
        "tests/external.test.ts": 'import {test} from "bun:test";\n'
            'test("external",async()=>{process.stderr.write("LEAN_PTY_EXTERNAL>");await Bun.sleep(3000);},4000);\n',
        "tests/late.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("late",()=>{Bun.spawn(["/bin/sh","-c",'
            '"while [ ! -e late-release ]; do sleep 0.05; done; echo delayed-output; : > late-delivered"],'
            '{stdin:"ignore",stdout:"inherit",stderr:"inherit"}).unref();expect(1).toBe(1);});\n',
        "tests/killed.test.ts": 'import {test} from "bun:test";\n'
            'test("termination",async()=>{process.stderr.write("LEAN_PTY_KILL>");await Bun.sleep(800);'
            'await Bun.write("escaped-artifact","unexpected");},4000);\n',
        "tests/typeahead.test.ts": 'import {test} from "bun:test";\n'
            'test("typeahead", async()=>{process.stderr.write("LEAN_PTY_QUEUE>");await Bun.sleep(900);});\n',
        "tests/interrupt.test.ts": 'import {test} from "bun:test";\n'
            'test("interrupt",async()=>{process.stderr.write("LEAN_PTY_INTERRUPT>");await Bun.sleep(6000);},7000);\n',
    }
    for file, contents in files.items():
        target = path / file
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(contents, encoding="utf-8")

def frame(case, command):
    return (f"printf '\\036BEGIN {case} %s %s\\n' \"$$\" \"$lean_expected_tty\"\n{command}\n"
            "lean_status=$?\n"
            f"printf '\\036END {case} %s %s\\n' \"$lean_status\" \"$(stty -g)\"")

def capture(env, work, script):
    pid, fd = pty.fork()
    if pid == 0:
        os.chdir(work)
        os.closerange(3, os.sysconf("SC_OPEN_MAX"))
        os.execve("/bin/bash", ["bash", "-lic", script], env)
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))
    data = bytearray()
    triggers = {b"LEAN_PTY_INPUT>": b"yes\n", b"LEAN_PTY_QUEUE>": b"next-shell-input\n", b"LEAN_PTY_REOPEN>": b"go\n",
                b"LEAN_PTY_SUSPEND>": b"\x1a", b"LEAN_PTY_RESUMED>": b"yes\n",
                b"LEAN_PTY_INTERRUPT>": b"\x03"}
    resize = True
    job_signals = {b"LEAN_PTY_KILL>": signal.SIGKILL, b"LEAN_PTY_EXTERNAL>": signal.SIGINT}
    deadline = time.monotonic() + 45
    try:
        while time.monotonic() < deadline:
            if not select.select([fd], [], [], 0.2)[0]:
                continue
            try:
                chunk = os.read(fd, 65536)
            except OSError as exc:
                if exc.errno != errno.EIO:
                    raise
                break
            if not chunk:
                break
            data.extend(chunk)
            for marker in list(job_signals):
                if marker not in data:
                    continue
                entries = subprocess.check_output(["/bin/ps", "-ax", "-o", "pid=,ppid=,pgid=,tpgid="])
                group = [int(p) for p, parent, pg, fg in (row.split() for row in entries.splitlines())
                         if int(parent) == pid and pg == fg and int(fg) > 0]
                assert len(group) == 1, group
                os.kill(group[0], job_signals.pop(marker))
            if resize and b"LEAN_PTY_RESIZE>" in data:
                resize = False
                fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 31, 100, 0, 0))
            for marker in list(triggers):
                if marker in data:
                    os.write(fd, triggers.pop(marker))
        else:
            os.kill(pid, signal.SIGKILL)
            raise AssertionError(("PTY session exceeded timeout", bytes(data)))
    finally:
        os.close(fd)
        _, status = os.waitpid(pid, 0)
    assert os.waitstatus_to_exitcode(status) == 0, bytes(data)
    assert not triggers and not resize and not job_signals, (triggers, bytes(data))
    frames = re.findall(rb"\x1eBEGIN ([a-z-]+) (\d+) (\S+)\r\n([\s\S]*?)\x1eEND \1 (\d+) (\S+)\r\n", data)
    assert len({pid for _, pid, _, _, _, _ in frames}) == 1, bytes(data)
    def terminal_state(state):
        # Darwin schedules input reprocessing when ICANON is re-enabled.
        # The kernel-managed PENDIN bit does not change restored modes.
        if sys.platform == "darwin":
            return re.sub(rb"(?<=lflag=)[0-9a-f]+", lambda flag: b"%x" % (int(flag[0], 16) & ~0x20000000), state)
        return state
    for name, _, before, _, _, after in frames:
        assert terminal_state(before) == terminal_state(after), (name, before, after)
    found = {name.decode(): (out, int(code)) for name, _, _, out, code, _ in frames}
    assert len(found) == len(frames), bytes(data)
    return found

def compare(before, after, native_root, active_root, cases):
    assert set(before) | {"off"} == set(after)
    # Bun may omit sub-centisecond timings. Normalize only elapsed fields;
    # the fixed native capture tests check that projection preserves timing text.
    timing = rb" (?:\x1b\[0m\x1b\[2m)?\[(?:\x1b\[1m)?[0-9.]+ms(?:\x1b\[0m\x1b\[2m)?\](?:\x1b\[0m){0,2}"
    def canonical(out, root, case):
        out = out.replace(os.fsencode(root), b"<workspace>")
        if case in {"test", "log", "test-fail", "input", "typeahead", "modes", "resize", "suspend", "reopen", "late", "off"}:
            out = re.sub(timing, b"", out)
            out = re.sub(rb"[ \t]+(?=\r\n)", b"", out)
        if case == "killed":
            out = re.sub(rb"[0-9]+(?= +Killed)", b"<pid>", out)
        return TIME.sub(b"<time>", out)
    for case, _, code in cases:
        first, first_status = before[case]
        actual, status = after[case]
        assert status == first_status == code, (case, code, first_status, status, actual)
        expected = first
        if case == "install":
            expected = expected.replace("  🔒 Saving lockfile... \x1b[26D\x1b[0K\r\n".encode(), b"")
            expected = expected.replace(b"\r\n\r\n", b"\r\n")
        if case == "build":
            expected = expected.replace(b"\r\n\r\n", b"\r\n")
            expected = re.sub(rb"^  (\x1b\[34m[^\x1b]+\x1b\[0m) +([0-9.]+ \S+)  ", rb"\1 \2 ", expected, flags=re.M)
        if case == "test":
            expected = expected.replace("✓\x1b[0m\x1b[0m\x1b[1m".encode(), "✓\x1b[0m\x1b[1m".encode())
        ref = canonical(expected, native_root, case)
        obs = canonical(actual, active_root, case)
        assert obs == ref, (case, actual, expected)
        if case in {"install", "build", "test"}:
            saved = len(canonical(first, native_root, case)) - len(obs)
            assert saved > 0 and b"\x1b[" in actual, (case, actual)
            print(f"{case}: {saved} UTF-8 bytes saved, native color retained")
    assert after["late-check"][0] == b"Foreground returned\r\ndelayed-output\r\n"
    assert after["off"][1] == 0
    assert canonical(after["off"][0], active_root, "off") == canonical(before["test"][0], native_root, "off")

def main():
    lean, bun = map(pathlib.Path, sys.argv[1:])
    assert lean.is_absolute() and bun.is_absolute()
    node = shutil.which("node")
    assert node
    with tempfile.TemporaryDirectory(prefix="lean-bun-tty-") as directory:
        root = pathlib.Path(directory).resolve()
        home = root / "home"
        home.mkdir()
        bin_dir = root / "native"
        bin_dir.mkdir()
        (bin_dir / "bun").symlink_to(bun)
        path = ":".join((str(bin_dir), str(pathlib.Path(node).parent), "/usr/bin", "/bin"))
        (home / ".profile").write_text("export PATH=" + shlex.quote(path) + "\n")
        env = dict(os.environ, HOME=str(home), XDG_CONFIG_HOME=str(root / "config"),
                   PATH=path, SHELL="/bin/bash", TERM="xterm-256color", LC_ALL="C",
                   BUN_INSTALL_CACHE_DIR=str(root / "cache"))
        for key in ("BASH_ENV", "ENV", "NO_COLOR", "FORCE_COLOR", "GITHUB_ACTIONS", "NODE_OPTIONS"):
            env.pop(key, None)
        native, active = root / "native-work", root / "active-work"
        fixture(native)
        fixture(active)
        body = 'lean_expected_tty="$(stty -g)"\n' + "\n".join(frame(case, cmd) for case, cmd, _ in CASES)
        baseline = capture(env, native, body)
        assert subprocess.check_output([lean, "on"], env=env) == b"on\n"
        managed = shlex.quote(str(root / "config/hugr-lean/global/bin/bun"))
        enabled = f'test "$(command -v bun)" = {managed} || exit 95\n' + body
        enabled += "\n" + shlex.quote(str(lean)) + ' off >/dev/null || exit 94\n'
        observed = capture(env, active, enabled + frame("off", "bun test ./tests/pass.test.ts"))
        compare(baseline, observed, native, active, CASES)
        for file in ("bun.lock", "node_modules/local-a/index.ts", "dist/main.js", "dist/short.js"):
            assert (native / file).read_bytes() == (active / file).read_bytes(), file
        print("One activated foreground PTY: native artifacts, color, diagnostics, stdin, /dev/tty, typeahead, resize, suspend/fg, signals, late writers and off verified")

if __name__ == "__main__":
    main()
