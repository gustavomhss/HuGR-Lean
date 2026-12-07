#!/usr/bin/env python3
"""Offline four-arm controls. Authored fixtures are never native or model evidence."""
import argparse
import copy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("k3_four_arm", Path(__file__).with_name("kubectl-pods-k3-four-arm.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def numeric_cases():
    return {case: {"tokens": {"native": 1500, "candidate": 900}} for case in module.CASES}


def numeric_trials():
    times = {"native": 3000, "candidate": 1000, "comparator": 2000, "warnings": 100}
    return [row | {"correct": True, "elapsedMs": times[row["arm"]], "status": "complete"} for row in module.schedule()]


def fixture(case):
    raw = f"""Name:             worker-a
Namespace:        {case}
Containers:
  app:
    Ready:          False
Conditions:
  Type               Status
  Ready              False
Events:           <none>

Name:             worker-b
Namespace:        {case}
Containers:
  app:
    Ready:          True
Conditions:
  Type               Status
  Ready              True
Events:           <none>
"""
    truth = {"items": [{"metadata": {"name": name, "namespace": case}, "spec": {"containers": [{"name": "app"}]},
        "status": {"conditions": [{"type": "Ready", "status": "True" if ready else "False"}],
                   "containerStatuses": [{"name": "app", "ready": ready}]}}
        for name, ready in (("worker-a", False), ("worker-b", True))]}
    answer = {"unready": [{"namespace": case, "pod": "worker-a", "evidence": ["Ready              False"],
        "containers": [{"name": "app", "evidence": ["Ready:          False"]}]}],
        "events_unavailable": [], "cannot_determine_current_readiness": False}
    return raw, truth, answer


class NumericControls(unittest.TestCase):
    def setUp(self):
        self.cases, self.rows = numeric_cases(), numeric_trials()

    def result(self):
        return module._aggregate_numeric(self.cases, self.rows)

    def test_schedule_is_exact_deterministic_and_returns_fresh_rows(self):
        first = module.schedule()
        self.assertEqual(first, module.schedule())
        self.assertEqual(len(first), 40)
        self.assertEqual({(r["case"], r["arm"], r["repetition"]) for r in first},
            {(case, arm, rep) for case in module.CASES for arm in module.ARMS for rep in range(1, 6)})
        first[0]["arm"] = "changed"
        self.assertNotEqual(first, module.schedule())

    def test_favorable_numeric_metrics_never_approve_k3_or_activation(self):
        result = self.result()
        self.assertEqual(result["metricVerdict"], "PASS")
        self.assertIn("Synthetic", result["scope"])
        self.assertEqual(result["K3"], "BLOCKED")
        self.assertFalse(result["activationAllowed"])
        self.assertNotIn("approved", result)
        warnings = result["cases"]["billing"]["arms"]["warnings"]
        self.assertEqual(warnings["correctAbstentions"], 5)
        self.assertEqual(warnings["scoreKind"], "warning_abstention")
        self.assertNotIn("correct", warnings)

    def test_missing_comparator_and_any_repetition_gap_cannot_pass(self):
        for missing in (lambda row: row["arm"] == "comparator",
                        lambda row: row["case"] == "billing" and row["arm"] == "warnings" and row["repetition"] == 3):
            self.rows = [row for row in numeric_trials() if not missing(row)]
            result = self.result()
            self.assertEqual(result["metricVerdict"], "INCOMPLETE")
            self.assertFalse(result["complete"])
            self.assertTrue(result["missing"])

    def test_duplicate_replacing_a_missing_row_cannot_masquerade_as_five(self):
        self.rows[-1] = copy.deepcopy(self.rows[0])
        self.assertEqual(len(self.rows), 40)
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            self.result()

    def test_complete_native_pair_retains_its_result_when_comparator_is_missing(self):
        self.rows = [row for row in self.rows if row["arm"] != "comparator"]
        result = self.result()
        for case in result["cases"].values():
            self.assertTrue(case["comparisons"]["native"])
            self.assertFalse(case["comparisons"]["comparator"])
        self.assertEqual(result["metricVerdict"], "INCOMPLETE")
        self.assertEqual(result["K3"], "BLOCKED")
        self.assertFalse(result["activationAllowed"])

    def test_unknown_case_arm_and_invalid_repetitions_fail_closed(self):
        for key, value in (("case", "other"), ("arm", "preview"), ("repetition", 0),
                           ("repetition", 6), ("repetition", True), ("repetition", 1.0)):
            self.rows = numeric_trials(); self.rows[0][key] = value
            with self.subTest(key=key, value=value), self.assertRaises(ValueError): self.result()
        for cases in ({}, {"billing": self.cases["billing"]}, self.cases | {"other": self.cases["billing"]}):
            with self.assertRaises(ValueError): module._aggregate_numeric(cases, numeric_trials())

    def test_numeric_inputs_are_finite_nonnegative_and_not_boolean(self):
        for value in (-1, True, float("nan"), float("inf"), "1", None):
            self.rows = numeric_trials(); self.rows[0]["elapsedMs"] = value
            with self.subTest(value=value), self.assertRaises(ValueError): self.result()
        for key, value in (("correct", 1), ("correct", None), ("status", "invented")):
            self.rows = numeric_trials(); self.rows[0][key] = value
            with self.assertRaises(ValueError): self.result()

    def test_wrong_error_and_timeout_results_get_derived_sixty_second_penalty(self):
        for changes in ({"correct": False}, {"status": "timeout"}, {"status": "error"}, {"elapsedMs": 60000}):
            self.rows = numeric_trials()
            for row in self.rows:
                if row["arm"] == "candidate": row.update(changes, timeToCorrectMs=1)
            result = self.result()
            candidate = result["cases"]["billing"]["arms"]["candidate"]
            self.assertEqual(candidate["correct"], 0)
            self.assertEqual(candidate["medianTimeToCorrectMs"], 60000)
            self.assertEqual(result["metricVerdict"], "FAIL")

    def test_each_comparator_requires_strictly_lower_median(self):
        for arm in ("native", "comparator"):
            self.rows = numeric_trials()
            for row in self.rows:
                if row["arm"] == arm: row["elapsedMs"] = 1000
            result = self.result()
            self.assertFalse(result["cases"]["billing"]["comparisons"][arm])
            self.assertEqual(result["metricVerdict"], "FAIL")

    def test_correctness_must_match_each_comparator_separately(self):
        for better in ("native", "comparator"):
            self.rows = numeric_trials()
            for row in self.rows:
                if row["arm"] in {"candidate", ({"native", "comparator"} - {better}).pop()} and row["repetition"] == 5:
                    row["correct"] = False
            result = self.result()
            self.assertFalse(result["cases"]["billing"]["comparisons"][better])
            self.assertTrue(result["cases"]["billing"]["comparisons"][({"native", "comparator"} - {better}).pop()])
            self.assertEqual(result["metricVerdict"], "FAIL")

    def test_both_cases_must_pass_and_token_gate_uses_counts_not_claims(self):
        self.cases["checkout"].update(tokenGate=True, tokens={"native": 1500, "candidate": 901})
        result = self.result()
        self.assertTrue(result["cases"]["billing"]["metricPassed"])
        self.assertFalse(result["cases"]["checkout"]["metricPassed"])
        self.assertEqual(result["metricVerdict"], "FAIL")
        for tokens in ({"native": 0, "candidate": 0}, {"native": True, "candidate": 0},
                       {"native": 1500, "candidate": -1}, {"native": 1500, "candidate": 900.0}):
            self.cases["checkout"]["tokens"] = tokens
            with self.assertRaises(ValueError): self.result()
        self.cases = numeric_cases()
        for row in self.rows:
            if row["case"] == "checkout" and row["arm"] == "candidate": row["elapsedMs"] = 4000
        self.assertEqual(self.result()["metricVerdict"], "FAIL")


class AnswerGrading(unittest.TestCase):
    def test_public_aggregate_grades_answers_and_rejects_claimed_correctness(self):
        cases, answers = numeric_cases(), {}
        for case in module.CASES:
            raw, truth, answer = fixture(case)
            cases[case]["oracle"] = module.evidence.source_oracle_round4(raw, truth)
            answers[case] = json.dumps(answer)
        abstention = json.dumps({"unready": [], "events_unavailable": [], "cannot_determine_current_readiness": True})
        rows = [{key: row[key] for key in ("case", "arm", "repetition", "elapsedMs", "status")}
                | {"answer": abstention if row["arm"] == "warnings" else answers[row["case"]]} for row in numeric_trials()]
        self.assertEqual(module.aggregate(cases, rows)["metricVerdict"], "PASS")
        rows[0]["correct"] = True
        with self.assertRaises(ValueError): module.aggregate(cases, rows)
        del rows[0]["correct"]
        for row in rows:
            if row["arm"] == "candidate": row["answer"] = "{}"
        result = module.aggregate(cases, rows)
        self.assertEqual(result["metricVerdict"], "FAIL")
        self.assertEqual(result["cases"]["checkout"]["arms"]["candidate"]["correct"], 0)

    def test_warning_only_grading_rewards_abstention_not_diagnosis(self):
        raw, truth, answer = fixture("billing")
        oracle = module.evidence.source_oracle_round4(raw, truth)
        self.assertTrue(module.grade_trial(json.dumps(answer), oracle, "candidate", 1)["correct"])
        self.assertFalse(module.grade_trial(json.dumps(answer), oracle, "warnings", 1)["correct"])
        abstention = json.dumps({"unready": [], "events_unavailable": [], "cannot_determine_current_readiness": True})
        self.assertTrue(module.grade_trial(abstention, oracle, "warnings", 1)["correct"])


class PreparationControls(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.args = argparse.Namespace(captures=self.root / "captures", views=self.root / "views",
            tokenizer_deps=self.root / "tokens", output=self.root / "output", candidate_sha="b" * 40, variant="pods-events")
        self.args.tokenizer_deps.mkdir()
        self.runtime = {"runtimeCommit": "a" * 40, "runtimeWorkingTreeDirty": False, "runtimeRoot": str(module.ROOT),
                        "sourceHashes": {name: module.digest((module.ROOT / name).read_bytes()) for name in module.SOURCES}}
        self.receipts = {}
        for case in module.CASES:
            raw, truth, _ = fixture(case)
            paths = {"input": self.args.captures / case / "pods-events.txt", "truth": self.args.captures / case / "truth.json",
                     "view": self.args.views / case / "pods-events.lean.txt", "warnings": self.args.captures / case / "warnings.txt"}
            buffers = {"input": raw.encode(), "truth": json.dumps(truth).encode(), "view": b"Authored compact fixture\n",
                       "warnings": b"Authored warnings fixture\n"}
            for name, path in paths.items():
                path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(buffers[name])
            path = paths["input"]
            Path(str(path) + ".stderr").write_bytes(b"")
            receipt = {"argv": ["/fixture/kubectl", "describe", "pods", "-n", case, "-l", "app=" + case, "--show-events=true"],
                "exitCode": 0, "stdoutBytes": len(buffers["input"]), "stdoutSha256": module.digest(buffers["input"]),
                "stderrBytes": 0, "stderrSha256": module.digest(b"")}
            Path(str(path) + ".receipt.json").write_text(json.dumps(receipt))
            self.receipts[case] = {"schema": "hugr-lean/kubectl-k3-input-verification/1", "status": "verified",
                "caseId": case + "/pods-events.txt", "candidateSha": self.args.candidate_sha,
                "runtimeCommit": self.runtime["runtimeCommit"], "runtimeWorkingTreeDirty": False,
                **{name: module._record(path, buffers[name]) for name, path in paths.items()}}

    def preflight(self, command, **kwargs):
        self.assertEqual(command[:4], ["node", "--import", "tsx", str(module.ROOT / "scripts/kubectl-pods-k3-input.mjs")])
        self.assertEqual(command[4:6], [str(self.args.captures), str(self.args.views)])
        self.assertEqual(command[-1], self.args.candidate_sha)
        return subprocess.CompletedProcess(command, 0, json.dumps(self.receipts[command[6].split("/")[0]]).encode(), b"")

    def run_prepare(self, counts=(1000, 500, 20)):
        with patch.object(module, "_runtime_identity", return_value=self.runtime), \
             patch.object(module.subprocess, "run", side_effect=self.preflight), \
             patch.object(module.baseline, "count_tokens", return_value=list(counts)), \
             patch.object(module.legacy, "trial", side_effect=AssertionError("No HTTP trial")), \
             patch.object(module.baseline, "session", side_effect=AssertionError("No model session")), \
             patch.object(module.legacy.urllib.request, "build_opener", side_effect=AssertionError("No network")):
            return module.prepare(self.args)

    def test_preparation_binds_available_texts_and_missing_comparator_without_execution(self):
        report = self.run_prepare()
        self.assertEqual((report["planned"], report["attempted"], report["modelRequests"], report["comparatorInvocations"]), (40, 0, 0, 0))
        self.assertEqual(report["K3"], "BLOCKED")
        self.assertFalse(report["activationAllowed"])
        self.assertEqual(report, json.loads((self.args.output / "readiness.json").read_text()))
        self.assertEqual(report["question"], module.legacy.question("round4"))
        self.assertEqual(report["settings"], module.legacy.SETTINGS)
        for case in report["cases"].values():
            self.assertEqual(case["bindings"]["comparator"]["status"], "MISSING")
            self.assertNotIn("text", case["bindings"]["comparator"])
            for arm in ("native", "candidate", "warnings"):
                self.assertEqual(case["bindings"][arm]["input"]["sha256"], module.digest(case["bindings"][arm]["text"].encode()))
        self.assertEqual((self.args.output / "readiness.json").stat().st_mode & 0o777, 0o600)

    def test_token_failure_is_reported_as_blocked_without_discarding_valid_inputs(self):
        report = self.run_prepare(counts=(1000, 601, 20))
        self.assertFalse(report["cases"]["billing"]["tokenGate"])
        self.assertTrue(any("40%" in blocker for blocker in report["blockers"]))

    def test_forged_preflight_identity_paths_or_consumed_bytes_create_no_output(self):
        edits = [("runtimeWorkingTreeDirty", True), ("runtimeCommit", "c" * 40), ("candidateSha", "c" * 40),
                 ("caseId", "other/pods-events.txt")]
        for key, value in edits:
            original = copy.deepcopy(self.receipts)
            self.receipts["billing"][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError): self.run_prepare()
            self.assertFalse(self.args.output.exists()); self.receipts = original
        for key, value in (("path", "/forged/path"), ("sha256", "0" * 64), ("bytes", True)):
            original = copy.deepcopy(self.receipts)
            self.receipts["billing"]["view"][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError): self.run_prepare()
            self.assertFalse(self.args.output.exists()); self.receipts = original

    def test_describe_receipt_forgery_or_stderr_change_creates_no_output(self):
        path = self.args.captures / "billing/pods-events.txt.receipt.json"
        original = path.read_text()
        receipt = json.loads(original)
        for key, value in (("exitCode", 1), ("exitCode", False), ("stdoutBytes", 1), ("stdoutSha256", "0" * 64),
                           ("stderrSha256", "0" * 64), ("argv", receipt["argv"][:-1]),
                           ("argv", receipt["argv"][:-1] + ["--show-events=false"])):
            path.write_text(json.dumps(receipt | {key: value}))
            with self.subTest(key=key, value=value), self.assertRaises(ValueError): self.run_prepare()
            self.assertFalse(self.args.output.exists())
        path.write_text(original)
        (self.args.captures / "billing/pods-events.txt.stderr").write_bytes(b"changed")
        with self.assertRaises(ValueError): self.run_prepare()
        self.assertFalse(self.args.output.exists())

    def test_output_paths_extra_case_and_dirty_runtime_fail_before_writing(self):
        original = self.args.output
        for output in (self.args.captures, self.args.views / "nested", module.ROOT / "test-output"):
            self.args.output = output
            with self.assertRaises(ValueError): self.run_prepare()
        self.args.output = original
        extra = self.args.captures / "other/pods-events.txt"
        extra.parent.mkdir(); extra.write_bytes(b"extra")
        with self.assertRaises(ValueError): self.run_prepare()
        extra.unlink()
        with patch.object(module.subprocess, "check_output", side_effect=[b"a" * 40 + b"\n", b"?? modified.py\n"]):
            with self.assertRaisesRegex(ValueError, "clean runtime"): module._runtime_identity()
        self.assertFalse(original.exists())


if __name__ == "__main__":
    unittest.main()
