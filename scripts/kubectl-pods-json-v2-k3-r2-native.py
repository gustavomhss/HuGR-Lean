"""Pure source checks for the predeclared r2 native rollout observations.

MIT, HuGR-Lean. No cluster, renderer or model access. The benchmark independently
rechecks the same native owner chain in JavaScript before admitting either case.
"""


def ready(pod):
    values = [value["status"] for value in pod["status"]["conditions"] if value["type"] == "Ready"]
    assert len(values) == 1 and values[0] in ("True", "False"), "Ambiguous current Ready condition"
    return values[0] == "True"


def controller(value, kind):
    owners = [owner for owner in value["metadata"].get("ownerReferences", []) if owner.get("controller") is True]
    assert len(owners) == 1 and owners[0]["kind"] == kind, "Ambiguous native owner"
    return owners[0]


def owners_by_kind(document, rule, baseline):
    expected = {"Deployment": rule["expectedDeployments"],
                "ReplicaSet": rule["expectedBaselineReplicaSets"] if baseline else rule["expectedReplicaSets"]}
    result = {}
    assert len(document["items"]) == sum(expected.values())
    for kind, count in expected.items():
        rows = [row for row in document["items"] if row["kind"] == kind]
        indexed = {row["metadata"]["name"]: row for row in rows}
        assert len(rows) == len(indexed) == len({row["metadata"]["uid"] for row in rows}) == count
        assert all(row["metadata"]["namespace"] == rule["id"] for row in rows)
        result[kind] = indexed
    assert set(result["Deployment"]) == set(rule["creationOrder"])
    return result


def revision(replica):
    value = replica["metadata"]["annotations"]["deployment.kubernetes.io/revision"]
    assert isinstance(value, str) and value.isdigit() and int(value) > 0 and str(int(value)) == value
    return int(value)


def images(value):
    rows = value["spec"]["template"]["spec"]["containers"]
    result = {c["name"]: c["image"] for c in rows}
    assert len(result) == len(rows)
    return result


def pod_owner(pod, owner_records, group):
    reference = controller(pod, "ReplicaSet")
    replica = owner_records["ReplicaSet"][reference["name"]]
    assert reference["uid"] == replica["metadata"]["uid"]
    parent = controller(replica, "Deployment")
    deployment = owner_records["Deployment"][group["deployment"]]
    assert parent["name"] == group["deployment"] and parent["uid"] == deployment["metadata"]["uid"]
    template_hash = replica["spec"]["template"]["metadata"]["labels"]["pod-template-hash"]
    assert isinstance(template_hash, str) and template_hash and pod["metadata"]["labels"]["pod-template-hash"] == template_hash
    assert {c["name"]: c["image"] for c in pod["spec"]["containers"]} == images(replica)
    return replica


def validate_observation(pods, baseline, owners_before, owners_after, expected, rule):
    """Use unchanged native objects; sidecar booleans never replace these checks."""
    before, after = owners_by_kind(owners_before, rule, True), owners_by_kind(owners_after, rule, False)
    old = {pod["metadata"]["name"]: pod for pod in baseline["items"]}
    current = {pod["metadata"]["name"]: pod for pod in pods["items"]}
    assert len(old) == len(baseline["items"]) == rule["expectedBaselinePods"]
    assert len(current) == len(pods["items"]) == rule["expectedObservedPods"]
    assert set(old) <= set(current) and all(ready(pod) for pod in old.values())
    assert all(pod["metadata"]["namespace"] == rule["id"] and pod["metadata"]["labels"]["app"] == rule["id"]
               for pod in [*old.values(), *current.values()])
    assert all(current[name]["metadata"]["uid"] == pod["metadata"]["uid"] for name, pod in old.items())
    new_names = sorted(set(current) - set(old))
    assert len(new_names) == rule["expectedNewRolloutPods"] == 1
    baseline_groups = {group["id"]: sorted(name for name, pod in old.items()
                       if pod["metadata"]["labels"][rule["groupLabelKey"]] == group["id"]) for group in rule["groups"]}
    assert expected["baselineGroups"] == baseline_groups
    assert expected["imagePullPod"] == new_names[0] and expected["imagePullContainer"] == rule["imagePullFault"]["container"]
    assert expected["readinessPod"] == baseline_groups[rule["readinessFault"]["group"]][1]
    assert expected["readinessContainer"] == rule["readinessFault"]["container"]
    assert expected["nowReadyWithOldWarning"] == baseline_groups[rule["retainedWarning"]["group"]][-1]
    assert expected["expectedUnreadyPods"] == sorted([expected["imagePullPod"], expected["readinessPod"]])
    assert sorted(name for name, pod in current.items() if not ready(pod)) == expected["expectedUnreadyPods"]
    assert ready(current[expected["nowReadyWithOldWarning"]])
    rollout, unready_count = None, 0
    for group in rule["groups"]:
        assert len(baseline_groups[group["id"]]) == group["replicas"]
        old_rs = {pod_owner(old[name], before, group)["metadata"]["uid"] for name in baseline_groups[group["id"]]}
        assert len(old_rs) == 1
        old_uid = next(iter(old_rs))
        old_replica = next(row for row in before["ReplicaSet"].values() if row["metadata"]["uid"] == old_uid)
        retained = after["ReplicaSet"][old_replica["metadata"]["name"]]
        assert retained["metadata"]["uid"] == old_uid and retained["spec"]["template"] == old_replica["spec"]["template"]
        assert revision(retained) == revision(old_replica)
        old_deployment, new_deployment = before["Deployment"][group["deployment"]], after["Deployment"][group["deployment"]]
        assert old_deployment["metadata"]["uid"] == new_deployment["metadata"]["uid"]
        assert images(old_replica) == images(old_deployment)
        for deployment in (old_deployment, new_deployment):
            assert deployment["spec"]["replicas"] == group["replicas"]
            assert deployment["spec"]["strategy"] == {"type": "RollingUpdate", "rollingUpdate": {"maxSurge": 1, "maxUnavailable": 0}}
        members = [pod for pod in current.values() if pod["metadata"]["labels"][rule["groupLabelKey"]] == group["id"]]
        is_rollout = group["id"] == rule["rolloutGroup"]
        assert len(members) == group["replicas"] + int(is_rollout)
        observed_owners = {pod_owner(pod, after, group)["metadata"]["uid"] for pod in members}
        if is_rollout:
            assert group["deployment"] == rule["rolloutDeployment"] and len(observed_owners) == 2 and old_uid in observed_owners
            new_uid = next(iter(observed_owners - {old_uid}))
            new_replica = next(row for row in after["ReplicaSet"].values() if row["metadata"]["uid"] == new_uid)
            assert controller(new_replica, "Deployment")["uid"] == controller(retained, "Deployment")["uid"] == new_deployment["metadata"]["uid"]
            assert revision(new_replica) > revision(retained)
            old_template, new_template = retained["spec"]["template"], new_replica["spec"]["template"]
            assert old_template != new_template and old_template["metadata"]["labels"]["pod-template-hash"] != new_template["metadata"]["labels"]["pod-template-hash"]
            fault = rule["imagePullFault"]
            assert images(new_replica) == images(new_deployment)
            assert images(new_replica)[fault["container"]] == fault["image"] != images(retained)[fault["container"]]
            assert images(new_replica) == {**images(retained), fault["container"]: fault["image"]}
            for key, value in rule["rolloutAnnotation"].items():
                assert new_template["metadata"]["annotations"][key] == new_deployment["spec"]["template"]["metadata"]["annotations"][key] == value
            assert pod_owner(current[new_names[0]], after, group)["metadata"]["uid"] == new_uid
            assert all(pod_owner(current[name], after, group)["metadata"]["uid"] == old_uid for name in baseline_groups[group["id"]])
            rollout = {"deploymentUid": new_deployment["metadata"]["uid"], "oldReplicaSetUid": old_uid, "newReplicaSetUid": new_uid,
                       "oldRevision": revision(retained), "newRevision": revision(new_replica),
                       "observedOldPods": group["replicas"], "observedNewPods": 1}
        else:
            assert observed_owners == {old_uid} and old_deployment["spec"]["template"] == new_deployment["spec"]["template"]
        for pod in members:
            assert [c["name"] for c in pod["spec"]["containers"]] == group["containerOrder"]
            statuses = {status["name"]: status for status in pod["status"]["containerStatuses"]}
            assert len(statuses) == len(pod["status"]["containerStatuses"]) == len(group["containerOrder"])
            assert set(statuses) == set(group["containerOrder"])
            for name, status in statuses.items():
                pull = pod["metadata"]["name"] == expected["imagePullPod"] and name == expected["imagePullContainer"]
                probe = pod["metadata"]["name"] == expected["readinessPod"] and name == expected["readinessContainer"]
                assert type(status["ready"]) is bool and status["ready"] == (not (pull or probe)) and len(status["state"]) == 1
                if pull:
                    assert status["state"].get("waiting", {}).get("reason") in ("ErrImagePull", "ImagePullBackOff")
                if probe:
                    assert "running" in status["state"]
                unready_count += not status["ready"]
            assert [c["name"] for c in pod["spec"]["initContainers"]] == [group["initContainer"]]
            init = pod["status"]["initContainerStatuses"]
            assert len(init) == 1 and init[0]["name"] == group["initContainer"]
            assert init[0]["state"].get("terminated", {}).get("exitCode") == 0 and type(init[0]["ready"]) is bool
            assert ready(pod) or init[0]["ready"] is True, "Frozen judge cannot safely score completed init ready=false"
    assert rollout is not None and unready_count == rule["expectedUnreadyRegularContainers"]
    return rollout
