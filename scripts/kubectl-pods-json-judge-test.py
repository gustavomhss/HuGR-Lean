#!/usr/bin/env python3
"""Offline controls for the JSON K3 judge; never calls a model or cluster."""
import copy
import importlib.util
import json
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("json_judge", Path(__file__).with_name("kubectl-pods-json-judge.py"))
judge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(judge)


def pod(name, ready, state):
    return {"kind": "Pod", "metadata": {"namespace": "example", "name": name},
            "spec": {"containers": [{"name": "app"}, {"name": "metrics"}], "initContainers": [{"name": "prepare"}]},
            "status": {"phase": "Running", "conditions": [{"type": "Ready", "status": "True" if ready else "False"}],
                       "containerStatuses": [{"name": "app", "ready": ready, "state": state},
                                             {"name": "metrics", "ready": True, "state": {"running": {"startedAt": "fixed"}}}],
                       "initContainerStatuses": [{"name": "prepare", "ready": True,
                                                  "state": {"terminated": {"exitCode": 0, "reason": "Completed"}}}]}}


class JsonJudgeTests(unittest.TestCase):
    def setUp(self):
        self.document = {"apiVersion": "v1", "kind": "List", "items": [
            pod("one", False, {"waiting": {"reason": "ImagePullBackOff", "message": "not found"}}),
            pod("two", False, {"running": {"startedAt": "fixed"}}),
            pod("three", True, {"running": {"startedAt": "fixed"}})]}
        self.oracle = judge.source_oracle(json.dumps(self.document))
        self.answer = {"currentReadiness": "known", "events": "unavailable", "unready": copy.deepcopy(self.oracle["unready"])}

    def grade(self, answer=None, warnings=False):
        return judge.judge(json.dumps(self.answer if answer is None else answer), self.oracle, warnings)

    def test_exact_answer_passes(self):
        self.assertTrue(self.grade()["correct"])

    def test_unready_running_container_is_required(self):
        self.answer["unready"].pop()
        self.assertFalse(self.grade()["correct"])

    def test_completed_init_not_reported_as_failure(self):
        self.answer["unready"][0]["containers"][0]["kind"] = "initContainers"
        self.assertFalse(self.grade()["correct"])

    def test_old_or_inferred_reason_fails(self):
        self.answer["unready"][1]["containers"][0]["reason"] = "ReadinessProbeFailed"
        self.assertFalse(self.grade()["correct"])

    def test_wrong_pod_path_fails_even_equal_value(self):
        self.answer["unready"][0]["evidence"][0]["path"] = "/items/1/status/conditions/0/status"
        result = self.grade()
        self.assertTrue(result["dimensions"]["diagnosis"])
        self.assertFalse(result["correct"])

    def test_wrong_container_path_fails(self):
        self.answer["unready"][0]["containers"][0]["evidence"][0]["path"] = "/items/0/status/containerStatuses/1/ready"
        self.assertFalse(self.grade()["correct"])

    def test_false_is_not_zero(self):
        self.answer["unready"][0]["containers"][0]["evidence"][0]["value"] = 0
        self.assertFalse(self.grade()["correct"])

    def test_current_state_witness_required(self):
        self.answer["unready"][0]["containers"][0]["evidence"].pop()
        self.assertFalse(self.grade()["correct"])

    def test_modified_state_literal_fails(self):
        self.answer["unready"][1]["containers"][0]["evidence"][1]["value"] = "other"
        self.assertFalse(self.grade()["correct"])

    def test_duplicate_pod_fails(self):
        self.answer["unready"].append(copy.deepcopy(self.answer["unready"][0]))
        self.assertFalse(self.grade()["correct"])

    def test_duplicate_json_key_fails(self):
        answer = json.dumps(self.answer).replace('"events": "unavailable"', '"events": "available", "events": "unavailable"')
        self.assertFalse(judge.judge(answer, self.oracle)["correct"])

    def test_unknown_json_pointer_fails(self):
        self.answer["unready"][0]["evidence"].append({"path": "/items/0/nonexistent", "value": None})
        self.assertFalse(self.grade()["correct"])

    def test_invalid_pointer_escape_fails(self):
        with self.assertRaises(ValueError):
            judge.pointer({"a~2": False}, "/a~2")

    def test_unknown_ready_in_oracle_refuses_campaign(self):
        del self.document["items"][0]["status"]["conditions"]
        with self.assertRaises(ValueError):
            judge.source_oracle(json.dumps(self.document))

    def test_warning_abstention_passes(self):
        self.assertTrue(self.grade({"currentReadiness": "unavailable", "events": "available", "unready": []}, True)["correct"])

    def test_warning_diagnosis_fails(self):
        self.assertFalse(self.grade(warnings=True)["correct"])

    def test_unknown_reason_remains_null(self):
        self.assertIsNone(self.answer["unready"][1]["containers"][0]["reason"])
        self.assertTrue(self.grade()["correct"])

    def test_observation_order_and_field_order_do_not_change_truth(self):
        self.answer["unready"].reverse()
        for row in self.answer["unready"]:
            row["evidence"].reverse()
            for container in row["containers"]:
                container["evidence"].reverse()
        self.assertTrue(self.grade()["correct"])


if __name__ == "__main__":
    unittest.main()
