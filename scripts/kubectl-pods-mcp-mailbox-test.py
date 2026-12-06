#!/usr/bin/env python3
"""Offline transport controls; fixtures never stand for a human decision."""
import base64
import copy
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import urllib.error
from unittest.mock import patch

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("mailbox", Path(__file__).with_name("kubectl-pods-mcp-mailbox.py"))
mailbox = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mailbox)
SHA, COMMIT = "a" * 40, "b" * 40
REPOSITORY, REF = "owner/repo", "refs/heads/transport-test"


class Clock:
    def __init__(self):
        self.value = 1_700_000_000.0
        self.mono = 0.0

    def time(self):
        return self.value

    def monotonic(self):
        return self.mono

    def sleep(self, seconds):
        self.value += seconds
        self.mono += seconds


class Controls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="mailbox-test-")
        self.addCleanup(self.temp.cleanup)
        self.output = Path(self.temp.name) / "prepared"
        self.clock = Clock()
        self.request = mailbox.encoded({"message": "Authored transport fixture", "choices": ["ack"]})
        self.prepared = mailbox.prepare(self.output, self.request, run_id="123", run_attempt="1", candidate_sha=SHA,
                                        session_id="session-1", request_id="request-1", choices=["ack"],
                                        now_ms=int(self.clock.time() * 1000))
        self.envelope = self.prepared["envelope"]
        self.response = self.prepared["responseTemplate"]
        self.api_calls = []

    def api(self, path, timeout):
        self.api_calls.append((path, timeout))
        if "/git/ref/" in path:
            return {"ref": REF, "object": {"type": "commit", "sha": COMMIT}}
        self.assertEqual(path, "/repos/owner/repo/contents/" + self.prepared["mailboxPath"] + "?ref=" + COMMIT)
        raw = mailbox.encoded(self.response)
        return {"type": "file", "path": self.prepared["mailboxPath"], "encoding": "base64", "size": len(raw),
                "sha": hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest(),
                "content": base64.b64encode(raw).decode()}

    def wait(self, api=None):
        return mailbox.wait_mailbox(self.output, REPOSITORY, REF, api_get=api or self.api,
                                    clock=self.clock.time, monotonic=self.clock.monotonic, sleep=self.clock.sleep)

    def validate(self, value=None, **kwargs):
        return mailbox.validate_response(mailbox.encoded(self.response if value is None else value), self.envelope,
                                         int(self.clock.time() * 1000), **kwargs)

    def test_request_separate_exact_and_deadline_original(self):
        self.assertEqual((self.output / "request.json").read_bytes(), self.request)
        self.assertEqual(mailbox.load_prepared(self.output), self.envelope)
        self.assertEqual(self.envelope["deadlineAtUnixMs"] - self.envelope["createdAtUnixMs"], 110_000)
        self.assertEqual(len(self.envelope["nonce"]), 64)
        self.assertNotIn("approved", self.response)
        self.assertIn("does not prove a human origin", self.prepared["scope"])
        with self.assertRaises(FileExistsError):
            mailbox.prepare(self.output, self.request, run_id="123", run_attempt="1", candidate_sha=SHA,
                            session_id="session-1", request_id="request-1", choices=["ack"])

    def test_each_binding_and_schema_must_match(self):
        for key in mailbox.BINDINGS + ("schema",):
            value = copy.deepcopy(self.response)
            value[key] += "different"
            with self.subTest(key=key), self.assertRaises(mailbox.MailboxError):
                self.validate(value)
        for key in mailbox.BINDINGS:
            value = copy.deepcopy(self.response)
            value[key] = None
            with self.subTest(key=key), self.assertRaises(mailbox.MailboxError):
                self.validate(value)

    def test_unknown_choice_metadata_and_origin_assertions_rejected(self):
        for extra in ({"_meta": {"human": True}}, {"human": True}, {"approved": True}, {"actor": "human"}):
            with self.subTest(extra=extra), self.assertRaises(mailbox.MailboxError):
                self.validate(self.response | extra)
        for choice in ("allow_once", "approve", True, None, ["ack"]):
            with self.subTest(choice=choice), self.assertRaises(mailbox.MailboxError):
                self.validate(self.response | {"choice": choice})

    def test_duplicate_keys_oversized_and_nonfinite_json_rejected(self):
        for raw in (b'{"choice":"ack","choice":"ack"}', b'{"a":NaN}', b" " * (mailbox.MAX_RESPONSE + 1), b'[]'):
            with self.subTest(raw=raw[:30]), self.assertRaises(mailbox.MailboxError):
                mailbox.validate_response(raw, self.envelope, int(self.clock.time() * 1000))
        with self.assertRaises(mailbox.MailboxError):
            mailbox.validate_envelope(self.envelope, b" " * (mailbox.MAX_REQUEST + 1))

    def test_tampered_request_or_envelope_invalidates_preparation(self):
        (self.output / "request.json").write_bytes(self.request + b" ")
        with self.assertRaisesRegex(mailbox.MailboxError, "Request integrity"):
            mailbox.load_prepared(self.output)
        (self.output / "request.json").write_bytes(self.request)
        value = copy.deepcopy(self.envelope)
        value["deadlineAtUnixMs"] += 1
        (self.output / "envelope.json").write_bytes(mailbox.encoded(value))
        with self.assertRaisesRegex(mailbox.MailboxError, "exactly 110"):
            mailbox.load_prepared(self.output)

    def test_pinned_commit_blob_and_consumed_bytes_retained_single_use(self):
        result = self.wait()
        self.assertEqual(result["status"], "consumed")
        self.assertEqual(result["gitCommitSha"], COMMIT)
        self.assertEqual(result["responseSha256"], mailbox.digest((self.output / "response.json").read_bytes()))
        self.assertEqual(result["choice"], "ack")
        self.assertEqual(len(self.api_calls), 2)
        receipt = (self.output / "wait-receipt.json").read_bytes()
        with self.assertRaises(FileExistsError):
            self.wait()
        self.assertEqual(len(self.api_calls), 2)
        self.assertEqual((self.output / "wait-receipt.json").read_bytes(), receipt)
        with self.assertRaisesRegex(mailbox.MailboxError, "already consumed"):
            self.validate(consumed=True)

    def test_expired_before_wait_writes_receipt_without_api_call(self):
        self.clock.sleep(110)
        with self.assertRaises(mailbox.Expired):
            self.wait()
        self.assertEqual(self.api_calls, [])
        receipt = json.loads((self.output / "wait-receipt.json").read_text())
        self.assertEqual(receipt["status"], "expired")
        self.assertFalse((self.output / "consumed.json").exists())
        self.assertEqual((self.output / "request.json").read_bytes(), self.request)

    def test_only_absence_polls_until_original_deadline(self):
        self.clock.sleep(108)
        calls = []
        def missing(path, timeout):
            calls.append((path, timeout))
            return None
        with self.assertRaises(mailbox.Expired):
            self.wait(missing)
        self.assertEqual(len(calls), 2)
        self.assertEqual([timeout for _, timeout in calls], [2, 1])
        self.assertEqual(json.loads((self.output / "wait-receipt.json").read_text())["status"], "expired")

    def test_response_arriving_after_deadline_is_not_consumed(self):
        def late(path, timeout):
            value = self.api(path, timeout)
            if "/contents/" in path:
                self.clock.sleep(110)
            return value
        with self.assertRaises(mailbox.Expired):
            self.wait(late)
        self.assertFalse((self.output / "consumed.json").exists())

    def test_final_timestamp_at_deadline_cannot_be_consumed(self):
        original = mailbox.validate_response
        calls = 0
        def cross_deadline(*args, **kwargs):
            nonlocal calls
            calls += 1
            result = original(*args, **kwargs)
            if calls == 1:
                self.clock.sleep(109.999)
            return result
        ticks = 0
        def final_tick():
            nonlocal ticks
            if self.clock.mono >= 109.999:
                ticks += 1
                if ticks == 2:
                    self.clock.sleep(0.001)
            return self.clock.time()
        with patch.object(mailbox, "validate_response", side_effect=cross_deadline), self.assertRaises(mailbox.Expired):
            mailbox.wait_mailbox(self.output, REPOSITORY, REF, api_get=self.api, clock=final_tick,
                                 monotonic=self.clock.monotonic, sleep=self.clock.sleep)
        self.assertFalse((self.output / "consumed.json").exists())
        self.assertEqual(json.loads((self.output / "wait-receipt.json").read_text())["status"], "expired")

    def test_clock_rollback_cannot_extend_monotonic_budget(self):
        def rollback(_path, _timeout):
            self.clock.value -= 1
            self.clock.mono += 110
            return None
        with self.assertRaises(mailbox.Expired):
            self.wait(rollback)

    def test_wrong_blob_path_size_or_commit_aborts_without_polling(self):
        cases = ({"sha": "c" * 40}, {"path": "responses/another.json"}, {"size": mailbox.MAX_RESPONSE + 1})
        for change in cases:
            def modified(path, timeout):
                value = self.api(path, timeout)
                return value | change if "/contents/" in path else value
            with self.subTest(change=change), self.assertRaises(mailbox.MailboxError):
                mailbox.read_mailbox(REPOSITORY, REF, self.prepared["mailboxPath"], modified, lambda: 100)
        def wrong_ref(path, timeout):
            return {"ref": REF, "object": {"type": "tag", "sha": COMMIT}}
        with self.assertRaises(mailbox.MailboxError):
            mailbox.read_mailbox(REPOSITORY, REF, self.prepared["mailboxPath"], wrong_ref, lambda: 100)

    def test_invalid_response_is_preserved_and_not_retried(self):
        self.response["requestSha256"] = "d" * 64
        with self.assertRaises(mailbox.MailboxError):
            self.wait()
        self.assertEqual(len(self.api_calls), 2)
        self.assertEqual(json.loads((self.output / "response.json").read_text()), self.response)
        self.assertEqual(json.loads((self.output / "wait-receipt.json").read_text())["status"], "rejected")
        self.assertFalse((self.output / "consumed.json").exists())

    def test_symlink_prepared_file_is_not_followed(self):
        target = self.output / "request.json"
        target.unlink()
        target.symlink_to(self.output / "envelope.json")
        with self.assertRaises(OSError):
            mailbox.load_prepared(self.output)


class APIControls(unittest.TestCase):
    def test_only_404_is_absence_and_no_error_leaks_token(self):
        api = mailbox.GitHubReadOnly("fixture-secret-not-a-real-token")
        for code in (404, 403, 429, 500, 302):
            error = urllib.error.HTTPError("https://api.github.com/repos/a/b", code, "fixture", {}, io.BytesIO())
            with patch.object(api.opener, "open", side_effect=error) as opened:
                if code == 404:
                    self.assertIsNone(api("/repos/a/b/git/ref/heads/test", 2))
                else:
                    with self.assertRaisesRegex(mailbox.MailboxError, "HTTP " + str(code)) as caught:
                        api("/repos/a/b/git/ref/heads/test", 2)
                    self.assertNotIn(api.token, str(caught.exception))
                self.assertEqual(opened.call_count, 1)
                self.assertEqual(opened.call_args.args[0].method, "GET")

    def test_redirects_not_followed(self):
        self.assertIsNone(mailbox.NoRedirect().redirect_request(None, None, 302, "", {}, "https://elsewhere.invalid/"))

    def test_cli_prepare_has_ack_only_and_no_token_requirement(self):
        with tempfile.TemporaryDirectory() as parent:
            output = Path(parent) / "new"
            result = subprocess.run([sys.executable, str(Path(mailbox.__file__)), "prepare", "--output", str(output),
                                     "--run-id", "123", "--run-attempt", "1", "--candidate-sha", SHA],
                                    capture_output=True, timeout=10, env={key: value for key, value in os.environ.items() if key != "GITHUB_TOKEN"})
            self.assertEqual(result.returncode, 0, result.stderr.decode())
            self.assertEqual(json.loads(result.stdout)["envelope"]["choices"], ["ack"])
            request = json.loads((output / "request.json").read_text())
            self.assertIn("Synthetic communication test only", request["message"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
