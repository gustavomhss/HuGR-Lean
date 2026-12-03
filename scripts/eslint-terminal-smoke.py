"""Compare installed ESLint commands and package scripts in one activated login terminal."""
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
terminal = runpy.run_path(str(pathlib.Path(__file__).with_name("typescript-terminal-smoke.py")))
SGR = re.compile(rb"\x1b\[[0-9;]*m")
NPM_PROGRESS = re.compile(rb"(?:[|/\\-]?\x1b\[1G\x1b\[0K)+")
YARN_DONE = re.compile(rb"(Done in )\d+\.\d{2}(s\.\r\n)")
WARNING = "✖ 2 problems (0 errors, 2 warnings)".encode()
FIXES = b"  0 errors and 1 warning potentially fixable"
LIVE = b"custom ESLint output with  spaces"
REDIRECTED = b"diagnostic from a sibling interpreter"
COMMANDS = {
    "warnings": "warning.js fixable.js",
    "failed": "error.js",
    "formatter": "--format json warning.js",
    "clean": "clean.js",
    "live": "warning.js",
}


def fixture(work, label, version):
    work.mkdir(parents=True)
    manager = label.split("-", 1)[0]
    manifest = {
        "name": "lean-eslint-proof", "version": "1.0.0", "private": True,
        "license": "MIT", "packageManager": manager + "@" + version,
        "scripts": {"lint-" + key: "eslint " + args for key, args in COMMANDS.items()},
        "devDependencies": {"eslint": "9.37.0"},
    }
    (work / "package.json").write_text(json.dumps(manifest))
    (work / "warning.js").write_text("const unused = 1;\n")
    (work / "fixable.js").write_text("console.log('fixable')\n")
    (work / "error.js").write_text("const unused = 2;\n")
    (work / "clean.js").write_text("console.log('clean');\n")
    (work / "eslint.config.mjs").write_text("""import { existsSync } from 'node:fs';
if (process.env.LEAN_RELEASE) {
  console.log('custom ESLint output with  spaces');
  const deadline = Date.now() + 10000;
  while (!existsSync(process.env.LEAN_RELEASE) && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  if (!existsSync(process.env.LEAN_RELEASE)) process.exit(41);
}
export default [
  { files: ['warning.js'], rules: { 'no-unused-vars': 'warn' } },
  { files: ['fixable.js'], rules: { semi: 'warn' } },
  { files: ['error.js'], rules: { 'no-unused-vars': 'error' } },
];
""")
    if label == "yarn-modern":
        (work / "yarn.lock").touch()
        (work / ".yarnrc.yml").write_text("nodeLinker: node-modules\n")


def install(work, label, manager, env):
    if label == "npm":
        flags = ["--ignore-scripts", "--no-audit", "--no-fund", "--package-lock=false"]
    elif label == "yarn-classic":
        flags = ["--ignore-scripts", "--non-interactive", "--registry", "https://registry.npmjs.org"]
    elif label == "yarn-modern":
        flags = ["--mode=skip-build"]
        env = {**env, "YARN_ENABLE_IMMUTABLE_INSTALLS": "false"}
    else:
        flags = ["--ignore-scripts"]
    native = subprocess.run([manager, "install", *flags], cwd=work, env=env, capture_output=True, timeout=160)
    assert native.returncode == 0, (label, native.stdout[-3000:], native.stderr[-3000:])


def normalized(report, label):
    if label == "npm":
        return NPM_PROGRESS.sub(b"", report)
    if label == "yarn-classic":
        return YARN_DONE.sub(rb"\g<1><time>\2", report)
    return report


def without_final_blank(output):
    rows = output.split(b"\r\n")
    candidates = [idx for idx, row in enumerate(rows) if SGR.sub(b"", row) == WARNING]
    assert len(candidates) == 1, output
    after = candidates[0] + 1
    assert SGR.sub(b"", rows[after]).startswith(FIXES), output
    after += 1
    assert not SGR.sub(b"", rows[after]), output
    if b"\x1b[" in output:
        assert rows[after], output
    rows[after:after + 2] = [rows[after] + rows[after + 1]]
    return b"\r\n".join(rows)


def main():
    lean = pathlib.Path(sys.argv[1]).absolute()
    shell = os.environ.get("LEAN_SMOKE_SHELL", "/bin/bash")
    managers = dict(arg.split("=", 1) for arg in sys.argv[2:])
    assert {"bun", "npm", "pnpm", "yarn-classic"} <= managers.keys()
    with tempfile.TemporaryDirectory(prefix="lean-eslint-tty-") as directory:
        root = pathlib.Path(directory).resolve()
        home, config = root / "home", root / "config"
        home.mkdir()
        managed = config / "hugr-lean/global/bin"
        node = pathlib.Path(shutil.which("node")).parent
        base = f"{node}:/usr/bin:/bin"
        omit = re.compile(r"^(?:npm_config_|pnpm_config_|yarn_|corepack_|NODE_|NO_COLOR$|FORCE_COLOR$|CI$|GITHUB_ACTIONS$|BASH_ENV$|ENV$|BUN_OPTIONS$)", re.I)
        env = {key: value for key, value in os.environ.items() if not omit.match(key)}
        env.update(HOME=str(home), ZDOTDIR=str(home), XDG_CONFIG_HOME=str(config), XDG_CACHE_HOME=str(root / "cache"),
                   PATH=base, SHELL=shell, TERM="xterm-256color", LC_ALL="C", npm_config_update_notifier="false")
        for name in (".profile", ".zprofile"):
            (home / name).write_text("export PATH=" + shlex.quote(base) + "\n")
        for label, executable in managers.items():
            native = root / label / "bin"
            native.mkdir(parents=True)
            manager = label.split("-", 1)[0]
            (native / manager).symlink_to(pathlib.Path(executable).absolute())
            manager_env = {**env, "PATH": f"{native}:{base}"}
            version = subprocess.check_output([executable, "--version"], env=manager_env, text=True).strip()
            project = root / label / "work"
            fixture(project, label, version)
            install(project, label, executable, manager_env)

        work = root / "npm" / "work"
        pnpm_work = root / "pnpm" / "work"
        alternative = pnpm_work / "alternative-node"
        alternative.write_text("""#!/bin/sh
printf '\n/alternate/file.js\n  1:2  warning  diagnostic from a sibling interpreter  custom-rule\n\n✖ 1 problem (0 errors, 1 warning)\n\n'
""")
        alternative.chmod(0o700)
        native_paths = ":".join(str(root / label / "bin") for label in managers)
        activation = f"{work / 'node_modules/.bin'}:{native_paths}:{base}"
        cli = shlex.quote(str(lean))
        commands, barriers = [f'test "$({cli} status)" = off || exit 90'], {}
        for mode in ("native", "active"):
            if mode == "active":
                commands.extend(["export PATH=" + shlex.quote(activation), f'test "$({cli} on)" = on || exit 91'])
            for label in ("direct", *managers):
                direct = label == "direct"
                folder = work if direct else root / label / "work"
                manager = "eslint" if direct else label.split("-", 1)[0]
                binary = folder / "node_modules/.bin" if direct else root / label / "bin"
                selection = managed / manager if mode == "active" else binary / manager
                path = f"{managed}:{binary}:{base}" if mode == "active" else f"{binary}:{base}"
                commands += ["export PATH=" + shlex.quote(path), "cd " + shlex.quote(str(folder)),
                             f'test "$(command -v {manager})" = {shlex.quote(str(selection))} || exit 92']
                for case, args in COMMANDS.items():
                    frame = f"{mode}-{label}-{case}"
                    prefix = "FORCE_COLOR=1"
                    if case == "live":
                        barriers[frame] = root / frame
                        prefix += " LEAN_RELEASE=" + shlex.quote(str(barriers[frame]))
                    command = f"{prefix} {manager} " + (args if direct else f"run lint-{case}")
                    commands.append(terminal["frame"](frame, command))
            pnpm_bin = pnpm_work / "node_modules/.bin"
            direct_path = f"{managed}:{pnpm_bin}:{base}" if mode == "active" else f"{pnpm_bin}:{base}"
            selected = managed / "eslint" if mode == "active" else pnpm_bin / "eslint"
            commands += ["export PATH=" + shlex.quote(direct_path), "cd " + shlex.quote(str(pnpm_work)),
                         f'test "$(command -v eslint)" = {shlex.quote(str(selected))} || exit 94',
                         terminal["frame"](f"{mode}-pnpm-direct", "FORCE_COLOR=1 eslint warning.js fixable.js"),
                         "ln -s ../../alternative-node node_modules/.bin/node",
                         terminal["frame"](f"{mode}-pnpm-interpreter", "FORCE_COLOR=1 eslint warning.js"),
                         "rm node_modules/.bin/node"]
        commands.append(f'test "$({cli} off)" = off || exit 93')

        def release(data):
            for label, flag in barriers.items():
                prefix = b"\x1eBEGIN " + label.encode() + b" "
                start = data.find(prefix)
                if start >= 0 and LIVE in data[start:] and not flag.exists():
                    flag.touch()

        captured = terminal["capture"](shell, env, "\n".join(commands), observe=release, timeout=420)
        base_direct, direct_status = captured["native-pnpm-direct"]
        assert direct_status == 0 and captured["active-pnpm-direct"] == (without_final_blank(base_direct), 0)
        base_interpreter, interpreter_status = captured["native-pnpm-interpreter"]
        assert REDIRECTED in base_interpreter and interpreter_status == 0
        assert captured["active-pnpm-interpreter"] == (base_interpreter, interpreter_status)
        print(f"{shell}: ESLint direct pnpm launcher preserves alternate-interpreter output")
        for label in ("direct", *managers):
            for case in COMMANDS:
                baseline, native_status = captured[f"native-{label}-{case}"]
                active, active_status = captured[f"active-{label}-{case}"]
                expected_status = 1 if case == "failed" else 0
                assert native_status == active_status == expected_status, (label, case, native_status, active_status, baseline, active)
                baseline, active = normalized(baseline, label), normalized(active, label)
                if case == "live":
                    assert LIVE in baseline and LIVE in active, (label, baseline, active)
                expected = without_final_blank(baseline) if case == "warnings" else baseline
                assert active == expected, (label, case, expected, active)
            print(f"{shell}: ESLint {label} preserved diagnostics, color, live output and status")


if __name__ == "__main__":
    main()
