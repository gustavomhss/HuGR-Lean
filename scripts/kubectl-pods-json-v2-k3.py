#!/usr/bin/env python3
"""One reviewed, fresh 30-request K3 campaign for the frozen pod JSON v2 view.

Uses HuGR-Lean's MIT judge and HTTP transport at
31ec4d88b5fcc3fda1934fd143bd13136ebda609 without changing their question,
model settings, response validation or scoring. Adds paired-client provenance,
five-slot failure accounting and a flushed, hash-chained attempt journal.
No production activation, retries, provider fallback or implicit resume.
"""
import argparse
import hashlib
import importlib.util
import json
import math
import os
from pathlib import Path
import statistics
import sys
import time

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("v2_k3_evidence", Path(__file__).with_name("kubectl-pods-json-v2-k3-evidence.py"))
evidence = importlib.util.module_from_spec(spec)
spec.loader.exec_module(evidence)
legacy = evidence.legacy
require, encoded, digest = evidence.require, evidence.encoded, evidence.digest
MODEL, SETTINGS = legacy.MODEL, legacy.SETTINGS
PENALTY_MS = SETTINGS["deadlineSeconds"] * 1000
ARMS = evidence.ARMS


def save(path, value, exclusive=False):
    """Flush each receipt; mutable summaries replace atomically, plans never do."""
    target = path if exclusive else path.with_name(path.name + ".tmp")
    descriptor = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, "wb") as stream:
        stream.write(encoded(value))
        stream.flush()
        os.fsync(stream.fileno())
    if not exclusive:
        os.replace(target, path)


class Journal:
    def __init__(self, path):
        self.stream = os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb")
        self.sequence, self.previous = 0, None

    def append(self, event, **fields):
        self.sequence += 1
        row = {"sequence": self.sequence, "atUnixMs": time.time_ns() // 1000000,
               "event": event, "previousSha256": self.previous, **fields}
        canonical = json.dumps(row, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
        self.previous = hashlib.sha256(canonical).hexdigest()
        row["sha256"] = self.previous
        self.stream.write((json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n").encode())
        self.stream.flush()
        os.fsync(self.stream.fileno())

    def close(self):
        self.stream.close()


def reported_usage(rows):
    verified = [row["providerUsage"] for row in rows
                if row.get("responseIdentityVerified") is True and isinstance(row.get("providerUsage"), dict)]
    return {"responsesWithVerifiedUsage": len(verified), "responsesWithUnknownUsage": len(rows) - len(verified),
            "promptTokens": sum(row["prompt_tokens"] for row in verified),
            "completionTokens": sum(row["completion_tokens"] for row in verified),
            "totalTokens": sum(row["total_tokens"] for row in verified),
            "reportedCost": sum(row["cost"] for row in verified),
            "scope": "Supplemental provider-reported usage; unknown outcomes are not estimated as zero."}


def summarize(cases, results):
    summaries = {}
    for case_id, case in cases.items():
        summary = {key: case[key] for key in ("tokenGate", "target70Passed", "target90Passed",
                   "reductionTokens", "renderBudgetMs", "renderLatencyMs")}
        for arm in ARMS:
            rows = [row for row in results if row["case"] == case_id and row["renderer"] == arm]
            repetitions = [row["repetition"] for row in rows]
            require(len(rows) <= 5 and len(set(repetitions)) == len(rows)
                    and all(type(value) is int and 1 <= value <= 5 for value in repetitions),
                    "Duplicate or invalid trial slot")
            correct = [row for row in rows if row["correct"] is True and row["status"] == "correct"]
            times = [row["timeToCorrectMs"] for row in correct] + [PENALTY_MS] * (5 - len(correct))
            require(all(type(value) in (int, float) and math.isfinite(value) and 0 <= value <= PENALTY_MS
                        for value in times), "Invalid time-to-correct observation")
            summary[arm] = {"planned": 5, "attempted": len(rows), "unattempted": 5 - len(rows),
                "correct": len(correct), "correctnessDenominator": 5, "wrongOrUnavailable": 5 - len(correct),
                "medianHttpTimeToCorrectMs": statistics.median(times),
                "meanHttpTimeToCorrectMs": statistics.mean(times), "worstHttpTimeToCorrectMs": max(times),
                "dimensions": {name: sum(row.get("dimensions", {}).get(name) is True for row in rows)
                               for name in ("format", "diagnosis", "evidence")},
                "providerUsage": reported_usage(rows)}
        native, candidate = summary["native"], summary["candidate"]
        summary["candidateMedianWithRenderMs"] = candidate["medianHttpTimeToCorrectMs"] + case["renderBudgetMs"]
        summary["candidateVersusNativePassed"] = bool(case["tokenGate"]
            and native["attempted"] == candidate["attempted"] == 5
            and candidate["correct"] >= native["correct"] and candidate["correct"] >= 3
            and summary["candidateMedianWithRenderMs"] < native["medianHttpTimeToCorrectMs"])
        summaries[case_id] = summary
    return summaries


def result_document(cases, plan, results, journal, stop_reason=None):
    summaries = summarize(cases, results)
    complete = len(results) == len(plan["trials"]) == 30 and all(row["status"] in ("correct", "wrong") for row in results)
    passed = complete and all(row["candidateVersusNativePassed"] for row in summaries.values())
    return {"schema": "hugr-lean/kubectl-pods-json-v2-k3-results/1", "candidateSha": plan["candidateSha"],
        "planSha256": digest(encoded(plan)), "frozenCodecSha": evidence.FREEZE,
        "model": MODEL, "settings": SETTINGS, "planned": 30, "attempted": len(results),
        "requestsAttemptedOrOutcomeUnknown": sum(row.get("requests", 0) for row in results),
        "unattempted": 30 - len(results), "complete": complete, "stopReason": stop_reason,
        "K3": "PASS" if passed else "NOT_PASSED", "activationAllowed": False,
        "otherGates": "K1/K2/K4/K5/K6 require separate native-process and installed evidence",
        "target70PassedBothClients": all(row["target70Passed"] for name in ("cases", "compatibilityCases")
                                         for row in plan[name].values()),
        "scope": "Fixed-observation HTTP timing; no installed terminal/harness inference proof",
        "journalSequence": journal.sequence, "journalHeadSha256": journal.previous,
        "providerUsage": reported_usage(results), "summaries": summaries, "trials": results}


def attach_slot(result, slot, record):
    result.update(slot)
    result.update({"firstViewTokens": record["tokens"], "firstViewBytes": record["bytes"],
                   "firstViewSha256": record["sha256"]})
    return result


def execute(cases, plan, output, secret):
    """Execution owns a new directory; existing or interrupted runs are immutable."""
    require(not output.exists(), "Use a fresh output directory; never resume or overwrite a campaign")
    require(bool(secret) and secret.encode() not in encoded(plan), "Missing or artifact-contaminating credential")
    for case in cases.values():
        require(all(secret.encode() not in text.encode() for text in case["texts"].values()),
                "Credential appears in a consumed observation")
    output.mkdir(mode=0o700)
    save(output / "plan.json", plan, exclusive=True)
    journal = Journal(output / "attempts.jsonl")
    results, identities, last_start = [], set(), None
    try:
        journal.append("campaign_started", planSha256=digest(encoded(plan)), maximumRequests=30,
                       candidateSha=plan["candidateSha"])
        save(output / "results.json", result_document(cases, plan, results, journal))
        for number, slot in enumerate(plan["trials"], 1):
            if last_start is not None:
                time.sleep(max(0, SETTINGS["minimumRequestSpacingSeconds"] - (time.monotonic() - last_start)))
            case, arm = cases[slot["case"]], slot["renderer"]
            area = output / "trials" / f"{number:03d}-{arm}"
            record = case["records"][arm]
            pending = attach_slot({"status": "request_reserved", "correct": False,
                "timeToCorrectMs": PENALTY_MS, "requests": 1, "providerOutcome": "unknown",
                "networkTransmission": "not_confirmed",
                "reason": "Slot reserved before transport; transmission is not yet confirmed. Never retry this slot."},
                slot, record)
            results.append(pending)
            # Persist the conservative count before the journal reservation and
            # before any transport code. A kill in either write window cannot
            # leave an in-flight request paired with an attempted=0 summary.
            save(output / "results.json", result_document(cases, plan, results, journal, "request_reserved"))
            journal.append("attempt_reserved", number=number, **slot, observationSha256=record["sha256"],
                           outcome="not yet known; never retry this slot after interruption")
            save(output / "results.json", result_document(cases, plan, results, journal, "request_reserved"))
            last_start = time.monotonic()
            try:
                result = legacy.trial(area, case["texts"][arm], case["oracle"], arm == "warnings", secret)
            except BaseException as error:
                in_flight = area.joinpath("result.json").exists()
                result = attach_slot({"status": "interrupted", "correct": False, "timeToCorrectMs": PENALTY_MS,
                    "requests": 1, "errorType": type(error).__name__, "providerOutcome": "unknown",
                    "reason": "Execution interrupted; retain the reserved slot and do not retry."}, slot, record)
                results[-1] = result
                journal.append("attempt_interrupted", number=number, **slot, errorType=type(error).__name__,
                               requestInFlightReceiptPresent=in_flight)
                save(output / "results.json", result_document(cases, plan, results, journal, "interrupted"))
                raise
            identifier = result.get("generationId")
            if identifier and identifier in identities:
                result.update({"status": "invalid_provider_evidence", "correct": False,
                    "timeToCorrectMs": PENALTY_MS, "responseIdentityVerified": False,
                    "reason": "Generation identity reused across independent requests; stop without retry."})
            if identifier:
                identities.add(identifier)
            attach_slot(result, slot, record)
            save(area / "result.json", result)
            results[-1] = result
            stop = None if result["status"] in ("correct", "wrong") else result["status"]
            journal.append("attempt_finished", number=number, **slot, status=result["status"],
                           resultSha256=digest(encoded(result)))
            save(output / "results.json", result_document(cases, plan, results, journal, stop))
            print(json.dumps({**slot, "status": result["status"], "timeToCorrectMs": result["timeToCorrectMs"]}), flush=True)
            if stop:
                break
        journal.append("campaign_finished", attempted=len(results),
                       complete=len(results) == 30 and all(row["status"] in ("correct", "wrong") for row in results),
                       stopReason=stop)
        document = result_document(cases, plan, results, journal, stop)
        save(output / "results.json", document)
        return document
    finally:
        journal.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("metrics", "compatibility-metrics", "tokenizer-deps", "model-endpoints", "output"):
        parser.add_argument("--" + name, type=Path, required=True)
    parser.add_argument("--prepare-only", action="store_true")
    parser.add_argument("--approved-plan-sha", help="SHA-256 of the exact previously reviewed plan.json")
    args = parser.parse_args()
    for name in ("metrics", "compatibility_metrics", "tokenizer_deps", "model_endpoints", "output"):
        setattr(args, name, getattr(args, name).resolve())
    # Preflight launches Git, Node and decoder subprocesses. Keep the credential
    # only in this process's memory so none of those children inherit it.
    secret = os.environ.pop("OPENROUTER_API_KEY", "").strip()
    require(not args.output.exists(), "Use a fresh output directory; no trial overwrite or resume")
    cases, plan = evidence.prepare(args)
    plan_hash = digest(encoded(plan))
    print(json.dumps({"planSha256": plan_hash, "maximumRequests": 30, "preparedOnly": args.prepare_only}), flush=True)
    if args.prepare_only:
        args.output.mkdir(mode=0o700)
        save(args.output / "plan.json", plan, exclusive=True)
        return
    require(args.approved_plan_sha == plan_hash, "Reviewed plan hash differs; do not execute changed inputs")
    previous_umask = os.umask(0o077)
    try:
        document = execute(cases, plan, args.output, secret)
    finally:
        os.umask(previous_umask)
    if not document["complete"]:
        raise SystemExit("Campaign incomplete; attempt receipts retained, without retry or fallback.")


if __name__ == "__main__":
    main()
