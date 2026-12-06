#!/usr/bin/env python3
"""Publish only the synthetic ack transport request to one isolated GitHub ref.

This creates a new request file, never updates one, and never represents a
LeanCTX authorization. No subprocesses, policy changes, models or MCP clients.
API contract: https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents
"""
import argparse
import base64
import hashlib
import importlib.util
import os
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("mailbox", Path(__file__).with_name("kubectl-pods-mcp-mailbox.py"))
mailbox = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mailbox)
REPOSITORY = "gustavomhss/HuGR-Lean"
REF = "refs/heads/codex/lean-kubectl-mcp-mailbox"
BRANCH = REF[len("refs/heads/"):]
API_BASE = "https://api.github.com/repos/" + REPOSITORY
WEB_BASE = "https://github.com/" + REPOSITORY
MAX_CONTENT = 32_768
MESSAGE = "Synthetic communication test only. ack acknowledges transport, not approval."
require, encoded, digest = mailbox.require, mailbox.encoded, mailbox.digest


def git_blob(raw):
    return hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()


def validate_current_run(envelope, environment):
    require(environment.get("GITHUB_ACTIONS") == "true"
            and environment.get("GITHUB_REPOSITORY") == REPOSITORY,
            "Publication requires the expected CI repository")
    for field, variable in (("runId", "GITHUB_RUN_ID"), ("runAttempt", "GITHUB_RUN_ATTEMPT"),
                            ("candidateSha", "GITHUB_SHA")):
        require(envelope[field] == environment.get(variable), "Prepared request differs from current CI " + field)
    require(envelope["candidateSha"] == environment.get("CANDIDATE_SHA") == environment.get("WORKFLOW_SHA"),
            "Prepared request differs from the verified candidate/workflow")


def publication(prepared):
    """Check all consumed bytes; admit only the helper's synthetic ack fixture."""
    prepared = Path(prepared)
    envelope = mailbox.load_prepared(prepared)
    request_raw = mailbox.read_bytes(prepared / "request.json", mailbox.MAX_REQUEST)
    envelope_raw = mailbox.read_bytes(prepared / "envelope.json", mailbox.MAX_RESPONSE)
    receipt_raw = mailbox.read_bytes(prepared / "prepare-receipt.json", mailbox.MAX_RESPONSE)
    request = mailbox.decoded(request_raw, mailbox.MAX_REQUEST)
    require(envelope["choices"] == ["ack"] and request == {
        "schema": "hugr-lean/mcp-mailbox-rehearsal/1", "requestId": envelope["requestId"],
        "message": MESSAGE, "choices": ["ack"]}, "Only the synthetic ack rehearsal can be published")
    require(envelope_raw == encoded(envelope), "Envelope bytes changed or are not the prepared encoding")
    mailbox.validate_envelope(envelope, request_raw)
    expected_receipt = {"schema": "hugr-lean/mcp-mailbox-preparation/1", "status": "prepared", "scope": mailbox.SCOPE,
                        "requestSha256": digest(request_raw), "requestBytes": len(request_raw),
                        "envelopeSha256": digest(envelope_raw), "mailboxPath": "responses/" + envelope["nonce"] + ".json",
                        "envelope": envelope, "responseTemplate": mailbox.response_template(envelope)}
    require(receipt_raw == encoded(expected_receipt), "Preparation receipt contains changed or unsupported fields")
    payload = {"schema": "hugr-lean/mcp-mailbox-publication/1", "scope": mailbox.SCOPE,
               "rawRequestBase64": base64.b64encode(request_raw).decode(), "envelope": envelope,
               "prepare_receipt": expected_receipt,
               "hashes": {"requestSha256": digest(request_raw), "envelopeSha256": digest(envelope_raw),
                          "prepareReceiptSha256": digest(receipt_raw)},
               "sizes": {"requestBytes": len(request_raw), "envelopeBytes": len(envelope_raw), "prepareReceiptBytes": len(receipt_raw)}}
    raw = encoded(payload)
    require(len(raw) <= MAX_CONTENT, "Publication exceeds its byte limit")
    path = "requests/" + envelope["runId"] + "-" + envelope["runAttempt"] + "/transport.json"
    return path, raw, envelope


class GitHubPublisher:
    """One fixed repository/ref and create-only contents requests; no retries."""
    def __init__(self, token):
        require(type(token) is str and token and "\r" not in token and "\n" not in token,
                "MCP_MAILBOX_PUBLISH_TOKEN is required")
        self.token = token
        self.opener = urllib.request.build_opener(mailbox.NoRedirect())

    def __call__(self, method, path, payload, timeout):
        require(type(path) is str and re.fullmatch(r"requests/[1-9][0-9]{0,19}-[1-9][0-9]{0,19}/transport\.json", path),
                "Unexpected publication path")
        require(method in ("GET", "PUT"), "Unsupported publication method")
        require(type(timeout) in (int, float) and 0 < timeout <= 110, "Invalid publication timeout")
        url = API_BASE + "/contents/" + path
        if method == "GET":
            require(payload is None, "GET cannot carry publication content")
            url += "?ref=" + urllib.parse.quote(BRANCH, safe="")
        else:
            require(type(payload) is dict and set(payload) == {"message", "content", "branch"}
                    and payload["branch"] == BRANCH and type(payload["content"]) is str
                    and len(payload["content"]) <= MAX_CONTENT * 2, "Create-only payload required; no sha or actor fields")
        request = urllib.request.Request(url, method=method, data=None if payload is None else encoded(payload), headers={
            "Authorization": "Bearer " + self.token, "Accept": "application/vnd.github+json",
            "Content-Type": "application/json", "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "hugr-lean-mailbox-publication", "Cache-Control": "no-cache"})
        try:
            with self.opener.open(request, timeout=min(10, timeout)) as response:
                require(response.status == (200 if method == "GET" else 201), "Unexpected publication HTTP status")
                return mailbox.decoded(response.read(mailbox.MAX_API + 1), mailbox.MAX_API)
        except urllib.error.HTTPError as error:
            if method == "GET" and error.code == 404:
                return None
            raise mailbox.MailboxError("GitHub " + method + " returned HTTP " + str(error.code) + "; no retry") from None
        except (urllib.error.URLError, TimeoutError, OSError):
            raise mailbox.MailboxError("GitHub " + method + " failed; outcome may be unknown; no retry") from None


def verify_creation(value, path, raw):
    require(type(value) is dict and type(value.get("content")) is dict and type(value.get("commit")) is dict,
            "Missing GitHub creation receipt")
    content, commit = value["content"], value["commit"]
    sha, blob = commit.get("sha"), git_blob(raw)
    require(type(sha) is str and re.fullmatch(r"[a-f0-9]{40}", sha), "Invalid created commit SHA")
    require(content.get("type") == "file" and content.get("path") == path and content.get("name") == "transport.json"
            and type(content.get("size")) is int and content["size"] == len(raw) and content.get("sha") == blob,
            "Created content path, size or Git blob differs")
    require(content.get("git_url") == API_BASE + "/git/blobs/" + blob
            and commit.get("url") == API_BASE + "/git/commits/" + sha, "Creation receipt repository differs")
    html = content.get("html_url")
    require(type(html) is str, "Missing creation HTML URL")
    try:
        parsed = urllib.parse.urlsplit(html)
    except ValueError:
        raise mailbox.MailboxError("Invalid creation HTML URL") from None
    require(parsed.scheme == "https" and parsed.netloc == "github.com" and not parsed.query and not parsed.fragment
            and urllib.parse.unquote(parsed.path) in ("/" + REPOSITORY + "/blob/" + BRANCH + "/" + path,
                                                       "/" + REPOSITORY + "/blob/" + sha + "/" + path),
            "Creation HTML URL differs from the pinned repository/ref")
    return {"gitCommitSha": sha, "gitBlobSha": blob, "htmlUrl": html,
            "contentSha256": digest(raw), "contentBytes": len(raw)}


def publish(prepared, repository, ref, token=None, *, api=None, clock=time.time, monotonic=time.monotonic):
    require(repository == REPOSITORY and ref == REF, "Publication is restricted to the isolated mailbox repository/ref")
    prepared = Path(prepared)
    path, raw, envelope = publication(prepared)
    started, start_mono = int(clock() * 1000), monotonic()
    receipt = {"schema": "hugr-lean/mcp-mailbox-publication-receipt/1", "scope": mailbox.SCOPE,
               "status": "publishing", "publicationOutcome": "not_attempted", "repository": repository, "mailboxRef": ref,
               "path": path, "candidateSha": envelope["candidateSha"], "runId": envelope["runId"],
               "runAttempt": envelope["runAttempt"], "requestSha256": envelope["requestSha256"],
               "startedAtUnixMs": started, "deadlineAtUnixMs": envelope["deadlineAtUnixMs"], "contentSha256": digest(raw)}
    # An uncertain PUT must never be retried using the same prepared request.
    mailbox.write_new(prepared / "publish-started.json", encoded(receipt))
    stop_mono = start_mono + max(0, (envelope["deadlineAtUnixMs"] - started) / 1000)
    def remaining():
        left = min((envelope["deadlineAtUnixMs"] - clock() * 1000) / 1000, stop_mono - monotonic())
        if left <= 0:
            raise mailbox.Expired("Original 110-second deadline expired before publication completed")
        return left
    try:
        require(started >= envelope["createdAtUnixMs"], "Clock precedes preparation")
        remaining()
        client = api if api is not None else GitHubPublisher(token)
        require(client("GET", path, None, remaining()) is None, "Request file already exists; replacement is forbidden")
        remaining()
        mailbox.write_new(prepared / "publish-content.json", raw)
        payload = {"message": "test(kubectl): publish synthetic transport request " + envelope["runId"] + "/" + envelope["runAttempt"],
                   "content": base64.b64encode(raw).decode(), "branch": BRANCH}
        timeout = remaining()
        receipt.update(publicationOutcome="unknown", putStartedAtUnixMs=int(clock() * 1000))
        result = client("PUT", path, payload, timeout)
        receipt.update(verify_creation(result, path, raw), publicationOutcome="created")
        published_at, published_mono = int(clock() * 1000), monotonic()
        if published_at >= envelope["deadlineAtUnixMs"] or published_mono >= stop_mono:
            raise mailbox.Expired("Original 110-second deadline expired before publication completed")
        receipt.update(status="published", publishedAtUnixMs=published_at)
        return receipt
    except mailbox.Expired as error:
        receipt.update(status="expired", error=str(error))
        raise
    except BaseException as error:
        receipt.update(status="failed", error=str(error) if isinstance(error, mailbox.MailboxError) else type(error).__name__)
        raise
    finally:
        receipt.update(finishedAtUnixMs=int(clock() * 1000), elapsedMs=(monotonic() - start_mono) * 1000)
        mailbox.write_new(prepared / "publish-receipt.json", encoded(receipt))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("prepared", "repository", "mailbox-ref"):
        parser.add_argument("--" + name, required=True)
    args = parser.parse_args()
    try:
        validate_current_run(mailbox.load_prepared(Path(args.prepared)), os.environ)
        result = publish(args.prepared, args.repository, args.mailbox_ref, os.environ.get("MCP_MAILBOX_PUBLISH_TOKEN"))
        print(encoded(result).decode(), end="")
        return 0
    except (mailbox.MailboxError, OSError) as error:
        print(encoded({"status": "error", "scope": mailbox.SCOPE,
                       "error": str(error) if isinstance(error, mailbox.MailboxError) else type(error).__name__}).decode(), end="")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
