"""Observe the pinned official Linux sandbox CLI under a real, inherited PTY.

No inference, GitHub command, product hook or alternate sandbox is exercised.
This probe does not exercise unified_exec and cannot qualify model consumption.
The outer test fixture establishes a controlling terminal; nothing inside the
sandbox creates a session or acquires a terminal to repair its topology.

Source provenance, inspected at openai/codex
b630ce9a4e754d35a1f33e4366ba638d18626142: Codex sources (Apache-2.0),
codex-rs/cli/src/{main,debug_sandbox}.rs, codex-rs/linux-sandbox/src/bwrap.rs
(default --new-session) and codex-rs/features/src/lib.rs; vendored Bubblewrap
(LGPL-2.0-or-later), codex-rs/vendor/bubblewrap/bubblewrap.c (setsid before the
PID-namespace child). No upstream source is copied here.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shlex
import stat
import subprocess
import sys
import tempfile
import time

from gh_actions_codex_proof import BINARY_SHA, SOURCE, VERSION

MAX_CAPTURE_BYTES = 128 * 1024
MAX_RECEIPT_BYTES = 4096
MAX_BINARY_BYTES = 512 * 1024 * 1024
MARKER = "LEAN_CODEX_TERMINAL_TOPOLOGY_V1 "
# At the pinned source, use_legacy_landlock=false is the default. The older
# use_linux_sandbox_bwrap flag retained by model_run is a removed no-op.
CONFIG = (
    "features.use_legacy_landlock=false", "features.shell_snapshot=false",
    "sandbox_workspace_write.network_access=true", 'approval_policy="never"',
    "analytics.enabled=false", "feedback.enabled=false", 'otel.exporter="none"',
    'otel.trace_exporter="none"', 'otel.metrics_exporter="none"',
)

# Private self-observation only. Numeric process/descriptor identities are
# compared in the parent and never copied to the published receipt.
PROBE = r'''
import fcntl, json, os, struct, sys, termios
from pathlib import Path
def snapshot(role):
    facts = Path("/proc/self/stat").read_text()
    parts = facts[facts.rfind(")") + 2:].split()
    proc = {"pid": os.getpid(), "pgid": int(parts[2]), "sid": int(parts[3]),
            "ttyNumber": int(parts[4]), "tpgid": int(parts[5])}
    assert proc["pgid"] == os.getpgrp() and proc["sid"] == os.getsid(0)
    descriptors = []
    foreground = []
    for fd in (0, 1, 2):
        info = os.fstat(fd)
        descriptors.append([info.st_dev, info.st_ino, info.st_rdev])
        try:
            foreground.append({"value": os.tcgetpgrp(fd), "errno": None})
        except OSError as error:
            foreground.append({"value": None, "errno": error.errno})
    try:
        tty = os.open("/dev/tty", os.O_RDONLY | os.O_NOCTTY | os.O_CLOEXEC)
        os.close(tty)
        device = {"opened": True, "errno": None}
    except OSError as error:
        device = {"opened": False, "errno": error.errno}
    size = struct.unpack("HHHH", fcntl.ioctl(0, termios.TIOCGWINSZ, bytes(8)))
    record = {"role": role, "tty": [os.isatty(fd) for fd in (0, 1, 2)],
              "descriptors": descriptors, "dimensions": list(size[:2]),
              "proc": proc, "foreground": foreground, "devTty": device}
    print("\nLEAN_CODEX_TERMINAL_TOPOLOGY_V1 " + json.dumps(record, separators=(",", ":")), flush=True)
'''


class TopologyError(AssertionError):
    """Only fixed, non-sensitive descriptions may be published."""


def require(condition, message):
    if not condition:
        raise TopologyError(message)


def base_receipt():
    return {"schema": "codex-terminal-topology-v1", "status": "failed", "qualification": False,
            "scope": "official_sandbox_cli_under_real_pty", "unifiedExecExercised": False,
            "modelCalled": False, "githubCalled": False, "rawOutputUploaded": False,
            "privateIdentitiesUploaded": False, "backendRequested": "default_bubblewrap",
            "sandboxPolicy": "workspace-write", "codexVersion": VERSION, "codexSource": SOURCE,
            "expectedCodexBinarySHA256": BINARY_SHA}


def private_environment():
    # Retain the same runner configuration as the native smoke. An alternate
    # HOME/CODEX_HOME must not hide user configuration or managed requirements.
    allowed = {"PATH", "HOME", "CODEX_HOME", "USER", "LOGNAME", "SHELL", "TERM", "LANG",
               "TMPDIR", "TMP", "TEMP", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME"}
    env = {key: value for key, value in os.environ.items() if key in allowed or key.startswith("LC_")}
    runner_home = Path.home()
    require(Path(env.get("HOME", "")).resolve() == runner_home.resolve(), "runner default HOME is required")
    configured_home = Path(env.get("CODEX_HOME", str(runner_home / ".codex")))
    require(configured_home.resolve() == (runner_home / ".codex").resolve(), "runner default CODEX_HOME is required")
    return env


def pinned_binary(path):
    resolved = path.resolve(strict=True)
    with resolved.open("rb") as stream:
        before = os.fstat(stream.fileno())
        require(stat.S_ISREG(before.st_mode) and 0 < before.st_size <= MAX_BINARY_BYTES,
                "Codex binary is not a bounded regular file")
        digest, size = hashlib.sha256(), 0
        while chunk := stream.read(1024 * 1024):
            size += len(chunk)
            require(size <= MAX_BINARY_BYTES, "Codex binary exceeds the private size limit")
            digest.update(chunk)
        after = os.fstat(stream.fileno())
    require((before.st_dev, before.st_ino, before.st_size, before.st_mtime_ns, before.st_ctime_ns) ==
            (after.st_dev, after.st_ino, after.st_size, after.st_mtime_ns, after.st_ctime_ns) and size == before.st_size,
            "Codex binary changed during identity verification")
    require(digest.hexdigest() == BINARY_SHA, "unqualified Codex binary hash")
    return resolved


def _integer(value, low, high):
    return type(value) is int and low <= value <= high


def _unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "terminal probe record contains duplicate fields")
        result[key] = value
    return result


def _record(record):
    require(isinstance(record, dict) and set(record) ==
            {"role", "tty", "descriptors", "dimensions", "proc", "foreground", "devTty"},
            "terminal probe record schema differs")
    require(record["role"] in ("before_sandbox", "inside_sandbox"), "terminal probe role differs")
    require(isinstance(record["tty"], list) and len(record["tty"]) == 3 and
            all(type(value) is bool for value in record["tty"]), "terminal probe TTY flags differ")
    fds = record["descriptors"]
    require(isinstance(fds, list) and len(fds) == 3 and all(isinstance(fd, list) and len(fd) == 3 and
            all(_integer(value, 0, 2**64 - 1) for value in fd) for fd in fds), "terminal descriptor identities differ")
    dimensions = record["dimensions"]
    require(isinstance(dimensions, list) and len(dimensions) == 2 and
            all(_integer(value, 1, 65535) for value in dimensions), "terminal dimensions are absent or invalid")
    proc = record["proc"]
    require(isinstance(proc, dict) and set(proc) == {"pid", "pgid", "sid", "ttyNumber", "tpgid"} and
            all(_integer(proc[key], 1, 2**31 - 1) for key in ("pid", "pgid", "sid")) and
            _integer(proc["ttyNumber"], -(2**31), 2**31 - 1) and _integer(proc["tpgid"], -1, 2**31 - 1),
            "terminal process facts are invalid")
    foreground = record["foreground"]
    require(isinstance(foreground, list) and len(foreground) == 3, "terminal foreground observations are incomplete")
    for value in foreground:
        require(isinstance(value, dict) and set(value) == {"value", "errno"} and
                ((_integer(value["value"], 1, 2**31 - 1) and value["errno"] is None) or
                 (value["value"] is None and _integer(value["errno"], 1, 4095))),
                "terminal foreground observation is contradictory")
    device = record["devTty"]
    require(isinstance(device, dict) and set(device) == {"opened", "errno"} and type(device["opened"]) is bool and
            ((device["opened"] and device["errno"] is None) or
             (not device["opened"] and _integer(device["errno"], 1, 4095))),
            "controlling terminal device observation is contradictory")
    require(all(record["tty"]) and fds[0] == fds[1] == fds[2],
            "standard descriptors do not identify one real terminal")
    return record


def topology_from_output(data, exit_code):
    require(type(exit_code) is int and exit_code == 0, "official sandbox probe did not exit successfully")
    require(isinstance(data, bytes) and len(data) <= MAX_CAPTURE_BYTES, "terminal output exceeds the private limit")
    try:
        text = data.decode("utf-8")
        # LF/CRLF normalization applies only to the fixed probe protocol, never
        # to a product-output, recovery or native-write preservation oracle.
        parts = text.split("\n")
        lines = [line.removesuffix("\r") for line in parts[:-1] if line.startswith(MARKER)]
        require(text.count(MARKER) == len(lines), "terminal probe marker lacks a complete frame")
        records = [_record(json.loads(line[len(MARKER):], object_pairs_hook=_unique_object)) for line in lines]
    except (ValueError, UnicodeError, RecursionError):
        raise TopologyError("terminal probe record framing is invalid") from None
    require(len(records) == 2 and [record["role"] for record in records] == ["before_sandbox", "inside_sandbox"],
            "terminal probe records are absent, repeated or out of order")
    before, inside = records
    control = before["proc"]
    require(control["ttyNumber"] != 0 and control["pgid"] == control["tpgid"] and
            all(value == {"value": control["pgid"], "errno": None} for value in before["foreground"]) and
            before["devTty"] == {"opened": True, "errno": None}, "outer control has no verified controlling terminal")
    require(before["descriptors"] == inside["descriptors"] and before["dimensions"] == inside["dimensions"],
            "sandbox changed the inherited terminal descriptors or dimensions")
    child = inside["proc"]
    require(child["ttyNumber"] == 0 and child["tpgid"] == -1 and child["pid"] != child["sid"] and
            all(value == {"value": None, "errno": 25} for value in inside["foreground"]) and
            inside["devTty"] == {"opened": False, "errno": 6}, "default sandbox detachment was not observed consistently")
    return {"status": "observed_default_sandbox_detachment", "probeRecords": 2, "capturedBytes": len(data),
            "sandboxCLIExitCode": 0, "sameInheritedTerminal": True, "dimensionsPreserved": True,
            "before": {"allStandardDescriptorsTTY": True, "controllingTerminalPresent": True,
                       "processGroupIsForeground": True, "devTtyOpened": True},
            "inside": {"allStandardDescriptorsTTY": True, "controllingTerminalPresent": False,
                       "processGroupIsForeground": False, "sessionLeader": False,
                       "tcgetpgrpError": "ENOTTY", "devTtyError": "ENXIO"}}


def observe(codex, area, env):
    from gh_actions_session_terminal import SessionTerminal
    project = area / "project"
    project.mkdir(mode=0o700)
    probe, driver = project / "probe.py", project / "driver.py"
    probe.write_text(PROBE + '\nsnapshot("inside_sandbox")\n')
    argv = [str(codex), *[item for value in CONFIG for item in ("-c", value)],
            "sandbox", "linux", "--full-auto", "--", "/bin/bash", "-i"]
    driver.write_text(PROBE + '\nos.chdir(sys.argv[1])\nsnapshot("before_sandbox")\n' +
                      "os.execvpe(" + repr(str(codex)) + ", " + repr(argv) + ", dict(os.environ))\n")
    with SessionTerminal(sys.executable, ["-B", str(driver), str(project)], env) as terminal:
        # Input is queued on the real PTY for Bash, with no intermediary tool or
        # inference. The fixed probe performs observation only, then Bash exits.
        inputs = shlex.join([sys.executable, "-B", str(probe)]) + "\nexit\n"
        payload = inputs.encode()
        require(os.write(terminal.fd, payload) == len(payload), "terminal probe input was incomplete")
        deadline = time.monotonic() + 25
        while time.monotonic() < deadline:
            terminal.pump()
            require(len(terminal.output) <= MAX_CAPTURE_BYTES, "terminal output exceeds the private limit")
            if terminal.status is not None and terminal.eof:
                return bytes(terminal.output), terminal.status
        raise TopologyError("official sandbox topology probe timed out")


def prove(codex_bin):
    require(sys.platform == "linux", "terminal topology probe requires Linux")
    codex = pinned_binary(codex_bin)
    with tempfile.TemporaryDirectory(prefix="lean-codex-topology-") as temporary:
        area = Path(temporary)
        env = private_environment()
        version = subprocess.run([str(codex), "--version"], cwd=area, env=env, capture_output=True, timeout=10)
        require(version.returncode == 0 and version.stdout.strip() == ("codex-cli " + VERSION).encode(),
                "unqualified Codex version")
        data, status = observe(codex, area, env)
        result = topology_from_output(data, status)
        require(pinned_binary(codex) == codex, "Codex executable identity changed after the probe")
        return {**result, "pinnedBinaryVerifiedBeforeAndAfter": True, "providerAndGithubCredentialKeysAbsent": True}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--codex-bin", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(argv)
    receipt = base_receipt()
    try:
        receipt.update(prove(args.codex_bin))
    except TopologyError as error:
        receipt["error"] = str(error)
    except Exception:
        receipt["error"] = "terminal topology probe failed before verification"
    encoded = (json.dumps(receipt, indent=2, sort_keys=True) + "\n").encode()
    require(len(encoded) <= MAX_RECEIPT_BYTES, "terminal topology receipt exceeded its public limit")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(encoded)
    return 0 if receipt["status"] == "observed_default_sandbox_detachment" else 1


if __name__ == "__main__":
    raise SystemExit(main())
