"""Run real package scripts under one installed activation in a foreground login terminal."""
import importlib.util
import json
import os
import pathlib
import re
import shlex
import shutil
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
helper = pathlib.Path(__file__).with_name("typescript-terminal-smoke.py")
spec = importlib.util.spec_from_file_location("terminal_smoke", helper)
terminal = importlib.util.module_from_spec(spec)
spec.loader.exec_module(terminal)

TIME = re.compile(rb"( in |\[|\x1b\[1m)[0-9]+(?:\.[0-9]+)?(?:ms|s)\b")
TEST_TIMING = re.compile(rb" (?:\x1b\[0m\x1b\[2m)?\[(?:\x1b\[1m)?[0-9.]+(?:ms|s)(?:\x1b\[0m\x1b\[2m)?\](?:\x1b\[0m){0,2}")
PATHS = ["dist/main.js", "dist/short.js", "lib/dist/index.js", "lib/dist/index.d.ts",
         "preview/lib/dist/index.js", "preview/lib/dist/index.d.ts"]
SUCCESS = [
    ("typecheck", "bun run typecheck"),
    ("typecheck-native", "bun run typecheck:native"),
    ("build", "bun run build"),
    ("test", "bun run test"),
]
PASSTHROUGH = [
    ("resolve", "bun run resolve"),
    ("ordinary-check", "bun run check"),
    ("compound", "bun run compound"),
    ("custom-agent", "npm_config_user_agent=custom/1 npm_execpath=/custom/bun npm_package_json= bun run compound"),
    ("pre-hook", "bun run pre-hook"),
    ("post-hook", "bun run post-hook"),
    ("extra-args", "bun run test --timeout 4000"),
    ("with-options", "BUN_OPTIONS=--silent bun run test"),
    ("parent-manifest", "(cd child && bun run parentcase)"),
    ("file-fallback", "bun run ./main.ts"),
    ("bin-fallback", "bun run script-binary"),
    ("redirected", "bun run build > forwarded.stdout 2> forwarded.stderr"),
    ("unknown-log", "bun run with-logs"),
    ("test-fail", "bun run bad-test"),
    ("build-fail", "bun run bad-build"),
    ("typecheck-fail", "cp broken.txt lib/index.ts; bun run typecheck"),
]


def write(path, content):
    path.write_text(content, encoding="utf-8")


def fixture(work, native_bin):
    terminal.fixture(work)
    terminal.fixture(work / "preview")
    (work / "child").mkdir()
    tools = work / "node_modules/.bin"
    tools.mkdir(parents=True)
    for tool in ("tsc", "tsgo"):
        binary = tools / tool
        write(binary, '#!/bin/sh\n[ -z "${HUGR_LEAN_BUN_ACTIVE+x}" ] || exit 97\n' +
              "printf 'invoked\\n' >> " + tool + ".runs\nexec " +
              shlex.quote(str(native_bin / tool)) + ' "$@"\n')
        binary.chmod(0o700)
    binary = tools / "script-binary"
    write(binary, "#!/bin/sh\nprintf 'local binary fallback\\n'\n")
    binary.chmod(0o700)
    write(work / "main.ts", 'console.log("bundle");\n')
    write(work / "short.ts", "console.log(1);\n")
    write(work / "broken.ts", 'import "./missing-module";\n')
    write(work / "pass.test.ts",
          'import {appendFileSync} from "node:fs"; import {expect,test} from "bun:test";\n'
          'test("passing script",()=>{appendFileSync("bun-test.runs","invoked\\n");expect(1).toBe(1);});\n')
    write(work / "fail.test.ts", 'import {expect,test} from "bun:test";\n'
          'test("failing script",()=>expect(1).toBe(2));\n')
    write(work / "log.test.ts", 'import {expect,test} from "bun:test";\n'
          'test("logs",()=>{console.log("user stdout");console.error("user stderr");expect(1).toBe(1);});\n')
    write(work / "package.json", json.dumps({"name": "bun-run-proof", "scripts": {
        "typecheck": "tsc -b --verbose",
        "typecheck:native": "tsgo -b preview --verbose",
        "build": "bun build ./main.ts ./short.ts --outdir dist",
        "test": "bun test ./pass.test.ts",
        "resolve": "command -v tsc && command -v tsgo",
        "check": "tsc -p lib --noEmit",
        "compound": "bun test ./pass.test.ts && echo compound-sentinel",
        "prepre-hook": "echo before-hook",
        "pre-hook": "bun test ./pass.test.ts",
        "post-hook": "bun test ./pass.test.ts",
        "postpost-hook": "echo after-hook",
        "parentcase": "bun test ./pass.test.ts",
        "with-logs": "bun test ./log.test.ts",
        "bad-test": "bun test ./fail.test.ts",
        "bad-build": "bun build ./broken.ts --outdir dist",
    }}))


def nested_fixture(work):
    terminal.fixture(work)
    write(work / "package.json", json.dumps({"scripts": {
        "compiler": "command -v tsc && tsc -b --verbose && echo compiler-sentinel",
    }}))


def elapsed(output):
    # Bun can omit or highlight the per-test time depending on its value.
    # The fixed terminal captures verify that Lean retains the original field.
    return TIME.sub(rb"\g<1>0ms", TEST_TIMING.sub(b"", output))


def normalize(output, root):
    return elapsed(terminal.canonical_clock(terminal.canonical(output, root)))


def positive(key, reference, result):
    head, sep, report = reference.partition(b"\n")
    observed_head, observed_sep, observed = result.partition(b"\n")
    assert sep and observed_sep and head == observed_head, (key, reference, result)
    assert b"$" in head and b"\x1b[" in head, (key, head)
    assert_reduced_report(key, report, observed)


def assert_reduced_report(key, report, observed):
    if key.startswith("typecheck"):
        terminal.assert_compacted(report, observed, key)
    elif key == "build":
        expected = report.replace(b"\r\n\r\n", b"\r\n")
        expected = re.sub(rb"^  (\x1b\[34m[^\x1b]+\x1b\[0m) +([0-9.]+ \S+)  ",
                          rb"\1 \2 ", expected, flags=re.M)
        assert elapsed(observed) == elapsed(expected), (key, observed, expected)
    else:
        expected = report.replace("✓\x1b[0m\x1b[0m\x1b[1m".encode(), "✓\x1b[0m\x1b[1m".encode())
        assert elapsed(observed) == elapsed(expected), (key, observed, expected)
    if key in ("test", "build"):
        assert len(elapsed(observed)) < len(elapsed(report)), key


def main():
    lean, bun, native_bin = [pathlib.Path(value) for value in sys.argv[1:4]]
    shell = sys.argv[4] if len(sys.argv) > 4 else "/bin/bash"
    assert all(p.is_absolute() for p in (lean, bun, native_bin))
    node_bin = pathlib.Path(shutil.which("node")).parent
    with tempfile.TemporaryDirectory(prefix="lean-bun-run-tty-") as directory:
        root = pathlib.Path(directory).resolve()
        home, bin_dir, config = root / "home", root / "native-bin", root / "config"
        home.mkdir()
        bin_dir.mkdir()
        (bin_dir / "bun").symlink_to(bun)
        managed = config / "hugr-lean/global/bin"
        original_path = f"{bin_dir}:{native_bin}:{node_bin}:/usr/bin:/bin"
        env = dict(os.environ, HOME=str(home), ZDOTDIR=str(home), XDG_CONFIG_HOME=str(config),
                   PATH=original_path, SHELL=shell, TERM="xterm-256color", LC_ALL="C", TZ="UTC")
        for key in ("BASH_ENV", "ENV", "NO_COLOR", "FORCE_COLOR", "GITHUB_ACTIONS", "NODE_OPTIONS", "HUGR_LEAN_BUN_ACTIVE",
                    "BUN_OPTIONS", "npm_config_user_agent", "npm_lifecycle_event", "npm_package_json", "npm_lifecycle_script"):
            env.pop(key, None)
        write(home / ".profile", "export PATH=" + shlex.quote(original_path) + "\n")
        assert subprocess.check_output([lean, "on"], env=env) == b"on\n"
        assert subprocess.check_output([lean, "off"], env=env) == b"off\n"
        lean_command = shlex.quote(str(lean))
        body = [f'test "$(command -v bun)" = {shlex.quote(str(managed / "bun"))} || exit 91']
        for mode in ("native", "active"):
            work = root / mode
            fixture(work, native_bin)
            fallback = root / f"{mode}-fallback"
            nested_fixture(fallback)
            if mode == "active":
                body.append(f'test "$({lean_command} on)" = on || exit 92')
            body.append("cd " + shlex.quote(str(work)) + " || exit 93")
            body.extend(terminal.frame(f"{mode}-{key}", cmd) for key, cmd in SUCCESS + PASSTHROUGH)
            body.append("cd " + shlex.quote(str(fallback)) + " || exit 94")
            body.append(terminal.frame(f"{mode}-fallback", "bun run compiler"))
        body += [f'test "$({lean_command} off)" = off || exit 95', "cd " + shlex.quote(str(root / "active")),
                 terminal.frame("off", "bun run build")]
        observed = terminal.capture(shell, env, "\n".join(body))
        assert len(observed) == 2 * (len(SUCCESS) + len(PASSTHROUGH) + 1) + 1, observed.keys()
        for key, _ in SUCCESS + PASSTHROUGH + [("fallback", "")]:
            native, code = observed["native-" + key]
            active, active_code = observed["active-" + key]
            assert active_code == code, (key, code, active_code)
            if key in dict(SUCCESS):
                assert code == 0
                positive(key, native, active)
            else:
                assert normalize(native, root / "native") == normalize(active, root / "active"), (key, native, active)
                if key == "resolve":
                    assert b"/node_modules/.bin/tsc" in active and b"/node_modules/.bin/tsgo" in active
                if key == "fallback":
                    assert code == 0 and os.fsencode(managed / "tsc") in active and b"compiler-sentinel" in active, active
                if key == "typecheck-fail":
                    assert code > 0 and b"TS2322" in active
                if key in ("test-fail", "build-fail"):
                    assert code > 0 and b"error" in active.lower()
        for relative in PATHS + ["tsc.runs", "tsgo.runs", "bun-test.runs", "forwarded.stdout", "forwarded.stderr"]:
            native = (root / "native" / relative).read_bytes()
            active = (root / "active" / relative).read_bytes()
            if relative.startswith("forwarded."):
                assert normalize(native, root / "native") == normalize(active, root / "active"), relative
            else:
                assert active == native, relative
        assert (root / "active/tsc.runs").read_bytes() == b"invoked\n" * 3
        assert (root / "active/tsgo.runs").read_bytes() == b"invoked\n"
        off, off_code = observed["off"]
        assert off_code == 0 and normalize(off, root / "active") == normalize(observed["native-build"][0], root / "native")
        print(f"{shell}: one activation reduced local tsc, tsgo, build and test scripts. Native failures, hooks, fallback, logs and files matched.")


if __name__ == "__main__":
    main()
