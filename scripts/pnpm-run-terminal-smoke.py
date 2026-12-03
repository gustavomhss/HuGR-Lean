"""Compare native and activated pnpm workspace scripts through a real terminal."""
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
spec = importlib.util.spec_from_file_location("bun_run", pathlib.Path(__file__).with_name("bun-run-terminal-smoke.py"))
bun_run = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bun_run)
terminal, write = bun_run.terminal, bun_run.write
BANNER = re.compile(rb"^(?:\r\n> [^\r\n]+\r\n> [^\r\n]+\r\n\r\n|(?:\x1b\[2m)?\$ [^\r\n]+\r\n)")
SUCCESS = dict(bun_run.SUCCESS)


def fixture(work, native_bin):
    shell = work / "script-shell"
    bun_run.fixture(work, native_bin)
    write(shell, '#!/bin/sh\nprintf "alternate shell\\n" >> shell.runs\nexec /bin/sh "$@"\n')
    shell.chmod(0o700)
    write(work / "pnpm-workspace.yaml", 'packages:\n  - "projects/*"\nenablePrePostScripts: true\n')
    for name, package in [("workspace", work), ("east", work / "projects/east space"), ("west", work / "projects/west")]:
        if package != work:
            bun_run.fixture(package, native_bin)
        manifest = package / "package.json"
        data = json.loads(manifest.read_text())
        data.update(name=f"@scope/{name}", version="1.0.0")
        data["scripts"].update({
            "scan": "tsc -b --verbose",
            "postpost-hook": "echo after-hook; exit 8",
            "prebefore-failure": "echo before-hook; exit 7",
            "before-failure": "bun test ./pass.test.ts",
        })
        write(manifest, json.dumps(data))
        tsc = package / "node_modules/.bin/tsc"
        write(tsc, tsc.read_text().replace("invoked", name))
    return shell


def compare(key, reference, active, native_work, active_work):
    native_output, code = reference
    output, actual_code = active
    assert code == actual_code, (key, code, actual_code)
    if key in SUCCESS or key in ("member", "fallback", "root"):
        native_text = terminal.canonical(native_output, native_work)
        active_text = terminal.canonical(output, active_work)
        assert code == 0, (key, output)
        banner, observed = BANNER.match(native_text), BANNER.match(active_text)
        assert banner and observed and banner[0] == observed[0], (key, native_text, active_text)
        bun_run.assert_reduced_report(key if key in SUCCESS else "typecheck", native_text[banner.end():],
                                      active_text[observed.end():])
    else:
        assert bun_run.normalize(native_output, native_work) == bun_run.normalize(output, active_work), (key, native_output, output)
        if key in ("pre", "post", "compile-fail", "test-fail"):
            assert code > 0, (key, code, output)
        for marker in {"pre": b"before-hook", "post": b"after-hook", "compile-fail": b"TS2322",
                       "test-fail": b"failing script", "unknown": b"user stderr"}.get(key, b"").split():
            assert marker in output, (key, output)


def main():
    lean, pnpm, bun, native_bin = [pathlib.Path(value).absolute() for value in sys.argv[1:5]]
    shell = sys.argv[5] if len(sys.argv) > 5 else "/bin/bash"
    with tempfile.TemporaryDirectory(prefix="lean-pnpm-tty-") as directory:
        root = pathlib.Path(directory).resolve()
        home, native_tools, config = root / "home", root / "native-bin", root / "config"
        home.mkdir()
        native_tools.mkdir()
        (native_tools / "pnpm").symlink_to(pnpm)
        (native_tools / "bun").symlink_to(bun)
        node_bin = pathlib.Path(shutil.which("node")).parent
        search_path = f"{native_tools}:{native_bin}:{node_bin}:/usr/bin:/bin"
        env = {key: value for key, value in os.environ.items() if not re.match(r"(?:npm|pnpm)_config_", key, re.I)}
        for key in ("BASH_ENV", "ENV", "NO_COLOR", "FORCE_COLOR", "GITHUB_ACTIONS", "NODE_OPTIONS", "PREFIX", "DESTDIR",
                    "BUN_OPTIONS", "PNPM_HOME_DIR", "HUGR_LEAN_BUN_ACTIVE", "npm_lifecycle_event",
                    "npm_lifecycle_script", "npm_package_json"):
            env.pop(key, None)
        env.update(HOME=str(home), ZDOTDIR=str(home), XDG_CONFIG_HOME=str(config), PATH=search_path,
                   SHELL=shell, TERM="xterm-256color", LC_ALL="C", TZ="UTC")
        write(home / ".profile", "export PATH=" + shlex.quote(search_path) + "\n")
        assert subprocess.check_output([lean, "on"], env=env) == b"on\n"
        assert subprocess.check_output([lean, "off"], env=env) == b"off\n"
        lean_cmd = shlex.quote(str(lean))
        shim = shlex.quote(str(config / "hugr-lean/global/bin/pnpm"))
        body = [f'test "$(command -v pnpm)" = {shim} || exit 91']
        commands = {key: cmd.replace("bun run", "pnpm run", 1) for key, cmd in SUCCESS.items()}
        for mode in ("native", "active"):
            work = root / mode
            script_shell = fixture(work, native_bin)
            if mode == "active":
                body.append(f'test "$({lean_cmd} on)" = on || exit 92')
            body.append(f"cd {shlex.quote(str(work))} || exit 93")
            scenarios = {
                "root": "pnpm run typecheck",
                **{key: f"(cd 'projects/east space' && {cmd})" for key, cmd in commands.items()},
                "member": "(cd projects/west && pnpm run typecheck)",
                "fallback": "(cd 'projects/east space' && mv node_modules/.bin/tsc tsc.saved && pnpm run scan)",
                "filter": "pnpm --filter @scope/east run scan",
                "recursive": "pnpm -r --workspace-concurrency=1 run scan",
                "dir": "pnpm --dir 'projects/east space' run scan",
                "pre": "(cd 'projects/east space' && pnpm run before-failure)",
                "post": "(cd 'projects/east space' && pnpm run post-hook)",
                "unknown": "(cd 'projects/east space' && pnpm run with-logs)",
                "test-fail": "(cd 'projects/east space' && pnpm run bad-test)",
                "compile-fail": "(cd 'projects/east space' && cp broken.txt lib/index.ts && pnpm run typecheck)",
                "shell": (f"""printf '%s\\n' 'scriptShell: "{script_shell}"' >> pnpm-workspace.yaml; """
                          "pnpm run scan"),
            }
            body.extend(terminal.frame(f"{mode}-{key}", command) for key, command in scenarios.items())
        body += [f'test "$({lean_cmd} off)" = off || exit 94', terminal.frame("off", "pnpm run scan")]
        observed = terminal.capture(shell, env, "\n".join(body))
        assert len(observed) == len(scenarios) * 2 + 1, observed.keys()
        for key in scenarios:
            compare(key, observed[f"native-{key}"], observed[f"active-{key}"], root / "native", root / "active")
        east = pathlib.Path("projects/east space")
        paths = [east / path for path in bun_run.PATHS + ["bun-test.runs", "tsgo.runs", "tsc.runs"]]
        paths += list(map(pathlib.Path, ("tsc.runs", "shell.runs", "projects/west/tsc.runs")))
        for path in paths:
            assert (root / "active" / path).read_bytes() == (root / "native" / path).read_bytes(), path
        assert (root / "active" / east / "tsc.runs").read_text().splitlines() == ["east"] + ["workspace"] * 5
        assert (root / "active" / "projects/west/tsc.runs").read_bytes() == b"west\nwest\n"
        assert (root / "active/shell.runs").read_bytes() == b"alternate shell\n" * 2
        assert observed["off"][1] == 0
        assert bun_run.normalize(observed["off"][0], root / "active") == bun_run.normalize(
            observed["native-shell"][0], root / "native")
    print("pnpm foreground workspace scripts passed with observed local resolution, artifacts and raw failures")


if __name__ == "__main__":
    main()
