#!/usr/bin/env python3
"""Offline publication tests. No GitHub writes and no authorization decisions."""
import base64
import copy
import importlib.util
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
import urllib.error
from unittest.mock import patch

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("publisher", Path(__file__).with_name("kubectl-pods-mcp-publish.py"))
publisher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publisher)
mailbox = publisher.mailbox
COMMIT = "b" * 40


class Clock:
    def __init__(self):
        self.value, self.mono = 1_700_000_000.0, 0.0

    def advance(self, seconds):
        self.value += seconds
        self.mono += seconds


def creation(path, raw):
    blob = publisher.git_blob(raw)
    return {"content": {"type": "file", "name": "transport.json", "path": path, "size": len(raw), "sha": blob,
                        "git_url": publisher.API_BASE + "/git/blobs/" + blob,
                        "html_url": publisher.WEB_BASE + "/blob/" + publisher.BRANCH + "/" + path},
            "commit": {"sha": COMMIT, "url": publisher.API_BASE + "/git/commits/" + COMMIT}}


class PublicationControls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="publish-test-")
        self.addCleanup(self.temp.cleanup)
        self.output = Path(self.temp.name) / "prepared"
        self.clock, self.calls = Clock(), []
        self.request = mailbox.encoded({"schema": "hugr-lean/mcp-mailbox-rehearsal/1", "requestId": "request-1",
                                        "message": publisher.MESSAGE, "choices": ["ack"]})
        mailbox.prepare(self.output, self.request, run_id="123", run_attempt="2", candidate_sha="a" * 40,
                        session_id="session-1", request_id="request-1", choices=["ack"], now_ms=int(self.clock.value * 1000))

    def api(self, method, path, body, timeout):
        self.calls.append((method, path, body, timeout))
        self.assertEqual(path, "requests/123-2/transport.json")
        self.assertGreater(timeout, 0)
        self.assertLessEqual(timeout, 110)
        if method == "GET":
            self.assertIsNone(body)
            return None
        self.assertEqual(set(body), {"message", "content", "branch"})
        self.assertEqual(body["branch"], publisher.BRANCH)
        return creation(path, base64.b64decode(body["content"], validate=True))

    def publish(self, api=None, **kwargs):
        return publisher.publish(self.output, kwargs.get("repository", publisher.REPOSITORY), kwargs.get("ref", publisher.REF),
                                 api=api or self.api, clock=lambda: self.clock.value, monotonic=lambda: self.clock.mono)

    def receipt(self):
        return json.loads((self.output / "publish-receipt.json").read_text())

    def test_exact_synthetic_request_and_sources_preserved_in_published_content(self):
        result = self.publish()
        self.assertEqual(result["status"], "published")
        self.assertEqual(result["publicationOutcome"], "created")
        self.assertEqual(result["gitCommitSha"], COMMIT)
        self.assertEqual([call[0] for call in self.calls], ["GET", "PUT"])
        raw = (self.output / "publish-content.json").read_bytes()
        payload = json.loads(raw)
        self.assertEqual(base64.b64decode(payload["rawRequestBase64"]), self.request)
        self.assertEqual(payload["envelope"]["choices"], ["ack"])
        for key, filename in (("requestSha256", "request.json"), ("envelopeSha256", "envelope.json"),
                              ("prepareReceiptSha256", "prepare-receipt.json")):
            self.assertEqual(payload["hashes"][key], mailbox.digest((self.output / filename).read_bytes()))
        self.assertEqual(payload["prepare_receipt"], json.loads((self.output / "prepare-receipt.json").read_text()))
        self.assertEqual(result["contentSha256"], mailbox.digest(raw))
        self.assertEqual(result["gitBlobSha"], publisher.git_blob(raw))
        self.assertIn("does not prove a human origin or approval", result["scope"])
        self.assertNotIn("approved", payload)
        with self.assertRaises(FileExistsError):
            self.publish()
        self.assertEqual(len(self.calls), 2)

    def test_repository_and_ref_are_exact_constants(self):
        for kwargs in ({"repository": "other/HuGR-Lean"}, {"ref": "refs/heads/codex/lean-kubectl-pods"}):
            with self.subTest(kwargs=kwargs), self.assertRaises(mailbox.MailboxError):
                self.publish(**kwargs)
        self.assertEqual(self.calls, [])

    def test_existing_file_never_gets_a_put(self):
        calls = []
        def exists(method, path, body, timeout):
            calls.append(method)
            return {"type": "file", "sha": "c" * 40}
        with self.assertRaisesRegex(mailbox.MailboxError, "already exists"):
            self.publish(exists)
        self.assertEqual(calls, ["GET"])
        self.assertEqual(self.receipt()["publicationOutcome"], "not_attempted")

    def test_expired_before_start_makes_no_network_call(self):
        self.clock.advance(110)
        with self.assertRaises(mailbox.Expired):
            self.publish()
        self.assertEqual(self.calls, [])
        self.assertEqual(self.receipt()["status"], "expired")

    def test_deadline_is_rechecked_before_put(self):
        def slow_get(method, path, body, timeout):
            result = self.api(method, path, body, timeout)
            self.clock.advance(110)
            return result
        with self.assertRaises(mailbox.Expired):
            self.publish(slow_get)
        self.assertEqual([call[0] for call in self.calls], ["GET"])
        self.assertEqual(self.receipt()["publicationOutcome"], "not_attempted")

    def test_late_creation_retains_commit_but_reports_expiration(self):
        def slow_put(method, path, body, timeout):
            result = self.api(method, path, body, timeout)
            if method == "PUT":
                self.clock.advance(110)
            return result
        with self.assertRaises(mailbox.Expired):
            self.publish(slow_put)
        self.assertEqual(self.receipt()["status"], "expired")
        self.assertEqual(self.receipt()["publicationOutcome"], "created")
        self.assertEqual(self.receipt()["gitCommitSha"], COMMIT)

    def test_published_timestamp_uses_the_checked_final_sample(self):
        after_put, samples = False, 0
        def api(method, path, body, timeout):
            nonlocal after_put
            result = self.api(method, path, body, timeout)
            if method == "PUT":
                after_put = True
            return result
        def clock():
            nonlocal samples
            if not after_put:
                return self.clock.value
            samples += 1
            return self.clock.value + (109.999 if samples == 1 else 110)
        result = publisher.publish(self.output, publisher.REPOSITORY, publisher.REF,
                                   api=api, clock=clock, monotonic=lambda: self.clock.mono)
        self.assertEqual(result["status"], "published")
        self.assertLess(result["publishedAtUnixMs"], result["deadlineAtUnixMs"])

    def test_current_ci_context_must_match_every_prepared_identity(self):
        envelope = mailbox.load_prepared(self.output)
        environment = {"GITHUB_ACTIONS": "true", "GITHUB_REPOSITORY": publisher.REPOSITORY,
                       "GITHUB_RUN_ID": "123", "GITHUB_RUN_ATTEMPT": "2", "GITHUB_SHA": "a" * 40,
                       "CANDIDATE_SHA": "a" * 40, "WORKFLOW_SHA": "a" * 40}
        publisher.validate_current_run(envelope, environment)
        for key in environment:
            with self.subTest(key=key), self.assertRaises(mailbox.MailboxError):
                publisher.validate_current_run(envelope, environment | {key: "different"})

    def test_ambiguous_put_failure_is_not_retried(self):
        def failed_put(method, path, body, timeout):
            if method == "PUT":
                self.calls.append((method, path, body, timeout))
                raise mailbox.MailboxError("Synthetic transport failure; no retry")
            return self.api(method, path, body, timeout)
        with self.assertRaises(mailbox.MailboxError):
            self.publish(failed_put)
        self.assertEqual([call[0] for call in self.calls], ["GET", "PUT"])
        self.assertEqual(self.receipt()["publicationOutcome"], "unknown")
        with self.assertRaises(FileExistsError):
            self.publish()
        self.assertEqual(len(self.calls), 2)

    def test_bad_source_bytes_or_metadata_never_reach_network(self):
        source = self.output / "request.json"
        source.write_bytes(self.request + b" ")
        with self.assertRaises(mailbox.MailboxError):
            self.publish()
        source.write_bytes(self.request)
        receipt = self.output / "prepare-receipt.json"
        original = receipt.read_bytes()
        for extra in ({"approved": True}, {"_meta": {"human": True}}):
            receipt.write_bytes(mailbox.encoded(json.loads(original) | extra))
            with self.subTest(extra=extra), self.assertRaises(mailbox.MailboxError):
                self.publish()
        self.assertEqual(self.calls, [])

    def test_generic_ack_request_cannot_masquerade_as_synthetic_rehearsal(self):
        for index, change in enumerate(({"message": "Approve a real command"}, {"choices": ["allow_once"]}, {"human": True})):
            output = Path(self.temp.name) / ("other-" + str(index))
            request = mailbox.encoded(json.loads(self.request) | change)
            mailbox.prepare(output, request, run_id="123", run_attempt="2", candidate_sha="a" * 40,
                            session_id="session-1", request_id="request-1", choices=["ack"], now_ms=int(self.clock.value * 1000))
            with self.subTest(change=change), self.assertRaises(mailbox.MailboxError):
                publisher.publish(output, publisher.REPOSITORY, publisher.REF, api=self.api)
        self.assertEqual(self.calls, [])

    def test_publication_size_bound(self):
        output = Path(self.temp.name) / "padded"
        request = self.request + b" " * 30_000
        mailbox.prepare(output, request, run_id="123", run_attempt="2", candidate_sha="a" * 40,
                        session_id="session-1", request_id="request-1", choices=["ack"], now_ms=int(self.clock.value * 1000))
        with self.assertRaisesRegex(mailbox.MailboxError, "byte limit"):
            publisher.publication(output)

    def test_creation_path_repository_blob_and_sha_are_checked(self):
        path, raw, _ = publisher.publication(self.output)
        valid = creation(path, raw)
        escaped = copy.deepcopy(valid)
        escaped["content"]["html_url"] = valid["content"]["html_url"].replace(publisher.BRANCH, publisher.BRANCH.replace("/", "%2F"))
        self.assertEqual(publisher.verify_creation(escaped, path, raw)["gitBlobSha"], publisher.git_blob(raw))
        changes = [("content", "path", "other.json"), ("content", "sha", "c" * 40), ("content", "size", True),
                   ("content", "html_url", "https://elsewhere.invalid/"), ("content", "git_url", "https://elsewhere.invalid/"),
                   ("commit", "sha", "invalid"), ("commit", "url", "https://api.github.com/repos/other/repo/git/commits/" + COMMIT)]
        for section, key, value in changes:
            changed = copy.deepcopy(valid)
            changed[section][key] = value
            with self.subTest(key=key), self.assertRaises(mailbox.MailboxError):
                publisher.verify_creation(changed, path, raw)


class HTTPControls(unittest.TestCase):
    def setUp(self):
        self.api = publisher.GitHubPublisher("fixture-token-never-used")
        self.path = "requests/123-2/transport.json"
        self.body = {"message": "Synthetic test", "content": "e30=", "branch": publisher.BRANCH}

    def test_fixed_destination_create_only_no_redirect(self):
        for method, path, body in (("DELETE", self.path, None), ("PUT", "../other", self.body),
                                  ("PUT", self.path, self.body | {"sha": "a" * 40}),
                                  ("PUT", self.path, self.body | {"branch": "main"}),
                                  ("PUT", self.path, self.body | {"author": {"name": "human"}})):
            with self.subTest(method=method, path=path), self.assertRaises(mailbox.MailboxError):
                self.api(method, path, body, 2)
        self.assertIsNone(mailbox.NoRedirect().redirect_request(None, None, 302, "", {}, "https://elsewhere.invalid/"))

    def test_only_get_404_is_absence_and_errors_do_not_leak_body_or_token(self):
        for method in ("GET", "PUT"):
            for code in (404, 403, 409, 422, 500, 302):
                error = urllib.error.HTTPError(publisher.API_BASE, code, self.api.token, {}, io.BytesIO(self.api.token.encode()))
                with patch.object(self.api.opener, "open", side_effect=error) as opened:
                    if method == "GET" and code == 404:
                        self.assertIsNone(self.api(method, self.path, None, 2))
                    else:
                        with self.assertRaises(mailbox.MailboxError) as caught:
                            self.api(method, self.path, self.body if method == "PUT" else None, 2)
                        self.assertNotIn(self.api.token, str(caught.exception))
                    self.assertEqual(opened.call_count, 1)
                    request = opened.call_args.args[0]
                    self.assertTrue(request.full_url.startswith(publisher.API_BASE + "/contents/requests/"))
                    self.assertNotIn(self.api.token, request.full_url)
                    self.assertLessEqual(opened.call_args.kwargs["timeout"], 2)

    def test_put_requires_created_status_never_update_success(self):
        class Response:
            status = 200
            def __enter__(self): return self
            def __exit__(self, *_): pass
        with patch.object(self.api.opener, "open", return_value=Response()), self.assertRaises(mailbox.MailboxError):
            self.api("PUT", self.path, self.body, 2)


if __name__ == "__main__":
    unittest.main(verbosity=2)
