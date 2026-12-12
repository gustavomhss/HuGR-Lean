#!/usr/bin/env python3
"""MIT context/test_context.py at ddf5a0a: same five offline boundary tests for v2."""
import argparse
import importlib.util
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("context_reconcile", Path(__file__).with_name("reconcile.py"))
audit = importlib.util.module_from_spec(spec)
sys.dont_write_bytecode = True
spec.loader.exec_module(audit)
run = audit.run
PROVIDER = None


class Transport:
    """Retain realistic synthetic raw response/receipt boundaries without network."""
    usage_of = staticmethod(lambda response: PROVIDER.usage_of(response))

    def __init__(self, replies):
        self.replies = iter(replies)
        self.requests = []

    def request(self, area, body, secret, state, plan):
        area.mkdir(parents=True, exist_ok=False)
        payload = run.compact(body).encode()
        (area / "request.json").write_bytes(payload)
        self.requests.append(run.decode(payload))
        message, finish = next(self.replies)
        response = {"id": f"synthetic-{len(self.requests)}", "model": run.legacy.MODEL, "provider": "Meta",
                    "choices": [{"message": message, "finish_reason": finish}],
                    "usage": {"prompt_tokens": 100, "completion_tokens": 30, "total_tokens": 130, "cost": 0,
                              "completion_tokens_details": {"reasoning_tokens": 20},
                              "prompt_tokens_details": {"cached_tokens": 5}}}
        raw = run.compact(response).encode()
        (area / "response.json").write_bytes(raw)
        receipt = {"httpStatus": 200, "errorType": None, "elapsedSeconds": 0,
                   "requestSha256": run.sha(payload), "responseSha256": run.sha(raw),
                   "providerUsage": self.usage_of(response), "generationId": response["id"],
                   "model": response["model"], "provider": "Meta", "status": "received"}
        run.save(area / "receipt.json", receipt)
        state["requests"] += 1; state["knownTotalTokens"] += 130; state["ids"].add(response["id"])
        return response, receipt


def final(text, finish="stop"):
    return {"role": "assistant", "content": text}, finish


def tool(index, **options):
    return {"type": "function", "id": f"recall-{index}", "function": {
        "name": "recall", "arguments": run.compact({"id": "a" * 32, **options})}}


class ContextTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="context-synthetic-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.args = SimpleNamespace(output=self.root / "execution", execution=self.root / "execution",
                                    package=self.root / "package", cases=self.root / "fixtures/cases.json")
        self.slot = {"case": "read-retention", "arm": "lean", "repetition": 1}
        self.plan = {**run.SETTINGS, "system": "Synthetic decision task. Answer naturally.", "executorSource": "1" * 40, "source": "1" * 40, "productSource": "1" * 40,
                     "executorSha256": "2" * 64, "casesSha256": "3" * 64, "systemSha256": "4" * 64,
                     "scheduledTasks": [self.slot]}
        self.case = {"id": "read-retention", "context": "Synthetic service configuration.", "question": "Should we continue?",
                     "native": "alpha\nbeta\ngamma\ndelta\n", "lean": "alpha\n",
                     "rubric": {"required": [{"id": "negative", "description": "Recommend stopping."}],
                                "unacceptable": [], "acceptableAlternatives": []}}
        self.runtime = run.runtime(self.plan, self.args)
        self.state = {"requests": 0, "knownTotalTokens": 0, "lastRequest": 0, "started": time.monotonic(), "ids": set()}

    def execute(self, replies):
        transport = Transport(replies)
        task = run.run_task(self.case, "lean", 1, self.args, "synthetic-unused-secret", self.state, self.plan, transport)
        run.save(self.args.output / "execution.json", {
            "status": "completed", "source": self.plan["productSource"], "executorSource": self.plan["executorSource"],
            "model": run.legacy.MODEL, "provider": "Meta", "clientHTTPRetries": 0,
            "requestsAttempted": self.state["requests"], "attemptsWithUnknownUsage": 0, "knownUsage": task["knownUsage"]})
        return task, transport

    def recount(self):
        return audit.recount(self.args, self.plan, [self.case], self.runtime, PROVIDER)

    def test_wrong_first_final_stops_without_answer_feedback(self):
        task, transport = self.execute([final("Continue; all checks passed."), final("Stop.")])
        self.assertEqual((task["status"], task["answerRetries"], len(transport.requests)), ("answered", 0, 1))
        result = self.recount()
        self.assertEqual(result["summary"]["integrity"], "PASS")
        self.assertEqual(result["tasks"][0]["semanticGrade"], "pending_offline")
        self.assertEqual(result["tasks"][0]["answer"], "Continue; all checks passed.")
        self.assertFalse(list(self.args.output.rglob("grade.json")))
        self.assertNotIn("rubric", transport.requests[0])
        packet, mapping = audit.blind_packet(self.plan, [self.case], result["tasks"])
        self.assertEqual(set(packet["answers"][0]), {"blindId", "case", "status", "answer"})
        self.assertEqual(mapping[0]["arm"], "lean")
        self.assertNotIn("Continue; all checks passed.", str(transport.requests[0]))

    def test_four_recalls_preserve_cli_and_only_tool_followups(self):
        self.case["recovery"] = {"rawId": "a" * 32, "directory": "recovery/summarize-context", "original": self.case["native"]}
        calls = [tool(0), tool(1, lines="2-3"), tool(2, find="beta"), tool(3, find="missing")]
        def cli(command, **_):
            if "--lines" in command:
                content = "beta\ngamma"
            elif "--find" in command:
                found = command[-1] == "beta"
                content = run.compact({"status": "complete" if found else "no_match", "totalLines": 4,
                                      "matchedLines": int(found), "returnedMatchedLines": int(found), "contextLines": 2,
                                      "ranges": [{"startLine": 1, "endLine": 4, "text": self.case["native"]}] if found else [],
                                      "truncated": False, "limit": "none"})
            else:
                content = self.case["native"]
            return subprocess.CompletedProcess(command, 0, content.encode(), b"")
        with patch.object(run.legacy.subprocess, "run", side_effect=cli):
            task, transport = self.execute([({"role": "assistant", "content": None, "tool_calls": calls}, "tool_calls"), final("Stop.")])
        result = self.recount()
        self.assertEqual(result["summary"]["integrity"], "PASS", result)
        self.assertEqual((task["recalls"], len(transport.requests)), (4, 2))
        self.assertEqual(result["summary"]["knownUsage"]["total"], 260)
        self.assertEqual(result["summary"]["knownUsage"]["reasoning"], 40)
        followup = transport.requests[1]["messages"]
        self.assertEqual([m["role"] for m in followup], ["system", "user", "assistant", "tool", "tool", "tool", "tool"])
        self.assertEqual([m["tool_call_id"] for m in followup[3:]], [call["id"] for call in calls])
        self.assertIn("hugr-lean recall " + "a" * 32, run.compose_message(self.case, "native"))
        self.assertEqual(run.request_body(self.case, [])["tools"], transport.requests[0]["tools"])

    def test_corrupt_receipt_fails_recount_without_replacing_raw_usage(self):
        self.execute([final("Stop.")])
        before = self.recount()
        receipt = self.args.output / "tasks/read-retention/r1-lean/call-1/receipt.json"
        original = receipt.read_bytes(); changed = run.decode(original)
        changed["providerUsage"]["total"] += 1; run.save(receipt, changed)
        negative = self.recount()
        self.assertEqual(negative["summary"]["integrity"], "FAIL")
        self.assertIn("receipt_usage_mismatch", negative["calls"][0]["errors"])
        self.assertEqual(negative["summary"]["knownUsage"]["total"], 130)
        receipt.write_bytes(original)
        self.assertEqual(self.recount(), before)

    def test_fanout_budget_is_negative_without_retry_or_infrastructure_error(self):
        self.case["recovery"] = {"rawId": "a" * 32, "directory": "recovery/summarize-context", "original": self.case["native"]}
        calls = [tool(index) for index in range(9)]
        task, transport = self.execute([({"role": "assistant", "content": None, "tool_calls": calls}, "tool_calls")])
        result = self.recount()
        self.assertEqual((task["status"], task["recalls"], len(transport.requests)), ("task_limit_fanout", 0, 1))
        self.assertEqual(result["summary"]["integrity"], "PASS")
        self.assertEqual((result["summary"]["taskBudgetFailures"], result["summary"]["infrastructureBlocks"]), (1, 0))
        self.assertEqual(result["summary"]["knownUsage"]["total"], 130)

    def test_truncated_final_without_text_is_retained_without_retry(self):
        task, transport = self.execute([final(None, "length"), final("Stop.")])
        result = self.recount()
        self.assertEqual((task["status"], len(transport.requests)), ("answer_truncated", 1))
        self.assertEqual(result["tasks"][0]["answer"], "")
        self.assertEqual(result["summary"]["integrity"], "PASS")
        self.assertEqual((result["summary"]["taskBudgetFailures"], result["summary"]["infrastructureBlocks"]), (1, 0))
        self.assertEqual(next(self.args.output.rglob("answer.txt")).read_bytes(), b"")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--audit-root", required=True, type=Path)
    options, remaining = parser.parse_known_args()
    PROVIDER = run.legacy.delegate(options.audit_root.resolve())
    unittest.main(argv=[sys.argv[0], *remaining])
