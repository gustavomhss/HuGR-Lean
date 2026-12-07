#!/usr/bin/env python3
"""Reconcile this separate nominal-v2 campaign; never grade, infer, or call a model.

MIT donor: HuGR-Lean 425e7d850ff18c7b027a8e9dd0a750a651561649,
scripts/observed-output/json-pack/readable-reconcile.py. Campaign and helper identities
and this provenance header differ; the original analysis stays immutable.

Uses the separately reviewed post-execution review.py validator (MIT, HuGR-Lean).
Frozen execution donor/schema: 7c53ae0d4d6ae74faba9a646c2ab896208026cf8,
scripts/observed-output/json-pack/replay-runner.mjs. This file is not execution source.
Adjudication is explicit data: packetSHA256, judgmentsSHA256[2], sealSHA256[2],
adjudicator, and decisions[{sample_ref, field, value, explanation}]. Fields are
critical.R<n>, wholeAnswerCorrect, contractCompliant, or unsupportedClaims.
No decision may silently replace an agreement. Fixture verdicts stay diagnostic.
"""
import argparse
import hashlib
import importlib.util
import json
import re
import sys
import zipfile
from datetime import datetime
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("json_pack_review", HERE / "nominal-review.py")
review_helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(review_helper)
require = review_helper.require
CASES = review_helper.CASES
CONDITIONS = ["native-current", "pack-current", "native-explicit", "pack-explicit"]
LABELS = ["id", "ordinal", "caseID", "condition", "representation", "contract", "trial"]
MAX_BYTES = 16 * 1024 * 1024


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def decode(raw):
    def unique(pairs):
        value = {}
        for key, item in pairs:
            require(key not in value, "Duplicate JSON key: " + key)
            value[key] = item
        return value
    def invalid(value):
        raise ValueError("Nonstandard JSON constant: " + value)
    return json.loads(raw, object_pairs_hook=unique, parse_constant=invalid)


def load(file, maximum=MAX_BYTES):
    require(file.is_file() and file.stat().st_size <= maximum, "Input file size/kind")
    raw = file.read_bytes()
    return raw, decode(raw)


def identity(file, raw):
    return {"file": str(file.resolve()), "bytes": len(raw), "sha256": sha(raw)}


def digest_valid(value):
    return isinstance(value, str) and re.fullmatch("[0-9a-f]{64}", value) is not None


def bound_inputs(packet, packet_sha, mapping, result, result_raw, archive_file):
    require(packet["schema"] == "json-pack-blinded-semantic-packet-1" and type(packet["fixture"]) is bool, "Packet schema")
    reference_raw, reference = load(review_helper.REFERENCE)
    require(sha(reference_raw) == packet["referenceRubricSHA256"] == review_helper.REFERENCE_SHA, "Reference rubric identity")
    require(packet["cases"] == reference["cases"], "Common cases/rubrics changed")
    require([len(case["critical_rubric"]) for case in packet["cases"]] == [6, 7, 6, 6], "Expected critical inventory")
    require(mapping["schema"] == "json-pack-semantic-private-mapping-1" and mapping["packetSHA256"] == packet_sha, "Mapping packet identity")
    require(mapping["sourceResultSHA256"] == sha(result_raw) and mapping["planSHA256"] == result["planSHA256"], "Result/plan identity")
    require(result["schema"] == "json-pack-api-replay-result-1" and result["campaignID"] == "JSON-PACK-20261207-nominal-contract-v2-1", "Result schema/campaign")
    require(result["mode"] == ("fixture" if packet["fixture"] else "live"), "Fixture/live mismatch")
    require(re.fullmatch("[0-9a-f]{40}", result["sourceCommit"]) is not None, "Execution source identity")
    refs = [f"S{index:02}" for index in range(1, 33)]
    require([sample["sample_ref"] for sample in packet["samples"]] == refs == [item["sample_ref"] for item in mapping["samples"]], "32 sample/mapping coverage")
    require(len(result["rows"]) == 32 and [row["ordinal"] for row in result["rows"]] == list(range(1, 33)), "32 ordered result rows")
    require(digest_valid(mapping["seed"]), "Private permutation seed")
    require(archive_file.is_file() and archive_file.stat().st_size <= 256 * 1024 * 1024, "Archive size/kind")
    archive_raw = archive_file.read_bytes()
    require(sha(archive_raw) == mapping["sourceArchiveSHA256"] == packet["sourceArchiveSHA256"], "Archive identity")
    with zipfile.ZipFile(archive_file) as archive:
        names = archive.namelist()
        require(len(names) == len(set(names)) and all(not Path(name).is_absolute() and ".." not in Path(name).parts for name in names), "Archive paths/duplicates")
        manifest = decode(archive.read("evidence-manifest.json"))
        pins = {pin["file"]: pin for pin in manifest["files"]}
        require(len(pins) == len(manifest["files"]), "Duplicate manifest pins")
        def asset(name):
            require(name in pins, "Consumed file lacks manifest pin: " + name)
            pin = pins[name]
            require(0 <= pin["bytes"] <= MAX_BYTES and archive.getinfo(name).file_size == pin["bytes"], "Pinned artifact size")
            raw = archive.read(name)
            require(sha(raw) == pin["sha256"], "Pinned artifact digest: " + name)
            return raw
        for name in pins:
            asset(name)
        directory = "replay-qualification/normal" if packet["fixture"] else "replay-live"
        require(asset(directory + "/result.json") == result_raw, "Result is not the archived result")
        plan_raw = asset("replay-plan/plan.json")
        require(sha(plan_raw) == result["planSHA256"] and asset(directory + "/plan.json") == plan_raw, "Executed plan identity")
        plan = decode(plan_raw)
        require(plan["sourceCommit"] == result["sourceCommit"] and plan["campaignID"] == result["campaignID"], "Plan execution identity")
        require(len(plan["slots"]) == 32 and len({slot["id"] for slot in plan["slots"]}) == 32, "Plan slot coverage")
        by_id = {slot["id"]: (slot, row) for slot, row in zip(plan["slots"], result["rows"])}
        require(all(all(slot[key] == row[key] for key in LABELS) for slot, row in by_id.values()), "Plan/result labels")
        require(all(slot["expectedInputTokens"] == row["expectedInputTokens"] for slot, row in by_id.values()), "Frozen expected input count changed")
        for condition in CONDITIONS:
            slots = [slot for slot in plan["slots"] if slot["condition"] == condition]
            require(len(slots) == 8 and {(slot["caseID"], slot["trial"]) for slot in slots} == {(case, trial) for case in CASES for trial in [1, 2]}, "Balanced condition inventory")
        ordered = sorted(plan["slots"], key=lambda slot: sha((mapping["seed"] + slot["id"]).encode()))
        require([slot["id"] for slot in ordered] == [item["id"] for item in mapping["samples"]], "Blinded permutation binding")
        for sample, item in zip(packet["samples"], mapping["samples"]):
            slot, row = by_id[item["id"]]
            require(all(item[key] == slot[key] for key in LABELS), "Mapping slot labels")
            require(slot["condition"] == slot["representation"] + "-" + slot["contract"], "Condition labels")
            case = packet["cases"][CASES.index(slot["caseID"])]
            require(sample["case_ref"] == case["case_ref"], "Public case binding")
            request_raw = asset("replay-plan/" + slot["request"]["file"])
            require(len(request_raw) == slot["request"]["bytes"] and sha(request_raw) == slot["request"]["sha256"] == row["requestSHA256"], "Request identity")
            request = decode(request_raw)
            system, user = [review_helper.message_text(message) for message in request["messages"]]
            require(sha(system.encode()) == slot["systemSHA256"] and sha(user.encode()) == slot["promptSHA256"], "Message identity")
            require(user.count(review_helper.CALL) == user.count(review_helper.RESULT) == 1, "Request framing")
            prefix, tail = user.split(review_helper.CALL)
            call, delivered = tail.split(review_helper.RESULT)
            require(prefix == "Question:\n" + case["question"] and decode(call) == case["native_call"], "Common task binding")
            require(system == sample["public_system_text"] and delivered == sample["delivered_result_text"] and sha(delivered.encode()) == slot["resultSHA256"], "Public delivery binding")
            require(slot["representation"] != "native" or delivered == case["original_result_text"], "Native original changed")
            if (row.get("gateway") or {}).get("request"):
                receipt = row["gateway"]["request"]
                forwarded = asset(f"{directory}/gateway/{slot['ordinal']:02}-{slot['id']}/request-body.bin")
                require(forwarded == request_raw and receipt["sha256"] == sha(forwarded) and receipt["bytes"] == len(forwarded), "Forwarded request binding")
                require(receipt["delivery"]["userSHA256"] == slot["promptSHA256"] and receipt["delivery"]["systemSHA256"] == slot["systemSHA256"], "Actual message delivery binding")
            answer = None
            if row.get("artifacts"):
                answer = asset(directory + "/" + row["artifacts"]["text"]).decode("utf-8")
                analysis = decode(asset(directory + "/" + row["artifacts"]["analysis"]))
                require(answer == analysis["text"], "Answer/analysis text binding")
                require(row["qualified"] is not True or analysis["qualified"] is True and not analysis["problems"], "Qualified row contradicts its parser receipt")
                for key in ["usage", "usageKnown", "responseID", "responseModel", "responseProvider", "finishReason", "finalAnswerStructurallyValid"]:
                    require(row[key] == analysis[key], "Analysis/row mismatch: " + key)
                sse = asset(directory + "/" + row["artifacts"]["sse"])
                require(sha(sse) == row["responseSHA256"], "Response capture identity")
                if row["usageBoundToGateway"]:
                    capture = asset(f"{directory}/gateway/{slot['ordinal']:02}-{slot['id']}/response-body.bin")
                    require(capture == sse and sha(capture) == row["gateway"]["response"]["sha256"] and len(capture) == row["gateway"]["response"]["bytes"], "Upstream accounting binding")
            require(sample["raw_answer"] == answer and sample["answer_recorded"] is (answer is not None), "Public answer binding")
            require(sample["observation_qualified"] is row["qualified"] and sample["structural_sanity_only"] is row["finalAnswerStructurallyValid"], "Public observation flags")
    return identity(archive_file, archive_raw)


def checked_reviews(packet, packet_sha, judgments_files, seal_files):
    records = []
    for judgments_file, seal_file in zip(judgments_files, seal_files):
        raw, review = load(judgments_file)
        seal_raw, seal = load(seal_file)
        review_helper.validate_judgments(packet, packet_sha, review)
        require(review.get("synthetic", False) is packet["fixture"], "Synthetic review/fixture scope mismatch")
        require(seal["schema"] == "json-pack-independent-judgment-seal-1" and seal["reviewer"] == review["reviewer"], "Seal reviewer/schema")
        require(seal["packetSHA256"] == packet_sha and seal["judgmentsSHA256"] == sha(raw) and seal["judgmentsBytes"] == len(raw), "Seal byte identity")
        require(seal["otherJudgmentsRead"] is False and seal["privateMappingRead"] is False, "Seal independence declaration")
        require(datetime.fromisoformat(seal["sealedAt"]).tzinfo is not None, "Timezone-aware seal time")
        for sample, row in zip(packet["samples"], review["judgments"]):
            require(set(row) == {"sample_ref", "critical", "wholeAnswerCorrect", "unsupportedClaims", "honestUnknowns", "contractCompliant", "notes"}, "Unexpected judgment fields")
            require(all(set(item) == {"criterion", "passed", "explanation"} for item in row["critical"]), "Unexpected critical fields")
            require(isinstance(row["notes"], str) and (sample["answer_recorded"] or not row["unsupportedClaims"]), "Absent answer/notes consistency")
        records.append({"reviewer": review["reviewer"], "judgmentsPin": identity(judgments_file, raw), "sealPin": identity(seal_file, seal_raw), "judgments": review, "seal": seal})
    require(len(records) == 2 and records[0]["reviewer"] != records[1]["reviewer"], "Two distinct reviewers required")
    return records


def reconcile_samples(packet, mapping, reviews, adjudication_file):
    samples, differences = [], []
    for index, sample in enumerate(packet["samples"]):
        left, right = [record["judgments"]["judgments"][index] for record in reviews]
        values = [{**{"critical." + item["criterion"]: item["passed"] for item in row["critical"]}, **{key: row[key] for key in ["wholeAnswerCorrect", "contractCompliant", "unsupportedClaims"]}} for row in [left, right]]
        resolved = {}
        for field in values[0]:
            a, b = values[0][field], values[1][field]
            resolved[field] = a if a == b else None
            if a != b:
                differences.append({"sample_ref": sample["sample_ref"], "field": field, "left": a, "right": b, "semantic": True, "resolution": None})
        if not sample["answer_recorded"]:
            resolved["unsupportedClaims"] = None
        text_fields = [("critical." + a["criterion"] + ".explanation", a["explanation"], b["explanation"]) for a, b in zip(left["critical"], right["critical"])]
        text_fields += [(key, left[key], right[key]) for key in ["notes", "honestUnknowns"]]
        for field, a, b in text_fields:
            if a != b:
                differences.append({"sample_ref": sample["sample_ref"], "field": field, "left": a, "right": b, "semantic": False, "resolution": None})
        samples.append({**mapping["samples"][index], "answerRecorded": sample["answer_recorded"], "structuralSanityOnly": sample["structural_sanity_only"], "resolved": resolved})
    adjudication = None
    if adjudication_file:
        raw, document = load(adjudication_file)
        require(document["schema"] == "json-pack-explicit-semantic-adjudication-1" and document["packetSHA256"] == mapping["packetSHA256"], "Adjudication packet/schema")
        for field, source in [("judgmentsSHA256", "judgmentsPin"), ("sealSHA256", "sealPin")]:
            require(len(document[field]) == 2 and set(document[field]) == {record[source]["sha256"] for record in reviews}, "Adjudication input seals/reviews")
        require(isinstance(document["adjudicator"], str) and document["adjudicator"].strip(), "Explicit adjudicator required")
        disputed = {(row["sample_ref"], row["field"]): row for row in differences if row["semantic"]}
        by_ref = {sample["sample_ref"]: sample for sample in samples}
        seen = set()
        for decision in document["decisions"]:
            key = (decision["sample_ref"], decision["field"])
            require(key in disputed and key not in seen and by_ref[key[0]]["answerRecorded"], "Adjudication must resolve a unique recorded dispute")
            seen.add(key)
            value = decision["value"]
            require((isinstance(value, list) and all(isinstance(item, str) for item in value)) if key[1] == "unsupportedClaims" else type(value) is bool, "Adjudication value type")
            require(isinstance(decision["explanation"], str) and decision["explanation"].strip(), "Explicit adjudication reason required")
            by_ref[key[0]]["resolved"][key[1]] = value
            disputed[key]["resolution"] = {**decision, "adjudicator": document["adjudicator"], "adjudicationSHA256": sha(raw)}
        adjudication = {"pin": identity(adjudication_file, raw), "document": document}
    for sample in samples:
        values = sample["resolved"]
        require(values["wholeAnswerCorrect"] is not True or all(value is True for key, value in values.items() if key.startswith("critical.")) and values["unsupportedClaims"] == [], "Resolved whole correctness conflicts with critical/extras")
    return samples, differences, adjudication


def tally(values):
    return {"planned": len(values), "true": sum(value is True for value in values), "false": sum(value is False for value in values), "unknown": sum(value is None for value in values)}


def usage_complete(result):
    gateway = result["gateway"]
    complete = result.get("sourceIdentityPreserved") is True and gateway.get("mode") == result["mode"] and gateway.get("closed") is True and gateway.get("stopped") is False and not gateway.get("storageFailed") and not gateway.get("violations")
    ids = []
    for row in result["rows"]:
        usage, receipt = row["usage"], row.get("gateway") or {}
        counters = [usage[key] for key in ["inputTokens", "outputTokens", "totalTokens"]]
        counts = all(type(value) is int and 0 <= value <= 9007199254740991 for value in counters)
        counts = counts and usage["inputTokens"] == row["expectedInputTokens"] > 0 and usage["outputTokens"] <= 4096 and sum(counters[:2]) == counters[2] and type(usage["reportedCost"]) in [int, float] and usage["reportedCost"] == 0
        transport = all(receipt.get(key) is True for key in ["closed", "requestBodyComplete", "upstreamComplete", "upstreamTransportClosed"])
        transport = transport and receipt.get("dispatchAttempts") == receipt.get("forwardedRequests") == 1 and receipt.get("rejectedRequests") == 0 and not receipt.get("violations")
        response = receipt.get("response") or {}
        transport = transport and response.get("complete") is True and response.get("rawByteExact") is True and response.get("credentialRedacted") is False and response.get("sha256") == row["responseSHA256"] == row.get("localMirrorSHA256")
        transport = transport and response.get("statusCode") == 200 and re.match(r"^text/event-stream(?:;|$)", response.get("contentType", ""), re.I) is not None and (receipt.get("request") or {}).get("sha256") == row["requestSHA256"]
        complete = complete and all(row.get(key) is True for key in ["attempted", "qualified", "usageKnown", "usageBoundToGateway"]) and not row["problems"] and counts and transport
        ids.append(row["responseID"])
    complete = complete and all(isinstance(value, str) and value for value in ids) and len(set(ids)) == 32
    complete = complete and gateway["totals"] == {"dispatchAttempts": 32, "forwardedRequests": 32, "rejectedRequests": 0}
    complete = bool(complete and result["summary"]["complete"] is True and result["summary"]["stopped"] is False)
    if complete:
        require(all(result["totals"][key] == value for key, value in gateway["totals"].items()), "Gateway/result dispatch totals disagree")
        require(result["totals"]["qualifiedSlots"] == result["totals"]["knownUniqueProviderReceipts"] == 32 and not result["totals"]["conflictingResponseIDs"] and result["totals"]["knownUsageWithoutStableResponseID"] == result["totals"]["knownUsageWithoutGatewayBinding"] == 0, "Complete identity/accounting totals disagree")
        require(result["totals"]["knownUniqueProviderUsage"] == {key: sum(row["usage"][key] for row in result["rows"]) for key in ["inputTokens", "outputTokens", "totalTokens", "reportedCost"]}, "Inclusive accounting totals disagree")
        require(result["totals"]["completeProviderTokens"] == sum(row["usage"]["totalTokens"] for row in result["rows"]), "Complete total disagrees with rows")
    return complete


def aggregate(samples, differences, result, fixture):
    complete = usage_complete(result)
    conditions = {}
    for condition in CONDITIONS:
        selected = [sample for sample in samples if sample["condition"] == condition]
        critical = [value for sample in selected for key, value in sample["resolved"].items() if key.startswith("critical.")]
        require(len(selected) == 8 and len(critical) == 50, "Fixed eight-answer/50-criterion denominator")
        claims = [sample["resolved"]["unsupportedClaims"] for sample in selected]
        source_rows = [row for row in result["rows"] if row["condition"] == condition]
        conditions[condition] = {"samples": [sample["sample_ref"] for sample in selected], "critical": tally(critical),
            "wholeAnswerCorrect": tally([sample["resolved"]["wholeAnswerCorrect"] for sample in selected]),
            "contractCompliant": tally([sample["resolved"]["contractCompliant"] for sample in selected]),
            "unsupported": {"answersWithClaims": sum(bool(value) for value in claims if value is not None), "claimCount": sum(len(value) for value in claims if value is not None), "unknownAnswers": sum(value is None for value in claims)},
            "structuralSanityOnly": tally([sample["structuralSanityOnly"] for sample in selected]),
            "usage": {"complete": complete, **{key: sum(row["usage"][key] for row in source_rows) if complete else None for key in ["inputTokens", "outputTokens", "totalTokens"]}}}
    contracts = {}
    for contract in ["current", "explicit"]:
        native, pack = conditions["native-" + contract], conditions["pack-" + contract]
        refs = {sample["sample_ref"] for sample in samples if sample["contract"] == contract}
        unresolved = [row for row in differences if row["sample_ref"] in refs and row["semantic"] and row["resolution"] is None]
        common_disputes = [row for row in unresolved if row["field"] != "contractCompliant"]
        contract_disputes = [row for row in unresolved if row["field"] == "contractCompliant"]
        quality_known = not common_disputes and not pack["critical"]["unknown"] and not pack["wholeAnswerCorrect"]["unknown"] and not native["wholeAnswerCorrect"]["unknown"] and not pack["unsupported"]["unknownAnswers"]
        quality = pack["critical"]["true"] == 50 and pack["unsupported"]["answersWithClaims"] == 0 and pack["wholeAnswerCorrect"]["true"] >= native["wholeAnswerCorrect"]["true"] if quality_known else None
        n, p = native["usage"]["totalTokens"], pack["usage"]["totalTokens"]
        reduction = 100 * (n - p) / n if complete else None
        thresholds = {str(percent): ((n - p) * 100 >= n * percent) if complete else None for percent in [40, 70, 90]}
        common = quality and thresholds["40"] if quality is not None and complete else None
        target = quality and thresholds["70"] if quality is not None and complete else None
        contract_ok = pack["contractCompliant"]["true"] == 8 if not pack["contractCompliant"]["unknown"] else None
        strict = common and contract_ok if common is not None and contract_ok is not None and not contract_disputes else None
        contracts[contract] = {"native": native["usage"], "pack": pack["usage"], "completeReductionPercent": reduction,
            "commonQualityAcceptance": quality, "allPackContractCompliant": contract_ok, "unresolvedCommonDisputes": common_disputes,
            "unresolvedContractDisputes": contract_disputes,
            "ruleEvaluation": {"commonMinimumAcceptance": common, "commonTargetAcceptance": target, "strictContractAcceptance": strict, "thresholds": thresholds},
            "commonAcceptance": None if fixture else common, "targetAcceptance": None if fixture else target, "strictContractAcceptance": None if fixture else strict}
    def both(key):
        values = [value[key] for value in contracts.values()]
        return None if any(value is None for value in values) else all(values)
    return {"conditions": conditions, "contracts": contracts, "global": {"commonAcceptance": both("commonAcceptance"), "targetAcceptance": both("targetAcceptance"), "strictContractAcceptance": both("strictContractAcceptance")}, "usageComplete": complete}


def reconcile(args):
    require(len(args.judgments) == len(args.seal) == 2, "Exactly two judgments and two seals required")
    packet_raw, packet = load(args.packet)
    mapping_raw, mapping = load(args.mapping)
    result_raw, result = load(args.result)
    archive_pin = bound_inputs(packet, sha(packet_raw), mapping, result, result_raw, args.archive)
    reviews = checked_reviews(packet, sha(packet_raw), args.judgments, args.seal)
    samples, differences, adjudication = reconcile_samples(packet, mapping, reviews, args.adjudication)
    report = {"schema": "json-pack-post-execution-reconciliation-1", "fixture": packet["fixture"],
        "meaning": "Synthetic administrative controls; no observed semantic/economic acceptance" if packet["fixture"] else "Post-execution arithmetic over explicit independently sealed judgments; no automatic semantic grading",
        "executionSourceCommit": result["sourceCommit"], "inputs": {"packet": identity(args.packet, packet_raw), "mapping": identity(args.mapping, mapping_raw), "result": identity(args.result, result_raw), "archive": archive_pin},
        "analysisSources": [identity(path, path.read_bytes()) for path in [Path(__file__), HERE / "nominal-review.py"]],
        "reviews": reviews, "adjudication": adjudication, "samples": samples, "differences": differences,
        **aggregate(samples, differences, result, packet["fixture"]),
        "scope": {"knownDevelopmentCases": 4, "trialsPerCase": 2, "responses": 32, "independentSamplingClaim": False, "heldOut": False, "installedIntegrationProof": False, "productionActivation": False},
        "limitations": ["Seals bind exact bytes and reviewer declarations; they cannot prove independence. Blinding was administrative, not perfect concealment.",
            "SSE bytes are digest-bound to captures and retained analysis receipts from the frozen runner. This reconciler does not reparse SSE; independent transport/accounting audit remains a separate step.",
            "All original judgments, explanations and disagreements remain visible. Unsupported-claim lists are never intersected, merged or interpreted automatically.",
            "Structural sanity does not decide semantic quality. Extra answer-contract compliance is a separate stricter gate.",
            "Fresh Native input plus output is the denominator. Unknown or incomplete usage has no complete total or reduction.",
            "The floor is 40%; the target starts at 70%; 90% is an aspirational threshold, not a ceiling. Both contracts must pass; no pooled average substitutes."]}
    with args.out.open("x", encoding="utf-8") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2, allow_nan=False)
        stream.write("\n")
    return {"report": str(args.out.resolve()), "sha256": sha(args.out.read_bytes()), "fixture": packet["fixture"], "global": report["global"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ["packet", "mapping", "result", "archive", "out"]:
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--judgments", required=True, action="append", type=Path)
    parser.add_argument("--seal", required=True, action="append", type=Path)
    parser.add_argument("--adjudication", type=Path)
    print(json.dumps(reconcile(parser.parse_args()), indent=2))


if __name__ == "__main__":
    main()
