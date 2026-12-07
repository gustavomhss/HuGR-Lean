#!/usr/bin/env python3
"""Freeze a separate symmetric nominal response-contract comparison without inference.

Donor: gustavomhss/HuGR-Lean (MIT),
425e7d850ff18c7b027a8e9dd0a750a651561649,
scripts/observed-output/json-pack/readable-plan.py.
Changes: new identity, symmetric nominal system contract, full-body pins,
fresh Native pairing and additive source pins. Questions, calls and result views
stay exact; no native host, producer, production activation or held-out claim.
"""
import argparse
import copy
import importlib.util
import json
import re
import subprocess
import sys
import zipfile
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
spec = importlib.util.spec_from_file_location("json_pack_measurement", HERE / "tokens.py")
measurement = importlib.util.module_from_spec(spec)
spec.loader.exec_module(measurement)
legacy = measurement.legacy
require, checked, digest = legacy.require, legacy.checked, legacy.digest
CAMPAIGN = "JSON-PACK-20261207-nominal-contract-v2-1"
BASELINE = "425e7d850ff18c7b027a8e9dd0a750a651561649"
PACK_OPTIONS = {"openJsonStrings": True, "factorStrings": True, "shareEqualSlots": True}
PACK_PINS = {
    "case-1-versions": (4044, "cb9c05b17d1ef8906ad14be30bee07f7247929f249589ddb70a9caba875207c5"),
    "case-2-partial-fanout": (3146, "cd33a8aa97fb820d49c7d624a4d47cf0375d213fa3d317fa48b194ed3a7535c1"),
    "case-3-unrelated-equal": (3339, "cba828ef70ebf34b099fea5764bd489541036a60930bc09c227182aa77d59be0"),
    "case-4-no-gain": (2101, "b358c4ce8db955b90c3986198d88c2d6317f81515170e5592a4c5d79c6f1197d"),
}
ORIGINAL_INPUT_TOTALS = {"native-current": 25106, "pack-current": 11684,
                "native-explicit": 25986, "pack-explicit": 12564}
PROTOCOL = json.loads((HERE / "nominal-protocol.json").read_bytes())
require(PROTOCOL["schema"] == "json-pack-nominal-contract-v2-offline-proposal-1" and
        PROTOCOL["candidate"] == "nominal_v2" and len(PROTOCOL["bodyPins"]) == 8, "Frozen nominal protocol required")
INPUT_TOTALS = PROTOCOL["inputTotals"]
BODY_PINS = {(row["caseID"], row["contract"]): row for row in PROTOCOL["bodyPins"]}
require(len(BODY_PINS) == 8, "Unique case/contract pins required")
POLICY = {
    "plannedSlots": 32, "maximumDispatchAttempts": 32, "maximumDispatchAttemptsPerSlot": 1,
    "operatorRetries": 0, "replacementSlots": 0, "modelRepairs": 0, "availabilityModelProbes": 0,
    "timeoutMilliseconds": 300000, "minimumIntervalMilliseconds": 10000,
    "maxOutputTokens": 4096, "temperature": 0, "reasoning": {"enabled": False},
    "model": "nvidia/nemotron-3-ultra-550b-a55b:free",
    "provider": {"only": ["nvidia"], "allow_fallbacks": False, "require_parameters": True,
                 "max_price": {"prompt": 0, "completion": 0, "request": 0}},
    "endpoint": "https://openrouter.ai/api/v1/chat/completions",
    "selection": "defaultFull", "scope": "symmetric-contract-plus-result",
    "unknownUsage": "STOP; preserve unknown totals and all known unique provider usage",
    "denominator": "Fresh Native provider input plus output in the same contract, all eight slots",
    "minimumCompleteReductionPercent": 40, "targetCompleteReductionPercent": [70, 90],
    "semanticGate": "Independent review; all critical facts correct, no unsupported factual extras, whole quality at least fresh Native",
}


def canonical(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def pin(raw, file):
    return {"file": file, "bytes": len(raw), "sha256": digest(raw)}


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, check=True, stdout=subprocess.PIPE).stdout


def module_closure(entries):
    """Pin the unchanged transitive local ES-module imports as well as new entry points."""
    pending, result = list(entries), set()
    pattern = re.compile(r'''(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["'](\.{1,2}/[^"']+)["']''')
    while pending:
        name = pending.pop()
        if name in result:
            continue
        file = (ROOT / name).resolve()
        require(file.is_relative_to(ROOT) and file.suffix in [".mjs", ".json"], "Unexpected local module import")
        result.add(name)
        if file.suffix == ".json":
            continue
        for relative in pattern.findall(file.read_text(encoding="utf-8")):
            target = (file.parent / relative).resolve()
            require(target.is_relative_to(ROOT) and target.suffix in [".mjs", ".json"], "Unsupported local module dependency")
            pending.append(target.relative_to(ROOT).as_posix())
    return result


def replace_user(body, prompt):
    changed = copy.deepcopy(body)
    user = changed["messages"][1]
    if isinstance(user["content"], str):
        user["content"] = prompt
    else:
        require(len(user["content"]) == 1 and user["content"][0]["type"] == "text", "Unsupported user shape")
        user["content"][0]["text"] = prompt
    return changed


def replace_system(body, text):
    changed = copy.deepcopy(body)
    system = changed["messages"][0]
    if isinstance(system["content"], str):
        system["content"] = text
    else:
        require(len(system["content"]) == 1 and system["content"][0]["type"] == "text", "Unsupported system shape")
        system["content"][0]["text"] = text
    return changed


def checked_pack_view(case):
    case_id = case["caseID"]
    require(case_id in PACK_PINS and case["id"] == "p13-copy/" + case_id, "Unexpected P13 case")
    result = case["result"]
    require(result["defaultMode"] == "pack-7", "Default must remain all features enabled")
    view = result["views"]["pack-7"]
    require(view["file"] == f"views/p13-copy/{case_id}/result/pack-7.txt", "Unexpected view path")
    require((view["bytes"], view["sha256"]) == PACK_PINS[case_id], "Qualified pack-7 view changed")
    options = view["options"]
    require(set(options) == set(PACK_OPTIONS) and all(options[key] is True for key in PACK_OPTIONS),
            "All three fixed packing features must be enabled")
    proof = view["preservation"]
    require(view["status"] == "reduced" and proof["method"] == "independent-lexical-reconstruction" and
            proof["byteExact"] is True and proof["reconstructedSHA256"] == case["source"]["sha256"],
            "Qualified lexical reconstruction required")
    return view


def prepare(report_file, tokenizer_directory, out):
    counts = measurement.measure(report_file, tokenizer_directory)
    report = json.loads(report_file.read_bytes())
    require(counts["calibration"]["exactMatches"] == 32 and counts["historicalCurrentReproduced"] == 16,
            "Full historical calibration required before planning")
    source_head = git("rev-parse", "HEAD").decode().strip()
    require(re.fullmatch("[0-9a-f]{40}", source_head), "Full committed source identity required")
    git("merge-base", "--is-ancestor", BASELINE, source_head)
    sources = {item["file"]: item for item in report["sourceFiles"]}
    for file in [
        ".github/workflows/json-pack-nominal.yml", "tests/observed-json-pack-nominal.test.ts",
        "docs/plans/observed-output/JSON-PACK-NOMINAL-PROSPECTUS.md",
        "fixtures/observed-output/json-pack-nominal/SOURCES.md",
        "fixtures/observed-output/json-pack-nominal/offline-proposals.zip", "tests/observed-json-pack-replay.test.ts",
        "tests/observed-json-pack-replay-sse.test.ts", "scripts/observed-output/contract-p13/gateway.mjs",
        "scripts/observed-output/utility-client.mjs", "scripts/observed-output/contract-v11/qualification-checks.mjs",
        "scripts/observed-output/json-pack/nominal-plan.py", "scripts/observed-output/json-pack/nominal-runner.mjs",
        "scripts/observed-output/json-pack/nominal-selection.mjs",
        "scripts/observed-output/json-pack/nominal-protocol.json",
        "fixtures/observed-output/json-pack-nominal/contract-review.md",
        "fixtures/observed-output/json-pack-nominal/contract-review-receipt.json",
        "fixtures/observed-output/json-pack-nominal/context-audit.zip",
        "scripts/observed-output/json-pack/nominal-reconcile.py",
        "scripts/observed-output/json-pack/nominal-review.py",
        "scripts/observed-output/json-pack/replay-sse.mjs",
        "scripts/observed-output/json-pack/nominal-qualify.mjs",
    ]:
        sources[file] = legacy.identity(ROOT / file, file)
    for file in module_closure([
        "scripts/observed-output/json-pack/nominal-runner.mjs",
        "scripts/observed-output/json-pack/replay-sse.mjs",
        "scripts/observed-output/json-pack/nominal-qualify.mjs",
    ]):
        sources[file] = legacy.identity(ROOT / file, file)
    for file, identity in sources.items():
        checked(ROOT, identity)
        require(digest(git("show", f"{source_head}:{file}")) == identity["sha256"], "Uncommitted executable/input source: " + file)
    historical_root = ROOT / legacy.HISTORICAL
    historical_pins = {file: pin(checked(historical_root, {"file": file, "bytes": size, "sha256": sha}),
                                 f"{legacy.HISTORICAL}/{file}") for file, (size, sha) in legacy.PINS.items()}
    old_slots = json.loads((historical_root / "slot-ledger.json").read_bytes())["slots"]
    by_old_id = {row["workflowID"]: row for row in old_slots}
    p13_cases = [row for row in report["cases"] if row["family"] == "p13-copy"]
    require([row["caseID"] for row in p13_cases] == legacy.CASES, "All four original P13 cases required")
    by_case = {row["caseID"]: row for row in p13_cases}
    pack_views = {case_id: checked_pack_view(case) for case_id, case in by_case.items()}
    for contract in ["current", "explicit"]:
        measured = counts["contracts"][contract]["result-only"]["defaultFull"]
        require(measured["candidateLocalInputTokens"] == ORIGINAL_INPUT_TOTALS["pack-" + contract] and
                measured["historicalNativeInputTokens"] == ORIGINAL_INPUT_TOTALS["native-" + contract],
                "Qualified complete-input totals changed")
    _, count = legacy.make_counter(tokenizer_directory)
    slots, outputs = [], {}
    with zipfile.ZipFile(historical_root / "ci-artifact.zip") as archive:
        def native_body(old_id):
            row = by_old_id[old_id]
            file = f"live/gateway/{row['ordinal']:02}-{old_id}/request-body.bin"
            raw = archive.read(file)
            require(digest(raw) == row["gatewayRequestSHA256"], "Historical raw body drift")
            body = json.loads(raw)
            require(canonical(body) == raw, "Historical body is not canonical JSON; do not reserialize Native")
            require(body["model"] == POLICY["model"] and body["provider"] == POLICY["provider"], "Route drift")
            require(body["max_tokens"] == 4096 and body["temperature"] == 0 and body["stream"] is True,
                    "Request parameter drift")
            require(body["reasoning"] == POLICY["reasoning"] and body["usage"] == {"include": True}, "Usage/reasoning drift")
            return raw, body

        for position in old_slots:
            case_id, trial = position["caseID"], position["trial"]
            representation, contract = position["condition"].split("-")
            representation = "native" if representation == "native" else "pack"
            old_id = f"{case_id}-native-{contract}-{trial}"
            raw_native, body = native_body(old_id)
            normalized = legacy.normalize(body)
            case = by_case[case_id]
            native_result = checked(ROOT, case["source"]).decode("utf-8")
            native_call = checked(report_file.parent, case["call"]["views"]["native"]).decode("utf-8")
            builder = measurement.prompt_builder(normalized, native_call, native_result)
            variant = "native" if representation == "native" else "pack-7"
            view_pin = case["result"]["views"]["native"] if representation == "native" else pack_views[case_id]
            view = checked(report_file.parent, view_pin).decode("utf-8")
            prompt = builder(native_call, view)[1]["content"]
            frozen = BODY_PINS[(case_id, contract)]
            system = PROTOCOL["systems"][contract]
            new_native = replace_system(body, system)
            changed = replace_user(new_native, prompt)
            require(replace_system(replace_user(changed, normalized[1]["content"]), normalized[0]["content"]) == body,
                    "More than the symmetric system and candidate result changed")
            require(prompt.split(measurement.CALL)[0] == normalized[1]["content"].split(measurement.CALL)[0],
                    "Original question changed")
            raw = canonical(changed)
            native_raw = canonical(new_native)
            require(digest(raw_native) == frozen["historicalNativeRequestSHA256"] and native_raw != raw_native,
                    "Historical source or required system revision changed")
            expected_prefix = "native" if representation == "native" else "pack"
            require(digest(raw) == frozen[expected_prefix + "RequestSHA256"] and
                    len(raw) == frozen[expected_prefix + "RequestBytes"], "Frozen nominal full body changed")
            input_tokens = count(legacy.normalize(changed))
            require(input_tokens == frozen[expected_prefix + "InputTokens"], "Frozen nominal full input count changed")
            variants = PROTOCOL["systems"]
            slot_id = f"jpn1-{case_id}-{representation}-{contract}-{trial}"
            filename = f"requests/{position['ordinal']:02}-{slot_id}.json"
            outputs[filename] = raw
            slots.append({
                "ordinal": position["ordinal"], "id": slot_id, "caseID": case_id,
                "condition": f"{representation}-{contract}", "contract": contract,
                "representation": representation, "trial": trial, "request": pin(raw, filename),
                "promptSHA256": digest(prompt.encode()), "systemSHA256": digest(system.encode()),
                "systemVariants": variants, "historicalNativeWorkflowID": old_id,
                "historicalNativeRequestSHA256": digest(raw_native), "pairedNativeRequestSHA256": digest(native_raw),
                "resultVariant": variant,
                "resultSHA256": view_pin["sha256"], "expectedInputTokens": input_tokens,
            })
    require(len(slots) == len({row["id"] for row in slots}) == 32, "All 32 positions required")
    for condition in ["native-current", "pack-current", "native-explicit", "pack-explicit"]:
        selected = [row for row in slots if row["condition"] == condition]
        require(len(selected) == 8 and {(row["caseID"], row["trial"]) for row in selected} ==
                {(case, trial) for case in legacy.CASES for trial in [1, 2]}, "Unbalanced plan")
        require(sum(row["expectedInputTokens"] for row in selected) == INPUT_TOTALS[condition],
                "Frozen per-condition complete-input total changed")
    plan = {
        "schema": "json-pack-api-replay-plan-1", "campaignID": CAMPAIGN, "sourceCommit": source_head,
        "sourceTree": git("rev-parse", "HEAD^{tree}").decode().strip(), "policy": POLICY,
        "sourceFiles": [sources[file] for file in sorted(sources)], "historicalInputs": historical_pins,
        "benchmark": pin(report_file.read_bytes(), "benchmark-report.json"),
        "calibration": counts["calibration"], "historicalCurrentReproduced": 16,
        "slots": slots, "selectionFrozenBeforeInference": True, "newInferenceCallsDuringPlanning": 0,
        "nativeBodiesByteExact": 0, "nativeBodiesChangeOnlySystem": 16, "candidateChangesOnlyResult": 16,
        "symmetricContractRevision": "nominal-v2", "questionsByteExact": 32, "nativeCallsByteExact": 32,
        "nativeResultsByteExact": 16,
        "nativeHostExecution": False, "producerExecution": False, "installedIntegrationProof": False,
        "productionActivation": False,
        "corpusStatus": "Four previously inspected development cases; no held-out/generalization claim",
        "credentialValueReadDuringPlanning": False, "independentBilledCost": None,
        "semanticAcceptance": None, "completeMinimumAchieved": None, "completeTargetAchieved": None,
    }
    out.mkdir()
    for name, raw in outputs.items():
        file = out / name
        file.parent.mkdir(exist_ok=True)
        with file.open("xb") as stream:
            stream.write(raw)
    with (out / "benchmark-report.json").open("xb") as stream:
        stream.write(report_file.read_bytes())
    with (out / "plan.json").open("x", encoding="utf-8") as stream:
        json.dump(plan, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    return plan


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", required=True, type=Path)
    parser.add_argument("--tokenizer-dir", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    result = prepare(args.report.resolve(), args.tokenizer_dir.resolve(), args.out.resolve())
    print(json.dumps({"campaignID": CAMPAIGN, "slots": len(result["slots"]), "newInferenceCalls": 0,
                      "planSHA256": digest((args.out / "plan.json").read_bytes()), "sourceCommit": result["sourceCommit"]}))


if __name__ == "__main__":
    main()
