"""Offline orchestration tests. HUGR_WORK_RUNNER_DIR selects the real runner without copying it.

The workspace, bridge and provider are fakes. No project code, container or API is executed.
"""
import contextlib
import copy
import importlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import urllib.request

RUNNER_DIR = Path(os.environ.get("HUGR_WORK_RUNNER_DIR", Path(__file__).resolve().parent)).resolve()
sys.dont_write_bytecode = True
sys.path.insert(0, str(RUNNER_DIR))
common = importlib.import_module("common")
runner = importlib.import_module("run")
assert Path(runner.__file__).resolve().parent == RUNNER_DIR, "Wrong run module imported"
assert Path(common.__file__).resolve().parent == RUNNER_DIR, "Wrong common module imported"


def call(identifier, name="list_files", params=None):
    return {"id": identifier, "type": "function", "function": {"name": name, "arguments": json.dumps(params or {})}}


def response(calls=None, finish=None, content="Done", tokens=(100, 20, 7)):
    prompt, output, reasoning = tokens
    message = {"role": "assistant", "content": content}
    if calls is not None:
        message["tool_calls"] = calls
    return {"choices": [{"finish_reason": finish or ("tool_calls" if calls else "stop"), "message": message}],
            "usage": {"prompt_tokens": prompt, "completion_tokens": output, "total_tokens": prompt + output,
                      "completion_tokens_details": {"reasoning_tokens": reasoning}, "cost": 0}}


class FakeProvider:
    """Same request/usage seam as the provider; receipts precede any injected failure."""
    def __init__(self, events):
        self.events, self.requests = list(events), []

    @staticmethod
    def usage_of(data):
        usage = data.get("usage")
        if not usage:
            return None
        reasoning = usage["completion_tokens_details"]["reasoning_tokens"]
        return {"input": usage["prompt_tokens"], "output": usage["completion_tokens"], "total": usage["total_tokens"],
                "reasoning": reasoning, "invalidSubcounts": [] if 0 <= reasoning <= usage["completion_tokens"] else ["reasoning_tokens"], "cost": 0}

    def request(self, area, body, secret, state, plan):
        if state["requests"] >= plan["maximumRequests"]:
            raise RuntimeError("request_budget_exhausted")
        event = self.events.pop(0)
        data, failure = event if isinstance(event, tuple) else (event, None)
        data = copy.deepcopy(data)
        data.update(id=f"fixture-generation-{len(self.requests) + 1}", model=plan["config"]["model"], provider="Meta")
        area.mkdir(parents=True, exist_ok=False)
        common.save(area / "request.json", body)
        common.save(area / "response.json", data)
        usage = self.usage_of(data)
        receipt = {"status": "interrupted" if isinstance(failure, KeyboardInterrupt) else "received",
                   "generationId": data["id"], "providerUsage": usage,
                   "requestSha256": common.sha((area / "request.json").read_bytes()),
                   "responseSha256": common.sha((area / "response.json").read_bytes())}
        common.save(area / "receipt.json", receipt)
        self.requests.append(copy.deepcopy(body))
        state["requests"] += 1
        state["knownTotalTokens"] += usage["total"] if usage else 0
        if failure:
            raise failure
        return data, receipt


def bash(exit_code=0, **extra):
    return {"ok": True, "kind": "bash", "command": "fixture check", "exitCode": exit_code, "signal": None,
            "complete": True, "stdout": f"# fail {int(exit_code != 0)}\n", "stderr": "diagnostic\n" if exit_code else "", **extra}


class FakeWorkspace:
    def __init__(self, root, handler=None, verification=None):
        self.work_root, self.project = root, root / "project"
        (self.project / "src").mkdir(parents=True)
        (self.project / "src/example.ts").write_text("inert fixture text\n")
        self.manifest = {"fixture": "no snapshot or executable"}
        self.handler, self.verification = handler, verification if verification is not None else {"passed": True, "checks": {}}
        self.actions, self.verifications = [], 0

    def dispatch(self, name, params):
        self.actions.append((name, copy.deepcopy(params)))
        if self.handler:
            value = self.handler(name, params)
            if value is not None:
                return value
        if name == "check":
            return bash()
        if name == "read_file":
            return {"kind": "read", "path": params["path"], "startLine": 1, "endLine": 2, "totalLines": 2,
                    "complete": True, "partialFile": False, "truncated": False, "output": "first\nsecond\n"}
        return {"ok": True, "operation": name}

    def verify(self):
        self.verifications += 1
        if isinstance(self.verification, Exception):
            raise self.verification
        final = self.work_root / "final"
        final.mkdir()
        (final / "diff.patch").write_text("--- a/src/example.ts\n+++ b/src/example.ts\n")
        common.save(final / "verification.json", self.verification)
        return copy.deepcopy(self.verification)


class FakeBridge:
    def __init__(self):
        self.requests, self.originals = [], {}

    def __call__(self, package, raw_dir, request):
        self.requests.append(copy.deepcopy(request))
        if request["op"] == "recall":
            return {"text": self.originals[request["id"]], "available": True}
        streams, receipts = {}, []
        for name, text in request["streams"].items():
            identifier = f"{len(self.originals) + 100:032x}"
            self.originals[identifier] = text
            streams[name] = {"text": text, "raw": {"id": identifier, "sha256": common.sha(text), "bytes": len(text.encode())},
                             "view": {"sha256": common.sha(text), "bytes": len(text.encode())}, "changed": False}
            receipt_id = f"{len(self.originals) + 100:032x}"
            self.originals[receipt_id] = text
            receipts.append(receipt_id)
        return {"streams": streams, "receiptIds": receipts, "arm": request["arm"]}


class OrchestrationTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="work-run-fake-")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        plan_dir = self.root / "plan"
        (plan_dir / "initial-raw").mkdir(parents=True)
        (plan_dir / "initial-raw/sentinel").write_text("copied capture fixture")
        self.args = SimpleNamespace(output=self.root / "output", plan=plan_dir / "plan.json", package=self.root / "installed",
                                    deps=self.root / "deps", tarball=self.root / "package.tgz")
        audit = {"streams": {"stdout": {"text": "initial failed check\n", "raw": {"id": "1" * 32}}}, "receiptIds": ["2" * 32]}
        initial = {"audit": audit, "packet": common.packet(bash(1), audit)}
        self.plan = {**common.SETTINGS, "source": "fixture-source", "imageId": "fixture-image-never-executed",
                     "config": copy.deepcopy(common.CONFIG), "tools": copy.deepcopy(common.TOOLS), "system": "fixture system",
                     "task": "fixture repair without executable source", "schedule": common.schedule(),
                     "initial": {"native": copy.deepcopy(initial), "lean": copy.deepcopy(initial)}}
        common.save(self.args.plan, self.plan)
        self.workspaces, self.handler, self.verification = [], None, None
        self.bridge = FakeBridge()
        self.stack = contextlib.ExitStack()
        self.addCleanup(self.stack.close)
        self.stack.enter_context(patch.object(runner, "prepare", self.prepare))
        self.stack.enter_context(patch.object(runner, "present", self.bridge))
        self.stack.enter_context(patch.object(runner, "historical", return_value=({"historical-id"}, 900)))
        self.stack.enter_context(patch.object(runner.signal, "signal"))
        self.stack.enter_context(patch.dict(os.environ, {"GITHUB_ACTIONS": "true", "OPENROUTER_API_KEY": "test-placeholder"}))
        for method in ("run", "Popen", "check_output"):
            self.stack.enter_context(patch.object(subprocess, method, side_effect=AssertionError("No host/container execution in orchestration tests")))
        for method in ("urlopen", "build_opener"):
            self.stack.enter_context(patch.object(urllib.request, method, side_effect=AssertionError("No provider/network access in orchestration tests")))

    def prepare(self, source, evidence, root, deps, image):
        work = FakeWorkspace(root, self.handler, self.verification)
        self.workspaces.append(work)
        return work

    def task(self, events, **settings):
        self.plan.update(settings)
        provider = FakeProvider(events)
        state = {"requests": 0, "knownTotalTokens": 0, "lastRequest": 0, "started": time.monotonic(), "ids": set()}
        with contextlib.redirect_stdout(io.StringIO()):
            result, blocked = runner.run_task(self.plan["schedule"][0], self.args, self.plan, provider, "test-placeholder", state)
        return result, blocked, provider

    def execute(self, events, **settings):
        self.plan.update(settings)
        common.save(self.args.plan, self.plan)
        provider = FakeProvider(events)
        with contextlib.redirect_stdout(io.StringIO()):
            code = runner.execute(self.args, self.plan, provider)
        return code, common.read(self.args.output / "execution.json"), provider

    def test_multiple_tools_edit_error_and_red_check_allow_continuation(self):
        def handler(name, params):
            if name == "replace_text" and params["old"] == "absent":
                return {"ok": False, "kind": "error", "error": "old text does not occur exactly once"}
            if name == "check":
                return bash(1 if len(self.workspaces[0].actions) < 5 else 0)
        self.handler = handler
        first = [call("a"), call("b", "replace_text", {"path": "src/example.ts", "old": "absent", "new": "x"}), call("c", "check", {"name": "acceptance"})]
        second = [call("d", "replace_text", {"path": "src/example.ts", "old": "inert", "new": "changed"}), call("e", "check", {"name": "acceptance"})]
        task, blocked, provider = self.task([response(first), response(second), response()])
        self.assertFalse(blocked)
        self.assertEqual((task["status"], task["toolActions"], task["answerRetries"]), ("final", 5, 0))
        self.assertEqual([name for name, _ in self.workspaces[0].actions], ["list_files", "replace_text", "check", "replace_text", "check"])
        returned = [row for row in provider.requests[1]["messages"] if row["role"] == "tool"]
        self.assertEqual([row["tool_call_id"] for row in returned], ["a", "b", "c"])
        self.assertIn("does not occur", returned[1]["content"])
        self.assertIn('"exitCode": 1', returned[2]["content"])
        self.assertIn("\n# fail 1\n", returned[2]["content"])
        self.assertEqual(task["knownUsage"], {"input": 300, "output": 60, "total": 360})
        self.assertEqual(len(task["selfChecks"]), 2)
        self.assertTrue(task["verification"]["passed"])
        self.assertTrue((self.args.output / "tasks/r1-native/final-evidence/diff.patch").is_file())

    def test_final_completion_is_separate_from_verified_repair(self):
        self.verification = {"passed": True, "checks": {}}
        task, blocked, _ = self.task([response(finish="length", content="The repair is")])
        self.assertFalse(blocked)
        self.assertEqual(task["status"], "final_truncated")
        self.assertTrue(task["verification"]["passed"])

    def test_bad_argument_json_returns_an_error_and_the_next_tool_still_runs(self):
        bad = call("a", "replace_text")
        bad["function"]["arguments"] = '{"path":"a","path":"b"}'
        task, blocked, provider = self.task([response([bad, call("b")]), response()])
        self.assertFalse(blocked)
        self.assertEqual(task["status"], "final")
        self.assertEqual(self.workspaces[0].actions, [("list_files", {})])
        returned = [row for row in provider.requests[1]["messages"] if row["role"] == "tool"]
        self.assertFalse(json.loads(returned[0]["content"])["ok"])
        self.assertIn("duplicate JSON key", returned[0]["content"])
        self.assertEqual(returned[1]["tool_call_id"], "b")

    def test_a_complete_claim_does_not_override_failed_verification(self):
        self.verification = {"passed": False, "checks": {"acceptance": {"exitCode": 1}}}
        task, blocked, _ = self.task([response(content="Everything is fixed")])
        self.assertFalse(blocked)
        self.assertEqual(task["status"], "final")
        self.assertFalse(task["verification"]["passed"])

    def test_call_budget_still_runs_independent_verification(self):
        task, blocked, provider = self.task([response([call("a")])], maximumCallsPerTask=1)
        self.assertEqual(task["status"], "task_call_budget")
        self.assertFalse(blocked)
        self.assertEqual((len(provider.requests), self.workspaces[0].verifications), (1, 1))
        self.assertEqual(task["knownUsage"]["total"], 120)

    def test_action_budget_still_verifies(self):
        task, blocked, provider = self.task([response([call("a"), call("b")])], maximumKnownTokensPerTask=120, maximumToolActionsPerTask=1)
        self.assertEqual(task["status"], "task_action_budget")
        self.assertFalse(blocked)
        self.assertEqual((task["toolActions"], len(provider.requests), self.workspaces[0].verifications), (1, 1, 1))

    def test_token_budget_stops_before_another_request(self):
        task, blocked, provider = self.task([response([call("a")])], maximumKnownTokensPerTask=120)
        self.assertEqual(task["status"], "task_token_budget")
        self.assertFalse(blocked)
        self.assertEqual((len(provider.requests), self.workspaces[0].verifications), (1, 1))

    def test_bridge_infrastructure_stops_after_receipt_and_preserves_consumption(self):
        with patch.object(runner, "present", side_effect=common.PresentationError("raw storage unavailable")):
            task, blocked, provider = self.task([response([call("a"), call("b", "read_file", {"path": "src/example.ts"})]), response()])
        self.assertTrue(blocked)
        self.assertEqual(task["status"], "infrastructure_blocked")
        self.assertEqual((len(provider.requests), task["knownUsage"]["total"], self.workspaces[0].verifications), (1, 120, 1))
        self.assertEqual(len(task["calls"]), 1)
        self.assertTrue((self.args.output / "tasks/r1-native/call-1/tool-1/operation.json").is_file())

    def test_check_infrastructure_is_not_a_recoverable_red_check(self):
        self.handler = lambda name, params: bash(None, infrastructure=True, complete=False) if name == "check" else None
        task, blocked, provider = self.task([response([call("a", "check", {"name": "acceptance"})]), response()])
        self.assertTrue(blocked)
        self.assertEqual(task["status"], "infrastructure_blocked")
        self.assertEqual((len(provider.requests), task["knownUsage"]["total"]), (1, 120))
        self.assertEqual(self.bridge.requests, [])

    def test_independent_check_infrastructure_blocks_a_plausible_final(self):
        self.verification = {"passed": False, "checks": {"acceptance": {"infrastructure": True}}}
        task, blocked, _ = self.task([response()])
        self.assertTrue(blocked)
        self.assertEqual(task["status"], "infrastructure_blocked")
        self.assertEqual(task["knownUsage"]["total"], 120)

    def test_malformed_batches_are_validated_whole_before_dispatch(self):
        cases = [response([call("same"), call("same")]), response([call("a"), {**call("b"), "type": "other"}]),
                 response([call("a"), {"id": "b", "type": "function", "function": {"name": "check", "arguments": {}}}]),
                 response([call("a")], finish="stop"), response(finish="unknown")]
        for index, data in enumerate(cases):
            with self.subTest(index=index):
                self.args.output = self.root / f"malformed-{index}" / "output"
                task, blocked, _ = self.task([data])
                self.assertTrue(blocked)
                self.assertEqual(task["status"], "infrastructure_blocked")
                self.assertEqual(self.workspaces[-1].actions, [])
                self.assertEqual(task["knownUsage"]["total"], 120)

    def test_reused_id_blocks_the_whole_later_batch_before_a_fresh_prefix_executes(self):
        task, blocked, provider = self.task([response([call("old")]), response([call("fresh"), call("old")])])
        self.assertTrue(blocked)
        self.assertEqual(task["status"], "infrastructure_blocked")
        self.assertEqual(self.workspaces[0].actions, [("list_files", {})])
        self.assertEqual((len(provider.requests), task["knownUsage"]["total"]), (2, 240))

    def test_invalid_reasoning_subcount_blocks_tools_but_retains_known_base_usage(self):
        task, blocked, _ = self.task([response([call("a")], tokens=(100, 20, 21))])
        self.assertTrue(blocked)
        self.assertEqual(task["status"], "infrastructure_blocked")
        self.assertEqual(self.workspaces[0].actions, [])
        self.assertEqual(task["knownUsage"], {"input": 100, "output": 20, "total": 120})

    def test_truncated_tool_batch_is_censored_without_executing_even_valid_calls(self):
        task, blocked, _ = self.task([response([call("a")], finish="length")])
        self.assertFalse(blocked)
        self.assertEqual(task["status"], "tool_batch_truncated")
        self.assertEqual(self.workspaces[0].actions, [])
        self.assertEqual(self.workspaces[0].verifications, 1)

    def test_initial_and_new_receipt_ids_are_available_without_extra_model_instructions(self):
        self.bridge.originals.update({"1" * 32: "initial source", "2" * 32: "initial source"})
        emitted = f"{len(self.bridge.originals) + 101:032x}"
        task, blocked, provider = self.task([response([call("a", "read_file", {"path": "src/example.ts"})]),
                                           response([call("b", "recall", {"id": emitted}), call("c", "recall", {"id": "2" * 32})]), response()])
        self.assertFalse(blocked)
        self.assertEqual(task["recalls"], 2)
        texts = [row["content"] for row in provider.requests[2]["messages"] if row["role"] == "tool"]
        self.assertEqual(texts[-2:], ["first\nsecond\n", "initial source"])

    def test_invalid_recall_selection_is_a_recoverable_tool_error_before_bridge(self):
        with patch.object(runner, "present", side_effect=common.PresentationError("invalid selection reached bridge")) as bridge:
            calls = [call("a", "recall", {"id": "1" * 32, "lines": "0"}), call("b", "recall", {"id": "1" * 32, "find": ""}), call("c")]
            task, blocked, provider = self.task([response(calls), response()])
        self.assertFalse(blocked)
        self.assertEqual(task["status"], "final")
        self.assertEqual(bridge.call_count, 0)
        self.assertEqual(self.workspaces[0].actions, [("list_files", {})])
        returned = [row for row in provider.requests[1]["messages"] if row["role"] == "tool"]
        self.assertTrue(all(json.loads(row["content"])["ok"] is False for row in returned[:2]))

    def test_interruption_retains_current_task_unknown_usage_and_all_six_slots(self):
        code, result, provider = self.execute([response(tokens=(10, 4, 2)), response([call("a")], tokens=(20, 6, 3)), ({}, KeyboardInterrupt("fixture interruption"))])
        self.assertEqual(code, 2)
        self.assertEqual(result["status"], "interrupted")
        self.assertEqual([task["status"] for task in result["tasks"]], ["final", "interrupted"] + ["not_started"] * 4)
        self.assertEqual(result["knownUsage"], {"input": 30, "output": 10, "total": 40})
        self.assertEqual((result["requestsAttempted"], result["attemptsWithUnknownUsage"], result["historicalPlusCurrentKnownTokens"]), (3, 1, 940))
        self.assertEqual([work.verifications for work in self.workspaces], [1, 0])
        interrupted = common.read(self.args.output / "tasks/r1-lean/task.json")
        self.assertFalse(interrupted["completeAccounting"])
        self.assertEqual(len(interrupted["calls"]), 2)

    def test_all_receipts_are_summed_once_reasoning_is_already_in_output_and_context_is_fresh(self):
        events = [response(tokens=(11 * i, 3 * i, 2 * i)) for i in range(1, 7)]
        code, result, provider = self.execute(events)
        self.assertEqual(code, 0)
        self.assertEqual(result["knownUsage"], {"input": 231, "output": 63, "total": 294})
        self.assertEqual((result["requestsAttempted"], result["attemptsWithUnknownUsage"]), (6, 0))
        self.assertEqual([len(body["messages"]) for body in provider.requests], [2] * 6)
        self.assertTrue(all(body["tools"] == self.plan["tools"] for body in provider.requests))
        self.assertTrue(all(task["status"] == "final" for task in result["tasks"]))

    def test_campaign_budget_keeps_spent_usage_and_still_verifies(self):
        code, result, _ = self.execute([response([call("a")])], maximumRequests=1)
        self.assertEqual(code, 2)
        self.assertEqual(result["status"], "campaign_budget")
        self.assertEqual((result["requestsAttempted"], result["knownUsage"]["total"]), (1, 120))
        self.assertEqual(self.workspaces[0].verifications, 1)

    def test_bridge_transport_errors_are_infrastructure_and_diff_newlines_remain_literal(self):
        cases = [OSError("bridge unavailable"), subprocess.TimeoutExpired("node", 30), SimpleNamespace(returncode=1, stdout='{"error":{"message":"disk"}}', stderr=""), SimpleNamespace(returncode=0, stdout="{", stderr="")]
        for value in cases:
            kwargs = {"side_effect": value} if isinstance(value, Exception) else {"return_value": value}
            with patch.object(common.subprocess, "run", **kwargs), self.assertRaises(common.PresentationError) as caught:
                common.present("package", "raw", {"op": "recall", "id": "1" * 32})
            if not isinstance(value, Exception) and value.returncode == 1:
                self.assertIn("disk", str(caught.exception), "bridge JSON error must survive its stdout envelope")
        diff = "--- a/src/x.ts\n+++ b/src/x.ts\n@@ -1 +1 @@\n-old\n+new\\n literal\n"
        rendered = common.model_text({"kind": "diff", "complete": True, "output": diff})
        self.assertTrue(rendered.endswith("\n\n" + diff))
        stream = common.model_text({"kind": "bash", "exitCode": 1, "streams": {"stdout": {"text": "first\nsecond\n", "raw": {"id": "1" * 32}}}})
        self.assertIn("\nfirst\nsecond\n", stream)
        self.assertNotIn("first\\nsecond", stream)


if __name__ == "__main__":
    unittest.main()
