"""Compare real Bun reports in one foreground interactive shell per activation."""
import argparse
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
PIPE_TEST = shlex.join([sys.executable, "-c",
    'import subprocess, sys; result = subprocess.run(["bun", "test", "./tests/pass.test.ts"], '
    'stdin=subprocess.DEVNULL, capture_output=True); '
    'sys.stdout.buffer.write(result.stdout + result.stderr); sys.exit(result.returncode)'])
CASES = [
    ("install", "bun install", 0),
    ("build", "bun build src/main.ts src/short.ts --outdir dist", 0),
    ("test", "bun test ./tests/pass.test.ts", 0),
    ("compound", "bun test ./tests/pass.test.ts; true", 0),
    ("separate-pipes", PIPE_TEST, 0),
    ("log", "bun test ./tests/log.test.ts", 0),
    ("terminal-order", "bun test ./tests/terminal-order.test.ts", 0),
    ("test-fail", "bun test ./tests/fail.test.ts", 1),
    ("build-fail", "bun build src/invalid.ts --outdir dist", 1),
    ("install-fail", "(cd broken && bun install)", 1),
    ("input", "bun test ./tests/input.test.ts", 0),
    ("reopen", "bun test ./tests/reopen.test.ts", 0),
    ("modes", "bun test ./tests/modes.test.ts", 0),
    ("foreground", "bun test ./tests/foreground.test.ts", 0),
    ("resize", "bun test ./tests/resize.test.ts", 0),
    ("typeahead", "bun test ./tests/typeahead.test.ts\nIFS= read -r -t 5 queued && [ \"$queued\" = next-shell-input ]"
     " && printf 'Queued input reached the shell\\n'", 0),
    ("suspend", "bun test ./tests/suspend.test.ts\n"
     f'test "$?" = {128 + signal.SIGTSTP} || exit 93\nfg', 0),
    ("interrupt", "bun test ./tests/interrupt.test.ts", 130),
    ("external", "bun test ./tests/external.test.ts", 130),
    ("user-signal", "bun test ./tests/user-signal.test.ts", 0),
    ("late", "bun test ./tests/late.test.ts", 0),
    ("late-check", "printf 'Foreground returned\\n'; : > late-release\n"
     "while [ ! -e late-delivered ]; do sleep 0.05; done", 0),
    ("killed", "bun test ./tests/killed.test.ts\nlean_killed=$?\nsleep 1\n(exit \"$lean_killed\")", 137),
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
        "tests/terminal-order.test.ts": 'import {test} from "bun:test";import {writeFileSync,writeSync} from "node:fs";\n'
            'test("terminal order",()=>{writeSync(2,"UNKNOWN-FIRST");'
            'writeFileSync("/dev/tty","DIRECT-SECOND\\n");writeSync(2,"\\n");});\n',
        "tests/input.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("input",async()=>{process.stderr.write("LEAN_PTY_INPUT>");'
            'const v=await new Promise(r=>process.stdin.once("data",r));process.stdin.pause();'
            'expect(v.toString().trim()).toBe("yes");},4000);\n',
        "tests/modes.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("modes",()=>{const mode=[process.stdin.isTTY,process.stdout.isTTY,process.stderr.isTTY,'
            'process.stdout.columns,process.stdout.rows];console.error("TTY",JSON.stringify(mode));'
            'expect(mode).toEqual([true,true,true,120,37]);});\n',
        "tests/foreground.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("foreground descriptors",async()=>{const child=Bun.spawn([' + json.dumps(sys.executable) + ', "-c",'
            + json.dumps('import os; foreground = os.getpgrp(); tty = os.open("/dev/tty", os.O_RDWR); '
                         'assert all(os.tcgetpgrp(fd) == foreground for fd in (0, 1, 2, tty)); '
                         'original = os.stat(os.environ["LEAN_PROOF_TTY"]); '
                         'assert all(os.path.samestat(os.fstat(fd), original) for fd in (0, 1, 2)); '
                         'print("All descriptors belong to the controlling terminal")') + '],'
            '{stdin:"inherit",stdout:"inherit",stderr:"inherit"});expect(await child.exited).toBe(0);},8000);\n',
        "tests/resize.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("resize",async()=>{let signals=0;const count=()=>{signals++};process.on("SIGWINCH",count);'
            'const size=new Promise(r=>process.stdout.once("resize",()=>r([process.stdout.columns,process.stdout.rows])));'
            'process.stderr.write("LEAN_PTY_RESIZE>");expect(await size).toEqual([100,31]);'
            'await Bun.sleep(400);process.off("SIGWINCH",count);expect(signals).toBe(1);'
            'console.error("Received one resize signal");},8000);\n',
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
        "tests/user-signal.test.ts": 'import {test} from "bun:test";\n'
            'test("user signal",async()=>{const delivered=new Promise(r=>process.once("SIGUSR2",r));'
            'process.stderr.write("LEAN_PTY_USR2>");await delivered;console.error("Bun received SIGUSR2");},8000);\n',
        "tests/late.test.ts": 'import {expect,test} from "bun:test";\n'
            'test("late",()=>{Bun.spawn(["/bin/sh","-c",'
            '"while [ ! -e late-release ]; do sleep 0.05; done; echo delayed-output; : > late-delivered"],'
            '{stdin:"ignore",stdout:"inherit",stderr:"inherit"}).unref();expect(1).toBe(1);});\n',
        "tests/killed.test.ts": 'import {test} from "bun:test";import {existsSync} from "node:fs";\n'
            'test("termination",async()=>{process.stderr.write("LEAN_PTY_KILL>"+process.pid+"\\n");'
            'while(!existsSync("kill-release")) await Bun.sleep(20);'
            'await Bun.write("escaped-artifact","unexpected");},8000);\n',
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

def foreground_child(shell_pid):
    entries = subprocess.check_output(["/bin/ps", "-ax", "-o", "pid=,ppid=,pgid=,tpgid="])
    group = [int(pid) for pid, parent, pg, fg in (row.split() for row in entries.splitlines())
             if int(parent) == shell_pid and pg == fg and int(fg) > 0]
    assert len(group) == 1, group
    return group[0]


def capture(env, root, work, script):
    pid, fd = pty.fork()
    if pid == 0:
        os.chdir(root)
        os.closerange(3, os.sysconf("SC_OPEN_MAX"))
        shell = env["SHELL"]
        os.execve(shell, [pathlib.Path(shell).name, "-lic", script], env)
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))
    data = bytearray()
    # Each action is keyed to its own frame, so baseline output cannot
    # trigger the corresponding active case in the same login shell.
    input_actions = {
        ("input", b"LEAN_PTY_INPUT>"): b"yes\n",
        ("typeahead", b"LEAN_PTY_QUEUE>"): b"next-shell-input\n",
        ("reopen", b"LEAN_PTY_REOPEN>"): b"go\n",
        ("suspend", b"LEAN_PTY_SUSPEND>"): b"\x1a",
        ("suspend", b"LEAN_PTY_RESUMED>"): b"yes\n",
        ("interrupt", b"LEAN_PTY_INTERRUPT>"): b"\x03",
    }
    job_actions = {
        ("external", b"LEAN_PTY_EXTERNAL>"): signal.SIGINT,
        ("user-signal", b"LEAN_PTY_USR2>"): signal.SIGUSR2,
        ("killed", b"LEAN_PTY_KILL>"): signal.SIGKILL,
    }
    actions = {**input_actions, **job_actions, ("resize", b"LEAN_PTY_RESIZE>"): None}
    waiting = {(mode, case, marker): action for mode in work for (case, marker), action in actions.items()}
    identities = {}
    dimensions_reset = False
    deadline = time.monotonic() + 180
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
            if not dimensions_reset and b"\x1eEND native-killed " in data:
                fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))
                dimensions_reset = True
            for key, action in list(waiting.items()):
                mode, case, marker = key
                label = f"{mode}-{case}".encode()
                _, started, content = data.partition(b"\x1eBEGIN " + label + b" ")
                if not started:
                    continue
                content = content.partition(b"\x1eEND " + label + b" ")[0]
                if marker not in content:
                    continue
                shell_pid = int(content.split(b" ", 1)[0])
                if case == "killed":
                    match = re.search(marker + rb"([0-9]+)\r\n", content)
                    if not match:
                        continue
                    target = foreground_child(shell_pid)
                    identities[mode] = int(match[1]), target
                    os.kill(target, action)
                    (work[mode] / "kill-release").touch()
                elif case == "resize":
                    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 31, 100, 0, 0))
                elif isinstance(action, bytes):
                    os.write(fd, action)
                else:
                    os.kill(foreground_child(shell_pid), action)
                del waiting[key]
        else:
            os.kill(pid, signal.SIGKILL)
            raise AssertionError(("PTY session exceeded timeout", bytes(data)))
    finally:
        os.close(fd)
        _, status = os.waitpid(pid, 0)
    assert os.waitstatus_to_exitcode(status) == 0, (os.waitstatus_to_exitcode(status), bytes(data[-4096:]))
    assert not waiting, (waiting, bytes(data))
    frames = re.findall(rb"\x1eBEGIN ([a-z-]+) (\d+) (\S+)\r\n([\s\S]*?)\x1eEND \1 (\d+) (\S+)\r\n", data)
    for mode in work:
        assert len({pid for name, pid, _, _, _, _ in frames if name.startswith(mode.encode() + b"-")}) == 1, bytes(data)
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
    return found, identities

PROMPT = re.compile(rb"\x1eLEAN_PROMPT (\d+) (\d+)\r\n\$")
ZSH_PROMPT_SWEEP = re.compile(rb"\x1b\[1m\x1b\[7m[%#]\x1b\[27m\x1b\[1m\x1b\[0m +\r \r$")
SYSTEMD_CONTEXT = re.compile(rb"\x1b\]3008;[^\x00-\x1f\x7f]*\x1b\\")


def interactive(env, work, lean=None):
    pid, fd = pty.fork()
    if pid == 0:
        os.chdir(work)
        os.closerange(3, os.sysconf("SC_OPEN_MAX"))
        program = lean or env["SHELL"]
        args = [str(program), "on", "--terminal"] if lean else [program, "-il"]
        os.execve(program, args, env)
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))
    pending = b""
    shell_pid = None
    identity = None

    def read_prompt(action=None):
        nonlocal pending, shell_pid
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            ready = PROMPT.search(pending)
            if ready:
                output, pending = pending[:ready.start()], pending[ready.end():]
                new_pid = int(ready[2])
                assert shell_pid in {None, new_pid}
                shell_pid = new_pid
                return SYSTEMD_CONTEXT.sub(b"", ZSH_PROMPT_SWEEP.sub(b"", output)), int(ready[1])
            if action:
                action = action(pending)
            if select.select([fd], [], [], 0.1)[0]:
                data = os.read(fd, 65536)
                assert data, pending
                pending += data
        raise AssertionError(("No interactive prompt", pending))

    def run(command, action=None):
        os.write(fd, command.encode() + b"\n")
        return read_prompt(action)

    def response(case):
        nonlocal identity
        inputs = {"input": ("INPUT", b"yes\n"), "reopen": ("REOPEN", b"go\n"),
                  "typeahead": ("QUEUE", b"next-shell-input\n"), "interrupt": ("INTERRUPT", b"\x03"),
                  "suspend": ("SUSPEND", b"\x1a"), "resume": ("RESUMED", b"yes\n")}
        signals = {"external": ("EXTERNAL", signal.SIGINT), "user-signal": ("USR2", signal.SIGUSR2),
                   "killed": ("KILL", signal.SIGKILL)}
        mode = inputs.get(case) or signals.get(case) or (("RESIZE", None) if case == "resize" else None)
        if not mode:
            return None
        marker = ("LEAN_PTY_" + mode[0] + ">").encode()

        def act(data):
            nonlocal identity
            if marker not in data:
                return act
            event = mode[1]
            if isinstance(event, bytes):
                os.write(fd, event)
            elif event is None:
                fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 31, 100, 0, 0))
            else:
                target = foreground_child(shell_pid)
                if case == "killed":
                    matched = re.search(marker + rb"([0-9]+)\r\n", data)
                    if not matched:
                        return act
                    identity = int(matched[1]), target
                os.kill(target, event)
                if case == "killed":
                    (work / "kill-release").touch()
            return None
        return act

    try:
        read_prompt()
        assert run('export LEAN_PROOF_TTY="$(tty)"')[1] == 0
        found = {}
        if env["SHELL"].endswith("/bash"):
            assert run("false | true")[1] == 0
            found["pipeline-status"] = run('printf "%s\\n" "${PIPESTATUS[*]}"')
        mode, _ = run("stty -g")
        for case, command, _ in CASES:
            if case == "suspend":
                output, stopped_status = run(command.splitlines()[0], response(case))
                assert re.search(rb"stopped|suspended", output, re.I), output
                resumed, status = run("fg", response("resume"))
                found[case] = output + resumed + f"Stopped job status {stopped_status}\r\n".encode(), status
            else:
                found[case] = run("; ".join(command.splitlines()), response(case))
            current, _ = run("stty -g")
            assert current == mode, (case, mode, current)
        if lean:
            assert run(shlex.quote(str(lean)) + " off")[1] == 0
            found["off"] = run("bun test ./tests/pass.test.ts")
        os.write(fd, b"exit\n")
        completed, status = 0, 0
        deadline = time.monotonic() + 10
        while not completed and time.monotonic() < deadline:
            if select.select([fd], [], [], 0.1)[0]:
                try:
                    os.read(fd, 65536)
                except OSError as error:
                    if error.errno != errno.EIO:
                        raise
            completed, status = os.waitpid(pid, os.WNOHANG)
        assert completed == pid and os.waitstatus_to_exitcode(status) == 0
        pid = 0
        return found, identity
    finally:
        os.close(fd)
        if pid:
            deadline = time.monotonic() + 5
            while time.monotonic() < deadline:
                if os.waitpid(pid, os.WNOHANG)[0]:
                    break
                time.sleep(0.05)
            else:
                os.kill(pid, signal.SIGKILL)
                os.waitpid(pid, 0)


def compact_report(case, native):
    if not native.endswith(b"\r\n"):
        return native
    if case == "install":
        progress = "  🔒 Saving lockfile... \x1b[26D\x1b[0K\r\n".encode()
        return b"".join(row + b"\r\n" for row in native.split(b"\r\n")[:-1]
                        if row and row + b"\r\n" != progress)
    if case == "build":
        alignment = rb"(?m)^  (\x1b\[34m[^\r\n]+?\x1b\[0m) {2,}([0-9.]+ (?:bytes|KB|MB|GB))  "
        return re.sub(alignment, rb"\1 \2 ", native.replace(b"\r\n\r\n", b"\r\n"))
    return re.sub(rb"(?m)^(\x1b\[0m\x1b\[32m\xe2\x9c\x93\x1b\[0m)\x1b\[0m(?=\x1b\[1m)",
                  rb"\1", native)


def compare(before, after, native_root, active_root, cases, require_filter=False):
    assert set(before) | {"off"} == set(after)
    if "pipeline-status" in before:
        assert before["pipeline-status"][1] == 0
        assert after["pipeline-status"] == before["pipeline-status"], (before["pipeline-status"], after["pipeline-status"])
    # Bun may omit sub-centisecond timings. Normalize only elapsed fields;
    # the fixed native capture tests check that projection preserves timing text.
    timing = rb" (?:\x1b\[0m\x1b\[2m)?\[(?:\x1b\[1m)?[0-9.]+(?:ms|s)(?:\x1b\[0m\x1b\[2m)?\](?:\x1b\[0m){0,2}"
    def canonical(out, root, case):
        out = out.replace(os.fsencode(root), b"<workspace>")
        if case in {"test", "compound", "separate-pipes", "log", "terminal-order", "test-fail", "input", "typeahead", "modes", "foreground", "resize", "user-signal", "suspend", "reopen", "late", "off"}:
            out = re.sub(timing, b"", out)
            out = re.sub(rb"[ \t]+(?=\r\n)", b"", out)
        if case == "killed":
            out = re.sub(rb"[0-9]+(?= +Killed)", b"<pid>", out)
            out = re.sub(rb"(?<=line )[0-9]+", b"<line>", out)
            out = re.sub(rb"(?<=LEAN_PTY_KILL>)[0-9]+", b"<bun-pid>", out)
        return TIME.sub(b"<time>", out)
    reductions = {}
    for case, _, code in cases:
        first, first_status = before[case]
        actual, status = after[case]
        assert status == first_status == code, (case, code, first_status, status, actual)
        ref = canonical(first, native_root, case)
        obs = canonical(actual, active_root, case)
        if case == "separate-pipes":
            assert len(obs) < len(ref), (case, first, actual)
            ref = ref.replace(b"(pass) ", b"+ ")
        if case in {"install", "build", "test"}:
            assert b"\x1b[" in actual, (case, actual)
            if require_filter:
                expected = compact_report(case, ref)
                assert len(expected) < len(ref), (case, "native report has no expected reduction", ref)
                assert obs in {ref, expected}, (case, "terminal report changed beyond the expected formatting", obs, expected)
                reductions[case] = len(ref) - len(obs)
                continue
        if case == "late" and require_filter:
            assert obs in {ref, compact_report("test", ref)}, (case, actual, first)
            continue
        assert obs == ref, (case, actual, first)
    assert b"UNKNOWN-FIRSTDIRECT-SECOND\r\n\r\n" in after["terminal-order"][0]
    assert after["late-check"][0] == b"Foreground returned\r\ndelayed-output\r\n"
    assert after["off"][1] == 0
    assert canonical(after["off"][0], active_root, "off") == canonical(before["test"][0], native_root, "off")
    return reductions

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lean", type=pathlib.Path)
    parser.add_argument("bun", type=pathlib.Path)
    parser.add_argument("--shell", choices=("bash", "zsh"), default="bash")
    parser.add_argument("--require-filter", action="store_true",
                        help="Require smaller foreground reports for all three direct Bun commands")
    options = parser.parse_args()
    lean, bun = options.lean, options.bun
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
        startup = ".zprofile" if options.shell == "zsh" else ".profile"
        (home / startup).write_text("export PATH=" + shlex.quote(path) + "\n")
        env = dict(os.environ, HOME=str(home), XDG_CONFIG_HOME=str(root / "config"),
                   PATH=path, SHELL="/bin/" + options.shell, TERM="xterm-256color", LC_ALL="C",
                   BUN_INSTALL_CACHE_DIR=str(root / "cache"))
        for key in ("BASH_ENV", "ENV", "ZDOTDIR", "NO_COLOR", "FORCE_COLOR", "GITHUB_ACTIONS", "NODE_OPTIONS"):
            env.pop(key, None)
        native, active = root / "native-work", root / "active-work"
        fixture(native)
        fixture(active)
        def session(mode, directory):
            return ("cd " + shlex.quote(str(directory)) + '\nstty rows 37 cols 120\n'
                    + 'export LEAN_PROOF_TTY="$(tty)"\n'
                    + 'lean_expected_tty="$(stty -g)"\n'
                    + "\n".join(frame(f"{mode}-{case}", cmd) for case, cmd, _ in CASES))

        work = {"native": native, "active": active}
        if options.require_filter:
            if options.shell == "zsh":
                # The test shell has no completion setup and must never answer compinit prompts.
                (home / ".zshenv").write_text("skip_global_compinit=1\n")
                (home / ".zshrc").write_text("unsetopt zle\nstty -echo\nPS1=$'\\036LEAN_PROMPT %? '$$$'\\n''$'\n")
            else:
                (home / ".profile").open("a").write(
                    "set +o emacs\nset +o vi\nstty -echo\nPS1=$'\\036LEAN_PROMPT '"
                    "'$? $$'$'\\n''$'\n")
            results, identities = {}, {}
            for mode, directory in work.items():
                results[mode], identities[mode] = interactive(env, directory, lean if mode == "active" else None)
        else:
            command = shlex.quote(str(lean))
            managed = shlex.quote(str(root / "config/hugr-lean/global/bin"))
            script = (f'test "$(command -v bun)" = {shlex.quote(str(bin_dir / "bun"))} || exit 95\n'
                      + session("native", native)
                      + f'\ntest "$({command} on)" = on || exit 94\nexport PATH={managed}:"$PATH"\n'
                      + f'test "$(command -v bun)" = {managed}/bun || exit 95\n'
                      + session("active", active)
                      + f'\ntest "$({command} off)" = off || exit 94\n'
                      + frame("active-off", "bun test ./tests/pass.test.ts"))
            reports, identities = capture(env, root, work, script)
            results = {mode: {name.removeprefix(mode + "-"): report for name, report in reports.items()
                              if name.startswith(mode + "-")} for mode in work}
        for mode in work:
            bun_pid, shell_job = identities[mode]
            assert bun_pid == shell_job, (mode, "Bun did not own the shell-visible PID", bun_pid, shell_job)
            assert not (work[mode] / "escaped-artifact").exists(), mode
        reductions = compare(results["native"], results["active"], native, active, CASES, options.require_filter)
        for file in ("bun.lock", "node_modules/local-a/index.ts", "dist/main.js", "dist/short.js"):
            assert (native / file).read_bytes() == (active / file).read_bytes(), file
        print("One activation in a single foreground PTY verified native artifacts, terminal descriptors, output order, one resize signal, shell-visible Bun PID, SIGKILL, other signals and reduction on separate pipes")
        if options.require_filter:
            missing = [case for case, reduction in reductions.items() if reduction == 0]
            assert not missing, "No foreground terminal reduction: " + ", ".join(missing)
            print("Foreground report bytes saved after normalizing timings:", reductions)

if __name__ == "__main__":
    main()
