#!/usr/bin/env python3
"""Admit one new r2 budget without replaying or concealing the prior campaign.

MIT reuse: kubectl-pods-json-v2-k3-ci.py at
8579d242094a38892a64b6530d74515472cb8b50. Reuses bounded read/download/archive
utilities. Adds a separate namespace, strict one-run history (no exemptions),
explicit prior thirty-request accounting and the new question protocol pins.
No model credential access, model request, retry, fallback or resume.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("r2_ci_evidence", Path(__file__).with_name("kubectl-pods-json-v2-k3-r2-evidence.py"))
evidence = importlib.util.module_from_spec(spec)
spec.loader.exec_module(evidence)
downloads = evidence.module("r2_readonly_utilities", "kubectl-pods-json-v2-k3-ci.py")
REPOSITORY = "gustavomhss/HuGR-Lean"
BRANCH = "ci/kubectl-v2-k3-live-20261207-r2"
CAMPAIGN = evidence.CAMPAIGN
WORKFLOW = ".github/workflows/kubectl-pods-json-v2-k3-r2-model.yml"
CAPTURE_WORKFLOW = ".github/workflows/kubectl-pods-json-v2-k3-r2.yml"
HELPER = "scripts/kubectl-pods-json-v2-k3-r2-ci.py"
REQUEST = "docs/benchmark/kubectl-pods-json-v2-k3-r2-execution"
FILES = ("admission.json", "reviewed-plan.json", "endpoint-catalog.json")
CLIENTS, MAX_ZIP = downloads.CLIENTS, downloads.MAX_ZIP
require, digest, decode, git, save, export = downloads.require, downloads.digest, downloads.decode, downloads.git, downloads.save, downloads.export
api, archive_bytes, extract_archive = downloads.api, downloads.archive_bytes, downloads.extract_archive


def validate_admission(value):
    keys = {"schema", "campaignId", "repository", "liveBranch", "candidateSha", "candidateTree", "workflowSha256",
            "ciHelperSha256", "campaignRecordSha256", "questionProtocolSha256", "maximumRequests", "approvedPlanSha256", "endpointCatalogSha256", "captureRunId",
            "captureRunAttempt", "artifacts", "activation"}
    require(isinstance(value, dict) and set(value) == keys, "Unexpected admission fields")
    require(value["schema"] == "hugr-lean/kubectl-pods-json-v2-k3-r2-admission/1", "Wrong admission schema")
    require(value["campaignId"] == CAMPAIGN and value["repository"] == REPOSITORY and value["liveBranch"] == BRANCH,
            "Wrong campaign identity")
    require(type(value["maximumRequests"]) is int and value["maximumRequests"] == 30 and value["activation"] is False,
            "Campaign scope differs")
    for key in ("candidateSha", "candidateTree"):
        require(isinstance(value[key], str) and re.fullmatch(r"[a-f0-9]{40}", value[key]), "Invalid candidate identity")
    for key in ("workflowSha256", "ciHelperSha256", "campaignRecordSha256", "questionProtocolSha256", "approvedPlanSha256", "endpointCatalogSha256"):
        require(isinstance(value[key], str) and re.fullmatch(r"[a-f0-9]{64}", value[key]), "Invalid admission digest")
    for key in ("captureRunId", "captureRunAttempt"):
        require(type(value[key]) is int and value[key] > 0, "Invalid capture run identity")
    artifacts = value["artifacts"]
    require(isinstance(artifacts, list) and len(artifacts) == 2, "Exactly two captured clients are required")
    require(sorted(item.get("client", "") for item in artifacts if isinstance(item, dict)) == list(CLIENTS), "Wrong client coverage")
    for item in artifacts:
        require(set(item) == {"client", "id", "name", "bytes", "sha256"}, "Unexpected artifact fields")
        require(type(item["id"]) is int and item["id"] > 0 and type(item["bytes"]) is int
                and 0 < item["bytes"] <= MAX_ZIP, "Invalid artifact size or identity")
        require(isinstance(item["sha256"], str) and re.fullmatch(r"[a-f0-9]{64}", item["sha256"]), "Invalid artifact digest")
        expected = f"kubectl-pods-json-v2-k3-r2-{item['client']}-{value['candidateSha']}-{value['captureRunId']}-{value['captureRunAttempt']}"
        require(item["name"] == expected, "Artifact name differs from the admitted capture")
    require(len({item["id"] for item in artifacts}) == 2, "Artifact identity reused")
    records = evidence.protocol_records()
    require(value["campaignRecordSha256"] == records["campaignSha256"]
            and value["questionProtocolSha256"] == records["questionProtocolSha256"],
            "Admission changed the independent campaign budget or question protocol")
    return value


def check_source(admission, head, parents, changes, tree, workflow, helper):
    require(parents == [head, admission["candidateSha"]], "Admission must have exactly the captured candidate as its parent")
    require(sorted(changes) == sorted("A\t" + REQUEST + "/" + name for name in FILES), "Admission changed files outside the three reviewed additions")
    require(tree == admission["candidateTree"], "Captured candidate tree differs")
    require(digest(workflow) == admission["workflowSha256"], "Workflow source differs")
    require(digest(helper) == admission["ciHelperSha256"], "CI helper source differs")


def stage(root):
    head = git("rev-parse", "HEAD")
    require(os.environ.get("GITHUB_REPOSITORY") == REPOSITORY and os.environ.get("GITHUB_REF") == "refs/heads/" + BRANCH,
            "Wrong live repository or branch")
    require(os.environ.get("GITHUB_EVENT_NAME") == "push" and os.environ.get("GITHUB_RUN_ATTEMPT") == "1", "Only the first push attempt is permitted")
    require(head == os.environ.get("GITHUB_SHA") == os.environ.get("WORKFLOW_SHA"), "Admission and workflow SHA differ")
    event = decode(Path(os.environ["GITHUB_EVENT_PATH"]).read_bytes())
    require(event.get("created") is True and event.get("deleted") is False and event.get("before") == "0" * 40
            and event.get("after") == head and event.get("ref") == "refs/heads/" + BRANCH, "Live execution requires one branch-creation event")
    require(event.get("repository", {}).get("full_name") == REPOSITORY, "Event repository differs")
    require("[kubectl-v2-k3-r2-model]" in event.get("head_commit", {}).get("message", ""), "Missing explicit campaign marker")
    require(not git("status", "--porcelain"), "Admission checkout is not clean")
    records = {name: (ROOT / REQUEST / name).read_bytes() for name in FILES}
    admission = validate_admission(decode(records["admission.json"]))
    candidate = admission["candidateSha"]
    check_source(admission, head, git("rev-list", "--parents", "-n", "1", head).split(),
                 git("diff", "--no-renames", "--name-status", candidate, head).splitlines(),
                 git("rev-parse", candidate + "^{tree}"), (ROOT / WORKFLOW).read_bytes(), (ROOT / HELPER).read_bytes())
    require(digest(records["reviewed-plan.json"]) == admission["approvedPlanSha256"], "Reviewed plan digest differs")
    require(digest(records["endpoint-catalog.json"]) == admission["endpointCatalogSha256"], "Reviewed endpoint catalog differs")
    require(not root.exists(), "Campaign evidence directory already exists")
    (root / "request").mkdir(parents=True, mode=0o700)
    for name, content in records.items():
        (root / "request" / name).write_bytes(content)
    save(root / "admission-identity.json", {"schema": "hugr-lean/kubectl-pods-json-v2-k3-r2-ci-admission/1", "admissionCommit": head,
        "campaignId": CAMPAIGN, "previousCampaignReservedRequests": 30,
        "candidateSha": candidate, "runId": os.environ["GITHUB_RUN_ID"], "runAttempt": 1,
        "admissionSha256": digest(records["admission.json"]), "modelRequests": 0, "credentialPersisted": False})
    export("K3_CANDIDATE_SHA", candidate)
    export("K3_APPROVED_PLAN_SHA", admission["approvedPlanSha256"])


def check_artifact(metadata, item, admission):
    require(metadata.get("id") == item["id"] and metadata.get("name") == item["name"]
            and metadata.get("size_in_bytes") == item["bytes"] and metadata.get("expired") is False
            and metadata.get("digest") == "sha256:" + item["sha256"], "Artifact metadata differs")
    run = metadata.get("workflow_run", {})
    require(run.get("id") == admission["captureRunId"] and run.get("head_sha") == admission["candidateSha"]
            and run.get("head_branch") == "codex/lean-kubectl-pods", "Artifact source run differs")


def no_prior_runs(runs, current):
    require(any(run.get("id") == current for run in runs), "Current model run missing from campaign workflow history")
    require(len(runs) == 1 and runs[0].get("id") == current and runs[0].get("run_attempt") == 1,
            "Prior or repeated run exists in this campaign namespace; no history exceptions")


def previous_campaign_receipt(prior, run, artifact):
    require(run.get("id") == prior["runId"] and run.get("head_sha") == prior["admissionCommit"]
            and run.get("head_branch") == prior["liveBranch"] and run.get("path") == prior["workflow"]
            and run.get("run_attempt") == prior["runAttempt"] == 1 and run.get("status") == "completed"
            and run.get("conclusion") == "success", "Previous campaign identity/outcome changed")
    expected = prior["artifact"]
    require(artifact.get("id") == expected["id"] and artifact.get("size_in_bytes") == expected["bytes"]
            and artifact.get("digest") == "sha256:" + expected["sha256"]
            and artifact.get("workflow_run", {}).get("id") == prior["runId"], "Previous campaign artifact identity changed")
    require(prior["requestsReserved"] == prior["responsesCompleted"] == 30 and prior["K3"] == "NOT_PASSED",
            "Previous model requests cannot be erased or relabeled as zero")
    return {**prior, "identityRechecked": True, "requestCountSource": "Pinned committed public summary; existing thirty-response artifact"}


def candidate_request(root):
    request = root / "request"
    admission = validate_admission(decode((request / "admission.json").read_bytes()))
    require(git("rev-parse", "HEAD") == admission["candidateSha"] and not git("status", "--porcelain"), "Runtime candidate is not exact and clean")
    require(git("rev-parse", "HEAD^{tree}") == admission["candidateTree"], "Runtime tree differs")
    require(digest((ROOT / WORKFLOW).read_bytes()) == admission["workflowSha256"]
            and digest((ROOT / HELPER).read_bytes()) == admission["ciHelperSha256"], "Runtime orchestration source differs")
    require(digest((request / "reviewed-plan.json").read_bytes()) == admission["approvedPlanSha256"]
            and digest((request / "endpoint-catalog.json").read_bytes()) == admission["endpointCatalogSha256"], "Reviewed request content changed")
    return admission


def acquire(root):
    token = os.environ.pop("K3_GITHUB_READ_TOKEN", "")
    require(bool(token), "Missing GitHub artifact-read authorization")
    admission = candidate_request(root)
    current_id = int(os.environ["GITHUB_RUN_ID"])
    current = api(f"/actions/runs/{current_id}", token)
    require(current.get("head_sha") == os.environ["GITHUB_SHA"] and current.get("head_branch") == BRANCH
            and current.get("path") == WORKFLOW and current.get("run_attempt") == 1 and current.get("event") == "push", "Current model run identity differs")
    history = api(f"/actions/workflows/{current['workflow_id']}/runs?per_page=100", token)
    require(history.get("total_count") == len(history.get("workflow_runs", [])), "Workflow history exceeds inspected page")
    no_prior_runs(history["workflow_runs"], current_id)
    prior = evidence.protocol_records()["campaign"]["previousCampaign"]
    previous = previous_campaign_receipt(prior, api(f"/actions/runs/{prior['runId']}", token),
        api(f"/actions/artifacts/{prior['artifact']['id']}", token))
    run = api(f"/actions/runs/{admission['captureRunId']}", token)
    require(run.get("head_sha") == admission["candidateSha"] and run.get("head_branch") == "codex/lean-kubectl-pods"
            and run.get("path") == CAPTURE_WORKFLOW and run.get("status") == "completed" and run.get("conclusion") == "success"
            and run.get("run_attempt") == admission["captureRunAttempt"], "Captured run identity or outcome differs")
    receipts = []
    for item in admission["artifacts"]:
        metadata = api(f"/actions/artifacts/{item['id']}", token)
        check_artifact(metadata, item, admission)
        raw = archive_bytes(item["id"], token, item["bytes"])
        destination = root / "artifacts" / item["client"]
        extract_archive(raw, destination, item["sha256"])
        (root / (item["client"] + ".zip")).write_bytes(raw)
        candidates = [path for path in destination.rglob("metrics.json") if path.parent.name == "measurements"]
        require(len(candidates) == 1, "Artifact must contain exactly one qualification metrics file")
        metrics_path = candidates[0]
        metrics = decode(metrics_path.read_bytes())
        require(metrics.get("candidateSha") == admission["candidateSha"] and metrics.get("campaignId") == CAMPAIGN
                and metrics.get("schema") == "hugr-lean/kubectl-pods-json-v2-k3-r2-metrics/1", "Artifact metrics candidate/campaign differs")
        packed = decode((metrics_path.parent.parent / "package/packed-recovery.json").read_bytes())
        require(packed.get("schema") == "hugr-lean/kubectl-pods-json-v2-k3-r2-packed-recovery/1"
                and packed.get("campaignId") == CAMPAIGN and packed.get("candidateSha") == admission["candidateSha"] and packed.get("modelRequests") == 0
                and packed.get("activation") is False and packed.get("workingTreeDirty") is False, "Installed proof identity differs")
        observations = packed.get("observations", [])
        require(len(observations) == 4 and all(row.get("byteExact") is True for row in observations)
                and {(row.get("case"), row.get("viewTransport")) for row in observations}
                == {(case, transport) for case in evidence.CASES for transport in ("lf", "crlf")}, "Installed recovery is incomplete")
        primary = item["client"] == "v1.37.0"
        export("K3_PRIMARY_METRICS" if primary else "K3_COMPATIBILITY_METRICS", metrics_path)
        receipts.append({**item, "metricsSha256": digest(metrics_path.read_bytes()), "downloadVerified": True})
    token = None
    save(root / "artifact-verification.json", {"candidateSha": admission["candidateSha"], "captureRunId": admission["captureRunId"],
        "campaignId": CAMPAIGN, "currentRunId": current_id, "priorExecutionRunsInThisCampaign": 0,
        "additionalMaximumRequests": 30, "previousCampaign": previous, "namedCampaignAggregateMaximum": 60,
        "artifacts": receipts, "modelRequests": 0, "credentialPersisted": False})


def check_plan(admission, reviewed, prepared):
    require(digest(reviewed) == admission["approvedPlanSha256"] and prepared == reviewed, "Prepared plan differs from the exact reviewed plan")
    plan = decode(prepared)
    evidence.validate_plan_campaign(plan)
    require(plan.get("schema") == "hugr-lean/kubectl-pods-json-v2-k3-r2-plan/1" and plan.get("candidateSha") == admission["candidateSha"], "Plan candidate differs")
    require(plan.get("maximumRequests") == 30 and len(plan.get("trials", [])) == 30 and plan.get("activationAllowed") is False, "Prepared plan scope differs")
    require(plan.get("model") == "nvidia/nemotron-3-ultra-550b-a55b:free"
            and plan.get("endpoint") == "https://openrouter.ai/api/v1/chat/completions", "Model destination differs")
    require(plan.get("modelCatalog", {}).get("sha256") == admission["endpointCatalogSha256"], "Plan endpoint catalog differs")


def verify_plan(root):
    admission = candidate_request(root)
    check_plan(admission, (root / "request/reviewed-plan.json").read_bytes(), (root / "prepared/plan.json").read_bytes())
    require((root / "artifact-verification.json").is_file(), "Artifact verification receipt missing")
    save(root / "execution-ready.json", {"candidateSha": admission["candidateSha"], "approvedPlanSha256": admission["approvedPlanSha256"],
        "campaignId": CAMPAIGN, "maximumRequests": 30, "previousCampaignReservedRequests": 30, "modelRequests": 0, "activation": False, "credentialPersisted": False})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("stage", "acquire", "verify-plan"))
    parser.add_argument("--root", type=Path, required=True)
    args = parser.parse_args()
    require(not os.environ.get("OPENROUTER_API_KEY"), "CI admission helper must not receive a model credential")
    {"stage": stage, "acquire": acquire, "verify-plan": verify_plan}[args.mode](args.root.resolve())
    print(json.dumps({"mode": args.mode, "status": "verified", "modelRequests": 0, "credentialPersisted": False}))


if __name__ == "__main__":
    main()
