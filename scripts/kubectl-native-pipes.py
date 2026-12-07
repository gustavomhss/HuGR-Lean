"""Configured-shell transport controls with independent stdout/stderr pipes."""
import importlib
import json
import os
from pathlib import Path
import shlex
import socket
import subprocess
import time

common = importlib.import_module("kubectl-native-common")
replay = importlib.import_module("kubectl-native-replay")
cases = importlib.import_module("kubectl-native-cases")


def late_close(native_shell, configured, env, fixture, directory):
    """A reader closes after admission, before the first producer write."""
    results = []
    for name, shell in (("native", native_shell), ("active", configured)):
        area = directory / name
        replay.configure(Path(env["KUBECTL_NATIVE_REPLAY_CONFIG"]), area, fixture, "closed-after-start")
        call_env = dict(env)
        if name == "native":
            call_env["PATH"] = ":".join(part for part in env["PATH"].split(":") if "/hugr-lean/global/" not in part)
        command = cases.positive("cart")[0][1]
        child = subprocess.Popen([str(shell), "-c", command], env=call_env, stdin=subprocess.DEVNULL,
                                 stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        try:
            deadline = time.monotonic() + 10
            while not (area / "ready").is_file():
                assert child.poll() is None and time.monotonic() < deadline, "producer did not reach its pre-write boundary"
                time.sleep(0.005)
            relays = []
            for entry in Path("/proc").iterdir():
                if not entry.name.isdecimal():
                    continue
                try:
                    stat = (entry / "stat").read_text()
                    parent = int(stat[stat.rindex(")") + 2:].split()[1])
                    argv = (entry / "cmdline").read_bytes().split(b"\0")
                    if parent == child.pid and any(value.endswith(b"/shell-relay.js") for value in argv):
                        relays.append(int(entry.name))
                except (OSError, ValueError, IndexError):
                    continue
            common.save(area / "pre-close.json", {"rootPid": child.pid, "relayPids": relays, "beforeProducerWrite": True})
            assert relays == [], "unsupported generic Python host unexpectedly entered a relay"
            child.stdout.close()
            child.stdout = None
            (area / "release").write_text("release\n")
            _, error = child.communicate(timeout=15)
            receipt = {"mode": name, "status": child.returncode, "readerClosedAfterProducerStart": True,
                       "readerClosedBeforeAnyProducerWrite": True, "stderr": common.record(area / "stderr.bin", error),
                       "relayPids": relays, "expectedRoute": "native: unsupported generic Python host",
                       "journal": replay.journal(area, 1)}
            common.save(area / "receipt.json", receipt)
            results.append(receipt)
        finally:
            (area / "release").write_text("release\n")
            if child.poll() is None:
                child.kill()
                child.communicate()
    common.save(directory / "late-close.json", {"results": results, "passed": results[0]["status"] == results[1]["status"]})
    assert results[0]["status"] == results[1]["status"], ("consumer closed during capture: native status changed", results[0]["status"], results[1]["status"])
    assert results[0]["stderr"]["sha256"] == results[1]["stderr"]["sha256"]
    return results


def prove(lean, native_shell, configured, env, fixture, directory):
    command = cases.positive("cart")[0][1]
    rows = []
    # This Python caller honors the advertised SHELL, but has no demonstrated
    # complete-reader contract. It is intentionally unsupported and must remain
    # native. The only positive shell-tool proof is the real OpenCode helper.
    for mode in ("success", "warning", "partial-failure", "invalid-utf8", "control", "oversize", "signal-int", "signal-term"):
        receipts = []
        for name, shell in (("native", native_shell), ("active", configured)):
            area = directory / mode / name
            replay.configure(Path(env["KUBECTL_NATIVE_REPLAY_CONFIG"]), area, fixture, mode)
            call_env = dict(env)
            # Baseline bypasses only activation by using its recorded native PATH.
            if name == "native":
                call_env["PATH"] = ":".join(part for part in env["PATH"].split(":") if "/hugr-lean/global/" not in part)
            result = common.run([str(shell), "-c", command], call_env, stdin=subprocess.DEVNULL)
            item = {"name": name, "status": result.returncode,
                    "stdout": common.record(area / "stdout.bin", result.stdout),
                    "stderr": common.record(area / "stderr.bin", result.stderr), "journal": replay.journal(area, 1)}
            common.save(area / "receipt.json", item)
            receipts.append(item)
        native, active = receipts
        assert native["status"] == active["status"], (mode, "shell-tool status changed")
        assert native["stderr"]["sha256"] == active["stderr"]["sha256"], (mode, "shell-tool stderr changed")
        old = (directory / mode / "native/stdout.bin").read_bytes()
        new = (directory / mode / "active/stdout.bin").read_bytes()
        assert old == new, (mode, "unsupported generic host changed native bytes")
        assert native["journal"][0]["argv"][1:] == active["journal"][0]["argv"][1:]
        assert native["journal"][0]["descriptorFlags"] == active["journal"][0]["descriptorFlags"], (mode, "native descriptor flags changed")
        rows.append({"mode": mode, "reduced": False, "status": active["status"],
                     "expectedRoute": "native: unsupported generic Python host"})
    for mode in ("merged", "socket-stdin", "startup-function", "startup-alias"):
        area = directory / mode
        replay.configure(Path(env["KUBECTL_NATIVE_REPLAY_CONFIG"]), area, fixture, "success")
        call_env = dict(env)
        input_socket = None
        other = None
        expected_emissions = 1
        if mode.startswith("startup-"):
            expected_emissions = 0
            startup = area / "startup.bash"
            action = "cat " + shlex.quote(str(fixture))
            startup.write_text(("kubectl() { " + action + "; }\n") if mode == "startup-function" else
                               "shopt -s expand_aliases\nalias kubectl=" + shlex.quote(action + "; :") + "\n")
            call_env["BASH_ENV"] = str(startup)
            # BASH_ENV has no meaning in Zsh; its unsupported -c route already
            # has native coverage above, so this control is scoped to Bash.
            if Path(native_shell).name != "bash":
                continue
        if mode == "socket-stdin":
            input_socket, other = socket.socketpair()
            other.shutdown(socket.SHUT_WR)
        try:
            result = subprocess.run([str(configured), "-c", command], env=call_env,
                stdin=input_socket or subprocess.DEVNULL, stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT if mode == "merged" else subprocess.PIPE, timeout=30)
        except subprocess.TimeoutExpired as error:
            common.save(area / "receipt.json", {"mode": mode, "status": "timeout",
                "stdout": common.record(area / "stdout.bin", error.stdout or b""),
                "stderr": common.record(area / "stderr.bin", error.stderr or b"") if mode != "merged" else None})
            raise
        finally:
            if input_socket:
                input_socket.close()
                other.close()
        item = {"mode": mode, "status": result.returncode,
                "stdout": common.record(area / "stdout.bin", result.stdout),
                "stderr": common.record(area / "stderr.bin", result.stderr) if result.stderr is not None else None}
        common.save(area / "receipt.json", item)
        assert result.returncode == 0 and result.stdout == fixture.read_bytes(), (mode, "native stream/control differed", item)
        assert result.stderr in (None, b"")
        replay.journal(area, expected_emissions)
        rows.append({"mode": mode, "reduced": False, "status": result.returncode})
    late = late_close(native_shell, configured, env, fixture, directory / "late-close")
    delayed = importlib.import_module("kubectl-native-descriptors").prove(native_shell, configured, env, fixture, directory / "delayed-reader")
    common.save(directory / "pipe-proof.json", {"rows": rows, "lateConsumerClose": late,
        "delayedCompleteReader": delayed,
        "scope": "unsupported generic Python host; installed configured SHELL must preserve native behavior"})
    return rows
