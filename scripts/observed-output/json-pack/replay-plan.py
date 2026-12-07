#!/usr/bin/env python3
"""Freeze a new direct-API comparison without inference or credential access.

Donor: HuGR-Lean, MIT, e67de6d67e331b7f9381620e001c31297f9483ca,
named-fields/tokens.py and contract-p13 retained request bodies/slot order.
This campaign keeps exact Native bodies and changes only result text for Pack;
it does not execute OpenCode or a native producer and is not a held-out study.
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
CAMPAIGN = "JSON-PACK-20261207-api-replay-1"
POLICY = {
    "plannedSlots": 32, "maximumDispatchAttempts": 32, "maximumDispatchAttemptsPerSlot": 1,
    "operatorRetries": 0, "replacementSlots": 0, "modelRepairs": 0, "availabilityModelProbes": 0,
    "timeoutMilliseconds": 300000, "minimumIntervalMilliseconds": 10000,
    "maxOutputTokens": 4096, "temperature": 0, "reasoning": {"enabled": False},
    "model": "nvidia/nemotron-3-ultra-550b-a55b:free",
    "provider": {"only": ["nvidia"], "allow_fallbacks": False, "require_parameters": True,
                 "max_price": {"prompt": 0, "completion": 0, "request": 0}},
    "endpoint": "https://openrouter.ai/api/v1/chat/completions",
    "selection": "smallestBytes", "scope": "result-only",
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
        require(file.is_relative_to(ROOT) and file.suffix == ".mjs", "Unexpected local module import")
        result.add(name)
        for relative in pattern.findall(file.read_text(encoding="utf-8")):
            target = (file.parent / relative).resolve()
            require(target.is_relative_to(ROOT) and target.suffix == ".mjs", "Unsupported local module dependency")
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


def prepare(report_file, tokenizer_directory, out):
    counts = measurement.measure(report_file, tokenizer_directory)
    report = json.loads(report_file.read_bytes())
    require(counts["calibration"]["exactMatches"] == 32 and counts["historicalCurrentReproduced"] == 16,
            "Full historical calibration required before planning")
    source_head = git("rev-parse", "HEAD").decode().strip()
    require(len(source_head) == 40, "Full committed source identity required")
    sources = {item["file"]: item for item in report["sourceFiles"]}
    for file in [
        ".github/workflows/json-pack-candidate.yml", "tests/observed-json-pack-replay.test.ts",
        "tests/observed-json-pack-replay-sse.test.ts", "scripts/observed-output/contract-p13/gateway.mjs",
        "scripts/observed-output/utility-client.mjs", "scripts/observed-output/contract-v11/qualification-checks.mjs",
        "scripts/observed-output/json-pack/replay-plan.py", "scripts/observed-output/json-pack/replay-runner.mjs",
        "scripts/observed-output/json-pack/replay-sse.mjs",
        "scripts/observed-output/json-pack/replay-qualify.mjs",
    ]:
        sources[file] = legacy.identity(ROOT / file, file)
    for file in module_closure([
        "scripts/observed-output/json-pack/replay-runner.mjs",
        "scripts/observed-output/json-pack/replay-sse.mjs",
        "scripts/observed-output/json-pack/replay-qualify.mjs",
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
    by_case = {row["caseID"]: row for row in report["cases"] if row["family"] == "p13-copy"}
    local = {row["historicalNativeWorkflowID"]: row for row in counts["candidateSlots"]}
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
            variant = "native" if representation == "native" else case["result"]["selectedByBytes"]
            view_pin = case["result"]["views"][variant]
            view = checked(report_file.parent, view_pin).decode("utf-8")
            prompt = builder(native_call, view)[1]["content"]
            changed = replace_user(body, prompt)
            require(replace_user(changed, normalized[1]["content"]) == body, "More than result text changed")
            raw = raw_native if representation == "native" else canonical(changed)
            require(canonical(changed) == raw, "Native body changed")
            input_tokens = count(legacy.normalize(changed))
            expected = (by_old_id[old_id]["inputTokens"] if representation == "native" else
                        local[old_id]["measurements"]["result-only"]["smallestBytes"]["inputTokens"])
            require(input_tokens == expected, "Planned full input count differs from qualified selection")
            variants = {}
            for name in ["current", "explicit"]:
                _, other = native_body(f"{case_id}-native-{name}-{trial}")
                variants[name] = legacy.normalize(other)[0]["content"]
            slot_id = f"jp1-{case_id}-{representation}-{contract}-{trial}"
            filename = f"requests/{position['ordinal']:02}-{slot_id}.json"
            outputs[filename] = raw
            slots.append({
                "ordinal": position["ordinal"], "id": slot_id, "caseID": case_id,
                "condition": f"{representation}-{contract}", "contract": contract,
                "representation": representation, "trial": trial, "request": pin(raw, filename),
                "promptSHA256": digest(prompt.encode()), "systemSHA256": digest(normalized[0]["content"].encode()),
                "systemVariants": variants, "historicalNativeWorkflowID": old_id,
                "historicalNativeRequestSHA256": digest(raw_native), "resultVariant": variant,
                "resultSHA256": view_pin["sha256"], "expectedInputTokens": input_tokens,
            })
    require(len(slots) == len({row["id"] for row in slots}) == 32, "All 32 positions required")
    for condition in ["native-current", "pack-current", "native-explicit", "pack-explicit"]:
        selected = [row for row in slots if row["condition"] == condition]
        require(len(selected) == 8 and {(row["caseID"], row["trial"]) for row in selected} ==
                {(case, trial) for case in legacy.CASES for trial in [1, 2]}, "Unbalanced plan")
    plan = {
        "schema": "json-pack-api-replay-plan-1", "campaignID": CAMPAIGN, "sourceCommit": source_head,
        "sourceTree": git("rev-parse", "HEAD^{tree}").decode().strip(), "policy": POLICY,
        "sourceFiles": [sources[file] for file in sorted(sources)], "historicalInputs": historical_pins,
        "benchmark": pin(report_file.read_bytes(), "benchmark-report.json"),
        "calibration": counts["calibration"], "historicalCurrentReproduced": 16,
        "slots": slots, "selectionFrozenBeforeInference": True, "newInferenceCallsDuringPlanning": 0,
        "nativeBodiesByteExact": 16, "candidateChangesOnlyResult": 16,
        "nativeHostExecution": False, "producerExecution": False, "installedIntegrationProof": False,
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
