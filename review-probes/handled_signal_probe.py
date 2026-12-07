#!/usr/bin/env python3
"""Compare native/activated exit status for signals caught during native execution.

Usage: python3 review-probes/handled_signal_probe.py NODE DIST/cli/index.js
Requires Linux, /usr/bin/ruby, Bash, and an already built exact candidate. No
provider, network, real-gh invocation, tracked edit, or persistent activation.
JSON output contains hashes/status/gates only. Exit 1 means a preservation mismatch.
"""
import argparse
import importlib.util
import json
import hashlib
import os
from pathlib import Path
import select
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from gh_actions_terminal import Terminal, collector_under, until

PRODUCER = Path(__file__).with_name("handled_signal_gh.py")
_spec = importlib.util.spec_from_file_location("controlled_signal_producer", PRODUCER)
_fixture = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_fixture)
BODY = _fixture.body()
ARGS = ["run", "view", "123", "--log", "--repo", "example/controlled"]
SHA = lambda value: hashlib.sha256(value).hexdigest()


def prepare(node, lean, directory):
    home, native = directory / "home", directory / "native"
    home.mkdir()
    native.mkdir()
    target = native / "gh"
    target.write_text("#!" + sys.executable + "\n" + PRODUCER.read_text().split("\n", 1)[1])
    target.chmod(0o700)
    env = dict(os.environ, HOME=str(home), USERPROFILE=str(home),
               XDG_CONFIG_HOME=str(home / "config"), SHELL="/bin/bash", TERM="xterm-256color",
               PATH=str(native) + os.pathsep + os.environ["PATH"])
    for name in ("BASH_ENV", "ENV", "NODE_OPTIONS", "NODE_DEBUG", "NODE_DEBUG_NATIVE", "NODE_REDIRECT_WARNINGS",
                 "NODE_V8_COVERAGE", "NODE_CHANNEL_FD", "NODE_UNIQUE_ID", "HUGR_LEAN_LAUNCH_SHELL", "ZDOTDIR",
                 "SHELLOPTS", "BASHOPTS", "npm_lifecycle_event", "npm_lifecycle_script", "npm_execpath"):
        env.pop(name, None)
    (home / ".bash_profile").write_text("export PATH=" + shlex.quote(env["PATH"]) + "\n")
    activated = subprocess.run([node, str(lean), "on"], env=env, capture_output=True, timeout=15)
    assert (activated.returncode, activated.stdout) == (0, b"on\n"), activated.stderr
    inherited = subprocess.run(["/bin/bash", "-lc", 'printf "%s" "$PATH"'], env=env,
                               capture_output=True, timeout=15, check=True)
    env["PATH"] = inherited.stdout.decode()
    return target, env


def observe(native, env, area, signum, activated, group):
    area.mkdir()
    call_env = dict(env, LAMPORT_SIGNAL_AREA=str(area), LAMPORT_SIGNAL_NUMBER=str(signum))
    command = ("/bin/bash", ["-c", "exec gh " + shlex.join(ARGS)]) if activated else (str(native), ARGS)
    with Terminal(*command, call_env) as terminal:
        deadline = time.monotonic() + 8
        while not (area / "ready.json").exists() and time.monotonic() < deadline:
            if select.select([terminal.fd], [], [], .02)[0]:
                terminal.output.extend(os.read(terminal.fd, 65536))
        assert (area / "ready.json").exists(), "native producer did not reach signal gate"
        ready = json.loads((area / "ready.json").read_text())
        collector = until(lambda: collector_under(terminal.job)) if activated else None
        assert not (area / "handled.json").exists()
        assert not (area / "exiting.json").exists(), "signal must precede native exit and any readback"
        sent_ns = time.monotonic_ns()
        if group:
            os.killpg(terminal.job, signum)
        else:
            os.kill(collector if activated else terminal.job, signum)
        output, status = terminal.finish(timeout=8)
    calls = [json.loads(line) for line in (area / "calls.jsonl").read_text().splitlines()]
    assert len(calls) == 1 and calls[0]["argv"] == ARGS, "one original invocation required"
    handler = json.loads((area / "handled.json").read_text())
    exiting = json.loads((area / "exiting.json").read_text())
    assert handler["pid"] == ready["pid"] == calls[0]["pid"]
    assert handler["signal"] == signum and exiting["code"] == 0
    assert ready["timeNS"] < sent_ns <= handler["timeNS"] < exiting["timeNS"]
    return {"status": status, "bytes": len(output), "outputSHA256": SHA(output),
            "exactOriginal": output == BODY, "executions": len(calls),
            "nativeHandledSignalBeforeExit0": True,
            "signalToNativeExitMs": (exiting["timeNS"] - sent_ns) / 1_000_000,
            "collectorObserved": collector is not None}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    args = parser.parse_args()
    if not Path("/usr/bin/ruby").is_file():
        raise SystemExit("requires /usr/bin/ruby; refusing to count native fallback as a collector probe")
    assert sys.platform.startswith("linux"), "Linux process inspection is required"
    lean = args.lean.resolve()
    assert lean.name == "index.js" and lean.parent.name == "cli"
    cases = []
    with tempfile.TemporaryDirectory(prefix="lean-lamport-signal-") as scratch:
        area = Path(scratch)
        native, env = prepare(args.node, lean, area)
        for name, signum in (("SIGTERM", signal.SIGTERM), ("SIGINT", signal.SIGINT)):
            for group in (False, True):
                slug = name + ("-group" if group else "-targeted")
                original = observe(native, env, area / (slug + "-native"), signum, False, group)
                active = observe(native, env, area / (slug + "-active"), signum, True, group)
                assert original["status"] == 0 and original["exactOriginal"], "native oracle failed"
                cases.append({"case": slug, "signalPhase": "native producer alive; before native successful exit",
                              "native": original, "activated": active,
                              "preserved": original["status"] == active["status"] and active["exactOriginal"]})
    report = {"candidateCLI_SHA256": SHA(lean.read_bytes()), "originalBytes": len(BODY),
              "originalSHA256": SHA(BODY), "producer": "controlled signal-catching Python gh fixture",
              "readbackSignalCase": "excluded: signals after native exit intentionally remain interrupted",
              "cases": cases, "allPreserved": all(case["preserved"] for case in cases)}
    print(json.dumps(report, indent=2))
    return 0 if report["allPreserved"] else 1


if __name__ == "__main__":
    sys.exit(main())
