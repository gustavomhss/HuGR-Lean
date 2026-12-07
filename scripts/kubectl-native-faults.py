"""Kill the real installed collector; separately test its installed broker protocol.

Process helpers reused unchanged from HuGR-Lean@4e0e8755857bfd28c5ff0d43704a90ff0cc1c14f,
scripts/curl-terminal-sigkill-smoke.py (MIT). No producer or view is substituted
inside the installed foreground collector. The protocol controls execute the
installed Ruby class with deliberately incomplete replies and are labelled as such.
"""
import contextlib
import errno
import fcntl
import importlib
import json
import os
from pathlib import Path
import select
import shlex
import signal
import struct
import subprocess
import threading
import time

common = importlib.import_module("kubectl-native-common")
replay = importlib.import_module("kubectl-native-replay")
legacy = importlib.import_module("curl-terminal-sigkill-smoke")
exchange = importlib.import_module("kubectl-native-exchange")
ARGS = ["get", "pods", "-n", "cart", "-l", "app=cart", "-o", "json"]


def collect(fd, length):
    data = bytearray()
    deadline = time.monotonic() + 8
    while len(data) < length and time.monotonic() < deadline:
        if select.select([fd], [], [], 0.05)[0]:
            data.extend(os.read(fd, 65536))
    assert len(data) == length, ("native terminal byte count changed", len(data), length)
    return bytes(data)


def killed(env, shell, fixture, directory, phase):
    replay.configure(Path(env["KUBECTL_NATIVE_REPLAY_CONFIG"]), directory, fixture, phase)
    original = fixture.read_bytes()
    with common.Session(shell, env) as terminal:
        stopped = False
        collector = None
        collector_generation = None
        completed = False
        transfer = None
        try:
            os.write(terminal.fd, ("kubectl " + shlex.join(ARGS) + "\n").encode())
            legacy.until(lambda: (directory / "ready").is_file())
            producer = int((directory / "ready").read_text())
            collector, = legacy.children(terminal.pid)
            collector_generation = exchange.process(collector)["startTimeTicks"]
            command = Path(f"/proc/{collector}/cmdline").read_bytes().split(b"\0")
            assert any(part.endswith(b"/global-run.js") for part in command), "ordinary command did not enter installed collector"
            broker, = legacy.children(collector)
            assert Path(f"/proc/{broker}/exe").resolve() == Path("/usr/bin/ruby").resolve()
            assert producer in legacy.children(broker), "independent broker does not own original producer"
            # Keep shell-generated job diagnostics out of the producer byte window.
            # The controlling terminal remains alive, and only the collector is killed.
            os.kill(terminal.pid, signal.SIGSTOP)
            stopped = True
            assert not select.select([terminal.fd], [], [], 0.02)[0], "original was already released before fault boundary"
            if phase == "kill-after":
                os.kill(collector, signal.SIGSTOP)
                exchange.wait_stopped(collector)
                binding = exchange.bind(collector, broker)
                common.save(directory / "exchange-binding.json", binding)
                released_ns = time.monotonic_ns()
                (directory / "release").write_text("release\n")
                legacy.until(lambda: producer not in legacy.processes(), timeout=1)
                def began():
                    observation = exchange.observe(binding)
                    return observation if observation["exchangeStarted"] else None
                remaining = 1.25 - (time.monotonic_ns() - released_ns) / 1_000_000_000
                assert remaining > 0, "exchange observation exceeded its phase budget"
                first = legacy.until(began, timeout=remaining)
                final = exchange.observe(binding)
                assert final["exchangeStarted"] and final["receiver"]["queuedBytes"] >= first["receiver"]["queuedBytes"]
                assert not select.select([terminal.fd], [], [], 0)[0], "broker already released original to terminal before kill"
                assert (time.monotonic_ns() - released_ns) < 1_500_000_000, "exchange witness is too late"
                transfer = {"binding": binding, "first": first, "immediatelyBeforeKill": final,
                            "releaseMonotonicNs": released_ns, "terminalStillEmpty": True,
                            "meaning": "original transfer begun, no channel bytes consumed; kill before broker reply deadline"}
            before_kill_ns = time.monotonic_ns()
            os.kill(collector, signal.SIGKILL)
            after_kill_ns = time.monotonic_ns()
            if transfer is not None:
                transfer["killCallBeforeNs"], transfer["killCallAfterNs"] = before_kill_ns, after_kill_ns
                transfer["elapsedReleaseToKillNs"] = after_kill_ns - transfer["releaseMonotonicNs"]
                transfer["maximumElapsedNs"], transfer["brokerReplyDeadlineSeconds"] = 1_500_000_000, 2
                transfer["clock"] = time.get_clock_info("monotonic").implementation
                common.save(directory / "exchange-witness.json", transfer)
                # finish's two-second deadline starts only after this producer's
                # gated final bytes and exit, hence strictly after release.
                exchange.assert_deadline(transfer)
            if phase == "kill-during":
                (directory / "release").write_text("release\n")
            observed = collect(terminal.fd, len(original))
            assert observed == original, "collector death lost, duplicated, or altered original bytes"
            legacy.until(lambda: broker not in legacy.processes())
            assert not select.select([terminal.fd], [], [], 0.08)[0], "duplicate terminal output after broker exit"
            common.record(directory / "terminal-original.bin", observed)
            os.kill(terminal.pid, signal.SIGCONT)
            stopped = False
            diagnostics, status = terminal.receive()
            common.record(directory / "shell-after-fault.bin", diagnostics)
            assert status == 128 + signal.SIGKILL, ("collector kill status changed", status)
            events = replay.journal(directory, 1)
            assert events[-1] == {"event": "exit", "code": 0}, "producer did not finish its original invocation"
            result = {"phase": phase, "collectorPid": collector, "brokerPid": broker, "producerPid": producer,
                      "collectorShellStatus": status, "producerStatus": 0, "bytes": len(original),
                      "originalSha256": common.sha(original), "terminalSha256": common.sha(observed),
                      "exactlyOnce": True, "shellPausedDuringByteWindow": True, "exchangeWitness": transfer}
            common.save(directory / "receipt.json", result)
            completed = True
            return result
        finally:
            (directory / "release").write_text("release\n")
            if not completed and collector is not None:
                with contextlib.suppress(ProcessLookupError, FileNotFoundError):
                    if exchange.process(collector)["startTimeTicks"] == collector_generation:
                        group = os.getpgid(collector)
                        if group == collector:
                            os.killpg(group, signal.SIGKILL)
                        else:
                            os.kill(collector, signal.SIGKILL)
            if stopped:
                with contextlib.suppress(ProcessLookupError):
                    os.kill(terminal.pid, signal.SIGCONT)


def wait_ready(terminal, ready, timeout=5):
    """Drain the PTY while the native producer reaches its pre-signal gate.

    The producer writes its prefix before publishing ready. Waiting without
    reading can fill the PTY and prevent that gate. Keep every observed byte in
    receive's original pending buffer, including any shell diagnostics.
    """
    before, deadline = len(terminal.pending), time.monotonic() + timeout
    while True:
        gated = ready.is_file()
        if not select.select([terminal.fd], [], [], 0 if gated else 0.02)[0]:
            if gated:
                return len(terminal.pending) - before
        else:
            try:
                part = os.read(terminal.fd, 65536)
            except OSError as error:
                if error.errno != errno.EIO:
                    raise
                part = b""
            if not part:
                raise terminal.failure("shell exited before the producer's signal gate")
            terminal.pending.extend(part)
        if time.monotonic() >= deadline:
            raise terminal.failure("timed out waiting for the producer's signal gate")


def interrupt(env, shell, native, fixture, directory):
    receipts = []
    for name, executable in (("native", str(native)), ("active", "kubectl")):
        area = directory / name
        replay.configure(Path(env["KUBECTL_NATIVE_REPLAY_CONFIG"]), area, fixture, "kill-during")
        with common.Session(shell, env) as terminal:
            terminal.last_command = shlex.quote(executable) + " " + shlex.join(ARGS)
            os.write(terminal.fd, (terminal.last_command + "\n").encode())
            drained = wait_ready(terminal, area / "ready")
            boundary = {"producerPid": int((area / "ready").read_text()), "drainedBytes": drained,
                        "pending": common.record(area / "before-interrupt.bin", bytes(terminal.pending)),
                        "samePendingBufferRetained": True}
            common.save(area / "before-interrupt.json", boundary)
            os.write(terminal.fd, b"\x03")
            original, status = terminal.receive()
            assert status == 130, ("Ctrl-C status changed", name, status)
            receipt = {"kind": name, "status": status, "terminal": common.record(area / "terminal.bin", original),
                       "beforeInterrupt": boundary}
            common.save(area / "receipt.json", receipt)
            receipts.append(receipt)
    assert receipts[0]["terminal"]["sha256"] == receipts[1]["terminal"]["sha256"], "Ctrl-C terminal bytes differ"
    return receipts


def protocol(lean, env, fixture, directory):
    directory.mkdir(parents=True)
    installed = lean.resolve().parent / "foreground-document-child.js"
    assert installed.is_file(), "installed broker module is missing"
    node = "import {pathToFileURL} from 'node:url'; const m=await import(pathToFileURL(process.argv[1])); process.stdout.write(m.documentTerminalProgram);"
    exported = common.run(["node", "--input-type=module", "-e", node, str(installed)], env)
    assert exported.returncode == 0 and not exported.stderr
    program = exported.stdout.decode() + "\nvalue = LeanTerminalDocument.new\nvalue.take(STDIN.read.b, Process.clock_gettime(Process::CLOCK_MONOTONIC))\nvalue.finish(true)\n"
    original = fixture.read_bytes()
    results = []
    for name, reply in (("no-reply", b""), ("partial-header", b"\x00\x00"),
                        ("partial-view", struct.pack("!I", 32) + b"partial"),
                        ("oversize-frame", struct.pack("!I", len(original)))):
        area = directory / name
        area.mkdir()
        read_terminal, write_terminal = os.pipe()
        read_reply, write_reply = os.pipe()
        output_fd = fcntl.fcntl(write_terminal, fcntl.F_DUPFD_CLOEXEC, 20)
        reply_fd = fcntl.fcntl(read_reply, fcntl.F_DUPFD_CLOEXEC, 20)
        os.close(write_terminal)
        os.close(read_reply)

        actual = bytearray()

        def drain():
            while True:
                data = os.read(read_terminal, 65536)
                if not data:
                    break
                actual.extend(data)

        # Pass the source descriptors into a native shell, then perform the two
        # exact redirections before exec. Python's close_fds runs after preexec_fn
        # on this platform, so creating fd4/fd5 in preexec_fn is not sufficient.
        child = subprocess.Popen(["/bin/bash", "-c", 'exec 4>&"$1" 5<&"$2"; shift 2; exec "$@"',
            "broker-protocol", str(output_fd), str(reply_fd), "/usr/bin/ruby", "-e", program],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env,
            pass_fds=(output_fd, reply_fd))
        os.close(output_fd)
        os.close(reply_fd)
        reader = threading.Thread(target=drain)
        reader.start()
        try:
            if reply:
                os.write(write_reply, reply)
            os.close(write_reply)
            collector_copy, error = child.communicate(original, timeout=8)
            reader.join(5)
            assert not reader.is_alive()
            assert child.returncode == 0 and error == b"", (name, error)
            assert collector_copy == original and bytes(actual) == original, "incomplete reply replaced original"
            results.append({"id": name, "replySha256": common.sha(reply), "replyBytes": len(reply),
                            "originalSha256": common.sha(original), "terminalSha256": common.sha(actual),
                            "status": child.returncode, "scope": "installed broker class protocol control"})
            common.record(area / "terminal.bin", bytes(actual))
        finally:
            if child.poll() is None:
                child.kill()
                child.wait()
            os.close(read_terminal)
    return {"installedModuleSha256": common.sha(installed.read_bytes()), "controls": results}


def prove(lean, env, native, fixture, directory):
    assert Path("/usr/bin/ruby").is_file(), "Linux installed foreground proof requires Ruby"
    # Load hooks from the native shell advertised in the immutable activation record.
    route = Path(env["XDG_CONFIG_HOME"]) / "hugr-lean/global/shell.json"
    shell = json.loads(route.read_text())["native"]
    result = {"kills": [killed(env, shell, fixture, directory / phase, phase) for phase in ("kill-during", "kill-after")],
              "ctrlC": interrupt(env, shell, native, fixture, directory / "ctrl-c"),
              "protocol": protocol(lean, env, fixture, directory / "protocol")}
    common.save(directory / "fault-proof.json", result)
    return result
