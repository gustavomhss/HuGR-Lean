#!/usr/bin/env python3
"""Native r2 cart control and independently frozen dispatch workload.

MIT lifecycle reuse: HuGR-Lean@31ec4d88b5fcc3fda1934fd143bd13136ebda609,
scripts/kubectl-pods-json-capture.py and scripts/kubectl-pods-capture.py.
Orchestration adapted from scripts/kubectl-pods-json-v2-capture.py at
8579d242094a38892a64b6530d74515472cb8b50. Adds separate Deployment ownership,
the pre-observation dispatch design and r2 question/campaign provenance.
No renderer, decoder, model request, production activation or output rewriting.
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
CAMPAIGN = "kubectl-pods-json-v2-k3-r2-20261207"
FREEZE_PATH = "docs/benchmark/kubectl-pods-json-v2-k3-freeze.json"
DESIGN_PATH = "docs/benchmark/kubectl-pods-json-v2-k3-r2-holdout.json"
DESIGN_SHA256 = "dcf803d60b07b8a161f1d26522b5f73f8233d4ef86e8801df3d80cb1c7394db6"
QUESTION_PATH = "docs/benchmark/kubectl-pods-json-v2-k3-r2-question.json"
CAMPAIGN_PATH = "docs/benchmark/kubectl-pods-json-v2-k3-r2-campaign.json"
CAPTURE_PATH = "scripts/kubectl-pods-json-v2-k3-r2-capture.py"
NATIVE_PATH = "scripts/kubectl-pods-json-v2-k3-r2-native.py"
DEPENDENCIES = ("scripts/kubectl-pods-json-capture.py", "scripts/kubectl-pods-capture.py")
spec = importlib.util.spec_from_file_location("r2_native_capture_base", ROOT / DEPENDENCIES[0])
legacy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(legacy)
base, write_json = legacy.base, legacy.write_json
native_spec = importlib.util.spec_from_file_location("r2_native_checks", ROOT / NATIVE_PATH)
native = importlib.util.module_from_spec(native_spec)
native_spec.loader.exec_module(native)


def now():
    return datetime.now(timezone.utc).isoformat()


def digest(value):
    return hashlib.sha256(value).hexdigest()


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args]).decode().strip()


def frozen_inputs():
    paths = (FREEZE_PATH, DESIGN_PATH, QUESTION_PATH, CAMPAIGN_PATH)
    buffers = {path: (ROOT / path).read_bytes() for path in paths}
    freeze, design, question, campaign = (json.loads(buffers[path]) for path in paths)
    assert freeze["frozenCodecSha"] == design["frozenCodecSha"] == FREEZE
    assert freeze["holdoutDesignedAtFreeze"] is False and freeze["modelRequestsAtFreeze"] == 0
    assert design["cases"] == ["cart", "dispatch"] and digest(buffers[DESIGN_PATH]) == DESIGN_SHA256
    assert all(record["campaignId"] == CAMPAIGN for record in (design, question, campaign))
    assert datetime.fromisoformat(design["designedAt"]) > datetime.fromisoformat(freeze["recordedAt"])
    assert not git("status", "--porcelain"), "Capture requires a clean committed candidate"
    assert not git("diff", FREEZE, "HEAD", "--", "src", "package.json", "package-lock.json", "scripts/build.mjs"), \
        "Frozen product, decoder or build inputs changed"
    for path, expected in freeze["sourceHashes"].items():
        assert digest((ROOT / path).read_bytes()) == expected, "Frozen source differs: " + path
    for path in (*DEPENDENCIES, "scripts/kubectl-pods-json-judge.py"):
        assert subprocess.check_output(["git", "-C", str(ROOT), "show", FREEZE + ":" + path]) == (ROOT / path).read_bytes(), \
            "Pinned capture dependency or judge changed: " + path
    for path in (*paths, CAPTURE_PATH, NATIVE_PATH):
        assert subprocess.check_output(["git", "-C", str(ROOT), "show", "HEAD:" + path]) == (ROOT / path).read_bytes(), \
            "Uncommitted capture input: " + path
    return freeze, design, {path: digest(data) for path, data in buffers.items()}


def workload_deployments(design, case_id):
    case = design["control"] if case_id == "cart" else design["holdout"]
    group_key, volume = case["groupLabelKey"], case["sharedVolume"]
    groups = {group["deployment"]: group for group in case["groups"]}
    deployments = []
    for name in case["creationOrder"]:
        group = groups[name]
        labels = {**case["commonLabel"], group_key: group["id"]}
        mount = {"name": volume["name"], "mountPath": volume["mount"]}
        containers = []
        for container_name in group["containerOrder"]:
            container = {"name": container_name, "image": base.APP_IMAGE,
                         "command": case["healthyCommand"], "volumeMounts": [mount]}
            if container_name == group["readinessContainer"]:
                container.update({"env": group["environment"],
                    "resources": {"requests": {"memory": group["memoryRequest"]},
                                  "limits": {"memory": group["memoryLimit"]}},
                    "readinessProbe": {"exec": {"command": ["test", "-f", group["readyFile"]]},
                                       "periodSeconds": case["probe"]["periodSeconds"],
                                       "failureThreshold": case["probe"]["failureThreshold"]}})
            containers.append(container)
        pod = {"terminationGracePeriodSeconds": group["terminationGracePeriodSeconds"],
               "volumes": [{"name": volume["name"], "emptyDir": {}}], "containers": containers,
               "initContainers": [{"name": group["initContainer"], "image": base.APP_IMAGE,
                   "command": ["sh", "-c", "set -e\nprintf '%s\\n' '" + group["id"] + "' > "
                               + volume["mount"] + "/group\ntouch " + group["readyFile"]],
                   "volumeMounts": [mount]}]}
        deployments.append({"apiVersion": "apps/v1", "kind": "Deployment",
            "metadata": {"name": name, "labels": labels},
            "spec": {"replicas": group["replicas"], "selector": {"matchLabels": labels},
                     "strategy": {"type": "RollingUpdate", "rollingUpdate": {"maxSurge": 1, "maxUnavailable": 0}},
                     "template": {"metadata": {"labels": labels}, "spec": pod}}})
    return deployments


class Capture(legacy.JsonCapture):
    def owner_records(self, namespace, filename):
        return json.loads(self.kube("get", "deployments,replicasets", "-n", namespace, "-l", "app=" + namespace,
                                   "-o", "json", capture=namespace + "/" + filename).stdout)

    def recovered_warning(self, namespace, pod, rule):
        warning = rule["retainedWarning"]
        group = next(value for value in rule["groups"] if value["id"] == warning["group"])
        self.kube("exec", "-n", namespace, pod, "-c", warning["container"], "--", "rm", group["readyFile"])
        self.wait(lambda: not self.ready(namespace, pod) and self.warning(namespace, pod), namespace + " retained warning")
        self.kube("exec", "-n", namespace, pod, "-c", warning["container"], "--", "touch", group["readyFile"])
        self.wait(lambda: self.ready(namespace, pod), namespace + " historical-warning recovery")

    def prepare_case(self, design, rule):
        namespace = rule["id"]
        self.kube("create", "namespace", namespace)
        deployments = {value["metadata"]["name"]: value for value in workload_deployments(design, namespace)}
        for name in rule["creationOrder"]:
            deployment = deployments[name]
            write_json(self.out / (name + "-workload.json"), deployment)
            self.kube("apply", "-n", namespace, "-f", "-", input_data=json.dumps(deployment).encode())
            self.kube("rollout", "status", "-n", namespace, "deployment/" + name, "--timeout=180s", timeout=200)
        baseline = self.pods(namespace, capture=namespace + "/baseline-pods.json")
        owners_before = self.owner_records(namespace, "owner-baseline.json")
        assert len(baseline["items"]) == rule["expectedBaselinePods"] and all(native.ready(pod) for pod in baseline["items"])
        old_names = {pod["metadata"]["name"] for pod in baseline["items"]}
        groups = {group["id"]: sorted(pod["metadata"]["name"] for pod in baseline["items"]
                  if pod["metadata"]["labels"][rule["groupLabelKey"]] == group["id"]) for group in rule["groups"]}
        assert all(len(groups[group["id"]]) == group["replicas"] for group in rule["groups"])
        recovered = groups[rule["retainedWarning"]["group"]][-1]
        readiness = groups[rule["readinessFault"]["group"]][1]
        if namespace == "cart":
            self.recovered_warning(namespace, recovered, rule)
        deployment = json.loads(json.dumps(deployments[rule["rolloutDeployment"]]))
        template = deployment["spec"]["template"]
        template["metadata"]["annotations"] = rule["rolloutAnnotation"]
        fault = rule["imagePullFault"]
        target = next(container for container in template["spec"]["containers"] if container["name"] == fault["container"])
        target["image"] = fault["image"]
        write_json(self.out / (namespace + "-rollout-workload.json"), deployment)
        self.kube("apply", "-n", namespace, "-f", "-", input_data=json.dumps(deployment).encode())

        def new_pods():
            return sorted(pod["metadata"]["name"] for pod in self.pods(namespace)["items"] if pod["metadata"]["name"] not in old_names)

        self.wait(lambda: len(new_pods()) == rule["expectedNewRolloutPods"], namespace + " one new rollout pod")
        pull = new_pods()[0]
        self.wait(lambda: self.has_pull_failure(namespace, pull), namespace + " blocked rollout image-pull failure")
        if namespace == "dispatch":
            self.recovered_warning(namespace, recovered, rule)
        group = next(value for value in rule["groups"] if value["id"] == rule["readinessFault"]["group"])
        self.kube("exec", "-n", namespace, readiness, "-c", rule["readinessFault"]["container"], "--", "rm", group["readyFile"])
        self.wait(lambda: not self.ready(namespace, readiness) and self.warning(namespace, readiness), namespace + " baseline readiness failure")
        expected = {"imagePullPod": pull, "imagePullContainer": fault["container"], "readinessPod": readiness,
            "readinessContainer": rule["readinessFault"]["container"], "nowReadyWithOldWarning": recovered,
            "baselineGroups": groups, "expectedUnreadyPods": sorted([pull, readiness]), "observedPods": rule["expectedObservedPods"],
            "expectedReplicaSets": rule["expectedReplicaSets"], "expectedDeployments": rule["expectedDeployments"], "cohort": rule["cohort"]}
        write_json(self.out / (namespace + "-expected.json"), expected)
        return baseline, owners_before, expected

    def capture_case_r2(self, version, rule, baseline, owners_before, expected):
        namespace = rule["id"]
        owners_after = self.owner_records(namespace, "owner-truth.json")
        observed_at = now()
        pods = self.pods(namespace, capture=namespace + "/pods.json")
        write_json(self.out / namespace / "first-exposure.json", {"schema": "hugr-lean/kubectl-v2-r2-first-capture/1",
            "campaignId": CAMPAIGN, "caseId": namespace, "independentHoldout": namespace == "dispatch",
            "observedAt": observed_at, "candidateSha": git("rev-parse", "HEAD"), "frozenCodecSha": FREEZE,
            "captureDesignSha256": DESIGN_SHA256, "originalSha256": digest((self.out / namespace / "pods.json").read_bytes()),
            "setupQueriesBeforeFixedObservation": True, "rendererExecutedByCapture": False, "modelRequests": 0})
        rollout = native.validate_observation(pods, baseline, owners_before, owners_after, expected, rule)
        warnings = self.kube("events", "-n", namespace, "--types=Warning", capture=namespace + "/warnings.txt").stdout
        events = json.loads(self.kube("get", "events", "-n", namespace, "-o", "json", capture=namespace + "/events-truth.json").stdout)
        recovered = next(pod for pod in pods["items"] if pod["metadata"]["name"] == expected["nowReadyWithOldWarning"])
        assert recovered["metadata"]["name"].encode() in warnings
        assert any(event.get("type") == "Warning" and event.get("involvedObject", {}).get("uid") == recovered["metadata"]["uid"]
                   for event in events["items"]), "Recovered pod's retained native Warning is absent"
        after = self.pods(namespace, capture=namespace + "/after.json")
        write_json(self.out / namespace / "capture-validation.json", {
            "schema": "hugr-lean/kubectl-pods-json-capture/1", "campaignId": CAMPAIGN, "expected": expected,
            "nativeCommand": ["get", "pods", "-n", namespace, "-l", "app=" + namespace, "-o", "json"],
            "observationTruth": "pods.json itself; later snapshots never relabel this state",
            "eventObservation": "separate Warning alternate; unavailable in the PodList view",
            "sameDeploymentRolloutVerified": True, "rolloutProof": rollout,
            "ownershipVerified": True, "frozenJudgeCompatible": True, "retainedWarningVerified": True,
            "materialStateEqualAfterAlternate": base.material(pods) == base.material(after),
            "observedMaterial": base.material(pods), "afterMaterial": base.material(after),
            "clientVersion": version, "expectedConditionsVerified": True, "observedAt": observed_at})

    def execute(self):
        freeze, design, hashes = frozen_inputs()
        sha = git("rev-parse", "HEAD")
        assert os.environ.get("CANDIDATE_SHA", sha) == sha, "Workflow candidate differs"
        version_info = json.loads(self.kube("version", "--client", "-o", "json", capture="client-version.json").stdout)
        version = version_info["clientVersion"]["gitVersion"]
        assert version in base.NODE_IMAGES, "Unsupported client"
        kind = self.run([self.args.kind, "version"], capture="kind-version.txt").stdout.decode().strip()
        assert kind.split()[:2] == ["kind", base.KIND_VERSIONS[version]], "Unsupported kind version"
        self.run(["docker", "version"], capture="docker-version.txt")
        write_json(self.out / "provenance.json", {
            "schema": "hugr-lean/kubectl-pods-json-v2-k3-r2-provenance/1", "campaignId": CAMPAIGN,
            "candidateSha": sha, "runId": os.environ.get("GITHUB_RUN_ID"), "runAttempt": os.environ.get("GITHUB_RUN_ATTEMPT"),
            "frozenCodecSha": FREEZE, "unchangedFromFreeze": True, "frozenSourceHashes": freeze["sourceHashes"],
            "freezeRecord": {"path": FREEZE_PATH, "sha256": hashes[FREEZE_PATH]},
            "holdoutRecord": {"path": DESIGN_PATH, "sha256": hashes[DESIGN_PATH]}, "captureDesignSha256": hashes[DESIGN_PATH],
            "questionProtocolSha256": hashes[QUESTION_PATH], "campaignRecordSha256": hashes[CAMPAIGN_PATH],
            "cases": design["cases"], "holdoutId": "dispatch", "holdoutDesignedAtFreeze": False,
            "designedAt": design["designedAt"], "captureStartedAt": now(),
            "kubectl": version_info, "kind": kind, "nodeImage": base.NODE_IMAGES[version], "appImage": base.APP_IMAGE,
            "recipe": "gustavomhss/HuGR-Lean@" + FREEZE + ":scripts/kubectl-pods-json-capture.py",
            "captureSourceSha256": digest(Path(__file__).read_bytes()), "nativeValidatorSourceSha256": digest((ROOT / NATIVE_PATH).read_bytes()),
            "license": "MIT", "modifications": __doc__,
            "captureDependencySourceHashes": {path: digest((ROOT / path).read_bytes()) for path in DEPENDENCIES},
            "featureApiCalls": "only observed get pods; setup and comparison controls are separate", "modelRequests": 0})
        self.started = True
        self.run([self.args.kind, "create", "cluster", "--name", self.cluster, "--kubeconfig", self.env["KUBECONFIG"],
                  "--wait", "180s", "--image", base.NODE_IMAGES[version]], capture="kind-create.txt", timeout=300)
        self.kube("version", "-o", "json", capture="versions.json")
        for rule in (design["control"], design["holdout"]):
            baseline, owners_before, expected = self.prepare_case(design, rule)
            self.capture_case_r2(version, rule, baseline, owners_before, expected)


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
