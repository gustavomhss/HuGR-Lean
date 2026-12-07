"""One no-model Linux shell admission diagnostic; raw trace remains private."""
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import stat
import subprocess
import sys
import tempfile
import time

def run(argv, env=None, cwd=None, timeout=30):
    result = subprocess.run(argv, env=env, cwd=cwd, stdin=subprocess.DEVNULL,
                            capture_output=True, timeout=timeout)
    if result.returncode != 0:
        raise RuntimeError("controlled subprocess failed")
    return result.stdout

def sha(data):
    return hashlib.sha256(data).hexdigest()

def pane(area):
    binary = shutil.which("tmux")
    if not binary:
        raise RuntimeError("tmux unavailable")
    def tmux(*argv):
        return run([binary, "-Lopenhands", *argv]).decode().strip()
    try:
        session = tmux("new-session", "-P", "-F#{session_id}",
                       "-sopenhands-pool-None-12345678-1234-4234-8234-123456789abc",
                       "-d", "-c", str(area), "-x", "1000", "-y", "1000")
        if not re.fullmatch(r"\$[0-9]+", session):
            raise RuntimeError("unexpected session identity")
        window = tmux("new-window", "-t", session + ":", "-d", "-P", "-c" + str(area),
                      "-F#{window_id}", "-n", "pane-0", "-t" + session + ":", "/bin/bash")
        if not re.fullmatch(r"@[0-9]+", window):
            raise RuntimeError("unexpected window identity")
        pid = tmux("display-message", "-p", "-t", window, "#{pane_pid}")
        if not re.fullmatch(r"[1-9][0-9]*", pid):
            raise RuntimeError("unexpected pane identity")
        # A shell builtin confirms the actual persistent pane executed a command.
        ready = area / "ready"
        tmux("send-keys", "-t", window, "printf ready > " + shlex.quote(str(ready)), "Enter")
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline and not ready.is_file():
            time.sleep(.05)
        if not ready.is_file() or ready.read_bytes() != b"ready":
            raise RuntimeError("native pane was not ready")
        (area / "pane.json").write_text(json.dumps({"pid": int(pid), "ready": True}))
    finally:
        subprocess.run([binary, "-Lopenhands", "kill-server"], stdin=subprocess.DEVNULL,
                       capture_output=True, timeout=10)

def main():
    root = Path.cwd()
    evidence = Path(os.environ["EVIDENCE_DIR"])
    lean = Path(os.environ["INSTALLED_PACKAGE"]) / "dist/cli/index.js"
    node = Path(shutil.which("node")).resolve()
    sys.path.insert(0, str(root / "scripts"))
    from docker_ps_trace import events, executable
    from gh_actions_codex_proof import exec_environment, tool_environment_proof
    from gh_actions_openhands_trace import (installed_shell_expectation, installed_document_program, ProcessGraph,
                                           _tmux_bash_ancestry, _tmux_session)
    env = {k: os.environ[k] for k in ("HOME", "USER", "LOGNAME", "PATH", "SHELL", "LANG", "LC_ALL", "XDG_CONFIG_HOME") if k in os.environ}
    # A local synthetic read-token canary tests preservation, never used for network requests.
    env["GH_TOKEN"] = "lean-controlled-preflight-read-canary"
    if not env.get("SHELL"):
        env["SHELL"] = "/bin/bash"
    if Path(env["SHELL"]).resolve() != Path("/bin/bash").resolve():
        raise RuntimeError("unqualified runner shell")
    global_root = Path(env.get("XDG_CONFIG_HOME", str(Path(env["HOME"]) / ".config"))) / "hugr-lean/global"
    if (global_root / "enabled").exists():
        raise RuntimeError("runner already activated")
    receipt = {"schema": "hugr-lean/shell-preflight/1", "candidateSha": os.environ["CANDIDATE_SHA"],
               "workflowSha": os.environ["GITHUB_WORKFLOW_SHA"], "run": os.environ["GITHUB_RUN_ID"],
               "attempt": os.environ["GITHUB_RUN_ATTEMPT"], "modelCalls": 0,
               "qualification": False, "rawUploaded": False, "stage": "activation"}
    def publish():
        (evidence / "shell-preflight.json").write_text(json.dumps(receipt, indent=2) + "\n")
    try:
        if run([str(node), str(lean), "on"], env=env) != b"on\n":
            raise RuntimeError("normal activation differs")
        shim = global_root / "shell/bash"
        record = (global_root / "shell.json").read_bytes()
        route = json.loads(record)
        native = Path(route["native"])
        before = shim.lstat()
        if not stat.S_ISREG(before.st_mode) or before.st_uid != os.getuid() or not 0 < before.st_size <= 8 * 1024**2:
            raise RuntimeError("not a bounded owner regular entry")
        data = shim.read_bytes()
        receipt["shellEntry"] = {"bytes": len(data), "sha256": sha(data),
            "ownerMatches": before.st_uid == os.getuid(), "mode": oct(stat.S_IMODE(before.st_mode)),
            "elf": data.startswith(b"\x7fELF"), "elf64LittleEndian": data[:6] == b"\x7fELF\x02\x01",
            "recordSHA256": sha(record), "nativeResolvesToBash": native.resolve() == Path("/bin/bash").resolve(),
            "overOld128KiBBound": len(data) > 128 * 1024}
        receipt["stage"] = "trusted_compiled_checker"
        expected_shell = installed_shell_expectation(global_root, node, lean)
        if expected_shell.get("shellEntryKind") != "static_preserving_bash":
            raise RuntimeError("the observed static entry was not proved")
        receipt["trustedSnapshot"] = expected_shell
        publish()
        with tempfile.TemporaryDirectory(prefix="lean-gh-shell-") as directory:
            area = Path(directory)
            receipt["stage"] = "rebuild"
            # Rebuild using the exact installed activation export, same configured output basename and arguments.
            code = """
import { pathToFileURL } from "node:url";
import { join, dirname } from "node:path";
const [lean, output, directory, program, launcher, native] = process.argv.slice(1);
const { buildPreservingEntry } = await import(pathToFileURL(join(dirname(lean), "kubectl-bootstrap.js")).href);
const { nativeBashExec } = await import(pathToFileURL(join(dirname(lean), "global.js")).href);
const ok = await buildPreservingEntry(output, directory, program, launcher, join(dirname(lean), "global-run.js"), nativeBashExec, native);
if (!ok) process.exit(1);
"""
            rebuilt = area / "configured-shell"
            run([str(node), "--input-type=module", "-e", code, str(lean), str(rebuilt), str(shim.parent),
                 "bash", str(node), str(native)], env=env, timeout=30)
            replacement = rebuilt.read_bytes()
            receipt["rebuild"] = {"bytes": len(replacement), "sha256": sha(replacement), "byteExact": replacement == data}
            if replacement != data:
                raise RuntimeError("independent rebuild differs")
            receipt["stage"] = "native_tmux_observation"
            prefix = area / "native.trace"
            command = [sys.executable, "-I", "-B", str(Path(__file__).resolve()), "--pane", str(area)]
            tracer = [shutil.which("strace"), "--kill-on-exit", "-qq", "-ff", "-ttt", "-y", "-v", "-xx",
                      "-s", "1048576", "-e", "trace=execve,clone,clone3,fork,vfork,exit,exit_group", "-o", str(prefix),
                      "/bin/bash", "-lc", "exec " + shlex.join(command)]
            run(tracer, env=env, cwd=area, timeout=60)
            pane_record = json.loads((area / "pane.json").read_text())
            observed = events(prefix)
            graph = ProcessGraph(observed)
            def classify(path):
                p = Path(os.fsdecode(path))
                if p == shim: return "configured_entry"
                if p.resolve() == node: return "node"
                if p.resolve() == native.resolve(): return "native_bash"
                if p == Path("/bin/dash"): return "dash"
                return "other"
            epochs = []
            for event in observed:
                if event["pid"] != pane_record["pid"]:
                    continue
                launch = executable(event)
                if launch is None:
                    continue
                path, argv = launch
                shell = exec_environment(event).get(b"SHELL")
                kind = classify(path)
                args = []
                for value in argv:
                    if value == os.fsencode(shim): args.append("configured_entry")
                    elif value == os.fsencode(native): args.append("record_native")
                    elif value == b"/bin/bash": args.append("system_bash")
                    elif value == os.fsencode(node): args.append("node")
                    elif value == os.fsencode(lean.with_name("global-run.js")): args.append("installed_cli")
                    elif value == os.fsencode(global_root / "enabled"): args.append("enabled")
                    elif value in (b"bash", b"-bash", b"-c", b"-p", b"--shell-entry"): args.append(value.decode())
                    else: args.append("other:" + sha(value))
                epochs.append({"role": kind, "argv": args,
                    "shell": "configured_entry" if shell == os.fsencode(shim) else "record_native" if shell == os.fsencode(native) else "other",
                    "completeEnvironment": True})
            launches = [(event, executable(event)) for event in observed]
            launches = [(event, launch) for event, launch in launches if launch is not None]
            tmux_binary = Path(shutil.which("tmux"))
            origins = [event for event, (path, argv) in launches if _tmux_session(path, argv, tmux_binary)]
            final_shells = [event for event, (path, argv) in launches if event["pid"] == pane_record["pid"] and
                            Path(os.fsdecode(path)).resolve() == native.resolve() and argv == [b"/bin/bash"]]
            if len(origins) != 1 or len(final_shells) != 1:
                raise RuntimeError("actual shell epochs not uniquely identified")
            exports = installed_document_program(node, lean)
            shell_epochs, ancestry = _tmux_bash_ancestry(origins[0], final_shells[0], launches, graph,
                global_root, node, lean, exports["execScript"], expected_shell)
            if ancestry["kind"] != "installed_preserving_bash" or ancestry["installedShellCliExecutions"] != 0:
                raise RuntimeError("unexpected qualified shell route")
            environment = tool_environment_proof([*shell_epochs, ("nativeBash", final_shells[0])],
                "lean-private-provider-canary-not-present", env["GH_TOKEN"])
            receipt["tmux"] = {"ready": pane_record["ready"], "paneExecEpochs": epochs,
                "graphConstructed": True, "strictAncestry": ancestry, "controlledEnvironment": environment}
        receipt["stage"] = "complete"
        receipt["shellUnchanged"] = shim.read_bytes() == data and (global_root / "shell.json").read_bytes() == record
        if not receipt["shellUnchanged"]:
            raise RuntimeError("activation files changed")
        receipt["strictShellSubgate"] = "passed"
        publish()
    except Exception as error:
        receipt["failureClass"] = type(error).__name__
        publish()
        raise SystemExit("bounded shell preflight failed; see stage in receipt") from None

if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--pane":
        pane(Path(sys.argv[2]))
    else:
        main()
