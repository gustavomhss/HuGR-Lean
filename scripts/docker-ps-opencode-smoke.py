"""Qualify one global Lean activation in a normal terminal and real OpenCode."""
import argparse
import hashlib
import importlib.util
import json
import os
import pathlib
import platform
import shlex
import shutil
import subprocess
import tempfile
import time

from docker_ps_opencode import SOURCE, VERSION, run as run_harness, write_json
from docker_ps_terminal import Terminal, record

spec = importlib.util.spec_from_file_location("docker_native", pathlib.Path(__file__).with_name("docker-ps-native-smoke.py"))
native = importlib.util.module_from_spec(spec)
spec.loader.exec_module(native)


def terminal_observation(env, output, label, docker, command, active, activations):
    shell = Terminal(env, output, label, docker)
    try:
        visible, source = shell.observe(command, command.split(" "))
        assert source["status"] == 0 and source["stderr"] == b""
        expected = native.compact_oracle(source["stdout"]) if active else source["stdout"]
        result = record(output, label, command, visible, source,
                        len(visible) < len(source["stdout"]), activations)
        result["matchedExpected"] = visible == expected
        result["fieldEquivalence"] = visible == expected
        return result
    finally:
        shell.close()


def launch_environment(env, cwd):
    source = "import os,json;print(json.dumps({k:os.environ.get(k) for k in ['SHELL','PATH','HOME','XDG_CONFIG_HOME']}))"
    result = subprocess.run(["/bin/bash", "-lc", shlex.join([shutil.which("python3"), "-c", source])],
                            cwd=cwd, env=env, capture_output=True, timeout=30)
    assert result.returncode == 0, result.stderr
    return json.loads(result.stdout)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lean", type=pathlib.Path)
    parser.add_argument("--opencode-bin", required=True, type=pathlib.Path)
    parser.add_argument("--model", required=True)
    parser.add_argument("--output", required=True, type=pathlib.Path)
    parser.add_argument("--command", choices=["docker ps", "docker ps -a", "docker ps --all"], default="docker ps -a")
    parser.add_argument("--image", default="busybox:1.37.0")
    args = parser.parse_args()
    assert args.lean.is_absolute() and args.opencode_bin.is_absolute()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    env, containers = dict(os.environ), []
    docker = shutil.which("docker")
    assert docker and shutil.which("strace")
    package = args.lean.resolve().parents[2]
    receipt = {"schema": "hugr-lean/docker-native-harness/1", "status": "running",
               "candidateSHA": env.get("CANDIDATE_SHA") or env.get("GITHUB_SHA"),
               "platform": platform.platform(), "onActivations": 0, "observations": [],
               "command": args.command, "model": args.model, "hostSource": SOURCE,
               "installedPackage": json.loads((package / "package.json").read_text())["version"],
               "installedCliSHA256": hashlib.sha256(args.lean.resolve().read_bytes()).hexdigest()}

    def save():
        write_json(output / "receipt.json", receipt)

    save()
    try:
        receipt["dockerVersion"] = native.run([docker, "version"], env).stdout.decode()
        native.run([docker, "pull", args.image], env)
        receipt["imageID"] = native.run([docker, "image", "inspect", args.image, "--format", "{{.Id}}"], env).stdout.decode().strip()
        prefix = "lean-harness-" + str(os.getpid()) + "-" + str(time.time_ns())
        for name, network, ports in [("running-empty", "none", []),
                                     ("running-ports", "bridge", ["--publish", "127.0.0.1::8080"])]:
            containers.append(native.run([docker, "run", "--detach", "--network", network,
                              "--name", prefix + "-" + name, *ports, args.image,
                              "sh", "-c", "sleep 1200"], env).stdout.decode().strip())
        stopped = native.run([docker, "create", "--network", "none", "--name", prefix + "-stopped",
                              args.image, "sh", "-c", "exit 7"], env).stdout.decode().strip()
        containers.append(stopped)
        assert native.run([docker, "start", "--attach", stopped], env, check=False).returncode in (0, 7)
        receipt["containerIDs"] = containers
        with tempfile.TemporaryDirectory(prefix="lean-harness-user-") as temp:
            area = pathlib.Path(temp)
            home, config, project = area / "home", area / "config", area / "project"
            for path in (home, config, project, area / "data", area / "state", area / "cache"):
                path.mkdir()
            isolated = dict(env, HOME=str(home), XDG_CONFIG_HOME=str(config),
                            XDG_DATA_HOME=str(area / "data"), XDG_STATE_HOME=str(area / "state"),
                            XDG_CACHE_HOME=str(area / "cache"), TERM="xterm-256color")
            # SHELL and NODE_OPTIONS remain exactly as supplied by the real host.
            # Normal user configuration grants the already-authorized native tool.
            (config / "opencode").mkdir()
            write_json(config / "opencode/opencode.json", {
                "$schema": "https://opencode.ai/config.json",
                "permission": {"bash": "allow"}, "share": "disabled",
            })
            (home / ".profile").write_text(
                "export PATH=" + shlex.quote(isolated["PATH"]) + "\n"
                "case $- in *i*)\n"
                "unset PROMPT_COMMAND\nPS0=''\n"
                "PS1=$'\\036LEAN_DOCKER_PROMPT:${?}\\037 '\nPS2='continuation> '\n"
                "bind 'set enable-bracketed-paste off'\n;; esac\n")
            version = native.run([str(args.opencode_bin), "--version"], isolated).stdout.decode().strip()
            assert version == VERSION, ("Unqualified OpenCode version", version)
            receipt["hostVersion"] = version
            assert native.run([str(args.lean), "status"], isolated).stdout == b"off\n"
            try:
                for phase, active in [("off", False), ("on", True), ("disabled", False)]:
                    if phase == "on":
                        assert native.run([str(args.lean), "on"], isolated).stdout == b"on\n"
                        receipt["onActivations"] += 1
                    elif phase == "disabled":
                        assert native.run([str(args.lean), "off"], isolated).stdout == b"off\n"
                    receipt.setdefault("launchEnvironments", {})[phase] = launch_environment(isolated, project)
                    observed = terminal_observation(isolated, output, "terminal-" + phase,
                                docker, args.command, active, receipt["onActivations"])
                    receipt["observations"].append(observed)
                    save()
                    observed = run_harness(args.opencode_bin, args.model, args.command, project, isolated,
                                output, "harness-" + phase, docker, native.compact_oracle, native.fields,
                                active, receipt["onActivations"])
                    receipt["observations"].append(observed)
                    save()
            finally:
                native.run([str(args.lean), "off"], isolated, check=False)
        assert receipt["onActivations"] == 1
        receipt["status"] = "passed" if all(item["matchedExpected"] for item in receipt["observations"]) else "failed"
        save()
        print(json.dumps({"status": receipt["status"], "output": str(output),
              "comparisons": [{key: item[key] for key in ("name", "inputBytes", "outputBytes", "matchedExpected")}
                              for item in receipt["observations"]]}, indent=2))
        assert receipt["status"] == "passed", "One activation did not produce the expected native terminal and harness outputs; raw evidence retained"
    except BaseException as error:
        receipt["status"] = "failed"
        receipt["error"] = {"type": type(error).__name__, "message": str(error)}
        save()
        raise
    finally:
        for container in reversed(containers):
            native.run([docker, "rm", "--force", container], env, check=False)


if __name__ == "__main__":
    main()
