#!/usr/bin/env python3
"""Offline admission/archive controls. No real credential, API or model requests."""
import copy
import importlib.util
import io
import json
from pathlib import Path
import shutil
import stat
import sys
import tempfile
import unittest
from unittest import mock
import urllib.error
import zipfile

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("k3_ci", Path(__file__).with_name("kubectl-pods-json-v2-k3-ci.py"))
ci = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ci)


def encoded(value):
    return (json.dumps(value, indent=2) + "\n").encode()


def admission():
    value = {"schema": "hugr-lean/kubectl-pods-json-v2-k3-admission/1", "campaignId": ci.CAMPAIGN,
        "repository": ci.REPOSITORY, "liveBranch": ci.BRANCH, "candidateSha": "a" * 40, "candidateTree": "b" * 40,
        "workflowSha256": ci.digest(b"workflow"), "ciHelperSha256": ci.digest(b"helper"), "maximumRequests": 30,
        "approvedPlanSha256": "c" * 64, "endpointCatalogSha256": "d" * 64,
        "captureRunId": 100, "captureRunAttempt": 1, "artifacts": [], "activation": False}
    for index, client in enumerate(ci.CLIENTS):
        value["artifacts"].append({"client": client, "id": index + 1, "bytes": 1000, "sha256": "e" * 64,
            "name": f"kubectl-pods-json-v2-k3-{client}-{value['candidateSha']}-100-1"})
    return value


def zip_bytes(entries):
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w") as archive:
        for name, content in entries:
            archive.writestr(name, content)
    return output.getvalue()


class AdmissionControls(unittest.TestCase):
    def setUp(self):
        self.value = admission()

    def test_exact_admission_accepts_two_clients_and_fixed_scope(self):
        self.assertIs(ci.validate_admission(self.value), self.value)

    def test_wrong_candidate_identity_or_missing_digest_rejected(self):
        for field, value in [("candidateSha", "main"), ("candidateTree", "bad"), ("workflowSha256", "bad")]:
            mutant = copy.deepcopy(self.value)
            mutant[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                ci.validate_admission(mutant)

    def test_wrong_scope_extra_fields_and_reused_artifact_rejected(self):
        for field, value in [("maximumRequests", 31), ("activation", True), ("repository", "other/repo"), ("liveBranch", "main")]:
            mutant = copy.deepcopy(self.value)
            mutant[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                ci.validate_admission(mutant)
        mutant = copy.deepcopy(self.value)
        mutant["arbitraryCommand"] = "not executable"
        with self.assertRaisesRegex(ValueError, "fields"):
            ci.validate_admission(mutant)
        self.value["artifacts"][1]["id"] = 1
        with self.assertRaisesRegex(ValueError, "reused"):
            ci.validate_admission(self.value)

    def test_source_requires_three_additions_and_unchanged_workflow(self):
        head = "f" * 40
        expected = ["A\t" + ci.REQUEST + "/" + name for name in ci.FILES]
        args = [self.value, head, [head, self.value["candidateSha"]], expected,
                self.value["candidateTree"], b"workflow", b"helper"]
        ci.check_source(*args)
        for index, value in [(2, [head, "0" * 40]), (3, expected + ["M\tsrc/cli/index.ts"]),
                             (4, "0" * 40), (5, b"changed workflow"), (6, b"changed helper")]:
            mutant = list(args)
            mutant[index] = value
            with self.subTest(index=index), self.assertRaises(ValueError):
                ci.check_source(*mutant)
        mutant = list(args)
        mutant[3] = [item.replace("A\t", "M\t", 1) for item in expected]
        with self.assertRaisesRegex(ValueError, "additions"):
            ci.check_source(*mutant)

    def test_duplicate_run_or_retry_rejected(self):
        ci.no_prior_runs([{"id": 22, "run_attempt": 1}], 22)
        for runs in [[], [{"id": 22, "run_attempt": 2}],
                     [{"id": 22, "run_attempt": 1}, {"id": 21, "run_attempt": 1}]]:
            with self.subTest(runs=runs), self.assertRaises(ValueError):
                ci.no_prior_runs(runs, 22)

    def test_only_pinned_zero_job_validation_failure_can_be_recorded(self):
        failed = {**ci.VALIDATION_FAILURE, "path": ci.WORKFLOW, "name": ci.WORKFLOW, "event": "push",
                  "status": "completed", "conclusion": "failure", "run_attempt": 1}
        empty_jobs, empty_artifacts = {"total_count": 0, "jobs": []}, {"total_count": 0, "artifacts": []}
        receipt = ci.validation_failure_receipt(failed, empty_jobs, empty_artifacts)
        current = {"id": 22, "run_attempt": 1}
        ci.no_prior_runs([current, failed], 22, [receipt])
        self.assertEqual(receipt["modelRequests"], 0)
        for field, value in [("id", 7), ("head_sha", "0" * 40), ("head_branch", ci.BRANCH),
                             ("check_suite_id", 7), ("status", "in_progress"), ("conclusion", "success"),
                             ("run_attempt", 2), ("name", "A real executed workflow")]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                ci.validation_failure_receipt({**failed, field: value}, empty_jobs, empty_artifacts)
        for jobs in [{"total_count": 1, "jobs": [{"id": 5}]}, {"total_count": 0, "jobs": [{"id": 5}]}]:
            with self.subTest(jobs=jobs), self.assertRaisesRegex(ValueError, "zero jobs"):
                ci.validation_failure_receipt(failed, jobs, empty_artifacts)
        for artifacts in [{"total_count": 1, "artifacts": [{"id": 6}]}, {"total_count": 0, "artifacts": [{"id": 6}]}]:
            with self.subTest(artifacts=artifacts), self.assertRaisesRegex(ValueError, "zero artifacts"):
                ci.validation_failure_receipt(failed, empty_jobs, artifacts)
        with self.assertRaisesRegex(ValueError, "Prior"):
            ci.no_prior_runs([current, failed, {"id": 21, "run_attempt": 1}], 22, [receipt])
        with self.assertRaisesRegex(ValueError, "Prior"):
            ci.no_prior_runs([current, failed], 22)
        with self.assertRaisesRegex(ValueError, "receipt"):
            ci.no_prior_runs([current, failed], 22, [{**receipt, "jobs": 1}])

    def test_duplicate_json_fields_rejected(self):
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            ci.decode(b'{"maximumRequests":30,"maximumRequests":31}')


class ArtifactControls(unittest.TestCase):
    def test_wrong_metadata_and_cross_candidate_artifacts_rejected(self):
        value = admission()
        item = value["artifacts"][0]
        metadata = {"id": item["id"], "name": item["name"], "size_in_bytes": item["bytes"], "expired": False,
            "digest": "sha256:" + item["sha256"], "workflow_run": {"id": 100, "head_sha": value["candidateSha"],
                                                                    "head_branch": "codex/lean-kubectl-pods"}}
        ci.check_artifact(metadata, item, value)
        for key, change in [("id", 999), ("size_in_bytes", 999), ("expired", True), ("digest", "sha256:" + "0" * 64),
                            ("workflow_run", {"id": 100, "head_sha": "0" * 40})]:
            mutant = {**metadata, key: change}
            with self.subTest(key=key), self.assertRaises(ValueError):
                ci.check_artifact(mutant, item, value)

    def test_zip_hash_checked_before_any_extraction(self):
        raw = zip_bytes([("proof/measurements/metrics.json", b"{}")])
        with tempfile.TemporaryDirectory() as temporary:
            target = Path(temporary) / "artifact"
            with self.assertRaisesRegex(ValueError, "digest"):
                ci.extract_archive(raw, target, "0" * 64)
            self.assertFalse(target.exists())

    def test_traversal_absolute_windows_controls_and_symlink_rejected(self):
        for name in ["../escape", "/absolute", "proof/../../escape", "proof\\escape", "proof/\nunsafe"]:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as temporary:
                raw = zip_bytes([(name, b"bad")])
                with self.assertRaisesRegex(ValueError, "Unsafe"):
                    ci.extract_archive(raw, Path(temporary) / "artifact", ci.digest(raw))
        entry = zipfile.ZipInfo("link")
        entry.external_attr = (stat.S_IFLNK | 0o777) << 16
        raw = zip_bytes([(entry, "../target")])
        with tempfile.TemporaryDirectory() as temporary, self.assertRaisesRegex(ValueError, "Special"):
            ci.extract_archive(raw, Path(temporary) / "artifact", ci.digest(raw))

    def test_duplicate_normalized_members_rejected(self):
        raw = zip_bytes([("proof/file", b"a"), ("proof/./file", b"b")])
        with tempfile.TemporaryDirectory() as temporary, self.assertRaisesRegex(ValueError, "Duplicate"):
            ci.extract_archive(raw, Path(temporary) / "artifact", ci.digest(raw))

    def test_extracted_metrics_paths_survive_whole_artifact_relocation(self):
        raw = zip_bytes([("proof/captures/cart/pods.json", b'{"native":true}'),
                         ("proof/measurements/metrics.json", encoded({"original": "../captures/cart/pods.json"}))])
        with tempfile.TemporaryDirectory() as temporary:
            initial, relocated = Path(temporary) / "a", Path(temporary) / "b"
            ci.extract_archive(raw, initial, ci.digest(raw))
            shutil.move(initial, relocated)
            metrics = relocated / "proof/measurements/metrics.json"
            original = metrics.parent / json.loads(metrics.read_bytes())["original"]
            self.assertEqual(original.read_bytes(), b'{"native":true}')

    def test_signed_download_never_receives_github_authorization(self):
        requests = []
        class Response:
            status = 200
            def __enter__(self):
                return self
            def __exit__(self, *args):
                return False
            def read(self, limit):
                return b"zip"
        def opener(request):
            requests.append(request)
            if len(requests) == 1:
                raise urllib.error.HTTPError(request.full_url, 302, "redirect",
                    {"Location": "https://example.blob.core.windows.net/artifact?public-test=1"}, None)
            return Response()
        with mock.patch.object(ci, "open_direct", side_effect=opener):
            self.assertEqual(ci.archive_bytes(1, "offline-github-token", 3), b"zip")
        self.assertEqual(requests[0].get_header("Authorization"), "Bearer offline-github-token")
        self.assertIsNone(requests[1].get_header("Authorization"))
        self.assertEqual(len(requests), 2)

    def test_unexpected_redirect_fails_without_retry(self):
        def redirect(request):
            raise urllib.error.HTTPError(request.full_url, 302, "redirect", {"Location": "https://example.invalid/archive"}, None)
        with mock.patch.object(ci, "open_direct", side_effect=redirect) as mocked, self.assertRaisesRegex(ValueError, "destination"):
            ci.archive_bytes(1, "offline-github-token", 3)
        self.assertEqual(mocked.call_count, 1)


class PlanControls(unittest.TestCase):
    def test_reviewed_plan_is_exact_and_portable(self):
        value = admission()
        plan = {"schema": "hugr-lean/kubectl-pods-json-v2-k3-plan/1", "candidateSha": value["candidateSha"],
            "maximumRequests": 30, "trials": list(range(30)), "activationAllowed": False,
            "model": "nvidia/nemotron-3-ultra-550b-a55b:free", "endpoint": "https://openrouter.ai/api/v1/chat/completions",
            "modelCatalog": {"sha256": value["endpointCatalogSha256"]}}
        reviewed = encoded(plan)
        value["approvedPlanSha256"] = ci.digest(reviewed)
        ci.check_plan(value, reviewed, reviewed)
        with tempfile.TemporaryDirectory() as temporary:
            a, b = Path(temporary) / "a", Path(temporary) / "different/location"
            a.mkdir()
            (a / "plan.json").write_bytes(reviewed)
            b.parent.mkdir()
            shutil.move(a, b)
            ci.check_plan(value, reviewed, (b / "plan.json").read_bytes())
        with self.assertRaisesRegex(ValueError, "exact reviewed"):
            ci.check_plan(value, reviewed, reviewed + b"\n")
        for field, content in [("candidateSha", "0" * 40), ("maximumRequests", 31), ("activationAllowed", True),
                               ("model", "different-model"), ("endpoint", "https://example.invalid")]:
            mutant = encoded({**plan, field: content})
            changed = {**value, "approvedPlanSha256": ci.digest(mutant)}
            with self.subTest(field=field), self.assertRaises(ValueError):
                ci.check_plan(changed, mutant, mutant)


if __name__ == "__main__":
    unittest.main()
