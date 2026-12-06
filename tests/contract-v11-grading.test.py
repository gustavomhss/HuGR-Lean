"""Synthetic P11 grading invariants; no real model answers or semantic judgments."""
import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts/observed-output"))
import contract_v11_grading_packets as packets
import contract_v11_grading_review as review


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(packets.encode(value))


class GradingTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="l99-p11-grading-test-")
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.bundle, self.run = self.root / "bundle", self.root / "run"
        self.bundle.mkdir()
        self.run.mkdir()
        files = []

        def asset(name, raw):
            file = self.bundle / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(raw)
            entry = {"file": name, "bytes": len(raw), "sha256": packets.digest(raw)}
            files.append(entry)
            return entry

        directory = ROOT / "fixtures/observed-output/contract-v11/corpus"
        corpus_raw = (directory / "manifest.json").read_bytes()
        corpus = json.loads(corpus_raw)
        asset("corpus/manifest.json", corpus_raw)
        revision_raw = (ROOT / "scripts/observed-output/contract-v11/task-revision.json").read_bytes()
        revision = json.loads(revision_raw)
        asset(packets.REVISION_FILE, revision_raw)
        derived = copy.deepcopy(corpus["cases"])
        by_id = packets.unique(derived, "id")
        for change in revision["changes"]:
            case = by_id[change["caseID"]]
            if change["field"] == "question":
                case["question"] = change["after"]
            else:
                case["criticalRubric"][change["rubricIndex"]] = change["after"]
        systems = {}
        for variant in ("current", "explicit"):
            raw = (ROOT / "scripts/observed-output/contract-v11" / (variant + ".txt")).read_bytes()
            asset("contract/" + variant + ".txt", raw)
            systems[variant] = raw.decode()
        cases, views, originals = [], {}, {}
        for case in derived:
            cid = case["id"]
            raw = (directory / case["textFile"]).read_bytes()
            asset("corpus/" + case["textFile"], raw)
            original = asset("sources/" + cid + ".txt", raw)
            originals[cid] = raw.decode()
            request = (directory / case["requestFile"]).read_bytes()
            asset("corpus/" + case["requestFile"], request)
            view = raw if cid == "case-4-no-gain" else b"Synthetic representation control: =0 denotes the earlier same field."
            views[cid] = view.decode()
            candidate = asset("views/" + cid + ".txt", view)
            cases.append({"id": cid, "question": case["question"], "critical": case["criticalRubric"],
                          "expected": case["oracleExpectedFacts"], "call": json.loads(request),
                          "original": original, "candidate": candidate})
        workflows = []
        for trial in (1, 2):
            for case in cases:
                for condition in packets.CONDITIONS:
                    representation, contract = condition.split("-")
                    wid = case["id"] + "-" + condition + "-" + str(trial)
                    evidence = originals[case["id"]] if representation == "native" else views[case["id"]]
                    prompt = "Question:\n%s\n\nNative call:\n%s\n\nCompleted native result:\n%s" % (
                        case["question"], json.dumps(case["call"], ensure_ascii=False, separators=(",", ":")), evidence)
                    workflows.append({"id": wid, "case": case["id"], "condition": condition, "trial": trial,
                                      "representation": representation, "contract": contract, "kind": "final",
                                      "systemSHA256": packets.digest(systems[contract].encode()),
                                      "prompt": asset("prompts/" + wid + ".txt", prompt.encode())})
        self.manifest = {"protocol": 11, "cases": cases, "workflows": workflows, "files": files, "systems": systems,
                         "corpusManifestSHA256": packets.digest(corpus_raw), "taskRevisionSHA256": packets.digest(revision_raw)}
        self.report = {"protocol": 11, "status": "synthetic terminal fixture", "plannedWorkflows": 32,
                       "plannedFreshRequests": 32, "plannedFinalAnswers": 32, "primaryTokens": None}
        self.raw = {condition: '{"answer":"synthetic é\\n原文","limitations":[]}' for condition in packets.CONDITIONS}
        self.raw["lean-current"] = "unqualified malformed synthetic reply\n{bad: \ud800"
        for slot in workflows:
            observed = slot["trial"] == 1 and slot["case"] == cases[0]["id"]
            qualified = observed and slot["condition"] != "lean-current"
            row = {"id": slot["id"], "attempted": observed, "observationComplete": qualified,
                   "structuralSuccess": qualified, "finalAnswerValid": qualified, "usage": {"primaryTokens": None}}
            if observed:
                row["answer"] = self.raw[slot["condition"]]
            write(self.run / slot["id"] / "result.json", row)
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
        self.packet = json.loads(self.packet_path.read_bytes())
        self.mapping = json.loads(self.mapping_path.read_bytes())
        self.packet_sha = packets.digest(self.packet_path.read_bytes())
        self.mapping_sha = packets.digest(self.mapping_path.read_bytes())
        return out

    def judgments(self, out, reviewer):
        document = json.loads((out / "reviewer" / (reviewer.lower() + "-judgments-template.json")).read_bytes())
        document["status"] = "complete"
        items = packets.unique(self.packet["items"], "review_id")
        for judged in document["items"]:
            if review.available(items[judged["review_id"]]):
                judged["whole_answer_correct"] = True
                judged["contract_compliance"] = {"satisfied": False, "reason": "Synthetic independent diagnostic."}
                for criterion in judged["critical_items"]:
                    criterion.update(answered=True, correct=True, reason="Synthetic test judgment only.")
        return document

    def test_all_slots_exact_contexts_revision_and_raw_unqualified_text(self):
        self.build()
        self.assertEqual(len(self.packet["items"]), 32)
        self.assertEqual(len(self.packet["cases"]), 4)
        lookup = packets.unique(self.mapping["items"], "review_id")
        for item in self.packet["items"]:
            context = self.packet["evidence_contexts"][item["evidence_context_ref"]]
            meta = lookup[item["review_id"]]
            slot = next(w for w in self.manifest["workflows"] if w["id"] == meta["workflow_id"])
            self.assertEqual(context["delivered_user_prompt"], (self.bundle / slot["prompt"]["file"]).read_text())
            self.assertEqual(context["public_response_contract"], self.manifest["systems"][slot["contract"]])
            self.assertNotIn("condition", item)
            self.assertNotIn("trial", item)
            self.assertNotIn("usage", item)
            if item["final_answer"]["raw_text"] is not None:
                self.assertEqual(item["final_answer"]["raw_text"], self.raw[meta["condition"]])
                if meta["condition"] == "lean-current":
                    self.assertEqual(item["final_answer"]["status"], "not_parsed")
                    self.assertFalse(item["final_structural_availability"]["observationComplete"])

    def test_changed_evidence_and_mismatched_delivered_prompt_rejected(self):
        path = self.bundle / self.manifest["cases"][0]["original"]["file"]
        path.write_bytes(path.read_bytes() + b"changed")
        with self.assertRaisesRegex(ValueError, "Frozen asset differs"):
            self.build()
        path.write_bytes(path.read_bytes()[:-7])
        slot = self.manifest["workflows"][0]
        prompt = self.bundle / slot["prompt"]["file"]
        raw = prompt.read_bytes().replace(b"Question:", b"Hidden gold:", 1)
        prompt.write_bytes(raw)
        entry = next(v for v in self.manifest["files"] if v["file"] == slot["prompt"]["file"])
        entry.update(bytes=len(raw), sha256=packets.digest(raw))
        self.refresh()
        with self.assertRaisesRegex(ValueError, "Delivered prompt"):
            self.build()

    def test_missing_nulls_and_common_vs_contract_diagnostics_stay_separate(self):
        out = self.build()
        judgments = self.judgments(out, "House")
        review.validate_review(judgments, self.packet, self.packet_sha, "House")
        missing = next(i for i in judgments["items"] if i["whole_answer_correct"] is None)
        missing["whole_answer_correct"] = True
        with self.assertRaisesRegex(ValueError, "missing text"):
            review.validate_review(judgments, self.packet, self.packet_sha, "House")

    def test_seals_are_immutable_and_unqualified_content_has_no_task_credit(self):
        out = self.build()
        seals = {}
        for name in ("House", "Lamport"):
            document = self.judgments(out, name)
            path = self.root / (name + ".json")
            write(path, document)
            directory = self.root / (name + "-sealed")
            seals[name] = (directory, review.seal(self.packet_path, self.packet_sha, path, name, directory))
        target = self.root / "reconciled.json"
        review.reconcile(self.packet_path, self.packet_sha, self.mapping_path, self.mapping_sha,
                         seals["House"][0], seals["House"][1]["seal_sha256"], seals["Lamport"][0],
                         seals["Lamport"][1]["seal_sha256"], target)
        result = json.loads(target.read_bytes())
        self.assertEqual(result["status"], "reconciled")
        self.assertEqual(result["condition"]["lean-current"]["qualifiedSuccessfulTaskCredits"], 0)
        self.assertEqual(result["condition"]["native-current"]["qualifiedSuccessfulTaskCredits"], 1)
        self.assertEqual(result["condition"]["native-current"]["contractCompliantByReviewer"], {"House": 0, "Lamport": 0})
        path = seals["House"][0] / "judgments.json"
        path.write_bytes(path.read_bytes() + b" ")
        with self.assertRaisesRegex(ValueError, "changed after sealing"):
            review.load_review(seals["House"][0], seals["House"][1]["seal_sha256"], self.packet, self.packet_sha, "House")

    def test_explicit_resolutions_cannot_create_cross_field_contradictions(self):
        out = self.build()
        documents = {name: self.judgments(out, name) for name in ("House", "Lamport")}
        target_item = next(item for item in documents["House"]["items"] if item["whole_answer_correct"] is True)
        rid = target_item["review_id"]
        target_item["whole_answer_correct"] = False
        target_item["critical_items"][0].update(answered=False, correct=False)
        seals = {}
        for name, document in documents.items():
            path = self.root / (name + ".json")
            write(path, document)
            directory = self.root / (name + "-sealed")
            seals[name] = (directory, review.seal(self.packet_path, self.packet_sha, path, name, directory))

        def reconcile(name, resolutions=None):
            target = self.root / (name + ".json")
            review.reconcile(self.packet_path, self.packet_sha, self.mapping_path, self.mapping_sha,
                             seals["House"][0], seals["House"][1]["seal_sha256"], seals["Lamport"][0],
                             seals["Lamport"][1]["seal_sha256"], target, resolutions)
            return json.loads(target.read_bytes())

        blocked = reconcile("blocked")
        self.assertEqual(blocked["status"], "awaiting_explicit_resolution")
        self.assertEqual(len(blocked["disagreements"]), 3)
        resolution = {"packet_sha256": self.packet_sha,
                      "independent_judgment_sha256": blocked["independentJudgmentSHA256"],
                      "resolutions": [{"review_id": c["review_id"], "criterion_id": c["criterion_id"],
                                       "field": c["field"], "value": c["field"] != "answered",
                                       "adjudicator": "Synthetic test only", "rationale": "Synthetic explicit resolution."}
                                      for c in blocked["disagreements"]]}
        self.assertTrue(all(c["review_id"] == rid for c in resolution["resolutions"]))
        path = self.root / "resolutions.json"
        write(path, resolution)
        with self.assertRaisesRegex(ValueError, "Resolved correct critical claim must be answered"):
            reconcile("inconsistent-answered", path)
        for item in resolution["resolutions"]:
            item["value"] = item["field"] != "correct"
        write(path, resolution)
        with self.assertRaisesRegex(ValueError, "Resolved whole-answer correctness contradicts"):
            reconcile("inconsistent-whole", path)
        for item in resolution["resolutions"]:
            item["value"] = False
        write(path, resolution)
        self.assertEqual(reconcile("valid-resolution", path)["status"], "reconciled")


if __name__ == "__main__":
    unittest.main()
