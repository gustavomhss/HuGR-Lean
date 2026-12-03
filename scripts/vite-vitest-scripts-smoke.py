"""Run native and activated Vite/Vitest package scripts in one installed login terminal."""
import json
import os
import pathlib
import re
import runpy
import shlex
import shutil
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
direct = runpy.run_path(str(pathlib.Path(__file__).with_name("vite-vitest-terminal-smoke.py")))
react = runpy.run_path(str(pathlib.Path(__file__).with_name("vite-vitest-react-fixture.py")))
terminal, asset_rows, visible = direct["terminal"], direct["output_assets"], direct["display"]
raw, animation = direct["out_bytes"], direct["ANIMATION"]
vite_head, vite_update, vite_body = [direct[key] for key in ("VITE_HEAD", "VITE_UPDATE", "VITE_BODY")]
vitest_head, vitest_body = [direct[key] for key in ("VITEST_HEAD", "VITEST_BODY")]
versions = {
    "bun": "1.3.14", "npm": "11.21.3",
    "pnpm-legacy": "10.34.9", "pnpm-current": "11.29.0", "pnpm-modern": "12.26.0",
    "yarn-classic": "1.22.22", "yarn-modern": "4.19.0", "yarn-pnp": "4.19.0",
}
SPINNER = re.compile(rb"(?:[|/\\-]?\x1b\[1G\x1b\[0K)+")
DONE = re.compile(rb"(Done in )\d+\.\d{2}(s\.\r?\n)")
SUITE_TIME = re.compile(r"(?m)^( +[✓❯×][^\r\n]*? )\d+(?:\.\d+)?(?:ms|s)(?=\r?$)".encode())
VARIABLE_TEST_TIME = re.compile(rb"(?m)^( +Start at +)\d\d:\d\d:\d\d\r$|^( +Duration +)[^\r\n]+\r$")


def normalize(data, program, root):
    if program == "npm":
        data = SPINNER.sub(b"", data)
    if program == "yarn":
        data = DONE.sub(rb"\g<1><seconds>\2", data)
    return data.replace(os.fsencode(root), b"<sandbox>")


def fixture(project, label, local_packages=None, configured=False):
    program = label.split("-", 1)[0]
    if local_packages is None:
        direct["fixture"](project)
        packages = {"vite": "8.4.1", "vitest": "5.1.2", "typescript": "5.9.3"}
        scripts = {"build": "tsc -b && vite build", "check": "vitest run alpha.test.ts beta.test.ts", "log": "vitest run logs.test.ts --reporter=default",
                   "fail": "vitest run broken.test.ts --reporter=default"}
        react_options = {}
        sources = ["main.ts", "lazy.ts"]
        if configured:
            react["application"](project)
            packages.update(react["PACKAGES"])
            scripts["check"] = "vitest run alpha.test.tsx beta.test.tsx"
            react_options = {"jsx": "react-jsx", "strict": True}
            sources.append("app.tsx")
        (project / "tsconfig.json").write_text(json.dumps({
            "compilerOptions": {"module": "esnext", "moduleResolution": "bundler", "moduleDetection": "force",
                                "allowImportingTsExtensions": True,
                                "noEmit": True, "lib": ["ES2022", "DOM"], "types": [], **react_options},
            "include": sources,
        }))
    else:
        project.mkdir()
        packages = {name: "file:" + str(local_packages / "node_modules" / name) for name in ("vite", "vitest")}
        scripts = {"build": "vite build", "check": "vitest run"}
    if configured:
        react["configure"](project)
        packages.update(react["PLUGIN"])
    manifest = {"name": "lean-script-proof", "version": "1.0.0", "license": "MIT", "private": True,
                "type": "module", "packageManager": f"{program}@{versions[label]}", "scripts": scripts,
                "devDependencies": packages}
    (project / "package.json").write_text(json.dumps(manifest))
    if program == "yarn" and label != "yarn-classic":
        (project / "yarn.lock").touch()
        linker = "pnp" if label == "yarn-pnp" else "node-modules"
        (project / ".yarnrc.yml").write_text(f"nodeLinker: {linker}\n")


def install(label, executable, work, env):
    program = label.split("-", 1)[0]
    if program == "npm":
        flags = ["--ignore-scripts", "--no-audit", "--no-fund", "--package-lock=false"]
    elif label == "yarn-classic":
        flags = ["--ignore-scripts", "--non-interactive", "--registry", "https://registry.npmjs.org"]
    elif program == "yarn":
        flags = ["--mode=skip-build"]
        env = {**env, "YARN_ENABLE_IMMUTABLE_INSTALLS": "false"}
    else:
        flags = ["--ignore-scripts"]
    result = subprocess.run([executable, "install", *flags], cwd=work, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    assert result.returncode == 0, (label, result.stdout[-8000:])


def with_opaque_plugin(command):
    return (
        "cp vite.config.ts saved-vite.config.ts && cp opaque-vite.config.txt vite.config.ts && "
        f'({command}; lean_fixture_status=$?; mv saved-vite.config.ts vite.config.ts; exit "$lean_fixture_status")'
    )


def main():
    args = sys.argv[1:]
    configured = "--react" in args
    if configured:
        args.remove("--react")
    lean = pathlib.Path(args[0]).absolute()
    shell = os.environ.get("LEAN_SMOKE_SHELL", "/bin/bash")
    entries = [(label, pathlib.Path(executable).absolute()) for label, executable in
               (entry.split("=", 1) for entry in args[1:])]
    assert entries and len({label for label, _ in entries}) == len(entries)
    active_vite = raw(vite_head + vite_body.replace(".js        ", ".js "))
    active_vitest = raw(vitest_head + animation +
                        re.sub(r"(?m)^ +(?=Test Files|Tests|Start at|Duration)", "", vitest_body))
    expected = {
        "vite-live": (raw(vite_head + vite_body), active_vite),
        "vitest-live": (raw(vitest_head + animation + vitest_body), active_vitest),
        "unknown": (raw(vite_head + vite_update + "\nunknown user line with two  spaces\n" +
                        vite_body[len(vite_update):]),) * 2,
        "exit": (raw(vitest_head + animation + vitest_body),) * 2,
    }
    if configured:
        # An opaque plugin is present, so even a perfect native-looking report
        # from the replay must retain every byte.
        expected["custom-plugin"] = (raw(vite_head + vite_body),) * 2
    with tempfile.TemporaryDirectory(prefix="lean-vite-vitest-script-") as directory:
        root = pathlib.Path(directory).resolve()
        home, config = root / "home", root / "config"
        home.mkdir()
        managed = config / "hugr-lean/global/bin"
        path = str(pathlib.Path(shutil.which("node")).parent) + ":/usr/bin:/bin"
        env = {key: value for key, value in os.environ.items()
               if not re.match(r"(?:npm_config_|pnpm_config_|yarn_|corepack_)", key, re.I) or key == "COREPACK_HOME"}
        for key in ("BASH_ENV", "ENV", "CI", "NO_COLOR", "FORCE_COLOR", "GITHUB_ACTIONS", "NODE_OPTIONS",
                    "PREFIX", "DESTDIR", "BUN_OPTIONS", "CODEX_SANDBOX", "CODEX_THREAD_ID", "CLAUDECODE",
                    "CLAUDE_CODE", "VITEST_AGENT", "npm_lifecycle_event", "npm_lifecycle_script", "npm_package_json",
                    "BERRY_BIN_FOLDER", "PROJECT_CWD"):
            env.pop(key, None)
        env.update(HOME=str(home), ZDOTDIR=str(home), XDG_CONFIG_HOME=str(config), PATH=path, SHELL=shell,
                   XDG_CACHE_HOME=str(root / "cache"), LC_ALL="C", TZ="UTC", TERM="xterm-256color",
                   npm_config_update_notifier="false", COREPACK_ENABLE_DOWNLOAD_PROMPT="0")
        for name in (".profile", ".zprofile"):
            (home / name).write_text("export PATH=" + shlex.quote(path) + "\n")
        fixture_tools = direct["replay"](root / "fixture-tools").parent
        for tool, executable in (("vite", "bin/vite.js"), ("vitest", "vitest.mjs")):
            metadata = fixture_tools / "node_modules" / tool / "package.json"
            contents = json.loads(metadata.read_text())
            metadata.write_text(json.dumps({**contents, "bin": {tool: executable}}))
        native_paths = {}
        for label, executable in entries:
            program = label.split("-", 1)[0]
            location = root / label
            native_bin = location / "bin"
            native_bin.mkdir(parents=True)
            (native_bin / program).symlink_to(executable)
            native_paths[label] = f"{native_bin}:{path}"
            work = location / "work"
            fixture(work, label, configured=configured)
            install(label, executable, work, {**env, "PATH": native_paths[label]})
            if label != "yarn-pnp":
                test = location / "replay"
                fixture(test, label, fixture_tools, configured=configured)
                install(label, executable, test, {**env, "PATH": native_paths[label]})

        cli = shlex.quote(str(lean))
        activation_path = ":".join([*(str(root / label / "bin") for label, _ in entries), path])
        commands, barriers = [f'test "$({cli} status)" = off || exit 90'], {}
        for mode in ("native", "active"):
            if mode == "active":
                commands += ["export PATH=" + shlex.quote(activation_path),
                             f'test "$({cli} on)" = on || exit 91']
            for label, _ in entries:
                program = label.split("-", 1)[0]
                location = root / label
                effective = f"{managed}:{native_paths[label]}" if mode == "active" else native_paths[label]
                commands += ["export PATH=" + shlex.quote(effective), "cd " + shlex.quote(str(location / "work"))]
                selected = managed / program if mode == "active" else location / "bin" / program
                commands.append(f'test "$(command -v {program})" = {shlex.quote(str(selected))} || exit 92')
                cases = {
                    "build": f"FORCE_COLOR=1 {program} run build && cp -R dist {mode}-artifacts",
                    "check": f"FORCE_COLOR=1 {program} run check",
                    "logs": f"CI=1 {program} run log",
                    "failed": f"CI=1 {program} run fail",
                    "build-failed": ("cp main.ts saved-main.ts && cp missing.ts main.ts && "
                                     f'(FORCE_COLOR=1 {program} run build; lean_fixture_status=$?; mv saved-main.ts main.ts; exit "$lean_fixture_status")'),
                }
                if configured:
                    cases["plugin-warning"] = with_opaque_plugin(f"FORCE_COLOR=1 {program} run build")
                for key, script in cases.items():
                    commands.append(terminal.frame(f"{mode}-{label}-{key}", script))
                if label != "yarn-pnp":
                    commands.append("cd " + shlex.quote(str(location / "replay")))
                    for key in expected:
                        frame = f"{mode}-{label}-replay-{key}"
                        if key.endswith("-live"):
                            file = root / frame
                            program_is_vite = key == "vite-live"
                            progress = raw(vite_head + vite_update if program_is_vite else vitest_head + animation)
                            barriers[frame] = (file, progress)
                            command = f"LEAN_RELEASE={shlex.quote(str(file))} {program} run " + (
                                "build" if program_is_vite else "check")
                        elif key == "custom-plugin":
                            command = with_opaque_plugin(f"{program} run build")
                        else:
                            command = f"LEAN_UNKNOWN=1 {program} run build" if key == "unknown" else f"LEAN_FAIL=1 {program} run check"
                        commands.append(terminal.frame(frame, command))
        commands.append(f'test "$({cli} off)" = off || exit 93')

        def release(data):
            for frame, (file, progress) in barriers.items():
                marker = b"\x1eBEGIN " + frame.encode() + b" "
                if not file.exists() and marker in data and progress in data[data.index(marker):]:
                    file.touch()

        output = terminal.capture(shell, env, "\n".join(commands), observe=release, timeout=900)
        for label, _ in entries:
            program = label.split("-", 1)[0]
            work = root / label / "work"
            keys = ("build", "check", "logs", "failed", "build-failed")
            if configured:
                keys += ("plugin-warning",)
            for key in keys:
                baseline, status = output[f"native-{label}-{key}"]
                active, code = output[f"active-{label}-{key}"]
                assert status == code, (label, key, status, code, baseline, active)
                if key == "build":
                    assert code == 0 and asset_rows(baseline) == asset_rows(active) and asset_rows(active), (label, baseline, active)
                    if label != "yarn-pnp":
                        rows = list(direct["VITE_ASSET"].finditer(visible(active)))
                        if configured and b"[PLUGIN_TIMINGS]" in active:
                            # Rolldown can append a native diagnostic on a
                            # slow host. The replay still requires compaction.
                            assert any(len(row[2]) > 1 for row in rows), (label, active)
                        else:
                            assert all(row[2] == b" " for row in rows), (label, active)
                elif key == "check":
                    assert code == 0 and b"\x1b[?25h" in active
                    if label != "yarn-pnp":
                        assert b"\nTest Files  2 passed (2)" in visible(active), (label, active)
                elif key == "build-failed":
                    assert code != 0 and b"unresolved-lean-proof.ts" in baseline, (label, key, code, baseline)
                    start = b"error during build:"
                    def build_diagnostic(report):
                        return visible(normalize(report, program, root)).partition(start)[1:]
                    assert build_diagnostic(baseline)[0] == start, (label, key, baseline)
                    assert build_diagnostic(baseline) == build_diagnostic(active), (label, key, baseline, active)
                elif key == "plugin-warning":
                    marker = react["WARNING"].encode()
                    def warning_lines(report):
                        return tuple(line for line in normalize(report, program, root).splitlines(keepends=True)
                                     if marker in line)
                    assert code == 0 and len(warning_lines(baseline)) == 1, (label, key, baseline)
                    assert warning_lines(baseline) == warning_lines(active), (label, key, baseline, active)
                else:
                    marker = b"tool user evidence" if key == "logs" else b"expected 2 to be 9"
                    assert marker in baseline and marker in active and (code != 0) == (key == "failed"), (label, key, code, active)
                    def stable(report):
                        return SUITE_TIME.sub(rb"\g<1><time>",
                                             VARIABLE_TEST_TIME.sub(b"<test clock>\r", visible(normalize(report, program, root))))
                    assert stable(baseline) == stable(active), (label, key, baseline, active)
                if label == "yarn-pnp" and key in ("build", "check"):
                    marker = b"Using Yarn PnP with Vite is discouraged"
                    assert marker in visible(baseline) and marker in visible(active), (label, key, active)
            def artifacts(mode):
                folder = work / (mode + "-artifacts")
                return {p.relative_to(folder): p.read_bytes() for p in folder.rglob("*") if p.is_file()}
            assert artifacts("native") and artifacts("native") == artifacts("active"), label
            if label != "yarn-pnp":
                for key, (original, compact) in expected.items():
                    baseline, status = output[f"native-{label}-replay-{key}"]
                    active, code = output[f"active-{label}-replay-{key}"]
                    assert status == code and (code != 0) == (key == "exit"), (label, key, status, code, baseline, active)
                    baseline = normalize(baseline, program, root)
                    active = normalize(active, program, root)
                    assert baseline.count(original) == 1, (label, key, baseline)
                    assert active == baseline.replace(original, compact, 1), (label, key, baseline, active)
            project = "React + TypeScript" if configured else "default project"
            print(f"{shell}: {label} {versions[label]} preserved package-script progress, diagnostics, status and artifacts ({project})")


if __name__ == "__main__":
    main()
