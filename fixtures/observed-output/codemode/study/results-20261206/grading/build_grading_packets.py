#!/usr/bin/env python3
"""Build blinded semantic packets from a terminal protocol-9 run. No grading or network.

Reads only the frozen manifest/oracle/rubric/original case texts and explicit
run manifest/report/workflow/final-result paths. Never scans run directories.
In particular, control/provider.key and native-runtime are never accessed.
"""
import argparse
import hashlib
import json
import math
import re
from pathlib import Path

FREEZE_COMMIT = "b584996be6854adf0f267e59b62878867bee20e2"
MANIFEST_SHA256 = "3f34fe7cecbe843d3550879c931b2ef6807d84401f07719b0f9c5c718c68f497"
BLINDING = "Sort ascending by SHA-256 of the UTF-8 workflow ID; assign R01 through R24. No answer content or outcome enters assignment."
AVAILABILITY_FIELDS = ("attempted", "observationComplete", "structuralSuccess", "finalAnswerValid")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    # ASCII escapes retain every Unicode code point, including any lone surrogate.
    return (json.dumps(value, ensure_ascii=True, allow_nan=False, indent=2) + "\n").encode("ascii")


def safe_name(value):
    if not isinstance(value, str) or not re.fullmatch(r"[a-z0-9-]+", value):
        raise ValueError("Unexpected source identifier")
    return value


def parse_answer(value, present):
    if not present:
        return {"status": "missing", "parsed_response": None, "parse_error": None}
    if not isinstance(value, str):
        return {"status": "non_text_field", "parsed_response": None,
                "parse_error": "The recorded answer field is not text."}
    try:
        def reject_constant(token):
            raise ValueError("Non-JSON numeric constant: " + token)
        parsed = json.loads(value, parse_constant=reject_constant)
        # Finite JSON serialization is required for the convenience projection.
        # A failure here never replaces or shortens the authoritative raw text.
        json.dumps(parsed, allow_nan=False)
        return {"status": "parsed", "parsed_response": parsed, "parse_error": None}
    except (ValueError, TypeError, OverflowError) as error:
        return {"status": "not_parsed", "parsed_response": None, "parse_error": str(error)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bundle", type=Path, required=True)
    parser.add_argument("--run", type=Path, required=True)
    parser.add_argument("--report-sha", required=True, help="Root-sealed SHA-256 of the terminal report.json")
    parser.add_argument("--out", type=Path, required=True, help="Fresh directory; overwrites/resumption are refused")
    args = parser.parse_args()
    if not re.fullmatch(r"[0-9a-f]{64}", args.report_sha):
        raise ValueError("A sealed terminal report hash is required")
    bundle, run, out = args.bundle.resolve(), args.run.resolve(), args.out.resolve()
    if out.exists():
        raise FileExistsError("Output directory already exists; do not overwrite grading evidence")
    observed_sources = {}

    def read(file):
        if file.is_symlink() or not file.is_file():
            raise ValueError("Expected a regular, explicit source file: " + str(file))
        data = file.read_bytes()
        previous = observed_sources.get(str(file))
        if previous is not None and previous["sha256"] != digest(data):
            raise ValueError("Source changed during extraction: " + str(file))
        observed_sources[str(file)] = {"bytes": len(data), "sha256": digest(data)}
        return data

    manifest_bytes = read(bundle / "manifest.json")
    if digest(manifest_bytes) != MANIFEST_SHA256:
        raise ValueError("Use the published frozen manifest")
    if read(bundle / "manifest.sha256").decode("ascii").strip() != MANIFEST_SHA256:
        raise ValueError("Frozen manifest sidecar differs")
    if read(run / "manifest.json") != manifest_bytes:
        raise ValueError("Run and frozen manifests differ")
    manifest = json.loads(manifest_bytes)
    report_bytes = read(run / "report.json")
    if digest(report_bytes) != args.report_sha:
        raise ValueError("Terminal report changed after root sealed it")
    report = json.loads(report_bytes)
    if manifest["protocol"] != 9 or report["protocol"] != 9:
        raise ValueError("Expected protocol 9")
    workflows, phases = manifest["workflows"], manifest["phases"]
    if len(workflows) != 24 or len(phases) != 32 or len(manifest["cases"]) != 4:
        raise ValueError("Frozen matrix dimensions differ")
    if report["plannedWorkflows"] != 24 or report["plannedFreshRequests"] != 32 or report["plannedFinalAnswers"] != 24:
        raise ValueError("Terminal report matrix dimensions differ")
    if len({item["id"] for item in workflows}) != 24 or len({item["id"] for item in phases}) != 32:
        raise ValueError("Duplicate frozen workflow or phase")
    phase_index = {item["id"]: item for item in phases}
    artifact_index = {item["file"]: item for item in manifest["files"]}

    def asset(name):
        if name not in artifact_index or ".." in Path(name).parts or Path(name).is_absolute():
            raise ValueError("Unlisted or unsafe frozen asset")
        data = read(bundle / name)
        expected = artifact_index[name]
        if len(data) != expected["bytes"] or digest(data) != expected["sha256"]:
            raise ValueError("Frozen asset differs: " + name)
        return data

    oracle = json.loads(asset("oracle.json"))
    rubric = json.loads(asset("rubric.json"))
    oracle_index = {item["id"]: item for item in oracle["cases"]}
    review_cases, case_refs, case_index = [], {}, {}
    for index, case in enumerate(manifest["cases"], 1):
        case_id = safe_name(case["id"])
        expected = oracle_index[case_id]
        if case["question"] != expected["question"] or case["expected"] != expected["expected"]:
            raise ValueError("Frozen question or oracle facts differ")
        if case["critical"] != rubric["cases"]["multihop/" + case_id]:
            raise ValueError("Frozen critical rubric differs")
        if case["original"]["file"] != "sources/" + case_id + ".txt":
            raise ValueError("Unexpected original-text path")
        original = asset(case["original"]["file"])
        if digest(original) != expected["sha256"] or len(original) != expected["textBytes"]:
            raise ValueError("Original receipt differs from its oracle")
        call = json.loads(asset("sources/" + case_id + ".request.json"))
        if call != case["call"]:
            raise ValueError("Original call changed")
        reference = "C%02d" % index
        case_refs[case_id], case_index[case_id] = reference, case
        review_cases.append({"case_ref": reference, "question": case["question"],
                             "native_call": call, "original_result_text": original.decode("utf-8"),
                             "critical_rubric": case["critical"], "oracle_expected_facts": case["expected"]})

    # This ordering is fixed entirely from manifest identifiers before any answer is read.
    blinded = sorted(workflows, key=lambda item: (digest(item["id"].encode("utf-8")), item["id"]))
    review_items, mapping = [], []
    for ordinal, workflow in enumerate(blinded, 1):
        workflow_id = safe_name(workflow["id"])
        final_ids = [phase_id for phase_id in workflow["phases"] if phase_index[phase_id]["kind"] == "final"]
        if len(final_ids) != 1 or final_ids[0] != workflow["phases"][-1]:
            raise ValueError("Expected exactly one final slot per workflow")
        final_id = safe_name(final_ids[0])
        if phase_index[final_id]["workflow"] != workflow_id:
            raise ValueError("Final phase belongs to another workflow")
        row_path, final_path = run / workflow_id / "workflow.json", run / final_id / "result.json"
        row_bytes, final_bytes = read(row_path), read(final_path)
        row, final = json.loads(row_bytes), json.loads(final_bytes)
        if row["id"] != workflow_id or final["id"] != final_id:
            raise ValueError("Saved workflow/final identity differs")
        if [item["id"] for item in row["phases"]] != workflow["phases"]:
            raise ValueError("Terminal workflow phase inventory differs")
        # Terminal slots may be unattempted or structurally unqualified. Preserve both.
        saved_final = row["phases"][-1]
        if saved_final != final:
            raise ValueError("Workflow and separate final-result receipts differ")
        review_id = "R%02d" % ordinal
        present = "answer" in final
        answer = final.get("answer")
        availability = {name: final.get(name) for name in AVAILABILITY_FIELDS}
        if any(value is not None and not isinstance(value, bool) for value in availability.values()):
            raise ValueError("Unexpected final structural availability type")
        availability["missing_fields"] = [name for name in AVAILABILITY_FIELDS if name not in final]
        review_items.append({"review_id": review_id, "case_ref": case_refs[workflow["case"]],
                             "final_structural_availability": availability,
                             "final_answer": {"answer_field_present": present, "raw_recorded_value": answer,
                                              "raw_text": answer if isinstance(answer, str) else None,
                                              **parse_answer(answer, present)}})
        phase_accounting = []
        for phase in row["phases"]:
            phase_accounting.append({key: phase.get(key) for key in
                                     ("id", "attempted", "observationComplete", "usage", "observedModelCalls", "nativeRetries")})
        mapping.append({"review_id": review_id, "workflow_id": workflow_id, "case_id": workflow["case"],
                        "condition": workflow["condition"], "trial": workflow["trial"],
                        "workflow_id_sha256": digest(workflow_id.encode("utf-8")), "final_phase_id": final_id,
                        "workflow_observation_complete": row.get("observationComplete"),
                        "strategy_success": row.get("strategySuccess"), "execution_error": row.get("executionError"),
                        "phase_accounting": phase_accounting,
                        "final_observation_problems": final.get("observationProblems"),
                        "final_error": final.get("error"), "final_result_sha256": digest(final_bytes),
                        "workflow_result_sha256": digest(row_bytes)})

    instructions = [
        "Grade only these 24 final-answer slots. No intermediate code generation is included.",
        "Use the unchanged question, critical rubric, oracle facts and complete original receipt for each case.",
        "Raw answer text is authoritative and unabridged; parsed JSON is only a convenience projection.",
        "Keep each critical item's answered/correct judgment distinct from whole-answer correctness, unsupported extra assertions and supported unresolved limitations.",
        "Structural availability records are not semantic grades; text can be present despite an unqualified observation.",
        "Do not inspect the private mapping, other reviewer judgments, conditions, trials or token costs before sealing your item-level judgments.",
        "After completing your independent JSON judgments, seal the exact file hash before reconciliation. Root applies execution/strategy gates separately.",
        "No administrative condition labels, trial numbers, usage or workflow IDs are added here; the model's own answer content is preserved without redaction.",
    ]
    packet = {"schema": "blinded-final-answer-semantic-review-v1", "protocol": 9,
              "source_manifest_sha256": MANIFEST_SHA256, "instructions": instructions,
              "cases": review_cases, "items": review_items}
    packet_bytes = encode(packet)
    templates = {}
    for reviewer in ("House", "Lamport"):
        items = []
        for item in review_items:
            case = next(case for case in review_cases if case["case_ref"] == item["case_ref"])
            items.append({"review_id": item["review_id"],
                          "critical_items": [{"criterion_id": "K%02d" % index, "criterion": text,
                                              "answered": None, "correct": None, "evidence_quote": "", "reason": ""}
                                             for index, text in enumerate(case["critical_rubric"], 1)],
                          "whole_answer_correct": None, "unsupported_extra_assertions": [],
                          "unresolved_limitations": [], "notes": ""})
        templates[reviewer.lower()] = {"schema": "independent-semantic-judgments-v1", "reviewer": reviewer,
                                      "packet_sha256": digest(packet_bytes), "status": "ungraded", "items": items}

    # Refuse moving input evidence before creating any output files.
    for filename, expected in observed_sources.items():
        data = Path(filename).read_bytes()
        if len(data) != expected["bytes"] or digest(data) != expected["sha256"]:
            raise ValueError("Input changed during packet construction: " + filename)
    private = {"schema": "private-blinding-map-v1", "freeze_commit": FREEZE_COMMIT,
               "manifest_sha256": MANIFEST_SHA256, "terminal_report_sha256": args.report_sha,
               "blinding_algorithm": BLINDING, "run_report": report, "items": mapping,
               "source_files": [{"path": name, **value} for name, value in sorted(observed_sources.items())]}
    out.mkdir()
    (out / "reviewer").mkdir()
    (out / "private").mkdir()
    output_index = []

    def save(name, data):
        file = out / name
        with file.open("xb") as stream:
            stream.write(data)
        output_index.append({"file": name, "bytes": len(data), "sha256": digest(data)})

    save("reviewer/packet.json", packet_bytes)
    for reviewer, template in templates.items():
        save("reviewer/" + reviewer + "-judgments-template.json", encode(template))
    save("private/mapping.json", encode(private))
    index = {"schema": "grading-packet-evidence-index-v1", "builder_sha256": digest(Path(__file__).read_bytes()),
             "manifest_sha256": MANIFEST_SHA256, "terminal_report_sha256": args.report_sha,
             "final_slots": 24, "blinding_algorithm": BLINDING, "files": output_index,
             "graded": False, "inputs_modified": False}
    save("private/evidence-index.json", encode(index))
    print(json.dumps({"output": str(out), "final_slots": 24, "graded": False, "files": output_index}, indent=2))


if __name__ == "__main__":
    main()
