#!/usr/bin/env python3
"""Transport a real parked form and an explicit reply; never choose an answer.

This CI companion has the GitHub token. The collector and MCP child do not.
Git commits identify transported bytes, not a human origin. The interactive
client must show the actual form to the person and relay only their new answer.
There is no automatic response, policy command, retry or timeout extension.
"""
import argparse
import base64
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


def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(filename))
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


mailbox = module("human_mailbox", "kubectl-pods-mcp-mailbox.py")
publisher = module("human_publisher", "kubectl-pods-mcp-publish.py")
client = module("human_client", "kubectl-pods-mcp-client.py")
require, encoded, decoded = mailbox.require, mailbox.encoded, mailbox.decoded
digest, read_bytes, write_new = mailbox.digest, mailbox.read_bytes, mailbox.write_new
REPOSITORY, REF, BRANCH = publisher.REPOSITORY, publisher.REF, publisher.BRANCH
REQUEST_SCHEMA, RESPONSE_SCHEMA = "hugr-lean/mcp-human-request/1", "hugr-lean/mcp-human-response/1"
BINDINGS = (*mailbox.BINDINGS, "case")
FIELDS = set(BINDINGS) | {"schema", "command", "cwd", "createdAtUnixMs", "deadlineAtUnixMs", "choices"}
CHOICES, CASES = ["once", "decline", "cancel"], ("checkout", "billing")


def validate_request(raw, envelope, environment):
    require(type(envelope) is dict and set(envelope) == FIELDS and envelope["schema"] == REQUEST_SCHEMA,
            "Unexpected actual-request envelope")
    publisher.validate_current_run(envelope, environment)
    for key in BINDINGS:
        require(type(envelope[key]) is str and 0 < len(envelope[key]) <= 128, "Invalid binding: " + key)
    for key in ("runId", "runAttempt"):
        require(re.fullmatch(r"[1-9][0-9]{0,19}", envelope[key]), "Invalid run identity")
    for key, length in (("candidateSha", 40), ("nonce", 64), ("requestSha256", 64)):
        require(re.fullmatch("[a-f0-9]{" + str(length) + "}", envelope[key]), "Invalid binding: " + key)
    for key in ("requestId", "sessionId"):
        require(re.fullmatch(r"[A-Za-z0-9_.:-]{1,128}", envelope[key]), "Invalid session/request identity")
    case = envelope["case"]
    require(case in CASES and envelope["choices"] == CHOICES, "Unsupported case or choices")
    command = "kubectl describe pods -n " + case + " -l app=" + case + " --show-events=true"
    require(envelope["command"] == command, "Unexpected comparator command")
    cwd = Path(environment.get("GITHUB_WORKSPACE", "")).resolve(strict=True)
    require(envelope["cwd"] == str(cwd) and cwd.is_dir(), "Request cwd differs from the CI checkout")
    start, end = envelope["createdAtUnixMs"], envelope["deadlineAtUnixMs"]
    require(type(start) is int and type(end) is int and start > 0 and 0 < end - start <= 55_000,
            "Request exceeds the unchanged client's conservative deadline")
    require(digest(raw) == envelope["requestSha256"], "Actual request hash differs")
    pending = client.pending_form(decoded(raw, mailbox.MAX_REQUEST), "leanctx-kubectl-" + case, "ctx_shell")
    require(pending["elicitationId"] == envelope["requestId"] and pending["expiresAt"] >= end,
            "Actual request id or expiry differs")
    require(re.findall(r"^Command: (.*)$", pending["message"], re.MULTILINE) == [command],
            "Actual form does not display exactly one matching Command line")
    client.response_arguments(pending, envelope["requestId"], "once")  # Validate offered schema only.
    return pending


def validate_response(raw, envelope, now_ms):
    require(envelope["createdAtUnixMs"] <= now_ms < envelope["deadlineAtUnixMs"], "Actual pending form expired")
    value = decoded(raw, mailbox.MAX_RESPONSE)
    require(set(value) == set(BINDINGS) | {"schema", "choice"} and value["schema"] == RESPONSE_SCHEMA,
            "Unexpected response fields; origin assertions and metadata are not accepted")
    require(all(type(value[key]) is str and value[key] == envelope[key] for key in BINDINGS),
            "Actual response does not match the pending request")
    require(type(value["choice"]) is str and value["choice"] in CHOICES, "No explicit supported decision")
    return value


class ActualRequestPublisher:
    def __init__(self, token):
        require(type(token) is str and token and "\r" not in token and "\n" not in token, "Missing mailbox token")
        self.token = token
        self.get = mailbox.GitHubReadOnly(token)
        self.opener = urllib.request.build_opener(mailbox.NoRedirect())

    def create(self, path, raw, remaining):
        require(re.fullmatch(r"requests/[1-9][0-9]{0,19}-[1-9][0-9]{0,19}/(?:checkout|billing)\.json", path),
                "Unexpected actual-request publication path")
        require(len(raw) <= mailbox.MAX_REQUEST, "Actual publication exceeds its byte limit")
        api_path = "/repos/" + REPOSITORY + "/contents/" + path
        require(self.get(api_path + "?ref=" + urllib.parse.quote(BRANCH, safe=""), remaining()) is None,
                "Actual request file exists; replacement is forbidden")
        payload = encoded({"message": "test(kubectl): relay pending LeanCTX form " + path,
                           "content": base64.b64encode(raw).decode(), "branch": BRANCH})
        request = urllib.request.Request("https://api.github.com" + api_path, data=payload, method="PUT", headers={
            "Authorization": "Bearer " + self.token, "Accept": "application/vnd.github+json",
            "Content-Type": "application/json", "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "hugr-lean-actual-form-relay"})
        try:
            with self.opener.open(request, timeout=min(10, remaining())) as response:
                require(response.status == 201, "Actual request must be newly created")
                value = decoded(response.read(mailbox.MAX_API + 1), mailbox.MAX_API)
        except urllib.error.HTTPError as error:
            raise mailbox.MailboxError("Actual publication returned HTTP " + str(error.code) + "; no retry") from None
        except (urllib.error.URLError, TimeoutError, OSError):
            raise mailbox.MailboxError("Actual publication outcome may be unknown; no retry") from None
        content, commit = value.get("content", {}), value.get("commit", {})
        sha, blob = commit.get("sha"), publisher.git_blob(raw)
        require(type(sha) is str and re.fullmatch(r"[a-f0-9]{40}", sha), "Missing actual-publication commit")
        require(content.get("type") == "file" and content.get("path") == path and content.get("sha") == blob
                and type(content.get("size")) is int and content["size"] == len(raw), "Actual-publication content differs")
        require(commit.get("url") == publisher.API_BASE + "/git/commits/" + sha
                and content.get("git_url") == publisher.API_BASE + "/git/blobs/" + blob, "Publication repository differs")
        return {"gitCommitSha": sha, "gitBlobSha": blob, "contentSha256": digest(raw), "contentBytes": len(raw)}


def relay(directory, environment, transport, *, clock=time.time, monotonic=time.monotonic, sleep=time.sleep):
    directory = Path(directory)
    require(directory.is_dir() and not directory.is_symlink(), "Invalid local relay directory")
    raw = read_bytes(directory / "pending.json", mailbox.MAX_REQUEST)
    envelope = decoded(read_bytes(directory / "envelope.json", mailbox.MAX_RESPONSE), mailbox.MAX_RESPONSE)
    validate_request(raw, envelope, environment)
    now, mono = int(clock() * 1000), monotonic()
    require(now >= envelope["createdAtUnixMs"], "Clock precedes the actual request")
    deadline_mono = mono + max(0, (envelope["deadlineAtUnixMs"] - now) / 1000)
    receipt = {"schema": "hugr-lean/mcp-human-relay-receipt/1", "scope": mailbox.SCOPE,
               "status": "relaying", "publicationOutcome": "not_attempted", **{key: envelope[key] for key in BINDINGS},
               "startedAtUnixMs": now, "deadlineAtUnixMs": envelope["deadlineAtUnixMs"]}
    write_new(directory / "relay-started.json", encoded(receipt))
    def remaining():
        left = min((envelope["deadlineAtUnixMs"] - clock() * 1000) / 1000, deadline_mono - monotonic())
        if left <= 0:
            raise mailbox.Expired("Actual form deadline expired; no response and no retry")
        return left
    try:
        remaining()
        template = {"schema": RESPONSE_SCHEMA, **{key: envelope[key] for key in BINDINGS}}
        publication = encoded({"schema": "hugr-lean/mcp-human-publication/1", "scope": mailbox.SCOPE,
                               "rawRequestBase64": base64.b64encode(raw).decode(), "envelope": envelope,
                               "responseTemplate": template, "requestBytes": len(raw)})
        path = "requests/" + envelope["runId"] + "-" + envelope["runAttempt"] + "/" + envelope["case"] + ".json"
        write_new(directory / "publication.json", publication)
        receipt.update(publicationOutcome="unknown", publicationPath=path)
        receipt["publication"] = transport.create(path, publication, remaining)
        receipt["publicationOutcome"] = "created"
        write_new(directory / "publication-receipt.json", encoded(receipt["publication"]))
        response_path = "responses/" + envelope["nonce"] + ".json"
        while True:
            remaining()
            observed = mailbox.read_mailbox(REPOSITORY, REF, response_path, transport.get, remaining)
            if observed is not None:
                response_raw, provenance = observed
                receipt["response"] = provenance
                write_new(directory / "response.json", response_raw)
                remaining()
                consumed_at, consumed_mono = int(clock() * 1000), monotonic()
                response = validate_response(response_raw, envelope, consumed_at)
                require(consumed_mono < deadline_mono, "Monotonic form deadline expired")
                receipt.update(status="delivered", choice=response["choice"], response=provenance,
                               deliveredAtUnixMs=consumed_at, totalTransportMs=consumed_at - envelope["createdAtUnixMs"])
                write_new(directory / "delivery.json", encoded(receipt))
                remaining()
                write_new(directory / "DELIVERED", b"")
                return receipt
            sleep(min(0.5, remaining()))
    except BaseException as error:
        receipt.update(status="blocked", error=str(error) if isinstance(error, (ValueError, mailbox.MailboxError)) else type(error).__name__)
        raise
    finally:
        receipt["finishedAtUnixMs"] = int(clock() * 1000)
        write_new(directory / "relay-receipt.json", encoded(receipt))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True)
    parser.add_argument("--capture-status", required=True)
    args = parser.parse_args()
    output, status = Path(args.output).resolve(), Path(args.capture_status).resolve()
    transport = ActualRequestPublisher(os.environ.get("MCP_MAILBOX_PUBLISH_TOKEN"))
    stop = time.monotonic() + 1200
    try:
        for case in CASES:
            directory = output / case / "relay"
            while not (directory / "READY").exists():
                require(time.monotonic() < stop, "Capture did not produce an actual form within 1200 seconds")
                require(not status.exists(), "Capture ended before the next actual form; inspect its receipt")
                if (output / "summary.json").exists():
                    raise mailbox.MailboxError("Comparator ended before the next form; inspect its summary")
                time.sleep(0.5)
            result = relay(directory, os.environ, transport)
            print(encoded(result).decode(), end="", flush=True)
            if result["choice"] != "once":
                return 0  # The collector relays the person's decline/cancel and stops.
        return 0
    except (ValueError, OSError) as error:
        output.mkdir(parents=True, exist_ok=True)
        receipt = {"schema": "hugr-lean/mcp-human-relay-blocker/1", "status": "blocked",
                   "error": str(error) if isinstance(error, ValueError) else type(error).__name__,
                   "K3": "BLOCKED", "activationAllowed": False, "automaticAnswer": False}
        write_new(output / "relay-blocker.json", encoded(receipt))
        print(encoded(receipt).decode(), end="", flush=True)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
