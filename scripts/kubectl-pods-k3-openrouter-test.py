#!/usr/bin/env python3
"""Offline API evidence controls; no request, model or native command is run."""
import copy
import importlib.util
from pathlib import Path
import sys
import unittest

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("k3_openrouter", Path(__file__).with_name("kubectl-pods-k3-openrouter.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def response():
    return {"id": "gen-offline-fixture", "object": "chat.completion", "model": module.MODEL, "provider": "Nvidia",
            "choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": "{}"}}],
            "usage": {"prompt_tokens": 10, "completion_tokens": 2, "total_tokens": 12,
                      "cost": 0, "completion_tokens_details": {"reasoning_tokens": 0}}}


class DirectApiEvidence(unittest.TestCase):
    def test_predeclared_request_contains_only_one_fresh_user_observation(self):
        body = module.request_body("literal observation")
        self.assertEqual(body["model"], module.MODEL)
        self.assertEqual(body["provider"]["only"], ["nvidia"])
        self.assertFalse(body["provider"]["allow_fallbacks"])
        self.assertEqual(set(body["provider"]["max_price"].values()), {0})
        self.assertEqual([m["role"] for m in body["messages"]], ["system", "user"])
        self.assertEqual(body["messages"][1]["content"], module.baseline.QUESTION
                         + "\n\nBEGIN OBSERVATION\nliteral observation\nEND OBSERVATION")
        self.assertNotIn("tools", body)
        self.assertNotIn("previous_response_id", body)
        self.assertFalse(body["stream"])

    def test_round4_is_explicit_and_preserves_every_model_transport_setting(self):
        legacy = module.request_body("literal observation")
        current = module.request_body("literal observation", "round4")
        self.assertEqual({key: value for key, value in legacy.items() if key != "messages"},
                         {key: value for key, value in current.items() if key != "messages"})
        self.assertEqual(current["messages"][1]["content"], module.baseline.QUESTION_ROUND4
                         + "\n\nBEGIN OBSERVATION\nliteral observation\nEND OBSERVATION")
        self.assertEqual(current["messages"][0], legacy["messages"][0])
        self.assertNotEqual(current["messages"][1], legacy["messages"][1])
        with self.assertRaises(ValueError): module.request_body("literal observation", "unknown")

    def test_complete_zero_cost_response_keeps_original_provider_counters(self):
        data = response()
        evidence = module.verify_response(data)
        self.assertEqual(evidence["answer"], "{}")
        self.assertTrue(evidence["responseIdentityVerified"])
        self.assertEqual(evidence["providerUsage"], data["usage"])

    def test_wrong_model_provider_missing_identity_or_response_error_are_rejected(self):
        for key, value in (("model", "different/model"), ("provider", "other"), ("id", ""),
                           ("object", "chat.completion.chunk"), ("error", {"code": 429})):
            data = response(); data[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                module.verify_response(data)

    def test_incomplete_multiple_or_tool_responses_are_rejected(self):
        data = response(); data["choices"][0]["finish_reason"] = "length"
        with self.assertRaises(ValueError): module.verify_response(data)
        data = response(); data["choices"].append(copy.deepcopy(data["choices"][0]))
        with self.assertRaises(ValueError): module.verify_response(data)
        for key in ("tool_calls", "function_call", "refusal", "reasoning", "reasoning_details"):
            data = response(); data["choices"][0]["message"][key] = ["unexpected"]
            with self.subTest(key=key), self.assertRaises(ValueError): module.verify_response(data)

    def test_missing_usage_is_not_invented_as_zero(self):
        for key in ("prompt_tokens", "completion_tokens", "total_tokens", "cost", "completion_tokens_details"):
            data = response(); del data["usage"][key]
            with self.subTest(key=key), self.assertRaises(ValueError): module.verify_response(data)
        for bad in (-1, 0, True, 2.2, float("nan")):
            data = response(); data["usage"]["completion_tokens"] = bad
            with self.subTest(bad=bad), self.assertRaises(ValueError): module.verify_response(data)

    def test_paid_reasoning_or_inconsistent_usage_is_rejected(self):
        for change in ({"cost": .01}, {"total_tokens": 99}, {"completion_tokens_details": {"reasoning_tokens": 3}},
                       {"completion_tokens_details": {}}):
            data = response(); data["usage"].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError): module.verify_response(data)

    def test_http_redirect_cannot_forward_authorization(self):
        self.assertIsNone(module.NoRedirect().redirect_request(None, None, 302, "", {}, "https://example.com"))

    def test_partial_trials_and_failure_penalties_cannot_pass_native_comparison(self):
        cases = {"checkout": {"tokenGate": True}}
        rows = [{"case": "checkout", "renderer": name, "correct": True, "timeToCorrectMs": duration}
                for name, duration in (("native", 1000), ("candidate", 500))]
        self.assertFalse(module.summarize(cases, rows)["checkout"]["candidateVersusNativePassed"])
        full = [dict(row) for row in rows for _ in range(5)]
        self.assertTrue(module.summarize(cases, full)["checkout"]["candidateVersusNativePassed"])
        for row in full:
            if row["renderer"] == "candidate": row.update(correct=False, timeToCorrectMs=60000)
        summary = module.summarize(cases, full)["checkout"]
        self.assertFalse(summary["candidateVersusNativePassed"])
        self.assertEqual(summary["candidate"]["medianTimeToCorrectMs"], 60000)

    def test_diagnostic_dimensions_do_not_replace_strict_success_or_invent_missing_grades(self):
        cases = {"checkout": {"tokenGate": True}}
        rows = [{"case": "checkout", "renderer": name, "correct": False, "timeToCorrectMs": 60000,
                 "dimensions": {"format": False, "diagnosis": True, "evidence": True}}
                for name in ("native", "candidate") for _ in range(5)]
        rows.append({"case": "checkout", "renderer": "warnings", "correct": False, "timeToCorrectMs": 60000})
        summary = module.summarize(cases, rows)["checkout"]
        self.assertFalse(summary["candidateVersusNativePassed"])
        self.assertEqual(summary["candidate"]["correct"], 0)
        self.assertEqual(summary["candidate"]["dimensions"]["diagnosis"], {"graded": 5, "passed": 5})
        self.assertNotIn("dimensions", summary["warnings"])


if __name__ == "__main__":
    unittest.main()
