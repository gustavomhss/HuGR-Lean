#!/usr/bin/env python3
"""Fixed-observation Nemotron baselines via one official HTTP request per trial.

No harness, command execution, provider retries or activation. The external
comparator remains a required missing arm, so this runner cannot report K3 PASS.
"""
import argparse
import importlib.util
import json
import math
import os
from pathlib import Path
import random
import signal
import statistics
import subprocess
import sys
import time
import urllib.error
import urllib.request

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("k3_baselines", Path(__file__).with_name("kubectl-pods-k3-run.py"))
baseline = importlib.util.module_from_spec(spec)
spec.loader.exec_module(baseline)
MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free"
PROVIDER = "Nvidia"
ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"
SETTINGS = {
    "transport": "official OpenRouter HTTPS, non-streaming", "temperature": 0,
    "max_tokens": 4096, "reasoning": {"enabled": False, "effort": "none"},
    "provider": {"only": ["nvidia"], "order": ["nvidia"], "allow_fallbacks": False,
                 "max_price": {"prompt": 0, "completion": 0, "request": 0}},
    "deadlineSeconds": 60, "minimumRequestSpacingSeconds": 3.1,
    "clientRetries": 0, "tools": "not supplied", "recall": "not used",
}
require = baseline._evidence.require
digest = baseline.digest
save = baseline.save
ROUND4_INPUTS = {
    "billing": {"input": "32d9113f0ed5611473cc6c561bd14ce15a60bfd287bf4caea53cf58cecfcb90f",
                "truth": "34fdb12847663493a8267e264c4085e6f219f87f6c31c848cdee3e83e4e2486f",
                "warnings": "add1608a59ffbe4564f08b991c186d5f3b41212d8e8f4afd8686d4e43cdb1869"},
    "checkout": {"input": "7c7773a9f1b1c10cb5a02622214a69d321cea2947f0ccd1a046f94a86c6253e4",
                 "truth": "ece719e8865250a1a4064aa8cb426861fd88131aa444d7de153822133a2a8a4d",
                 "warnings": "251e85a6b230a218438b9af93b97be73c825e636380459d1f75a96d24bd6b2a3"},
}


def question(protocol):
    require(protocol in ("round3", "round4"), "Unknown comparison protocol")
    return baseline.QUESTION_ROUND4 if protocol == "round4" else baseline.QUESTION


def request_body(observation, protocol="round3"):
    prompt = question(protocol) + "\n\nBEGIN OBSERVATION\n" + observation + "\nEND OBSERVATION"
    return {"model": MODEL, "stream": False, "temperature": SETTINGS["temperature"],
            "max_tokens": SETTINGS["max_tokens"], "reasoning": SETTINGS["reasoning"],
            "provider": SETTINGS["provider"], "messages": [
                {"role": "system", "content": "Answer the supplied observation question. Do not use tools."},
                {"role": "user", "content": prompt}]}


def verify_response(data):
    """Check the real API response shape; unit tests supply offline objects only."""
    require(isinstance(data, dict) and not data.get("error"), "API response contains an error")
    require(data.get("model") == MODEL and data.get("provider") == PROVIDER,
            "Returned model or provider differs from the predeclared selection")
    require(isinstance(data.get("id"), str) and bool(data["id"]), "Missing generation identity")
    require(data.get("object") == "chat.completion", "Unexpected API response object")
    choices = data.get("choices")
    require(isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict),
            "Expected one response choice")
    choice = choices[0]
    require(type(choice.get("index")) is int and choice["index"] == 0
            and choice.get("finish_reason") == "stop", "Incomplete generation")
    message = choice.get("message")
    require(isinstance(message, dict) and message.get("role") == "assistant", "Missing assistant response")
    require(isinstance(message.get("content"), str) and bool(message["content"]), "Missing assistant text")
    require(not any(message.get(key) for key in ("tool_calls", "function_call", "refusal", "reasoning", "reasoning_details")),
            "Unexpected tool, refusal or reasoning content")
    usage = data.get("usage")
    require(isinstance(usage, dict), "Missing provider usage")
    for key in ("prompt_tokens", "completion_tokens", "total_tokens"):
        require(type(usage.get(key)) is int and usage[key] > 0, "Missing or invalid provider " + key)
    require(usage["total_tokens"] == usage["prompt_tokens"] + usage["completion_tokens"], "Token total mismatch")
    require(type(usage.get("cost")) in (int, float) and math.isfinite(usage["cost"]) and usage["cost"] == 0,
            "Response does not report the required zero price")
    detail = usage.get("completion_tokens_details")
    require(isinstance(detail, dict) and type(detail.get("reasoning_tokens")) is int
            and detail["reasoning_tokens"] == 0, "Response does not report disabled reasoning")
    return {"answer": message["content"], "generationId": data["id"], "responseModel": data["model"],
            "responseProvider": data["provider"], "providerUsage": usage, "responseIdentityVerified": True}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def deadline(*args):
    raise TimeoutError("60-second total request deadline")


def trial(area, observation, oracle, warning_only, secret, protocol="round3"):
    area.mkdir(parents=True)
    body = request_body(observation, protocol)
    payload = json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode()
    require(secret.encode() not in payload, "Credential appears in observation; refusing request")
    (area / "request.json").write_bytes(payload)
    request = urllib.request.Request(ENDPOINT, data=payload, method="POST",
        headers={"Content-Type": "application/json", "Authorization": "Bearer " + secret})
    raw, http_status, error = b"", None, None
    signal.signal(signal.SIGALRM, deadline)
    started = time.perf_counter()
    signal.setitimer(signal.ITIMER_REAL, SETTINGS["deadlineSeconds"])
    try:
        try:
            response = urllib.request.build_opener(NoRedirect).open(request, timeout=60)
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
        result["reason"] = "Request failed or exceeded the fixed response bound."
        return result
    try:
        data = json.loads(raw)
        require(isinstance(data, dict), "Response is not an object")
        if http_status != 200 or data.get("error"):
            result.update({"status": "provider_blocked", "providerError": data.get("error"),
                           "reason": "Provider rejected the request; stop without retry or fallback."})
            return result
        evidence = verify_response(data)
        answer = evidence.pop("answer")
        (area / "answer.txt").write_text(answer)
        if protocol == "round4":
            grading = baseline.judge_round4(answer, oracle, warning_only)
            correct, reason = grading["correct"], grading["reason"]
            result.update({"dimensions": grading["dimensions"], "gradingIssues": grading["issues"]})
        else:
            correct, reason = baseline.judge(answer, oracle, warning_only)
        result.update(evidence)
        result.update({"correct": correct, "reason": reason, "status": "correct" if correct else "wrong",
                       "timeToCorrectMs": elapsed_ms if correct else 60000, "answerSha256": digest(answer.encode())})
    except (ValueError, TypeError, KeyError):
        result.update({"status": "invalid_provider_evidence", "reason": "Response identity/usage/completion failed validation."})
    return result


def prepare_case(args, raw_path):
    relative = raw_path.relative_to(args.captures)
    check = subprocess.run(["node", "--import", "tsx", str(Path(__file__).with_name("kubectl-pods-k3-input.mjs")),
        str(args.captures.resolve()), str(args.views.resolve()), str(relative), args.candidate_sha],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, timeout=30)
    verification = baseline._evidence.verify_input_receipt(json.loads(check.stdout), args.prepare_only)
    buffers = {"input": raw_path.read_bytes(), "view": (args.views / relative.with_suffix(".lean.txt")).read_bytes(),
               "truth": raw_path.with_name("truth.json").read_bytes(), "warnings": raw_path.with_name("warnings.txt").read_bytes()}
    consumed = baseline._evidence.verify_consumed_inputs(verification, buffers)
    if args.protocol == "round4":
        require(args.variant == "pods-events", "Round4 fixes the explicit-events variant")
        pinned = ROUND4_INPUTS.get(str(relative.parent))
        require(pinned is not None and all(digest(buffers[key]) == expected for key, expected in pinned.items()),
                "Round4 input/truth/warnings differ from the predeclared fixed corpus")
    raw, view, warnings = (buffers[key].decode("utf-8") for key in ("input", "view", "warnings"))
    oracle_builder = baseline._evidence.source_oracle_round4 if args.protocol == "round4" else baseline.source_oracle
    oracle = oracle_builder(raw, json.loads(buffers["truth"]))
    texts = {"native": raw, "candidate": view, "warnings": warnings}
    tokens = dict(zip(texts, baseline.count_tokens(args.tokenizer_deps, list(texts.values()))))
    return {"texts": texts, "oracle": oracle, "tokens": tokens, "inputVerification": verification,
            "consumedInputVerification": consumed, "tokenGate": tokens["candidate"] <= tokens["native"] * .6,
            "sha256": {name: digest(text.encode()) for name, text in texts.items()}}


def summarize(cases, results):
    medians = {}
    for key in cases:
        medians[key] = {}
        for renderer in ("native", "candidate", "warnings"):
            rows = [r for r in results if r["case"] == key and r["renderer"] == renderer]
            medians[key][renderer] = {"attempted": len(rows), "planned": 5, "correct": sum(r["correct"] for r in rows),
                "medianTimeToCorrectMs": statistics.median(r["timeToCorrectMs"] for r in rows) if rows else None}
            if any("dimensions" in row for row in rows):
                medians[key][renderer]["dimensions"] = {dimension: {
                    "graded": sum(dimension in row.get("dimensions", {}) for row in rows),
                    "passed": sum(row.get("dimensions", {}).get(dimension) is True for row in rows)}
                    for dimension in ("format", "diagnosis", "evidence")}
        native, candidate = (medians[key][name] for name in ("native", "candidate"))
        medians[key]["candidateVersusNativePassed"] = bool(cases[key]["tokenGate"]
            and native["attempted"] == candidate["attempted"] == 5
            and candidate["correct"] >= native["correct"]
            and candidate["medianTimeToCorrectMs"] < native["medianTimeToCorrectMs"])
    return medians


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("captures", "views", "output", "tokenizer-deps", "comparator-blocker", "model-endpoints"):
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--candidate-sha", required=True)
    parser.add_argument("--variant", choices=["pods-default", "pods-events"], default="pods-events")
    parser.add_argument("--protocol", choices=["round3", "round4"], default="round3")
    parser.add_argument("--prepare-only", action="store_true")
    args = parser.parse_args()
    args.output = args.output.resolve()
    require(not args.output.exists() or not any(args.output.iterdir()), "Use a fresh output directory")
    args.output.mkdir(parents=True, exist_ok=True)
    catalog_bytes = args.model_endpoints.read_bytes()
    catalog = json.loads(catalog_bytes)["data"]
    require(catalog["id"] == MODEL, "Endpoint catalog model differs")
    endpoints = [value for value in catalog["endpoints"] if value.get("tag") == "nvidia"]
    require(len(endpoints) == 1 and endpoints[0]["pricing"]["prompt"] == endpoints[0]["pricing"]["completion"] == "0",
            "Expected a cataloged free Nvidia endpoint")
    blocker = json.loads(args.comparator_blocker.read_text())
    require(blocker["status"] == "blocked" and blocker["commandExecuted"] is False and blocker["policyChanged"] is False,
            "Missing unchanged external comparator blocker")
    save(args.output / "comparator-blocker.json", blocker)
    cases = {str(path.relative_to(args.captures).parent): prepare_case(args, path)
             for path in sorted(args.captures.rglob(args.variant + ".txt"))}
    require(sorted(cases) == ["billing", "checkout"], "Expected exactly the two controlled rollout cases")
    schedule = [{"case": key, "renderer": renderer, "repetition": repetition}
                for key in cases for repetition in range(1, 6) for renderer in cases[key]["texts"]]
    random.Random(69819).shuffle(schedule)
    root = Path(__file__).resolve().parent.parent
    runtime_commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root).decode().strip()
    sources = [Path(__file__), Path(__file__).with_name("kubectl-pods-k3-run.py"),
               Path(__file__).with_name("kubectl-pods-k3-evidence.py"), Path(__file__).with_name("kubectl-pods-k3-input.mjs")]
    if args.protocol == "round4":
        sources.append(root / "docs/benchmark/kubectl-pods-round-4-protocol.md")
    fixed_question = question(args.protocol)
    plan = {"schema": "hugr-lean/kubectl-k3-openrouter-plan/1", "candidateSha": args.candidate_sha,
            "runtimeCommit": runtime_commit, "sourceHashes": {str(path.relative_to(root)): digest(path.read_bytes()) for path in sources},
            "protocol": args.protocol, "question": fixed_question, "questionSha256": digest(fixed_question.encode()),
            "model": MODEL, "settings": SETTINGS, "seed": 69819, "variant": args.variant,
            "catalogSha256": digest(catalog_bytes), "tokenizer": baseline.TOKENIZER,
            "cases": {key: {name: value for name, value in case.items() if name != "texts"} for key, case in cases.items()},
            "trials": schedule, "K3": "BLOCKED", "activationAllowed": False,
            "scope": "Fixed-observation HTTP response timing; no OpenCode or native-tool integration proof"}
    save(args.output / "plan.json", plan)
    if args.prepare_only:
        return
    if args.protocol == "round4":
        require(all(case["tokenGate"] for case in cases.values()), "Round4 requires both fixed first views to pass 40% before inference")
    secret = os.environ.get("OPENROUTER_API_KEY", "").strip()
    require(bool(secret), "OPENROUTER_API_KEY is required for inference")
    results, identities, last_start = [], set(), 0
    for index, scheduled in enumerate(schedule):
        time.sleep(max(0, SETTINGS["minimumRequestSpacingSeconds"] - (time.monotonic() - last_start)))
        area = args.output / "trials" / f"{index + 1:03d}-{scheduled['renderer']}"
        case, renderer = cases[scheduled["case"]], scheduled["renderer"]
        last_start = time.monotonic()
        result = trial(area, case["texts"][renderer], case["oracle"], renderer == "warnings", secret, args.protocol)
        identifier = result.get("generationId")
        if identifier in identities:
            result.update({"status": "invalid_provider_evidence", "correct": False, "timeToCorrectMs": 60000,
                           "reason": "Generation identity was reused across independent requests"})
        if identifier:
            identities.add(identifier)
        result.update(scheduled)
        result.update({"firstViewTokens": case["tokens"][renderer], "firstViewBytes": len(case["texts"][renderer].encode()),
                       "firstViewSha256": case["sha256"][renderer]})
        save(area / "result.json", result)
        results.append(result)
        save(args.output / "results.json", {"K3": "BLOCKED", "activationAllowed": False, "candidateSha": args.candidate_sha,
            "runtimeCommit": runtime_commit, "model": MODEL, "settings": SETTINGS, "variant": args.variant, "protocol": args.protocol,
            "reason": "Required external comparator arm missing; these are fixed-observation API baselines only.",
            "planned": len(schedule), "attempted": len(results), "medians": summarize(cases, results), "trials": results})
        print(json.dumps({**scheduled, "status": result["status"], "timeToCorrectMs": result["timeToCorrectMs"]}), flush=True)
        if result["status"] not in ("correct", "wrong"):
            break


if __name__ == "__main__":
    main()
