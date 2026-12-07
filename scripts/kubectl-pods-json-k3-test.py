#!/usr/bin/env python3
"""Offline controls for the frozen K3 schedule and timing gate."""
import copy
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("json_k3", Path(__file__).with_name("kubectl-pods-json-k3.py"))
k3 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(k3)


class TimingTests(unittest.TestCase):
    def setUp(self):
        self.cases = {"sample": {"tokenGate": True, "renderBudgetMs": 4, "renderLatencyMs": {"samples": [4] * 11}}}
        self.results = [{"case": "sample", "renderer": renderer, "correct": True, "timeToCorrectMs": elapsed,
                         "dimensions": {"format": True, "diagnosis": True, "evidence": True}}
                        for renderer, elapsed in (("native", 10), ("candidate", 5), ("warnings", 3)) for _ in range(5)]

    def summary(self):
        return k3.summarize(self.cases, self.results)["sample"]

    def test_measured_render_cost_included(self):
        result = self.summary()
        self.assertEqual(result["candidateMedianWithRenderMs"], 9)
        self.assertTrue(result["candidateVersusNativePassed"])

    def test_render_cost_can_reverse_apparent_http_gain(self):
        self.cases["sample"]["renderBudgetMs"] = 6
        self.assertFalse(self.summary()["candidateVersusNativePassed"])

    def test_equal_time_is_not_faster(self):
        self.cases["sample"]["renderBudgetMs"] = 5
        self.assertFalse(self.summary()["candidateVersusNativePassed"])

    def test_incomplete_candidate_cannot_pass(self):
        self.results.pop(5)
        result = self.summary()
        self.assertEqual(result["candidate"]["attempted"], 4)
        self.assertEqual(result["candidate"]["correctnessDenominator"], 5)
        self.assertFalse(result["candidateVersusNativePassed"])

    def test_lower_correctness_cannot_pass_despite_faster_median(self):
        self.results[5].update({"correct": False, "timeToCorrectMs": 60000})
        result = self.summary()
        self.assertEqual(result["candidate"]["medianHttpTimeToCorrectMs"], 5)
        self.assertFalse(result["candidateVersusNativePassed"])
        self.assertEqual(result["candidate"]["worstHttpTimeToCorrectMs"], 60000)

    def test_token_gate_failure_is_retained(self):
        self.cases["sample"]["tokenGate"] = False
        self.assertFalse(self.summary()["candidateVersusNativePassed"])

    def test_request_contains_the_whole_first_view(self):
        observation = "first view\nhugr-lean recover kubectl-pods-json < view.txt\nrecovery material"
        body = k3.request_body(observation)
        self.assertEqual(body["model"], "nvidia/nemotron-3-ultra-550b-a55b:free")
        self.assertIn(observation, body["messages"][1]["content"])
        self.assertEqual(body["provider"]["allow_fallbacks"], False)
        self.assertNotIn("tools", body)


if __name__ == "__main__":
    unittest.main()
