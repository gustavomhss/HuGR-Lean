"""Hand-computed counterexamples and damaged primary evidence; no inference."""
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("reconciler", Path(__file__).with_name("reconcile-provider.py"))
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False) + "\n")


def body(case, arm, rep, messages=None):
    return {"model": r.MODEL, "stream": False, "temperature": 0, "seed": 1729 + rep,
            "max_tokens": 4096, "reasoning": {"enabled": False, "effort": "none"},
            "provider": {"only": ["nvidia"], "order": ["nvidia"], "allow_fallbacks": False,
                         "max_price": {"prompt": 0, "completion": 0, "request": 0}},
            "messages": messages or [{"role": "system", "content": r.SYSTEM}, {"role": "user", "content":
                case["question"] + "\n\nBEGIN OBSERVATION\n" + case[arm] + "\nEND OBSERVATION"}]}


def call(area, request, generation, inp, out, content, status=200, tool_calls=None):
    area.mkdir(parents=True)
    write(area / "request.json", request)
    message = {"role": "assistant", "content": content}
    if tool_calls:
        message["tool_calls"] = tool_calls
    response = {"id": generation, "model": r.MODEL, "provider": "Nvidia", "usage":
                {"prompt_tokens": inp, "completion_tokens": out, "total_tokens": inp + out, "cost": 0,
                 "completion_tokens_details": {"reasoning_tokens": min(5, out)},
                 "prompt_tokens_details": {"cached_tokens": min(10, inp)}},
                "choices": [{"message": message, "finish_reason": "tool_calls" if tool_calls else "stop"}]}
    if status != 200:
        response["error"] = {"message": "retained failed generation"}
    write(area / "response.json", response)
    receipt = {"httpStatus": status, "errorType": None, "elapsedSeconds": 1.0,
               "requestSha256": r.sha((area / "request.json").read_bytes()),
               "responseSha256": r.sha((area / "response.json").read_bytes()),
               "generationId": generation, "model": r.MODEL, "provider": "Nvidia",
               "providerUsage": {"input": inp, "output": out, "total": inp + out}}
    write(area / "receipt.json", receipt)
    return message


class RawReconciliation(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.execution = self.root / "execution"
        self.case = {"id": "counter", "question": 'Return exactly {"answer":string}.',
                     "native": "long observation " * 10, "lean": "short", "expected": {"answer": "yes"}}
        self.cases = self.root / "input" / "cases.json"
        write(self.cases, [self.case])
        self.plan = {"casesSha256": r.sha(self.cases.read_bytes()), "repetitions": 3, "maximumCallsPerTask": 3}
        self.plan.update({"source": "624da70d48e601b9e602790db987ecf7e57284d3", "package": "hugr-lean@0.8.0",
                          "packageSha256": "e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687",
                          "harness": "frozen-observation-080-v1", "model": r.MODEL, "provider": "Nvidia",
                          "nativeActivationClaim": False, "cases": 1, "caseIds": ["counter"]})
        write(self.execution / "plan.json", self.plan)
        # Native always 80+20=100. Lean: retry 40+25 + 100+10=175;
        # then 40+70=110; then 40+60=100. Full totals native300, Lean385.
        for rep in range(1, 4):
            for arm in ("native", "lean"):
                series = [(80, 20, "yes")] if arm == "native" else (
                    [(40, 25, "wrong"), (100, 10, "yes")] if rep == 1 else [(40, 70 if rep == 2 else 60, "yes")])
                area = self.execution / "tasks" / "counter" / f"r{rep}-{arm}"
                messages = None
                for num, (inp, out, value) in enumerate(series, 1):
                    req = body(self.case, arm, rep, messages)
                    answer = json.dumps({"answer": value})
                    message = call(area / f"call-{num}", req, f"gen-{rep}-{arm}-{num}", inp, out, answer)
                    (area / f"call-{num}" / "answer.txt").write_text(answer)
                    write(area / f"call-{num}" / "grade.json", r.grade(answer, self.case["expected"]))
                    messages = req["messages"] + [message, {"role": "user", "content": r.RETRY}]
                known = {"input": sum(x[0] for x in series), "output": sum(x[1] for x in series)}
                known["total"] = known["input"] + known["output"]
                write(area / "task.json", {"case": "counter", "arm": arm, "repetition": rep,
                      "status": "correct", "correct": True, "knownUsage": known, "recalls": 0,
                      "answerRetries": len(series) - 1, "elapsedSeconds": 4.0,
                      "observationSha256": r.sha(self.case[arm])})

    def tearDown(self):
        self.tmp.cleanup()

    def run_reconcile(self):
        return r.reconcile(self.cases, self.execution, self.root / "result")

    def test_hand_calculated_retry_and_subcounts(self):
        summary = self.run_reconcile()
        self.assertEqual(summary["knownUsage"], {"input": 460, "output": 225, "total": 685})
        self.assertEqual(summary["statusCounts"], {"FAIL econômico": 1})
        pairs = json.loads((self.root / "result/pairs.json").read_text())
        self.assertEqual(pairs[0]["delta"]["total"]["difference"], 75)
        self.assertTrue(pairs[0]["firstInputDownTotalUp"])
        self.assertFalse(pairs[0]["cumulativeInputDownTotalUp"])
        self.assertTrue(pairs[1]["cumulativeInputDownTotalUp"])
        self.assertTrue(pairs[0]["observationBytesDownTotalUp"])
        tasks = json.loads((self.root / "result/tasks.json").read_text())
        lean = next(t for t in tasks if t["arm"] == "lean" and t["repetition"] == 1)
        self.assertFalse(lean["initialCorrect"])
        self.assertTrue(lean["correct"])
        self.assertEqual(lean["answerRetries"], 1)

    def test_failed_known_unknown_and_unplanned_attempts_are_retained(self):
        area = self.execution / "tasks/counter/r4-native/call-1"
        call(area, body(self.case, "native", 4), "failed-known", 7, 3, "", status=500)
        unknown = self.execution / "tasks/counter/r4-lean/call-1"
        unknown.mkdir(parents=True)
        write(unknown / "request.json", body(self.case, "lean", 4))
        (unknown / "response.json").write_bytes(b"")
        write(unknown / "receipt.json", {"status": "started", "requestSha256": r.sha((unknown / "request.json").read_bytes())})
        summary = self.run_reconcile()
        self.assertEqual(summary["knownUsage"]["total"], 695)
        self.assertEqual(summary["knownUsageFromFailedCalls"]["total"], 10)
        self.assertEqual(summary["unknownUsageAttempts"], 1)
        self.assertEqual(summary["statusCounts"], {"BLOQUEADO/PARCIAL": 1})

    def test_duplicate_generation_is_counted_once_and_invalidates_trace(self):
        source = self.execution / "tasks/counter/r1-native/call-1"
        dest = self.execution / "tasks/counter/r4-native/call-1"
        shutil.copytree(source, dest)
        summary = self.run_reconcile()
        self.assertEqual(summary["knownUsage"]["total"], 685)
        self.assertEqual(summary["duplicateGenerationAttempts"], 1)
        self.assertEqual(summary["statusCounts"], {"BLOQUEADO/PARCIAL": 1})

    def test_strict_grade_types_and_duplicate_keys(self):
        self.assertFalse(r.grade('{"ok":1}', {"ok": True})["correct"])
        self.assertFalse(r.grade('{"x":1,"x":1}', {"x": 1})["correct"])
        self.assertFalse(r.grade('{"x":1.0}', {"x": 1})["correct"])
        self.assertTrue(r.grade('```json\n{"a":[false,null,0]}\n```', {"a": [False, None, 0]})["correct"])

    def test_recall_stdout_hash_is_checked(self):
        case = dict(self.case, recovery={"rawId": "abc"})
        area = self.root / "tool-case/call-1"
        tool = {"id": "tool-1", "type": "function", "function": {"name": "recall", "arguments": '{"id":"abc"}'}}
        call(area, body(case, "lean", 1), "recall-generation", 30, 10, None, tool_calls=[tool])
        tool_dir = area / "tool-0"; tool_dir.mkdir()
        raw = b"raw original\n"; (tool_dir / "tool-result.txt").write_bytes(raw)
        write(tool_dir / "tool-receipt.json", {"exitCode": 0, "stdoutSha256": r.sha(raw), "bytes": len(raw),
              "command": ["node", "/package/dist/cli/index.js", "recall", "abc", "--directory", "/store"]})
        good = r.reconcile_call(area, case, "lean", 1, 1)
        self.assertFalse(good["errors"])
        (tool_dir / "tool-result.txt").write_bytes(b"modified\n")
        bad = r.reconcile_call(area, case, "lean", 1, 1)
        self.assertIn("tool_stdout_hash_or_length_mismatch", bad["errors"])

    def test_rejected_model_recall_is_not_evidence_corruption(self):
        case = dict(self.case, recovery={"rawId": "abc"})
        area = self.root / "rejected-tool/call-1"
        tool = {"id": "tool-1", "type": "function", "function": {"name": "recall", "arguments": '{"id":"wrong"}'}}
        call(area, body(case, "lean", 1), "rejected-recall", 30, 10, None, tool_calls=[tool])
        tool_dir = area / "tool-0"; tool_dir.mkdir()
        text = "Recovery unavailable: receipt or line range was not supplied by this observation."
        (tool_dir / "tool-result.txt").write_text(text)
        write(tool_dir / "tool-receipt.json", {"error": "invalid_or_unavailable_recall"})
        row = r.reconcile_call(area, case, "lean", 1, 1)
        self.assertFalse(row["errors"])
        self.assertIn("model_recall_request_rejected_by_harness", row["limitations"])
        self.assertEqual(row["_continuation"][-1]["content"], text)

    def test_predeclared_case_decisions(self):
        def pairs(deltas):
            return [{"valid": True, "qualityRegression": False, "bothCorrect": True,
                     "delta": {"total": {"difference": d}}} for d in deltas]
        self.assertEqual(r.case_status(pairs([-2, -3, -1])), "PASS delimitado")
        self.assertEqual(r.case_status(pairs([-2, 1, -1])), "INCONCLUSIVO")
        self.assertEqual(r.case_status(pairs([0, 0, 1])), "FAIL econômico")
        self.assertEqual(r.case_status(pairs([-1])), "BLOQUEADO/PARCIAL")
        regression = pairs([-1]); regression[0]["qualityRegression"] = True
        self.assertEqual(r.case_status(regression), "FAIL de qualidade")

    def test_merge_disjoint_executions_preserves_all_costs(self):
        continued = self.root / "continuation"
        write(continued / "plan.json", self.plan)
        for rep in (2, 3):
            for arm in ("native", "lean"):
                target = continued / "tasks/counter" / f"r{rep}-{arm}"
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(self.execution / "tasks/counter" / f"r{rep}-{arm}", target)
        summary = r.reconcile(self.cases, [self.execution, continued], self.root / "result")
        self.assertEqual(summary["knownUsage"]["total"], 685)
        self.assertEqual(summary["validPairs"], 3)
        self.assertEqual(summary["statusCounts"], {"FAIL econômico": 1})
        self.assertEqual(len(summary["executions"]), 2)

    def test_duplicate_task_is_not_silently_replaced_by_another_execution(self):
        continued = self.root / "continuation"
        write(continued / "plan.json", self.plan)
        target = continued / "tasks/counter/r1-native"
        shutil.copytree(self.execution / "tasks/counter/r1-native", target)
        response_path = target / "call-1/response.json"
        response = json.loads(response_path.read_text()); response["id"] = "another-real-generation"
        write(response_path, response)
        receipt_path = target / "call-1/receipt.json"
        receipt = json.loads(receipt_path.read_text()); receipt["generationId"] = response["id"]
        receipt["responseSha256"] = r.sha(response_path.read_bytes()); write(receipt_path, receipt)
        summary = r.reconcile(self.cases, [self.execution, continued], self.root / "result")
        self.assertEqual(summary["knownUsage"]["total"], 785)
        self.assertEqual(summary["statusCounts"], {"BLOQUEADO/PARCIAL": 1})
        self.assertTrue(any(e.startswith("duplicate_task_identity") for e in summary["errors"]))

    def test_frozen_harness_hash_is_required_and_detects_tampering(self):
        launcher, harness = self.root / "continue.py", self.root / "run.py"
        launcher.write_text("# never execute this launcher\n")
        harness.write_text("# never execute this harness\n")
        self.plan.update(executorSha256=r.sha(launcher.read_bytes()), frozenHarnessSha256=r.sha(harness.read_bytes()))
        write(self.execution / "plan.json", self.plan)
        missing = r.reconcile(self.cases, self.execution, self.root / "result", [launcher])
        self.assertTrue(any(e.startswith("frozen_executor_hash_mismatch") for e in missing["errors"]))
        complete = r.reconcile(self.cases, self.execution, self.root / "result", [launcher, harness])
        self.assertFalse(complete["errors"])
        harness.write_text("# altered harness must not inherit approval\n")
        altered = r.reconcile(self.cases, self.execution, self.root / "result", [launcher, harness])
        self.assertTrue(any(e.startswith("frozen_executor_hash_mismatch") for e in altered["errors"]))

    def test_continuation_overview_counters_do_not_double_count_prior_usage(self):
        self.plan.update(priorRequests=23, priorKnownTokens=8833, priorUnknownUsageAttempts=1)
        write(self.execution / "plan.json", self.plan)
        overview = {"status": "completed", "requestsAttempted": 7,
                    "knownUsage": {"input": 460, "output": 225, "total": 685},
                    "knownTotalTokens": 685, "attemptsWithUnknownUsage": 0,
                    "campaignCumulativeRequests": 30, "campaignCumulativeKnownTokens": 9518,
                    "campaignCumulativeUnknownUsageAttempts": 1}
        write(self.execution / "execution.json", overview)
        summary = self.run_reconcile()
        self.assertFalse(summary["errors"])
        self.assertEqual(summary["knownUsage"]["total"], 685)
        self.assertEqual(summary["executions"][0]["counterCheckStatus"], "matched")
        overview["campaignCumulativeKnownTokens"] += 1
        write(self.execution / "execution.json", overview)
        bad = self.run_reconcile()
        self.assertTrue(any(e.endswith(":campaignCumulativeKnownTokens") for e in bad["errors"]))

    def test_meta_muse_omits_seed_and_is_a_separate_declared_cohort(self):
        model = "meta/muse-ember-1.1:free"
        self.plan.update(model=model, provider="Meta"); write(self.execution / "plan.json", self.plan)
        for area in self.execution.glob("tasks/*/*/call-*"):
            request = json.loads((area / "request.json").read_text())
            request["model"] = model; request.pop("seed")
            request["provider"].update(only=["meta"], order=["meta"])
            response = json.loads((area / "response.json").read_text())
            response.update(model=model, provider="Meta")
            write(area / "request.json", request); write(area / "response.json", response)
            receipt = json.loads((area / "receipt.json").read_text())
            receipt.update(model=model, provider="Meta", requestSha256=r.sha((area / "request.json").read_bytes()),
                           responseSha256=r.sha((area / "response.json").read_bytes()))
            write(area / "receipt.json", receipt)
        summary = self.run_reconcile()
        self.assertFalse(summary["errors"])
        self.assertEqual(summary["model"], model)
        self.assertEqual(summary["provider"], "Meta")
        self.assertEqual(summary["knownUsage"]["total"], 685)
        self.assertEqual(summary["validPairs"], 3)
        area = self.execution / "tasks/counter/r1-native/call-1"
        request = json.loads((area / "request.json").read_text()); request["seed"] = 1730
        write(area / "request.json", request)
        receipt = json.loads((area / "receipt.json").read_text())
        receipt["requestSha256"] = r.sha((area / "request.json").read_bytes()); write(area / "receipt.json", receipt)
        row = r.reconcile_call(area, self.case, "native", 1, 1, self.plan)
        self.assertIn("seed_not_supported_for_declared_model", row["errors"])

    def test_models_cannot_be_combined_into_pairs(self):
        second = self.root / "muse-execution"
        write(second / "plan.json", dict(self.plan, model="meta/muse-ember-1.1:free", provider="Meta"))
        with self.assertRaisesRegex(ValueError, "mixed model/provider cohorts"):
            r.reconcile(self.cases, [self.execution, second], self.root / "result")
        self.assertFalse((self.root / "result").exists())

    def test_cancelled_overview_preserves_completed_pairs_and_partial_task_usage(self):
        write(self.execution / "execution.json", {"status": "running"})
        before = self.run_reconcile()
        self.assertFalse(before["errors"])
        self.assertEqual(before["validPairs"], 3)
        self.assertTrue(before["limitations"])
        task_path = self.execution / "tasks/counter/r1-native/task.json"
        record = json.loads(task_path.read_text()); record.update(status="running", correct=False)
        write(task_path, record)
        after = self.run_reconcile()
        self.assertEqual(after["knownUsage"]["total"], 685)
        self.assertEqual(after["validPairs"], 2)
        self.assertEqual(after["statusCounts"], {"BLOQUEADO/PARCIAL": 1})

    def test_muse_mandatory_reasoning_omits_request_field_and_counts_reported_subset(self):
        model = "meta/muse-ember-1.1:free"
        self.plan.update(model=model, provider="Meta", inferenceConfigVersion=r.MUSE_DEFAULT_REASONING)
        write(self.execution / "plan.json", self.plan)
        for area in self.execution.glob("tasks/*/*/call-*"):
            request = json.loads((area / "request.json").read_text())
            request["model"] = model; request.pop("seed"); request.pop("reasoning")
            request["provider"].update(only=["meta"], order=["meta"])
            response = json.loads((area / "response.json").read_text())
            response.update(model=model, provider="Meta")
            write(area / "request.json", request); write(area / "response.json", response)
            receipt = json.loads((area / "receipt.json").read_text())
            receipt.update(model=model, provider="Meta", requestSha256=r.sha((area / "request.json").read_bytes()),
                           responseSha256=r.sha((area / "response.json").read_bytes()))
            write(area / "receipt.json", receipt)
        summary = self.run_reconcile()
        self.assertFalse(summary["errors"])
        self.assertEqual(summary["inferenceConfigVersion"], r.MUSE_DEFAULT_REASONING)
        self.assertEqual(summary["knownSubcounts"]["reasoning"], 35)
        self.assertEqual(summary["knownUsage"]["total"], 685)
        self.assertTrue(summary["attemptsAccountingComplete"])
        area = self.execution / "tasks/counter/r1-native/call-1"
        request = json.loads((area / "request.json").read_text())
        request["reasoning"] = {"enabled": False, "effort": "none"}; write(area / "request.json", request)
        receipt = json.loads((area / "receipt.json").read_text())
        receipt["requestSha256"] = r.sha((area / "request.json").read_bytes()); write(area / "receipt.json", receipt)
        row = r.reconcile_call(area, self.case, "native", 1, 1, self.plan)
        self.assertIn("reasoning_must_be_omitted_for_declared_profile", row["errors"])

    def test_rejected_muse_setup_and_corrected_profile_cannot_merge(self):
        self.plan.update(model="meta/muse-ember-1.1:free", provider="Meta")
        write(self.execution / "plan.json", self.plan)
        corrected = self.root / "corrected-muse"
        write(corrected / "plan.json", dict(self.plan, inferenceConfigVersion=r.MUSE_DEFAULT_REASONING))
        with self.assertRaisesRegex(ValueError, "inference profiles"):
            r.reconcile(self.cases, [self.execution, corrected], self.root / "result")
        self.assertFalse((self.root / "result").exists())


if __name__ == "__main__":
    unittest.main()
