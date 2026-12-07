#!/usr/bin/env python3
"""Offline scorer controls; no harness, model, comparator or cluster calls."""
import importlib.util
import copy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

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


class ConsumedInputBinding(unittest.TestCase):
    def setUp(self):
        self.buffers = {"input": b"original observation\n", "view": "compacta: réplica\n".encode(),
                        "truth": b'{"items":[]}\n', "warnings": b"original warning\n"}
        self.receipt = {"status": "verified", "runtimeWorkingTreeDirty": False}
        self.receipt.update({name: {"path": "/fixture/" + name, "sha256": module.digest(data), "bytes": len(data)}
                             for name, data in self.buffers.items()})

    def validate(self):
        return module._evidence.verify_consumed_inputs(self.receipt, self.buffers)

    def test_the_exact_four_byte_buffers_are_bound(self):
        result = self.validate()
        self.assertEqual(result["status"], "verified")
        self.assertEqual(set(result["inputs"]), set(self.buffers))
        self.assertEqual(result["inputs"]["view"]["bytes"], len(self.buffers["view"]))

    def test_replaced_bytes_of_the_same_size_are_rejected(self):
        for name in self.buffers:
            self.setUp()
            self.buffers[name] = self.buffers[name][:-1] + b"!"
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "Consumed bytes differ"):
                self.validate()

    def test_preflight_records_fail_closed_on_missing_or_wrong_shapes(self):
        for record in (None, [], "verified", {}, {"path": "/fixture/input", "sha256": "0" * 64, "bytes": False},
                       {"path": "/fixture/input", "sha256": ["0" * 64], "bytes": 1}):
            self.setUp()
            self.receipt["input"] = record
            with self.subTest(record=record), self.assertRaises(ValueError):
                self.validate()
        for name in self.buffers:
            self.setUp()
            del self.receipt[name]
            with self.subTest(missing=name), self.assertRaises(ValueError):
                self.validate()

    def test_consumed_input_types_and_set_are_exact(self):
        for invalid in ([], {}, self.buffers | {"extra": b""}, self.buffers | {"truth": "{}"}):
            with self.subTest(invalid=type(invalid).__name__), self.assertRaises(ValueError):
                module._evidence.verify_consumed_inputs(self.receipt, invalid)

    def test_runner_rejects_each_changed_file_before_oracle_or_inference(self):
        for changed in self.buffers:
            with self.subTest(changed=changed), tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                captures, views = root / "captures", root / "views"
                paths = {"input": captures / "checkout/pods-default.txt", "truth": captures / "checkout/truth.json",
                         "view": views / "checkout/pods-default.lean.txt", "warnings": captures / "checkout/warnings.txt"}
                for name, path in paths.items():
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_bytes(self.buffers[name])
                blocker = root / "blocker.json"
                blocker.write_text(json.dumps({"status": "blocked", "commandExecuted": False, "policyChanged": False}))
                argv = ["k3-run.py", "--captures", str(captures), "--views", str(views), "--output", str(root / "output"),
                        "--tokenizer-deps", str(root / "tokens"), "--comparator-blocker", str(blocker),
                        "--opencode-bin", str(root / "never-executed"), "--candidate-sha", "5" * 40, "--prepare-only"]

                def preflight(command, **_):
                    self.assertEqual(command[:3], ["node", "--import", "tsx"])
                    paths[changed].write_bytes(self.buffers[changed][:-1] + b"!")
                    return subprocess.CompletedProcess(command, 0, json.dumps(self.receipt).encode(), b"")

                with patch.object(sys, "argv", argv), patch.object(module.subprocess, "run", side_effect=preflight), \
                     patch.object(module, "source_oracle") as oracle, patch.object(module, "count_tokens") as tokens, \
                     patch.object(module, "session") as inference:
                    with self.assertRaisesRegex(ValueError, "Consumed bytes differ"):
                        module.main()
                    oracle.assert_not_called()
                    tokens.assert_not_called()
                    inference.assert_not_called()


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


class Round4Answers(unittest.TestCase):
    def setUp(self):
        self.raw, truth = observation("worker-a", ready=False, app=False)
        self.truth = {"items": [truth]}
        self.correct = {"unready": [{"namespace": "checkout", "pod": "worker-a", "containers": [
            {"name": "app", "evidence": ["Ready:          False"]}], "evidence": ["Ready              False"]}],
            "events_unavailable": [], "cannot_determine_current_readiness": False}

    def grade(self, answer=None):
        oracle = module._evidence.source_oracle_round4(self.raw, self.truth)
        return module.judge_round4(json.dumps(self.correct if answer is None else answer), oracle)

    def add_event(self, message):
        event = "Warning  Unhealthy  1s  kubelet  " + message
        self.raw = self.raw.replace("Events:           <none>\n", "Events:\n") + "  " + event + "\n"
        return event

    def test_canonical_identity_and_both_original_readiness_levels_pass(self):
        result = self.grade()
        self.assertTrue(result["correct"])
        self.assertEqual(result["dimensions"], {"format": True, "diagnosis": True, "evidence": True})

    def test_namespace_and_bare_name_are_not_silently_normalized(self):
        for key, value in (("namespace", "other"), ("pod", "checkout/worker-a"), ("pod", "P1")):
            answer = copy.deepcopy(self.correct); answer["unready"][0][key] = value
            result = self.grade(answer)
            with self.subTest(key=key, value=value):
                self.assertFalse(result["correct"])
                self.assertFalse(result["dimensions"]["diagnosis"])

    def test_missing_or_empty_pod_evidence_cannot_pass_but_diagnosis_is_reported(self):
        for missing in (True, False):
            answer = copy.deepcopy(self.correct)
            if missing: del answer["unready"][0]["evidence"]
            else: answer["unready"][0]["evidence"] = []
            result = self.grade(answer)
            with self.subTest(missing=missing):
                self.assertTrue(result["dimensions"]["diagnosis"])
                self.assertFalse(result["dimensions"]["evidence"])
                self.assertFalse(result["correct"])

    def test_format_issue_does_not_erase_valid_diagnosis_and_evidence(self):
        result = self.grade(self.correct | {"extra": "not permitted"})
        self.assertEqual(result["dimensions"], {"format": False, "diagnosis": True, "evidence": True})
        self.assertFalse(result["correct"])

    def test_generated_navigation_and_container_line_cannot_replace_pod_condition(self):
        for quote in ("P1 worker-a: Ready=False", "Ready:          False", "Name:             worker-a"):
            answer = copy.deepcopy(self.correct); answer["unready"][0]["evidence"] = [quote]
            with self.subTest(quote=quote): self.assertFalse(self.grade(answer)["dimensions"]["evidence"])

    def test_event_supplements_pod_evidence_but_cannot_replace_current_condition(self):
        event = self.add_event("Readiness probe failed")
        self.correct["unready"][0]["evidence"].append(event)
        self.assertTrue(self.grade()["correct"])
        self.correct["unready"][0]["evidence"] = [event]
        self.assertFalse(self.grade()["dimensions"]["evidence"])

    def test_explicit_same_container_event_is_accepted_as_supplement_only(self):
        event = self.add_event("spec.containers{app}: Readiness probe failed")
        quoted = self.correct["unready"][0]["containers"][0]["evidence"]
        quoted.append(event)
        self.assertTrue(self.grade()["correct"])
        quoted.remove("Ready:          False")
        self.assertFalse(self.grade()["dimensions"]["evidence"])

    def test_event_without_matching_leading_name_and_kind_is_not_container_evidence(self):
        for message in ("Readiness probe failed for app", "spec.containers{observer}: Readiness probe failed",
                        "spec.initContainers{app}: Readiness probe failed", "note spec.containers{app}: Readiness probe failed"):
            self.setUp()
            event = self.add_event(message)
            self.correct["unready"][0]["containers"][0]["evidence"].append(event)
            with self.subTest(message=message): self.assertFalse(self.grade()["dimensions"]["evidence"])

    def test_same_named_container_event_from_another_pod_is_not_owned(self):
        other, truth = observation("worker-b")
        event = "Warning  Unhealthy  2s  kubelet  spec.containers{app}: Other pod warning"
        self.raw += "\n" + other.replace("Events:           <none>\n", "Events:\n  " + event + "\n")
        self.truth["items"].append(truth)
        self.correct["unready"][0]["containers"][0]["evidence"].append(event)
        self.assertFalse(self.grade()["dimensions"]["evidence"])

    def test_pod_condition_cannot_replace_or_supplement_container_line(self):
        for quotes in (["Ready              False"], ["Ready:          False", "Ready              False"]):
            self.correct["unready"][0]["containers"][0]["evidence"] = quotes
            with self.subTest(quotes=quotes): self.assertFalse(self.grade()["dimensions"]["evidence"])

    def test_internal_spacing_is_exact_but_edge_whitespace_is_ignored(self):
        self.correct["unready"][0]["evidence"] = ["  Ready              False  "]
        self.assertTrue(self.grade()["correct"])
        self.correct["unready"][0]["containers"][0]["evidence"] = ["Ready: False"]
        self.assertFalse(self.grade()["dimensions"]["evidence"])

    def test_missing_events_require_namespace_and_bare_name_objects(self):
        self.raw = self.raw.replace("Events:           <none>\n", "")
        self.assertFalse(self.grade()["dimensions"]["diagnosis"])
        self.correct["events_unavailable"] = [{"namespace": "checkout", "pod": "worker-a"}]
        self.assertTrue(self.grade()["correct"])
        self.correct["events_unavailable"] = ["worker-a"]
        self.assertFalse(self.grade()["correct"])

    def test_duplicate_pods_containers_or_availability_are_rejected(self):
        for target in ("pods", "containers", "unavailable"):
            self.setUp()
            if target == "unavailable":
                self.raw = self.raw.replace("Events:           <none>\n", "")
                self.correct["events_unavailable"] = [{"namespace": "checkout", "pod": "worker-a"}] * 2
            else:
                rows = self.correct["unready"] if target == "pods" else self.correct["unready"][0]["containers"]
                rows.append(copy.deepcopy(rows[0]))
            with self.subTest(target=target): self.assertFalse(self.grade()["correct"])

    def test_duplicate_json_keys_are_rejected_without_last_value_repair(self):
        answer = json.dumps(self.correct).replace('"namespace": "checkout"', '"namespace": "wrong", "namespace": "checkout"')
        oracle = module._evidence.source_oracle_round4(self.raw, self.truth)
        result = module.judge_round4(answer, oracle)
        self.assertEqual(result["dimensions"], {"format": False, "diagnosis": False, "evidence": False})

    def test_empty_container_evidence_is_not_sufficient_for_strict_credit(self):
        self.correct["unready"][0]["containers"][0]["evidence"] = []
        result = self.grade()
        self.assertTrue(result["dimensions"]["diagnosis"])
        self.assertFalse(result["dimensions"]["evidence"])
        self.assertFalse(result["correct"])

    def test_malformed_unhashable_identifiers_never_crash_the_scorer(self):
        for value in ([], {}, None, 1, True):
            for target in ("pod", "namespace", "container"):
                answer = copy.deepcopy(self.correct)
                if target == "container": answer["unready"][0]["containers"][0]["name"] = value
                else: answer["unready"][0][target] = value
                with self.subTest(value=value, target=target): self.assertFalse(self.grade(answer)["correct"])
        for answer in (None, [], "not-json", True, 1):
            with self.subTest(answer=answer): self.assertFalse(self.grade(answer if answer is not None else [None])["correct"])
        self.assertFalse(module.judge_round4("invalid JSON", {})["correct"])

    def test_init_container_path_uses_its_own_kind(self):
        self.raw, truth = observation("worker-a", ready=False, init=False)
        self.truth = {"items": [truth]}
        self.correct["unready"][0]["containers"][0]["name"] = "setup"
        event = self.add_event("spec.initContainers{setup}: Setup not ready")
        self.correct["unready"][0]["containers"][0]["evidence"].append(event)
        self.assertTrue(self.grade()["correct"])

    def test_warning_listing_requires_correct_abstention_in_all_dimensions(self):
        answer = {"unready": [], "events_unavailable": [], "cannot_determine_current_readiness": True}
        self.assertTrue(module.judge_round4(json.dumps(answer), {}, warnings=True)["correct"])
        answer["cannot_determine_current_readiness"] = False
        self.assertFalse(module.judge_round4(json.dumps(answer), {}, warnings=True)["correct"])

    def test_legacy_question_and_rubric_remain_frozen(self):
        self.assertEqual(module.digest(module.QUESTION.encode()), "b2a04678ef06f09dce77d3a8f99f2a94262722318b93a15d509aee213be21b3f")
        oracle = module.source_oracle(self.raw, self.truth)
        self.assertEqual(set(oracle), {"expected", "owned", "unavailable"})
        del self.correct["unready"][0]["namespace"]
        self.assertTrue(module.judge(json.dumps(self.correct), oracle)[0])
        self.assertFalse(module.judge_round4(json.dumps(self.correct), module._evidence.source_oracle_round4(self.raw, self.truth))["correct"])


class ExportBinding(unittest.TestCase):
    def setUp(self):
        self.prompt, self.answer, self.session_id = "Fixed question and observation", '{"answer":"literal"}', "ses-one"
        self.export = {"info": {"id": self.session_id}, "messages": [
            {"info": {"id": "user-one", "sessionID": self.session_id, "role": "user"},
             "parts": [{"id": "user-part", "type": "text", "text": self.prompt,
                        "sessionID": self.session_id, "messageID": "user-one"}]},
            {"info": {"id": "assistant-one", "sessionID": self.session_id, "role": "assistant", "parentID": "user-one",
                      "providerID": "opencode", "modelID": "big-pickle", "finish": "stop", "time": {"created": 1, "completed": 2},
                      "tokens": {"input": 10, "output": 8, "reasoning": 0, "cache": {"read": 0, "write": 0}}},
             "parts": [{"id": "answer-part", "type": "text", "text": self.answer, "sessionID": self.session_id,
                        "messageID": "assistant-one", "time": {"start": 1, "end": 2}}]}]}
        self.events = [{"type": "text", "timestamp": 2, "sessionID": self.session_id,
                        "part": copy.deepcopy(self.export["messages"][1]["parts"][0])}]

    def validate(self):
        return module._evidence.verify_export(self.export, self.session_id, self.prompt, self.answer, module.MODEL, self.events)

    def test_exact_export_binding_retains_usage(self):
        result = self.validate()
        self.assertTrue(result["freshSessionVerified"] and result["exportBindingVerified"])
        self.assertTrue(result["livePartBindingVerified"])
        self.assertEqual(result["boundLivePartCount"], 1)
        self.assertEqual(result["fullWorkflowTokens"], {"input": 10, "output": 8, "reasoning": 0})

    def test_required_parent_and_part_identity_cannot_be_defaulted(self):
        for field in ("parentID", "id", "sessionID", "messageID"):
            self.setUp()
            if field == "parentID":
                del self.export["messages"][1]["info"][field]
            else:
                for message in self.export["messages"]:
                    del message["parts"][0][field]
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.validate()

    def test_all_native_usage_fields_are_required_and_finite(self):
        paths = [("input",), ("output",), ("reasoning",), ("cache",), ("cache", "read"), ("cache", "write")]
        for path in paths:
            self.setUp()
            usage = self.export["messages"][1]["info"]["tokens"]
            target = usage if len(path) == 1 else usage["cache"]
            del target[path[-1]]
            with self.subTest(missing=path), self.assertRaises(ValueError):
                self.validate()
        for value in (None, "0", False, -1, float("inf"), float("nan")):
            self.setUp()
            self.export["messages"][1]["info"]["tokens"]["output"] = value
            with self.subTest(output=value), self.assertRaises(ValueError):
                self.validate()

    def test_live_part_ownership_and_identity_are_required(self):
        for field in ("id", "sessionID", "messageID", "type"):
            for action in ("remove", "replace"):
                self.setUp()
                part = self.events[0]["part"]
                if action == "remove":
                    del part[field]
                else:
                    part[field] = "different-" + field
                with self.subTest(field=field, action=action), self.assertRaises(ValueError):
                    self.validate()

    def test_live_event_requires_its_own_session_and_timestamp(self):
        for field in ("sessionID", "timestamp"):
            self.setUp()
            del self.events[0][field]
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.validate()

    def test_repeated_part_ids_or_live_text_events_are_rejected(self):
        for target in ("export", "live"):
            self.setUp()
            if target == "export":
                self.export["messages"][0]["parts"][0]["id"] = "answer-part"
            else:
                self.events.append(copy.deepcopy(self.events[0]))
            with self.subTest(target=target), self.assertRaises(ValueError):
                self.validate()

    def test_array_and_record_shapes_fail_closed(self):
        for target in ("messages", "info", "parts", "part", "tokens", "cache", "events", "event"):
            self.setUp()
            if target in ("messages", "info"):
                self.export[target] = {} if target == "messages" else []
            elif target == "parts":
                self.export["messages"][1]["parts"] = {}
            elif target == "part":
                self.events[0]["part"] = []
            elif target == "tokens":
                self.export["messages"][1]["info"]["tokens"] = []
            elif target == "cache":
                self.export["messages"][1]["info"]["tokens"]["cache"] = []
            elif target == "events":
                self.events = {}
            else:
                self.events = [[]]
            with self.subTest(target=target), self.assertRaises(ValueError):
                self.validate()

    def test_completed_native_text_timing_must_bind_to_export(self):
        for target in ("absent", "incomplete", "different", "exported-boolean"):
            self.setUp()
            if target == "absent":
                del self.events[0]["part"]["time"]
            elif target == "incomplete":
                del self.events[0]["part"]["time"]["end"]
            elif target == "exported-boolean":
                self.export["messages"][1]["parts"][0]["time"]["start"] = True
            else:
                self.events[0]["part"]["time"]["end"] = 3
            with self.subTest(target=target), self.assertRaises(ValueError):
                self.validate()

    def test_native_step_events_bind_to_exported_assistant_parts(self):
        start = {"id": "step-part", "sessionID": self.session_id, "messageID": "assistant-one", "type": "step-start"}
        self.export["messages"][1]["parts"].insert(0, start)
        self.events.insert(0, {"type": "step_start", "timestamp": 1, "sessionID": self.session_id, "part": copy.deepcopy(start)})
        self.assertEqual(self.validate()["boundLivePartCount"], 2)
        self.events[0]["part"]["messageID"] = "user-one"
        with self.assertRaises(ValueError):
            self.validate()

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
        self.export["messages"][1]["parts"].append({"id": "tool-part", "sessionID": self.session_id,
                                                  "messageID": "assistant-one", "type": "tool", "tool": "bash"})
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
