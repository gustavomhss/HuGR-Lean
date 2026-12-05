#!/usr/bin/env python3
"""Offline scorer controls; no harness, model, comparator or cluster calls."""
import importlib.util
import copy
import json
from pathlib import Path
import subprocess
import sys
import unittest

sys.dont_write_bytecode = True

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


class RunnerControls(unittest.TestCase):
    def test_dirty_input_receipt_is_prepare_only(self):
        verify = module._evidence.verify_input_receipt
        dirty = {"status": "verified", "runtimeWorkingTreeDirty": True}
        self.assertEqual(verify(dirty, True), dirty)
        with self.assertRaises(ValueError):
            verify(dirty, False)
        clean = dirty | {"runtimeWorkingTreeDirty": False}
        self.assertEqual(verify(clean, False), clean)

    def test_missing_or_untyped_input_receipts_are_rejected(self):
        for value in ({}, {"status": "verified"}, {"status": "verified", "runtimeWorkingTreeDirty": "false"},
                      {"status": "failed", "runtimeWorkingTreeDirty": False}):
            with self.subTest(value=value), self.assertRaises(ValueError):
                module._evidence.verify_input_receipt(value, True)

    def test_optimized_python_cannot_disable_the_rubric(self):
        result = subprocess.run([sys.executable, "-O", str(Path(__file__).with_name("kubectl-pods-k3-run.py")), "--help"],
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=10)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(b"K3 runner requires assertions", result.stderr)


def observation(name, ready=True, app=True, observer=True, init=True, events=True):
    """Authored ordinary layout fixture; never presented as a native capture."""
    flag = lambda value: "True" if value else "False"
    text = f"""Name:             {name}
Namespace:        checkout
Init Containers:
  setup:
    Image:         setup:stable
    Ready:          {flag(init)}
Containers:
  app:
    Image:         app:stable
    Ready:          {flag(app)}
  observer:
    Image:         observer:stable
    Ready:          {flag(observer)}
Conditions:
  Type               Status
  Initialized        {flag(init)}
  Ready              {flag(ready)}
  ContainersReady    {flag(app and observer)}
  PodScheduled       True
"""
    if events:
        text += "Events:           <none>\n"
    truth = {"metadata": {"name": name, "namespace": "checkout"},
             "spec": {"containers": [{"name": "app"}, {"name": "observer"}], "initContainers": [{"name": "setup"}]},
             "status": {"conditions": [{"type": key, "status": flag(value)} for key, value in
                        (("Initialized", init), ("Ready", ready), ("ContainersReady", app and observer), ("PodScheduled", True))],
                        "containerStatuses": [{"name": "app", "ready": app}, {"name": "observer", "ready": observer}],
                        "initContainerStatuses": [{"name": "setup", "ready": init}]}}
    return text, truth


class ControlledTruth(unittest.TestCase):
    def setUp(self):
        self.first, self.first_truth = observation("worker-a", ready=False, app=False)
        self.second, self.second_truth = observation("worker-b")
        self.raw = self.first + "\n\n" + self.second
        self.truth = {"items": [self.first_truth, self.second_truth]}

    def test_complete_ordinary_readiness_is_accepted(self):
        oracle = module.source_oracle(self.raw, self.truth)
        self.assertEqual(oracle["expected"], {"worker-a": ["app"]})
        self.assertEqual(oracle["unavailable"], [])

    def test_duplicate_and_extra_native_pods_are_rejected(self):
        for raw in (self.raw + self.first, self.raw + observation("worker-c")[0]):
            with self.subTest(raw=raw[-40:]), self.assertRaises(ValueError):
                module.source_oracle(raw, self.truth)

    def test_missing_and_duplicate_truth_pods_are_rejected(self):
        for truth in ({"items": [self.first_truth]}, {"items": [self.first_truth, self.first_truth, self.second_truth]}):
            with self.subTest(count=len(truth["items"])), self.assertRaises(ValueError):
                module.source_oracle(self.raw, truth)

    def test_missing_native_pod_is_rejected(self):
        with self.assertRaises(ValueError):
            module.source_oracle(self.first, self.truth)

    def test_pod_readiness_must_match_native_condition(self):
        with self.assertRaises(ValueError):
            module.source_oracle(self.raw.replace("  Ready              False", "  Ready              True"), self.truth)

    def test_ready_sibling_and_init_statuses_cannot_disagree(self):
        for key in ("app", "observer", "init"):
            image = "setup" if key == "init" else key
            before = f"    Image:         {image}:stable\n    Ready:          True"
            altered = self.second.replace(before, before.replace("True", "False"))
            with self.subTest(container=key), self.assertRaises(ValueError):
                module.source_oracle(self.first + "\n\n" + altered, self.truth)

    def test_incomplete_or_repeated_container_status_cannot_be_scored(self):
        for kind in ("containerStatuses", "initContainerStatuses"):
            for duplicate in (False, True):
                truth = copy.deepcopy(self.truth)
                statuses = truth["items"][1]["status"][kind]
                statuses.append(copy.deepcopy(statuses[0])) if duplicate else statuses.pop()
                with self.subTest(kind=kind, duplicate=duplicate), self.assertRaises(ValueError):
                    module.source_oracle(self.raw, truth)

    def test_failed_init_container_remains_explicit(self):
        raw, truth = observation("worker-init", ready=False, init=False)
        oracle = module.source_oracle(raw, {"items": [truth]})
        self.assertEqual(oracle["expected"], {"worker-init": ["setup"]})

    def test_unknown_pod_readiness_is_not_scored_as_healthy(self):
        raw, truth = observation("worker-unknown")
        raw = raw.replace("  Ready              True", "  Ready              Unknown")
        truth["status"]["conditions"][1]["status"] = "Unknown"
        with self.assertRaises(ValueError):
            module.source_oracle(raw, {"items": [truth]})

    def test_duplicate_conditions_and_namespace_disagreement_are_rejected(self):
        for target in ("condition", "namespace"):
            truth = copy.deepcopy(self.truth)
            if target == "condition":
                truth["items"][0]["status"]["conditions"].append({"type": "Ready", "status": "False"})
            else:
                truth["items"][0]["metadata"]["namespace"] = "other"
            with self.subTest(target=target), self.assertRaises(ValueError):
                module.source_oracle(self.raw, truth)


class OrdinaryAnswers(unittest.TestCase):
    def setUp(self):
        raw, truth = observation("worker-a", ready=False, app=False)
        self.oracle = module.source_oracle(raw, {"items": [truth]})
        self.correct = {"unready": [{"pod": "worker-a", "containers": [
            {"name": "app", "evidence": ["Ready:          False"]}], "evidence": ["Ready              False"]}],
            "events_unavailable": [], "cannot_determine_current_readiness": False}

    def accepted(self, value):
        return module.judge(json.dumps(value), self.oracle)[0]

    def test_literal_owned_readiness_is_correct(self):
        self.assertTrue(self.accepted(self.correct))

    def test_empty_pod_evidence_cannot_receive_correct_credit(self):
        self.correct["unready"][0]["evidence"] = []
        self.assertFalse(self.accepted(self.correct))

    def test_event_availability_must_be_an_array_even_when_empty(self):
        for invalid in ("", {}, None, [None]):
            with self.subTest(invalid=invalid):
                self.assertFalse(self.accepted(self.correct | {"events_unavailable": invalid}))

    def test_wrong_pod_or_container_cannot_receive_correct_credit(self):
        for target in ("pod", "container"):
            answer = copy.deepcopy(self.correct)
            if target == "pod":
                answer["unready"][0]["pod"] = "worker-b"
            else:
                answer["unready"][0]["containers"][0]["name"] = "observer"
            with self.subTest(target=target):
                self.assertFalse(self.accepted(answer))

    def test_container_citation_cannot_include_sibling_fields(self):
        self.correct["unready"][0]["containers"][0]["evidence"].append("Image:         observer:stable")
        self.assertFalse(self.accepted(self.correct))

    def test_readiness_spacing_inside_original_line_is_preserved(self):
        self.correct["unready"][0]["containers"][0]["evidence"] = ["Ready: False"]
        self.assertFalse(self.accepted(self.correct))

    def test_missing_events_are_unavailable(self):
        raw, truth = observation("worker-a", ready=False, app=False, events=False)
        self.oracle = module.source_oracle(raw, {"items": [truth]})
        self.assertFalse(self.accepted(self.correct))
        self.correct["events_unavailable"] = ["worker-a"]
        self.assertTrue(self.accepted(self.correct))


class ExportBinding(unittest.TestCase):
    def setUp(self):
        self.prompt, self.answer, self.session_id = "Fixed question and observation", '{"answer":"literal"}', "ses-one"
        self.export = {"info": {"id": self.session_id}, "messages": [
            {"info": {"id": "user-one", "sessionID": self.session_id, "role": "user"},
             "parts": [{"type": "text", "text": self.prompt, "sessionID": self.session_id, "messageID": "user-one"}]},
            {"info": {"id": "assistant-one", "sessionID": self.session_id, "role": "assistant", "parentID": "user-one",
                      "providerID": "opencode", "modelID": "big-pickle", "finish": "stop", "time": {"completed": 2},
                      "tokens": {"input": 10, "output": 8, "reasoning": 0, "cache": {"read": 0, "write": 0}}},
             "parts": [{"type": "text", "text": self.answer, "sessionID": self.session_id, "messageID": "assistant-one"}]}]}
        self.events = [{"type": "text", "sessionID": self.session_id, "part": {"text": self.answer}}]

    def validate(self):
        return module._evidence.verify_export(self.export, self.session_id, self.prompt, self.answer, module.MODEL, self.events)

    def test_exact_export_binding_retains_usage(self):
        result = self.validate()
        self.assertTrue(result["freshSessionVerified"] and result["exportBindingVerified"])
        self.assertEqual(result["fullWorkflowTokens"], {"input": 10, "output": 8, "reasoning": 0})

    def test_wrong_export_or_message_session_is_rejected(self):
        for target in ("export", "message", "part", "parent"):
            self.setUp()
            if target == "export":
                self.export["info"]["id"] = "other-session"
            elif target == "message":
                self.export["messages"][1]["info"]["sessionID"] = "other-session"
            elif target == "part":
                self.export["messages"][1]["parts"][0]["messageID"] = "other-message"
            else:
                self.export["info"]["parentID"] = "previous-session"
            with self.subTest(target=target), self.assertRaises(ValueError):
                self.validate()

    def test_prompt_and_answer_must_match_exactly(self):
        for index in (0, 1):
            self.setUp()
            self.export["messages"][index]["parts"][0]["text"] += " altered"
            with self.subTest(message=index), self.assertRaises(ValueError):
                self.validate()

    def test_unreported_tool_call_in_export_is_rejected(self):
        self.export["messages"][1]["parts"].append({"type": "tool", "tool": "bash"})
        with self.assertRaises(ValueError):
            self.validate()

    def test_native_tool_or_error_event_is_rejected(self):
        for kind in ("tool_use", "error"):
            self.setUp()
            self.events.append({"type": kind, "sessionID": self.session_id})
            with self.subTest(kind=kind), self.assertRaises(ValueError):
                self.validate()

    def test_changed_live_text_or_model_is_rejected(self):
        for target in ("live", "model", "finish", "usage", "completion"):
            self.setUp()
            info = self.export["messages"][1]["info"]
            if target == "live":
                self.events[0]["part"]["text"] += " altered"
            elif target == "model":
                info["modelID"] = "another-model"
            elif target == "finish":
                info["finish"] = "length"
            elif target == "completion":
                info["time"] = None
            else:
                info["tokens"]["input"] = -1
            with self.subTest(target=target), self.assertRaises(ValueError):
                self.validate()


if __name__ == "__main__":
    unittest.main()
