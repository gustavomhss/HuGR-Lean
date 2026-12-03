"""Qualify direct and Corepack Yarn through one real installed Lean activation."""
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
DURATION = re.compile(rb"(Done in )\d+\.\d{2}(s\.\r?\n)")
SCRIPT = {"root": "typecheck", "member": "typecheck", "typecheck-native": "typecheck:native", "build": "build", "test": "test"}


def package(path, manifest):
    write(path / "package.json", json.dumps({**manifest, "license": "MIT"}))


def fixture(work, version, linker, native_bin):
    member = work / "packages/with space"
    alternate_shell = work / "alternate-shell"
    for project, label in ((work, "root"), (member, "member")):
        bun_run.fixture(project, native_bin)
        shutil.rmtree(project / "node_modules")
        tool = work / "tools" / label
        tool.mkdir(parents=True)
        package(tool, {"name": "lean-" + label + "-tools", "version": "1.0.0",
                       "bin": {"tsc": "tsc.cjs", "tsgo": "tsgo.cjs"}})
        for name in ("tsc", "tsgo"):
            bin_file = tool / (name + ".cjs")
            write(bin_file, "#!/usr/bin/env node\n"
                  "const fs = require('node:fs');\n"
                  "if (process.env.LEAN_FIXED_REPORT) { process.stdout.write(fs.readFileSync('fixed-report')); }\n"
                  "else {\n"
                  f"  fs.appendFileSync('{name}.runs', '{label}\\n');\n"
                  "  if (process.env.LEAN_YARN_CONFIG) fs.appendFileSync('shell.runs', 'alternate\\n');\n"
                  f"  const result = require('node:child_process').spawnSync({json.dumps(str(native_bin / name))}, "
                  "process.argv.slice(2), {stdio: 'inherit'});\n"
                  "  if (result.error) throw result.error;\n"
                  "  process.exitCode = result.status ?? 1;\n}\n")
            bin_file.chmod(0o700)
        data = json.loads((project / "package.json").read_text())
        data.update(name=f"lean-{label}", version="1.0.0", private=True,
                    dependencies={f"lean-{label}-tools": "file:" + os.path.relpath(tool, project)})
        data["scripts"].update({
            "scan": "tsc -b --verbose",
            "compound": "node find-bun.cjs && bun test ./pass.test.ts && echo compound-sentinel",
            "preearly": "echo pre-sentinel; exit 7",
            "early": "bun test ./pass.test.ts",
            "postpost-hook": "echo post-sentinel; exit 8",
        })
        if project == work:
            data.update(workspaces=["packages/*"], packageManager="yarn@" + version)
        else:
            data["scripts"]["member:only"] = "bun test ./pass.test.ts"
        package(project, data)
    write(member / "find-bun.cjs", "const fs = require('node:fs'); const p = require('node:path');\n"
          "const bin = process.env.PATH.split(p.delimiter).map(dir => p.join(dir, 'bun')).find(f => fs.existsSync(f));\n"
          "fs.writeFileSync('selected-bun', bin);\n"
          "fs.writeFileSync('selected-bun-env', process.env.YARN_WRAP_OUTPUT || '');\n")
    write(work / "yarn.lock", "")
    write(alternate_shell, '#!/bin/sh\nexport LEAN_YARN_CONFIG=1 YARN_WRAP_OUTPUT=true\nexec /bin/sh "$@"\n')
    alternate_shell.chmod(0o700)
    if linker != "classic":
        write(work / ".yarnrc.yml", f"nodeLinker: {linker}\n")
        write(work / ".alternate.yml", f"nodeLinker: {linker}\ninjectEnvironmentFiles: [.alternate.env]\n")
        write(work / ".alternate.env", "LEAN_YARN_CONFIG=1\n")
    return member, alternate_shell


def frame_parts(output, classic):
    if not classic:
        return b"", output, b""
    header, _, more = output.partition(b"\n")
    echo, _, report = more.partition(b"\n")
    assert b"yarn run v1.22.22" in header and b"$ " in echo and report.endswith(b"\n"), output
    end = report.rfind(b"\n", 0, len(report) - 1) + 1
    tail = report[end:]
    assert DURATION.search(tail), output
    return header + b"\n" + echo + b"\n", report[:end], tail


def normalize(output, root):
    return DURATION.sub(rb"\g<1><seconds>\2", bun_run.normalize(output, root))


def main():
    lean, yarn, bun, native_bin = [pathlib.Path(value).absolute() for value in sys.argv[1:5]]
    version, linker = sys.argv[5:7]
    shell = sys.argv[7] if len(sys.argv) > 7 else "/bin/bash"
    classic = linker == "classic"
    with tempfile.TemporaryDirectory(prefix="lean-yarn-tty-") as directory:
        root = pathlib.Path(directory).resolve()
        home, sandbox, config = root / "home", root / "native-bin", root / "config"
        home.mkdir()
        sandbox.mkdir()
        (sandbox / "yarn").symlink_to(yarn)
        (sandbox / "bun").symlink_to(bun)
        node_bin = pathlib.Path(shutil.which("node")).parent
        path = f"{sandbox}:{native_bin}:{node_bin}:/usr/bin:/bin"
        managed = config / "hugr-lean/global/bin"
        env = {key: value for key, value in os.environ.items()
               if not re.match(r"(?:npm_config_|yarn_|corepack_)", key, re.I) or key == "COREPACK_HOME"}
        for key in ("BASH_ENV", "ENV", "NO_COLOR", "FORCE_COLOR", "GITHUB_ACTIONS", "NODE_OPTIONS",
                    "PREFIX", "DESTDIR", "BUN_OPTIONS", "npm_lifecycle_event", "npm_lifecycle_script",
                    "npm_package_json", "BERRY_BIN_FOLDER", "PROJECT_CWD", "HUGR_LEAN_BUN_ACTIVE"):
            env.pop(key, None)
        env.update(HOME=str(home), ZDOTDIR=str(home), XDG_CONFIG_HOME=str(config), XDG_CACHE_HOME=str(root / "cache"),
                   PATH=path, SHELL=shell, TERM="xterm-256color", LC_ALL="C", TZ="UTC", COREPACK_ENABLE_DOWNLOAD_PROMPT="0")
        if "COREPACK_HOME" in env:
            env["COREPACK_ENABLE_NETWORK"] = "0"
        for startup in (".profile", ".zprofile"):
            write(home / startup, "export PATH=" + shlex.quote(path) + "\n")
        assert subprocess.check_output([lean, "on"], env=env) == b"on\n"
        assert subprocess.check_output([lean, "off"], env=env) == b"off\n"
        lean_cmd = shlex.quote(str(lean))
        body = [f'test "$(command -v yarn)" = {shlex.quote(str(managed / "yarn"))} || exit 91']
        fixed = json.loads(terminal.CAPTURES.read_text(encoding="utf-8"))[0]
        for mode in ("native", "active"):
            work = root / mode
            member, alternate_shell = fixture(work, version, linker, native_bin)
            write(member / "fixed-report", fixed["output"].replace("\r\n", "\n"))
            flags = ["--offline", "--ignore-scripts"] if classic else ["--mode=skip-build"]
            settings = env if classic else {**env, "YARN_ENABLE_IMMUTABLE_INSTALLS": "false", "YARN_ENABLE_NETWORK": "0"}
            install = subprocess.run([yarn, "install", *flags], cwd=work, env=settings, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
            assert install.returncode == 0, install.stdout
            body.append("export PATH=" + shlex.quote(f"{managed}:{path}" if mode == "active" else path))
            if mode == "active":
                body.append(f'test "$({lean_cmd} on)" = on || exit 92')
            body.append("cd " + shlex.quote(str(work)) + " || exit 93")
            def member_run(invocation):
                return f"(cd 'packages/with space' && {invocation})"
            root_config = (f"printf '%s\\n' 'script-shell={alternate_shell}' > .npmrc; yarn run scan; "
                           "yarn_status=$?; rm .npmrc; (exit \"$yarn_status\")") if classic \
                else "yArN_rC_FiLeNaMe=.alternate.yml yarn run scan"
            cases = {
                **{key: ("yarn run " + name if key == "root" else member_run("yarn run " + name))
                   for key, name in SCRIPT.items()},
                "selector": "yarn workspace lean-member run scan",
                "cross": "yarn run member:only",
                "compound": member_run("yarn run compound"),
                "pre": member_run("yarn run early"),
                "post": member_run("yarn run post-hook"),
                "unknown": member_run("yarn run with-logs"),
                "failed-test": member_run("yarn run bad-test"),
                "failed-compile": member_run("cp broken.txt lib/index.ts; yarn run typecheck"),
                "config": root_config,
                "fixed": member_run("FORCE_COLOR=1 LEAN_FIXED_REPORT=1 yarn run typecheck"),
            }
            if classic:
                cases["classic-custom-shell"] = member_run(
                    f"npm_config_script_shell={shlex.quote(str(alternate_shell))} yarn run compound")
            body.extend(terminal.frame(f"{mode}-{key}", command) for key, command in cases.items())
            if mode == "active":
                body.append(f'test "$({lean_cmd} off)" = off || exit 94')
            body.append(terminal.frame(f"{mode}-off", "yarn run scan"))
        calls = terminal.capture(shell, env, "\n".join(body))
        assert len(calls) == 2 * (len(cases) + 1), calls.keys()
        for key in [*cases, "off"]:
            native, code = calls["native-" + key]
            active, observed = calls["active-" + key]
            assert code == observed, (key, code, observed, native, active)
            if key in SCRIPT or key == "fixed":
                assert code == 0, (key, native, active)
                pre, report, tail = frame_parts(native, classic)
                head, result, foot = frame_parts(active, classic)
                assert head == pre and DURATION.sub(rb"\1<seconds>\2", foot) == DURATION.sub(rb"\1<seconds>\2", tail)
                if key == "fixed":
                    for actual, field in ((report, "output"), (result, "expected")):
                        assert actual == fixed[field].replace("\r\n", "\n").replace("\n", "\r\n").encode(), actual
                else:
                    label = "typecheck" if key in ("root", "member") else key
                    bun_run.assert_reduced_report(label, report, result)
            else:
                assert normalize(native, root / "native") == normalize(active, root / "active"), (key, native, active)
                if key in ("failed-test", "failed-compile"):
                    assert code > 0 and (b"TS2322" if key == "failed-compile" else b"failing script") in active
                if key in ("pre", "post"):
                    marker = b"pre-sentinel" if key == "pre" else b"post-sentinel"
                    assert (marker in active) == classic and code == (0 if not classic else 7 if key == "pre" else 8)
                if key in ("compound", "classic-custom-shell"):
                    assert b"compound-sentinel" in active
        member = pathlib.Path("packages/with space")
        for path in [member / name for name in bun_run.PATHS + ["tsc.runs", "tsgo.runs", "bun-test.runs"]] + [
            pathlib.Path("tsc.runs"), pathlib.Path("shell.runs"), pathlib.Path("lib/dist/index.js")]:
            assert (root / "active" / path).read_bytes() == (root / "native" / path).read_bytes(), path
        for mode, selected in (("native", sandbox / "bun"), ("active", managed / "bun")):
            assert (root / mode / member / "selected-bun").read_text() == str(selected)
            if classic:
                assert (root / mode / member / "selected-bun-env").read_text() == "true"
        assert (root / "active/tsc.runs").read_bytes() == b"root\n" * 3
        assert (root / "active/shell.runs").read_bytes() == b"alternate\n"
        assert (root / "active" / member / "tsc.runs").read_bytes() == b"member\n" * 3
        assert (root / "active" / member / "tsgo.runs").read_bytes() == b"member\n"
    print(f"{shell}: Yarn {version} ({linker}) kept the native tool lookup, artifacts and failed output")


if __name__ == "__main__":
    main()
