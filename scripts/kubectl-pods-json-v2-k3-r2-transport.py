#!/usr/bin/env python3
"""R2 question adapter over the unchanged strict judge and HTTP contract.

MIT donor: this repository, scripts/kubectl-pods-json-k3.py at
31ec4d88b5fcc3fda1934fd143bd13136ebda609. trial is copied with one functional
change: an explicit common question argument. Provider verification, deadline,
no retry/fallback, credential exclusion and scoring are preserved verbatim.
"""
import importlib.util
import json
from pathlib import Path
import signal
import sys
import time
import urllib.error
import urllib.request

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("r2_frozen_transport", Path(__file__).with_name("kubectl-pods-json-k3.py"))
legacy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(legacy)
MODEL, SETTINGS, ENDPOINT = legacy.MODEL, legacy.SETTINGS, legacy.ENDPOINT
transport, scoring = legacy.transport, legacy.scoring
require, digest, save = legacy.require, legacy.digest, legacy.save


def request_body(observation, question):
    require(isinstance(question, str) and bool(question), "Explicit reviewed question required")
    body = legacy.request_body(observation)
    body["messages"][1]["content"] = question + "\n\nBEGIN OBSERVATION\n" + observation + "\nEND OBSERVATION"
    return body


def trial(area, observation, oracle, warning_only, secret, question):
    area.mkdir(parents=True, mode=0o700)
    payload = json.dumps(request_body(observation, question), ensure_ascii=False, separators=(",", ":")).encode()
    require(secret.encode() not in payload, "Credential appears in observation; refusing request")
    (area / "request.json").write_bytes(payload)
    save(area / "result.json", {"status": "request_in_flight", "requests": 1, "requestSha256": digest(payload),
                                "reason": "If execution stops here, the provider outcome is unknown; do not silently retry."})
    request = urllib.request.Request(ENDPOINT, data=payload, method="POST", headers={
        "Content-Type": "application/json", "Authorization": "Bearer " + secret})
    raw, http_status, error = b"", None, None
    signal.signal(signal.SIGALRM, transport.deadline)
    started = time.perf_counter()
    signal.setitimer(signal.ITIMER_REAL, SETTINGS["deadlineSeconds"])
    try:
        try:
            response = urllib.request.build_opener(transport.NoRedirect).open(request, timeout=60)
            http_status = response.status
        except urllib.error.HTTPError as caught:
            response, http_status = caught, caught.code
        with response:
            raw = response.read(5 * 1024 * 1024 + 1)
    except (OSError, TimeoutError) as caught:
        error = type(caught).__name__
    finally:
        elapsed_ms = (time.perf_counter() - started) * 1000
        signal.setitimer(signal.ITIMER_REAL, 0)
    require(secret.encode() not in raw, "Credential appears in response; refusing artifact")
    (area / "response.json").write_bytes(raw)
    result = {"status": "infrastructure_error", "correct": False, "timeToCorrectMs": 60000,
              "elapsedMs": elapsed_ms, "httpStatus": http_status, "requests": 1, "clientRetries": 0,
              "extraToolCalls": 0, "recallCalls": 0, "requestSha256": digest(payload),
              "responseSha256": digest(raw), "errorType": error}
    if error or elapsed_ms >= 60000 or len(raw) > 5 * 1024 * 1024:
        result["reason"] = "Request failed or exceeded the predeclared deadline/bound; no retry."
        return result
    try:
        data = json.loads(raw)
        require(isinstance(data, dict), "Response is not an object")
        if http_status != 200 or data.get("error"):
            result.update({"status": "provider_blocked", "providerError": data.get("error"),
                           "reason": "Provider rejected the request; stop without retry or fallback."})
            return result
        evidence = transport.verify_response(data)
        answer = evidence.pop("answer")
        (area / "answer.txt").write_text(answer)
        grading = scoring.judge(answer, oracle, warning_only)
        result.update(evidence)
        result.update(grading)
        result.update({"status": "correct" if grading["correct"] else "wrong",
                       "timeToCorrectMs": elapsed_ms if grading["correct"] else 60000,
                       "answerSha256": digest(answer.encode())})
    except (ValueError, TypeError, KeyError):
        result.update({"status": "invalid_provider_evidence", "reason": "Model/provider/usage/completion failed validation."})
    return result
