#!/usr/bin/env python3
"""Capture explicit native PodList JSON in two isolated mixed rollouts.

Reuses the repository's MIT capture lifecycle and pinned clients/images at
HuGR-Lean a208a4a80d7a990451cc3ed3f73f7f45848a71b1,
scripts/kubectl-pods-capture.py. Changes the observed command to explicit get
JSON, uses new workload definitions, and records same-observation truth. No
Lean activation, command rewrite, extra API calls by the feature, or inference.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import shutil
import sys

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("native_capture", Path(__file__).with_name("kubectl-pods-capture.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
write_json = base.write_json


class JsonCapture(base.Capture):
    def deployment(self, namespace, primary, secondary, heldout=False):
        deployment = {
            "apiVersion": "apps/v1", "kind": "Deployment", "metadata": {"name": namespace},
            "spec": {"replicas": 12, "selector": {"matchLabels": {"app": namespace}},
                     "strategy": {"type": "RollingUpdate", "rollingUpdate": {"maxUnavailable": 0, "maxSurge": 2}},
                     "template": {"metadata": {"labels": {"app": namespace, "tier": "service"}}, "spec": {
                         "containers": [
                             {"name": primary, "image": base.APP_IMAGE, "command": ["sleep", "3600"],
                              "resources": {"limits": {"memory": "32Mi"}},
                              "readinessProbe": {"exec": {"command": ["test", "!", "-f", "/tmp/not-ready"]},
                                                 "periodSeconds": 2, "failureThreshold": 1}},
                             {"name": secondary, "image": base.APP_IMAGE, "command": ["sleep", "3600"]}]}}}}
        if heldout:
            pod = deployment["spec"]["template"]["spec"]
            pod["containers"][0]["env"] = [
                {"name": "DEPOT", "value": "south"}, {"name": "WORK_MODE", "value": "pick\npack"}]
            pod["containers"].append({"name": "cache", "image": base.APP_IMAGE,
                                       "command": ["sh", "-c", "sleep 3600"],
                                       "resources": {"requests": {"memory": "4Mi"}}})
            pod["initContainers"] = [
                {"name": "seed-data", "image": base.APP_IMAGE, "command": ["sh", "-c", "printf 'seeded\\n'"]},
                {"name": "verify-cache", "image": base.APP_IMAGE, "command": ["sh", "-c", "test -d /tmp"]}]
        self.kube("create", "namespace", namespace)
        write_json(self.out / (namespace + "-workload.json"), deployment)
        self.kube("apply", "-n", namespace, "-f", "-", input_data=json.dumps(deployment).encode())
        self.kube("rollout", "status", "-n", namespace, "deployment/" + namespace, "--timeout=180s", timeout=200)
        return deployment

    def mixed(self):
        namespace, container = "cart", "api"
        self.deployment(namespace, container, "log-agent")
        pull, probe = sorted(p["metadata"]["name"] for p in self.pods(namespace)["items"])[:2]
        self.kube("exec", "-n", namespace, probe, "-c", container, "--", "touch", "/tmp/not-ready")
        self.kube("set", "image", "-n", namespace, "pod/" + pull,
                  container + "=registry.invalid/lean-test/no-image:missing")
        self.wait(lambda: not self.ready(namespace, probe) and self.warning(namespace, probe), "cart readiness failure")
        self.wait(lambda: self.has_pull_failure(namespace, pull), "cart image pull failure")
        write_json(self.out / (namespace + "-expected.json"), {
            "imagePullPod": pull, "readinessPod": probe, "container": container,
            "expectedUnreadyPods": sorted([pull, probe]), "observedPods": 12, "expectedReplicaSets": 1,
            "cohort": "development case; new native captures"})

    def heldout(self):
        namespace, container = "fulfillment", "coordinator"
        deployment = self.deployment(namespace, container, "telemetry", heldout=True)
        old = sorted(p["metadata"]["name"] for p in self.pods(namespace)["items"])
        recovered = old[0]
        self.kube("exec", "-n", namespace, recovered, "-c", container, "--", "touch", "/tmp/not-ready")
        self.wait(lambda: not self.ready(namespace, recovered) and self.warning(namespace, recovered), "retained warning")
        self.kube("exec", "-n", namespace, recovered, "-c", container, "--", "rm", "/tmp/not-ready")
        self.wait(lambda: self.ready(namespace, recovered), "historical-warning recovery")
        deployment["spec"]["template"]["spec"]["containers"][0]["readinessProbe"]["exec"]["command"] = [
            "test", "-f", "/tmp/revision-ready"]
        write_json(self.out / (namespace + "-rollout-workload.json"), deployment)
        self.kube("apply", "-n", namespace, "-f", "-", input_data=json.dumps(deployment).encode())

        def new_pods():
            return sorted(p["metadata"]["name"] for p in self.pods(namespace)["items"] if p["metadata"]["name"] not in old)

        self.wait(lambda: len(new_pods()) == 2, "held-out ReplicaSet pair")
        pull, probe = new_pods()
        self.wait(lambda: self.warning(namespace, probe), "held-out readiness failure")
        self.kube("set", "image", "-n", namespace, "pod/" + pull,
                  container + "=registry.invalid/lean-test/no-image:missing")
        self.wait(lambda: self.has_pull_failure(namespace, pull), "held-out image pull failure")
        write_json(self.out / (namespace + "-expected.json"), {
            "imagePullPod": pull, "readinessPod": probe, "container": container,
            "nowReadyWithOldWarning": recovered, "expectedUnreadyPods": sorted([pull, probe]),
            "observedPods": 14, "expectedReplicaSets": 2,
            "cohort": "withheld from first codec development; later captures are regression observations, not new holdouts"})

    def capture_case(self, namespace, version):
        pods = self.pods(namespace, capture=namespace + "/pods.json")
        expected = json.loads((self.out / (namespace + "-expected.json")).read_text())
        unready = sorted(p["metadata"]["name"] for p in pods["items"] if not any(
            c["type"] == "Ready" and c["status"] == "True" for c in p.get("status", {}).get("conditions", [])))
        owners = {tuple((o["kind"], o["name"], o["uid"]) for o in p["metadata"].get("ownerReferences", []))
                  for p in pods["items"]}
        assert len(pods["items"]) == expected["observedPods"], "wrong observed pod count"
        assert unready == expected["expectedUnreadyPods"], "wrong observed readiness"
        assert len(owners) == expected["expectedReplicaSets"], "wrong observed ReplicaSet count"
        by_name = {pod["metadata"]["name"]: pod for pod in pods["items"]}
        def implicated(pod_name):
            return next(status for status in by_name[pod_name]["status"]["containerStatuses"]
                        if status["name"] == expected["container"])
        pull, readiness = implicated(expected["imagePullPod"]), implicated(expected["readinessPod"])
        assert pull.get("state", {}).get("waiting", {}).get("reason") in ("ErrImagePull", "ImagePullBackOff") \
            and pull.get("ready") is False, "expected pod/container image-pull condition absent from observed JSON"
        assert "running" in readiness.get("state", {}) and readiness.get("ready") is False, \
            "expected pod/container readiness condition absent from observed JSON"
        self.kube("events", "-n", namespace, "--types=Warning", capture=namespace + "/warnings.txt")
        self.kube("get", "events", "-n", namespace, "-o", "json", capture=namespace + "/events-truth.json")
        after = self.pods(namespace, capture=namespace + "/after.json")
        write_json(self.out / namespace / "capture-validation.json", {
            "schema": "hugr-lean/kubectl-pods-json-capture/1", "expected": expected,
            "nativeCommand": ["get", "pods", "-n", namespace, "-l", "app=" + namespace, "-o", "json"],
            "observationTruth": "pods.json itself; no later snapshot relabels any state",
            "eventObservation": "separate Warning-events alternate; unavailable in the PodList view",
            "materialStateEqualAfterAlternate": base.material(pods) == base.material(after),
            "observedMaterial": base.material(pods), "afterMaterial": base.material(after),
            "clientVersion": version, "expectedConditionsVerified": True})

    def execute(self):
        # Reuse pinned lifecycle; base.execute invokes these overrides and then
        # its hardcoded namespace loop, so perform only the lifecycle here.
        version_info = json.loads(self.kube("version", "--client", "-o", "json", capture="client-version.json").stdout)
        version = version_info["clientVersion"]["gitVersion"]
        if version not in base.NODE_IMAGES:
            raise ValueError("Unsupported capture client: " + version)
        kind = self.run([self.args.kind, "version"], capture="kind-version.txt").stdout.decode().strip()
        assert kind.split()[:2] == ["kind", base.KIND_VERSIONS[version]], "unexpected kind version"
        self.run(["docker", "version"], capture="docker-version.txt")
        write_json(self.out / "provenance.json", {
            "schema": "hugr-lean/kubectl-pods-json-provenance/1", "scope": "native explicit JSON prototype captures",
            "candidateSha": os.environ.get("CANDIDATE_SHA"), "runId": os.environ.get("GITHUB_RUN_ID"),
            "runAttempt": os.environ.get("GITHUB_RUN_ATTEMPT"), "kubectl": version_info, "kind": kind,
            "nodeImage": base.NODE_IMAGES[version], "appImage": base.APP_IMAGE,
            "recipe": "gustavomhss/HuGR-Lean@a208a4a80d7a990451cc3ed3f73f7f45848a71b1:scripts/kubectl-pods-capture.py",
            "license": "MIT", "modifications": __doc__,
            "featureApiCalls": "only observed get pods call; setup and comparison controls are separate"})
        self.started = True
        self.run([self.args.kind, "create", "cluster", "--name", self.cluster, "--kubeconfig", self.env["KUBECONFIG"],
                  "--wait", "180s", "--image", base.NODE_IMAGES[version]], capture="kind-create.txt", timeout=300)
        self.kube("version", "-o", "json", capture="versions.json")
        self.mixed()
        self.capture_case("cart", version)
        self.heldout()
        self.capture_case("fulfillment", version)
        if self.args.post_capture:
            self.run([*self.args.post_capture, str(self.out)], capture="post-capture.txt", timeout=1800)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True)
    parser.add_argument("--kubectl", default=shutil.which("kubectl"))
    parser.add_argument("--kind", default=shutil.which("kind"))
    parser.add_argument("--post-capture", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if not args.kubectl or not args.kind:
        parser.error("kubectl and kind binaries are required")
    capture = JsonCapture(args)
    try:
        capture.execute()
    except BaseException as error:
        write_json(capture.out / "failure.json", {"type": type(error).__name__, "message": str(error)})
        raise
    finally:
        capture.close()


if __name__ == "__main__":
    main()
