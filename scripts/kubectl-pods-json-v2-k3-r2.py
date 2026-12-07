#!/usr/bin/env python3
"""One additional reviewed r2 campaign; no replay of the prior thirty requests.

MIT reuse: kubectl-pods-json-v2-k3.py at
8579d242094a38892a64b6530d74515472cb8b50. Durable writes, scoring summaries,
slot attachment and the hash journal are reused unchanged. Execution is adapted
only to bind the new namespace/budget and pass the common explicit question.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import sys
import time

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("r2_evidence", Path(__file__).with_name("kubectl-pods-json-v2-k3-r2-evidence.py"))
evidence = importlib.util.module_from_spec(spec)
spec.loader.exec_module(evidence)
baseline = evidence.module("r2_prior_runner", "kubectl-pods-json-v2-k3.py")
transport = evidence.module("r2_question_transport", "kubectl-pods-json-v2-k3-r2-transport.py")
require, encoded, digest = evidence.require, evidence.encoded, evidence.digest
MODEL, SETTINGS, ARMS, CAMPAIGN = evidence.legacy.MODEL, evidence.legacy.SETTINGS, evidence.ARMS, evidence.CAMPAIGN
PENALTY_MS = SETTINGS["deadlineSeconds"] * 1000
save, summarize, reported_usage, attach_slot = baseline.save, baseline.summarize, baseline.reported_usage, baseline.attach_slot


class Journal(baseline.Journal):
    def append(self, event, **fields):
        super().append(event, campaignId=CAMPAIGN, **fields)


def result_document(cases, plan, results, journal, stop_reason=None):
    document = baseline.result_document(cases, plan, results, journal, stop_reason)
    document.update({"schema": "hugr-lean/kubectl-pods-json-v2-k3-r2-results/1", "campaignId": CAMPAIGN,
        "questionSha256": plan["questionSha256"], "questionProtocol": plan["questionProtocol"],
        "campaignRecord": plan["campaignRecord"], "budget": plan["budget"], "previousCampaign": plan["previousCampaign"],
        "budgetAccounting": {"newRequestsAttemptedOrOutcomeUnknown": document["requestsAttemptedOrOutcomeUnknown"],
            "priorCampaignReservedRequests": 30,
            "namedCampaignRequestsReserved": 30 + document["requestsAttemptedOrOutcomeUnknown"],
            "namedCampaignAggregateMaximum": 60,
            "scope": "Only the two named campaigns; prior thirty requests are retained, never exempted or retried."}})
    return document


def execute(cases, plan, output, secret):
    """Execution owns a new directory; existing or interrupted runs are immutable."""
    evidence.validate_plan_campaign(plan)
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
                       candidateSha=plan["candidateSha"], priorCampaignReservedRequests=30,
                       questionSha256=plan["questionSha256"])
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
                result = transport.trial(area, case["texts"][arm], case["oracle"], arm == "warnings", secret, plan["question"])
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
    print(json.dumps({"campaignId": CAMPAIGN, "planSha256": plan_hash, "maximumRequests": 30, "priorCampaignReservedRequests": 30, "preparedOnly": args.prepare_only}), flush=True)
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
