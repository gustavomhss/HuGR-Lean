#!/usr/bin/env python3
"""Offline r2 controls; synthetic objects and mocked HTTP only.

MIT tests adapted from kubectl-pods-json-v2-k3-test.py at
8579d242094a38892a64b6530d74515472cb8b50 for the separate campaign/question.
"""
import copy
import hashlib
import importlib.util
import json
from pathlib import Path
import random
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest import mock

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("v2_k3", Path(__file__).with_name("kubectl-pods-json-v2-k3-r2.py"))
k3 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(k3)
evidence = k3.evidence


def cases_and_plan():
    cases = {}
    for name in evidence.CASES:
        texts = {arm: name + ":" + arm for arm in k3.ARMS}
        cases[name] = {"texts": texts, "oracle": {"unready": [], "pods": 2, "document": {"items": []}},
            "records": {arm: {"path": name + ".txt", "tokens": 10, "bytes": len(text),
                              "sha256": k3.digest(text.encode())} for arm, text in texts.items()},
            "tokenGate": True, "target70Passed": True, "target90Passed": False,
            "reductionTokens": 0.75, "renderBudgetMs": 4, "renderLatencyMs": {"samples": [4] * 11}, "sameDeploymentRolloutVerified": True}
    trials = [{"case": name, "renderer": arm, "repetition": repetition}
              for name in evidence.CASES for repetition in range(1, 6) for arm in k3.ARMS]
    random.Random(69819).shuffle(trials)
    values = {name: {key: value for key, value in row.items() if key != "texts"} for name, row in cases.items()}
    plan = {"candidateSha": "a" * 40, "cases": values, "compatibilityCases": values,
            "trials": trials, "model": k3.MODEL, "settings": k3.SETTINGS, "maximumRequests": 30}
    records = evidence.protocol_records()
    plan.update({"schema": "hugr-lean/kubectl-pods-json-v2-k3-r2-plan/1", "campaignId": evidence.CAMPAIGN,
        "budget": records["campaign"]["budget"], "previousCampaign": records["campaign"]["previousCampaign"],
        "question": records["question"]["question"], "questionSha256": k3.digest(records["question"]["question"].encode()),
        "questionProtocol": {"path": evidence.QUESTION_RECORD, "sha256": records["questionProtocolSha256"]},
        "campaignRecord": {"path": evidence.CAMPAIGN_RECORD, "sha256": records["campaignSha256"]},
        "endpoint": evidence.legacy.ENDPOINT, "activationAllowed": False})
    return cases, plan


def good_results(plan):
    return [{**slot, "status": "correct", "correct": True, "requests": 1,
             "timeToCorrectMs": 10 if slot["renderer"] == "native" else 5,
             "dimensions": {"format": True, "diagnosis": True, "evidence": True}}
            for slot in plan["trials"]]


class TimingControls(unittest.TestCase):
    def setUp(self):
        self.cases, self.plan = cases_and_plan()
        self.results = good_results(self.plan)

    def summary(self):
        return k3.summarize(self.cases, self.results)["cart"]

    def test_render_budget_can_reverse_http_gain(self):
        self.assertTrue(self.summary()["candidateVersusNativePassed"])
        self.cases["cart"]["renderBudgetMs"] = 6
        self.assertFalse(self.summary()["candidateVersusNativePassed"])

    def test_equal_time_cannot_pass(self):
        self.cases["cart"]["renderBudgetMs"] = 5
        self.assertFalse(self.summary()["candidateVersusNativePassed"])

    def test_incomplete_slots_count_as_unavailable_and_60000_ms(self):
        self.results = [row for row in self.results if not
                        (row["case"] == "cart" and row["renderer"] == "candidate" and row["repetition"] > 2)]
        row = self.summary()["candidate"]
        self.assertEqual((row["attempted"], row["unattempted"], row["correctnessDenominator"]), (2, 3, 5))
        self.assertEqual(row["medianHttpTimeToCorrectMs"], 60000)
        self.assertEqual(row["wrongOrUnavailable"], 3)
        self.assertFalse(self.summary()["candidateVersusNativePassed"])

    def test_wrong_time_is_penalized_even_if_record_claims_fast_time(self):
        for row in self.results:
            if row["case"] == "cart" and row["renderer"] == "candidate" and row["repetition"] <= 3:
                row.update(status="wrong", correct=False, timeToCorrectMs=1)
        self.assertEqual(self.summary()["candidate"]["medianHttpTimeToCorrectMs"], 60000)
        self.assertFalse(self.summary()["candidateVersusNativePassed"])

    def test_lower_correctness_cannot_pass_with_faster_median(self):
        row = next(row for row in self.results if row["case"] == "cart" and row["renderer"] == "candidate")
        row.update(status="wrong", correct=False, timeToCorrectMs=60000)
        self.assertEqual(self.summary()["candidate"]["medianHttpTimeToCorrectMs"], 5)
        self.assertFalse(self.summary()["candidateVersusNativePassed"])

    def test_duplicate_repetition_is_rejected(self):
        self.results.append(copy.deepcopy(self.results[0]))
        with self.assertRaisesRegex(ValueError, "trial slot"):
            self.summary()

    def test_token_floor_and_target_remain_separate(self):
        self.cases["cart"]["target70Passed"] = False
        self.assertTrue(self.summary()["candidateVersusNativePassed"])
        self.cases["cart"]["tokenGate"] = False
        self.assertFalse(self.summary()["candidateVersusNativePassed"])

    def test_unknown_usage_is_not_estimated_as_zero_consumption(self):
        rows = [{"responseIdentityVerified": True, "providerUsage":
                 {"prompt_tokens": 10, "completion_tokens": 5, "total_tokens": 15, "cost": 0}},
                {"status": "interrupted", "requests": 1}]
        usage = k3.reported_usage(rows)
        self.assertEqual(usage["totalTokens"], 15)
        self.assertEqual(usage["responsesWithUnknownUsage"], 1)


class ProvenanceControls(unittest.TestCase):
    def test_portable_input_hash_bytes_and_path_containment(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            metrics = root / "artifact" / "measurements" / "metrics.json"
            metrics.parent.mkdir(parents=True)
            source = root / "artifact" / "captures" / "pods.json"
            source.parent.mkdir()
            source.write_bytes(b"native\r\n")
            record = {"path": "../captures/pods.json", "bytes": 8, "sha256": k3.digest(b"native\r\n"), "tokens": 3}
            self.assertEqual(evidence.checked(record, metrics), "native\r\n")
            source.write_bytes(b"native\n")
            with self.assertRaisesRegex(ValueError, "bytes or hash"):
                evidence.checked(record, metrics)
            record["path"] = str(source)
            with self.assertRaisesRegex(ValueError, "relative"):
                evidence.checked(record, metrics)
            record["path"] = "../../outside.json"
            with self.assertRaisesRegex(ValueError, "escapes"):
                evidence.checked(record, metrics)

    def test_symlink_cannot_escape_artifact(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            metrics = root / "artifact" / "measurements" / "metrics.json"
            metrics.parent.mkdir(parents=True)
            source = root / "outside.json"
            source.write_bytes(b"x")
            (metrics.parent / "link").symlink_to(source)
            with self.assertRaisesRegex(ValueError, "escapes"):
                evidence.checked({"path": "link", "bytes": 1, "sha256": k3.digest(b"x"), "tokens": 1}, metrics)

    def test_render_samples_cannot_understate_budget(self):
        render = {"samples": [12] + [2] * 10, "cold": 12, "warmMedian": 2, "worstObserved": 12, "gateBudget": 12}
        self.assertEqual(evidence.render_budget({"renderLatencyMs": render}), 12)
        render["gateBudget"] = 2
        with self.assertRaisesRegex(ValueError, "render budget"):
            evidence.render_budget({"renderLatencyMs": render})

    def test_completed_init_misclassification_stops_before_requests(self):
        pod = {"metadata": {"name": "pod-a", "namespace": "cart"},
               "spec": {"containers": [{"name": "app"}], "initContainers": [{"name": "setup"}]},
               "status": {"conditions": [{"type": "Ready", "status": "False"}],
                   "containerStatuses": [{"name": "app", "ready": False, "state": {"running": {}}}],
                   "initContainerStatuses": [{"name": "setup", "ready": False,
                                               "state": {"terminated": {"exitCode": 0}}}]}}
        with self.assertRaisesRegex(ValueError, "completed init"):
            evidence.oracle_for(json.dumps({"kind": "PodList", "items": [pod]}))

    def test_missing_current_container_status_stops_before_requests(self):
        pod = {"metadata": {"name": "pod-a", "namespace": "cart"},
               "spec": {"containers": [{"name": "app"}]},
               "status": {"conditions": [{"type": "Ready", "status": "False"}], "containerStatuses": []}}
        with self.assertRaisesRegex(ValueError, "exactly one current status"):
            evidence.oracle_for(json.dumps({"kind": "PodList", "items": [pod]}))


class PairedCaptureControls(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.catalog = {"data": {"id": k3.MODEL, "endpoints": [{"tag": "nvidia", "pricing":
                         {"prompt": "0", "completion": "0"}}]}}
        self.args = SimpleNamespace(metrics=root / "primary.json", compatibility_metrics=root / "compat.json",
                                    tokenizer_deps=root / "deps", model_endpoints=root / "catalog.json")
        self.cases, _ = cases_and_plan()
        provenance = {"frozenSourceHashes": {"source": "1" * 64}, "captureDesignSha256": evidence.protocol_records()["campaign"]["holdoutDesign"]["sha256"],
                      "cases": list(evidence.CASES), "freezeRecord":
                      {"sha256": k3.digest((evidence.ROOT / evidence.FREEZE_RECORD).read_bytes())}}
        records = evidence.protocol_records()
        provenance.update(campaignId=evidence.CAMPAIGN, questionProtocolSha256=records["questionProtocolSha256"],
                          campaignRecordSha256=records["campaignSha256"])
        self.primary = {"captureProvenance": {"value": provenance}}
        self.compatibility = copy.deepcopy(self.primary)

    def prepare(self):
        self.args.model_endpoints.write_text(json.dumps(self.catalog))
        receipts = [(self.cases, self.primary, {"client": evidence.CLIENTS[0]}),
                    (self.cases, self.compatibility, {"client": evidence.CLIENTS[1]})]
        with mock.patch.object(evidence, "runtime_sources", return_value={"source": "1" * 64}), \
                mock.patch.object(evidence, "git", return_value="a" * 40), \
                mock.patch.object(evidence, "load_measurements", side_effect=receipts):
            return evidence.prepare(self.args)

    def test_valid_pair_prepares_exact_thirty_unique_fixed_slots(self):
        _, plan = self.prepare()
        self.assertEqual(len(plan["trials"]), 30)
        self.assertEqual(len({tuple(sorted(row.items())) for row in plan["trials"]}), 30)
        self.assertEqual(plan["primaryClient"], "v1.37.0")
        self.assertEqual(plan["compatibilityClient"], "v1.32.2")
        self.assertEqual(plan["question"], evidence.protocol_records()["question"]["question"])
        self.assertEqual(plan["settings"], k3.SETTINGS)

    def test_client_design_mismatch_blocks_plan(self):
        self.compatibility["captureProvenance"]["value"]["captureDesignSha256"] = "3" * 64
        with self.assertRaisesRegex(ValueError, "capture design or freeze differs"):
            self.prepare()

    def test_client_frozen_source_mismatch_blocks_plan(self):
        self.compatibility["captureProvenance"]["value"]["frozenSourceHashes"]["source"] = "4" * 64
        with self.assertRaisesRegex(ValueError, "capture design or freeze differs"):
            self.prepare()

    def test_changed_freeze_receipt_blocks_plan(self):
        for report in (self.primary, self.compatibility):
            report["captureProvenance"]["value"]["freezeRecord"]["sha256"] = "5" * 64
        with self.assertRaisesRegex(ValueError, "pre-holdout freeze"):
            self.prepare()

    def test_old_exposed_holdout_cannot_be_relabeled(self):
        for report in (self.primary, self.compatibility):
            report["captureProvenance"]["value"]["cases"] = ["cart", "fulfillment"]
        with self.assertRaisesRegex(ValueError, "reserved workload design"):
            self.prepare()

    def test_paid_route_blocks_plan(self):
        self.catalog["data"]["endpoints"][0]["pricing"]["completion"] = "0.1"
        with self.assertRaisesRegex(ValueError, "zero-price"):
            self.prepare()

    def test_different_model_blocks_plan(self):
        self.catalog["data"]["id"] = "unapproved-model"
        with self.assertRaisesRegex(ValueError, "fixed model"):
            self.prepare()

    def test_public_plan_hashes_full_oracle_without_publishing_raw_values(self):
        private = "unique-raw-private-field-must-stay-in-capture-artifacts"
        oracle = self.cases["dispatch"]["oracle"]
        oracle["document"]["privateField"] = private
        oracle["unready"] = [{"pod": private, "containers": [{"name": private}]}]
        self.cases["dispatch"]["texts"]["native"] = private
        runtime, plan = self.prepare()
        self.assertEqual(runtime["dispatch"]["oracle"]["document"]["privateField"], private)
        self.assertNotIn(private.encode(), k3.encoded(plan))
        identity = plan["cases"]["dispatch"]["oracle"]
        self.assertEqual(identity, {"sha256": k3.digest(k3.encoded(oracle)), "pods": 2,
                                    "unreadyPods": 1, "unreadyContainers": 1})
        oracle["document"]["privateField"] = private + "-changed"
        _, changed_plan = self.prepare()
        self.assertNotEqual(changed_plan["cases"]["dispatch"]["oracle"]["sha256"], identity["sha256"])
        self.assertNotIn(private.encode(), k3.encoded(changed_plan))


class RelocationControls(unittest.TestCase):
    def test_identical_bundle_and_catalog_bytes_have_same_plan_in_two_roots(self):
        with tempfile.TemporaryDirectory() as directory:
            first, second = (Path(directory) / name for name in ("download", "ci-runner"))
            freeze_hash = k3.digest((evidence.ROOT / evidence.FREEZE_RECORD).read_bytes())
            for client, folder in zip(evidence.CLIENTS, ("primary", "compatibility")):
                root = first / folder
                (root / "measurements").mkdir(parents=True)
                rows = []
                for name in evidence.CASES:
                    capture = root / "captures" / name
                    capture.mkdir(parents=True)
                    pod = lambda index: {"metadata": {"namespace": name, "name": "pod-" + str(index)},
                        "spec": {"containers": []}, "status": {"conditions": [{"type": "Ready", "status": "True"}]}}
                    native = json.dumps({"kind": "PodList", "items": [pod(1), pod(2)]}).encode()
                    view, warning = (evidence.HINT + "\nview").encode(), b"Warning events\n"
                    (capture / "pods.json").write_bytes(native)
                    (capture / "warnings.txt").write_bytes(warning)
                    (root / "measurements" / (name + ".view.txt")).write_bytes(view)
                    record = lambda path, data, tokens: {"path": path, "bytes": len(data),
                                                         "sha256": k3.digest(data), "tokens": tokens}
                    rows.append({"id": name, "admitted": True, "sameDeploymentRolloutVerified": True,
                        "original": record("../captures/" + name + "/pods.json", native, 1200),
                        "view": record(name + ".view.txt", view, 300),
                        "warnings": record("../captures/" + name + "/warnings.txt", warning, 30),
                        "floor40Passed": True, "target70Passed": True, "target90Passed": False,
                        "reductionTokens": 0.75, "renderLatencyMs": {"samples": [4] * 11, "cold": 4,
                            "warmMedian": 4, "gateBudget": 4, "worstObserved": 4}})
                report = {"campaignId": evidence.CAMPAIGN, "schema": "hugr-lean/kubectl-pods-json-v2-k3-r2-metrics/1", "candidateSha": "a" * 40,
                    "artifactPathBase": "metrics-directory", "workingTreeDirty": False,
                    "frozenCodecSha": evidence.FREEZE, "unchangedFromFreeze": True,
                    "tokenizer": evidence.TOKENIZER, "sourceHashes": {"source": "1" * 64}, "inputs": rows,
                    "captureProvenance": {"value": {"schema": "hugr-lean/kubectl-pods-json-v2-k3-r2-provenance/1",
                        "campaignId": evidence.CAMPAIGN, "questionProtocolSha256": evidence.protocol_records()["questionProtocolSha256"],
                        "campaignRecordSha256": evidence.protocol_records()["campaignSha256"],
                        "kubectl": {"clientVersion": {"gitVersion": client}}, "frozenCodecSha": evidence.FREEZE,
                        "unchangedFromFreeze": True, "frozenSourceHashes": {}, "captureDesignSha256": evidence.protocol_records()["campaign"]["holdoutDesign"]["sha256"],
                        "cases": list(evidence.CASES), "freezeRecord": {"sha256": freeze_hash}}}}
                (root / "measurements" / "metrics.json").write_bytes(k3.encoded(report))
            catalog = k3.encoded({"data": {"id": k3.MODEL, "endpoints": [{"tag": "nvidia",
                                          "pricing": {"prompt": "0", "completion": "0"}}]}})
            (first / "catalog.json").write_bytes(catalog)
            shutil.copytree(first, second)

            def verify(command, **kwargs):
                data = Path(command[-2]).read_bytes()
                receipt = {"schema": "hugr-lean/kubectl-pods-json-v2-k3-r2-input-verification/1",
                    "candidateSha": "a" * 40, "metricsSha256": k3.digest(data), "inputs":
                    [{"id": name, "freshReplay": True, "independentRecovery": True,
                      "sourceEvidenceVerified": True, "sameDeploymentRolloutVerified": True} for name in evidence.CASES]}
                return SimpleNamespace(stdout=k3.encoded(receipt))

            plans = []
            for root in (first, second):
                args = SimpleNamespace(metrics=root / "primary/measurements/metrics.json",
                    compatibility_metrics=root / "compatibility/measurements/metrics.json",
                    tokenizer_deps=root / "tokenizer", model_endpoints=root / "catalog.json")
                with mock.patch.object(evidence, "runtime_sources", return_value={"source": "1" * 64}), \
                        mock.patch.object(evidence, "git", return_value="a" * 40), \
                        mock.patch.object(evidence, "committed_sources", return_value={"source": "1" * 64}), \
                        mock.patch.object(evidence.subprocess, "run", side_effect=verify):
                    plans.append(evidence.prepare(args)[1])
            self.assertEqual(k3.digest(k3.encoded(plans[0])), k3.digest(k3.encoded(plans[1])))
            self.assertNotIn(str(first).encode(), k3.encoded(plans[0]))
            self.assertNotIn(str(second).encode(), k3.encoded(plans[1]))
            def failed_rollout(command, **kwargs):
                result = json.loads(verify(command, **kwargs).stdout)
                result["inputs"][0]["sameDeploymentRolloutVerified"] = False
                return SimpleNamespace(stdout=k3.encoded(result))
            # Stored metrics still claim success; the fresh native replay overrules them.
            with mock.patch.object(evidence, "runtime_sources", return_value={"source": "1" * 64}), \
                    mock.patch.object(evidence, "git", return_value="a" * 40), \
                    mock.patch.object(evidence, "committed_sources", return_value={"source": "1" * 64}), \
                    mock.patch.object(evidence.subprocess, "run", side_effect=failed_rollout):
                with self.assertRaisesRegex(ValueError, "Independent replay"):
                    evidence.prepare(args)


class ExecutionControls(unittest.TestCase):
    def setUp(self):
        self.cases, self.plan = cases_and_plan()
        self.temp = tempfile.TemporaryDirectory()
        self.output = Path(self.temp.name) / "campaign"
        self.addCleanup(self.temp.cleanup)

    def successful_trial(self, area, *args):
        area.mkdir(parents=True, mode=0o700)
        return {"status": "correct", "correct": True, "requests": 1, "timeToCorrectMs": 10,
                "generationId": area.name, "responseIdentityVerified": True}

    def journal(self):
        return [json.loads(line) for line in (self.output / "attempts.jsonl").read_text().splitlines()]

    def test_provider_failure_stops_once_and_preserves_all_missing_slots(self):
        def failure(area, *args):
            area.mkdir(parents=True, mode=0o700)
            return {"status": "provider_blocked", "correct": False, "requests": 1, "timeToCorrectMs": 60000}
        with mock.patch.object(k3.transport, "trial", side_effect=failure) as trial:
            result = k3.execute(self.cases, self.plan, self.output, "offline-test-credential")
        self.assertEqual(trial.call_count, 1)
        self.assertEqual((result["attempted"], result["unattempted"], result["K3"]), (1, 29, "NOT_PASSED"))
        self.assertFalse(result["activationAllowed"])
        self.assertEqual(result["providerUsage"]["responsesWithUnknownUsage"], 1)
        self.assertEqual([row["event"] for row in self.journal()],
                         ["campaign_started", "attempt_reserved", "attempt_finished", "campaign_finished"])

    def test_interrupted_request_keeps_unknown_receipt_without_retry(self):
        def interruption(area, *args):
            area.mkdir(parents=True, mode=0o700)
            (area / "result.json").write_text('{"status":"request_in_flight","requests":1}')
            raise KeyboardInterrupt()
        with mock.patch.object(k3.transport, "trial", side_effect=interruption) as trial:
            with self.assertRaises(KeyboardInterrupt):
                k3.execute(self.cases, self.plan, self.output, "offline-test-credential")
        result = json.loads((self.output / "results.json").read_text())
        self.assertEqual(trial.call_count, 1)
        self.assertEqual(result["requestsAttemptedOrOutcomeUnknown"], 1)
        self.assertEqual(result["trials"][0]["providerOutcome"], "unknown")
        self.assertEqual(self.journal()[-1]["event"], "attempt_interrupted")
        receipt = next((self.output / "trials").glob("*/result.json"))
        self.assertEqual(json.loads(receipt.read_text())["status"], "request_in_flight")

    def test_sigkill_before_or_after_inflight_receipt_keeps_reserved_unknown_slot(self):
        script = """
import importlib.util,os,signal,sys
from pathlib import Path
sys.dont_write_bytecode=True
s=importlib.util.spec_from_file_location('offline_kill_control',sys.argv[1])
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
k3=m.k3
def killed(area,*args):
    if sys.argv[3]=='with-receipt':
        area.mkdir(parents=True)
        (area/'result.json').write_text('{"status":"request_in_flight","requests":1}')
    os.kill(os.getpid(),signal.SIGKILL)
k3.transport.trial=killed
cases,plan=m.cases_and_plan()
k3.execute(cases,plan,Path(sys.argv[2]),'offline-only-no-network')
"""
        for variant in ("before-receipt", "with-receipt"):
            output = Path(self.temp.name) / variant
            child = subprocess.run([sys.executable, "-c", script, str(Path(__file__).resolve()), str(output), variant],
                                   capture_output=True, text=True, timeout=20)
            self.assertEqual(child.returncode, -9)
            result = json.loads((output / "results.json").read_text())
            self.assertEqual((result["attempted"], result["requestsAttemptedOrOutcomeUnknown"], result["unattempted"]),
                             (1, 1, 29))
            self.assertEqual(len(result["trials"]), 1)
            self.assertEqual(result["trials"][0]["status"], "request_reserved")
            self.assertEqual(result["trials"][0]["networkTransmission"], "not_confirmed")
            self.assertFalse(result["complete"])
            self.assertEqual(result["K3"], "NOT_PASSED")
            journal = [json.loads(line) for line in (output / "attempts.jsonl").read_text().splitlines()]
            self.assertEqual(journal[-1]["event"], "attempt_reserved")

    def test_existing_directory_cannot_replay_any_attempt(self):
        self.output.mkdir()
        with mock.patch.object(k3.transport, "trial") as trial:
            with self.assertRaisesRegex(ValueError, "never resume"):
                k3.execute(self.cases, self.plan, self.output, "offline-test-credential")
        trial.assert_not_called()

    def test_duplicate_provider_generation_stops_second_attempt(self):
        def duplicate(area, *args):
            result = self.successful_trial(area)
            result["generationId"] = "same-generation"
            return result
        with mock.patch.object(k3.transport, "trial", side_effect=duplicate) as trial, mock.patch.object(k3.time, "sleep"):
            result = k3.execute(self.cases, self.plan, self.output, "offline-test-credential")
        self.assertEqual(trial.call_count, 2)
        self.assertEqual(result["stopReason"], "invalid_provider_evidence")
        self.assertFalse(result["trials"][-1]["responseIdentityVerified"])

    def test_attempt_journal_hash_chain_and_read_only_plan(self):
        with mock.patch.object(k3.transport, "trial", side_effect=self.successful_trial), mock.patch.object(k3.time, "sleep"):
            result = k3.execute(self.cases, self.plan, self.output, "offline-test-credential")
        previous = None
        for number, row in enumerate(self.journal(), 1):
            observed = row.pop("sha256")
            self.assertEqual(row["sequence"], number)
            self.assertEqual(row["previousSha256"], previous)
            raw = json.dumps(row, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
            self.assertEqual(observed, hashlib.sha256(raw).hexdigest())
            previous = observed
        self.assertEqual(result["journalHeadSha256"], previous)
        self.assertEqual((self.output / "plan.json").read_bytes(), k3.encoded(self.plan))
        self.assertEqual(result["attempted"], 30)

    def test_full_success_preserves_activation_boundary_and_supplemental_usage(self):
        def trial(area, observation, *args):
            result = self.successful_trial(area)
            result["timeToCorrectMs"] = 50 if observation.endswith(":native") else 10
            result["providerUsage"] = {"prompt_tokens": 10, "completion_tokens": 5, "total_tokens": 15, "cost": 0}
            return result
        with mock.patch.object(k3.transport, "trial", side_effect=trial), mock.patch.object(k3.time, "sleep"):
            result = k3.execute(self.cases, self.plan, self.output, "offline-test-credential")
        self.assertEqual(result["K3"], "PASS")
        self.assertFalse(result["activationAllowed"])
        self.assertEqual(result["providerUsage"]["totalTokens"], 450)
        self.assertEqual(result["providerUsage"]["responsesWithUnknownUsage"], 0)

    def test_changed_reviewed_plan_hash_blocks_before_execution(self):
        argv = ["runner", "--metrics", "metrics", "--compatibility-metrics", "compat", "--tokenizer-deps", "deps",
                "--model-endpoints", "catalog", "--output", str(self.output), "--approved-plan-sha", "bad"]
        with mock.patch.object(k3.evidence, "prepare", return_value=(self.cases, self.plan)), \
                mock.patch.object(sys, "argv", argv), mock.patch.object(k3, "execute") as execute:
            with self.assertRaisesRegex(ValueError, "Reviewed plan hash differs"):
                k3.main()
        execute.assert_not_called()
        self.assertFalse(self.output.exists())

    def test_prepare_only_makes_no_network_request(self):
        argv = ["runner", "--metrics", "metrics", "--compatibility-metrics", "compat", "--tokenizer-deps", "deps",
                "--model-endpoints", "catalog", "--output", str(self.output), "--prepare-only"]
        with mock.patch.object(k3.evidence, "prepare", return_value=(self.cases, self.plan)), \
                mock.patch.object(sys, "argv", argv), mock.patch.object(k3, "execute") as execute:
            k3.main()
        execute.assert_not_called()
        self.assertEqual((self.output / "plan.json").read_bytes(), k3.encoded(self.plan))
        self.assertFalse((self.output / "attempts.jsonl").exists())

    def test_preflight_children_do_not_inherit_model_credential(self):
        def prepare(_):
            self.assertNotIn("OPENROUTER_API_KEY", k3.os.environ)
            observed = subprocess.check_output([sys.executable, "-c",
                "import os;print('OPENROUTER_API_KEY' in os.environ)"], text=True).strip()
            self.assertEqual(observed, "False")
            return self.cases, self.plan
        argv = ["runner", "--metrics", "metrics", "--compatibility-metrics", "compat", "--tokenizer-deps", "deps",
                "--model-endpoints", "catalog", "--output", str(self.output),
                "--approved-plan-sha", k3.digest(k3.encoded(self.plan))]
        with mock.patch.dict(k3.os.environ, {"OPENROUTER_API_KEY": "offline-test-credential"}), \
                mock.patch.object(k3.evidence, "prepare", side_effect=prepare), mock.patch.object(sys, "argv", argv), \
                mock.patch.object(k3, "execute", return_value={"complete": True}) as execute:
            k3.main()
        self.assertEqual(execute.call_args.args[-1], "offline-test-credential")


class R2BoundaryControls(unittest.TestCase):
    def test_common_question_changes_only_user_question_and_never_mutates_frozen_judge(self):
        question = evidence.protocol_records()["question"]["question"]
        original = evidence.scoring.QUESTION
        self.assertNotEqual(question, original)
        self.assertTrue(question.startswith(original + " "))
        for arm in k3.ARMS:
            observation = "SYNTHETIC_" + arm
            expected = k3.transport.legacy.request_body(observation)
            actual = k3.transport.request_body(observation, question)
            expected["messages"][1]["content"] = question + "\n\nBEGIN OBSERVATION\n" + observation + "\nEND OBSERVATION"
            self.assertEqual(actual, expected)
            self.assertEqual(actual["messages"][1]["content"].split("\n\nBEGIN OBSERVATION\n")[0], question)
        self.assertEqual(evidence.scoring.QUESTION, original)
        self.assertEqual(k3.transport.scoring.QUESTION, original)

    def test_frozen_judge_still_rejects_extra_pod_scope_object_root_and_wrong_literal(self):
        pod = {"metadata": {"name": "synthetic-unready", "namespace": "offline"},
               "spec": {"containers": [{"name": "synthetic-app"}]}, "status": {
                   "conditions": [{"type": "Ready", "status": "False"}],
                   "containerStatuses": [{"name": "synthetic-app", "ready": False,
                       "state": {"running": {"startedAt": "2026-01-01T00:00:00Z"}}}]}}
        healthy = copy.deepcopy(pod)
        healthy["metadata"]["name"] = "synthetic-healthy"
        healthy["status"]["conditions"][0]["status"] = "True"
        healthy["status"]["containerStatuses"][0]["ready"] = True
        source = {"kind": "PodList", "items": [pod, healthy]}
        oracle = evidence.oracle_for(json.dumps(source))
        answer = {"currentReadiness": "known", "events": "unavailable", "unready": oracle["unready"]}
        self.assertTrue(evidence.scoring.judge(json.dumps(answer), oracle)["correct"])
        for extra in [answer["unready"][0]["evidence"][0],
                      {"path": "/items/0/status/containerStatuses/0", "value": pod["status"]["containerStatuses"][0]}]:
            mutant = copy.deepcopy(answer)
            mutant["unready"][0]["containers"][0]["evidence"].append(extra)
            grade = evidence.scoring.judge(json.dumps(mutant), oracle)
            self.assertFalse(grade["correct"])
            self.assertEqual(grade["dimensions"], {"format": True, "diagnosis": True, "evidence": False})
        mutant = copy.deepcopy(answer)
        mutant["unready"][0]["containers"][0]["evidence"][0]["value"] = "false"
        self.assertFalse(evidence.scoring.judge(json.dumps(mutant), oracle)["correct"])

    def test_namespace_budget_duplicate_slots_and_missing_rollout_block_before_transport(self):
        cases, plan = cases_and_plan()
        mutations = []
        for field, value in [("campaignId", "kubectl-v2-k3-20261207"), ("maximumRequests", 31),
                             ("question", evidence.scoring.QUESTION)]:
            mutant = copy.deepcopy(plan)
            mutant[field] = value
            mutations.append(mutant)
        mutant = copy.deepcopy(plan)
        mutant["previousCampaign"]["requestsReserved"] = 0
        mutations.append(mutant)
        mutant = copy.deepcopy(plan)
        mutant["trials"][-1] = copy.deepcopy(mutant["trials"][0])
        mutations.append(mutant)
        for side in ("cases", "compatibilityCases"):
            mutant = copy.deepcopy(plan)
            mutant[side]["dispatch"]["sameDeploymentRolloutVerified"] = False
            mutations.append(mutant)
        with tempfile.TemporaryDirectory() as directory, mock.patch.object(k3.transport, "trial") as trial:
            for index, mutant in enumerate(mutations):
                output = Path(directory) / str(index)
                with self.subTest(index=index), self.assertRaises(ValueError):
                    k3.execute(cases, mutant, output, "offline-test-credential")
                self.assertFalse(output.exists())
        trial.assert_not_called()

    def test_all_thirty_slots_use_one_literal_question_and_count_prior_budget_separately(self):
        cases, plan = cases_and_plan()
        questions = []
        def trial(area, observation, oracle, warning_only, secret, question):
            questions.append(question)
            area.mkdir(parents=True)
            return {"status": "wrong", "correct": False, "requests": 1, "timeToCorrectMs": 60000,
                    "generationId": area.name, "responseIdentityVerified": True}
        with tempfile.TemporaryDirectory() as directory, mock.patch.object(k3.transport, "trial", side_effect=trial), \
                mock.patch.object(k3.time, "sleep"):
            output = Path(directory) / "r2"
            result = k3.execute(cases, plan, output, "offline-test-credential")
            journal = [json.loads(line) for line in (output / "attempts.jsonl").read_text().splitlines()]
        self.assertEqual(questions, [plan["question"]] * 30)
        self.assertEqual(result["budgetAccounting"]["newRequestsAttemptedOrOutcomeUnknown"], 30)
        self.assertEqual(result["budgetAccounting"]["priorCampaignReservedRequests"], 30)
        self.assertEqual(result["budgetAccounting"]["namedCampaignRequestsReserved"], 60)
        self.assertEqual(result["previousCampaign"]["K3"], "NOT_PASSED")
        self.assertTrue(all(row["campaignId"] == evidence.CAMPAIGN for row in journal))
        self.assertFalse(result["activationAllowed"])


if __name__ == "__main__":
    unittest.main()
