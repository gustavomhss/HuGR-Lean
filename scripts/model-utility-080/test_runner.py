"""Offline measurement gates for model-utility-080. No network or model inference."""
from contextlib import redirect_stdout
import copy
import importlib.util
import io
import json
import os
from pathlib import Path
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch

RUNNER = Path(os.environ.get("LEAN080_RUNNER", Path(__file__).with_name("run.py")))
spec = importlib.util.spec_from_file_location("lean080_runner_under_test", RUNNER)
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)
SECRET = "unit-test-placeholder-never-a-real-credential"


def response(content='{"value":"correct"}', *, identity="gen-test-1", usage=None, **changes):
    data = {"id": identity, "model": runner.MODEL, "provider": "Nvidia",
            "usage": usage or {"prompt_tokens": 100, "completion_tokens": 20,
                               "total_tokens": 120, "cost": 0,
                               "completion_tokens_details": {"reasoning_tokens": 7},
                               "prompt_tokens_details": {"cached_tokens": 40}},
            "choices": [{"finish_reason": "stop", "message": {"role": "assistant", "content": content}}]}
    data.update(changes)
    return data


def case(identity="case-1"):
    return {"id": identity, "native": "known evidence\n", "lean": "evidence\n",
            "question": 'Return exactly {"value":string}.', "expected": {"value": "correct"}}


def plan():
    return {"maximumRequests": 200, "maximumSeconds": 120, "minimumRequestSpacingSeconds": 0,
            "maximumKnownTokens": 100000, "maximumCallsPerTask": 3, "repetitions": 3}


def state():
    return {"requests": 0, "knownTotalTokens": 0, "lastRequest": 0,
            "started": time.monotonic(), "ids": set()}


class FakeResponse:
    def __init__(self, data, status=200, *, raw=None):
        self.raw = raw if raw is not None else json.dumps(data).encode()
        self.status = status

    def read(self, size):
        return self.raw[:size]

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class FakeOpener:
    def __init__(self, responses):
        self.responses = iter(responses)
        self.requests = []

    def open(self, request, timeout):
        self.requests.append(json.loads(request.data))
        return next(self.responses)


class RunnerGates(unittest.TestCase):
    def run_task(self, replies, *, selected=None, protocol=None):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        args = SimpleNamespace(output=root / "out", package=root / "package", cases=root / "cases.json")
        opener, runtime = FakeOpener(replies), state()
        with patch.object(runner.urllib.request, "build_opener", return_value=opener), \
             patch.object(runner.signal, "signal"), patch.object(runner.signal, "setitimer"):
            row = runner.run_task(selected or case(), "native", 1, args, SECRET, runtime, protocol or plan())
        return row, runtime, opener, root

    def run_main(self, replies, *, cases=None, protocol=None, fake_task=None):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        cases_path, plan_path, out = root / "cases.json", root / "plan.json", root / "output"
        runner.save(cases_path, cases or [case(), case("case-2")])
        frozen = protocol or plan()
        frozen["casesSha256"] = runner.sha(cases_path.read_bytes())
        frozen["executorSha256"] = runner.sha(Path(runner.__file__).read_bytes())
        runner.save(plan_path, frozen)
        opener = FakeOpener(replies)
        argv = [str(RUNNER), "--cases", str(cases_path), "--plan", str(plan_path),
                "--package", str(root / "package"), "--output", str(out)]
        patches = [patch("sys.argv", argv), patch.dict(os.environ, {"OPENROUTER_API_KEY": SECRET}),
                   patch.object(runner.urllib.request, "build_opener", return_value=opener),
                   patch.object(runner.signal, "signal"), patch.object(runner.signal, "setitimer")]
        if fake_task:
            patches.append(patch.object(runner, "run_task", side_effect=fake_task))
        for active in patches:
            active.start()
            self.addCleanup(active.stop)
        with redirect_stdout(io.StringIO()):
            with self.assertRaises(SystemExit) as stopped:
                runner.main()
        result = json.loads((out / "execution.json").read_text())
        return result, out, opener, stopped.exception.code

    def test_malformed_usage_is_unknown_without_exception(self):
        for invalid in (None, [], 0, "usage", {}, {"usage": None}, {"usage": []}, {"usage": 12}):
            with self.subTest(invalid=invalid):
                self.assertIsNone(runner.usage_of(invalid))

    def test_usage_requires_consistent_nonnegative_integer_totals(self):
        good = response()
        for key in ("prompt_tokens", "completion_tokens", "total_tokens"):
            for invalid in (True, False, -1, "100", 1.5, None):
                wrong = copy.deepcopy(good)
                wrong["usage"][key] = invalid
                self.assertIsNone(runner.usage_of(wrong), (key, invalid))
        wrong = copy.deepcopy(good)
        wrong["usage"]["total_tokens"] += 1
        self.assertIsNone(runner.usage_of(wrong))

    def test_missing_optional_details_remain_unknown(self):
        data = response()
        for field in ("completion_tokens_details", "prompt_tokens_details"):
            data["usage"][field] = None
        usage = runner.usage_of(data)
        self.assertEqual((usage["input"], usage["output"], usage["total"]), (100, 20, 120))
        self.assertIsNone(usage["reasoning"])
        self.assertIsNone(usage["cachedInput"])

    def test_reasoning_and_cache_are_not_added_twice(self):
        row, runtime, _, _ = self.run_task([FakeResponse(response())])
        self.assertEqual(row["knownUsage"], {"input": 100, "output": 20, "total": 120})
        self.assertEqual(runtime["knownTotalTokens"], 120)
        self.assertEqual(row["calls"][0]["providerUsage"]["reasoning"], 7)
        self.assertEqual(row["calls"][0]["providerUsage"]["cachedInput"], 40)

    def test_invalid_subcounts_are_unknown_without_discarding_official_totals(self):
        for reasoning, cache in ((True, False), (-1, -1), (21, 101), ("7", "40"), ([], {})):
            with self.subTest(reasoning=reasoning, cache=cache):
                data = response()
                data["usage"]["completion_tokens_details"]["reasoning_tokens"] = reasoning
                data["usage"]["prompt_tokens_details"]["cached_tokens"] = cache
                row, runtime, _, _ = self.run_task([FakeResponse(data)])
                usage = row["calls"][0]["providerUsage"]
                self.assertIsNone(usage["reasoning"])
                self.assertIsNone(usage["cachedInput"])
                self.assertCountEqual(usage["invalidSubcounts"], ["reasoning_tokens", "cached_tokens"])
                self.assertEqual(row["knownUsage"], {"input": 100, "output": 20, "total": 120})
                self.assertEqual(runtime["knownTotalTokens"], 120)

    def test_strict_grader_rejects_duplicate_keys_at_all_depths(self):
        self.assertFalse(runner.grade('{"value":"wrong","value":"correct"}', {"value": "correct"})["correct"])
        self.assertFalse(runner.grade('{"nested":{"value":0,"value":1}}', {"nested": {"value": 1}})["correct"])

    def test_strict_grader_preserves_types_and_order(self):
        for answer, expected in [('{"value":true}', {"value": 1}), ('{"value":"1"}', {"value": 1}),
                                 ('{"value":null}', {"value": ""}), ('{"x":[2,1]}', {"x": [1, 2]}),
                                 ('{"x":NaN}', {"x": None}), ('{"value":1} trailing', {"value": 1})]:
            self.assertFalse(runner.grade(answer, expected)["correct"])
        self.assertTrue(runner.grade('{"b":false,"a":0}', {"a": 0, "b": False})["correct"])

    def test_wrong_initial_answer_is_retained_and_counted_before_correction(self):
        replies = [FakeResponse(response('{"value":"wrong"}')),
                   FakeResponse(response(identity="gen-test-2", usage={"prompt_tokens": 125,
                                "completion_tokens": 10, "total_tokens": 135, "cost": 0}))]
        row, runtime, opener, root = self.run_task(replies)
        self.assertTrue(row["correct"])
        self.assertTrue(row["completeAccounting"])
        self.assertEqual(row["answerRetries"], 1)
        self.assertEqual(row["knownUsage"], {"input": 225, "output": 30, "total": 255})
        self.assertEqual(runtime["knownTotalTokens"], 255)
        self.assertEqual(len(opener.requests), 2)
        self.assertFalse(json.loads(next(root.glob("out/tasks/*/*/call-1/grade.json")).read_text())["correct"])
        self.assertNotIn('"value": "correct"', opener.requests[1]["messages"][-1]["content"])

    def test_first_failed_http_response_with_usage_is_in_final_index(self):
        result, out, opener, exit_code = self.run_main([FakeResponse(response(error={"message": "blocked"}), 429)])
        self.assertEqual(exit_code, 2)
        self.assertEqual(result["status"], "blocked")
        self.assertEqual(result["requestsAttempted"], 1)
        self.assertEqual(len(result["tasks"]), 1)
        self.assertEqual(len(result["unexecutedTasks"]), 11)
        self.assertEqual(result["knownUsage"], {"input": 100, "output": 20, "total": 120})
        self.assertEqual(result["attemptsWithUnknownUsage"], 0)
        self.assertFalse(result["tasks"][0]["completeAccounting"])
        self.assertEqual(len(list(out.glob("tasks/*/*/call-*/request.json"))), 1)
        self.assertEqual(len(list(out.glob("tasks/*/*/call-*/response.json"))), 1)
        self.assertEqual(len(opener.requests), 1)

    def test_first_failed_unknown_usage_is_not_promoted_to_zero_spending(self):
        result, out, _, exit_code = self.run_main([FakeResponse({"error": {"message": "blocked"}}, 429)])
        self.assertEqual(exit_code, 2)
        self.assertEqual(result["attemptsWithUnknownUsage"], 1)
        self.assertFalse(result["tasks"][0]["completeAccounting"])
        receipt = json.loads(next(out.glob("tasks/*/*/call-*/receipt.json")).read_text())
        self.assertIsNone(receipt["providerUsage"])
        self.assertEqual(result["knownTotalTokens"], 0)  # known subtotal, not complete cost or total

    def test_malformed_top_level_response_preserves_attempt(self):
        for raw in (b"null", b"[]", b'{"usage":null}', b"{broken"):
            with self.subTest(raw=raw):
                result, out, _, exit_code = self.run_main([FakeResponse(None, raw=raw)])
                self.assertEqual(exit_code, 2)
                self.assertEqual(result["requestsAttempted"], 1)
                self.assertEqual(result["attemptsWithUnknownUsage"], 1)
                self.assertEqual(next(out.glob("tasks/*/*/call-*/response.json")).read_bytes(), raw)
                self.assertNotEqual(result["tasks"][0]["status"], "running")

    def test_wrong_model_usage_is_still_retained(self):
        result, _, _, exit_code = self.run_main([FakeResponse(response(model="unexpected-model"))])
        self.assertEqual(exit_code, 2)
        self.assertEqual(result["reason"], "provider_identity_changed")
        self.assertEqual(result["knownTotalTokens"], 120)
        self.assertEqual(result["tasks"][0]["knownUsage"]["total"], 120)

    def test_false_cost_is_not_numeric_zero(self):
        data = response()
        data["usage"]["cost"] = False
        result, _, _, exit_code = self.run_main([FakeResponse(data)])
        self.assertEqual(exit_code, 2)
        self.assertEqual(result["reason"], "nonzero_or_unknown_reported_cost")
        self.assertEqual(result["knownTotalTokens"], 120)

    def test_nonfinite_receipt_fields_do_not_discard_known_official_usage(self):
        for field in ("cost", "id", "model", "provider"):
            for invalid in (float("nan"), float("inf"), float("-inf")):
                with self.subTest(field=field, invalid=invalid):
                    data = response()
                    if field == "cost":
                        data["usage"][field] = invalid
                    else:
                        data[field] = invalid
                    result, out, _, exit_code = self.run_main([FakeResponse(data)])
                    self.assertEqual(exit_code, 2)
                    self.assertEqual(result["knownTotalTokens"], 120)
                    self.assertEqual(result["attemptsWithUnknownUsage"], 0)
                    self.assertEqual(len(list(out.glob("tasks/*/*/call-*/response.json"))), 1)

    def test_per_case_arm_order_alternates_even_with_rotation(self):
        order = []
        def fake(selected, arm, repetition, args, secret, runtime, frozen):
            order.append((selected["id"], repetition, arm))
            row = {"case": selected["id"], "arm": arm, "repetition": repetition, "status": "correct",
                   "correct": True, "completeAccounting": True, "knownUsage": {"input": 0, "output": 0, "total": 0},
                   "recalls": 0, "answerRetries": 0}
            runner.save(args.output / "tasks" / selected["id"] / f"r{repetition}-{arm}" / "task.json", row)
            return row
        cases = [case(f"case-{i}") for i in range(8)]
        result, _, opener, exit_code = self.run_main([], cases=cases, fake_task=fake)
        self.assertEqual(exit_code, 0)
        self.assertEqual(len(order), 48)
        self.assertEqual(len(opener.requests), 0)
        for selected in cases:
            per_rep = [[a for c, r, a in order if c == selected["id"] and r == rep] for rep in (1, 2, 3)]
            self.assertEqual(per_rep[0], list(reversed(per_rep[1])))
            self.assertEqual(per_rep[0], per_rep[2])
        for i in range(0, len(order), 2):
            self.assertEqual(order[i][:2], order[i+1][:2])
            self.assertNotEqual(order[i][2], order[i+1][2])
        self.assertEqual(result["unexecutedTasks"], [])

    def test_malformed_assistant_content_has_terminal_blocked_record(self):
        result, _, _, exit_code = self.run_main([FakeResponse(response(content=[{"type": "text", "text": "bad carrier"}]))])
        self.assertEqual(exit_code, 2)
        self.assertEqual(result["status"], "blocked")
        self.assertNotEqual(result["tasks"][0]["status"], "running")
        self.assertEqual(result["knownTotalTokens"], 120)

    def test_malformed_tool_call_has_terminal_blocked_record(self):
        data = response()
        data["choices"][0]["message"] = {"role": "assistant", "tool_calls": [None]}
        result, _, _, exit_code = self.run_main([FakeResponse(data)])
        self.assertEqual(exit_code, 2)
        self.assertEqual(result["status"], "blocked")
        self.assertNotEqual(result["tasks"][0]["status"], "running")
        self.assertEqual(result["knownTotalTokens"], 120)


if __name__ == '__main__':
    unittest.main()
