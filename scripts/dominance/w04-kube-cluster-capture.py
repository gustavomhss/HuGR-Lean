#!/usr/bin/env python3
"""Independent W04 kind capture; reuse existing private-cluster lifecycle (MIT).
No production activation, remote cluster, credentials in artifacts, or model calls.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("capture_base", ROOT / "scripts/kubectl-pods-capture.py")
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)

NAMESPACES = [("lean-dom-similar", 16), ("lean-dom-varied", 12)]
EMPTY_NS = "lean-dom-empty"
LABEL = "dominance-fixture"
CLIENT = "v1.32.2"
CLIENT_SHA = "4f6a959dcc5b702135f8354cc7109b542a2933c46b808b248a214c1f69f817ea"
KIND_SHA = "517ab7fc89ddeed5fa65abf71530d90648d9638ef0c4cde22c2c11f8097b8889"
RESOURCE_KINDS = {"deployments": "Deployment", "replicasets": "ReplicaSet", "services": "Service"}


def workload(namespace, count):
    mixed = namespace.endswith("varied")
    items = []
    expected = {}
    for i in range(count):
        name = f"workload-{i:02d}"
        team = ["api", "batch", "web", "worker"][i % 4] if mixed else "web"
        labels = {LABEL: namespace, "component": team, "instance": name}
        replicas = 1 if i < 2 or (mixed and i == 2) else 0
        containers = [{
            "name": "app", "image": base.APP_IMAGE, "command": ["sleep", "3600"],
            "ports": [{"name": "http", "containerPort": 8080 + (i % 3 if mixed else 0)}],
            "resources": {"requests": {"cpu": "10m", "memory": "8Mi"},
                          "limits": {"memory": "32Mi" if not mixed else f"{32 + (i % 4) * 16}Mi"}},
            "env": [{"name": "COMPONENT", "value": team}, {"name": "MODE", "value": "controlled-ci"}],
            "readinessProbe": {"exec": {"command": ["true"]}, "periodSeconds": 2},
        }]
        if mixed and i % 4 == 3:
            containers.append({"name": "metrics", "image": base.APP_IMAGE,
                               "command": ["sleep", "3600"], "resources": {"requests": {"cpu": "5m", "memory": "4Mi"}}})
        pod = {"containers": containers, "terminationGracePeriodSeconds": 1}
        if mixed and i == 2:
            pod["nodeSelector"] = {"dominance.example.invalid/unscheduled": "true"}
        strategy = {"type": "Recreate"} if mixed and i % 3 == 0 else {
            "type": "RollingUpdate", "rollingUpdate": {"maxUnavailable": 0, "maxSurge": 1}}
        deployment = {
            "apiVersion": "apps/v1", "kind": "Deployment",
            "metadata": {"name": name, "namespace": namespace, "labels": labels},
            "spec": {"replicas": replicas, "selector": {"matchLabels": {"instance": name}},
                     "strategy": strategy, "template": {"metadata": {"labels": labels}, "spec": pod}},
        }
        ports = [{"name": "http", "port": 80, "targetPort": containers[0]["ports"][0]["containerPort"]}]
        if mixed and i % 3 == 1:
            ports.append({"name": "metrics", "port": 9090, "targetPort": 9090})
        svc_spec = {"type": "ClusterIP", "selector": {"instance": name}, "ports": ports}
        if mixed and i % 4 == 0:
            svc_spec["clusterIP"] = "None"
        service = {"apiVersion": "v1", "kind": "Service",
                   "metadata": {"name": name, "namespace": namespace, "labels": labels}, "spec": svc_spec}
        items.extend([deployment, service])
        expected[name] = {"replicas": replicas, "ready": 1 if i < 2 else 0,
                          "pending": mixed and i == 2, "ports": ports, "selector": {"instance": name},
                          "headless": svc_spec.get("clusterIP") == "None"}
    return {"apiVersion": "v1", "kind": "List", "items": items}, expected


def parsed(result):
    if result.returncode or result.stderr:
        raise RuntimeError("strict capture exit/stderr gate")
    value = json.loads(result.stdout)
    if value.get("kind") != "List" or value.get("apiVersion") != "v1" or not isinstance(value.get("items"), list):
        raise ValueError("unexpected List envelope")
    return value


def index(value, kind, namespace=None):
    items = {}
    uids = set()
    for item in value["items"]:
        m = item["metadata"]
        assert item["kind"] == kind and m["name"] not in items
        assert m.get("namespace") == namespace
        assert m["uid"] and m["uid"] not in uids
        uids.add(m["uid"])
        items[m["name"]] = item
    return items


def verify_workload(deps, sets, services, expected):
    assert set(deps) == set(services) == set(expected), "resource names differ"
    owners = {}
    for name, rs in sets.items():
        controller = [o for o in rs["metadata"].get("ownerReferences", []) if o.get("controller") is True]
        assert len(controller) == 1 and controller[0]["kind"] == "Deployment"
        owner = controller[0]["name"]
        assert owner in deps and deps[owner]["metadata"]["uid"] == controller[0]["uid"]
        assert owner not in owners, "multiple revisions in fresh workload"
        owners[owner] = rs
    assert set(owners) == set(expected)
    for name, e in expected.items():
        dep, rs, svc = deps[name], owners[name], services[name]
        assert dep["spec"]["replicas"] == rs["spec"]["replicas"] == e["replicas"]
        assert dep["status"].get("observedGeneration") == dep["metadata"]["generation"]
        assert rs["status"].get("observedGeneration") == rs["metadata"]["generation"]
        assert dep["status"].get("readyReplicas", 0) == rs["status"].get("readyReplicas", 0) == e["ready"]
        assert svc["spec"]["selector"] == e["selector"]
        assert len(svc["spec"]["ports"]) == len(e["ports"])
        for actual, planned in zip(svc["spec"]["ports"], e["ports"]):
            assert all(actual[k] == v for k, v in planned.items())
        assert (svc["spec"]["clusterIP"] == "None") == e["headless"]


class Capture(base.Capture):
    def __init__(self, args):
        super().__init__(args)
        self.cluster = "lean-dom-" + self.cluster.rsplit("-", 1)[-1]
        self.env["HOME"] = self.private.name
        self.env.pop("KUBE_CONTEXT", None)
        self.cases = []
        self.expected = {}

    def get(self, resource, namespace=None, capture=None, selector=None):
        argv = ["get", resource]
        if namespace is not None:
            argv += ["-n", namespace]
        if selector is not None:
            argv += ["-l", selector]
        argv += ["--chunk-size=0", "-o", "json"]
        return parsed(self.kube(*argv, capture=capture))

    def measured(self, resource, kind, case, count, namespace=None, selector=None):
        identifier = kind + "-" + case
        path = identifier + ".json"
        row = {"id": identifier, "kind": kind, "scenario": case, "count": count,
               "namespace": namespace, "state": "ERROR", "invocations": 0, "stdout": path,
               "scope": "control" if case in ("single", "empty") else "eligible"}
        self.cases.append(row)
        row["invocations"] = 1
        result = self.get(resource, namespace, capture=path, selector=selector)
        receipt = self.commands[-1]
        assert receipt["exitCode"] == 0 and receipt["stderrBytes"] == 0
        assert len(result["items"]) == count, f"wrong count: {identifier}"
        items = index(result, kind, namespace)
        row.update({"state": "CAPTURED", "receipt": receipt, "identities": sorted(items)})
        return items

    def controller_ready(self, namespace, expected):
        try:
            dep = index(self.get("deployments", namespace), "Deployment", namespace)
            rs = index(self.get("replicasets", namespace), "ReplicaSet", namespace)
            svc = index(self.get("services", namespace), "Service", namespace)
            verify_workload(dep, rs, svc, expected)
            pods = self.get("pods", namespace)["items"]
            if len(pods) != sum(e["replicas"] for e in expected.values()):
                return False
            for p in pods:
                e = expected[p["metadata"]["labels"]["instance"]]
                scheduled = next((c["status"] for c in p.get("status", {}).get("conditions", [])
                                  if c["type"] == "PodScheduled"), None)
                if e["pending"]:
                    assert scheduled == "False" and p.get("status", {}).get("phase") == "Pending"
                else:
                    assert scheduled == "True"
                    assert any(c["type"] == "Ready" and c["status"] == "True"
                               for c in p.get("status", {}).get("conditions", []))
            return True
        except (AssertionError, KeyError, RuntimeError, ValueError):
            return False

    def execute(self):
        assert base.digest(Path(self.args.kubectl).read_bytes()) == CLIENT_SHA
        assert base.digest(Path(self.args.kind).read_bytes()) == KIND_SHA
        assert json.loads(self.kube("version", "--client", "-o", "json").stdout)["clientVersion"]["gitVersion"] == CLIENT
        assert self.run([self.args.kind, "version"]).stdout.decode().split()[:2] == ["kind", "v0.30.0"]
        config = Path(self.private.name) / "kind-config.yaml"
        config.write_text("kind: Cluster\napiVersion: kind.x-k8s.io/v1alpha4\nnodes:\n- role: control-plane\n- role: worker\n- role: worker\n")
        self.started = True
        self.run([self.args.kind, "create", "cluster", "--name", self.cluster,
                  "--kubeconfig", self.env["KUBECONFIG"], "--config", str(config),
                  "--wait", "240s", "--image", base.NODE_IMAGES[CLIENT]], capture="kind-create.txt", timeout=420)
        self.kube("version", "-o", "json", capture="versions.json")
        self.kube("wait", "--for=condition=Ready", "nodes", "--all", "--timeout=180s", timeout=200)
        for namespace, count in NAMESPACES:
            self.kube("create", "namespace", namespace)
            manifest, expected = workload(namespace, count)
            base.write_json(self.out / (namespace + "-manifest.json"), manifest)
            self.expected[namespace] = expected
            self.kube("create", "-f", "-", input_data=json.dumps(manifest).encode(), timeout=120)
        self.kube("create", "namespace", EMPTY_NS)
        for namespace, _ in NAMESPACES:
            self.wait(lambda: self.controller_ready(namespace, self.expected[namespace]),
                      namespace + " actual controller states", seconds=240)
        for namespace, count in NAMESPACES:
            scenario = namespace.rsplit("-", 1)[-1]
            dep = self.measured("deployments", "Deployment", scenario, count, namespace)
            rs = self.measured("replicasets", "ReplicaSet", scenario, count, namespace)
            svc = self.measured("services", "Service", scenario, count, namespace)
            verify_workload(dep, rs, svc, self.expected[namespace])
        nodes = self.measured("nodes", "Node", "all", 3)
        assert len(nodes) == 3
        assert sum("node-role.kubernetes.io/control-plane" in x["metadata"]["labels"] for x in nodes.values()) == 1
        assert all(any(c["type"] == "Ready" and c["status"] == "True"
                       for c in x["status"]["conditions"]) for x in nodes.values())
        first = sorted(nodes)[0]
        one = self.measured("nodes", "Node", "single", 1, selector="kubernetes.io/hostname=" + first)
        assert list(one) == [first] and one[first]["metadata"]["uid"] == nodes[first]["metadata"]["uid"]
        assert self.measured("deployments", "Deployment", "empty", 0, EMPTY_NS) == {}
        assert len(self.cases) == 9

    def close(self):
        base.write_json(self.out / "captures.json", {
            "schema": "hugr-lean/dominance/w04-cluster-captures/1",
            "scope": "disposable real kind cluster; constructed workload, not production",
            "client": CLIENT, "clientSha256": CLIENT_SHA, "kindSha256": KIND_SHA,
            "nodeImage": base.NODE_IMAGES[CLIENT], "appImage": base.APP_IMAGE,
            "candidate": os.environ.get("GITHUB_SHA"), "cases": self.cases,
            "expected": self.expected, "complete": len(self.cases) == 9 and all(c["state"] == "CAPTURED" for c in self.cases),
        })
        super().close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True)
    parser.add_argument("--kubectl", required=True)
    parser.add_argument("--kind", required=True)
    args = parser.parse_args()
    args.post_capture = None
    capture = Capture(args)
    try:
        capture.execute()
    except BaseException as error:
        base.write_json(capture.out / "failure.json", {"type": type(error).__name__, "message": str(error)})
        raise
    finally:
        capture.close()


if __name__ == "__main__":
    main()
