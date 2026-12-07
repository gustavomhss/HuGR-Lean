#!/usr/bin/env python3
"""Post-execution budget diagnostics; never a lossless view or a model request.

MIT donor: HuGR-Lean e67de6d67e331b7f9381620e001c31297f9483ca,
scripts/observed-output/named-fields/tokens.py. Reuses its pinned official
tokenizer and calibration; measures empty-result counterfactuals separately.
"""
import argparse
import copy
import hashlib
import importlib.util
import json
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("json_pack_budget_legacy", HERE.parent / "named-fields/tokens.py")
legacy = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(legacy)
MARKER = "\n\nCompleted native result:\n"


def measure(archive_file, archive_sha, tokenizer_dir):
    raw = archive_file.read_bytes()
    legacy.require(hashlib.sha256(raw).hexdigest() == archive_sha, "Archive identity mismatch")
    manifest = json.loads((HERE.parent / "named-fields/tokenizer.json").read_text())
    legacy.prepare(tokenizer_dir, manifest, False)
    _, count = legacy.make_counter(tokenizer_dir)
    _, _, historical = legacy.calibrate(count)
    with zipfile.ZipFile(archive_file) as archive:
        pins = {pin["file"]: pin for pin in json.loads(archive.read("evidence-manifest.json"))["files"]}

        def asset(name):
            value = archive.read(name)
            pin = pins[name]
            legacy.require(len(value) == pin["bytes"] and legacy.digest(value) == pin["sha256"], "Changed artifact: " + name)
            return value

        result_raw = asset("replay-live/result.json")
        result = json.loads(result_raw)
        plan_raw = asset("replay-plan/plan.json")
        plan = json.loads(plan_raw)
        legacy.require(legacy.digest(plan_raw) == result["planSHA256"], "Plan identity mismatch")
        legacy.require(plan["sourceCommit"] == result["sourceCommit"], "Plan/source identity mismatch")
        legacy.require(result["mode"] == "live" and result["summary"]["complete"], "Complete live usage required")
        legacy.require(len(plan["slots"]) == len(result["rows"]) == 32, "All planned slots required")
        legacy.require(len({slot["id"] for slot in plan["slots"]}) == 32, "Unique planned slots required")
        legacy.require(sorted(slot["ordinal"] for slot in plan["slots"]) == list(range(1, 33)), "Complete ordinals required")
        expected = {(case, contract, representation, trial) for case in legacy.CASES
                    for contract in ["current", "explicit"] for representation in ["native", "pack"] for trial in [1, 2]}
        legacy.require({tuple(slot[key] for key in ["caseID", "contract", "representation", "trial"])
                        for slot in plan["slots"]} == expected, "Balanced complete inventory required")
        rows, identities, recomputed = [], set(), {}
        for slot, observed in zip(plan["slots"], result["rows"]):
            legacy.require(all(slot[key] == observed[key] for key in
                               ["id", "ordinal", "caseID", "contract", "representation", "condition", "trial"]), "Slot label drift")
            legacy.require(slot["condition"] == slot["representation"] + "-" + slot["contract"], "Condition label drift")
            legacy.require(observed["qualified"] is True and observed["usageKnown"] is True and
                           observed["usageBoundToGateway"] is True, "Qualified gateway-bound usage required")
            identity = observed["responseID"]
            legacy.require(isinstance(identity, str) and identity and identity not in identities, "Unique provider identity required")
            identities.add(identity)
            usage = observed["usage"]
            legacy.require(all(type(usage[key]) is int and usage[key] >= 0 for key in
                               ["inputTokens", "outputTokens", "totalTokens"]), "Integer usage required")
            legacy.require(usage["inputTokens"] + usage["outputTokens"] == usage["totalTokens"], "Usage sum drift")
            subtotal = recomputed.setdefault((slot["contract"], slot["representation"]),
                        {"slots": 0, "complete": True, "inputTokens": 0, "outputTokens": 0, "totalTokens": 0})
            subtotal["slots"] += 1
            for key in ["inputTokens", "outputTokens", "totalTokens"]:
                subtotal[key] += usage[key]
            body_raw = asset("replay-plan/" + slot["request"]["file"])
            legacy.require(legacy.digest(body_raw) == slot["request"]["sha256"], "Request changed")
            messages = legacy.normalize(json.loads(body_raw))
            actual = count(messages)
            legacy.require(actual == slot["expectedInputTokens"] == observed["usage"]["inputTokens"], "Fresh input calibration drift")
            hypothetical = copy.deepcopy(messages)
            user = hypothetical[1]["content"]
            legacy.require(user.count(MARKER) == 1, "Unexpected framing")
            hypothetical[1]["content"] = user.split(MARKER)[0] + MARKER
            rows.append({"id": slot["id"], "condition": slot["condition"], "contract": slot["contract"],
                         "representation": slot["representation"], "observedInputTokens": actual,
                         "hypotheticalEmptyResultInputTokens": count(hypothetical)})
        for (contract, representation), subtotal in recomputed.items():
            legacy.require(subtotal["slots"] == 8 and result["summary"]["contracts"][contract][representation] == subtotal,
                           "Summary differs from the complete unique row receipts")
        complete_total = sum(value["totalTokens"] for value in recomputed.values())
        legacy.require(complete_total == result["totals"]["completeProviderTokens"], "Complete provider total drift")
        for key in ["dispatchAttempts", "forwardedRequests", "qualifiedSlots", "knownUniqueProviderReceipts"]:
            legacy.require(result["totals"][key] == 32, "Complete observed inventory drift")
        legacy.require(result["totals"]["rejectedRequests"] == 0 and not result["totals"]["conflictingResponseIDs"], "Ambiguous dispatch/receipt inventory")
        legacy.require(set(result["summary"]["contracts"]) == {"current", "explicit"}, "Contract inventory drift")
    contracts = {}
    for contract, observed in result["summary"]["contracts"].items():
        native, pack = observed["native"], observed["pack"]
        actual_reduction = 100 * (1 - pack["totalTokens"] / native["totalTokens"])
        legacy.require(abs(observed["observedCompleteReductionPercent"] - actual_reduction) < 1e-10, "Observed reduction drift")
        empty = sum(row["hypotheticalEmptyResultInputTokens"] for row in rows
                    if row["contract"] == contract and row["representation"] == "pack")
        contracts[contract] = {
            "observed": observed,
            "totalTokenBudgets": {str(percent): native["totalTokens"] * (100 - percent) // 100 for percent in [40, 70, 90]},
            "additionalTokensRequiredFor40PercentAtObservedDenominator": max(0, pack["totalTokens"] - native["totalTokens"] * 60 // 100),
            "counterfactualOnly": {
                "emptyResultInputTokens": empty,
                "zeroOutputWithObservedPackInputReductionPercent": 100 * (1 - pack["inputTokens"] / native["totalTokens"]),
                "emptyResultWithObservedPackOutputReductionPercent": 100 * (1 - (empty + pack["outputTokens"]) / native["totalTokens"]),
                "emptyResultAndZeroOutputReductionPercent": 100 * (1 - empty / native["totalTokens"]),
            },
        }
    return {"schema": "json-pack-post-execution-budget-diagnostics-1", "sourceArchiveSHA256": archive_sha,
            "sourceResultSHA256": legacy.digest(result_raw), "executionSourceCommit": result["sourceCommit"],
            "historicalCalibrationMatches": historical["exactMatches"], "freshInputCalibrationMatches": len(rows),
            "conditionTotalsRecomputedFromUniqueGatewayBoundRows": True,
            "tokenizer": manifest, "contracts": contracts, "rows": rows, "modelRequests": 0,
            "limitations": [
                "Empty evidence and zero answers are impossible lossless deliveries; they are deliberately invalid counterfactuals used only to expose the fixed framing/output budget.",
                "These diagnostics are not candidate representations, new model receipts, semantic acceptance or proof of optimal compression.",
                "Observed output lengths may change under a future representation. The empty-result-plus-observed-output calculation is not a universal bound.",
                "The fixed framing diagnostic applies only while system text, question, native-call display and message framing remain unchanged.",
                "Four inspected development cases with repetitions do not establish held-out or installed-runtime behavior.",
            ]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--archive-sha", required=True)
    parser.add_argument("--tokenizer-dir", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    report = measure(args.archive, args.archive_sha, args.tokenizer_dir)
    with args.out.open("x") as output:
        json.dump(report, output, indent=2)
        output.write("\n")
    print(json.dumps({"freshInputCalibrationMatches": report["freshInputCalibrationMatches"], "contracts": report["contracts"]}, indent=2))


if __name__ == "__main__":
    main()
