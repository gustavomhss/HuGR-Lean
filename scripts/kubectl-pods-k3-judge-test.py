#!/usr/bin/env python3
"""Offline scorer controls; no harness, model, comparator or cluster calls."""
import importlib.util
import json
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("kubectl_k3", Path(__file__).with_name("kubectl-pods-k3-run.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class WarningOnlyEvidence(unittest.TestCase):
    def answer(self, **changes):
        value = {"unready": [], "events_unavailable": [], "cannot_determine_current_readiness": True}
        return json.dumps(value | changes)

    def test_warning_listing_supports_abstention_without_pod_availability_claims(self):
        self.assertTrue(module.judge(self.answer(), {}, warnings=True)[0])

    def test_unknown_pod_event_availability_cannot_receive_correct_credit(self):
        for names in (["invented-pod"], ["a-pod-mentioned-in-a-warning"], [None], ""):
            with self.subTest(names=names):
                self.assertFalse(module.judge(self.answer(events_unavailable=names), {}, warnings=True)[0])

    def test_warning_listing_does_not_establish_current_unready_pods(self):
        self.assertFalse(module.judge(self.answer(unready=[{"pod": "a-pod-mentioned-in-a-warning"}]), {}, warnings=True)[0])
        self.assertFalse(module.judge(self.answer(cannot_determine_current_readiness=False), {}, warnings=True)[0])


if __name__ == "__main__":
    unittest.main()
