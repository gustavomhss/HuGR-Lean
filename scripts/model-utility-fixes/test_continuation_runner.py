#!/usr/bin/env python3
"""Three offline guards for the declared continuation; no provider or CLI is called."""
import argparse
import copy
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("focused_continuation", Path(__file__).with_name("run-continuation.py"))
runner = importlib.util.module_from_spec(spec)
previous = sys.dont_write_bytecode
try:
    sys.dont_write_bytecode = True
    spec.loader.exec_module(runner)
finally:
    sys.dont_write_bytecode = previous


class ContinuationTests(unittest.TestCase):
    audit_root = None
    prior_evidence = None

    @classmethod
    def setUpClass(cls):
        cls.v1, cls.delegate = runner.load_modules(cls.audit_root)
        cases = cls.v1.read(cls.prior_evidence / "fixtures/cases.json")
        cls.case = next(case for case in cases if case["id"] == "summarize-shell-recall")
        cls.plan = cls.v1.read(cls.prior_evidence / "fixtures/plan.json")
        area = cls.prior_evidence / "execution/tasks/summarize-shell-recall/r1-lean/call-1"
        cls.original_response = cls.v1.read(area / "response.json")
        cls.original_request = cls.v1.read(area / "request.json")
        cls.original_receipt = cls.v1.read(area / "receipt.json")

    def exercise(self, response, output):
        requests, recalls = [], []
        state = {"requests": 7, "knownTotalTokens": 14230, "lastRequest": 0, "started": 0, "ids": set()}

        def request(area, body, secret, current, plan):
            # Only this unit test supplies a fabricated second answer and usage.
            requests.append(copy.deepcopy(body))
            data = copy.deepcopy(response) if len(requests) == 1 else {
                "id": "OFFLINE_TEST_ONLY_NOT_A_PROVIDER_GENERATION", "model": runner.MODEL, "provider": "Meta",
                "usage": {"prompt_tokens": 5, "completion_tokens": 7, "total_tokens": 12, "cost": 0},
                "choices": [{"finish_reason": "stop", "message": {"role": "assistant", "content": json.dumps(self.case["expected"])}}]}
            receipt = copy.deepcopy(self.original_receipt)
            receipt.update(providerUsage=self.delegate.usage_of(data), generationId=data["id"])
            current["requests"] += 1
            current["knownTotalTokens"] += receipt["providerUsage"]["total"]
            area.mkdir(parents=True)
            runner.save(area / "request.json", body)
            runner.save(area / "response.json", data)
            runner.save(area / "receipt.json", receipt)
            return data, receipt

        def recover(case, call, args, area):
            recalls.append(copy.deepcopy(call))
            return {"role": "tool", "tool_call_id": call["id"], "content": "OFFLINE_TEST_TOOL_RESULT"}

        args = SimpleNamespace(output=output)
        with patch.object(runner, "request", request), patch.object(runner, "recover", recover):
            task = runner.run_task(self.case, "lean", 1, args, "OFFLINE_TEST_NOT_A_SECRET", state, self.plan)
        return task, requests, recalls, state

    def test_static_function_has_only_the_two_declared_changes(self):
        proof = runner.task_function_proof(self.audit_root)
        self.assertNotEqual(proof["sourceTaskFunctionSha256"], proof["taskFunctionSha256"])
        self.assertIs(runner.request, self.delegate.request)
        self.assertIs(runner.grade, self.delegate.grade)
        self.assertIs(runner.recover, self.v1.recover)
        self.assertEqual(runner.SYSTEM, self.delegate.SYSTEM)
        self.assertEqual(runner.TOOL, self.v1.TOOL)

    def test_real_four_tool_response_reaches_all_recoveries(self):
        self.assertEqual(len(self.original_response["choices"][0]["message"]["tool_calls"]), 4)
        with tempfile.TemporaryDirectory(prefix="offline-continuation-four-") as temporary:
            task, requests, recalls, state = self.exercise(self.original_response, Path(temporary))
        self.assertEqual(requests[0], self.original_request)
        self.assertEqual(recalls, self.original_response["choices"][0]["message"]["tool_calls"])
        self.assertTrue(task["correct"])
        self.assertEqual(task["recalls"], 4)
        self.assertEqual(task["answerRetries"], 0)
        self.assertEqual(task["knownUsage"], {"input": 1269, "output": 690, "total": 1959})
        self.assertEqual(len(requests), 2)
        self.assertEqual(state["requests"], 9)
        self.assertEqual(state["knownTotalTokens"], 14230 + 1959)
        self.assertEqual(len([message for message in requests[1]["messages"] if message["role"] == "tool"]), 4)

    def test_nine_tools_still_stop_and_preserve_known_usage(self):
        response = copy.deepcopy(self.original_response)
        original = response["choices"][0]["message"]["tool_calls"]
        response["choices"][0]["message"]["tool_calls"] = [
            {**copy.deepcopy(original[index % 4]), "id": "OFFLINE_TOOL_" + str(index)} for index in range(9)]
        with tempfile.TemporaryDirectory(prefix="offline-continuation-nine-") as temporary:
            output = Path(temporary)
            with self.assertRaisesRegex(RuntimeError, "tool_calls_exceed_eight_per_generation"):
                self.exercise(response, output)
            task = self.v1.read(output / "tasks/summarize-shell-recall/r1-lean/task.json")
            self.assertEqual(task["knownUsage"], {"input": 1264, "output": 683, "total": 1947})
            self.assertEqual(task["recalls"], 0)
            self.assertFalse(task["completeAccounting"])
            self.assertEqual(task["status"], "tool_calls_exceed_eight_per_generation")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--audit-root", required=True, type=Path)
    parser.add_argument("--prior-evidence", required=True, type=Path)
    args, rest = parser.parse_known_args()
    ContinuationTests.audit_root = args.audit_root.resolve()
    ContinuationTests.prior_evidence = args.prior_evidence.resolve()
    unittest.main(argv=[sys.argv[0], *rest])
