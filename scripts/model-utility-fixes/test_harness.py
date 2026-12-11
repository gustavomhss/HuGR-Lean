#!/usr/bin/env python3
"""Focused offline harness guards. All provider responses below are explicit toy fixtures."""
import argparse
from copy import deepcopy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def local(name):
    spec = importlib.util.spec_from_file_location("test_fixes_" + name, Path(__file__).with_name(name + ".py"))
    module = importlib.util.module_from_spec(spec)
    previous = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = previous
    return module


run, audit = local("run"), local("reconcile")
AUDIT_ROOT = None


class HarnessTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.runner = run.delegate(AUDIT_ROOT)
        cls.reader = run.delegate(AUDIT_ROOT, "reconcile-provider.py")

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.case = {"id": "probe", "question": 'Return exactly {"answer":string}.',
                     "native": "Observation with no answer key.", "lean": "Observation with no answer key.",
                     "expected": {"answer": "ORACLE_ONLY_CANARY_618"}}
        self.plan = {"model": run.MODEL, "inferenceConfigVersion": run.PROFILE, "maximumCallsPerTask": 3}

    def make_task(self, arm="native", generation="test-generation-1"):
        """Hand-calculated 5 input + 7 output = 12; reasoning 3/cache 2 are subsets."""
        observed = []
        def fake_request(area, body, secret, state, plan):
            observed.append(deepcopy(body))
            area.mkdir(parents=True)
            response = {"id": generation, "model": run.MODEL, "provider": "Meta", "choices": [{"finish_reason": "stop",
                "message": {"role": "assistant", "content": json.dumps(self.case["expected"])}}],
                "usage": {"prompt_tokens": 5, "completion_tokens": 7, "total_tokens": 12, "cost": 0,
                          "completion_tokens_details": {"reasoning_tokens": 3}, "prompt_tokens_details": {"cached_tokens": 2}}}
            run.save(area / "request.json", body); run.save(area / "response.json", response)
            receipt = {"httpStatus": 200, "errorType": None, "elapsedSeconds": 0.25,
                "requestSha256": run.sha((area / "request.json").read_bytes()),
                "responseSha256": run.sha((area / "response.json").read_bytes()),
                "providerUsage": self.runner.usage_of(response), "generationId": generation,
                "model": run.MODEL, "provider": "Meta", "status": "received"}
            run.save(area / "receipt.json", receipt)
            return response, receipt
        args = SimpleNamespace(output=self.root, package=self.root / "package", cases=self.root / "cases.json")
        with patch.object(self.runner, "request", side_effect=fake_request):
            self.runner.run_task(self.case, arm, 1, args, "never-sent-offline-secret", {}, self.plan)
        area = self.root / "tasks" / "probe" / ("r1-" + arm) / "call-1"
        return area, observed

    def call(self, area, arm="native"):
        return self.reader.reconcile_call(area, self.case, arm, 1, 1, self.plan)

    def rewrite(self, area, name, value):
        run.save(area / (name + ".json"), value)
        receipt = run.read(area / "receipt.json")
        receipt[name + "Sha256"] = run.sha((area / (name + ".json")).read_bytes())
        run.save(area / "receipt.json", receipt)

    def test_no_oracle_or_secret_in_runtime_request(self):
        area, bodies = self.make_task()
        payload = json.dumps(bodies)
        self.assertNotIn("ORACLE_ONLY_CANARY_618", payload)
        self.assertNotIn("never-sent-offline-secret", payload)
        self.assertEqual(bodies[0]["messages"][0]["content"], self.runner.SYSTEM)
        self.assertEqual(bodies[0]["messages"][1]["content"], self.case["question"] + "\n\nBEGIN OBSERVATION\n" + self.case["native"] + "\nEND OBSERVATION")
        self.assertNotIn("seed", bodies[0]); self.assertNotIn("reasoning", bodies[0])
        self.assertEqual(self.call(area)["errors"], [])

    def test_pinned_hash_rejected_before_import(self):
        file = self.root / "poison.py"
        file.write_text("raise AssertionError('module must never be imported')\n")
        with self.assertRaisesRegex(ValueError, "pinned module hash mismatch"):
            run.checked_module(file, "0" * 64)

    def test_configuration_change_detected_even_with_matching_receipt_hash(self):
        area, _ = self.make_task()
        request = run.read(area / "request.json")
        request["reasoning"] = {"enabled": False}
        self.rewrite(area, "request", request)
        self.assertIn("reasoning_must_be_omitted_for_declared_profile", self.call(area)["errors"])

    def test_nonzero_cost_is_failure_and_known_usage_is_retained(self):
        area, _ = self.make_task()
        response = run.read(area / "response.json")
        response["usage"]["cost"] = 0.01
        self.rewrite(area, "response", response)
        row = self.call(area)
        self.assertIn("reported_cost_nonzero_or_unknown", row["errors"])
        self.assertEqual(self.reader.totals([row]), {"input": 5, "output": 7, "total": 12})

    def test_duplicate_generation_counts_once_and_subcounts_are_not_added(self):
        left, _ = self.make_task("native")
        right, _ = self.make_task("lean")
        rows = [self.call(left), self.call(right, "lean")]
        seen = audit.deduplicate(rows)
        self.assertEqual(len(seen), 1)
        self.assertTrue(all("duplicate_generation_id" in row["errors"] for row in rows))
        self.assertEqual(self.reader.totals(rows), {"input": 5, "output": 7, "total": 12})
        self.assertEqual(rows[0]["usage"]["reasoning"], 3)
        self.assertEqual(rows[0]["usage"]["cachedInput"], 2)

    def test_failed_attempt_usage_remains_unknown(self):
        area, _ = self.make_task()
        self.rewrite(area, "response", {"error": {"code": 503, "message": "offline toy unavailable"}})
        receipt = run.read(area / "receipt.json")
        receipt.update(httpStatus=503, providerUsage=None, generationId=None, model=None, provider=None)
        run.save(area / "receipt.json", receipt)
        row = self.call(area)
        self.assertIsNone(row["usage"]["total"])
        self.assertFalse(row["usage"]["complete"])
        self.assertEqual(sum(not c["usage"]["complete"] for c in [row]), 1)

    def test_find_uses_only_model_literal_and_never_oracle(self):
        class RestrictedCase(dict):
            def __getitem__(self, key):
                if key != "recovery":
                    raise AssertionError("recall must not inspect task/oracle")
                return super().__getitem__(key)
            def get(self, key, default=None):
                if key != "recovery":
                    raise AssertionError("recall must not inspect task/oracle")
                return super().get(key, default)
        case = RestrictedCase(recovery={"rawId": "a" * 32, "directory": "recovery/summarize-read-recall"})
        term = "--literal $(not-a-shell) [x]"
        tool = {"id": "tool-id", "function": {"name": "recall", "arguments": json.dumps({"id": "a" * 32, "find": term})}}
        result = {"status": "no_match", "totalLines": 1, "matchedLines": 0, "returnedMatchedLines": 0,
                  "contextLines": 2, "ranges": [], "truncated": False, "limit": "none"}
        stdout = json.dumps(result, separators=(",", ":")).encode()
        def fake_cli(command, **kwargs):
            self.assertEqual(command[-2:], ["--find", term])
            self.assertNotIn("shell", kwargs)
            return subprocess.CompletedProcess(command, 0, stdout, b"")
        with patch.object(run.subprocess, "run", side_effect=fake_cli):
            message = run.recover(case, tool, SimpleNamespace(package=self.root / "package", cases=self.root / "cases.json"), self.root)
        self.assertEqual(message["content"].encode(), stdout)
        self.assertEqual((self.root / "stdout.bin").read_bytes(), stdout)
        self.assertEqual((self.root / "stderr.bin").read_bytes(), b"")

    def test_mutually_exclusive_or_invalid_find_cannot_execute_cli(self):
        case = {"recovery": {"rawId": "a" * 32}}
        for options in ({"lines": "", "find": "x"}, {"find": ""}, {"find": "line\nbreak"}, {"find": "é" * 129}, {"lines": "5-1"}):
            tool = {"function": {"name": "recall", "arguments": json.dumps({"id": "a" * 32, **options})}}
            with self.assertRaises(ValueError):
                run.recall_params(case, tool)

    def test_find_reconciliation_requires_exact_physical_line_text(self):
        original = "head\r\nneedle α\r\nend"
        result = {"status": "complete", "totalLines": 3, "matchedLines": 1, "returnedMatchedLines": 1, "contextLines": 2,
                  "ranges": [{"startLine": 1, "endLine": 3, "text": original}], "truncated": False, "limit": "none"}
        audit.verify_find(json.dumps(result), original, "needle")
        result["ranges"][0]["text"] = original.replace("\r", "")
        with self.assertRaisesRegex(ValueError, "text does not equal"):
            audit.verify_find(json.dumps(result), original, "needle")

    def test_find_cannot_claim_complete_without_context_or_no_match_with_ranges(self):
        original = "before\nneedle\nafter\n"
        result = {"status": "complete", "totalLines": 3, "matchedLines": 1, "returnedMatchedLines": 1, "contextLines": 2,
                  "ranges": [{"startLine": 2, "endLine": 2, "text": "needle\n"}], "truncated": False, "limit": "none"}
        with self.assertRaisesRegex(ValueError, "context window"):
            audit.verify_find(json.dumps(result), original, "needle")
        result.update(status="no_match", matchedLines=0, returnedMatchedLines=0)
        with self.assertRaisesRegex(ValueError, "no-match"):
            audit.verify_find(json.dumps(result), original, "missing")

    def test_full_recall_reconciliation_does_not_normalize_crlf(self):
        original = "first\r\nsecond\r\n"
        case = {"recovery": {"rawId": "a" * 32, "directory": "recovery/summarize-read-recall", "original": original}}
        params = {"id": "a" * 32}
        call = {"id": "tool1", "function": {"name": "recall", "arguments": json.dumps(params)}}
        runtime = {"packageDirectory": str(self.root / "package"), "casesDirectory": str(self.root)}
        run.save(self.root / "request.json", {"tools": [run.TOOL], "tool_choice": "auto"})
        run.save(self.root / "response.json", {"choices": [{"message": {"tool_calls": [call]}}]})
        tool = self.root / "tool-0"; tool.mkdir()
        for file in ("stdout.bin", "tool-result.txt"):
            (tool / file).write_bytes(original.encode())
        (tool / "stderr.bin").write_bytes(b"")
        run.save(tool / "tool-receipt.json", {"executed": True, "exitCode": 0, "lines": None, "find": None,
            "command": run.recall_command(params, self.root / "package", self.root, case["recovery"]["directory"]),
            "stdoutSha256": run.sha(original), "stderrSha256": run.sha(b""), "bytes": len(original.encode()), "stderrBytes": 0})
        row = {"path": str(self.root), "errors": [], "limitations": []}
        audit.extra_call_checks(row, case, runtime)
        self.assertEqual(row["errors"], [])

    def test_integrity_gate_includes_task_and_call_errors_but_not_model_failure(self):
        summary = {"errors": [], "callErrorCount": 0, "taskErrorCount": 0,
                   "statusCounts": {"FAIL de qualidade": 1, "FAIL econômico": 2}}
        self.assertEqual(audit.report_exit_code(summary), 0)
        for key in ("errors", "callErrorCount", "taskErrorCount"):
            changed = {**summary, key: ["conversation_continuation_mismatch"] if key == "errors" else 1}
            self.assertEqual(audit.report_exit_code(changed), 1)

    def test_identity_containment_does_not_fake_economic_pass(self):
        rows = [{"valid": True, "bothCorrect": True, "qualityRegression": False,
                 "delta": {"total": {"difference": n}}} for n in (1, 2, 3)]
        case = {"id": "native-curl-json-lexemes", "native": "same", "lean": "same"}
        result = audit.classify(case, rows, self.reader)
        self.assertEqual(result["status"], "PASS contenção por identidade")
        self.assertEqual(result["economicGate"], "not_applicable_identity")
        self.assertEqual(self.reader.case_status(rows), "FAIL econômico")

    def test_schedule_and_budget_are_frozen(self):
        plan = {**run.SETTINGS, "cases": 11, "caseIds": run.IDS, "scheduledTasks": run.schedule()}
        run.validate_settings(plan)
        self.assertEqual(len(plan["scheduledTasks"]), 66)
        self.assertEqual([plan["scheduledTasks"][i]["case"] for i in (0, 22, 44)],
                         ["structured-events", "structured-table", "summarize-shell-recall"])
        plan["maximumRequests"] += 1
        with self.assertRaisesRegex(ValueError, "maximumRequests"):
            run.validate_settings(plan)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--audit-root", required=True, type=Path)
    args, remainder = parser.parse_known_args()
    AUDIT_ROOT = args.audit_root.resolve()
    unittest.main(argv=[sys.argv[0], *remainder])
