"""Exercise the installed foreground shims with native and replayed terminal output."""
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
spec = importlib.util.spec_from_file_location("terminal", pathlib.Path(__file__).with_name("typescript-terminal-smoke.py"))
terminal = importlib.util.module_from_spec(spec)
spec.loader.exec_module(terminal)

SGR = re.compile(rb"\x1b\[[0-9;]+m")
VITE_ASSET = re.compile(rb"(?m)^(dist/[^\s]+)( +)(\d+\.\d{2} kB [^\r\n]+)")
VITEST_FILES = re.compile(rb"(?m)^ *Test Files  2 passed \(2\)\r?$")
VITE_HEAD = "vite v8.4.1 building client environment for production...\n"
VITEST_HEAD = "\x1b[?25l\n RUN  v5.1.2 /fixture/café🔥\n\n"
VITE_UPDATE = "\x1b[2K\rtransforming (1) main.ts"
VITE_BODY = (VITE_UPDATE + "\x1b[2K\r✓ 7 modules transformed.\n"
             "\x1b[2K\rrendering chunks (1)...\x1b[2K\rcomputing gzip size...\n"
             "\x1b[2K\rdist/café🔥.js        2.42 kB │ gzip: 1.09 kB\n\n✓ built in 306ms\n")
ANIMATION = ("\x1b[?2026h\n ❯ alpha.test.ts [queued]\n\n Test Files 0 passed (2)\n"
             "      Tests 0 passed (0)\n   Start at 09:17:23\n   Duration 600ms\n\x1b[?2026l\x1b[?2026h")
VITEST_BODY = ("\x1b[K\x1b[1A\x1b[K ✓ alpha.test.ts (1 test) 12ms\n"
               " ✓ beta.test.ts (1 test) 9ms\n\n Test Files  2 passed (2)\n      Tests  2 passed (2)\n"
               "   Start at  09:17:23\n   Duration  1.25s (worker 50%, import 33%, tests 18%)\n\n"
               "\x1b[?2026l\x1b[?25h")


def fixture(work, modules=None):
    work.mkdir()
    if modules is not None:
        (work / "node_modules").symlink_to(modules)
    files = {
        "package.json": '{"name":"lean-tool-proof","version":"1.0.0","type":"module"}',
        "index.html": '<script type="module" src="/main.ts"></script>\n',
        "main.ts": "import './style.css'; document.body.onclick=()=>void import('./lazy.ts');\n",
        "style.css": "body{font-family:sans-serif}",
        "lazy.ts": "document.body.append('lazy')\n",
        "alpha.test.ts": "import {test,expect} from 'vitest'; test('alpha',()=>expect(1).toBe(1));\n",
        "beta.test.ts": "import {test,expect} from 'vitest'; test('beta',()=>expect(2).toBe(2));\n",
        "logs.test.ts": "import {test} from 'vitest'; test('logs',()=>console.log('tool user evidence'));\n",
        "broken.test.ts": "import {test,expect} from 'vitest'; test('fails',()=>expect(2).toBe(9));\n",
        "warning.mjs": ("export default {plugins:[{name:'lean-proof',buildStart(){"
                        "this.warn('auto-loaded plugin warning'); console.log('dist/fake.js       1.00 kB │ gzip: 0.30 kB');}}]};\n"),
        "reporter.mjs": "export default {test:{reporters:['dot']}};\n",
        "missing.ts": "import './unresolved-lean-proof.ts';\n",
    }
    for path, contents in files.items():
        (work / path).write_text(contents, encoding="utf-8")


def replay(root):
    for name, version, relative in [("vite", "8.4.1", "bin/vite.js"), ("vitest", "5.1.2", "vitest.mjs")]:
        tool = root / "node_modules" / name
        path = tool / relative
        path.parent.mkdir(parents=True)
        (tool / "package.json").write_text(json.dumps({"name": name, "version": version, "type": "module"}))
        prefix, suffix = ((VITE_HEAD + VITE_UPDATE, VITE_BODY[len(VITE_UPDATE):]) if name == "vite"
                          else (VITEST_HEAD + ANIMATION, VITEST_BODY))
        script = "#!/usr/bin/env node\n" + f"""
import {{ existsSync }} from 'node:fs';
import {{ setTimeout }} from 'node:timers/promises';
process.stdout.write({json.dumps(prefix)});
if (process.env.LEAN_RELEASE) {{
  const limit = Date.now() + 12000;
  while (!existsSync(process.env.LEAN_RELEASE) && Date.now() < limit) await setTimeout(20);
  if (!existsSync(process.env.LEAN_RELEASE)) process.exit(41);
}}
if (process.env.LEAN_UNKNOWN) process.stdout.write('\\nunknown user line with two  spaces\\n');
process.stdout.write({json.dumps(suffix)});
if (process.env.LEAN_FAIL) process.exitCode = 19;
"""
        path.write_text(script, encoding="utf-8")
        path.chmod(0o700)
    binary = root / "bin"
    binary.mkdir()
    for name, relative in [("vite", "bin/vite.js"), ("vitest", "vitest.mjs")]:
        (binary / name).symlink_to(root / "node_modules" / name / relative)
    return binary


def display(output):
    return SGR.sub(b"", output).replace(b"\x1b[2K\r", b"")


def output_assets(output):
    return [(match[1], match[3]) for match in VITE_ASSET.finditer(display(output))]


def out_bytes(text):
    return text.encode().replace(b"\n", b"\r\n")


def main():
    lean, modules = [pathlib.Path(item).absolute() for item in sys.argv[1:3]]
    shell = sys.argv[3] if len(sys.argv) > 3 else "/bin/bash"
    with tempfile.TemporaryDirectory(prefix="lean-vite-vitest-tty-") as directory:
        root = pathlib.Path(directory).resolve()
        home, cfg = root / "home", root / "config"
        home.mkdir()
        bin_path = str(modules / ".bin") + ":" + str(pathlib.Path(shutil.which("node")).parent) + ":/usr/bin:/bin"
        managed = cfg / "hugr-lean/global/bin"
        env = dict(os.environ, HOME=str(home), ZDOTDIR=str(home), XDG_CONFIG_HOME=str(cfg), PATH=bin_path,
                   SHELL=shell, TERM="xterm-256color", LC_ALL="C", TZ="UTC")
        for key in ("BASH_ENV", "ENV", "CI", "NO_COLOR", "FORCE_COLOR", "GITHUB_ACTIONS", "NODE_OPTIONS",
                    "CODEX_SANDBOX", "CODEX_THREAD_ID", "CLAUDECODE", "CLAUDE_CODE", "VITEST_AGENT"):
            env.pop(key, None)
        for startup in (".profile", ".zprofile"):
            (home / startup).write_text("export PATH=" + shlex.quote(bin_path) + "\n")
        assert subprocess.check_output([lean, "on"], env=env) == b"on\n"
        assert subprocess.check_output([lean, "off"], env=env) == b"off\n"
        qlean = shlex.quote(str(lean))
        replay_path = replay(root / "replay")
        body = [f'test "$(command -v vite)" = {shlex.quote(str(managed / "vite"))} || exit 91',
                f'test "$(command -v vitest)" = {shlex.quote(str(managed / "vitest"))} || exit 92']
        cases = {
            "build": "FORCE_COLOR=1 vite build && cp -R dist successful-dist",
            "plain": "NO_COLOR=1 vite build --outDir another-out",
            "test": "FORCE_COLOR=1 vitest run alpha.test.ts beta.test.ts --reporter=default",
            "ci": "CI=1 NO_COLOR=1 vitest run alpha.test.ts beta.test.ts --reporter=default",
            "logs": "CI=1 vitest run logs.test.ts --reporter=default",
            "failure": "CI=1 vitest run broken.test.ts --reporter=default",
            "warning": 'cp warning.mjs vite.config.mjs && (vite build; status=$?; rm vite.config.mjs; exit "$status")',
            "custom": ('cp reporter.mjs vitest.config.mjs && (CI=1 vitest run alpha.test.ts beta.test.ts; '
                           'status=$?; rm vitest.config.mjs; exit "$status")'),
            "bad-build": "cp missing.ts main.ts && vite build",
        }
        for mode in ("native", "active"):
            work = root / mode
            fixture(work, modules)
            path = f"{managed}:{bin_path}" if mode == "active" else bin_path
            body += ["export PATH=" + shlex.quote(path), "cd " + shlex.quote(str(work))]
            if mode == "active":
                body.append(f'test "$({qlean} on)" = on || exit 93')
            body.extend(terminal.frame(f"{mode}-{key}", command) for key, command in cases.items())
            body += ["cd " + shlex.quote(str(replay_path.parent)),
                     "export PATH=" + shlex.quote(f"{managed}:{replay_path}:{bin_path}" if mode == "active"
                                                 else f"{replay_path}:{bin_path}")]
            for key, command in {
                "vite-live": "LEAN_RELEASE=" + shlex.quote(str(root / f"{mode}-vite-live")) + " vite build",
                "vitest-live": "LEAN_RELEASE=" + shlex.quote(str(root / f"{mode}-vitest-live")) + " vitest run",
                "unknown": "LEAN_UNKNOWN=1 vite build",
                "exit": "LEAN_FAIL=1 vitest run",
            }.items():
                body.append(terminal.frame(f"{mode}-replay-{key}", command))
        body += [f'test "$({qlean} off)" = off || exit 94', terminal.frame("off", "vitest run")]

        # The producer waits after publishing the heading or synchronized
        # progress frame. Reduction must not keep that prefix in its buffer.
        live = {f"{mode}-replay-{name}-live": (root / f"{mode}-{name}-live", out_bytes(prefix))
                for mode in ("native", "active")
                for name, prefix in (("vite", VITE_HEAD + VITE_UPDATE), ("vitest", VITEST_HEAD + ANIMATION))}

        def release(data):
            for key, (file, prefix) in live.items():
                marker = b"\x1eBEGIN " + key.encode() + b" "
                if file.exists() or marker not in data:
                    continue
                _, _, payload = data[data.index(marker):].partition(b"\r\n")
                if payload.startswith(prefix):
                    file.touch()

        outputs = terminal.capture(shell, env, "\n".join(body), observe=release)
        for name, expected in {
            "vite-live": (VITE_HEAD + VITE_BODY, VITE_HEAD + VITE_BODY.replace(".js        ", ".js "), 0),
            "vitest-live": (VITEST_HEAD + ANIMATION + VITEST_BODY,
                            VITEST_HEAD + ANIMATION + re.sub(r"(?m)^ +(?=Test Files|Tests|Start at|Duration)", "", VITEST_BODY), 0),
            "unknown": (VITE_HEAD + VITE_UPDATE + "\nunknown user line with two  spaces\n" +
                        VITE_BODY[len(VITE_UPDATE):],) * 2 + (0,),
            "exit": (VITEST_HEAD + ANIMATION + VITEST_BODY,) * 2 + (19,),
        }.items():
            for mode, text in zip(("native", "active"), expected[:2]):
                assert outputs[f"{mode}-replay-{name}"] == (out_bytes(text), expected[2]), (mode, name, outputs[f"{mode}-replay-{name}"])
        assert outputs["off"] == (out_bytes(VITEST_HEAD + ANIMATION + VITEST_BODY), 0)

        for key in cases:
            native, status = outputs["native-" + key]
            active, code = outputs["active-" + key]
            assert status == code, (key, outputs["native-" + key], outputs["active-" + key])
            if key in ("build", "plain"):
                assert code == 0
                if key == "plain":
                    native, active = (data.replace(b"another-out/", b"dist/") for data in (native, active))
                assert output_assets(native) and output_assets(active) == output_assets(native), (native, active)
                assert any(len(row[2]) > 1 for row in VITE_ASSET.finditer(display(native)))
                assert all(row[2] == b" " for row in VITE_ASSET.finditer(display(active))), active
            elif key in ("test", "ci"):
                assert code == 0 and b"\x1b[?25h" in active
                assert VITEST_FILES.search(display(native)) and b"\nTest Files  2 passed (2)" in display(active), (native, active)
            else:
                marker = {"logs": b"tool user evidence", "failure": b"expected 2 to be 9",
                          "warning": b"auto-loaded plugin warning", "custom": b" Test Files  2 passed (2)",
                          "bad-build": b"unresolved-lean-proof.ts"}[key]
                assert marker in display(active) and marker in display(native), (key, native, active)
                if key == "warning":
                    assert b"dist/fake.js       1.00 kB" in display(active)
                if key in ("failure", "bad-build"):
                    assert code != 0
        for target in ("successful-dist", "another-out"):
            def artifacts(mode):
                path = root / mode / target
                return {item.relative_to(path): item.read_bytes() for item in path.rglob("*") if item.is_file()}
            assert artifacts("native") and artifacts("native") == artifacts("active")
    print(f"{shell}: Vite artifact padding and Vitest final alignment passed with live progress and exact replay passthrough")


if __name__ == "__main__":
    main()
