#!/usr/bin/env python3
"""Offline controls for actual-form transport; no network, server or approvals."""
import copy
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True

spec = importlib.util.spec_from_file_location("relay", Path(__file__).with_name("kubectl-pods-mcp-human-relay.py"))
relay = importlib.util.module_from_spec(spec)
spec.loader.exec_module(relay)


class Transport:
    def __init__(self):
        self.created = []

    def create(self, path, raw, remaining):
        assert remaining() > 0
        self.created.append((path, raw))
        return {"gitCommitSha": "b" * 40, "gitBlobSha": relay.publisher.git_blob(raw)}

    def get(self, *_):
        raise AssertionError("Offline tests must not invoke an HTTP reader")


class Controls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="human-relay-test-")
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name) / "relay"
        self.directory.mkdir()
        self.now, self.mono = 1_700_000_000.0, 0.0
        self.environment = {"GITHUB_ACTIONS": "true", "GITHUB_REPOSITORY": relay.REPOSITORY,
                            "GITHUB_WORKSPACE": self.temp.name, "GITHUB_RUN_ID": "123", "GITHUB_RUN_ATTEMPT": "1",
                            "GITHUB_SHA": "a" * 40, "CANDIDATE_SHA": "a" * 40, "WORKFLOW_SHA": "a" * 40}
        command = "kubectl describe pods -n checkout -l app=checkout --show-events=true"
        self.pending = {"elicitationPending": {"elicitationId": "elicitation-fixture", "connection": "leanctx-kubectl-checkout",
            "method": "tools/call", "toolName": "ctx_shell", "mode": "form", "message": "Fixture form\nCommand: " + command,
            "requestedSchema": {"type": "object", "properties": {"decision": {"type": "string", "enum": ["once", "session"]}},
                                "required": ["decision"]}, "expiresAt": int(self.now * 1000) + 600_000,
            "unrecognizedFieldPreserved": {"literal": "original metadata"}}}
        self.raw = relay.encoded(self.pending)
        self.envelope = {"schema": relay.REQUEST_SCHEMA, "runId": "123", "runAttempt": "1", "candidateSha": "a" * 40,
            "sessionId": "session-fixture", "requestId": "elicitation-fixture", "nonce": "c" * 64,
            "requestSha256": relay.digest(self.raw), "case": "checkout", "command": command,
            "cwd": self.temp.name, "createdAtUnixMs": int(self.now * 1000),
            "deadlineAtUnixMs": int(self.now * 1000) + 55_000, "choices": relay.CHOICES}
        self.write_request()
        self.transport = Transport()

    def write_request(self):
        (self.directory / "pending.json").write_bytes(self.raw)
        (self.directory / "envelope.json").write_bytes(relay.encoded(self.envelope))

    def response(self, choice="once"):
        return {"schema": relay.RESPONSE_SCHEMA, **{key: self.envelope[key] for key in relay.BINDINGS}, "choice": choice}

    def run_relay(self):
        def sleep(seconds):
            self.now += seconds
            self.mono += seconds
        return relay.relay(self.directory, self.environment, self.transport,
                           clock=lambda: self.now, monotonic=lambda: self.mono, sleep=sleep)

    def test_request_preserves_complete_form_and_checks_command_context_deadline(self):
        form = relay.validate_request(self.raw, self.envelope, self.environment)
        self.assertEqual(form, self.pending["elicitationPending"])
        for key, value in (("case", "other"), ("command", "kubectl get secrets"), ("cwd", "/"),
                           ("requestSha256", "d" * 64), ("deadlineAtUnixMs", self.envelope["createdAtUnixMs"] + 55_001),
                           ("requestId", "another-request"), ("choices", ["once", "session"])):
            with self.subTest(key=key), self.assertRaises(ValueError):
                relay.validate_request(self.raw, self.envelope | {key: value}, self.environment)
        changed = copy.deepcopy(self.pending)
        changed["elicitationPending"]["requestedSchema"]["properties"]["decision"]["enum"] = ["session"]
        raw = relay.encoded(changed)
        with self.assertRaises(ValueError):
            relay.validate_request(raw, self.envelope | {"requestSha256": relay.digest(raw)}, self.environment)
        for message in ("Command: echo " + self.envelope["command"],
                        "Command: " + self.envelope["command"] + " && other",
                        "Command: " + self.envelope["command"] + "\nCommand: other"):
            changed = copy.deepcopy(self.pending)
            changed["elicitationPending"]["message"] = message
            raw = relay.encoded(changed)
            with self.subTest(message=message), self.assertRaises(ValueError):
                relay.validate_request(raw, self.envelope | {"requestSha256": relay.digest(raw)}, self.environment)

    def test_response_requires_exact_bindings_explicit_choice_and_no_origin_claim(self):
        for key in relay.BINDINGS:
            with self.subTest(key=key), self.assertRaises(ValueError):
                relay.validate_response(relay.encoded(self.response() | {key: "different"}), self.envelope, int(self.now * 1000))
        for change in ({"choice": "session"}, {"choice": None}, {"_meta": {"human": True}}, {"approved": True}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                relay.validate_response(relay.encoded(self.response() | change), self.envelope, int(self.now * 1000))
        value = self.response()
        del value["choice"]
        with self.assertRaises(ValueError):
            relay.validate_response(relay.encoded(value), self.envelope, int(self.now * 1000))

    def test_only_actual_reply_is_delivered_without_a_default_answer(self):
        raw = relay.encoded(self.response("decline"))
        provenance = {"gitCommitSha": "b" * 40, "responseSha256": relay.digest(raw)}
        with patch.object(relay.mailbox, "read_mailbox", return_value=(raw, provenance)):
            result = self.run_relay()
        self.assertEqual(result["choice"], "decline")
        self.assertEqual((self.directory / "response.json").read_bytes(), raw)
        self.assertTrue((self.directory / "DELIVERED").exists())
        published = json.loads(self.transport.created[0][1])
        self.assertNotIn("choice", published["responseTemplate"])
        self.assertEqual(published["rawRequestBase64"], relay.base64.b64encode(self.raw).decode())
        with self.assertRaises(FileExistsError):
            self.run_relay()
        self.assertEqual(len(self.transport.created), 1)

    def test_absence_expires_without_a_response_or_second_publication(self):
        with patch.object(relay.mailbox, "read_mailbox", return_value=None), self.assertRaises(relay.mailbox.Expired):
            self.run_relay()
        self.assertFalse((self.directory / "DELIVERED").exists())
        self.assertFalse((self.directory / "response.json").exists())
        self.assertEqual(len(self.transport.created), 1)
        self.assertEqual(json.loads((self.directory / "relay-receipt.json").read_bytes())["status"], "blocked")

    def test_late_response_is_retained_but_not_delivered(self):
        raw = relay.encoded(self.response())
        def late(*_):
            self.now += 55
            self.mono += 55
            return raw, {"responseSha256": relay.digest(raw)}
        with patch.object(relay.mailbox, "read_mailbox", side_effect=late), self.assertRaises(relay.mailbox.Expired):
            self.run_relay()
        self.assertEqual((self.directory / "response.json").read_bytes(), raw)
        self.assertFalse((self.directory / "DELIVERED").exists())

    def test_failed_publication_does_not_retry_or_invent_response(self):
        with patch.object(self.transport, "create", side_effect=ValueError("fixture uncertain PUT")) as create:
            with self.assertRaises(ValueError):
                self.run_relay()
            self.assertEqual(create.call_count, 1)
        receipt = json.loads((self.directory / "relay-receipt.json").read_bytes())
        self.assertEqual(receipt["publicationOutcome"], "unknown")
        self.assertFalse((self.directory / "DELIVERED").exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
