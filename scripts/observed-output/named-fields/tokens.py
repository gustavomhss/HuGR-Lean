#!/usr/bin/env python3
"""Official local input counts, calibrated against all 32 immutable P13 receipts.

Never calls an inference provider. Candidate output and semantic quality stay unknown.
External tokenizer assets are revision/digest pinned, downloaded only with --prepare.
"""
import argparse
import copy
import hashlib
import importlib.metadata
import json
import platform
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
HISTORICAL = "fixtures/observed-output/contract-p13/results-20261206"
PINS = {
    "ci-artifact.zip": (3602187, "d589b69913ad7c5675d51415894c2014a0986f8196ff7448e3ff9960e2cec33d"),
    "slot-ledger.json": (50122, "ec805a06cbb89557455b31992449d51112bce191f715be0912c534cf86120141"),
}
RUNTIME = {"tokenizers": "0.22.2", "Jinja2": "3.1.6", "MarkupSafe": "3.0.4"}
CASES = ["case-1-versions", "case-2-partial-fanout", "case-3-unrelated-equal", "case-4-no-gain"]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def inside(root, relative):
    part = Path(relative)
    require(not part.is_absolute() and ".." not in part.parts and "\\" not in relative, "Unsafe artifact path")
    full = (root / part).resolve()
    require(full.is_relative_to(root.resolve()), "Artifact escapes its root")
    return full


def checked(root, pin):
    raw = inside(root, pin["file"]).read_bytes()
    require(len(raw) == pin["bytes"] and digest(raw) == pin["sha256"], f"Changed bytes: {pin['file']}")
    return raw


def identity(file, relative):
    raw = file.read_bytes()
    return {"file": relative, "bytes": len(raw), "sha256": digest(raw)}


def prepare(directory, manifest, download):
    directory.mkdir(parents=True, exist_ok=True)
    for pin in manifest["files"]:
        file = inside(directory, pin["file"])
        if not file.exists():
            require(download, f"Missing {file}; use --prepare to download the pinned public tokenizer")
            require(pin["url"].startswith(manifest["baseURL"] + "/"), "Unexpected asset origin")
            require(0 < pin["bytes"] < 30 * 1024 * 1024, "Asset size bound")
            with urllib.request.urlopen(pin["url"], timeout=45) as response:
                raw = response.read(pin["bytes"] + 1)
            require(len(raw) == pin["bytes"] and digest(raw) == pin["sha256"], "Downloaded asset identity mismatch")
            with file.open("xb") as stream:
                stream.write(raw)
        checked(directory, pin)


def make_counter(directory):
    for package, version in RUNTIME.items():
        require(importlib.metadata.version(package) == version, f"Unexpected {package} version")
    from jinja2.sandbox import ImmutableSandboxedEnvironment
    from tokenizers import Tokenizer

    tokenizer = Tokenizer.from_file(str(directory / "tokenizer.json"))
    environment = ImmutableSandboxedEnvironment(trim_blocks=True, lstrip_blocks=True)
    environment.filters["tojson"] = lambda value, **kwargs: json.dumps(value, ensure_ascii=False, **kwargs)
    template = environment.from_string((directory / "chat_template.jinja").read_text(encoding="utf-8"))

    def text_count(text):
        return len(tokenizer.encode(text, add_special_tokens=False).ids)

    def chat_count(messages):
        rendered = template.render(messages=messages, tools=[], add_generation_prompt=True, enable_thinking=False)
        return text_count(rendered)

    return text_count, chat_count


def normalize(body):
    require(body["model"] == "nvidia/nemotron-3-ultra-550b-a55b:free", "Historical model drift")
    require(body["reasoning"] == {"enabled": False}, "Historical reasoning drift")
    require(body["provider"]["only"] == ["nvidia"] and body["provider"]["allow_fallbacks"] is False, "Historical route drift")
    messages = copy.deepcopy(body["messages"])
    require([message["role"] for message in messages] == ["system", "user"], "Unsupported historical message shape")
    for message in messages:
        content = message["content"]
        if isinstance(content, list):
            require(len(content) == 1 and set(content[0]) == {"type", "text"} and content[0]["type"] == "text", "Unsupported content block")
            message["content"] = content[0]["text"]
        require(isinstance(message["content"], str), "Non-text message")
    return messages


def calibrate(chat_count):
    directory = ROOT / HISTORICAL
    for name, (size, sha) in PINS.items():
        checked(directory, {"file": name, "bytes": size, "sha256": sha})
    ledger = json.loads((directory / "slot-ledger.json").read_text(encoding="utf-8"))
    slots = ledger["slots"]
    require(ledger["plannedSlots"] == len(slots) == 32, "Incomplete historical calibration")
    require(len({slot["workflowID"] for slot in slots}) == 32, "Repeated historical slot")
    require(sorted(slot["ordinal"] for slot in slots) == list(range(1, 33)), "Changed historical ordinals")
    rows, messages = [], {}
    with zipfile.ZipFile(directory / "ci-artifact.zip") as archive:
        names = [name for name in archive.namelist() if name.endswith("/request-body.bin")]
        require(len(names) == len(set(names)) == 32, "Incomplete historical gateway bodies")
        for slot in slots:
            request = f"live/gateway/{slot['ordinal']:02}-{slot['workflowID']}/request-body.bin"
            raw = archive.read(request)
            require(digest(raw) == slot["gatewayRequestSHA256"], "Gateway request identity mismatch")
            normalized = normalize(json.loads(raw))
            count = chat_count(normalized)
            require(count == slot["inputTokens"], f"Tokenizer calibration failed: {slot['workflowID']}")
            rows.append({"workflowID": slot["workflowID"], "requestSHA256": digest(raw),
                         "localInputTokens": count, "recordedProviderInputTokens": slot["inputTokens"], "exactMatch": True})
            messages[slot["workflowID"]] = normalized
    require(sum(row["localInputTokens"] for row in rows) == 86928, "Calibration sum drift")
    return slots, messages, {"slots": 32, "exactMatches": 32, "mismatches": 0, "localInputTokens": 86928,
                             "recordedProviderInputTokens": 86928, "rows": rows}


def measure(report_file, manifest, directory):
    report = json.loads(report_file.read_text(encoding="utf-8"))
    require(report["schema"] == "named-fields-offline-byte-benchmark-1", "Unsupported benchmark schema")
    require(report["inputBaseCommit"] == "aba5fee051248bf19d2fa72e22bdbf65e5d25888", "Benchmark baseline drift")
    checked(ROOT, report["corpus"])
    for pin in report["sourceFiles"]:
        checked(ROOT, pin)
    require(len(report["cases"]) == 12 and len({row["id"] for row in report["cases"]}) == 12, "Incomplete benchmark")
    text_count, chat_count = make_counter(directory)
    slots, messages, calibration = calibrate(chat_count)
    evidence, views, p13 = [], {}, {}
    for case in report["cases"]:
        native = checked(ROOT, case["source"]).decode("utf-8")
        checked(ROOT, case["request"])
        texts = {key: checked(report_file.parent, pin).decode("utf-8") for key, pin in case["views"].items()}
        require(texts["native"] == native, "Native view mismatch")
        counts = {key: text_count(text) for key, text in texts.items()}
        evidence.append({"id": case["id"], "family": case["family"], "localEvidenceTokens": counts})
        views[case["id"]] = texts
        if case["family"] == "p13-copy":
            p13[case["caseID"]] = case
    require(list(p13) == CASES, "Missing P13 control or changed order")
    family_totals = []
    for family in ["p13-copy", "multihop-copy", "kafka-search"]:
        rows = [row for row in evidence if row["family"] == family]
        require(len(rows) == 4, "Incomplete family")
        totals = {key: sum(row["localEvidenceTokens"][key] for row in rows) for key in ["native", "current", "namedFields"]}
        family_totals.append({"family": family, "cases": 4, "controlsIncluded": True, "localEvidenceTokens": totals})
    candidate_slots = []
    for slot in slots:
        if not slot["condition"].startswith("native-"):
            continue
        case = p13[slot["caseID"]]
        texts = views[case["id"]]
        changed = copy.deepcopy(messages[slot["workflowID"]])
        require(changed[1]["content"].count(texts["native"]) == 1, "Evidence must appear exactly once in original user prompt")
        changed[1]["content"] = changed[1]["content"].replace(texts["native"], texts["namedFields"], 1)
        candidate_slots.append({"historicalNativeWorkflowID": slot["workflowID"], "caseID": slot["caseID"],
                                "contract": slot["condition"].removeprefix("native-"), "trial": slot["trial"],
                                "historicalNativeInputTokens": slot["inputTokens"], "candidateLocalInputTokens": chat_count(changed),
                                "candidateViewSHA256": case["views"]["namedFields"]["sha256"]})
    contracts = {}
    for contract in ["current", "explicit"]:
        native = [slot for slot in slots if slot["condition"] == f"native-{contract}"]
        old_lean = [slot for slot in slots if slot["condition"] == f"lean-{contract}"]
        selected = [slot for slot in candidate_slots if slot["contract"] == contract]
        require(len(native) == len(old_lean) == len(selected) == 8, "Incomplete contract aggregate")
        total = sum(slot["primaryTokens"] for slot in native)
        native_input = sum(slot["inputTokens"] for slot in native)
        old_output = sum(slot["outputTokens"] for slot in old_lean)
        new_input = sum(slot["candidateLocalInputTokens"] for slot in selected)
        budgets = []
        for target in [40, 70, 90]:
            maximum = total * (100 - target) // 100
            budgets.append({"reductionPercent": target, "maxCompleteTokensAgainstHistoricalNative": maximum,
                            "remainingOutputTokenBudget": maximum - new_input,
                            "possibleWithNonnegativeOutputAgainstThisBaseline": new_input <= maximum})
        contracts[contract] = {
            "workflows": 8, "singletonIncluded": True, "historicalNativeCompleteTokens": total,
            "historicalNativeInputTokens": native_input, "candidateLocalInputTokens": new_input,
            "localInputReductionPercent": 100 * (native_input - new_input) / native_input,
            "newProviderInputTokens": None, "newProviderOutputTokens": None, "newCompleteProviderTokens": None,
            "newSemanticAcceptance": None, "meetsCompleteMinimum": None, "meetsCompleteTarget": None,
            "budgets": budgets,
            "counterfactualOnly": {"assumption": "Candidate output equals historical Lean output; unobserved, not a result",
                                   "historicalLeanOutputTokens": old_output, "hypotheticalCompleteTokens": new_input + old_output,
                                   "hypotheticalReductionPercent": 100 * (total - new_input - old_output) / total},
        }
    return {
        "schema": "named-fields-calibrated-local-token-measurement-1", "tokenizer": manifest,
        "runtime": {"python": platform.python_version(), "packages": RUNTIME},
        "sourceFiles": [identity(HERE / name, f"scripts/observed-output/named-fields/{name}")
                        for name in ["tokens.py", "tokenizer.json", "requirements.txt"]],
        "benchmark": identity(report_file, report_file.name),
        "historicalFiles": [{"file": f"{HISTORICAL}/{name}", "bytes": pin[0], "sha256": pin[1]} for name, pin in PINS.items()],
        "calibration": calibration, "evidence": evidence, "families": family_totals,
        "candidateSlots": candidate_slots, "contracts": contracts, "newInferenceCalls": 0,
        "method": "Official tokenizer and chat template; tools=[], add_generation_prompt=true, enable_thinking=false. Replace only completed native result; keep all system text, question and call arguments unchanged.",
        "limits": [
            "Local candidate input counts are not new provider receipts; calibration describes the 32 historical requests only.",
            "No new answer, recovery call, semantic grade, output usage or complete-workflow saving is observed.",
            "All controlled cases were previously inspected; these are not a holdout or a production distribution.",
            "A negative remaining output budget rules out that target only for these inputs against the stated historical baseline.",
            "Changing questions, response contracts, number of calls or tasks requires an equivalent fresh Native baseline.",
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tokenizer-dir", required=True, type=Path)
    parser.add_argument("--prepare", action="store_true")
    parser.add_argument("--report", type=Path)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    manifest = json.loads((HERE / "tokenizer.json").read_text(encoding="utf-8"))
    prepare(args.tokenizer_dir, manifest, args.prepare)
    if args.report is None:
        require(args.prepare and args.out is None, "Supply --report and --out for measurement")
        print(json.dumps({"prepared": True, "revision": manifest["revision"], "files": len(manifest["files"])}))
        return
    require(args.out is not None, "--out is required")
    result = measure(args.report.resolve(), manifest, args.tokenizer_dir)
    with args.out.open("x", encoding="utf-8") as stream:
        json.dump(result, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    print(json.dumps({"calibration": {key: value for key, value in result["calibration"].items() if key != "rows"},
                      "contracts": result["contracts"], "newInferenceCalls": 0}, indent=2))


if __name__ == "__main__":
    main()
