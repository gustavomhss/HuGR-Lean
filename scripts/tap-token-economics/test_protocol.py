"""Protocol integrity probes with synthetic provider responses; never infer."""
import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import audit_inputs
import finalize
import reconcile
import run


def final(finish="stop", content="The retained candidate cannot advance."):
    return {"choices": [{"finish_reason": finish, "message": {"role": "assistant", "content": content}}]}


class FakeProvider:
    def __init__(self, responses, blocked=False):
        self.responses, self.blocked = responses, blocked
        self.transport = run.load_transport(Path(__file__).parent / "transport-248.py")

    def usage_of(self, response):
        return self.transport.usage_of(response)

    def request(self, area, body, secret, state, plan):
        area.mkdir(parents=True)
        state["requests"] += 1
        state["lastRequest"] = time.monotonic()
        data = copy.deepcopy(self.responses.pop(0))
        data.update(id="fake-" + str(state["requests"]), model=run.MODEL, provider="Meta",
            usage={"prompt_tokens": 100, "completion_tokens": 20, "total_tokens": 120, "cost": 0,
                   "prompt_tokens_details": {"cached_tokens": 50}, "completion_tokens_details": {"reasoning_tokens": 10}})
        request_bytes, response_bytes = run.compact(body).encode(), run.compact(data).encode()
        (area / "request.json").write_bytes(request_bytes)
        (area / "response.json").write_bytes(response_bytes)
        receipt = {"status": "received", "httpStatus": 503 if self.blocked else 200, "errorType": None,
            "requestSha256": run.sha(request_bytes), "responseSha256": run.sha(response_bytes),
            "generationId": data["id"], "model": run.MODEL, "provider": "Meta", "elapsedSeconds": 0,
            "providerUsage": self.usage_of(data)}
        run.save(area / "receipt.json", receipt)
        state["knownTotalTokens"] += 120
        if self.blocked:
            raise RuntimeError("provider_blocked_or_request_incomplete")
        return data, receipt


class ProtocolTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.case = {"id": "tap-mixed-triage", "context": "Retained run.", "question": "Can it advance?",
            "original": "line1\nline2\n", "published": "short", "candidate": "line1\nline2\n",
            "recovery": {"rawId": "a" * 32, "directory": "recovery/tap-mixed-triage"}}
        self.slot = {"case": self.case["id"], "arm": "candidate", "repetition": 1}
        self.plan = run.POLICY
        self.args = SimpleNamespace(output=self.root / "execution", cases=self.root / "prepared/cases.json",
                                    published=self.root, candidate=self.root)
        self.state = {"requests": 0, "knownTotalTokens": 0, "lastRequest": 0, "started": time.monotonic(), "ids": set()}

    def tearDown(self):
        self.temp.cleanup()

    def run_task(self, responses, blocked=False):
        return run.run_task(self.case, self.slot, self.args, "synthetic-unused", self.state, self.plan, FakeProvider(responses, blocked))

    def test_rotation_and_identical_identity_prompts(self):
        schedule = run.schedule(["tap-mixed-triage"])
        self.assertEqual([row["arm"] for row in schedule], ["original", "published", "candidate", "published", "candidate", "original", "candidate", "original", "published"])
        self.assertEqual(run.compose_message(self.case, "original"), run.compose_message(self.case, "candidate"))

    def test_first_wrong_final_never_gets_feedback_or_retry(self):
        result = self.run_task([final(content="Incorrect on purpose."), final()])
        self.assertEqual(result["status"], "answered")
        self.assertEqual(result["answerRetries"], 0)
        self.assertEqual(self.state["requests"], 1)
        self.assertEqual(result["knownUsage"], {"input": 100, "output": 20, "total": 120})

    def test_truncated_and_empty_finals_stop(self):
        result = self.run_task([final("length", "partial"), final()])
        self.assertEqual(result["status"], "answer_truncated")
        self.assertEqual(self.state["requests"], 1)

    def test_provider_block_retains_known_attempt_and_does_not_retry(self):
        with self.assertRaises(RuntimeError):
            self.run_task([final(), final()], blocked=True)
        task = run.read(self.args.output / "tasks/tap-mixed-triage/r1-candidate/task.json")
        self.assertEqual(task["status"], "blocked")
        self.assertEqual(task["knownUsage"]["total"], 120)
        self.assertEqual(self.state["requests"], 1)

    def test_fanout_limit_is_retained_without_final(self):
        response = {"choices": [{"finish_reason": "tool_calls", "message": {"role": "assistant", "content": None,
            "tool_calls": [{"id": str(i), "type": "function", "function": {"name": "recall", "arguments": "{}"}} for i in range(9)]}}]}
        result = self.run_task([response, final()])
        self.assertEqual(result["status"], "task_limit_fanout")
        self.assertEqual(result["requestedRecalls"], 9)
        self.assertEqual(result["recalls"], 0)
        self.assertEqual(self.state["requests"], 1)

    def test_receipt_and_conversation_mutations_are_detected(self):
        self.run_task([final()])
        area = self.args.output / "tasks/tap-mixed-triage/r1-candidate"
        audit = reconcile.Audit(self.root / "prepared", self.args.output)
        result = reconcile.read_task(area, self.slot, self.case, self.plan, {"tool": run.TOOL}, audit)
        self.assertFalse(audit.issues)
        request = run.read(area / "call-1/request.json")
        request["messages"][1]["content"] = "Mutated answer cue."
        changed = run.compact(request).encode()
        (area / "call-1/request.json").write_bytes(changed)
        receipt = run.read(area / "call-1/receipt.json")
        receipt["requestSha256"] = run.sha(changed)
        run.save(area / "call-1/receipt.json", receipt)
        audit = reconcile.Audit(self.root / "prepared", self.args.output)
        reconcile.read_task(area, self.slot, self.case, self.plan, {"tool": run.TOOL}, audit)
        self.assertIn("request_conversation_differs", {row["code"] for row in audit.issues})
        (area / "call-1/receipt.json").unlink()
        audit = reconcile.Audit(self.root / "prepared", self.args.output)
        reconcile.read_task(area, self.slot, self.case, self.plan, {"tool": run.TOOL}, audit)
        self.assertIn("missing_file", {row["code"] for row in audit.issues})

    def test_recovery_mutation_is_detected(self):
        original = "a\r\nb\r\nc\r\n"
        self.assertTrue(audit_inputs.exact_recovery(original.encode(), original, {}))
        self.assertFalse(audit_inputs.exact_recovery(original.replace("b", "lost").encode(), original, {}))
        self.assertTrue(audit_inputs.exact_recovery(b"b\r\nc\r", original, {"lines": "2-3"}))
        self.assertFalse(audit_inputs.exact_recovery(b"b\nc", original, {"lines": "2-3"}))
        literal = {"status": "complete", "totalLines": 3, "matchedLines": 1, "returnedMatchedLines": 1,
            "contextLines": 2, "ranges": [{"startLine": 1, "endLine": 3, "text": original}], "truncated": False, "limit": "none"}
        self.assertTrue(audit_inputs.exact_recovery(json.dumps(literal).encode(), original, {"find": "b"}))
        literal["ranges"][0]["text"] = original.replace("b", "lost")
        self.assertFalse(audit_inputs.exact_recovery(json.dumps(literal).encode(), original, {"find": "b"}))

    def test_decision_rule_cannot_turn_identity_variance_into_savings(self):
        result = finalize.decision(100, 150, 90, True, True)
        self.assertEqual(result["classification"], "regression_removed_in_this_sample")
        self.assertFalse(result["compressionSavingsClaimSupported"])
        self.assertEqual(finalize.decision(100, 150, 120, True, True)["classification"], "partial_improvement")
        self.assertEqual(finalize.decision(100, 150, 150, True, True)["classification"], "no_demonstrated_improvement")
        self.assertEqual(finalize.decision(100, 150, 90, False, True)["classification"], "inconclusive")
        self.assertFalse(finalize.decision(100, 90, 80, True, True)["historicalRegressionReproduced"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
