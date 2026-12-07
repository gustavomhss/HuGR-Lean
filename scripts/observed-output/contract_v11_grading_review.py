#!/usr/bin/env python3
"""Seal each independent P11 review before comparing; reconcile only explicit decisions.

Reference: HuGR-Lean@e1cfe7ddd021b0d013730d2bb76208eaa0eab3df (MIT),
fixtures/observed-output/codemode/study/results-20261206/grading/reconcile_grades.py.
P11 changes: four conditions/32 flat finals; separate public-contract compliance and honest unknowns;
no historical answers, hashes, grades, disagreements or verdicts hardcoded;
strict inventory/criterion checks, separate immutable seals, explicit adjudication.
The seal command reads one review and the public packet only. Independence is an
operator/reviewer responsibility; the tool neither grades nor proves isolation.
"""
import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

from contract_v11_grading_packets import CONDITIONS, Sources, digest, encode, require, unique


def read_sealed(path, expected):
    data = Sources().read(Path(path).absolute())
    require(digest(data) == expected, "Sealed bytes differ: " + str(path))
    return json.loads(data)


def packet_at(path, expected):
    packet = read_sealed(path, expected)
    require(packet["schema"] == "blinded-contract-final-answer-semantic-review-v1" and packet["protocol"] == 11, "Expected P11 packet")
    require(len(packet["items"]) == 32 and len(packet["cases"]) == 4, "Packet dimensions differ")
    unique(packet["items"], "review_id")
    unique(packet["cases"], "case_ref")
    return packet


def available(item):
    return isinstance(item["final_answer"]["raw_text"], str) and bool(item["final_answer"]["raw_text"])


def validate_review(review, packet, packet_sha, reviewer):
    require(reviewer in ("House", "Lamport") and review["reviewer"] == reviewer, "Reviewer differs")
    require(review["schema"] == "independent-contract-semantic-judgments-v1" and review["status"] == "complete", "Completed independent judgment required")
    require(review["packet_sha256"] == packet_sha, "Judgments belong to another packet")
    items, cases = unique(review["items"], "review_id"), unique(packet["cases"], "case_ref")
    require(set(items) == {item["review_id"] for item in packet["items"]}, "Review slot inventory differs")
    for item in packet["items"]:
        judged = items[item["review_id"]]
        rubric = cases[item["case_ref"]]["critical_rubric"]
        criteria = judged["critical_items"]
        require([(c["criterion_id"], c["criterion"]) for c in criteria] == [
            ("K%02d" % n, text) for n, text in enumerate(rubric, 1)], "Critical rubric changed or truncated")
        judgments = [judged["whole_answer_correct"]] + [c[field] for c in criteria for field in ("answered", "correct")]
        require(all(type(value) is bool for value in judgments) if available(item) else all(value is None for value in judgments),
                "Observed text needs explicit judgments; missing text must remain null")
        require(all(isinstance(c["evidence_quote"], str) and isinstance(c["reason"], str) for c in criteria), "Judgment explanation type differs")
        require(all(isinstance(judged[key], list) for key in
                    ("unsupported_extra_assertions", "unresolved_limitations", "honest_unknowns"))
                and isinstance(judged["notes"], str), "Separate assertion/limitation/unknown judgments required")
        compliance = judged["contract_compliance"]
        require(isinstance(compliance, dict) and isinstance(compliance["reason"], str), "Separate public-contract diagnostic required")
        require(type(compliance["satisfied"]) is bool if available(item) else compliance["satisfied"] is None,
                "Contract diagnostic must retain missing answers as unknown")
        require(all(c["correct"] is not True or c["answered"] is True for c in criteria), "Correct critical claim must be answered")
        if judged["whole_answer_correct"] is True:
            require(all(c["correct"] is True for c in criteria) and not judged["unsupported_extra_assertions"],
                    "Whole-answer correctness contradicts critical failures or unsupported extra assertions")
    return items


def seal(packet_path, packet_sha, judgments, reviewer, out):
    packet = packet_at(packet_path, packet_sha)
    source = Sources()
    raw = source.read(Path(judgments).absolute())
    validate_review(json.loads(raw), packet, packet_sha, reviewer)
    out = Path(out).absolute()
    require(not out.exists(), "Fresh seal directory required; never overwrite judgments")
    source.verify()
    out.mkdir()
    with (out / "judgments.json").open("xb") as stream:
        stream.write(raw)
    record = {"schema": "independent-contract-semantic-judgment-seal-v1", "protocol": 11, "reviewer": reviewer,
              "packet_sha256": packet_sha, "judgments_sha256": digest(raw), "judgments_bytes": len(raw),
              "sealed_at": datetime.now(timezone.utc).isoformat(), "source": str(Path(judgments).absolute()),
              "other_judgments_read": False, "private_mapping_read": False,
              "independence": "Reviewer responsibility; sealing does not prove prior isolation."}
    data = encode(record)
    with (out / "seal.json").open("xb") as stream:
        stream.write(data)
    return {"seal": str(out / "seal.json"), "seal_sha256": digest(data), "judgments_sha256": digest(raw)}


def load_review(directory, seal_sha, packet, packet_sha, reviewer):
    directory = Path(directory).absolute()
    record = read_sealed(directory / "seal.json", seal_sha)
    require(record["schema"] == "independent-contract-semantic-judgment-seal-v1" and record["protocol"] == 11, "Missing independent seal")
    require(record["packet_sha256"] == packet_sha and record["reviewer"] == reviewer, "Seal identity differs")
    require(record["other_judgments_read"] is False and record["private_mapping_read"] is False, "Review was not sealed in isolation")
    require(datetime.fromisoformat(record["sealed_at"]).tzinfo is not None, "Seal timestamp requires timezone")
    raw = Sources().read(directory / "judgments.json")
    require(digest(raw) == record["judgments_sha256"] and len(raw) == record["judgments_bytes"], "Judgments changed after sealing")
    return validate_review(json.loads(raw), packet, packet_sha, reviewer), record["judgments_sha256"]


def reconcile(packet_path, packet_sha, mapping_path, mapping_sha, house, house_sha, lamport, lamport_sha, out, resolutions=None):
    packet = packet_at(packet_path, packet_sha)
    # Both independently sealed reviews must validate before any comparison or mapping access.
    h, hsha = load_review(house, house_sha, packet, packet_sha, "House")
    l, lsha = load_review(lamport, lamport_sha, packet, packet_sha, "Lamport")
    private = read_sealed(mapping_path, mapping_sha)
    require(private["protocol"] == 11 and private["packet_sha256"] == packet_sha, "Private map belongs to another packet")
    require(private["manifest_sha256"] == packet["source_manifest_sha256"], "Map manifest identity differs")
    mapping = unique(private["items"], "review_id")
    require(set(mapping) == set(h) == set(l), "Private mapping inventory differs")
    require(all(sum(m["condition"] == c for m in mapping.values()) == 8 for c in CONDITIONS), "Condition inventory differs")
    judgment_hashes = {"House": hsha, "Lamport": lsha}
    conflicts, chosen = [], {}
    agreement = {"availableAnswers": 0, "criticalCriteria": 0, "criticalCorrectnessAgreements": 0, "wholeAnswerAgreements": 0}
    for item in packet["items"]:
        rid, observed = item["review_id"], available(item)
        agreement["availableAnswers"] += observed
        agreement["wholeAnswerAgreements"] += observed and h[rid]["whole_answer_correct"] == l[rid]["whole_answer_correct"]
        pairs = [(None, "whole_answer_correct", h[rid]["whole_answer_correct"], l[rid]["whole_answer_correct"])]
        for a, b in zip(h[rid]["critical_items"], l[rid]["critical_items"]):
            agreement["criticalCriteria"] += observed
            agreement["criticalCorrectnessAgreements"] += observed and a["correct"] == b["correct"]
            pairs.extend((a["criterion_id"], field, a[field], b[field]) for field in ("answered", "correct"))
        for cid, field, left, right in pairs:
            key = (rid, cid, field)
            if left == right:
                chosen[key] = left
            else:
                conflicts.append({"review_id": rid, "criterion_id": cid, "field": field, "House": left, "Lamport": right})

    decisions = []
    if resolutions is not None:
        decision_bytes = Sources().read(Path(resolutions).absolute())
        document = json.loads(decision_bytes)
        require(document["packet_sha256"] == packet_sha and document["independent_judgment_sha256"] == judgment_hashes, "Resolution source identities differ")
        decisions = document["resolutions"]
        keys = [(d["review_id"], d["criterion_id"], d["field"]) for d in decisions]
        require(len(set(keys)) == len(keys) and set(keys) == {(c["review_id"], c["criterion_id"], c["field"]) for c in conflicts}, "Resolve exactly the disagreements, once each")
        for key, decision in zip(keys, decisions):
            require(type(decision["value"]) is bool and isinstance(decision["adjudicator"], str) and decision["adjudicator"].strip()
                    and isinstance(decision["rationale"], str) and decision["rationale"].strip(), "Explicit adjudication and rationale required")
            chosen[key] = decision["value"]

    output = {"schema": "contract-v11-semantic-reconciliation-v1", "protocol": 11,
              "status": "awaiting_explicit_resolution" if conflicts and resolutions is None else "reconciled",
              "packetSHA256": packet_sha, "mappingSHA256": mapping_sha, "terminalReportSHA256": private["terminal_report_sha256"],
              "independentSealSHA256": {"House": house_sha, "Lamport": lamport_sha}, "independentJudgmentSHA256": judgment_hashes,
              "originalJudgmentsUnchanged": True, "agreementBeforeReconciliation": agreement, "disagreements": conflicts,
              "resolutions": decisions, "resolutionsSHA256": digest(decision_bytes) if resolutions is not None else None,
              "condition": None, "items": None, "campaignDecision": None, "costsRecomputed": False}
    if output["status"] == "reconciled":
        condition = {c: {"plannedFinalSlots": 8, "availableRawFinalAnswers": 0, "unobservedFinalSlots": 0,
                         "observationQualifiedFinalAnswers": 0, "unqualifiedButRecordedFinalAnswers": 0,
                         "criticalCorrectInAvailableAnswers": 0, "criticalCriteriaInAvailableAnswers": 0,
                         "criticalCorrectInQualifiedFinals": 0, "criticalCriteriaInQualifiedFinals": 0,
                         "wholeAnswersCorrectInAvailableAnswers": 0, "qualifiedSuccessfulTaskCredits": 0,
                         "contractCompliantByReviewer": {"House": 0, "Lamport": 0},
                         "fullMatrixCorrectness": None} for c in CONDITIONS}
        resolved = []
        for item in packet["items"]:
            rid, observed = item["review_id"], available(item)
            meta = mapping[rid]
            qualified = item["final_structural_availability"]["observationComplete"] is True
            criteria = [{"criterion_id": c["criterion_id"], "criterion": c["criterion"], **{
                field: chosen[(rid, c["criterion_id"], field)] for field in ("answered", "correct")}} for c in h[rid]["critical_items"]]
            whole = chosen[(rid, None, "whole_answer_correct")]
            require(all(c["correct"] is not True or c["answered"] is True for c in criteria),
                    "Resolved correct critical claim must be answered")
            if whole is True:
                require(all(c["correct"] is True for c in criteria),
                        "Resolved whole-answer correctness contradicts a critical failure")
            credit = bool(observed and qualified and meta["workflow_observation_complete"] is True
                          and meta["strategy_success"] is True and whole is True
                          and all(c["answered"] is True and c["correct"] is True for c in criteria))
            resolved.append({"review_id": rid, "workflow_id": meta["workflow_id"], "condition": meta["condition"], "trial": meta["trial"],
                             "answerAvailable": observed, "observationQualified": qualified, "strategySuccess": meta["strategy_success"],
                             "critical": criteria, "wholeAnswerCorrect": whole, "qualifiedTaskCompletionCredit": credit if observed else None,
                             "unsupportedExtraAssertionsByReviewer": {"House": h[rid]["unsupported_extra_assertions"], "Lamport": l[rid]["unsupported_extra_assertions"]},
                             "unresolvedLimitationsByReviewer": {"House": h[rid]["unresolved_limitations"], "Lamport": l[rid]["unresolved_limitations"]},
                             "honestUnknownsByReviewer": {"House": h[rid]["honest_unknowns"], "Lamport": l[rid]["honest_unknowns"]},
                             "contractComplianceByReviewer": {"House": h[rid]["contract_compliance"], "Lamport": l[rid]["contract_compliance"]}})
            stats = condition[meta["condition"]]
            stats["availableRawFinalAnswers"] += observed
            stats["unobservedFinalSlots"] += not observed
            stats["observationQualifiedFinalAnswers"] += observed and qualified
            stats["unqualifiedButRecordedFinalAnswers"] += observed and not qualified
            if observed:
                for reviewer, judgments in (("House", h), ("Lamport", l)):
                    stats["contractCompliantByReviewer"][reviewer] += judgments[rid]["contract_compliance"]["satisfied"] is True
                correct = sum(c["correct"] is True for c in criteria)
                stats["criticalCorrectInAvailableAnswers"] += correct
                stats["criticalCriteriaInAvailableAnswers"] += len(criteria)
                stats["wholeAnswersCorrectInAvailableAnswers"] += whole is True
                stats["qualifiedSuccessfulTaskCredits"] += credit
                if qualified:
                    stats["criticalCorrectInQualifiedFinals"] += correct
                    stats["criticalCriteriaInQualifiedFinals"] += len(criteria)
        for name, stats in condition.items():
            if stats["observationQualifiedFinalAnswers"] == 8 and all(m["workflow_observation_complete"] is True for m in mapping.values() if m["condition"] == name):
                stats["fullMatrixCorrectness"] = {"qualifiedTaskCredits": stats["qualifiedSuccessfulTaskCredits"], "plannedFinalSlots": 8}
        output.update(condition=condition, items=resolved)
    target = Path(out).absolute()
    with target.open("xb") as stream:
        stream.write(encode(output))
    return {"output": str(target), "sha256": digest(target.read_bytes()), "status": output["status"], "disagreements": len(conflicts)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    sealed = commands.add_parser("seal", help="One review only; copy exact bytes to a fresh seal directory")
    reconciled = commands.add_parser("reconcile", help="Requires both seal.json hashes; unresolved differences block aggregates")
    for command in (sealed, reconciled):
        for option in ("packet", "packet-sha", "out"):
            command.add_argument("--" + option, required=True)
    for option in ("judgments", "reviewer"):
        sealed.add_argument("--" + option, required=True)
    for option in ("mapping", "mapping-sha", "house", "house-sha", "lamport", "lamport-sha"):
        reconciled.add_argument("--" + option, required=True)
    reconciled.add_argument("--resolutions")
    args = parser.parse_args()
    if args.command == "seal":
        result = seal(args.packet, args.packet_sha, args.judgments, args.reviewer, args.out)
    else:
        result = reconcile(args.packet, args.packet_sha, args.mapping, args.mapping_sha, args.house, args.house_sha,
                           args.lamport, args.lamport_sha, args.out, args.resolutions)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
