#!/usr/bin/env python3
"""SYNTHETIC state tests; subprocesses are mocked, no MCP or authorization occurs."""
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.dont_write_bytecode = True
SOURCE = Path(__file__).with_name("kubectl-pods-mcp-client.py")
spec = importlib.util.spec_from_file_location("synthetic_mcp_client_under_test", SOURCE)
client_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(client_module)


def form(identifier="SYNTHETIC-first"):
    return {"elicitationPending": {
        "elicitationId": identifier, "connection": "SYNTHETIC", "method": "tools/call",
        "toolName": "SYNTHETIC-tool", "mode": "form", "message": "SYNTHETIC: no authority is granted",
        "requestedSchema": {"type": "object", "properties": {
            "decision": {"type": "string", "enum": ["once", "deny"]}}, "required": ["decision"]},
        "expiresAt": 1600000, "origin": {"SYNTHETIC": "opaque"},
        "_meta": {"SYNTHETIC": "must remain unchanged"}}}


def literal(value):
    return b" \n" + json.dumps(value, ensure_ascii=False).encode() + b"\n"


class ClientStateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="synthetic-mcp-state-")
        self.addCleanup(self.temp.cleanup)
        self.run_patch = mock.patch.object(client_module.subprocess, "run",
            side_effect=AssertionError("SYNTHETIC test attempted an unexpected process"))
        self.run = self.run_patch.start()
        self.addCleanup(self.run_patch.stop)
        self.clock_patch = mock.patch.object(client_module.time, "monotonic", return_value=100.0)
        self.clock = self.clock_patch.start()
        self.addCleanup(self.clock_patch.stop)
        self.wall_patch = mock.patch.object(client_module.time, "time", return_value=1000.0)
        self.wall_patch.start()
        self.addCleanup(self.wall_patch.stop)
        self.client = client_module.OfficialMcpClient.__new__(client_module.OfficialMcpClient)
        c = self.client
        c.name, c.node, c.mcpdo = "SYNTHETIC", "SYNTHETIC-node", Path("SYNTHETIC-client")
        c.output = c.cwd = Path(self.temp.name)
        c._env = {"PATH": "SYNTHETIC"}
        c._pending = c._pending_deadline = c._pending_tool = c._pending_raw = c._last_stdout = None
        c._connected, c._closed, c._failed = True, False, False
        c._counter, c._commands = 0, []

    def park(self):
        value = form()
        self.client._last_stdout = literal(value)
        self.client._capture_pending(value, "SYNTHETIC-tool", 100.0)

    def fake_result(self, value):
        self.run.side_effect = None
        self.run.return_value = subprocess.CompletedProcess(["SYNTHETIC"], 0, literal(value), b"")

    def test_original_deadline_raw_bytes_and_metadata_survive(self):
        value = form()
        self.fake_result(value)
        result = self.client.call("SYNTHETIC-tool", {"SYNTHETIC": True})
        self.assertEqual(result, value)
        self.assertEqual(self.client.pending_deadline, 155.0)
        self.assertEqual(self.client.pending_raw, literal(value))
        self.assertEqual((self.client.output / "001-tool-call.stdout.json").read_bytes(), literal(value))
        exposed = self.client.pending
        exposed["_meta"]["SYNTHETIC"] = "modified copy"
        self.assertEqual(self.client.pending, value["elicitationPending"])
        self.assertEqual(self.run.call_args.kwargs["timeout"], 30)

    def test_expired_form_starts_no_process(self):
        self.park()
        self.clock.return_value = 155.0
        with self.assertRaisesRegex(ValueError, "expired"):
            self.client.respond("SYNTHETIC-first", "once")
        self.run.assert_not_called()

    def test_explicit_answer_is_consumed_before_delivery(self):
        self.park()
        result = {"content": [{"type": "text", "text": "SYNTHETIC: no command executed"}], "isError": False}
        def finish(argv, **kwargs):
            self.assertIsNone(self.client.pending)
            self.assertEqual(argv[-3:], ["elicitation/respond", "SYNTHETIC-first", '{"decision":"once"}'])
            self.assertEqual(kwargs["timeout"], 120)
            return subprocess.CompletedProcess(argv, 0, literal(result), b"")
        self.run.side_effect = finish
        self.assertEqual(self.client.respond("SYNTHETIC-first", "once"), result)
        with self.assertRaisesRegex(ValueError, "no pending"):
            self.client.respond("SYNTHETIC-first", "once")
        self.assertEqual(self.run.call_count, 1)

    def test_second_form_is_retained_and_refused_without_new_deadline(self):
        self.park()
        second = form("SYNTHETIC-second")
        self.fake_result(second)
        self.clock.return_value = 150.0
        with self.assertRaisesRegex(ValueError, "Second elicitation refused"):
            self.client.respond("SYNTHETIC-first", "once")
        self.assertTrue(self.client._failed)
        self.assertIsNone(self.client.pending)
        self.assertIsNone(self.client.pending_deadline)
        self.assertEqual((self.client.output / "001-respond.stdout.json").read_bytes(), literal(second))
        with self.assertRaisesRegex(ValueError, "no pending"):
            self.client.respond("SYNTHETIC-second", "once")
        with self.assertRaisesRegex(ValueError, "no retry"):
            self.client.call("SYNTHETIC-tool", {})
        self.assertEqual(self.run.call_count, 1)

    def test_uncertain_delivery_cannot_repeat(self):
        self.park()
        self.run.side_effect = subprocess.TimeoutExpired(["SYNTHETIC"], 120,
            output=b"SYNTHETIC partial output", stderr=b"SYNTHETIC partial stderr")
        with self.assertRaisesRegex(RuntimeError, "not retried"):
            self.client.respond("SYNTHETIC-first", "once")
        self.assertTrue(self.client._failed)
        self.assertIsNone(self.client.pending)
        with self.assertRaisesRegex(ValueError, "no pending"):
            self.client.respond("SYNTHETIC-first", "once")
        self.assertEqual(self.run.call_count, 1)
        self.assertEqual((self.client.output / "001-respond.stdout.json").read_bytes(), b"SYNTHETIC partial output")

    def test_only_explicit_supported_decision_for_actual_id(self):
        pending = form()["elicitationPending"]
        for decision in (None, "always", "session", "deny", {}, False):
            with self.subTest(decision=decision), self.assertRaises(ValueError):
                client_module.response_arguments(pending, "SYNTHETIC-first", decision)
        with self.assertRaises(ValueError):
            client_module.response_arguments(pending, "SYNTHETIC-wrong", "once")
        for decision in ("decline", "cancel"):
            self.assertEqual(client_module.response_arguments(pending, "SYNTHETIC-first", decision),
                ["elicitation/respond", "SYNTHETIC-first", "--" + decision])
        pending["requestedSchema"]["properties"]["decision"]["enum"] = ["deny"]
        with self.assertRaises(ValueError):
            client_module.response_arguments(pending, "SYNTHETIC-first", "once")
        self.run.assert_not_called()

    def test_private_token_cannot_create_artifacts(self):
        self.client._env["MCP_INSPECTOR_DAEMON_TOKEN"] = "SYNTHETIC-TOKEN"
        path = self.client.output / "forbidden.json"
        with self.assertRaisesRegex(ValueError, "credential"):
            self.client._write(path, b'{"SYNTHETIC":"SYNTHETIC-TOKEN"}')
        self.assertFalse(path.exists())
        with self.assertRaisesRegex(ValueError, "credential"):
            self.client._record({"SYNTHETIC": "SYNTHETIC-TOKEN"})
        self.assertFalse((self.client.output / "commands.jsonl").exists())
        self.run.assert_not_called()


if __name__ == "__main__":
    unittest.main()
