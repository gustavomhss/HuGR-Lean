#!/usr/bin/env python3
"""Offline adversarial checks for the proof, with immutable prior inputs.

No kubectl, cluster, model, credential, ptrace, or CI request is executed here.
The localhost HTTP cases exercise only the controlled API and its journal.
"""
import argparse
import contextlib
import copy
import datetime
import errno
import hashlib
import http.client
import importlib
import json
import os
from pathlib import Path
import shutil
import shlex
import signal
import subprocess
import socket
import struct
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
common = importlib.import_module("kubectl-native-common")
fixture_module = importlib.import_module("kubectl-native-fixtures")
api_module = importlib.import_module("kubectl-native-api")
client = importlib.import_module("kubectl-native-client")
replay = importlib.import_module("kubectl-native-replay")
exchange = importlib.import_module("kubectl-native-exchange")
faults = importlib.import_module("kubectl-native-faults")
descriptors = importlib.import_module("kubectl-native-descriptors")
FIXTURES = None
REQUIRE_SOCK_DIAG = False


class Fixtures(unittest.TestCase):
    def test_original_identity(self):
        manifest = fixture_module.verify(FIXTURES)
        self.assertEqual(set(manifest["files"]), {"cart", "dispatch"})
        self.assertGreater(manifest["files"]["cart"]["pods"], 1)

    def test_corrupt_zip_declined_before_extract(self):
        raw = bytearray((FIXTURES / "original.zip").read_bytes())
        raw[100] ^= 1
        version = json.loads((FIXTURES / "fixtures.json").read_text())["clientVersion"]
        with tempfile.TemporaryDirectory() as root:
            with self.assertRaisesRegex(AssertionError, "ZIP identity"):
                fixture_module.extract(version, bytes(raw), Path(root))
            self.assertEqual(list(Path(root).iterdir()), [])

    def test_changed_fixture_and_swapped_manifest_declined(self):
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root) / "fixtures"
            shutil.copytree(FIXTURES, directory)
            cart = directory / "cart.json"
            original = cart.read_bytes()
            cart.write_bytes(original + b" ")
            with self.assertRaises(AssertionError):
                fixture_module.verify(directory)
            cart.write_bytes(original)
            manifest = json.loads((directory / "fixtures.json").read_text())
            manifest["files"]["cart"]["path"] = "dispatch.json"
            common.save(directory / "fixtures.json", manifest)
            with self.assertRaises(AssertionError):
                fixture_module.verify(directory)

    def test_only_allowlisted_native_files_are_extracted(self):
        version = json.loads((FIXTURES / "fixtures.json").read_text())["clientVersion"]
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root)
            fixture_module.extract(version, (FIXTURES / "original.zip").read_bytes(), directory)
            self.assertEqual({file.name for file in directory.iterdir()}, {"cart.json", "dispatch.json"})


class APIControls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.directory = Path(self.temp.name)
        self.api = api_module.API(FIXTURES, self.directory)
        self.thread = threading.Thread(target=self.api.server.serve_forever, kwargs={"poll_interval": 0.01})
        self.thread.start()

    def tearDown(self):
        self.api.release.set()
        self.api.server.shutdown()
        self.thread.join(2)
        self.api.server.server_close()
        self.temp.cleanup()

    def request(self, method, path, headers=None):
        connection = http.client.HTTPConnection("127.0.0.1", self.api.server.server_port, timeout=4)
        try:
            connection.request(method, path, headers=headers or {})
            response = connection.getresponse()
            return response.status, response.read()
        finally:
            connection.close()

    def test_sequential_unheld_cases_need_no_release(self):
        for case in ("cart", "dispatch"):
            self.api.configure({"case": case, "hold": False})
            status, body = self.request("GET", f"/api/v1/namespaces/{case}/pods?labelSelector=app%3D{case}")
            self.assertEqual(status, 200)
            value = json.loads(body)
            original = json.loads((FIXTURES / f"{case}.json").read_bytes())
            self.assertEqual(value["items"], original["items"])
            self.assertEqual(value["kind"], "PodList")
            self.assertFalse(self.api.snapshot()["blocked"])
            self.assertEqual(len(self.api.snapshot()["requests"]), 1)

    def test_blocked_request_cannot_be_reconfigured(self):
        self.api.configure({"case": "cart", "hold": True})
        replies = []
        waiter = threading.Thread(target=lambda: replies.append(self.request("GET", "/api/v1/namespaces/cart/pods")))
        waiter.start()
        self.assertTrue(self.api.waiting.wait(2))
        deadline = time.monotonic() + 2
        while not self.api.blocked.is_set() and time.monotonic() < deadline:
            time.sleep(0.001)
        with self.assertRaisesRegex(AssertionError, "still blocked"):
            self.api.configure({"case": "dispatch", "hold": False})
        self.api.release.set()
        waiter.join(3)
        self.assertEqual(replies[0][0], 200)
        self.api.configure({"case": "dispatch", "hold": False})

    def test_every_method_is_journaled_before_refusal(self):
        self.api.configure({"case": "cart"})
        methods = ("POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "TRACE", "UNKNOWN")
        for method in methods:
            status, _ = self.request(method, "/api/v1/namespaces/cart/pods?unexpected=1")
            self.assertEqual(status, 405)
        records = self.api.snapshot()["requests"]
        self.assertEqual([record["method"] for record in records], list(methods))
        self.assertTrue(all(record["query"] == "unexpected=1" for record in records))
        self.assertEqual(len((self.directory / "requests-1.jsonl").read_text().splitlines()), len(methods))

    def test_auth_values_never_reach_journal_or_files(self):
        sentinel = "synthetic-private-auth-value-that-must-not-be-retained"
        self.api.configure({"case": "cart"})
        self.request("GET", "/api?duplicate=one&duplicate=two", {"Authorization": "Bearer " + sentinel})
        value = self.api.snapshot()
        self.assertTrue(value["requests"][0]["headers"]["authorizationPresent"])
        self.assertEqual(value["requests"][0]["query"], "duplicate=one&duplicate=two")
        self.assertNotIn(sentinel, json.dumps(value))
        for file in self.directory.iterdir():
            self.assertNotIn(sentinel.encode(), file.read_bytes())

    def test_discovery_and_unknown_paths_are_observed(self):
        self.api.configure({"case": "cart"})
        for path, kind in (("/api", "APIVersions"), ("/apis", "APIGroupList"), ("/api/v1", "APIResourceList")):
            status, raw = self.request("GET", path)
            self.assertEqual((status, json.loads(raw)["kind"]), (200, kind))
        self.assertEqual(self.request("GET", "/unexpected")[0], 404)
        self.assertEqual([row["path"] for row in self.api.snapshot()["requests"]], ["/api", "/apis", "/api/v1", "/unexpected"])

    def test_full_request_multiset_preserves_query_duplicates_and_headers(self):
        row = {"method": "GET", "path": "/api/v1/pods", "query": "labelSelector=app%3Dcart", "headers": {"accept": "application/json"}}
        other = {**row, "path": "/api"}
        original = {"requests": [row, other]}
        self.assertEqual(client.request_set(original), client.request_set({"requests": [other, row]}))
        self.assertNotEqual(client.request_set(original), client.request_set({"requests": [row, other, row]}))
        for changed in ({**row, "query": "labelSelector=app%3Ddispatch"}, {**row, "method": "POST"},
                        {**row, "headers": {"accept": "application/vnd.kubernetes.protobuf"}}):
            self.assertNotEqual(client.request_set(original), client.request_set({"requests": [changed, other]}))


class NativeClientDiagnostics(unittest.TestCase):
    def observation(self, pid, second=1, year=2026, structured=False):
        moment = datetime.datetime(year, 12, 7, 17, 33, second, 123456, tzinfo=datetime.timezone.utc)
        micros = int(moment.timestamp() * 1_000_000)
        stamp = moment.strftime("%m%d %H:%M:%S.%f")
        message = ('request.go:1198] "Unexpected error when reading response body" err="unexpected EOF"' if structured
                   else "request.go:1332] Unexpected error when reading response body: unexpected EOF")
        raw = (f"E{stamp} {pid:7d} {message}\n".encode()
               + b'{"kind":"List","items":[]}\nerror: unexpected EOF\n')
        return raw, {"id": "partial", "mode": "partial", "status": 1, "process": {"pid": pid},
                     "observationWindow": {"timezone": "UTC", "startedAtUnixUs": micros - 1000,
                                           "finishedAtUnixUs": micros + 1000}}

    def test_live_partial_error_binds_only_timestamp_and_padded_pid(self):
        before, old = self.observation(4423)
        after, new = self.observation(12345, second=5)
        result = client.compare_native_output(old, new, before, after)
        self.assertFalse(result["rawBytesEqual"])
        self.assertTrue(result["allOtherBytesEqual"])
        for raw, observed in ((before, result["before"]), (after, result["after"])):
            for field in observed["fields"].values():
                self.assertEqual(raw[field["start"]:field["end"]].hex(), field["rawHex"])
        self.assertEqual(result["beforeSha256"], common.sha(before))
        self.assertEqual(result["afterSha256"], common.sha(after))

    def test_partial_error_refuses_unbound_fields_and_any_other_change(self):
        before, old = self.observation(4423)
        after, new = self.observation(4808, second=5)
        changed_receipts = []
        for field in ("pid", "window", "year", "timezone", "missing-window"):
            altered = copy.deepcopy(new)
            if field == "pid":
                altered["process"]["pid"] += 1
            elif field == "window":
                altered["observationWindow"]["startedAtUnixUs"] += 2000
                altered["observationWindow"]["finishedAtUnixUs"] += 2000
            elif field == "year":
                altered["observationWindow"]["startedAtUnixUs"] = old["observationWindow"]["startedAtUnixUs"]
                altered["observationWindow"]["finishedAtUnixUs"] += 366 * 86400 * 1_000_000
            elif field == "timezone":
                altered["observationWindow"]["timezone"] = "local"
            else:
                del altered["observationWindow"]
            changed_receipts.append(altered)
        for altered in changed_receipts:
            with self.assertRaises((AssertionError, KeyError)):
                client.compare_native_output(old, altered, before, after)
        variants = [after.replace(b"request.go:1332", b"request.go:1333"),
                    after.replace(b'"List"', b'"Lost"'),
                    after.replace(b"error: unexpected EOF", b"error: changed EOF"),
                    after.replace(b"   4808", b"  04808"),
                    after + after.split(b"\n", 1)[0] + b"\n",
                    b" " + after]
        for changed in variants:
            with self.assertRaises(AssertionError):
                client.compare_native_output(old, new, before, changed)

    def test_other_native_errors_keep_raw_equality(self):
        before, old = self.observation(4423)
        after, new = self.observation(4808, second=5)
        old["mode"] = new["mode"] = "warning"
        with self.assertRaises(AssertionError):
            client.compare_native_output(old, new, before, after)
        result = client.compare_native_output(old, new, before, before)
        self.assertEqual(result, {"kind": "byte-exact", "rawBytesEqual": True})

    def test_structured_native_error_keeps_the_same_field_boundary(self):
        before, old = self.observation(4715, structured=True)
        after, new = self.observation(5094, second=5, structured=True)
        result = client.compare_native_output(old, new, before, after)
        self.assertTrue(result["allOtherBytesEqual"])
        self.assertFalse(result["rawBytesEqual"])
        changed = after.replace(b'err="unexpected EOF"', b'err="changed EOF"')
        with self.assertRaises(AssertionError):
            client.compare_native_output(old, new, before, changed)
        legacy, legacy_receipt = self.observation(5094, second=5)
        with self.assertRaises(AssertionError):
            client.compare_native_output(old, legacy_receipt, before, legacy)


class ProcessAndTransport(unittest.TestCase):
    def test_ready_pid_is_invisible_until_the_write_completes(self):
        emitter = importlib.import_module("kubectl-native-emitter")
        write_text = Path.write_text
        for mode in ("closed-after-start", "kill-during", "kill-after"):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as root:
                directory = Path(root)
                config, area = directory / "config.json", directory / "run"
                fixture = directory / "body"
                fixture.write_bytes(b"x" * 80000)
                replay.configure(config, area, fixture, mode)
                (area / "release").touch()
                ready = area / "ready"
                observations = []

                def paused_write(path, text, *args, **kwargs):
                    # Deterministically give the reader its turn after creation,
                    # before the PID bytes would reach the filesystem.
                    if text == str(os.getpid()):
                        path.touch(exist_ok=False)
                        observations.append(ready.is_file())
                    return write_text(path, text, *args, **kwargs)

                with patch.dict(os.environ, {"KUBECTL_NATIVE_REPLAY_CONFIG": str(config)}), \
                     patch.object(Path, "write_text", paused_write), patch.object(emitter, "write") as output, \
                     patch.object(emitter.signal, "signal"):
                    self.assertEqual(emitter.main(), 0)
                self.assertEqual(observations, [False])
                self.assertEqual(ready.read_text(), str(os.getpid()))
                self.assertEqual(b"".join(call.args[1] for call in output.call_args_list if call.args[0] == 1),
                                 fixture.read_bytes())

    def test_delayed_complete_reader_preserves_supplied_blocking_and_nonblocking_flags(self):
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root)
            env, _ = self.replay_environment(directory, "/bin/zsh")
            pairs = descriptors.prove("/bin/zsh", "/bin/zsh", env, FIXTURES / "cart.json", directory / "delayed")
            self.assertEqual([pair["nonblockingSupplied"] for pair in pairs], [False, True])
            for pair in pairs:
                for row in pair["rows"]:
                    self.assertEqual(bool(row["suppliedFlags"] & os.O_NONBLOCK), pair["nonblockingSupplied"])
                    altered = copy.deepcopy(row)
                    altered["snapshot"]["fds"]["2"]["flags"] ^= os.O_NONBLOCK
                    with self.assertRaisesRegex(AssertionError, "descriptor flags changed"):
                        descriptors.verify(altered)
                    altered = copy.deepcopy(row)
                    altered["snapshot"]["fds"]["1"]["inode"] += 1
                    with self.assertRaisesRegex(AssertionError, "rebound"):
                        descriptors.verify(altered)

    def replay_environment(self, directory, shell):
        native = directory / "native"
        native.mkdir()
        executable = native / "kubectl"
        executable.write_text(Path(__file__).with_name("kubectl-native-emitter.py").read_text().replace(
            "#!/usr/bin/env python3", "#!" + sys.executable, 1))
        executable.chmod(0o755)
        env = common.environment(directory, shell, native)
        env["KUBECTL_NATIVE_REPLAY_CONFIG"] = str(directory / "config.json")
        return env, executable

    def test_redirect_comparison_keeps_identical_command_and_raw_streams(self):
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root)
            env, _ = self.replay_environment(directory, "/bin/bash")
            fixture = FIXTURES / "cart.json"
            rows = [replay.stream_case(env, "/bin/bash", directory / phase, fixture, "signal-term", "redirect", False)
                    for phase in ("before", "after")]
            replay.compare_streams({"signal-term-redirect": rows[0]}, {"signal-term-redirect": rows[1]})
            self.assertEqual(rows[0]["command"], rows[1]["command"])
            self.assertIn(str(directory / "stream-redirect.stdout"), rows[0]["command"])
            for phase in ("before", "after"):
                self.assertEqual((directory / phase / "signal-term-redirect/stdout.bin").read_bytes(), fixture.read_bytes()[:4096])
            for field in ("command", "stderr", "status"):
                altered = copy.deepcopy(rows[1])
                if field == "stderr":
                    altered[field]["sha256"] = common.sha(b"changed shell diagnostic")
                elif field == "command":
                    altered[field] += " changed-redirection"
                else:
                    altered[field] += 1
                with self.assertRaises(AssertionError):
                    replay.compare_streams({"signal-term-redirect": rows[0]}, {"signal-term-redirect": altered})

    def test_ctrl_c_gate_drains_full_native_prefix_into_same_pending_buffer(self):
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root)
            env, executable = self.replay_environment(directory, "/bin/zsh")
            area, fixture = directory / "case", FIXTURES / "cart.json"
            replay.configure(Path(env["KUBECTL_NATIVE_REPLAY_CONFIG"]), area, fixture, "kill-during")
            with common.Session("/bin/zsh", env) as terminal:
                pending = terminal.pending
                terminal.last_command = shlex.quote(str(executable)) + " " + shlex.join(faults.ARGS)
                os.write(terminal.fd, (terminal.last_command + "\n").encode())
                drained = faults.wait_ready(terminal, area / "ready")
                same_buffer, observed = terminal.pending is pending, bytes(pending)
                os.write(terminal.fd, b"\x03")
                body, status = terminal.receive()
            self.assertTrue(same_buffer)
            self.assertEqual(drained, 32768)
            self.assertEqual(observed, fixture.read_bytes()[:32768])
            self.assertEqual(status, 130)
            self.assertEqual(body[:32768], fixture.read_bytes()[:32768])

    def test_signal_gate_eof_eio_and_timeout_preserve_pending(self):
        with tempfile.TemporaryDirectory() as root:
            for failure in ("eof", "eio", "timeout"):
                read, write = os.pipe()
                terminal = common.Session.__new__(common.Session)
                terminal.fd, terminal.pid, terminal.shell = read, os.getpid(), "/bin/zsh"
                terminal.onlcr, terminal.last_command = False, "controlled-gate"
                terminal.pending = bytearray(b"already observed\x00\xff")
                try:
                    if failure == "eof":
                        os.close(write)
                        write = None
                    with contextlib.ExitStack() as stack:
                        if failure == "eio":
                            stack.enter_context(patch.object(faults.select, "select", return_value=([read], [], [])))
                            stack.enter_context(patch.object(faults.os, "read", side_effect=OSError(errno.EIO, "closed PTY")))
                        with self.assertRaises(AssertionError) as caught:
                            faults.wait_ready(terminal, Path(root) / "missing-ready", timeout=0.04)
                    self.assertEqual(caught.exception.args[0][2], b"already observed\x00\xff")
                finally:
                    os.close(read)
                    if write is not None:
                        os.close(write)

    def test_zsh_login_declines_global_completion_before_interactive_startup(self):
        with tempfile.TemporaryDirectory() as root:
            env = common.environment(Path(root), "/bin/zsh", Path("/usr/bin"))
            # zprofile runs before global zshrc; a late zshrc assignment would
            # still permit the interactive compinit question observed in CI.
            (Path(env["HOME"]) / ".zprofile").write_text(
                "[[ $skip_global_compinit == 1 ]] || { print -r -- 'completion fixture was too late'; exit 73; }\n")
            with common.Session("/bin/zsh", env) as terminal:
                body, status = terminal.command("printf '%s:%s\\n' \"$skip_global_compinit\" \"${+functions[compdef]}\"")
            self.assertEqual((body, status), (b"1:0\n", 0))

    def test_startup_timeout_preserves_bytes_and_reaps_owned_shell(self):
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root)
            env = common.environment(directory, "/bin/bash", Path("/usr/bin"))
            startup = Path(env["HOME"]) / ".bashrc"
            startup.write_text(startup.read_text() + "PS1=$'unexpected-prompt:\\377'\n")
            receive, pids = common.Session.receive, []

            def short_receive(session, timeout=35):
                pids.append(session.pid)
                return receive(session, timeout=0.2)

            with patch.object(common.Session, "receive", short_receive):
                with self.assertRaisesRegex(AssertionError, "installed PTY command timed out") as caught:
                    common.Session("/bin/bash", env)
            reason, identity, pending = caught.exception.args[0]
            self.assertEqual(identity["shell"], "/bin/bash")
            self.assertEqual(identity["argv"], ["/bin/bash", "-il"])
            self.assertEqual((identity["phase"], identity["onlcr"]), ("startup", False))
            self.assertEqual(pending, b"unexpected-prompt:\xff")
            self.assertEqual(pids, [identity["pid"]])
            with self.assertRaises(ChildProcessError):
                os.waitpid(pids[0], os.WNOHANG)

    def test_bash_login_uses_owned_framing_without_line_editing(self):
        with tempfile.TemporaryDirectory() as root:
            env = common.environment(Path(root), "/bin/bash", Path("/usr/bin"))
            with common.Session("/bin/bash", env) as terminal:
                body, status = terminal.command("printf 'PS0=<%s>\\n' \"$PS0\"; set -o")
            self.assertEqual(status, 0)
            self.assertTrue(body.startswith(b"PS0=<>\n"))
            options = dict(line.split() for line in body.splitlines()[1:])
            self.assertEqual((options[b"emacs"], options[b"vi"]), (b"off", b"off"))

    def test_live_process_argv_identity_and_negative_controls(self):
        code = "import sys; print('ready', flush=True); sys.stdin.buffer.read(1)"
        args = ["-c", code]
        child = subprocess.Popen([sys.executable, *args], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        try:
            self.assertEqual(child.stdout.readline(), b"ready\n")
            snapshot = common.process_snapshot(os.getpid(), Path(sys.executable), args)
            self.assertEqual(snapshot["pid"], child.pid)
            self.assertEqual(snapshot["argv"][1:], args)
            self.assertTrue(snapshot["startTimeTicks"].isdecimal())
            with self.assertRaisesRegex(AssertionError, "argv changed"):
                common.process_snapshot(os.getpid(), Path(sys.executable), ["-c", "different"])
            with self.assertRaises(AssertionError):
                common.process_snapshot(os.getpid(), Path("/bin/false"), args)
        finally:
            child.communicate(b"x", timeout=3)

    def test_bash_zsh_pty_preserves_bytes_and_real_onlcr(self):
        payload = b"plain\nUTF-8: caf\xc3\xa9\nraw:\x00\xff\n"
        for shell in ("/bin/bash", "/bin/zsh"):
            self.assertTrue(Path(shell).is_file(), "offline transport check requires both shells")
            with tempfile.TemporaryDirectory() as root:
                directory = Path(root)
                env = common.environment(directory, shell, Path("/usr/bin"))
                file = directory / "bytes.bin"
                file.write_bytes(payload)
                for onlcr in (False, True):
                    with common.Session(shell, env, onlcr=onlcr) as terminal:
                        body, status = terminal.command("cat " + str(file))
                    self.assertEqual(status, 0)
                    # This known test input checks kernel behavior; production
                    # proof records themselves are never normalized.
                    self.assertEqual(body, payload.replace(b"\n", b"\r\n") if onlcr else payload)

    def test_replay_partial_stdout_failure_and_signal_remain_distinct(self):
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root)
            env = common.environment(directory, "/bin/bash", Path("/usr/bin"))
            env["KUBECTL_NATIVE_REPLAY_CONFIG"] = str(directory / "config.json")
            emitter = Path(__file__).with_name("kubectl-native-emitter.py")
            for mode, code in (("partial-failure", 17), ("signal-int", -2), ("signal-term", -15)):
                area = directory / mode
                replay.configure(directory / "config.json", area, FIXTURES / "cart.json", mode)
                result = common.run([sys.executable, str(emitter), "get", "pods", "-n", "cart", "-l", "app=cart", "-o", "json"], env)
                self.assertEqual(result.returncode, code)
                self.assertEqual(result.stdout, (area / "original.stdout").read_bytes())
                self.assertEqual(result.stderr, (area / "original.stderr").read_bytes())
                replay.journal(area, 1)


def diagnostic_reply(inode=77, sequence=11, port=9, peer=78, queued=0, cookie=(10, 20), extra=b""):
    payload = struct.pack("=BBBBIII", socket.AF_UNIX, socket.SOCK_STREAM, 1, 0, inode, *cookie)
    if peer is not None:
        payload += struct.pack("=HHI", 8, 2, peer)
    payload += struct.pack("=HHII", 12, 4, queued, 0) + extra
    return struct.pack("=IHHII", 16 + len(payload), 20, 0, sequence, port) + payload


class ExchangeWitness(unittest.TestCase):
    def test_pending_queue_does_not_qualify_after_exchange_deadline(self):
        good = {"releaseMonotonicNs": 1_000_000_000, "killCallBeforeNs": 1_900_000_000,
                "killCallAfterNs": 2_000_000_000, "terminalStillEmpty": True, "queuedBytes": 16384}
        exchange.assert_deadline(good)
        for bad in ({**good, "killCallAfterNs": 2_500_000_000},
                    {**good, "killCallAfterNs": 3_100_000_000},
                    {**good, "terminalStillEmpty": False},
                    {**good, "killCallBeforeNs": 999_999_999}):
            with self.assertRaises(AssertionError):
                exchange.assert_deadline(bad)

    def test_raw_diagnostic_identity_and_empty_queue(self):
        raw = diagnostic_reply()
        value = exchange.decode(raw, 77, 11, 9)
        self.assertEqual((value["peerInode"], value["queuedBytes"], value["cookie"]), (78, 0, [10, 20]))
        full = exchange.decode(diagnostic_reply(queued=16384), 77, 11, 9)
        self.assertEqual(full["queuedBytes"], 16384)

    def test_partial_duplicate_or_wrong_identity_reply_declined(self):
        raw = diagnostic_reply()
        for changed, inode, seq, port in ((raw[:-1], 77, 11, 9), (raw + b"\0", 77, 11, 9),
                                         (raw, 79, 11, 9), (raw, 77, 12, 9), (raw, 77, 11, 10),
                                         (diagnostic_reply(extra=struct.pack("=HHI", 8, 2, 99)), 77, 11, 9)):
            with self.assertRaises(AssertionError):
                exchange.decode(changed, inode, seq, port)

    def test_kernel_cookie_mismatch_is_declined(self):
        class Diagnostic:
            def __enter__(self): return self
            def __exit__(self, *_): pass
            def bind(self, _): pass
            def settimeout(self, _): pass
            def getsockname(self): return (9, 0)
            def sendto(self, data, _):
                self.seq = struct.unpack_from("=I", data, 8)[0]
                return len(data)
            def recvmsg(self, _): return diagnostic_reply(sequence=self.seq, cookie=(10, 21)), [], 0, (0, 0)
        with patch.object(exchange.socket, "socket", return_value=Diagnostic()):
            with self.assertRaisesRegex(AssertionError, "cookie changed"):
                exchange.query(77, [10, 20])

    def test_peer_generation_and_fd_substitution_declined(self):
        collector = {"pid": 1, "parent": 0, "startTimeTicks": "4", "tasks": {1: "4"}}
        broker = {"pid": 2, "parent": 1, "startTimeTicks": "5", "tasks": {2: "5"}}
        reader = {"pid": 1, "fd": 20, "device": 9, "inode": 77}
        binding = {"collector": collector, "broker": broker, "reader": reader,
                   "writer": {"pid": 2, "fd": 1, "device": 9, "inode": 78},
                   "initialReader": {"cookie": [10, 20]}, "initialWriter": {"cookie": [11, 21]}}
        value = exchange.decode(diagnostic_reply(peer=None, queued=32), 77, 11, 9)
        identities = lambda pid, **_: collector if pid == 1 else broker
        with patch.object(exchange, "process", side_effect=identities), patch.object(exchange, "endpoint", return_value=reader), \
                patch.object(exchange, "query", return_value=value):
            self.assertTrue(exchange.observe(binding)["exchangeStarted"])
            with patch.object(exchange, "query", return_value={**value, "queuedBytes": 0}):
                self.assertFalse(exchange.observe(binding)["exchangeStarted"])
            with patch.object(exchange, "query", return_value={**value, "peerInode": 99}):
                with self.assertRaisesRegex(AssertionError, "peer changed"):
                    exchange.observe(binding)
            with patch.object(exchange, "endpoint", return_value={**reader, "inode": 88}):
                with self.assertRaisesRegex(AssertionError, "FD was rebound"):
                    exchange.observe(binding)
            with patch.object(exchange, "process", return_value={**collector, "startTimeTicks": "999"}):
                with self.assertRaisesRegex(AssertionError, "generation"):
                    exchange.observe(binding)

    def test_live_socketpair_queue_is_not_consumed(self):
        if not REQUIRE_SOCK_DIAG:
            self.skipTest("live SOCK_DIAG is mandatory in Linux CI via --require-sock-diag; unavailable in local sandbox")
        read, write = socket.socketpair()
        try:
            inode, peer = os.fstat(read.fileno()).st_ino, os.fstat(write.fileno()).st_ino
            first = exchange.query(inode)
            self.assertEqual((first["peerInode"], first["queuedBytes"]), (peer, 0))
            original = b"queued native proof bytes\0\xff"
            write.sendall(original)
            queued = exchange.query(inode, first["cookie"])
            self.assertEqual(queued["queuedBytes"], len(original))
            write.close()
            closed = exchange.query(inode, first["cookie"])
            self.assertEqual(closed["queuedBytes"], len(original))
            self.assertEqual(read.recv(len(original) + 1), original)
            self.assertEqual(exchange.query(inode, first["cookie"])["queuedBytes"], 0)
        finally:
            read.close()
            write.close()


class PTYLaunchSignals(unittest.TestCase):
    def observe(self, deliberate_ignore=False):
        if sys.platform != "linux" or not Path("/bin/bash").is_file():
            self.skipTest("Linux Bash process signal dispositions")
        signals = (signal.SIGPIPE, signal.SIGXFSZ)
        controller = {number: signal.getsignal(number) for number in signals}
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root)
            native = directory / "native"
            native.mkdir()
            env = common.environment(directory, "/bin/bash", native)
            with contextlib.closing(common.Session("/bin/bash", env)) as terminal:
                if deliberate_ignore:
                    self.assertEqual(terminal.command("trap '' PIPE XFSZ"), (b"", 0))
                output, status = terminal.command("/bin/cat /proc/self/status")
                self.assertEqual(status, 0)
        self.assertEqual({number: signal.getsignal(number) for number in signals}, controller,
                         "the PTY launcher must not change controller dispositions")
        fields = dict(line.split(b":", 1) for line in output.splitlines() if b":" in line)
        ignored = int(fields[b"SigIgn"].strip(), 16)
        return {number: bool(ignored & (1 << (number - 1))) for number in signals}

    def test_python_runtime_ignores_are_default_only_in_the_child(self):
        self.assertEqual(self.observe(), {signal.SIGPIPE: False, signal.SIGXFSZ: False})

    def test_explicit_shell_ignores_are_still_preserved(self):
        self.assertEqual(self.observe(deliberate_ignore=True), {signal.SIGPIPE: True, signal.SIGXFSZ: True})


def main():
    global FIXTURES, REQUIRE_SOCK_DIAG
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fixtures", type=Path, required=True)
    parser.add_argument("--receipt", type=Path)
    parser.add_argument("--only")
    parser.add_argument("--require-sock-diag", action="store_true")
    args = parser.parse_args()
    FIXTURES = args.fixtures.resolve()
    REQUIRE_SOCK_DIAG = args.require_sock_diag
    suite = unittest.defaultTestLoader.loadTestsFromName(args.only, sys.modules[__name__]) if args.only else unittest.defaultTestLoader.loadTestsFromModule(sys.modules[__name__])
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if args.receipt:
        common.save(args.receipt, {"schema": "hugr-lean/kubectl-native-offline-tests/1", "tests": result.testsRun,
            "failures": len(result.failures), "errors": len(result.errors), "skips": len(result.skipped),
            "failureDetails": [{"test": str(test), "traceback": trace} for test, trace in result.failures + result.errors],
            "fixtureManifestSha256": common.sha((FIXTURES / "fixtures.json").read_bytes()),
            "externalModelRequests": 0, "nativeKubectlInvocations": 0, "ptrace": False,
            "sockDiagRequired": REQUIRE_SOCK_DIAG})
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    sys.exit(main())
