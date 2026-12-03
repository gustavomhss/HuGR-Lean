"""Compare actual npm foreground package scripts with the installed Lean activation."""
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
helper = pathlib.Path(__file__).with_name("bun-run-terminal-smoke.py")
spec = importlib.util.spec_from_file_location("bun_script_test", helper)
bun_test = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bun_test)

terminal = bun_test.terminal
SUCCESS = [
    ("typecheck", "tsc -b --verbose", "typecheck"),
    ("typecheck-native", "tsgo -b preview --verbose", "typecheck:native"),
    ("build", "bun build ./main.ts ./short.ts --outdir dist", "build"),
    ("test", "bun test ./pass.test.ts", "test"),
]
PASSTHROUGH = [
    ("resolve", "npm run resolve"),
    ("ordinary-check", "npm run check"),
    ("compound", "npm run compound"),
    ("pre-hook", "npm run pre-hook"),
    ("post-hook", "npm run post-hook"),
    ("pre-fail", "npm run blocked"),
    ("post-fail", "npm run posterror"),
    ("extra-args", "npm run test -- --timeout 4000"),
    ("silent", "npm_config_loglevel=silent npm run test"),
    ("parent-manifest", "(cd child && npm run parentcase)"),
    ("workspace", "npm --workspace @scope/child-proof run build"),
    ("workspace-env", "npm_config_workspace=@scope/child-proof npm run build"),
    ("redirected", "npm run build > forwarded.stdout 2> forwarded.stderr"),
    ("unknown-log", "npm run with-logs"),
    ("test-fail", "npm run bad-test"),
    ("build-fail", "npm run bad-build"),
    ("typecheck-fail", "cp broken.txt lib/index.ts; npm run typecheck"),
]
SPINNER = re.compile(rb"(?:[|/\\-]?\x1b\[1G\x1b\[0K)+")
PACKAGE_ID = "@scope/npm-proof@1.2.3"
CAPTURES = pathlib.Path(__file__).resolve().parents[1] / "fixtures/bun-terminal/captures.json"


def write(path, value):
    path.write_text(value, encoding="utf-8")


def fixture(work, native_bin):
    bun_test.fixture(work, native_bin)
    manifest = json.loads((work / "package.json").read_text(encoding="utf-8"))
    manifest.update(name="@scope/npm-proof", version="1.2.3", workspaces=["packages/*"])
    manifest["scripts"].update({
        "preblocked": "node -e 'process.exit(19)'",
        "blocked": "bun test ./blocked.test.ts",
        "posterror": "bun test ./pass.test.ts",
        "postposterror": "node -e 'process.exit(18)'",
    })
    write(work / "package.json", json.dumps(manifest))
    write(work / "blocked.test.ts", 'import {test} from "bun:test";\ntest("pre hook",()=>Bun.write("ran-blocked","bad"));\n')
    ws = work / "packages" / "child"
    ws.mkdir(parents=True)
    write(ws / "package.json", json.dumps({"name": "@scope/child-proof", "version": "1.2.3",
                                          "scripts": {"build": "bun build ./main.ts --outdir dist"}}))
    write(ws / "main.ts", 'console.log("workspace fixture");\n')


def normalize(output, root):
    return bun_test.normalize(SPINNER.sub(b"", output), root)


def check_success(key, command, script, native, active):
    header = f"\r\n> {PACKAGE_ID} {script}\r\n> {command}\r\n\r\n".encode()
    body = SPINNER.sub(b"", native)
    result = SPINNER.sub(b"", active)
    assert body.startswith(header) and result.startswith(header), (key, native, active)
    bun_test.assert_reduced_report(key, body[len(header):], result[len(header):])


def replay_fixture(work):
    work.mkdir()
    capture = next(case for case in json.loads(CAPTURES.read_text(encoding="utf-8")) if case["name"] == "build")
    command = capture["command"]
    manifest = {"name": "@scope/npm-proof", "version": "1.2.3", "scripts": {"build": command}}
    write(work / "package.json", json.dumps(manifest))
    fake = work / "npm"
    write(fake, '#!/bin/sh\n[ -t 0 ] && [ -t 1 ] && [ -t 2 ] || exit 99\n'
          'if [ -n "$REPLAY_FILE" ]; then exec cat "$REPLAY_FILE"; fi\n'
          'cat header.out; sleep 1; exec cat report.out\n')
    fake.chmod(0o700)
    clear = "\x1b[1G\x1b[0K"
    header = f"{clear}|{clear}\n> {PACKAGE_ID} build\n> {command}\n\n{clear}"
    native = header + capture["output"].replace("\r\n", "\n") + "\\" + clear
    expected = header + capture["expected"].replace("\r\n", "\n") + "\\" + clear
    write(work / "header.out", header)
    write(work / "report.out", native[len(header):])
    interleaved = native.replace("\n  ", "\n" + clear + "  ", 1)
    assert interleaved != native
    write(work / "interleaved.out", interleaved)
    return tuple(value.replace("\n", "\r\n").encode() for value in (native, expected, interleaved))


def script_cases(root, work, mode):
    foreign = root / f"{mode}-foreign"
    fallback = root / f"{mode}-fallback"
    shell = work / "custom-shell.sh"
    body = ["cd " + shlex.quote(str(work)) + " || exit 93"]
    for key, _, script in SUCCESS:
        body.append(terminal.frame(f"{mode}-{key}", "npm run " + script))
    for key, cmd in PASSTHROUGH:
        body.append(terminal.frame(f"{mode}-{key}", cmd))
    body.append(terminal.frame(f"{mode}-prefix-env",
        "npm_config_prefix=" + shlex.quote(str(foreign)) + " npm run build"))
    body.append(terminal.frame(f"{mode}-prefix-cli", "npm --prefix " + shlex.quote(str(foreign)) + " run typecheck"))
    body.append(terminal.frame(f"{mode}-configured-shell",
        "printf '%s\\n' " + shlex.quote("script-shell=" + str(shell)) + " > .npmrc\n"
        "npm run build\nresult=$?\nrm .npmrc\n(exit \"$result\")"))
    body.append(terminal.frame(f"{mode}-interpolated-config",
        "printf '%s\\n' " + shlex.quote("${OPTION}=" + str(shell)) + " > .npmrc\n"
        "OPTION=script-shell npm run build\nresult=$?\nrm .npmrc\n(exit \"$result\")"))
    body.append(terminal.frame(f"{mode}-ancestor-config",
        "printf '%s\\n' " + shlex.quote("script-shell=" + str(shell)) + " > .npmrc\n"
        "(cd packages/child && npm run build)\nresult=$?\nrm .npmrc\n(exit \"$result\")"))
    body.append("cd " + shlex.quote(str(fallback)) + " || exit 94")
    body.append(terminal.frame(f"{mode}-fallback", "npm run compiler"))
    return body


def main():
    lean, npm, bun, native_bin = [pathlib.Path(value) for value in sys.argv[1:5]]
    shell = sys.argv[5] if len(sys.argv) > 5 else "/bin/bash"
    assert all(p.is_absolute() for p in (lean, npm, bun, native_bin))
    node_bin = pathlib.Path(shutil.which("node")).parent
    with tempfile.TemporaryDirectory(prefix="lean-npm-run-tty-") as directory:
        root = pathlib.Path(directory).resolve()
        home, bin_dir, config = root / "home", root / "native-bin", root / "config"
        home.mkdir()
        bin_dir.mkdir()
        (bin_dir / "npm").symlink_to(npm)
        (bin_dir / "bun").symlink_to(bun)
        managed = config / "hugr-lean/global/bin"
        original_path = f"{bin_dir}:{native_bin}:{node_bin}:/usr/bin:/bin"
        env = dict(os.environ, HOME=str(home), ZDOTDIR=str(home), XDG_CONFIG_HOME=str(config), PATH=original_path,
                   SHELL=shell, TERM="xterm-256color", LC_ALL="C", TZ="UTC")
        for key in list(env):
            if key.lower().startswith("npm_") or key in ("BASH_ENV", "ENV", "NO_COLOR", "FORCE_COLOR", "GITHUB_ACTIONS",
                                                         "NODE_OPTIONS", "BUN_OPTIONS", "HUGR_LEAN_BUN_ACTIVE"):
                env.pop(key, None)
        global_config = root / "global.npmrc"
        write(global_config, "")
        env.update(NPM_CONFIG_USERCONFIG="/dev/null", NPM_CONFIG_GLOBALCONFIG=str(global_config), NPM_CONFIG_UPDATE_NOTIFIER="false")
        write(home / ".profile", "export PATH=" + shlex.quote(original_path) + "\n")
        assert subprocess.check_output([lean, "on"], env=env) == b"on\n"
        assert subprocess.check_output([lean, "off"], env=env) == b"off\n"
        npm_version = subprocess.check_output([npm, "--version"], env=env, text=True).strip()
        assert npm_version in ("10.9.2", "11.21.3"), npm_version
        lean_command = shlex.quote(str(lean))
        body = [f'test "$(command -v npm)" = {shlex.quote(str(managed / "npm"))} || exit 91']
        replay = root / "replay"
        native_replay, compact_replay, interleaved_replay = replay_fixture(replay)
        replay_path = shlex.quote(f"{managed}:{replay}:{original_path}")
        native_path = shlex.quote(f"{managed}:{original_path}")
        for mode in ("native", "active"):
            work = root / mode
            fixture(work, native_bin)
            foreign = root / f"{mode}-foreign"
            fixture(foreign, native_bin)
            write(foreign / "lib/index.ts", "export const n: number = 900;\n")
            fallback = root / f"{mode}-fallback"
            bun_test.nested_fixture(fallback)
            shell_hook = work / "custom-shell.sh"
            write(shell_hook, "#!/bin/sh\nprintf 'custom shell\\n' >> custom-shell.runs\nexec /bin/sh \"$@\"\n")
            shell_hook.chmod(0o700)
            if mode == "active":
                body.append(f'test "$({lean_command} on)" = on || exit 92')
            body.extend([f"export PATH={replay_path}", f"cd {shlex.quote(str(replay))} || exit 96",
                         terminal.frame(f"{mode}-replay", "npm run build"),
                         terminal.frame(f"{mode}-interleaved", "REPLAY_FILE=interleaved.out npm run build"),
                         f"export PATH={native_path}"])
            body.extend(script_cases(root, work, mode))
        body += [f'test "$({lean_command} off)" = off || exit 95', "cd " + shlex.quote(str(root / "active")),
                 terminal.frame("off", "npm run build")]
        observed = terminal.capture(shell, env, "\n".join(body))
        negatives = [key for key, _ in PASSTHROUGH] + ["prefix-env", "prefix-cli", "configured-shell",
                                                     "interpolated-config", "ancestor-config", "fallback"]
        assert len(observed) == 2 * (len(SUCCESS) + len(negatives) + 2) + 1, observed.keys()
        assert observed["native-replay"] == (native_replay, 0)
        assert observed["active-replay"] == (compact_replay, 0)
        assert observed["native-interleaved"] == observed["active-interleaved"] == (interleaved_replay, 0)
        for key, command, script in SUCCESS:
            native, code = observed["native-" + key]
            active, active_code = observed["active-" + key]
            assert code == active_code == 0, (key, code, active_code, native, active)
            check_success(key, command, script, native, active)
        for key in negatives:
            native, code = observed["native-" + key]
            active, active_code = observed["active-" + key]
            assert code == active_code, (key, native, active)
            assert normalize(native, root / "native") == normalize(active, root / "active"), (key, native, active)
            if key == "resolve":
                assert b"/node_modules/.bin/tsc" in active and b"/node_modules/.bin/tsgo" in active
            if key == "fallback":
                assert code == 0 and os.fsencode(managed / "tsc") in active and b"compiler-sentinel" in active
            if key == "typecheck-fail":
                assert code > 0 and b"TS2322" in active
            if key in ("test-fail", "build-fail"):
                assert code > 0 and b"error" in active.lower()
            if key == "pre-fail":
                assert code == 19 and b"> blocked\r\n" not in active
            if key == "post-fail":
                assert code == 18 and b"1 pass" in active and b"postposterror" in active
        for relative in bun_test.PATHS + ["packages/child/dist/main.js", "tsc.runs", "tsgo.runs", "bun-test.runs",
                                         "custom-shell.runs", "forwarded.stdout", "forwarded.stderr"]:
            native = (root / "native" / relative).read_bytes()
            active = (root / "active" / relative).read_bytes()
            if relative.startswith("forwarded."):
                assert normalize(native, root / "native") == normalize(active, root / "active"), relative
            else:
                assert active == native, relative
        assert (root / "active/tsc.runs").read_bytes() == b"invoked\n" * 3
        assert (root / "active/tsgo.runs").read_bytes() == b"invoked\n"
        assert (root / "active/custom-shell.runs").read_bytes() == b"custom shell\n" * 2
        assert (root / "active/packages/child/custom-shell.runs").read_bytes() == b"custom shell\n"
        assert not (root / "active/ran-blocked").exists()
        assert b"900" in (root / "active-foreign/lib/dist/index.js").read_bytes()
        off, off_code = observed["off"]
        assert off_code == 0 and normalize(off, root / "active") == normalize(observed["native-build"][0], root / "native")
        print(f"npm {npm_version} {shell}: one activation reduced local compiler, build and test scripts. Artifacts and failure output matched.")


if __name__ == "__main__":
    main()
