#!/usr/bin/env python3
"""Admit one reviewed K3 campaign without reading or storing a model credential.

The existing repository secret is available only to the workflow's later runner
step. This helper validates the immutable request, original capture artifacts and
portable plan. Its GitHub read token is removed before any subprocess execution
and is never sent to signed artifact storage URLs. No model requests or retries.
"""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
import zipfile

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
REPOSITORY = "gustavomhss/HuGR-Lean"
BRANCH = "ci/kubectl-v2-k3-live-20261207"
CAMPAIGN = "kubectl-v2-k3-20261207"
WORKFLOW = ".github/workflows/kubectl-pods-json-v2-k3-model.yml"
CAPTURE_WORKFLOW = ".github/workflows/kubectl-pods-json-v2-k3.yml"
HELPER = "scripts/kubectl-pods-json-v2-k3-ci.py"
REQUEST = "docs/benchmark/kubectl-pods-json-v2-k3-execution"
FILES = ("admission.json", "reviewed-plan.json", "endpoint-catalog.json")
CLIENTS = ("v1.32.2", "v1.37.0")
MAX_ZIP = 32 * 1024 * 1024
MAX_EXPANDED = 256 * 1024 * 1024
# GitHub rejected this file before job creation: runner.temp was incorrectly
# referenced in job-level env. Preserve the failure and recheck its zero-job,
# zero-artifact evidence; this is not an exception for an attempted campaign.
VALIDATION_FAILURE = {"id": 47820089461, "head_sha": "7da74338cf3f26bfad08965a310b6e4409df939e",
                      "head_branch": "codex/lean-kubectl-pods", "check_suite_id": 129281247661}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def unique_pairs(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "Duplicate JSON object member")
        result[key] = value
    return result


def decode(data):
    return json.loads(data, object_pairs_hook=unique_pairs)


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args]).decode().strip()


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with path.open("x", encoding="utf-8") as output:
        json.dump(value, output, indent=2)
        output.write("\n")
    path.chmod(0o600)


def export(name, value):
    require(re.fullmatch(r"K3_[A-Z_]+", name) and "\n" not in str(value) and "\r" not in str(value), "Invalid CI export")
    with open(os.environ["GITHUB_ENV"], "a", encoding="utf-8") as output:
        output.write(name + "=" + str(value) + "\n")


def validate_admission(value):
    keys = {"schema", "campaignId", "repository", "liveBranch", "candidateSha", "candidateTree", "workflowSha256",
            "ciHelperSha256", "maximumRequests", "approvedPlanSha256", "endpointCatalogSha256", "captureRunId",
            "captureRunAttempt", "artifacts", "activation"}
    require(isinstance(value, dict) and set(value) == keys, "Unexpected admission fields")
    require(value["schema"] == "hugr-lean/kubectl-pods-json-v2-k3-admission/1", "Wrong admission schema")
    require(value["campaignId"] == CAMPAIGN and value["repository"] == REPOSITORY and value["liveBranch"] == BRANCH,
            "Wrong campaign identity")
    require(type(value["maximumRequests"]) is int and value["maximumRequests"] == 30 and value["activation"] is False,
            "Campaign scope differs")
    for key in ("candidateSha", "candidateTree"):
        require(isinstance(value[key], str) and re.fullmatch(r"[a-f0-9]{40}", value[key]), "Invalid candidate identity")
    for key in ("workflowSha256", "ciHelperSha256", "approvedPlanSha256", "endpointCatalogSha256"):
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
        expected = f"kubectl-pods-json-v2-k3-{item['client']}-{value['candidateSha']}-{value['captureRunId']}-{value['captureRunAttempt']}"
        require(item["name"] == expected, "Artifact name differs from the admitted capture")
    require(len({item["id"] for item in artifacts}) == 2, "Artifact identity reused")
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
    require("[kubectl-v2-k3-model]" in event.get("head_commit", {}).get("message", ""), "Missing explicit campaign marker")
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
    save(root / "admission-identity.json", {"schema": "hugr-lean/kubectl-pods-json-v2-k3-ci-admission/1", "admissionCommit": head,
        "candidateSha": candidate, "runId": os.environ["GITHUB_RUN_ID"], "runAttempt": 1,
        "admissionSha256": digest(records["admission.json"]), "modelRequests": 0, "credentialPersisted": False})
    export("K3_CANDIDATE_SHA", candidate)
    export("K3_APPROVED_PLAN_SHA", admission["approvedPlanSha256"])


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def open_direct(request):
    return urllib.request.build_opener(NoRedirect()).open(request, timeout=60)


def api(path, token):
    require(path.startswith("/actions/") and ".." not in path, "Unexpected GitHub API resource")
    request = urllib.request.Request("https://api.github.com/repos/" + REPOSITORY + path,
        headers={"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "hugr-lean-k3-evidence"})
    try:
        with open_direct(request) as response:
            require(response.status == 200, "GitHub read did not return 200")
            raw = response.read(8 * 1024 * 1024 + 1)
        require(len(raw) <= 8 * 1024 * 1024, "GitHub response exceeded the bound")
        return decode(raw)
    except (urllib.error.URLError, TimeoutError):
        raise ValueError("GitHub evidence read failed; no retry") from None


def archive_bytes(artifact_id, token, expected_size):
    request = urllib.request.Request(f"https://api.github.com/repos/{REPOSITORY}/actions/artifacts/{artifact_id}/zip",
        headers={"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "hugr-lean-k3-evidence"})
    try:
        try:
            with open_direct(request):
                raise ValueError("Artifact API must return a signed-storage redirect")
        except urllib.error.HTTPError as response:
            require(response.code == 302, "Artifact API did not return the expected redirect")
            location = response.headers.get("Location", "")
        url = urllib.parse.urlparse(location)
        require(url.scheme == "https" and not url.username and not url.password and url.port in (None, 443)
                and url.hostname and url.hostname.endswith(".blob.core.windows.net"), "Unexpected artifact storage destination")
        # Deliberately construct a new request with no Authorization header.
        with open_direct(urllib.request.Request(location, headers={"User-Agent": "hugr-lean-k3-evidence"})) as response:
            require(response.status == 200, "Artifact storage did not return 200")
            raw = response.read(expected_size + 1)
        require(len(raw) == expected_size, "Downloaded artifact length differs")
        return raw
    except (urllib.error.URLError, TimeoutError):
        raise ValueError("Artifact download failed; no retry or redirect forwarding") from None


def check_artifact(metadata, item, admission):
    require(metadata.get("id") == item["id"] and metadata.get("name") == item["name"]
            and metadata.get("size_in_bytes") == item["bytes"] and metadata.get("expired") is False
            and metadata.get("digest") == "sha256:" + item["sha256"], "Artifact metadata differs")
    run = metadata.get("workflow_run", {})
    require(run.get("id") == admission["captureRunId"] and run.get("head_sha") == admission["candidateSha"]
            and run.get("head_branch") == "codex/lean-kubectl-pods", "Artifact source run differs")


def extract_archive(raw, output, expected_digest):
    require(digest(raw) == expected_digest, "Artifact ZIP digest differs")
    require(not output.exists(), "Artifact extraction directory already exists")
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        members, seen, total = archive.infolist(), set(), 0
        require(0 < len(members) <= 10000, "Invalid artifact entry count")
        for item in members:
            name = item.filename
            path = PurePosixPath(name)
            require(name and not path.is_absolute() and ".." not in path.parts and "\\" not in name
                    and not any(ord(char) < 32 or ord(char) == 127 for char in name), "Unsafe artifact member path")
            normalized = str(path)
            require(normalized not in seen and normalized != ".", "Duplicate artifact member path")
            seen.add(normalized)
            mode = stat.S_IFMT(item.external_attr >> 16)
            require(mode in (0, stat.S_IFREG, stat.S_IFDIR) and not item.flag_bits & 1, "Special or encrypted artifact member")
            require(item.file_size <= MAX_EXPANDED, "Artifact member exceeds bound")
            total += item.file_size
        require(total <= MAX_EXPANDED, "Expanded artifact exceeds bound")
        output.mkdir(parents=True, mode=0o700)
        archive.extractall(output)


def validation_failure_receipt(run, jobs, artifacts):
    require(all(run.get(key) == value for key, value in VALIDATION_FAILURE.items()), "Unrecognized validation failure")
    require(run.get("path") == WORKFLOW and run.get("name") == WORKFLOW and run.get("event") == "push"
            and run.get("status") == "completed" and run.get("conclusion") == "failure" and run.get("run_attempt") == 1,
            "Pinned validation run identity or failure changed")
    require(jobs.get("total_count") == 0 and jobs.get("jobs") == [], "Validation exception requires zero jobs")
    require(artifacts.get("total_count") == 0 and artifacts.get("artifacts") == [], "Validation exception requires zero artifacts")
    return {**VALIDATION_FAILURE, "conclusion": "failure", "runAttempt": 1, "jobs": 0, "artifacts": 0,
            "modelRequests": 0, "reason": "Rejected before any job: runner context unavailable in job-level env"}


def no_prior_runs(runs, current, validation_receipts=()):
    require(any(run.get("id") == current for run in runs), "Current model run missing from workflow history")
    require(len(validation_receipts) <= 1 and all(
        all(row.get(key) == value for key, value in VALIDATION_FAILURE.items())
        and row.get("jobs") == row.get("artifacts") == 0 and row.get("runAttempt") == 1
        for row in validation_receipts), "Invalid validation-exclusion receipt")
    excluded = {row["id"] for row in validation_receipts}
    require(all((run.get("id") == current and run.get("run_attempt") == 1)
                or (run.get("id") in excluded and all(run.get(key) == value for key, value in VALIDATION_FAILURE.items())
                    and run.get("status") == "completed" and run.get("conclusion") == "failure" and run.get("run_attempt") == 1)
                for run in runs), "Prior or repeated model workflow run exists")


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
    excluded_validation = []
    for prior in history["workflow_runs"]:
        if prior.get("id") == VALIDATION_FAILURE["id"]:
            prior_id = VALIDATION_FAILURE["id"]
            verified_prior = api(f"/actions/runs/{prior_id}", token)
            jobs = api(f"/actions/runs/{prior_id}/attempts/1/jobs?per_page=100", token)
            artifacts = api(f"/actions/runs/{prior_id}/artifacts?per_page=100", token)
            excluded_validation.append(validation_failure_receipt(verified_prior, jobs, artifacts))
    no_prior_runs(history["workflow_runs"], current_id, excluded_validation)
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
        require(metrics.get("candidateSha") == admission["candidateSha"], "Artifact metrics candidate differs")
        packed = decode((metrics_path.parent.parent / "package/packed-recovery.json").read_bytes())
        require(packed.get("candidateSha") == admission["candidateSha"] and packed.get("modelRequests") == 0
                and packed.get("activation") is False and packed.get("workingTreeDirty") is False, "Installed proof identity differs")
        observations = packed.get("observations", [])
        require(len(observations) == 4 and all(row.get("byteExact") is True for row in observations)
                and {(row.get("case"), row.get("viewTransport")) for row in observations}
                == {(case, transport) for case in ("cart", "inventory") for transport in ("lf", "crlf")}, "Installed recovery is incomplete")
        primary = item["client"] == "v1.37.0"
        export("K3_PRIMARY_METRICS" if primary else "K3_COMPATIBILITY_METRICS", metrics_path)
        receipts.append({**item, "metricsSha256": digest(metrics_path.read_bytes()), "downloadVerified": True})
    token = None
    save(root / "artifact-verification.json", {"candidateSha": admission["candidateSha"], "captureRunId": admission["captureRunId"],
        "currentRunId": current_id, "priorExecutionRuns": 0, "excludedValidationFailures": excluded_validation,
        "artifacts": receipts, "modelRequests": 0, "credentialPersisted": False})


def check_plan(admission, reviewed, prepared):
    require(digest(reviewed) == admission["approvedPlanSha256"] and prepared == reviewed, "Prepared plan differs from the exact reviewed plan")
    plan = decode(prepared)
    require(plan.get("schema") == "hugr-lean/kubectl-pods-json-v2-k3-plan/1" and plan.get("candidateSha") == admission["candidateSha"], "Plan candidate differs")
    require(plan.get("maximumRequests") == 30 and len(plan.get("trials", [])) == 30 and plan.get("activationAllowed") is False, "Prepared plan scope differs")
    require(plan.get("model") == "nvidia/nemotron-3-ultra-550b-a55b:free"
            and plan.get("endpoint") == "https://openrouter.ai/api/v1/chat/completions", "Model destination differs")
    require(plan.get("modelCatalog", {}).get("sha256") == admission["endpointCatalogSha256"], "Plan endpoint catalog differs")


def verify_plan(root):
    admission = candidate_request(root)
    check_plan(admission, (root / "request/reviewed-plan.json").read_bytes(), (root / "prepared/plan.json").read_bytes())
    require((root / "artifact-verification.json").is_file(), "Artifact verification receipt missing")
    save(root / "execution-ready.json", {"candidateSha": admission["candidateSha"], "approvedPlanSha256": admission["approvedPlanSha256"],
        "maximumRequests": 30, "modelRequests": 0, "activation": False, "credentialPersisted": False})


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
