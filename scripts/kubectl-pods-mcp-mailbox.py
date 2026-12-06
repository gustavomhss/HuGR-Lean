#!/usr/bin/env python3
"""Read-only GitHub mailbox transport rehearsal; CLI choices are only ``ack``.

No LeanCTX, kubectl, model, policy change or command execution. A Git commit
proves the transported bytes, not a human origin or an authorization decision.
The importable helpers accept explicit choice enums; they never infer approval.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import stat
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

sys.dont_write_bytecode = True
TTL_MS = 110_000
MAX_REQUEST, MAX_RESPONSE, MAX_API = 65_536, 8_192, 131_072
ENVELOPE = "hugr-lean/mcp-mailbox-request/1"
RESPONSE = "hugr-lean/mcp-mailbox-response/1"
SCOPE = "Transport only. A Git commit does not prove a human origin or approval."
BINDINGS = ("runId", "runAttempt", "candidateSha", "sessionId", "requestId", "nonce", "requestSha256")
FIELDS = set(BINDINGS) | {"schema", "createdAtUnixMs", "deadlineAtUnixMs", "choices"}


class MailboxError(ValueError):
    pass


class Expired(MailboxError):
    pass


def require(condition, message):
    if not condition:
        raise MailboxError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + "\n").encode()


def decoded(raw, limit):
    require(type(raw) is bytes and len(raw) <= limit, "JSON exceeds its byte limit")
    def pairs(items):
        result = {}
        for key, value in items:
            require(key not in result, "Duplicate JSON key")
            result[key] = value
        return result
    def constant(_):
        raise MailboxError("Nonfinite JSON number")
    try:
        value = json.loads(raw.decode("utf-8"), object_pairs_hook=pairs, parse_constant=constant)
    except (UnicodeError, json.JSONDecodeError, RecursionError) as error:
        raise MailboxError("Invalid JSON") from error
    require(type(value) is dict, "JSON must be an object")
    return value


def read_bytes(path, limit):
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), "rb") as stream:
        require(stat.S_ISREG(os.fstat(stream.fileno()).st_mode), "Expected a regular file")
        raw = stream.read(limit + 1)
    require(len(raw) <= limit, "File exceeds its byte limit")
    return raw


def write_new(path, raw):
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), "wb") as stream:
        stream.write(raw)


def validate_envelope(value, request):
    require(type(value) is dict and set(value) == FIELDS and value["schema"] == ENVELOPE, "Unexpected envelope fields/schema")
    for key in BINDINGS:
        require(type(value[key]) is str and 0 < len(value[key]) <= 128, "Invalid binding: " + key)
    for key in ("runId", "runAttempt"):
        require(re.fullmatch(r"[1-9][0-9]{0,19}", value[key]), "Invalid binding: " + key)
    for key, length in (("candidateSha", 40), ("nonce", 64), ("requestSha256", 64)):
        require(re.fullmatch("[a-f0-9]{" + str(length) + "}", value[key]), "Invalid binding: " + key)
    for key in ("sessionId", "requestId"):
        require(re.fullmatch(r"[A-Za-z0-9_.:-]{1,128}", value[key]), "Invalid binding: " + key)
    choices = value["choices"]
    require(type(choices) is list and 1 <= len(choices) <= 8 and all(
        type(choice) is str and re.fullmatch(r"[a-z][a-z0-9_]{0,31}", choice) for choice in choices), "Invalid choices")
    require(len(set(choices)) == len(choices), "Duplicate choices")
    require(all(type(value[key]) is int and value[key] > 0 for key in ("createdAtUnixMs", "deadlineAtUnixMs")), "Invalid timestamps")
    require(value["deadlineAtUnixMs"] - value["createdAtUnixMs"] == TTL_MS, "Deadline must be exactly 110 seconds")
    decoded(request, MAX_REQUEST)
    require(digest(request) == value["requestSha256"], "Request integrity mismatch")
    return value


def response_template(envelope):
    return {"schema": RESPONSE, **{key: envelope[key] for key in BINDINGS}, "choice": envelope["choices"][0]}


def prepare(output, request, *, run_id, run_attempt, candidate_sha, session_id, request_id, choices, now_ms=None):
    now_ms = int(time.time() * 1000) if now_ms is None else now_ms
    envelope = {"schema": ENVELOPE, "runId": run_id, "runAttempt": run_attempt, "candidateSha": candidate_sha,
                "sessionId": session_id, "requestId": request_id, "nonce": secrets.token_hex(32),
                "requestSha256": digest(request), "createdAtUnixMs": now_ms,
                "deadlineAtUnixMs": now_ms + TTL_MS, "choices": list(choices)}
    validate_envelope(envelope, request)
    output = Path(output)
    output.mkdir(mode=0o700, parents=True, exist_ok=False)
    envelope_bytes = encoded(envelope)
    receipt = {"schema": "hugr-lean/mcp-mailbox-preparation/1", "status": "prepared", "scope": SCOPE,
               "requestSha256": digest(request), "requestBytes": len(request), "envelopeSha256": digest(envelope_bytes),
               "mailboxPath": "responses/" + envelope["nonce"] + ".json", "envelope": envelope,
               "responseTemplate": response_template(envelope)}
    write_new(output / "request.json", request)
    write_new(output / "envelope.json", envelope_bytes)
    write_new(output / "prepare-receipt.json", encoded(receipt))
    return receipt


def load_prepared(output):
    output = Path(output)
    require(output.is_dir() and not output.is_symlink(), "Prepared directory is missing or a symlink")
    request = read_bytes(output / "request.json", MAX_REQUEST)
    raw = read_bytes(output / "envelope.json", MAX_RESPONSE)
    envelope = validate_envelope(decoded(raw, MAX_RESPONSE), request)
    receipt = decoded(read_bytes(output / "prepare-receipt.json", MAX_RESPONSE), MAX_RESPONSE)
    require(receipt.get("schema") == "hugr-lean/mcp-mailbox-preparation/1" and receipt.get("envelopeSha256") == digest(raw)
            and receipt.get("requestSha256") == digest(request) and receipt.get("requestBytes") == len(request)
            and receipt.get("envelope") == envelope, "Preparation receipt integrity mismatch")
    return envelope


def validate_response(raw, envelope, now_ms, *, consumed=False):
    require(not consumed, "Response already consumed")
    if now_ms >= envelope["deadlineAtUnixMs"]:
        raise Expired("Original 110-second deadline expired")
    require(now_ms >= envelope["createdAtUnixMs"], "Clock precedes preparation")
    response = decoded(raw, MAX_RESPONSE)
    require(set(response) == set(BINDINGS) | {"schema", "choice"} and response["schema"] == RESPONSE,
            "Unexpected response fields/schema; metadata and origin assertions are not accepted")
    for key in BINDINGS:
        require(type(response[key]) is str and response[key] == envelope[key], "Response binding mismatch: " + key)
    require(type(response["choice"]) is str and response["choice"] in envelope["choices"], "Unsupported choice")
    return response


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        return None


class GitHubReadOnly:
    def __init__(self, token):
        require(type(token) is str and token and "\r" not in token and "\n" not in token, "GITHUB_TOKEN is required")
        self.token = token
        self.opener = urllib.request.build_opener(NoRedirect())

    def __call__(self, path, timeout):
        require(path.startswith("/repos/") and "?" not in path.split("/contents/", 1)[0], "Unexpected API path")
        request = urllib.request.Request("https://api.github.com" + path, method="GET", headers={
            "Authorization": "Bearer " + self.token, "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "hugr-lean-mailbox-transport",
            "Cache-Control": "no-cache"})
        try:
            with self.opener.open(request, timeout=min(10, timeout)) as response:
                require(response.status == 200, "Unexpected GitHub response status")
                return decoded(response.read(MAX_API + 1), MAX_API)
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            raise MailboxError("GitHub GET returned HTTP " + str(error.code)) from None
        except (urllib.error.URLError, TimeoutError, OSError):
            raise MailboxError("GitHub GET failed; transport errors are not retried") from None


def validate_location(repository, ref):
    require(type(repository) is str and re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository), "Invalid repository")
    require(type(ref) is str and re.fullmatch(r"refs/heads/[A-Za-z0-9_./-]+", ref), "Expected a branch ref")
    require(not any(part in ("", ".", "..") or part.startswith(".") or part.endswith((".", ".lock"))
                    for part in ref.split("/")) and ".." not in ref, "Invalid branch ref")


def read_mailbox(repository, ref, path, api_get, remaining):
    base = "/repos/" + repository
    head = api_get(base + "/git/ref/" + urllib.parse.quote(ref[5:], safe="/"), remaining())
    if head is None:
        return None
    require(head.get("ref") == ref and type(head.get("object")) is dict and head["object"].get("type") == "commit",
            "Git ref does not resolve to the requested commit")
    commit = head["object"].get("sha")
    require(type(commit) is str and re.fullmatch(r"[a-f0-9]{40}", commit), "Invalid Git commit SHA")
    item = api_get(base + "/contents/" + path + "?ref=" + commit, remaining())
    if item is None:
        return None
    require(item.get("type") == "file" and item.get("path") == path and item.get("encoding") == "base64", "Unexpected mailbox file")
    require(type(item.get("size")) is int and 0 <= item["size"] <= MAX_RESPONSE, "Mailbox file exceeds its byte limit")
    content, blob = item.get("content"), item.get("sha")
    require(type(content) is str and len(content) <= MAX_RESPONSE * 2 and type(blob) is str
            and re.fullmatch(r"[a-f0-9]{40}", blob), "Invalid mailbox content metadata")
    try:
        raw = base64.b64decode("".join(content.splitlines()), validate=True)
    except (ValueError, UnicodeError):
        raise MailboxError("Invalid mailbox base64") from None
    require(len(raw) == item["size"], "Mailbox size mismatch")
    git_blob = hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
    require(git_blob == blob, "Mailbox Git blob mismatch")
    return raw, {"gitCommitSha": commit, "gitBlobSha": blob, "responseSha256": digest(raw), "responseBytes": len(raw)}


def wait_mailbox(output, repository, ref, token=None, *, api_get=None, clock=time.time, monotonic=time.monotonic,
                 sleep=time.sleep, poll_seconds=1):
    output = Path(output)
    envelope = load_prepared(output)
    validate_location(repository, ref)
    require(type(poll_seconds) in (int, float) and 0 < poll_seconds <= 5, "Invalid poll interval")
    started, started_mono = int(clock() * 1000), monotonic()
    receipt = {"schema": "hugr-lean/mcp-mailbox-consumption/1", "scope": SCOPE, "status": "waiting",
               **{key: envelope[key] for key in BINDINGS}, "repository": repository, "mailboxRef": ref,
               "mailboxPath": "responses/" + envelope["nonce"] + ".json", "startedAtUnixMs": started,
               "deadlineAtUnixMs": envelope["deadlineAtUnixMs"]}
    # Exclusive marker disallows a second waiter, replay, or retry after any outcome.
    write_new(output / "wait-started.json", encoded(receipt))
    deadline_mono = started_mono + max(0, (envelope["deadlineAtUnixMs"] - started) / 1000)
    def remaining():
        left = min((envelope["deadlineAtUnixMs"] - clock() * 1000) / 1000, deadline_mono - monotonic())
        if left <= 0:
            raise Expired("Original 110-second deadline expired")
        return left
    try:
        require(started >= envelope["createdAtUnixMs"], "Clock precedes preparation")
        remaining()
        getter = api_get if api_get is not None else GitHubReadOnly(token)
        while True:
            observed = read_mailbox(repository, ref, receipt["mailboxPath"], getter, remaining)
            remaining()
            if observed is not None:
                raw, provenance = observed
                receipt.update(provenance)
                write_new(output / "response.json", raw)
                response = validate_response(raw, envelope, int(clock() * 1000))
                remaining()
                consumed_at = int(clock() * 1000)
                validate_response(raw, envelope, consumed_at)
                receipt.update(status="consumed", choice=response["choice"], consumedAtUnixMs=consumed_at,
                               totalTransportMs=consumed_at - envelope["createdAtUnixMs"])
                write_new(output / "consumed.json", encoded(receipt))
                return receipt
            sleep(min(poll_seconds, remaining()))
    except Expired as error:
        receipt.update(status="expired", error=str(error))
        raise
    except BaseException as error:
        receipt.update(status="rejected", error=str(error) if isinstance(error, MailboxError) else type(error).__name__)
        raise
    finally:
        receipt.update(finishedAtUnixMs=int(clock() * 1000), elapsedMs=(monotonic() - started_mono) * 1000)
        write_new(output / "wait-receipt.json", encoded(receipt))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    prep = commands.add_parser("prepare", help="Create a transport-only ack request with a new 110-second deadline")
    for name in ("output", "run-id", "run-attempt", "candidate-sha"):
        prep.add_argument("--" + name, required=True)
    prep.add_argument("--session-id")
    prep.add_argument("--request-id")
    wait = commands.add_parser("wait", help="Read a nonce-bound response; no GitHub writes or authorization")
    for name in ("prepared", "repository", "mailbox-ref"):
        wait.add_argument("--" + name, required=True)
    args = parser.parse_args()
    try:
        if args.command == "prepare":
            request_id = args.request_id or secrets.token_hex(16)
            request = encoded({"schema": "hugr-lean/mcp-mailbox-rehearsal/1", "requestId": request_id,
                               "message": "Synthetic communication test only. ack acknowledges transport, not approval.", "choices": ["ack"]})
            result = prepare(args.output, request, run_id=args.run_id, run_attempt=args.run_attempt,
                             candidate_sha=args.candidate_sha, session_id=args.session_id or secrets.token_hex(16),
                             request_id=request_id, choices=["ack"])
        else:
            require(load_prepared(args.prepared)["choices"] == ["ack"], "CLI accepts only the ack rehearsal")
            result = wait_mailbox(args.prepared, args.repository, args.mailbox_ref, os.environ.get("GITHUB_TOKEN"))
        print(encoded(result).decode(), end="")
        return 0
    except (MailboxError, OSError) as error:
        print(encoded({"status": "error", "scope": SCOPE,
                       "error": str(error) if isinstance(error, MailboxError) else type(error).__name__}).decode(), end="")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
