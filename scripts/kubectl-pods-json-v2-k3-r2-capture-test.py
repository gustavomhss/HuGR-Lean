#!/usr/bin/env python3
"""Offline synthetic ownership controls; never native captures or model answers."""
import copy
import importlib.util
import json
from pathlib import Path
import sys
import unittest

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("r2_offline_capture", ROOT / "scripts/kubectl-pods-json-v2-k3-r2-capture.py")
capture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(capture)
DESIGN = json.loads((ROOT / capture.DESIGN_PATH).read_text())


def fixture(case_id):
    """Artificial API objects, deliberately not sent to renderer or a model."""
    rule = DESIGN["control"] if case_id == "cart" else DESIGN["holdout"]
    deployments = capture.workload_deployments(DESIGN, case_id)
    before, baseline, groups = [], [], {}

    def reference(kind, obj):
        return {"apiVersion": "apps/v1", "kind": kind, "name": obj["metadata"]["name"],
                "uid": obj["metadata"]["uid"], "controller": True}

    def replica(deployment, group, suffix, revision):
        template = copy.deepcopy(deployment["spec"]["template"])
        template["metadata"]["labels"]["pod-template-hash"] = "fixture-" + group["id"] + "-" + suffix
        return {"apiVersion": "apps/v1", "kind": "ReplicaSet", "metadata": {
            "name": group["deployment"] + "-" + suffix, "namespace": case_id,
            "uid": "fixture-rs-" + group["id"] + "-" + suffix, "labels": template["metadata"]["labels"],
            "annotations": {"deployment.kubernetes.io/revision": str(revision)},
            "ownerReferences": [reference("Deployment", deployment)]}, "spec": {"template": template}}

    def pod(replica, group, suffix):
        template = copy.deepcopy(replica["spec"]["template"])
        name = group["deployment"] + "-" + suffix
        return {"apiVersion": "v1", "kind": "Pod", "metadata": {"name": name, "namespace": case_id,
            "uid": "fixture-pod-" + name, "labels": template["metadata"]["labels"],
            "ownerReferences": [reference("ReplicaSet", replica)]}, "spec": template["spec"],
            "status": {"phase": "Running", "conditions": [{"type": "Ready", "status": "True"}],
                "containerStatuses": [{"name": name, "ready": True, "restartCount": 0,
                    "state": {"running": {"startedAt": "2026-12-07T14:00:00Z"}}} for name in sorted(group["containerOrder"])],
                "initContainerStatuses": [{"name": group["initContainer"], "ready": True,
                    "state": {"terminated": {"exitCode": 0, "reason": "Completed"}}}]}}

    for deployment in deployments:
        group = next(g for g in rule["groups"] if g["deployment"] == deployment["metadata"]["name"])
        deployment["metadata"].update({"namespace": case_id, "uid": "fixture-deployment-" + group["id"],
                                      "annotations": {"deployment.kubernetes.io/revision": "1"}})
        rs = replica(deployment, group, "old", 1)
        before.extend([deployment, rs])
        members = [pod(rs, group, f"old-{index:02d}") for index in range(group["replicas"])]
        baseline.extend(members); groups[group["id"]] = sorted(value["metadata"]["name"] for value in members)
    after = copy.deepcopy(before)
    updated = next(value for value in after if value["kind"] == "Deployment" and value["metadata"]["name"] == rule["rolloutDeployment"])
    updated["metadata"]["annotations"]["deployment.kubernetes.io/revision"] = "2"
    updated["spec"]["template"]["metadata"]["annotations"] = rule["rolloutAnnotation"]
    next(c for c in updated["spec"]["template"]["spec"]["containers"] if c["name"] == rule["imagePullFault"]["container"])["image"] = rule["imagePullFault"]["image"]
    group = next(g for g in rule["groups"] if g["id"] == rule["rolloutGroup"])
    new_rs = replica(updated, group, "new", 2); after.append(new_rs)
    new_pod = pod(new_rs, group, "new-00")
    new_pod["status"]["conditions"][0]["status"] = "False"
    status = next(s for s in new_pod["status"]["containerStatuses"] if s["name"] == rule["imagePullFault"]["container"])
    status.update({"ready": False, "state": {"waiting": {"reason": "ImagePullBackOff"}}})
    current = copy.deepcopy(baseline) + [new_pod]
    readiness_name = groups[rule["readinessFault"]["group"]][1]
    readiness = next(value for value in current if value["metadata"]["name"] == readiness_name)
    readiness["status"]["conditions"][0]["status"] = "False"
    next(s for s in readiness["status"]["containerStatuses"] if s["name"] == rule["readinessFault"]["container"])["ready"] = False
    expected = {"baselineGroups": groups, "imagePullPod": new_pod["metadata"]["name"],
        "imagePullContainer": rule["imagePullFault"]["container"], "readinessPod": readiness_name,
        "readinessContainer": rule["readinessFault"]["container"],
        "nowReadyWithOldWarning": groups[rule["retainedWarning"]["group"]][-1],
        "expectedUnreadyPods": sorted([new_pod["metadata"]["name"], readiness_name]), "observedPods": rule["expectedObservedPods"]}
    recovered = next(value for value in current if value["metadata"]["name"] == expected["nowReadyWithOldWarning"])
    return {"rule": rule, "document": {"kind": "PodList", "items": current}, "baseline": {"kind": "PodList", "items": baseline},
        "ownersBefore": {"kind": "List", "items": before}, "ownersAfter": {"kind": "List", "items": after}, "expected": expected,
        "events": {"kind": "EventList", "items": [{"type": "Warning", "involvedObject": {"uid": recovered["metadata"]["uid"]}}]}}


def verify(value):
    return capture.native.validate_observation(value["document"], value["baseline"], value["ownersBefore"],
        value["ownersAfter"], value["expected"], value["rule"])


class NativeControls(unittest.TestCase):
    def test_both_frozen_cases_have_real_same_deployment_generations(self):
        for case_id in ("cart", "dispatch"):
            with self.subTest(case=case_id):
                value = fixture(case_id); proof = verify(value)
                self.assertNotEqual(proof["oldReplicaSetUid"], proof["newReplicaSetUid"])
                self.assertGreater(proof["observedOldPods"], 0); self.assertEqual(proof["observedNewPods"], 1)

    def test_fabricated_rollout_relationships_are_rejected(self):
        changes = [
            lambda v: v["ownersAfter"]["items"][-1]["metadata"]["ownerReferences"][0].update(uid="foreign-deployment"),
            lambda v: v["ownersAfter"]["items"][-1]["metadata"].update(uid=v["ownersAfter"]["items"][1]["metadata"]["uid"]),
            lambda v: v["ownersAfter"]["items"][-1]["metadata"]["annotations"].update({"deployment.kubernetes.io/revision": "1"}),
            lambda v: v["document"]["items"][-1]["metadata"]["ownerReferences"][0].update(uid="foreign-rs"),
            lambda v: v["document"]["items"][0]["metadata"].update(uid="replacement-old-pod"),
            lambda v: v["document"]["items"][-1]["metadata"]["labels"].update({"pod-template-hash": "unknown"}),
            lambda v: v["baseline"]["items"][0]["status"]["conditions"][0].update(status="False"),
        ]
        for index, change in enumerate(changes):
            with self.subTest(mutation=index):
                value = fixture("dispatch"); change(value)
                with self.assertRaises((AssertionError, KeyError, StopIteration)):
                    verify(value)

    def test_successful_init_with_false_ready_in_unready_pod_is_not_relabelled(self):
        value = fixture("dispatch")
        value["document"]["items"][-1]["status"]["initContainerStatuses"][0]["ready"] = False
        with self.assertRaisesRegex(AssertionError, "Frozen judge"):
            verify(value)

    def test_frozen_selection_cannot_be_replaced_by_an_easier_pod(self):
        value = fixture("cart")
        value["expected"]["readinessPod"] = value["expected"]["baselineGroups"]["service"][0]
        with self.assertRaises(AssertionError):
            verify(value)

    def test_different_image_must_be_in_the_new_native_template(self):
        value = fixture("dispatch")
        new = value["ownersAfter"]["items"][-1]
        new["spec"]["template"]["spec"]["containers"][0]["image"] = capture.base.APP_IMAGE
        with self.assertRaises(AssertionError):
            verify(value)


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--fixture" and sys.argv[2] in ("cart", "dispatch"):
        print(json.dumps(fixture(sys.argv[2])))
    else:
        unittest.main()
