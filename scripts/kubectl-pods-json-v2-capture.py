#!/usr/bin/env python3
"""Native cart/control and independently frozen inventory/holdout observations.

Reuses MIT lifecycle and cart setup from gustavomhss/HuGR-Lean at
31ec4d88b5fcc3fda1934fd143bd13136ebda609, scripts/kubectl-pods-json-capture.py
and scripts/kubectl-pods-capture.py. Adds the predeclared inventory workload,
same-observation checks and freeze/design provenance. No renderer or model call.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
FREEZE = "31ec4d88b5fcc3fda1934fd143bd13136ebda609"
FREEZE_PATH = "docs/benchmark/kubectl-pods-json-v2-k3-freeze.json"
DESIGN_PATH = "docs/benchmark/kubectl-pods-json-v2-k3-holdout.json"
DESIGN_SHA256 = "db62ffdd095542498e656c603619fadd684e346dad4dd736292e014b92994151"
CAPTURE_DEPENDENCIES = ("scripts/kubectl-pods-json-capture.py", "scripts/kubectl-pods-capture.py")
spec = importlib.util.spec_from_file_location("json_v2_capture_base", ROOT / "scripts/kubectl-pods-json-capture.py")
legacy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(legacy)
base, write_json = legacy.base, legacy.write_json


def now():
    return datetime.now(timezone.utc).isoformat()


def digest(value):
    return hashlib.sha256(value).hexdigest()


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args]).decode().strip()


def frozen_inputs():
    freeze_bytes, design_bytes = (ROOT / FREEZE_PATH).read_bytes(), (ROOT / DESIGN_PATH).read_bytes()
    freeze, design = json.loads(freeze_bytes), json.loads(design_bytes)
    assert freeze["frozenCodecSha"] == design["frozenCodecSha"] == FREEZE
    assert freeze["holdoutDesignedAtFreeze"] is False and freeze["modelRequestsAtFreeze"] == 0
    assert design["cases"] == ["cart", "inventory"] and digest(design_bytes) == DESIGN_SHA256
    assert datetime.fromisoformat(design["designedAt"]) > datetime.fromisoformat(freeze["recordedAt"])
    assert not git("status", "--porcelain"), "Capture requires a clean committed candidate"
    assert not git("diff", FREEZE, "HEAD", "--", "src", "package.json", "package-lock.json", "scripts/build.mjs"), \
        "Frozen production or build inputs changed"
    for path, expected in freeze["sourceHashes"].items():
        assert digest((ROOT / path).read_bytes()) == expected, "Frozen source differs: " + path
    for path in CAPTURE_DEPENDENCIES:
        frozen = subprocess.check_output(["git", "-C", str(ROOT), "show", FREEZE + ":" + path])
        assert frozen == (ROOT / path).read_bytes(), "Pinned capture dependency changed: " + path
    for path in (FREEZE_PATH, DESIGN_PATH, "scripts/kubectl-pods-json-v2-capture.py"):
        committed = subprocess.check_output(["git", "-C", str(ROOT), "show", "HEAD:" + path])
        assert committed == (ROOT / path).read_bytes(), "Uncommitted capture input: " + path
    return freeze, design, digest(freeze_bytes), digest(design_bytes)


def inventory_deployment(design):
    case = design["holdout"]
    mount = {"name": "state", "mountPath": "/state"}
    pod = {
        "terminationGracePeriodSeconds": 9,
        "volumes": [{"name": "state", "emptyDir": {}}],
        "initContainers": [{"name": "prepare-volume", "image": base.APP_IMAGE,
                            "command": ["sh", "-c", "touch /state/ready"], "volumeMounts": [mount]}],
        "containers": [
            {"name": "worker", "image": base.APP_IMAGE, "command": ["sleep", "3600"],
             "volumeMounts": [mount], "env": case["workerEnvironment"],
             "resources": {"requests": {"memory": "4Mi"}, "limits": {"memory": "32Mi"}},
             "readinessProbe": {"exec": {"command": case["baseReadiness"]}, "periodSeconds": 2, "failureThreshold": 1}},
            {"name": "audit-log", "image": base.APP_IMAGE, "command": ["sh", "-c", "sleep 3600"],
             "volumeMounts": [mount], "env": [{"name": "REGION", "value": "audit"}]},
            {"name": "metrics", "image": base.APP_IMAGE, "command": ["sleep", "3600"],
             "resources": {"requests": {"memory": "4Mi"}}}]}
    return {"apiVersion": "apps/v1", "kind": "Deployment", "metadata": {"name": "inventory"},
            "spec": {"replicas": case["baselineReplicas"], "selector": {"matchLabels": {"app": "inventory"}},
                     "strategy": {"type": "RollingUpdate", "rollingUpdate": {
                         "maxUnavailable": case["maxUnavailable"], "maxSurge": case["maxSurge"]}},
                     "template": {"metadata": {"labels": {"app": "inventory", "tier": "worker"}}, "spec": pod}}}


class Capture(legacy.JsonCapture):
    def inventory(self, design):
        namespace, case = "inventory", design["holdout"]
        deployment = inventory_deployment(design)
        self.kube("create", "namespace", namespace)
        write_json(self.out / "inventory-workload.json", deployment)
        self.kube("apply", "-n", namespace, "-f", "-", input_data=json.dumps(deployment).encode())
        self.kube("rollout", "status", "-n", namespace, "deployment/inventory", "--timeout=180s", timeout=200)
        old = sorted(p["metadata"]["name"] for p in self.pods(namespace)["items"])
        assert len(old) == case["baselineReplicas"]
        recovered = old[0]
        self.kube("exec", "-n", namespace, recovered, "-c", "worker", "--", "rm", "/state/ready")
        self.wait(lambda: not self.ready(namespace, recovered) and self.warning(namespace, recovered), "inventory retained warning")
        self.kube("exec", "-n", namespace, recovered, "-c", "worker", "--", "touch", "/state/ready")
        self.wait(lambda: self.ready(namespace, recovered), "inventory historical-warning recovery")
        template = deployment["spec"]["template"]
        template["metadata"]["annotations"] = case["rolloutAnnotation"]
        template["spec"]["containers"][0]["readinessProbe"]["exec"]["command"] = case["rolloutReadiness"]
        write_json(self.out / "inventory-rollout-workload.json", deployment)
        self.kube("apply", "-n", namespace, "-f", "-", input_data=json.dumps(deployment).encode())

        def new_pods():
            return sorted(p["metadata"]["name"] for p in self.pods(namespace)["items"] if p["metadata"]["name"] not in old)

        self.wait(lambda: len(new_pods()) == case["maxSurge"], "inventory new ReplicaSet pair")
        pull, readiness = new_pods()
        self.wait(lambda: all(not self.ready(namespace, name) and self.warning(namespace, name)
                              for name in (pull, readiness)), "inventory new worker readiness failures")
        self.kube("set", "image", "-n", namespace, "pod/" + pull, "metrics=" + case["imagePullFault"]["image"])
        self.wait(lambda: self.has_pull_failure(namespace, pull), "inventory metrics image-pull failure")
        write_json(self.out / "inventory-expected.json", {
            "imagePullPod": pull, "imagePullContainer": "metrics", "readinessPod": readiness,
            "readinessContainer": "worker", "nowReadyWithOldWarning": recovered,
            "expectedUnreadyPods": sorted([pull, readiness]), "observedPods": case["expectedObservedPods"],
            "expectedReplicaSets": case["expectedReplicaSets"], "cohort": case["cohort"]})

    def capture_inventory(self, version):
        namespace, observed_at = "inventory", now()
        pods = self.pods(namespace, capture="inventory/pods.json")
        expected = json.loads((self.out / "inventory-expected.json").read_text())
        ready = lambda pod: [c["status"] for c in pod["status"]["conditions"] if c["type"] == "Ready"] == ["True"]
        by_name = {pod["metadata"]["name"]: pod for pod in pods["items"]}
        assert len(by_name) == len(pods["items"]) == expected["observedPods"]
        assert sorted(name for name, pod in by_name.items() if not ready(pod)) == expected["expectedUnreadyPods"]
        owners = {tuple((o["kind"], o["name"], o["uid"]) for o in p["metadata"].get("ownerReferences", [])
                        if o.get("controller") is True) for p in pods["items"]}
        assert len(owners) == expected["expectedReplicaSets"]
        assert ready(by_name[expected["nowReadyWithOldWarning"]])
        for name in expected["expectedUnreadyPods"]:
            status = {s["name"]: s for s in by_name[name]["status"]["containerStatuses"]}
            assert status["worker"]["ready"] is False and "running" in status["worker"]["state"]
            assert status["audit-log"]["ready"] is True
            if name == expected["imagePullPod"]:
                assert status["metrics"]["ready"] is False
                assert status["metrics"]["state"].get("waiting", {}).get("reason") in ("ErrImagePull", "ImagePullBackOff")
            else:
                assert status["metrics"]["ready"] is True
        self.kube("events", "-n", namespace, "--types=Warning", capture="inventory/warnings.txt")
        self.kube("get", "events", "-n", namespace, "-o", "json", capture="inventory/events-truth.json")
        after = self.pods(namespace, capture="inventory/after.json")
        write_json(self.out / "inventory/capture-validation.json", {
            "schema": "hugr-lean/kubectl-pods-json-capture/1", "expected": expected,
            "nativeCommand": ["get", "pods", "-n", namespace, "-l", "app=" + namespace, "-o", "json"],
            "observationTruth": "pods.json itself; no later snapshot relabels any state",
            "eventObservation": "separate Warning-events alternate; unavailable in the PodList view",
            "materialStateEqualAfterAlternate": base.material(pods) == base.material(after),
            "observedMaterial": base.material(pods), "afterMaterial": base.material(after),
            "clientVersion": version, "expectedConditionsVerified": True, "observedAt": observed_at})
        write_json(self.out / "inventory/first-exposure.json", {"schema": "hugr-lean/kubectl-v2-first-capture/1",
            "observedAt": observed_at, "candidateSha": git("rev-parse", "HEAD"), "frozenCodecSha": FREEZE,
            "captureDesignSha256": DESIGN_SHA256, "originalSha256": digest((self.out / "inventory/pods.json").read_bytes()),
            "rendererExecutedByCapture": False, "modelRequests": 0})

    def execute(self):
        freeze, design, freeze_hash, design_hash = frozen_inputs()
        sha = git("rev-parse", "HEAD")
        assert os.environ.get("CANDIDATE_SHA", sha) == sha, "Workflow candidate differs"
        version_info = json.loads(self.kube("version", "--client", "-o", "json", capture="client-version.json").stdout)
        version = version_info["clientVersion"]["gitVersion"]
        assert version in base.NODE_IMAGES, "Unsupported client"
        kind = self.run([self.args.kind, "version"], capture="kind-version.txt").stdout.decode().strip()
        assert kind.split()[:2] == ["kind", base.KIND_VERSIONS[version]], "Unsupported kind version"
        self.run(["docker", "version"], capture="docker-version.txt")
        write_json(self.out / "provenance.json", {
            "schema": "hugr-lean/kubectl-pods-json-v2-provenance/1", "candidateSha": sha,
            "runId": os.environ.get("GITHUB_RUN_ID"), "runAttempt": os.environ.get("GITHUB_RUN_ATTEMPT"),
            "frozenCodecSha": FREEZE, "unchangedFromFreeze": True, "frozenSourceHashes": freeze["sourceHashes"],
            "freezeRecord": {"path": FREEZE_PATH, "sha256": freeze_hash},
            "holdoutRecord": {"path": DESIGN_PATH, "sha256": design_hash}, "captureDesignSha256": design_hash,
            "cases": design["cases"], "holdoutId": "inventory", "holdoutDesignedAtFreeze": False,
            "designedAt": design["designedAt"], "captureStartedAt": now(),
            "kubectl": version_info, "kind": kind, "nodeImage": base.NODE_IMAGES[version], "appImage": base.APP_IMAGE,
            "recipe": "gustavomhss/HuGR-Lean@" + FREEZE + ":scripts/kubectl-pods-json-capture.py",
            "captureSourceSha256": digest(Path(__file__).read_bytes()), "license": "MIT", "modifications": __doc__,
            "captureDependencySourceHashes": {path: digest((ROOT / path).read_bytes()) for path in CAPTURE_DEPENDENCIES},
            "featureApiCalls": "only observed get pods; setup and comparison controls are separate", "modelRequests": 0})
        self.started = True
        self.run([self.args.kind, "create", "cluster", "--name", self.cluster, "--kubeconfig", self.env["KUBECONFIG"],
                  "--wait", "180s", "--image", base.NODE_IMAGES[version]], capture="kind-create.txt", timeout=300)
        self.kube("version", "-o", "json", capture="versions.json")
        self.mixed()
        self.capture_case("cart", version)
        self.inventory(design)
        self.capture_inventory(version)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True)
    parser.add_argument("--kubectl", default=shutil.which("kubectl"))
    parser.add_argument("--kind", default=shutil.which("kind"))
    args = parser.parse_args()
    if not args.kubectl or not args.kind:
        parser.error("kubectl and kind binaries are required")
    os.umask(0o077)
    capture = Capture(args)
    try:
        capture.execute()
    except BaseException as error:
        write_json(capture.out / "failure.json", {"type": type(error).__name__, "message": str(error)})
        raise
    finally:
        capture.close()


if __name__ == "__main__":
    main()
