#!/usr/bin/env python3
"""Rehearse the actual container task and freeze inputs before any provider request."""
import argparse
import gzip
import json
from pathlib import Path
import re
import shutil
import subprocess
import time
import urllib.request

from common import (ROOT, EVIDENCE, TASK_PATH, MODEL, BASE, CONFIG, SETTINGS, SYSTEM, TOOLS,
                    git, package_manifest, packet, present, observation_request, read, require,
                    save, schedule, script_hashes, sha, transport, file_manifest, model_text)
from workspace import prepare


def retain_preflight(workspace, output, label):
    if workspace.receipts.exists():
        shutil.copytree(workspace.receipts, output / "preflight-receipts" / label, dirs_exist_ok=True)
    if (workspace.work_root / "final").exists():
        shutil.copytree(workspace.work_root / "final", output / (label + "-final"), dirs_exist_ok=True)


def model_metadata(area):
    endpoint = "https://openrouter.ai/api/v1/models"
    with urllib.request.urlopen(endpoint, timeout=30) as response:
        require(response.status == 200, "model metadata unavailable")
        raw = response.read(16 * 1024 * 1024 + 1)
    require(len(raw) <= 16 * 1024 * 1024, "model metadata too large")
    data = json.loads(raw)
    matches = [row for row in data.get("data", []) if row.get("id") == MODEL]
    require(len(matches) == 1, "requested model absent or ambiguous in current metadata")
    model = matches[0]
    pricing = model.get("pricing", {})
    require(float(pricing.get("prompt", -1)) == 0 and float(pricing.get("completion", -1)) == 0,
            "model metadata is not free")
    context = model.get("context_length")
    require(type(context) is int and context >= 16384, "model context does not cover requested task headroom")
    output_limit = (model.get("top_provider") or {}).get("max_completion_tokens")
    require(output_limit is None or type(output_limit) is int and output_limit >= CONFIG["max_tokens"],
            "requested output budget exceeds advertised model limit")
    (area / "provider-models.json.gz").write_bytes(gzip.compress(raw, mtime=0))
    result = {"endpoint": endpoint, "fetchedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
              "catalogSha256": sha(raw), "model": model, "requestedOutputTokens": CONFIG["max_tokens"]}
    save(area / "provider-model.json", result)
    return result


def freeze(args):
    require(not args.output.exists() or not any(args.output.iterdir()), "preparation output must be fresh")
    args.output.mkdir(parents=True, exist_ok=True)
    transport(args.audit_root)  # Check the unchanged request/usage implementation; do not invoke it.
    image = json.loads(subprocess.check_output(["docker", "image", "inspect", args.image], text=True))
    require(len(image) == 1 and image[0]["Id"].startswith("sha256:"), "immutable container image required")
    image_id = image[0]["Id"]
    # Workspaces and the known repair are outside the files exposed by the agent tools.
    workspace_area = args.output.parent / "preflight-workspaces"
    initial = prepare(ROOT, EVIDENCE, workspace_area / "initial", args.deps, image_id)
    capture = initial.dispatch("check", {"name": "acceptance"})
    save(args.output / "initial-capture.json", capture)
    retain_preflight(initial, args.output, "initial")
    require(capture.get("kind") == "bash" and capture.get("exitCode") == 1 and capture.get("complete"),
            "initial command did not reproduce the actual complete failure")
    stats = {key: int(value) for key, value in re.findall(r"^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$", capture["stdout"], re.M)}
    names = re.findall(r"^# Subtest: (.+)$", capture["stdout"], re.M)
    require(stats == {"tests": 5, "pass": 2, "fail": 3, "cancelled": 0, "skipped": 0, "todo": 0}
            and names == initial.task["requiredAcceptance"]["testNames"],
            "initial failure is not the expected repair task")
    # A second copy proves the container can actually build and verify the known repair.
    reference = prepare(ROOT, EVIDENCE, workspace_area / "reference", args.deps, image_id)
    patch = EVIDENCE / "reference/historical-fix.patch"
    subprocess.run(["git", "apply", str(patch)], cwd=reference.project, check=True)
    try:
        verified = reference.verify()
    finally:
        retain_preflight(reference, args.output, "reference")
    save(args.output / "reference-verification.json", verified)
    # Workspace verification supplies an explicit verdict; a plausible log alone is insufficient.
    require(verified.get("passed") is True, "known reference repair did not verify in the actual container")
    metadata = model_metadata(args.output)
    raw_dir = args.output / "initial-raw"
    initial_views = {}
    for arm in ("native", "lean"):
        view = present(args.package, raw_dir, observation_request(arm, capture))
        save(args.output / f"initial-{arm}-audit.json", view)
        initial_views[arm] = {"packet": packet(capture, view), "audit": view}
    # Honest size facts, not an invented token estimator or compression gate.
    # Reads/search paginate explicitly; history and accepted views are not cut again.
    source_sizes = sorted(({"path": str(path.relative_to(initial.project)), "bytes": path.stat().st_size}
                           for path in (initial.project / "src").rglob("*.ts")), key=lambda row: row["bytes"], reverse=True)
    context = {"advertisedContextTokens": metadata["model"]["context_length"],
               "requestedOutputTokens": CONFIG["max_tokens"], "exactInputTokenizerAvailable": False,
               "largestSourceFiles": source_sizes[:10], "initialRequestUtf8Bytes": {},
               "historyTruncation": False, "postPresentationTruncation": False,
               "contextErrorOutcome": "infrastructure_blocked; retain usage and verify current source"}
    for arm, initial_view in initial_views.items():
        body = {**CONFIG, "tools": TOOLS, "tool_choice": "auto", "messages": [
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": TASK_PATH.read_text() + "\n\nInitial failed check:\n" + model_text(initial_view["packet"])}]}
        context["initialRequestUtf8Bytes"][arm] = len(json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode())
    save(args.output / "context-preflight.json", context)
    source = git("rev-parse", "HEAD")
    require(len(source) == 40 and git("status", "--porcelain") == "",
            "source and executor must be committed before preparation")
    plan = {**SETTINGS, "source": source, "projectSource": BASE, "config": CONFIG,
            "system": SYSTEM, "tools": TOOLS, "task": TASK_PATH.read_text(encoding="utf-8"),
            "taskSha256": sha(TASK_PATH.read_bytes()), "schedule": schedule(), "scripts": script_hashes(),
            "package": package_manifest(args.package), "tarballSha256": sha(args.tarball.read_bytes()),
            "imageId": image_id, "imageRepoDigests": image[0].get("RepoDigests", []),
            "providerMetadataSha256": sha((args.output / "provider-model.json").read_bytes()),
            "initial": initial_views, "initialCaptureSha256": sha((args.output / "initial-capture.json").read_bytes()),
            "initialRawFiles": file_manifest(raw_dir), "contextPreflight": context,
            "acceptanceManifestSha256": sha((EVIDENCE / "task/acceptance.sha256").read_bytes()),
            "workspaces": {"initial": initial.manifest, "reference": reference.manifest},
            "productRoute": "installed public explicit API, raw.directory configured; separate stdout/stderr",
            "modelTasksAlreadyRun": 0}
    (args.output / "task.md").write_bytes(TASK_PATH.read_bytes())
    save(args.output / "plan.json", plan)
    print(json.dumps({"prepared": True, "tasks": 6, "modelCalls": 0, "source": source,
                      "planSha256": sha((args.output / "plan.json").read_bytes())}), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("audit-root", "package", "tarball", "deps", "output"):
        parser.add_argument("--" + name, type=Path, required=True)
    parser.add_argument("--image", required=True)
    args = parser.parse_args()
    for name, value in vars(args).items():
        if isinstance(value, Path):
            setattr(args, name, value.resolve())
    freeze(args)


if __name__ == "__main__":
    main()
