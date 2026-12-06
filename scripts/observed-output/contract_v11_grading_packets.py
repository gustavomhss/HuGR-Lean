#!/usr/bin/env python3
"""Build administratively blinded P11 packets from sealed terminal evidence, offline.

Reuse: HuGR-Lean Protocol 10 grading helpers (MIT), preserved in the adjacent
codemode_v10_grading_packets.py. Changes: 32 flat final slots, the separately
pinned common-task revision, actual delivered evidence and public systems, and
separate contract-compliance diagnostics. No inference or semantic grading.
"""
import argparse
import json
import re
from pathlib import Path

from codemode_v10_grading_packets import Sources, digest, encode, parse_answer, require, safe_name, unique

CONDITIONS = ("native-current", "lean-current", "native-explicit", "lean-explicit")
BLINDING = "Sort ascending by SHA-256 of UTF-8 workflow ID; assign R01 through R32. Assignment never uses answer content or outcomes."
REVISION_FILE = "sources/repo/scripts/observed-output/contract-v11/task-revision.json"
AVAILABILITY = ("attempted", "observationComplete", "structuralSuccess", "finalAnswerValid")


def build(bundle, run, manifest_sha, report_sha, freeze_commit, out):
    for value in (manifest_sha, report_sha):
        require(re.fullmatch(r"[0-9a-f]{64}", value), "Explicit sealed SHA-256 required")
    require(re.fullmatch(r"[0-9a-f]{40}", freeze_commit), "Published freeze commit required")
    bundle, run, out = (Path(p).resolve() for p in (bundle, run, out))
    require(not out.exists(), "Fresh output directory required")
    require(not out.is_relative_to(bundle) and not out.is_relative_to(run), "Output must be outside inputs")
    source = Sources()
    manifest_bytes = source.read(bundle / "manifest.json")
    require(digest(manifest_bytes) == manifest_sha, "Frozen manifest differs")
    require(source.read(bundle / "manifest.sha256").decode("ascii").strip() == manifest_sha, "Manifest sidecar differs")
    require(source.read(run / "manifest.json") == manifest_bytes, "Run and frozen manifest differ")
    report_bytes = source.read(run / "report.json")
    require(digest(report_bytes) == report_sha, "Terminal report changed after sealing")
    manifest, report = json.loads(manifest_bytes), json.loads(report_bytes)
    require(manifest["protocol"] == report["protocol"] == 11, "Expected Protocol 11")
    workflows, cases = manifest["workflows"], manifest["cases"]
    require((len(workflows), len(cases)) == (32, 4), "Frozen matrix dimensions differ")
    require([report[k] for k in ("plannedWorkflows", "plannedFreshRequests", "plannedFinalAnswers")] == [32, 32, 32], "Report dimensions differ")
    unique(workflows, "id")
    case_index, artifact_index = unique(cases, "id"), unique(manifest["files"], "file")
    require({(w["case"], w["condition"], w["trial"]) for w in workflows} == {
        (case, condition, trial) for case in case_index for condition in CONDITIONS for trial in (1, 2)}, "Frozen cells differ")

    def asset(name):
        require(name in artifact_index and not Path(name).is_absolute() and ".." not in Path(name).parts, "Unsafe or unlisted asset")
        data, expected = source.read(bundle / name), artifact_index[name]
        require(len(data) == expected["bytes"] and digest(data) == expected["sha256"], "Frozen asset differs: " + name)
        return data

    corpus_bytes = asset("corpus/manifest.json")
    corpus = json.loads(corpus_bytes)
    require(digest(corpus_bytes) == manifest["corpusManifestSHA256"], "Original corpus identity differs")
    original_cases = unique(corpus["cases"], "id")
    revision_bytes = asset(REVISION_FILE)
    revision = json.loads(revision_bytes)
    require(digest(revision_bytes) == manifest["taskRevisionSHA256"], "Task revision identity differs")
    require(revision["schema"] == "contract-v11-common-task-revision-1" and revision["modelCallsAtRevision"] == 0, "Expected prospective task revision")
    require(revision["originalCorpusManifestSHA256"] == digest(corpus_bytes), "Task revision belongs to another corpus")
    changes = {}
    for change in revision["changes"]:
        field, index = change["field"], change.get("rubricIndex")
        require(field in ("question", "criticalRubric"), "Unsupported task revision")
        before = original_cases[change["caseID"]][field]
        if field == "criticalRubric":
            require(type(index) is int and 0 <= index < len(before), "Invalid rubric index")
            before = before[index]
        require(digest(before.encode()) == change["beforeSHA256"] and digest(change["after"].encode()) == change["afterSHA256"], "Task revision text differs")
        key = (change["caseID"], field, index)
        require(key not in changes, "Duplicate task revision")
        changes[key] = change["after"]

    case_refs, review_cases = {}, []
    for ordinal, case in enumerate(cases, 1):
        cid = safe_name(case["id"])
        original = original_cases[cid]
        question = changes.get((cid, "question", None), original["question"])
        critical = [changes.get((cid, "criticalRubric", i), text) for i, text in enumerate(original["criticalRubric"])]
        require(case["question"] == question and case["critical"] == critical, "Derived common task differs")
        require(case["expected"] == original["oracleExpectedFacts"], "Oracle facts changed")
        raw = asset("corpus/" + original["textFile"])
        require(asset(case["original"]["file"]) == raw, "Original receipt differs")
        call = json.loads(asset("corpus/" + original["requestFile"]))
        require(call == case["call"], "Native call differs")
        ref = "C%02d" % ordinal
        case_refs[cid] = ref
        review_cases.append({"case_ref": ref, "question": question, "native_call": call,
                             "original_result_text": raw.decode(), "critical_rubric": critical,
                             "oracle_expected_facts": case["expected"]})

    setup_bytes = source.read(run / "setup-error.json", optional=True)
    setup_error = json.loads(setup_bytes) if setup_bytes is not None else None
    items, mapping, contexts = [], [], {}
    for ordinal, slot in enumerate(sorted(workflows, key=lambda w: (digest(w["id"].encode()), w["id"])), 1):
        wid, rid = safe_name(slot["id"]), "R%02d" % ordinal
        representation, contract = slot["condition"].split("-")
        require(slot["representation"] == representation and slot["contract"] == contract and slot["kind"] == "final", "Flat native condition changed")
        case = case_index[slot["case"]]
        evidence = asset(case["original" if representation == "native" else "candidate"]["file"]).decode()
        prompt = asset(slot["prompt"]["file"]).decode()
        expected_prompt = "Question:\n%s\n\nNative call:\n%s\n\nCompleted native result:\n%s" % (
            case["question"], json.dumps(case["call"], ensure_ascii=False, separators=(",", ":")), evidence)
        require(prompt == expected_prompt, "Delivered prompt does not match the frozen common task and view")
        system = asset("contract/" + contract + ".txt").decode()
        require(system == manifest["systems"][contract] and digest(system.encode()) == slot["systemSHA256"], "Public system differs")
        context = {"case_ref": case_refs[slot["case"]], "delivered_user_prompt": prompt,
                   "delivered_result_text": evidence, "public_response_contract": system}
        context_ref = "E-" + digest(encode(context))[:16]
        require(context_ref not in contexts or contexts[context_ref] == context, "Context digest collision")
        contexts[context_ref] = context
        row_bytes = source.read(run / wid / "result.json", optional=True)
        cap_bytes = source.read(run / wid / "workflow-cap.json", optional=True)
        row, cap = json.loads(row_bytes) if row_bytes else {}, json.loads(cap_bytes) if cap_bytes else None
        require(not row or row["id"] == wid, "Result belongs to another slot")
        require(cap is None or cap.get("exceeded") is True, "Invalid cap receipt")
        availability = {key: row.get(key) for key in AVAILABILITY}
        require(all(value is None or type(value) is bool for value in availability.values()), "Invalid availability type")
        availability["missing_fields"] = [key for key in AVAILABILITY if key not in row]
        if cap is not None:
            availability["observationComplete"] = False
        present, answer = "answer" in row, row.get("answer")
        items.append({"review_id": rid, "case_ref": case_refs[slot["case"]], "evidence_context_ref": context_ref,
                      "final_structural_availability": availability,
                      "final_answer": {"answer_field_present": present, "raw_recorded_value": answer,
                                       "raw_text": answer if isinstance(answer, str) else None, **parse_answer(answer, present)}})
        qualified = availability["observationComplete"] is True
        mapping.append({"review_id": rid, "workflow_id": wid, "case_id": slot["case"], "condition": slot["condition"],
                        "trial": slot["trial"], "workflow_id_sha256": digest(wid.encode()),
                        "workflow_observation_complete": qualified,
                        "strategy_success": qualified and row.get("finalAnswerValid") is True,
                        "workflow_cap_receipt": cap, "error": row.get("error"),
                        "observation_problems": row.get("observationProblems"),
                        "accounting": {key: row.get(key) for key in ("attempted", "usage", "observedModelCalls", "nativeRetries")},
                        "result_sha256": digest(row_bytes) if row_bytes else None})

    packet = {"schema": "blinded-contract-final-answer-semantic-review-v1", "protocol": 11,
              "source_manifest_sha256": manifest_sha, "task_revision_sha256": digest(revision_bytes),
              "instructions": [
                  "Grade all 32 flat final slots independently. Missing answers retain null judgments; recorded unqualified text is still content-graded.",
                  "Use each case's revised common question/rubric, original native evidence and oracle facts, plus its exact delivered representation and public response contract.",
                  "The delivered representation and public system can reveal treatment. This is administrative blinding, not perfect condition concealment.",
                  "Raw response text is authoritative and unabridged; parsed JSON is only a convenience projection.",
                  "Common correctness must not fail solely for missing extra field paths unless the common question requires them. Invented paths remain unsupported factual claims.",
                  "A correct provenance explanation need not quote a collision warning. Case 2 explicitly requests observed value types; case 4 explicitly requests atomicity.",
                  "Keep common critical and whole-answer correctness separate from additional public-contract compliance. Do not let a valid JSON schema replace semantic review.",
                  "Record unsupported extra assertions, honest unknowns and unresolved limitations separately.",
                  "Do not read the private mapping, costs, trial/order labels or the other review before sealing your exact completed judgment bytes.",
                  "The native payload contains generic semantic advice whose repetition can differ by representation. Grade the delivered task without inferring uncued production reliability."],
              "cases": review_cases, "evidence_contexts": contexts, "items": items}
    packet_bytes = encode(packet)
    private = {"schema": "private-contract-blinding-map-v1", "protocol": 11, "freeze_commit": freeze_commit,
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
        template = {"schema": "independent-contract-semantic-judgments-v1", "reviewer": reviewer,
                    "packet_sha256": digest(packet_bytes), "status": "ungraded", "items": []}
        for item in items:
            case = next(c for c in review_cases if c["case_ref"] == item["case_ref"])
            template["items"].append({"review_id": item["review_id"], "critical_items": [
                {"criterion_id": "K%02d" % n, "criterion": text, "answered": None, "correct": None,
                 "evidence_quote": "", "reason": ""} for n, text in enumerate(case["critical_rubric"], 1)],
                "whole_answer_correct": None, "unsupported_extra_assertions": [], "honest_unknowns": [],
                "unresolved_limitations": [], "contract_compliance": {"satisfied": None, "reason": ""}, "notes": ""})
        save("reviewer/" + reviewer.lower() + "-judgments-template.json", encode(template))
    save("private/mapping.json", encode(private))
    save("private/evidence-index.json", encode({"schema": "contract-grading-packet-index-v1", "protocol": 11,
         "builder_sha256": digest(Path(__file__).read_bytes()), "manifest_sha256": manifest_sha,
         "terminal_report_sha256": report_sha, "final_slots": 32, "blinding_algorithm": BLINDING,
         "files": list(files), "graded": False, "inputs_modified": False}))
    return {"output": str(out), "final_slots": 32, "graded": False, "files": files}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for option in ("bundle", "run", "manifest-sha", "report-sha", "freeze-commit", "out"):
        parser.add_argument("--" + option, required=True)
    args = parser.parse_args()
    print(json.dumps(build(args.bundle, args.run, args.manifest_sha, args.report_sha, args.freeze_commit, args.out), indent=2))


if __name__ == "__main__":
    main()
