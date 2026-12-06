#!/usr/bin/env python3
"""Pure collector controls; authored traces/forms are not comparator evidence."""
import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("collector", Path(__file__).with_name("kubectl-pods-leanctx-capture.py"))
collector = importlib.util.module_from_spec(spec)
spec.loader.exec_module(collector)
START = 1_700_000_000_000


class RelayControls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="collector-test-")
        self.addCleanup(self.temp.cleanup)
        self.relay = Path(self.temp.name)
        self.form = {"connection": "leanctx-kubectl-checkout", "toolName": "ctx_shell", "method": "tools/call", "mode": "form",
                     "elicitationId": "actual-id", "expiresAt": START + 600_000,
                     "message": "Approval fixture\n\nCommand: " + collector.native_command("checkout") + "\n\nFull unchanged form.",
                     "requestedSchema": {"type": "object", "properties": {"decision": {"type": "string", "enum": ["once", "deny"]}},
                                         "required": ["decision"]}}
        self.raw = collector.encoded({"elicitationPending": self.form})
        with patch.dict(os.environ, {"GITHUB_RUN_ID": "123", "GITHUB_RUN_ATTEMPT": "1", "CANDIDATE_SHA": "a" * 40}):
            self.envelope = collector.relay_envelope("checkout", self.raw, self.form, "session-1", START, 65,
                                                     clock=lambda: START / 1000 + 2, monotonic=lambda: 12)
        self.response = {"schema": "hugr-lean/mcp-human-response/1", **{key: self.envelope[key] for key in collector.BINDINGS},
                         "choice": "once"}
        self.response_raw = collector.encoded(self.response)
        blob = hashlib.sha1(b"blob " + str(len(self.response_raw)).encode() + b"\0" + self.response_raw).hexdigest()
        self.delivery = {"schema": "hugr-lean/mcp-human-relay-receipt/1", "status": "delivered", "choice": "once",
                         **{key: self.envelope[key] for key in collector.BINDINGS}, "deadlineAtUnixMs": self.envelope["deadlineAtUnixMs"],
                         "deliveredAtUnixMs": START + 1000, "response": {"responseSha256": collector.digest(self.response_raw),
                         "responseBytes": len(self.response_raw), "gitBlobSha": blob, "gitCommitSha": "b" * 40}}

    def test_original_window_and_literal_request_are_bound(self):
        self.assertEqual(self.envelope["createdAtUnixMs"], START)
        self.assertEqual(self.envelope["deadlineAtUnixMs"], START + 55_000)
        self.assertEqual(self.envelope["requestSha256"], collector.digest(self.raw))
        self.assertEqual(self.envelope["requestId"], "actual-id")
        self.assertEqual(self.envelope["choices"], ["once", "decline", "cancel"])
        self.assertEqual(self.envelope["cwd"], str(collector.ROOT))

    def test_no_deadline_renewal_and_no_command_prefix_suffix_or_second_command(self):
        with patch.dict(os.environ, {"GITHUB_RUN_ID": "123", "GITHUB_RUN_ATTEMPT": "1", "CANDIDATE_SHA": "a" * 40}):
            shorter = collector.relay_envelope("checkout", self.raw, self.form, "session-1", START, 15,
                                                clock=lambda: START / 1000 + 2, monotonic=lambda: 12)
            self.assertEqual(shorter["deadlineAtUnixMs"], START + 5000)
            for message in (self.form["message"] + "\nCommand: other", self.form["message"].replace(" --show-events=true", " --show-events=true; echo extra")):
                changed = self.form | {"message": message}
                with self.subTest(message=message), self.assertRaises(collector.mailbox.MailboxError):
                    collector.relay_envelope("checkout", collector.encoded({"elicitationPending": changed}), changed,
                                             "session-1", START, 65, clock=lambda: START / 1000 + 2, monotonic=lambda: 12)

    def test_response_must_match_every_binding_and_explicit_choice(self):
        self.assertEqual(collector.validate_choice(self.response_raw, self.envelope, START + 2000), "once")
        for key in collector.BINDINGS:
            changed = self.response | {key: "different"}
            with self.subTest(key=key), self.assertRaises(collector.mailbox.MailboxError):
                collector.validate_choice(collector.encoded(changed), self.envelope, START + 2000)
        for changed in (self.response | {"choice": "ack"}, self.response | {"approved": True}, self.response | {"_meta": {"human": True}}):
            with self.subTest(changed=changed), self.assertRaises(collector.mailbox.MailboxError):
                collector.validate_choice(collector.encoded(changed), self.envelope, START + 2000)
        with self.assertRaises(collector.mailbox.MailboxError):
            collector.validate_choice(self.response_raw, self.envelope, START + 55_000)

    def test_delivery_hash_blob_status_and_bindings_are_required(self):
        collector.validate_delivery(self.response_raw, collector.encoded(self.delivery), self.envelope, "once")
        changed_values = [self.delivery | {"status": "pending"}, self.delivery | {"choice": "decline"}, self.delivery | {"requestId": "other"},
                          self.delivery | {"deliveredAtUnixMs": START + 55_000}]
        for key in ("responseSha256", "gitBlobSha", "gitCommitSha", "responseBytes"):
            changed = copy.deepcopy(self.delivery)
            changed["response"][key] = "wrong"
            changed_values.append(changed)
        for changed in changed_values:
            with self.subTest(changed=changed), self.assertRaises(collector.mailbox.MailboxError):
                collector.validate_delivery(self.response_raw, collector.encoded(changed), self.envelope, "once")

    def test_delivery_marker_and_single_consumption_pin_both_files(self):
        (self.relay / "response.json").write_bytes(self.response_raw)
        delivery_raw = collector.encoded(self.delivery)
        (self.relay / "delivery.json").write_bytes(delivery_raw)
        (self.relay / "DELIVERED").write_bytes(b"")
        options = {"clock": lambda: START / 1000 + 2, "monotonic": lambda: 12, "sleep": lambda _: self.fail("Unexpected wait")}
        self.assertEqual(collector.await_choice(self.relay, self.envelope, 65, **options), "once")
        consumed = json.loads((self.relay / "consumed.json").read_text())
        self.assertEqual(consumed["responseSha256"], collector.digest(self.response_raw))
        self.assertEqual(consumed["deliverySha256"], collector.digest(delivery_raw))
        with self.assertRaises(FileExistsError):
            collector.await_choice(self.relay, self.envelope, 65, **options)

    def test_expiry_does_not_consume_even_when_files_exist(self):
        (self.relay / "DELIVERED").write_bytes(b"")
        with self.assertRaises(collector.mailbox.MailboxError):
            collector.await_choice(self.relay, self.envelope, 65, clock=lambda: START / 1000 + 55, monotonic=lambda: 65)
        self.assertFalse((self.relay / "consumed.json").exists())


class ObservationControls(unittest.TestCase):
    def test_actual_tool_schema_and_required_fields(self):
        tool = {"name": "ctx_shell", "inputSchema": {"type": "object", "properties": {"command": {"type": "string"}, "cwd": {"type": "string"}}}}
        self.assertEqual(collector.shell_tool({"tools": [tool]}), tool)
        for result in ({"tools": []}, {"tools": [tool, tool]}, {"tools": [tool | {"inputSchema": tool["inputSchema"] | {"required": ["env"]}}]}):
            with self.subTest(result=result), self.assertRaises(collector.mailbox.MailboxError):
                collector.shell_tool(result)

    def test_complete_json_retains_structured_metadata_and_annotations(self):
        value = {"content": [{"type": "text", "text": "Original: opaque-hint\n  Ready:          False\n", "annotations": {"audience": ["assistant"]}}],
                 "isError": False, "structuredContent": {"diagnostic": "retain"}, "_meta": {"trace": "retain"}, "extra": "retain"}
        raw = collector.encoded(value)
        self.assertEqual(collector.complete_result(raw), value)
        self.assertEqual(collector.encoded(collector.complete_result(raw)), raw)
        for changed in (value | {"isError": True}, value | {"error": {}}, value | {"elicitationPending": {}}, value | {"content": []}):
            with self.subTest(changed=changed), self.assertRaises(collector.mailbox.MailboxError):
                collector.complete_result(collector.encoded(changed))

    def test_native_exit_stderr_argv_and_execution_count_are_independent_of_iserror(self):
        valid = {"argv": collector.native_command("checkout").split(" "), "status": 0, "stdout": b"source\n", "stderr": b"", "pid": 123, "threads": [123]}
        self.assertEqual(collector.native_source([valid], "checkout"), valid)
        for runs in ([], [valid, valid], [valid | {"status": 1}], [valid | {"stderr": b"warning"}],
                     [valid | {"argv": valid["argv"] + ["--extra"]}], [valid | {"stdout": b"\xff"}]):
            with self.subTest(runs=runs), self.assertRaises((collector.mailbox.MailboxError, UnicodeError)):
                collector.native_source(runs, "checkout")

    def test_native_trace_payloads_outside_stdout_stderr_are_not_published(self):
        def quoted(value):
            return '"' + "".join("\\x" + format(byte, "02x") for byte in value) + '"'
        with tempfile.TemporaryDirectory() as root:
            root = Path(root)
            prefix, binary, area = root / "private", root / "kubectl", root / "public"
            area.mkdir()
            argv = ", ".join(quoted(item.encode()) for item in collector.native_command("checkout").split(" "))
            secret = b"authored-network-sentinel-never-export"
            lines = [f"1.000000 execve({quoted(str(binary).encode())}, [{argv}], 0x123 /* 4 vars */) = 0",
                     f"1.010000 write(3, {quoted(secret)}, {len(secret)}) = {len(secret)}",
                     f"1.020000 write(1, {quoted(b'original stdout')}, 15) = 15", "1.030000 exit_group(0) = ?"]
            Path(str(prefix) + ".123").write_text("\n".join(lines) + "\n")
            runs = collector.retain_native(prefix, binary, area)
            self.assertEqual(collector.native_source(runs, "checkout")["stdout"], b"original stdout")
            files = list(area.iterdir())
            self.assertFalse(any("strace" in file.name for file in files))
            self.assertTrue(all(secret not in file.read_bytes() for file in files))
            receipt = json.loads((area / "native-processes.json").read_text())[0]
            self.assertEqual(receipt["privateTraces"][0]["published"], False)
            self.assertEqual(receipt["privateTraces"][0]["sha256"], collector.digest(Path(str(prefix) + ".123").read_bytes()))


if __name__ == "__main__":
    unittest.main(verbosity=2)
