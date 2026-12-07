#!/usr/bin/env python3
"""Prepare blinded P10 final-answer packets from a sealed terminal report, offline.

Reference: HuGR-Lean@e1cfe7ddd021b0d013730d2bb76208eaa0eab3df (MIT),
fixtures/observed-output/codemode/study/results-20261206/grading/build_grading_packets.py.
Changes: explicit new P10 seals, reusable functions, and missing-receipt preservation.
Only named manifest/oracle/rubric/source/workflow/final paths are read. No directory
scan, provider.key, native-runtime, generation response, model call or grading.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path

BLINDING = "Sort ascending by SHA-256 of the UTF-8 workflow ID; assign R01 through R24. No answer content or outcome enters assignment."
AVAILABILITY = ("attempted", "observationComplete", "structuralSuccess", "finalAnswerValid")
CONDITIONS = ("native", "lean", "codemode")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return (json.dumps(value, ensure_ascii=True, allow_nan=False, indent=2) + "\n").encode("ascii")


def unique(items, key):
    result = {item[key]: item for item in items}
    require(len(result) == len(items), "Duplicate " + key)
    return result


def safe_name(value):
    require(isinstance(value, str) and re.fullmatch(r"[a-z0-9-]+", value), "Unsafe identifier")
    return value


def parse_answer(value, present):
    if not present:
        return {"status": "missing", "parsed_response": None, "parse_error": None}
    if not isinstance(value, str):
        return {"status": "non_text_field", "parsed_response": None, "parse_error": "Recorded answer is not text."}
    try:
        parsed = json.loads(value)
        json.dumps(parsed, allow_nan=False)
        return {"status": "parsed", "parsed_response": parsed, "parse_error": None}
    except (ValueError, TypeError, OverflowError) as error:
        return {"status": "not_parsed", "parsed_response": None, "parse_error": str(error)}


class Sources:
    def __init__(self):
        self.files = {}

    def read(self, path, optional=False):
        require(not path.is_symlink(), "Source symlink refused: " + str(path))
        require(path == path.resolve(), "Source parent symlink refused: " + str(path))
        if optional and not path.exists():
            value, data = {"present": False}, None
        else:
            require(path.is_file(), "Expected explicit regular source: " + str(path))
            data = path.read_bytes()
            value = {"present": True, "bytes": len(data), "sha256": digest(data)}
        require(str(path) not in self.files or self.files[str(path)] == value, "Source moved during extraction")
        self.files[str(path)] = value
        return data

    def verify(self):
        for filename, expected in list(self.files.items()):
            self.read(Path(filename), optional=not expected["present"])


def build(bundle, run, manifest_sha, report_sha, freeze_commit, out):
    for value in (manifest_sha, report_sha):
        require(re.fullmatch(r"[0-9a-f]{64}", value), "Explicit sealed SHA-256 required")
    require(re.fullmatch(r"[0-9a-f]{40}", freeze_commit), "Published freeze commit required")
    bundle, run, out = (Path(p).resolve() for p in (bundle, run, out))
    require(not out.exists(), "Fresh output directory required")
    require(not out.is_relative_to(bundle) and not out.is_relative_to(run), "Output must be outside inputs")
    source = Sources()
    manifest_bytes = source.read(bundle / "manifest.json")
    require(digest(manifest_bytes) == manifest_sha, "Frozen manifest differs from sealed identity")
    require(source.read(bundle / "manifest.sha256").decode("ascii").strip() == manifest_sha, "Manifest sidecar differs")
    require(source.read(run / "manifest.json") == manifest_bytes, "Run and frozen manifest differ")
    report_bytes = source.read(run / "report.json")
    require(digest(report_bytes) == report_sha, "Terminal report changed after sealing")
    manifest, report = json.loads(manifest_bytes), json.loads(report_bytes)
    setup_bytes = source.read(run / "setup-error.json", optional=True)
    setup_error = json.loads(setup_bytes) if setup_bytes is not None else None
    if setup_bytes is not None:
        require(isinstance(setup_error, dict) and isinstance(setup_error.get("message"), str), "Invalid terminal setup/persistence failure receipt")
    require(manifest["protocol"] == report["protocol"] == 10, "Expected new protocol 10 evidence")
    workflows, phases, cases = manifest["workflows"], manifest["phases"], manifest["cases"]
    require((len(workflows), len(phases), len(cases)) == (24, 32, 4), "Frozen matrix dimensions differ")
    require([report[k] for k in ("plannedWorkflows", "plannedFreshRequests", "plannedFinalAnswers")] == [24, 32, 24], "Report dimensions differ")
    unique(workflows, "id")
    phase_index, case_index = unique(phases, "id"), unique(cases, "id")
    expected_matrix = {(case, condition, trial) for case in case_index for condition in CONDITIONS for trial in (1, 2)}
    require({(w["case"], w["condition"], w["trial"]) for w in workflows} == expected_matrix, "Frozen cells differ")
    require(sorted(p for w in workflows for p in w["phases"]) == sorted(phase_index), "Phase ownership differs")
    artifact_index = unique(manifest["files"], "file")

    def asset(name):
        require(name in artifact_index and not Path(name).is_absolute() and ".." not in Path(name).parts, "Unsafe or unlisted asset")
        data, expected = source.read(bundle / name), artifact_index[name]
        require(len(data) == expected["bytes"] and digest(data) == expected["sha256"], "Frozen asset differs: " + name)
        return data

    oracle, rubric = json.loads(asset("oracle.json")), json.loads(asset("rubric.json"))
    oracle_index, review_cases, case_refs = unique(oracle["cases"], "id"), [], {}
    require(set(oracle_index) == set(case_index), "Oracle case inventory differs")
    for ordinal, case in enumerate(cases, 1):
        case_id, expected = safe_name(case["id"]), oracle_index[case["id"]]
        require(case["question"] == expected["question"] and case["expected"] == expected["expected"], "Question or facts changed")
        require(case["critical"] == rubric["cases"]["multihop/" + case_id], "Critical rubric changed")
        require(case["original"]["file"] == "sources/" + case_id + ".txt", "Original path changed")
        original = asset(case["original"]["file"])
        require(digest(original) == expected["sha256"] and len(original) == expected["textBytes"], "Original receipt changed")
        call = json.loads(asset("sources/" + case_id + ".request.json"))
        require(call == case["call"], "Original call changed")
        ref = "C%02d" % ordinal
        case_refs[case_id] = ref
        review_cases.append({"case_ref": ref, "question": case["question"], "native_call": call,
                             "original_result_text": original.decode("utf-8"), "critical_rubric": case["critical"],
                             "oracle_expected_facts": case["expected"]})

    blinded = sorted(workflows, key=lambda w: (digest(w["id"].encode("utf-8")), w["id"]))
    items, mapping = [], []
    for ordinal, workflow in enumerate(blinded, 1):
        wid = safe_name(workflow["id"])
        expected_kinds = ["generation", "final"] if workflow["condition"] == "codemode" else ["final"]
        require([phase_index[p]["kind"] for p in workflow["phases"]] == expected_kinds, "Final slot inventory changed")
        require(all(phase_index[p]["workflow"] == wid for p in workflow["phases"]), "Phase belongs to another workflow")
        fid = safe_name(workflow["phases"][-1])
        row_bytes = source.read(run / wid / "workflow.json", optional=True)
        final_bytes = source.read(run / fid / "result.json", optional=True)
        cap_bytes = source.read(run / wid / "workflow-cap.json", optional=True)
        cap = json.loads(cap_bytes) if cap_bytes is not None else None
        if cap_bytes is not None:
            require(isinstance(cap, dict) and cap.get("exceeded") is True, "Invalid workflow cap receipt")
        row = json.loads(row_bytes) if row_bytes is not None else None
        final = json.loads(final_bytes) if final_bytes is not None else None
        saved = None
        if row is not None:
            require(row["id"] == wid, "Workflow identity changed")
            recorded = unique(row["phases"], "id")
            require(set(recorded) <= set(workflow["phases"]), "Unplanned saved phase")
            saved = recorded.get(fid)
        if final is not None:
            require(final["id"] == fid, "Final identity changed")
        if final is not None and saved is not None:
            require(final == saved, "Workflow and final receipts contradict")
        final = final if final is not None else saved
        receipt = final if final is not None else {}
        availability = {k: receipt.get(k) for k in AVAILABILITY}
        require(all(v is None or type(v) is bool for v in availability.values()), "Invalid availability type")
        availability["missing_fields"] = [k for k in AVAILABILITY if k not in receipt]
        present, answer, rid = "answer" in receipt, receipt.get("answer"), "R%02d" % ordinal
        items.append({"review_id": rid, "case_ref": case_refs[workflow["case"]], "final_structural_availability": availability,
                      "final_answer": {"answer_field_present": present, "raw_recorded_value": answer,
                                       "raw_text": answer if isinstance(answer, str) else None, **parse_answer(answer, present)}})
        row = row or {}
        terminal_block = setup_error is not None or cap is not None
        mapping.append({"review_id": rid, "workflow_id": wid, "case_id": workflow["case"], "condition": workflow["condition"],
                        "trial": workflow["trial"], "workflow_id_sha256": digest(wid.encode("utf-8")), "final_phase_id": fid,
                        "workflow_observation_complete": False if terminal_block else row.get("observationComplete"),
                        "strategy_success": False if terminal_block else row.get("strategySuccess"),
                        "recorded_workflow_observation_complete": row.get("observationComplete"), "recorded_strategy_success": row.get("strategySuccess"),
                        "workflow_cap_receipt": cap,
                        "execution_error": row.get("executionError"), "workflow_error": row.get("error"),
                        "phase_accounting": [{k: p.get(k) for k in ("id", "attempted", "observationComplete", "usage", "observedModelCalls", "nativeRetries")} for p in row.get("phases", [])],
                        "final_observation_problems": receipt.get("observationProblems"), "final_error": receipt.get("error"),
                        "workflow_result_sha256": digest(row_bytes) if row_bytes is not None else None,
                        "final_result_sha256": digest(final_bytes) if final_bytes is not None else None,
                        "final_receipt_source": "result.json" if final_bytes is not None else "workflow.json" if saved is not None else None})

    packet = {"schema": "blinded-final-answer-semantic-review-v1", "protocol": 10, "source_manifest_sha256": manifest_sha,
              "instructions": ["Grade only these 24 final slots; generations are excluded. Missing answers retain null judgments.",
                               "Use the unchanged question, critical rubric, oracle facts and complete original receipt.",
                               "Raw text is authoritative and unabridged; parsed JSON is only a convenience projection.",
                               "Separate critical answered/correct judgments, whole-answer correctness, unsupported assertions and unresolved limitations.",
                               "Structural availability is not a semantic grade. Recorded but unqualified text is still content-graded.",
                               "Do not inspect private mapping, other judgments, conditions, trials or costs before sealing independently.",
                               "Complete every slot, set status to complete, and seal exact judgment bytes before reconciliation. Root applies strategy gates afterward.",
                               "No administrative condition labels are added; the model's own text remains unredacted."],
              "cases": review_cases, "items": items}
    packet_bytes = encode(packet)
    private = {"schema": "private-blinding-map-v1", "protocol": 10, "freeze_commit": freeze_commit,
               "manifest_sha256": manifest_sha, "packet_sha256": digest(packet_bytes), "terminal_report_sha256": report_sha,
               "blinding_algorithm": BLINDING, "run_report": report, "terminal_setup_error": setup_error, "items": mapping,
               "source_files": [{"path": name, **value} for name, value in sorted(source.files.items())]}
    source.verify()
    out.mkdir()
    (out / "reviewer").mkdir()
    (out / "private").mkdir()
    files = []

    def save(name, data):
        with (out / name).open("xb") as stream:
            stream.write(data)
        files.append({"file": name, "bytes": len(data), "sha256": digest(data)})

    save("reviewer/packet.json", packet_bytes)
    for reviewer in ("House", "Lamport"):
        template = {"schema": "independent-semantic-judgments-v1", "reviewer": reviewer,
                    "packet_sha256": digest(packet_bytes), "status": "ungraded", "items": []}
        for item in items:
            case = next(c for c in review_cases if c["case_ref"] == item["case_ref"])
            template["items"].append({"review_id": item["review_id"], "critical_items": [
                {"criterion_id": "K%02d" % n, "criterion": text, "answered": None, "correct": None, "evidence_quote": "", "reason": ""}
                for n, text in enumerate(case["critical_rubric"], 1)], "whole_answer_correct": None,
                "unsupported_extra_assertions": [], "unresolved_limitations": [], "notes": ""})
        save("reviewer/" + reviewer.lower() + "-judgments-template.json", encode(template))
    save("private/mapping.json", encode(private))
    index = {"schema": "grading-packet-evidence-index-v1", "protocol": 10, "builder_sha256": digest(Path(__file__).read_bytes()),
             "manifest_sha256": manifest_sha, "terminal_report_sha256": report_sha, "final_slots": 24,
             "blinding_algorithm": BLINDING, "files": list(files), "graded": False, "inputs_modified": False}
    save("private/evidence-index.json", encode(index))
    return {"output": str(out), "final_slots": 24, "graded": False, "files": files}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for option in ("bundle", "run", "manifest-sha", "report-sha", "freeze-commit", "out"):
        parser.add_argument("--" + option, required=True)
    args = parser.parse_args()
    print(json.dumps(build(args.bundle, args.run, args.manifest_sha, args.report_sha, args.freeze_commit, args.out), indent=2))


if __name__ == "__main__":
    main()
