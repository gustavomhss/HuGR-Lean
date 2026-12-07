#!/usr/bin/env python3
"""Prepared 30-request native/candidate/warning K3 experiment for explicit pod JSON.

Not executed in the initial JSON campaign: both v1.37.0 views missed 40%.

One fresh official HTTP request per trial. No activation, tools, recall,
provider fallback, response retries or reruns hidden in the same campaign.
"""
import argparse
import hashlib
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
ROOT = Path(__file__).resolve().parent.parent


def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(filename))
    loaded = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(loaded)
    return loaded


transport = module("json_k3_transport", "kubectl-pods-k3-openrouter.py")
scoring = module("json_k3_judge", "kubectl-pods-json-judge.py")
MODEL, SETTINGS, ENDPOINT = transport.MODEL, transport.SETTINGS, transport.ENDPOINT
require = scoring.require
SOURCE_FILES = [
    "scripts/kubectl-pods-json-k3.py", "scripts/kubectl-pods-json-judge.py",
    "scripts/kubectl-pods-k3-openrouter.py", "scripts/kubectl-pods-k3-run.py", "scripts/kubectl-pods-k3-evidence.py",
]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode()


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    path.write_bytes(encoded(value))
    path.chmod(0o600)


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args], text=True).strip()


def request_body(observation):
    return {"model": MODEL, "stream": False, "temperature": SETTINGS["temperature"],
            "max_tokens": SETTINGS["max_tokens"], "reasoning": SETTINGS["reasoning"], "provider": SETTINGS["provider"],
            "messages": [{"role": "system", "content": "Answer the supplied observation question. Do not use tools."},
                         {"role": "user", "content": scoring.QUESTION + "\n\nBEGIN OBSERVATION\n" + observation + "\nEND OBSERVATION"}]}


def trial(area, observation, oracle, warning_only, secret):
    area.mkdir(parents=True, mode=0o700)
    payload = json.dumps(request_body(observation), ensure_ascii=False, separators=(",", ":")).encode()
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


def summarize(cases, results):
    summaries = {}
    for case_id, case in cases.items():
        summary = {"tokenGate": case["tokenGate"], "renderBudgetMs": case["renderBudgetMs"], "renderLatencyMs": case["renderLatencyMs"]}
        for renderer in ("native", "candidate", "warnings"):
            rows = [r for r in results if r["case"] == case_id and r["renderer"] == renderer]
            times = [r["timeToCorrectMs"] for r in rows]
            summary[renderer] = {
                "planned": 5, "attempted": len(rows), "correct": sum(r["correct"] for r in rows),
                "correctnessDenominator": 5, "medianHttpTimeToCorrectMs": statistics.median(times) if times else None,
                "meanHttpTimeToCorrectMs": statistics.mean(times) if times else None,
                "worstHttpTimeToCorrectMs": max(times) if times else None,
                "wrongOrUnavailable": sum(not r["correct"] for r in rows),
                "dimensions": {name: sum(row.get("dimensions", {}).get(name) is True for row in rows)
                               for name in ("format", "diagnosis", "evidence")}}
        native, candidate = summary["native"], summary["candidate"]
        adjusted = (candidate["medianHttpTimeToCorrectMs"] + case["renderBudgetMs"]
                    if candidate["medianHttpTimeToCorrectMs"] is not None else None)
        summary["candidateMedianWithRenderMs"] = adjusted
        summary["candidateVersusNativePassed"] = bool(
            case["tokenGate"] and native["attempted"] == candidate["attempted"] == 5
            and candidate["correct"] >= native["correct"] and candidate["correct"] >= 3
            and adjusted < native["medianHttpTimeToCorrectMs"])
        summaries[case_id] = summary
    return summaries


def prepare(args):
    metrics_bytes = args.metrics.read_bytes()
    metrics = json.loads(metrics_bytes)
    require(metrics.get("schema") == "hugr-lean/kubectl-pods-json-metrics/1", "Unexpected JSON measurement schema")
    require(metrics["candidateSha"] == git("rev-parse", "HEAD") and not metrics["workingTreeDirty"], "Candidate identity differs")
    require(metrics["unchangedFromFreeze"] is True, "Held-out campaign requires unchanged frozen codec")
    require(not git("status", "--porcelain", "--untracked-files=no"), "Runtime worktree is dirty")
    for name in SOURCE_FILES:
        require(git("ls-files", "--error-unmatch", name) == name, "Runner dependency is not tracked in the candidate")
    check = subprocess.run(["node", "--import", "tsx", str(ROOT / "scripts/kubectl-pods-json-benchmark.mjs"),
                            "--verify", str(args.metrics), str(args.tokenizer_deps)],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, timeout=90)
    receipt = json.loads(check.stdout)
    require(receipt["metricsSha256"] == digest(metrics_bytes), "Fresh input verification differs")
    catalog_bytes = args.model_endpoints.read_bytes()
    catalog = json.loads(catalog_bytes)["data"]
    require(catalog["id"] == MODEL, "Endpoint catalog differs from fixed model")
    endpoints = [entry for entry in catalog["endpoints"] if entry.get("tag") == "nvidia"]
    require(len(endpoints) == 1 and float(endpoints[0]["pricing"]["prompt"]) == float(endpoints[0]["pricing"]["completion"]) == 0,
            "Expected the fixed zero-price Nvidia endpoint")
    cases = {}
    for row in metrics["inputs"]:
        require(row["admitted"] and row["tokenGate"] is True
                and row["view"]["tokens"] <= row["original"]["tokens"] * 0.6,
                "Both complete first views must pass 40% before inference")
        render = row["renderLatencyMs"]
        require(len(render["samples"]) == 11
                and all(type(value) in (int, float) and math.isfinite(value) and value >= 0 for value in render["samples"])
                and render["gateBudget"] == max(render["samples"]), "Invalid measured render budget")
        texts = {"native": Path(row["original"]["path"]).read_text(),
                 "candidate": Path(row["view"]["path"]).read_text(),
                 "warnings": Path(row["warnings"]["path"]).read_text()}
        records = {"native": row["original"], "candidate": row["view"], "warnings": row["warnings"]}
        require(all(digest(text.encode()) == records[key]["sha256"] for key, text in texts.items()), "Consumed input changed")
        oracle = scoring.source_oracle(texts["native"])
        cases[row["id"]] = {"texts": texts, "oracle": oracle, "records": records,
                            "tokenGate": row["tokenGate"], "renderBudgetMs": row["renderLatencyMs"]["gateBudget"], "renderLatencyMs": row["renderLatencyMs"]}
    require(len(cases) == 2, "Expected exactly two measured cases")
    schedule = [{"case": case_id, "renderer": renderer, "repetition": repeat}
                for case_id in sorted(cases) for repeat in range(1, 6) for renderer in ("native", "candidate", "warnings")]
    random.Random(69819).shuffle(schedule)
    plan = {"schema": "hugr-lean/kubectl-pods-json-k3-plan/1", "candidateSha": metrics["candidateSha"],
            "question": scoring.QUESTION, "questionSha256": digest(scoring.QUESTION.encode()),
            "model": MODEL, "endpoint": ENDPOINT, "settings": SETTINGS, "seed": 69819,
            "sourceHashes": {name: digest((ROOT / name).read_bytes()) for name in SOURCE_FILES},
            "metricsSha256": digest(metrics_bytes), "metricsPath": str(args.metrics),
            "modelCatalogSha256": digest(catalog_bytes), "inputVerification": receipt,
            "tokenizer": metrics["tokenizer"], "frozenCodecSha": metrics["frozenCodecSha"],
            "unchangedFromFreeze": metrics["unchangedFromFreeze"],
            "cases": {key: {"observations": case["records"], "oracle": case["oracle"],
                            "tokenGate": case["tokenGate"], "renderBudgetMs": case["renderBudgetMs"], "renderLatencyMs": case["renderLatencyMs"]}
                      for key, case in cases.items()},
            "trials": schedule, "maximumRequests": 30, "activationAllowed": False,
            "timeMetric": "HTTP time to correct (wrong/timeout=60000ms); candidate median adds worst observed cold/warm parser/view/recovery render time. Native command time is common and not included.",
            "criteria": {"minimumTokenReductionPerCase": 0.4, "freshSessionsPerArmCase": 5,
                         "correctness": "candidate >= native, with at least three correct candidate answers for a correct median",
                         "time": "candidate median HTTP time-to-correct + worst observed render < native median HTTP time-to-correct",
                         "warningAlternate": "five independently graded abstention responses per case; not a diagnosis substitute"}}
    return cases, plan


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for flag in ("metrics", "tokenizer-deps", "model-endpoints", "output"):
        parser.add_argument("--" + flag, type=Path, required=True)
    parser.add_argument("--prepare-only", action="store_true")
    parser.add_argument("--approved-plan-sha", help="Required for execution; SHA-256 of the previously prepared exact plan.json")
    args = parser.parse_args()
    for key in ("metrics", "tokenizer_deps", "model_endpoints", "output"):
        setattr(args, key, getattr(args, key).resolve())
    require(not args.output.exists(), "Use a fresh output directory; no trial overwrite or resume")
    cases, plan = prepare(args)
    plan_hash = digest(encoded(plan))
    if not args.prepare_only:
        require(args.approved_plan_sha == plan_hash, "Prepared plan hash differs; review the exact new plan before inference")
        secret = os.environ.get("OPENROUTER_API_KEY", "").strip()
        require(bool(secret), "OPENROUTER_API_KEY is required for inference")
        require(secret.encode() not in encoded(plan), "Credential appears in plan; refusing artifact")
    args.output.mkdir(parents=True, mode=0o700)
    save(args.output / "plan.json", plan)
    print(json.dumps({"planSha256": plan_hash, "requests": 30, "preparedOnly": args.prepare_only}), flush=True)
    if args.prepare_only:
        return
    results, identities, last_start = [], set(), 0
    for number, scheduled in enumerate(plan["trials"], 1):
        time.sleep(max(0, SETTINGS["minimumRequestSpacingSeconds"] - (time.monotonic() - last_start)))
        case, renderer = cases[scheduled["case"]], scheduled["renderer"]
        area = args.output / "trials" / f"{number:03d}-{renderer}"
        last_start = time.monotonic()
        result = trial(area, case["texts"][renderer], case["oracle"], renderer == "warnings", secret)
        identifier = result.get("generationId")
        if identifier in identities:
            result.update({"status": "invalid_provider_evidence", "correct": False, "timeToCorrectMs": 60000,
                           "reason": "Generation identity reused across independent requests"})
        if identifier:
            identities.add(identifier)
        result.update(scheduled)
        record = case["records"][renderer]
        result.update({"firstViewTokens": record["tokens"], "firstViewBytes": record["bytes"], "firstViewSha256": record["sha256"]})
        save(area / "result.json", result)
        results.append(result)
        summaries = summarize(cases, results)
        complete = len(results) == len(plan["trials"])
        passed = complete and all(row["status"] in ("correct", "wrong") for row in results) \
            and all(row["candidateVersusNativePassed"] for row in summaries.values())
        save(args.output / "results.json", {"schema": "hugr-lean/kubectl-pods-json-k3-results/1",
            "candidateSha": plan["candidateSha"], "planSha256": plan_hash, "model": MODEL, "settings": SETTINGS,
            "planned": 30, "attempted": len(results), "complete": complete, "K3": "PASS" if passed else "NOT_PASSED",
            "activationAllowed": False, "otherGates": "K1/K2/K4/K5/K6 require their separate evidence",
            "summaries": summaries, "trials": results})
        print(json.dumps({**scheduled, "status": result["status"], "timeToCorrectMs": result["timeToCorrectMs"]}), flush=True)
        if result["status"] not in ("correct", "wrong"):
            break


if __name__ == "__main__":
    main()
