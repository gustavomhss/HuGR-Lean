#!/usr/bin/env python3
"""Measure all fixed JSON-pack feature combinations with the calibrated official tokenizer.

Input selection is an offline research operation, not an installed host feature.
New model output, quality and complete provider savings remain unobserved.
"""
import argparse
import copy
import importlib.util
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PREDECESSOR = ROOT / "scripts/observed-output/named-fields"
spec = importlib.util.spec_from_file_location("named_fields_token_measurement", PREDECESSOR / "tokens.py")
legacy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(legacy)
require, checked, digest = legacy.require, legacy.checked, legacy.digest
MODES = [f"pack-{mask}" for mask in range(8)]
PACK_CHOICES = ["native", *MODES]
ALL_CHOICES = ["native", "current", "namedFields", *MODES]
SELECTORS = ["defaultFull", "smallestBytes", "smallestTokens", "allAvailableFormats"]
SCOPES = ["result-only", "call-and-result"]
CALL = "\n\nNative call:\n"
RESULT = "\n\nCompleted native result:\n"


def load_views(directory, part):
    return {name: checked(directory, pin).decode("utf-8") for name, pin in part["views"].items()}


def distinct(names, views):
    seen, selected = set(), []
    for name in names:
        sha = digest(views[name].encode("utf-8"))
        if sha not in seen:
            selected.append(name)
            seen.add(sha)
    return selected


def prompt_builder(original, native_call, native_result):
    user = original[1]["content"]
    require(user.count(CALL) == user.count(RESULT) == 1, "Unexpected historical prompt framing")
    prefix, rest = user.split(CALL)
    call, result = rest.split(RESULT)
    require(call == native_call and result == native_result, "Historical call/result bytes mismatch")

    def build(call_view, result_view):
        messages = copy.deepcopy(original)
        messages[1]["content"] = prefix + CALL + call_view + RESULT + result_view
        return messages

    return build


def choose(scope, selector, row, result_views, call_views, build, count):
    if selector == "defaultFull":
        result_ids = [row["result"]["defaultMode"]]
        call_ids = [row["call"]["defaultMode"]]
    elif selector == "smallestBytes":
        result_ids = [row["result"]["selectedByBytes"]]
        call_ids = [row["call"]["selectedByBytes"]]
    else:
        result_ids = distinct(ALL_CHOICES if selector == "allAvailableFormats" else PACK_CHOICES, result_views)
        call_ids = distinct(PACK_CHOICES, call_views)
    if scope == "result-only":
        call_ids = ["native"]
    choices = []
    for result_id in result_ids:
        for call_id in call_ids:
            result, call = result_views[result_id], call_views[call_id]
            tokens = count(build(call, result))
            choices.append((tokens, len(result.encode()) + len(call.encode()), result_id != "native",
                            call_id != "native", result_id, call_id))
    tokens, _, _, _, result_id, call_id = min(choices)
    return {"inputTokens": tokens, "resultVariant": result_id, "callVariant": call_id,
            "resultSHA256": row["result"]["views"][result_id]["sha256"],
            "callSHA256": row["call"]["views"][call_id]["sha256"],
            "candidatePairsMeasured": len(choices)}


def aggregate(slots, candidate, contract, scope, selector):
    native = [slot for slot in slots if slot["condition"] == f"native-{contract}"]
    old_lean = [slot for slot in slots if slot["condition"] == f"lean-{contract}"]
    rows = [row for row in candidate if row["contract"] == contract]
    require(len(native) == len(old_lean) == len(rows) == 8, "All cases/repetitions, including singleton, are required")
    native_input = sum(row["inputTokens"] for row in native)
    native_total = sum(row["primaryTokens"] for row in native)
    old_output = sum(row["outputTokens"] for row in old_lean)
    current = sum(row["measurements"][scope][selector]["inputTokens"] for row in rows)
    budgets = []
    for reduction in [40, 70, 90]:
        maximum = native_total * (100 - reduction) // 100
        budgets.append({"reductionPercent": reduction, "maxCompleteTokensAgainstHistoricalNative": maximum,
                        "remainingOutputTokens": maximum - current,
                        "possibleWithNonnegativeOutputAgainstThisReference": current <= maximum})
    return {"workflows": 8, "allCasesAndControlsIncluded": True,
            "historicalNativeInputTokens": native_input, "historicalNativeCompleteTokens": native_total,
            "candidateLocalInputTokens": current, "localInputReductionPercent": 100 * (native_input - current) / native_input,
            "budgets": budgets,
            "counterfactualOnly": {"assumption": "Candidate outputs equal historical Lean outputs; unobserved",
                                   "historicalLeanOutputTokens": old_output, "hypotheticalCompleteTokens": current + old_output,
                                   "hypotheticalReductionPercent": 100 * (native_total - current - old_output) / native_total},
            "newProviderInputTokens": None, "newProviderOutputTokens": None, "newProviderCompleteTokens": None,
            "newSemanticAcceptance": None, "completeMinimumAchieved": None, "completeTargetAchieved": None}


def measure(report_file, tokenizer_directory):
    manifest = json.loads((PREDECESSOR / "tokenizer.json").read_text(encoding="utf-8"))
    legacy.prepare(tokenizer_directory, manifest, False)
    report = json.loads(report_file.read_text(encoding="utf-8"))
    require(report["schema"] == "json-pack-offline-composition-benchmark-1", "Unsupported benchmark")
    require(report["inputBaseCommit"] == "e67de6d67e331b7f9381620e001c31297f9483ca", "Changed development baseline")
    corpus_manifest = json.loads(checked(ROOT, report["manifest"]))
    require(corpus_manifest["schema"] == "json-pack-development-corpus-1", "Unsupported corpus manifest")
    require(corpus_manifest["sourceCorpus"]["file"] == "fixtures/observed-output/named-fields/corpus.json", "Unexpected source corpus")
    require(corpus_manifest["cases"] == 12 and corpus_manifest["families"] == ["p13-copy", "multihop-copy", "kafka-search"], "Declared corpus drift")
    source_corpus = json.loads(checked(ROOT, corpus_manifest["sourceCorpus"]))
    for pin in report["sourceFiles"]:
        checked(ROOT, pin)
    text_count, chat_count = legacy.make_counter(tokenizer_directory)
    slots, messages, calibration = legacy.calibrate(chat_count)
    by_id = {slot["workflowID"]: slot for slot in slots}
    cases = report["cases"]
    require(len(cases) == 12 and len({row["id"] for row in cases}) == 12, "Incomplete development corpus")
    binding = ["id", "family", "caseID", "source", "request"]
    require([{key: row[key] for key in binding} for row in cases] ==
            [{key: row[key] for key in binding} for row in source_corpus["cases"]], "Report cases differ from the pinned source corpus")
    texts, evidence = {}, []
    for row in cases:
        require(row["id"] == f"{row['family']}/{row['caseID']}", "Case labels disagree")
        native = checked(ROOT, row["source"]).decode("utf-8")
        checked(ROOT, row["request"])
        result = load_views(report_file.parent, row["result"])
        require(result["native"] == native, "Original evidence view changed")
        require(set(result) == set(ALL_CHOICES), "Incomplete fixed ablation set")
        call = None if row["call"] is None else load_views(report_file.parent, row["call"])
        if call is not None:
            require(set(call) == set(PACK_CHOICES), "Incomplete call ablation set")
        texts[row["id"]] = {"result": result, "call": call}
        counts = {key: text_count(value) for key, value in result.items()}
        best_pack = min(PACK_CHOICES, key=lambda name: (counts[name], len(result[name].encode()), name != "native", name))
        best_available = min(ALL_CHOICES, key=lambda name: (counts[name], len(result[name].encode()), name != "native", name))
        evidence.append({"id": row["id"], "family": row["family"], "localEvidenceTokens": counts,
                         "smallestPackEvidence": best_pack, "smallestAvailableEvidence": best_available,
                         "callEvidenceTokens": None if call is None else {key: text_count(value) for key, value in call.items()}})
    families = []
    for family in ["p13-copy", "multihop-copy", "kafka-search"]:
        family_rows = [row for row in evidence if row["family"] == family]
        require(len(family_rows) == 4, "A family/control was omitted")
        totals = {key: sum(row["localEvidenceTokens"][key] for row in family_rows) for key in ALL_CHOICES}
        totals["smallestPackEvidence"] = sum(row["localEvidenceTokens"][row["smallestPackEvidence"]] for row in family_rows)
        totals["smallestAvailableEvidence"] = sum(row["localEvidenceTokens"][row["smallestAvailableEvidence"]] for row in family_rows)
        families.append({"family": family, "cases": 4, "allControlsIncluded": True, "localEvidenceTokens": totals})
    p13 = {row["caseID"]: row for row in cases if row["family"] == "p13-copy"}
    require(list(p13) == legacy.CASES, "P13 case order/control drift")
    candidate = []
    for slot in slots:
        if not slot["condition"].startswith("native-"):
            continue
        row = p13[slot["caseID"]]
        views = texts[row["id"]]
        require(views["call"] is not None, "Missing exact historical call display")
        build = prompt_builder(messages[slot["workflowID"]], views["call"]["native"], views["result"]["native"])
        require(chat_count(build(views["call"]["native"], views["result"]["native"])) == slot["inputTokens"], "Native reconstruction drift")
        lean = by_id[slot["workflowID"].replace("-native-", "-lean-")]
        require(chat_count(build(views["call"]["native"], views["result"]["current"])) == lean["inputTokens"], "Current historical input no longer reproduced")
        measures = {scope: {selector: choose(scope, selector, row, views["result"], views["call"], build, chat_count)
                            for selector in SELECTORS} for scope in SCOPES}
        candidate.append({"historicalNativeWorkflowID": slot["workflowID"], "caseID": slot["caseID"],
                          "contract": slot["condition"].removeprefix("native-"), "trial": slot["trial"],
                          "historicalNativeInputTokens": slot["inputTokens"], "measurements": measures})
    contracts = {contract: {scope: {selector: aggregate(slots, candidate, contract, scope, selector)
                                    for selector in SELECTORS} for scope in SCOPES} for contract in ["current", "explicit"]}
    return {"schema": "json-pack-calibrated-local-input-measurement-1", "inputBaseCommit": report["inputBaseCommit"],
            "benchmark": legacy.identity(report_file, report_file.name),
            "measurementSources": [legacy.identity(HERE / "tokens.py", "scripts/observed-output/json-pack/tokens.py"),
                                   legacy.identity(PREDECESSOR / "tokens.py", "scripts/observed-output/named-fields/tokens.py")],
            "tokenizer": json.loads((PREDECESSOR / "tokenizer.json").read_text(encoding="utf-8")),
            "calibration": calibration, "historicalCurrentReproduced": 16,
            "evidence": evidence, "families": families, "candidateSlots": candidate, "contracts": contracts,
            "newInferenceCalls": 0, "installedHostProof": False, "productionActivation": False,
            "selectionPolicies": {
                "defaultFull": "All three packing features enabled, with encoder byte fallback",
                "smallestBytes": "Native or one of eight fixed pack feature combinations, selected by complete view bytes",
                "smallestTokens": "Offline selection among native and eight pack variants by the complete prompt's official local token count",
                "allAvailableFormats": "Additional diagnostic allowing retained current/V1 result formats; not attributed solely to the new codec",
                "ties": "Fewer complete bytes, then original where tied; fixed variant ordering. No ground truth or model answer enters selection",
            },
            "scopeLimits": [
                "Result-only preserves the current integration boundary; call-and-result is a separate presentation diagnostic, not installed argument or invocation rewriting.",
                "The token-aware selector is measured offline; no model-specific tokenizer has been added to the production package.",
                "Local inputs are not new provider receipts. New output, complete usage and model comprehension remain unobserved.",
                "Historical-output counterfactuals and budgets are diagnostics, not acceptance of 40% or 70–90% complete savings.",
                "All twelve captures were already inspected. No holdout/generalization or independent native execution is claimed.",
                "Any changed question, answer contract, tool budget or workflow requires an equivalent fresh Native reference.",
            ]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tokenizer-dir", required=True, type=Path)
    parser.add_argument("--prepare", action="store_true")
    parser.add_argument("--report", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    manifest = json.loads((PREDECESSOR / "tokenizer.json").read_text(encoding="utf-8"))
    legacy.prepare(args.tokenizer_dir, manifest, args.prepare)
    result = measure(args.report.resolve(), args.tokenizer_dir)
    with args.out.open("x", encoding="utf-8") as stream:
        json.dump(result, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    summary = {contract: {scope: {selector: {key: row[key] for key in ["candidateLocalInputTokens", "localInputReductionPercent", "counterfactualOnly"]}
                                    for selector, row in values.items()} for scope, values in scopes.items()}
               for contract, scopes in result["contracts"].items()}
    print(json.dumps({"calibrationMatches": 32, "contracts": summary, "newInferenceCalls": 0}, indent=2))


if __name__ == "__main__":
    main()
