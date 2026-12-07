"""Offline grading invariants on synthetic replies; no campaign or reviewer is graded."""
import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/observed-output"))
import codemode_v10_grading_packets as packets
import codemode_v10_grading_review as review


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(packets.encode(value))


class GradingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="l99-p10-grading-test-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.bundle, self.run = self.root / "bundle", self.root / "run"
        self.bundle.mkdir()
        self.run.mkdir()
        files = []

        def asset(name, raw):
            path = self.bundle / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(raw)
            record = {"file": name, "bytes": len(raw), "sha256": packets.digest(raw)}
            files.append(record)
            return record

        fixture = ROOT / "fixtures/observed-output/multihop"
        oracle_bytes = (fixture / "oracle.json").read_bytes()
        asset("oracle.json", oracle_bytes)
        oracle = json.loads(oracle_bytes)
        rubric_bytes = (ROOT / "docs/plans/observed-output/utility-grading.json").read_bytes()
        asset("rubric.json", rubric_bytes)
        rubric = json.loads(rubric_bytes)
        cases = []
        for case in oracle["cases"]:
            cid = case["id"]
            original = asset("sources/" + cid + ".txt", (fixture / "native" / (cid + ".txt")).read_bytes())
            request = (fixture / "native" / (cid + ".request.json")).read_bytes()
            asset("sources/" + cid + ".request.json", request)
            cases.append({"id": cid, "question": case["question"], "expected": case["expected"],
                          "critical": rubric["cases"]["multihop/" + cid], "call": json.loads(request), "original": original})
        workflows, phases = [], []
        for trial in (1, 2):
            for case in cases:
                for condition in packets.CONDITIONS:
                    wid = "multihop-%s-%s-%s" % (case["id"], condition, trial)
                    ids = []
                    for kind in (["generation", "final"] if condition == "codemode" else ["final"]):
                        pid = wid + "-" + kind
                        phases.append({"id": pid, "workflow": wid, "kind": kind})
                        ids.append(pid)
                    workflows.append({"id": wid, "case": case["id"], "condition": condition, "trial": trial, "phases": ids})
        self.manifest = {"protocol": 10, "cases": cases, "workflows": workflows, "phases": phases, "files": files}
        self.report = {"protocol": 10, "status": "synthetic terminal fixture", "plannedWorkflows": 24,
                       "plannedFreshRequests": 32, "plannedFinalAnswers": 24, "primaryTokens": None,
                       "primaryTotals": {c: None for c in packets.CONDITIONS}}
        self.first = {w["condition"]: w for w in workflows if w["case"] == cases[0]["id"] and w["trial"] == 1}
        self.raw = {"native": '{"answer":{"synthetic":"é\\n原文"},"limitations":[]}\n',
                    "lean": 'unqualified raw reply\n{malformed: \ud800', "codemode": '{"answer":"synthetic guess","limitations":[]}'}
        for w in workflows:
            observed = w in self.first.values()
            qualified = observed and w["condition"] != "lean"
            rows = [{"id": pid, "attempted": observed, "observationComplete": qualified,
                     "usage": {"primaryTokens": None}} for pid in w["phases"]]
            if observed:
                rows[-1].update(answer=self.raw[w["condition"]], structuralSuccess=qualified, finalAnswerValid=qualified)
                if len(rows) == 2:
                    rows[0]["answer"] = "GENERATOR_ONLY_SENTINEL"
            row = {"id": w["id"], "observationComplete": qualified, "strategySuccess": qualified and w["condition"] == "native", "phases": rows}
            write(self.run / w["id"] / "workflow.json", row)
            write(self.run / w["phases"][-1] / "result.json", rows[-1])
        self.refresh()

    def refresh(self):
        raw = packets.encode(self.manifest)
        self.manifest_sha = packets.digest(raw)
        (self.bundle / "manifest.json").write_bytes(raw)
        (self.bundle / "manifest.sha256").write_text(self.manifest_sha + "\n")
        (self.run / "manifest.json").write_bytes(raw)
        write(self.run / "report.json", self.report)
        self.report_sha = packets.digest((self.run / "report.json").read_bytes())

    def build(self, name="packets"):
        out = self.root / name
        packets.build(self.bundle, self.run, self.manifest_sha, self.report_sha, "a" * 40, out)
        self.packet_path, self.mapping_path = out / "reviewer/packet.json", out / "private/mapping.json"
        self.packet, self.mapping = json.loads(self.packet_path.read_bytes()), json.loads(self.mapping_path.read_bytes())
        self.packet_sha, self.mapping_sha = packets.digest(self.packet_path.read_bytes()), packets.digest(self.mapping_path.read_bytes())
        return out

    def complete(self, out, name, disagree=False):
        value = json.loads((out / "reviewer" / (name.lower() + "-judgments-template.json")).read_bytes())
        value["status"] = "complete"
        items = packets.unique(self.packet["items"], "review_id")
        for item in value["items"]:
            if review.available(items[item["review_id"]]):
                item["whole_answer_correct"] = True
                for criterion in item["critical_items"]:
                    criterion.update(answered=True, correct=True, reason="Synthetic test judgment only.")
        if disagree:
            next(i for i in value["items"] if i["whole_answer_correct"])["critical_items"][0]["correct"] = False
        path = self.root / (name + ".json")
        write(path, value)
        return path

    def sealed_pair(self, disagree=False):
        out = self.build()
        self.seals = {}
        for name in ("House", "Lamport"):
            path = self.complete(out, name, disagree and name == "Lamport")
            self.seals[name] = review.seal(self.packet_path, self.packet_sha, path, name, self.root / (name + "-sealed"))

    def reconcile(self, name="reconciled.json", resolutions=None):
        return review.reconcile(self.packet_path, self.packet_sha, self.mapping_path, self.mapping_sha,
                                self.root / "House-sealed", self.seals["House"]["seal_sha256"],
                                self.root / "Lamport-sealed", self.seals["Lamport"]["seal_sha256"], self.root / name, resolutions)

    def test_packet_preserves_raw_unqualified_text_null_slots_and_blinding(self):
        self.build()
        self.assertEqual(len(self.packet["items"]), 24)
        public = packets.unique(self.packet["items"], "review_id")
        ordered = sorted(self.manifest["workflows"], key=lambda w: packets.digest(w["id"].encode()))
        self.assertEqual([m["workflow_id"] for m in self.mapping["items"]], [w["id"] for w in ordered])
        for meta in self.mapping["items"]:
            item = public[meta["review_id"]]
            observed = meta["workflow_id"] == self.first[meta["condition"]]["id"]
            self.assertEqual(item["final_answer"]["raw_text"], self.raw[meta["condition"]] if observed else None)
            if meta["condition"] == "lean" and observed:
                self.assertIs(item["final_structural_availability"]["observationComplete"], False)
                self.assertEqual(item["final_answer"]["status"], "not_parsed")
        self.assertEqual(self.mapping["run_report"], self.report)
        self.assertNotIn("GENERATOR_ONLY_SENTINEL", json.dumps(self.packet))
        def inspect(value):
            if isinstance(value, dict):
                self.assertFalse(set(value) & {"condition", "trial", "usage", "workflow_id", "strategy_success", "execution_error"})
                for child in value.values():
                    inspect(child)
            elif isinstance(value, list):
                for child in value:
                    inspect(child)
        inspect(self.packet)
        self.assertTrue(all("native-runtime" not in x["path"] and "provider.key" not in x["path"] for x in self.mapping["source_files"]))

    def test_frozen_identity_changed_assets_and_conflicting_receipts_fail(self):
        with self.assertRaises(ValueError):
            packets.build(self.bundle, self.run, "0" * 64, self.report_sha, "a" * 40, self.root / "bad")
        with self.assertRaises(ValueError):
            packets.build(self.bundle, self.run, self.manifest_sha, "0" * 64, "a" * 40, self.root / "bad-report")
        self.manifest["protocol"] = self.report["protocol"] = 9
        self.refresh()
        with self.assertRaises(ValueError):
            self.build()
        self.manifest["protocol"] = self.report["protocol"] = 10
        self.refresh()
        original = self.bundle / self.manifest["cases"][0]["original"]["file"]
        raw = original.read_bytes()
        original.write_bytes(raw + b" ")
        with self.assertRaises(ValueError):
            self.build()
        original.write_bytes(raw)
        final = self.run / self.first["native"]["phases"][-1] / "result.json"
        value = json.loads(final.read_bytes())
        value["answer"] = "changed"
        write(final, value)
        with self.assertRaises(ValueError):
            self.build()

    def test_absent_receipts_remain_unknown_and_empty_files_are_not_missing(self):
        workflow = self.manifest["workflows"][-1]
        row, final = self.run / workflow["id"] / "workflow.json", self.run / workflow["phases"][-1] / "result.json"
        row.unlink()
        final.write_bytes(b"")
        with self.assertRaises(ValueError):
            self.build()
        final.unlink()
        self.build()
        meta = next(m for m in self.mapping["items"] if m["workflow_id"] == workflow["id"])
        item = next(i for i in self.packet["items"] if i["review_id"] == meta["review_id"])
        self.assertIsNone(meta["final_receipt_source"])
        self.assertIsNone(item["final_answer"]["raw_text"])
        self.assertIsNone(item["final_structural_availability"]["attempted"])

    def test_seal_requires_full_independent_inventory_and_preserves_exact_bytes(self):
        out = self.build()
        path = self.complete(out, "House")
        value = json.loads(path.read_bytes())
        malformed = copy.deepcopy(value)
        malformed["items"][0]["critical_items"].pop()
        write(path, malformed)
        with self.assertRaises(ValueError):
            review.seal(self.packet_path, self.packet_sha, path, "House", self.root / "seal")
        path.write_bytes(packets.encode(value) + b"\n")
        result = review.seal(self.packet_path, self.packet_sha, path, "House", self.root / "seal")
        self.assertEqual(path.read_bytes(), (self.root / "seal/judgments.json").read_bytes())
        self.assertEqual(result["judgments_sha256"], packets.digest(path.read_bytes()))
        with self.assertRaises(ValueError):
            review.seal(self.packet_path, self.packet_sha, path, "House", self.root / "seal")

    def test_terminal_failure_receipts_override_prior_workflow_flags(self):
        wid = self.first["native"]["id"]
        write(self.run / wid / "workflow-cap.json", {"exceeded": True, "elapsedMilliseconds": 300001, "includesEvidencePersistence": True})
        self.build("cap-packets")
        meta = next(m for m in self.mapping["items"] if m["workflow_id"] == wid)
        self.assertIs(meta["recorded_strategy_success"], True)
        self.assertIs(meta["strategy_success"], False)
        self.assertIs(meta["workflow_observation_complete"], False)
        self.assertEqual(next(i for i in self.packet["items"] if i["review_id"] == meta["review_id"])["final_answer"]["raw_text"], self.raw["native"])
        write(self.run / "setup-error.json", {"message": "synthetic persistence failure"})
        self.build("setup-packets")
        self.assertTrue(all(m["workflow_observation_complete"] is False and m["strategy_success"] is False for m in self.mapping["items"]))

    def test_failed_program_and_unqualified_text_cannot_receive_task_credit(self):
        self.sealed_pair()
        self.reconcile()
        result = json.loads((self.root / "reconciled.json").read_bytes())
        self.assertEqual({c: s["qualifiedSuccessfulTaskCredits"] for c, s in result["condition"].items()}, {"native": 1, "lean": 0, "codemode": 0})
        self.assertEqual(result["agreementBeforeReconciliation"]["availableAnswers"], 3)
        self.assertTrue(all(s["fullMatrixCorrectness"] is None for s in result["condition"].values()))
        self.assertTrue(all(i["wholeAnswerCorrect"] is None and i["qualifiedTaskCompletionCredit"] is None
                            for i in result["items"] if not i["answerAvailable"]))
        self.assertEqual(result["condition"]["lean"]["observationQualifiedFinalAnswers"], 0)
        self.assertEqual(result["condition"]["lean"]["unqualifiedButRecordedFinalAnswers"], 1)

    def test_compare_requires_both_intact_seals_and_explicit_disagreement_resolution(self):
        self.sealed_pair(disagree=True)
        self.reconcile("pending.json")
        pending = json.loads((self.root / "pending.json").read_bytes())
        self.assertEqual(pending["status"], "awaiting_explicit_resolution")
        self.assertIsNone(pending["condition"])
        self.assertEqual(len(pending["disagreements"]), 1)
        conflict = pending["disagreements"][0]
        document = {"packet_sha256": self.packet_sha, "independent_judgment_sha256": pending["independentJudgmentSHA256"],
                    "resolutions": [{k: conflict[k] for k in ("review_id", "criterion_id", "field")}]}
        document["resolutions"][0].update(value=False, adjudicator="synthetic test", rationale="Explicit fixture resolution.")
        decisions = self.root / "decisions.json"
        write(decisions, document)
        self.assertEqual(self.reconcile(resolutions=decisions)["status"], "reconciled")
        sealed = self.root / "Lamport-sealed/judgments.json"
        sealed.write_bytes(sealed.read_bytes() + b" ")
        with self.assertRaises(ValueError):
            self.reconcile("tampered.json")
        self.assertFalse((self.root / "tampered.json").exists())


if __name__ == "__main__":
    unittest.main()
