#!/usr/bin/env python3
"""Reproduce two native mixed rollouts in a disposable, private kind cluster.

Adapted from docs/benchmark/kubectl-pod-describe.md at e698e19ae313e6985b38edaffd449488a51569cc
(HuGR-Lean, MIT). Adds held-out workload, init containers, retained warning control,
separate stdout/stderr/exit receipts, material-state checks and exact artifact hashes.
The 1.37.0 image requires kind 0.33.0's kubeadm v1beta4 support; the 1.32.2
recipe retains kind 0.30.0. See the pinned official kind release in provenance.
No cluster credentials are placed in the artifact directory. No Lean activation.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import tempfile
import time
import uuid

APP_IMAGE = "busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec"
NODE_IMAGES = {
    "v1.32.2": "kindest/node:v1.32.2@sha256:f226345927d7e348497136874b6d207e0b32cc52154ad8323129352923a3142f",
    "v1.37.0": "kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5",
}
KIND_VERSIONS = {"v1.32.2": "v0.30.0", "v1.37.0": "v0.33.0"}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, sort_keys=True) + "\n")


def material(pods):
    """Ignore clock-dependent fields; compare readiness, ownership and container state."""
    return sorted([{
        "name": p["metadata"]["name"], "namespace": p["metadata"]["namespace"],
        "owners": p["metadata"].get("ownerReferences", []),
        "labels": p["metadata"].get("labels", {}), "node": p["spec"].get("nodeName"),
        "phase": p.get("status", {}).get("phase"),
        "conditions": {c["type"]: c["status"] for c in p.get("status", {}).get("conditions", [])},
        "containers": [{"name": c["name"], "image": c["image"], "imageID": c.get("imageID"),
                        "ready": c.get("ready"), "restarts": c.get("restartCount"),
                        "state": c.get("state"), "lastState": c.get("lastState")}
                       for c in p.get("status", {}).get("containerStatuses", [])],
        "initContainers": p.get("status", {}).get("initContainerStatuses", []),
    } for p in pods["items"]], key=lambda p: p["name"])


class Capture:
    def __init__(self, args):
        self.args = args
        self.out = Path(args.output).resolve()
        self.out.mkdir(parents=True, exist_ok=False)
        self.private = tempfile.TemporaryDirectory(prefix="lean-kube-private-")
        self.env = dict(os.environ, KUBECONFIG=str(Path(self.private.name) / "kubeconfig"))
        self.env["PATH"] = str(Path(args.kubectl).resolve().parent) + os.pathsep + self.env.get("PATH", "")
        self.cluster = "lean-pods-" + uuid.uuid4().hex[:10]
        self.started = False
        self.commands = []

    def run(self, argv, capture=None, check=True, input_data=None, timeout=180):
        start = time.monotonic_ns()
        result = subprocess.run(argv, input=input_data, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                env=self.env, timeout=timeout, check=False)
        receipt = {"argv": argv, "exitCode": result.returncode,
                   "elapsedMs": (time.monotonic_ns() - start) / 1_000_000,
                   "stdoutBytes": len(result.stdout), "stdoutSha256": digest(result.stdout),
                   "stderrBytes": len(result.stderr), "stderrSha256": digest(result.stderr)}
        self.commands.append(receipt)
        if capture is not None:
            path = self.out / capture
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(result.stdout)
            path.with_suffix(path.suffix + ".stderr").write_bytes(result.stderr)
            write_json(path.with_suffix(path.suffix + ".receipt.json"), receipt)
        if check and result.returncode:
            (self.out / "last-failure.stdout").write_bytes(result.stdout)
            (self.out / "last-failure.stderr").write_bytes(result.stderr)
            raise RuntimeError(f"Command failed ({result.returncode}): {argv!r}")
        return result

    def kube(self, *argv, **kwargs):
        return self.run([self.args.kubectl, *argv], **kwargs)

    def pods(self, namespace, capture=None):
        return json.loads(self.kube("get", "pods", "-n", namespace, "-l", "app=" + namespace,
                                    "-o", "json", capture=capture).stdout)

    def wait(self, predicate, description, seconds=120):
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            if predicate():
                return
            time.sleep(2)
        raise RuntimeError("Timed out: " + description)

    def deploy(self, namespace, app, sidecar, init=False):
        container = {"name": app, "image": APP_IMAGE, "command": ["sleep", "3600"],
                     "resources": {"limits": {"memory": "32Mi"}},
                     "readinessProbe": {"exec": {"command": ["test", "!", "-f", "/tmp/not-ready"]},
                                        "periodSeconds": 2, "failureThreshold": 1}}
        spec = {"containers": [container, {"name": sidecar, "image": APP_IMAGE,
                                           "command": ["sleep", "3600"]}]}
        if init:
            spec["initContainers"] = [{"name": "prepare-cache", "image": APP_IMAGE,
                                      "command": ["sh", "-c", "printf 'prepared\\n'"]}]
        deployment = {"apiVersion": "apps/v1", "kind": "Deployment", "metadata": {"name": namespace},
                      "spec": {"replicas": 12, "selector": {"matchLabels": {"app": namespace}},
                               "strategy": {"type": "RollingUpdate", "rollingUpdate": {
                                   "maxUnavailable": 0, "maxSurge": 2}},
                               "template": {"metadata": {"labels": {"app": namespace}}, "spec": spec}}}
        self.kube("create", "namespace", namespace)
        write_json(self.out / (namespace + "-workload.json"), deployment)
        self.kube("apply", "-n", namespace, "-f", "-", input_data=json.dumps(deployment).encode())
        self.kube("rollout", "status", "-n", namespace, "deployment/" + namespace, "--timeout=180s", timeout=200)
        return deployment

    def warning(self, namespace, pod):
        events = json.loads(self.kube("get", "events", "-n", namespace, "-o", "json").stdout)
        return any(e.get("involvedObject", {}).get("name") == pod and e.get("reason") == "Unhealthy"
                   for e in events["items"])

    def ready(self, namespace, pod):
        return any(p["metadata"]["name"] == pod and any(c["type"] == "Ready" and c["status"] == "True"
                   for c in p.get("status", {}).get("conditions", [])) for p in self.pods(namespace)["items"])

    def mixed(self):
        self.deploy("checkout", "app", "sidecar")
        pods = sorted(p["metadata"]["name"] for p in self.pods("checkout")["items"])
        pull, probe = pods[:2]
        self.kube("exec", "-n", "checkout", probe, "-c", "app", "--", "touch", "/tmp/not-ready")
        self.kube("set", "image", "-n", "checkout", "pod/" + pull,
                  "app=registry.invalid/lean-test/no-image:missing")
        self.wait(lambda: not self.ready("checkout", probe) and self.warning("checkout", probe), "checkout readiness failure")
        self.wait(lambda: self.has_pull_failure("checkout", pull), "checkout image pull failure")
        write_json(self.out / "checkout-expected.json", {"imagePullPod": pull, "readinessPod": probe,
                   "container": "app", "expectedUnreadyPods": sorted([pull, probe]), "observedPods": 12,
                   "expectedReplicaSets": 1})

    def has_pull_failure(self, namespace, pod):
        return any(p["metadata"]["name"] == pod and any(c.get("state", {}).get("waiting", {}).get("reason")
                   in ("ErrImagePull", "ImagePullBackOff") for c in p.get("status", {}).get("containerStatuses", []))
                   for p in self.pods(namespace)["items"])

    def heldout(self):
        deployment = self.deploy("billing", "ledger", "metrics", init=True)
        old = sorted(p["metadata"]["name"] for p in self.pods("billing")["items"])
        recovered = old[0]
        self.kube("exec", "-n", "billing", recovered, "-c", "ledger", "--", "touch", "/tmp/not-ready")
        self.wait(lambda: not self.ready("billing", recovered) and self.warning("billing", recovered), "historical warning")
        self.kube("exec", "-n", "billing", recovered, "-c", "ledger", "--", "rm", "/tmp/not-ready")
        self.wait(lambda: self.ready("billing", recovered), "historical-warning pod recovery")
        deployment["spec"]["template"]["spec"]["containers"][0]["readinessProbe"]["exec"]["command"] = [
            "test", "-f", "/tmp/new-revision-ready"]
        write_json(self.out / "billing-rollout-workload.json", deployment)
        self.kube("apply", "-n", "billing", "-f", "-", input_data=json.dumps(deployment).encode())
        def new_pods():
            return sorted(p["metadata"]["name"] for p in self.pods("billing")["items"] if p["metadata"]["name"] not in old)
        self.wait(lambda: len(new_pods()) == 2, "two new ReplicaSet pods")
        pull, probe = new_pods()
        self.wait(lambda: self.warning("billing", probe), "new ReplicaSet readiness warning")
        self.kube("set", "image", "-n", "billing", "pod/" + pull,
                  "ledger=registry.invalid/lean-test/no-image:missing")
        self.wait(lambda: self.has_pull_failure("billing", pull), "held-out image pull failure")
        write_json(self.out / "billing-expected.json", {"imagePullPod": pull, "readinessPod": probe,
                   "container": "ledger", "nowReadyWithOldWarning": recovered,
                   "expectedUnreadyPods": sorted([pull, probe]), "observedPods": 14, "expectedReplicaSets": 2})

    def capture_case(self, namespace, version):
        before = self.pods(namespace, capture=namespace + "/truth-before.json")
        expected = json.loads((self.out / (namespace + "-expected.json")).read_text())
        unready = sorted(p["metadata"]["name"] for p in before["items"] if not any(
            c["type"] == "Ready" and c["status"] == "True" for c in p.get("status", {}).get("conditions", [])))
        owners = {tuple((o["kind"], o["name"]) for o in p["metadata"].get("ownerReferences", [])) for p in before["items"]}
        assert len(before["items"]) == expected["observedPods"], "wrong pod count"
        assert unready == expected["expectedUnreadyPods"], (unready, expected)
        assert len(owners) == expected["expectedReplicaSets"], "wrong observed owner count"
        outcomes = {}
        for name, flags in [("default", []), ("events", ["--show-events=true"]), ("no-events", ["--show-events=false"])]:
            result = self.kube("describe", "pods", "-n", namespace, "-l", "app=" + namespace, *flags,
                               capture=namespace + "/pods-" + name + ".txt")
            count = result.stdout.count(b"\nEvents:")
            expected_events = name == "events" or (name == "default" and version == "v1.32.2")
            assert count == (len(before["items"]) if expected_events else 0), (name, count, expected_events)
            outcomes[name] = {"eventsSections": count, "bytes": len(result.stdout), "sha256": digest(result.stdout)}
        self.kube("events", "-n", namespace, "--types=Warning", capture=namespace + "/warnings.txt")
        self.kube("get", "events", "-n", namespace, "-o", "json", capture=namespace + "/events-truth.json")
        after = self.pods(namespace, capture=namespace + "/truth.json")
        equal = material(before) == material(after)
        write_json(self.out / namespace / "capture-validation.json", {
            "outcomes": outcomes, "expected": expected, "materialStateEqual": equal,
            "beforeMaterial": material(before), "afterMaterial": material(after)})
        # ErrImagePull -> ImagePullBackOff is a real clock-dependent transition. It must
        # be reported for adjudication rather than silently relabeled or edited away.
        if not equal:
            print(f"NOTICE: {namespace}: material state changed between captures; inspect receipt", flush=True)

    def execute(self):
        version_info = json.loads(self.kube("version", "--client", "-o", "json", capture="client-version.json").stdout)
        version = version_info["clientVersion"]["gitVersion"]
        if version not in NODE_IMAGES:
            raise ValueError("Unsupported capture client: " + version)
        kind = self.run([self.args.kind, "version"], capture="kind-version.txt").stdout.decode().strip()
        expected_kind = KIND_VERSIONS[version]
        if kind.split()[:2] != ["kind", expected_kind]:
            raise ValueError(f"Expected kind {expected_kind} for {version}, got {kind}")
        self.run(["docker", "version"], capture="docker-version.txt")
        write_json(self.out / "provenance.json", {"schema": 1, "scope": "native-prototype-captures",
            "candidateSha": os.environ.get("CANDIDATE_SHA"), "runId": os.environ.get("GITHUB_RUN_ID"),
            "runAttempt": os.environ.get("GITHUB_RUN_ATTEMPT"), "platform": platform.platform(),
            "python": platform.python_version(), "kubectl": version_info, "kind": kind,
            "kindRelease": "https://github.com/kubernetes-sigs/kind/releases/tag/" + expected_kind,
            "nodeImage": NODE_IMAGES[version], "appImage": APP_IMAGE,
            "recipe": "gustavomhss/HuGR-Lean@e698e19ae313e6985b38edaffd449488a51569cc:docs/benchmark/kubectl-pod-describe.md",
            "license": "MIT", "modifications": __doc__})
        self.started = True
        self.run([self.args.kind, "create", "cluster", "--name", self.cluster, "--kubeconfig", self.env["KUBECONFIG"],
                  "--wait", "180s", "--image", NODE_IMAGES[version]], capture="kind-create.txt", timeout=300)
        self.kube("version", "-o", "json", capture="versions.json")
        self.mixed()
        self.heldout()
        for namespace in ("checkout", "billing"):
            self.capture_case(namespace, version)
        if self.args.post_capture:
            self.run([*self.args.post_capture, str(self.out)], capture="post-capture.txt", timeout=1800)

    def close(self):
        if self.started:
            self.run([self.args.kind, "delete", "cluster", "--name", self.cluster,
                      "--kubeconfig", self.env["KUBECONFIG"]], capture="kind-delete.txt", check=False)
        self.private.cleanup()
        write_json(self.out / "commands.json", self.commands)
        hashes = [{"path": str(p.relative_to(self.out)), "bytes": p.stat().st_size,
                   "sha256": digest(p.read_bytes())} for p in sorted(self.out.rglob("*")) if p.is_file()]
        write_json(self.out / "artifact-hashes.json", hashes)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, help="New artifact directory, outside repository")
    parser.add_argument("--kubectl", default=shutil.which("kubectl"))
    parser.add_argument("--kind", default=shutil.which("kind"))
    parser.add_argument("--post-capture", nargs=argparse.REMAINDER,
                        help="Optional argv, no shell; capture root is appended while cluster is alive")
    args = parser.parse_args()
    if not args.kubectl or not args.kind:
        parser.error("kubectl and kind binaries are required")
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
