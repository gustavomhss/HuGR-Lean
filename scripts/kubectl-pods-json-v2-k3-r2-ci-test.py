#!/usr/bin/env python3
"""Offline r2 admission/archive/history controls. No real API or model requests.

MIT tests adapted from kubectl-pods-json-v2-k3-ci-test.py at
8579d242094a38892a64b6530d74515472cb8b50. The r1 exception is not inherited.
"""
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
spec = importlib.util.spec_from_file_location("k3_ci", Path(__file__).with_name("kubectl-pods-json-v2-k3-r2-ci.py"))
ci = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ci)


def encoded(value):
    return (json.dumps(value, indent=2) + "\n").encode()


def admission():
    value = {"schema": "hugr-lean/kubectl-pods-json-v2-k3-r2-admission/1", "campaignId": ci.CAMPAIGN,
        "repository": ci.REPOSITORY, "liveBranch": ci.BRANCH, "candidateSha": "a" * 40, "candidateTree": "b" * 40,
        "workflowSha256": ci.digest(b"workflow"), "ciHelperSha256": ci.digest(b"helper"),
        "campaignRecordSha256": ci.evidence.protocol_records()["campaignSha256"],
        "questionProtocolSha256": ci.evidence.protocol_records()["questionProtocolSha256"], "maximumRequests": 30,
        "approvedPlanSha256": "c" * 64, "endpointCatalogSha256": "d" * 64,
        "captureRunId": 100, "captureRunAttempt": 1, "artifacts": [], "activation": False}
    for index, client in enumerate(ci.CLIENTS):
        value["artifacts"].append({"client": client, "id": index + 1, "bytes": 1000, "sha256": "e" * 64,
            "name": f"kubectl-pods-json-v2-k3-r2-{client}-{value['candidateSha']}-100-1"})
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
        with mock.patch.object(ci.downloads, "open_direct", side_effect=opener):
            self.assertEqual(ci.archive_bytes(1, "offline-github-token", 3), b"zip")
        self.assertEqual(requests[0].get_header("Authorization"), "Bearer offline-github-token")
        self.assertIsNone(requests[1].get_header("Authorization"))
        self.assertEqual(len(requests), 2)

    def test_unexpected_redirect_fails_without_retry(self):
        def redirect(request):
            raise urllib.error.HTTPError(request.full_url, 302, "redirect", {"Location": "https://example.invalid/archive"}, None)
        with mock.patch.object(ci.downloads, "open_direct", side_effect=redirect) as mocked, self.assertRaisesRegex(ValueError, "destination"):
            ci.archive_bytes(1, "offline-github-token", 3)
        self.assertEqual(mocked.call_count, 1)


class PlanControls(unittest.TestCase):
    def test_reviewed_plan_is_exact_and_portable(self):
        value = admission()
        helpers = ci.evidence.module("r2_ci_test_plan", "kubectl-pods-json-v2-k3-r2-test.py")
        _, plan = helpers.cases_and_plan()
        plan["modelCatalog"] = {"sha256": value["endpointCatalogSha256"]}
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


class R2HistoryControls(unittest.TestCase):
    def test_history_has_no_old_validation_or_model_execution_exemptions(self):
        current = {"id": 22, "run_attempt": 1}
        for prior in [{"id": 47820089461, "run_attempt": 1, "jobs": [], "artifacts": []},
                      {"id": 47823492860, "run_attempt": 1}, {"id": 21, "run_attempt": 1}]:
            with self.subTest(prior=prior["id"]), self.assertRaisesRegex(ValueError, "no history exceptions"):
                ci.no_prior_runs([current, prior], 22)

    def test_previous_campaign_is_verified_and_still_counted_as_thirty(self):
        prior = ci.evidence.protocol_records()["campaign"]["previousCampaign"]
        run = {"id": prior["runId"], "head_sha": prior["admissionCommit"], "head_branch": prior["liveBranch"],
               "path": prior["workflow"], "run_attempt": 1, "status": "completed", "conclusion": "success"}
        artifact = {"id": prior["artifact"]["id"], "size_in_bytes": prior["artifact"]["bytes"],
                    "digest": "sha256:" + prior["artifact"]["sha256"], "workflow_run": {"id": prior["runId"]}}
        receipt = ci.previous_campaign_receipt(prior, run, artifact)
        self.assertEqual((receipt["requestsReserved"], receipt["responsesCompleted"], receipt["K3"]), (30, 30, "NOT_PASSED"))
        with self.assertRaisesRegex(ValueError, "erased"):
            ci.previous_campaign_receipt({**prior, "requestsReserved": 0}, run, artifact)
        with self.assertRaisesRegex(ValueError, "identity"):
            ci.previous_campaign_receipt(prior, {**run, "head_sha": "0" * 40}, artifact)

    def test_changed_protocol_digest_cannot_reuse_admission(self):
        for name in ("campaignRecordSha256", "questionProtocolSha256"):
            value = admission()
            value[name] = "0" * 64
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "campaign budget or question"):
                ci.validate_admission(value)

    def test_github_read_token_is_removed_before_preflight_subprocesses(self):
        def check(_):
            self.assertNotIn("K3_GITHUB_READ_TOKEN", ci.os.environ)
            raise ValueError("offline preflight stop")
        with mock.patch.dict(ci.os.environ, {"K3_GITHUB_READ_TOKEN": "offline-test-github-token"}), \
                mock.patch.object(ci, "candidate_request", side_effect=check), mock.patch.object(ci, "api") as api:
            with self.assertRaisesRegex(ValueError, "offline preflight"):
                ci.acquire(Path("unused-offline-root"))
        api.assert_not_called()


if __name__ == "__main__":
    unittest.main()
