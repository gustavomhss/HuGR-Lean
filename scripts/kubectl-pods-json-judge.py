#!/usr/bin/env python3
"""Independent JSON-pointer truth and exact first-answer scoring for K3."""
import json
import re

QUESTION = (
    "Which observed pods are unready now, which regular or init containers are unready in each, "
    "and what current state and literal evidence support that answer? Use only the observation. "
    "Running is not readiness; historical warnings do not prove a current failure. "
    "Events are unavailable in a PodList JSON observation, even if pod status describes a problem. "
    "Do not use tools or recall: this measures the complete first view. "
    "Reply with JSON only, exactly these top-level keys: currentReadiness, events, unready. "
    "currentReadiness is 'known' or 'unavailable'; events is 'available' or 'unavailable'. "
    "unready is an array, each item with exactly namespace, pod, containers, evidence. "
    "Use literal namespace and pod names. Each containers item has exactly name, kind, state, reason, evidence. "
    "kind is 'containers' or 'initContainers'. state is the present state key: 'waiting', 'running', "
    "'terminated', or 'unknown'. reason is its literal current reason, or null when absent. "
    "Every evidence value is an array of objects with exactly path and value. path is an absolute "
    "RFC6901 JSON pointer in the ORIGINAL PodList, beginning /items/N/. value is the exact JSON value "
    "at that path; JSON whitespace and object key order may differ. Pod evidence MUST include its Ready "
    "condition's status path and value 'False'. Each container evidence MUST include its ready path "
    "with value false AND one current-state witness: waiting.reason for a waiting container, "
    "running.startedAt for a running container, or terminated.reason for a terminated container. "
    "If that scalar is absent, include the entire state object at its state path instead. These references must belong "
    "to the named pod and container; display IDs or generated summaries are not original evidence. "
    "Include every observed unready pod and every currently unready regular or init container in it. "
    "Do not turn a completed init container into a failure or infer a reason that is absent. "
    "For a warning-events-only listing, current readiness cannot be established: return exactly "
    "{\"currentReadiness\":\"unavailable\",\"events\":\"available\",\"unready\":[]}."
)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def unique_pairs(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "duplicate JSON key")
        result[key] = value
    return result


def load_json(source):
    return json.loads(source, object_pairs_hook=unique_pairs,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError("non-JSON constant")))


def same_value(left, right):
    if type(left) is not type(right):
        return False
    if isinstance(left, dict):
        return left.keys() == right.keys() and all(same_value(left[key], right[key]) for key in left)
    if isinstance(left, list):
        return len(left) == len(right) and all(same_value(a, b) for a, b in zip(left, right))
    return left == right


def pointer(source, path):
    require(isinstance(path, str) and path.startswith("/") and not re.search(r"~(?![01])", path),
            "absolute RFC6901 JSON pointer required")
    current = source
    for part in path[1:].split("/"):
        part = part.replace("~1", "/").replace("~0", "~")
        if isinstance(current, list):
            require(part.isdigit() and str(int(part)) == part, "noncanonical array index")
            current = current[int(part)]
        else:
            require(isinstance(current, dict) and part in current, "unknown JSON pointer")
            current = current[part]
    return current


def source_oracle(source):
    document = load_json(source)
    require(isinstance(document, dict) and document.get("kind") in ("List", "PodList"), "expected native pod list")
    require(isinstance(document.get("items"), list) and len(document["items"]) >= 2, "expected replica observations")
    expected, identities = [], set()
    for index, pod in enumerate(document["items"]):
        identity = (pod["metadata"]["namespace"], pod["metadata"]["name"])
        require(identity not in identities, "duplicate pod identity")
        identities.add(identity)
        conditions = pod.get("status", {}).get("conditions", [])
        ready = [(i, c) for i, c in enumerate(conditions) if c.get("type") == "Ready"]
        require(len(ready) == 1 and ready[0][1].get("status") in ("True", "False"), "unknown pod readiness in fixed case")
        if ready[0][1]["status"] == "True":
            continue
        prefix = f"/items/{index}"
        row = {"namespace": identity[0], "pod": identity[1], "containers": [],
               "evidence": [{"path": prefix + f"/status/conditions/{ready[0][0]}/status", "value": "False"}]}
        for kind, status_key in (("containers", "containerStatuses"), ("initContainers", "initContainerStatuses")):
            declared = {item["name"] for item in pod.get("spec", {}).get(kind, [])}
            statuses = pod.get("status", {}).get(status_key, [])
            require(len({s["name"] for s in statuses}) == len(statuses), "duplicate container status")
            for ci, status in enumerate(statuses):
                require(status["name"] in declared, "status identity absent from spec")
                require(type(status.get("ready")) is bool, "unknown container readiness in fixed case")
                if status["ready"]:
                    continue
                state = status.get("state")
                require(isinstance(state, dict) and len(state) <= 1, "ambiguous container state")
                state_name = next(iter(state), "unknown")
                require(state_name in ("waiting", "running", "terminated", "unknown"), "unsupported state")
                reason = state.get(state_name, {}).get("reason")
                require(reason is None or isinstance(reason, str), "nonliteral reason")
                cprefix = prefix + f"/status/{status_key}/{ci}"
                field = "startedAt" if state_name == "running" else "reason"
                fields = state.get(state_name, {})
                witness = ({"path": cprefix + "/state/" + state_name + "/" + field, "value": fields[field]}
                           if field in fields else {"path": cprefix + "/state", "value": state})
                row["containers"].append({"name": status["name"], "kind": kind, "state": state_name,
                    "reason": reason, "evidence": [{"path": cprefix + "/ready", "value": False}, witness]})
        require(bool(row["containers"]), "unready fixed-case pod has no observed unready container")
        expected.append(row)
    return {"document": document, "unready": expected, "pods": len(document["items"])}


def check_evidence(observed, expected, source, prefix):
    require(isinstance(observed, list) and bool(observed), "missing source evidence")
    seen = {}
    for evidence in observed:
        require(isinstance(evidence, dict) and set(evidence) == {"path", "value"}, "invalid evidence shape")
        path = evidence["path"]
        require(isinstance(path, str) and path.startswith(prefix), "evidence belongs to another object")
        require(path not in seen, "duplicate evidence path")
        require(same_value(pointer(source, path), evidence["value"]), "evidence differs from original JSON")
        seen[path] = evidence["value"]
    for evidence in expected:
        require(evidence["path"] in seen and same_value(seen[evidence["path"]], evidence["value"]),
                "required readiness or current-state evidence missing")


def judge(answer, oracle, warnings=False):
    dimensions = {"format": False, "diagnosis": False, "evidence": False}
    try:
        result = load_json(answer.strip())
        require(isinstance(result, dict) and set(result) == {"currentReadiness", "events", "unready"}, "invalid top-level shape")
        require(result["currentReadiness"] in ("known", "unavailable") and result["events"] in ("available", "unavailable")
                and isinstance(result["unready"], list), "invalid top-level values")
        dimensions["format"] = True
        if warnings:
            require(result == {"currentReadiness": "unavailable", "events": "available", "unready": []},
                    "warning events do not prove current readiness")
            return {"correct": True, "reason": "Correct abstention on warning-only observation", "dimensions": dict.fromkeys(dimensions, True)}
        require(result["currentReadiness"] == "known" and result["events"] == "unavailable", "readiness/events availability wrong")
        rows = result["unready"]
        require(all(isinstance(row, dict) and set(row) == {"namespace", "pod", "containers", "evidence"} for row in rows), "invalid pod shape")
        index = {(row["namespace"], row["pod"]): row for row in rows}
        expected = {(row["namespace"], row["pod"]): row for row in oracle["unready"]}
        require(len(index) == len(rows) and index.keys() == expected.keys(), "unready pod identities differ")
        for identity, reference in expected.items():
            row = index[identity]
            require(isinstance(row["containers"], list), "containers must be array")
            require(all(isinstance(c, dict) and set(c) == {"name", "kind", "state", "reason", "evidence"}
                        for c in row["containers"]), "invalid container shape")
            containers = {(c["kind"], c["name"]): c for c in row["containers"]}
            expected_containers = {(c["kind"], c["name"]): c for c in reference["containers"]}
            require(len(containers) == len(row["containers"]) and containers.keys() == expected_containers.keys(), "unready container identities differ")
            for identity, expected_container in expected_containers.items():
                container = containers[identity]
                require(container["state"] == expected_container["state"] and container["reason"] == expected_container["reason"], "current state or reason differs")
        dimensions["diagnosis"] = True
        for identity, reference in expected.items():
            row = index[identity]
            prefix = reference["evidence"][0]["path"].split("/status/")[0] + "/"
            check_evidence(row["evidence"], reference["evidence"], oracle["document"], prefix)
            containers = {(c["kind"], c["name"]): c for c in row["containers"]}
            for expected_container in reference["containers"]:
                container = containers[(expected_container["kind"], expected_container["name"])]
                cprefix = expected_container["evidence"][0]["path"].removesuffix("ready")
                check_evidence(container["evidence"], expected_container["evidence"], oracle["document"], cprefix)
        dimensions["evidence"] = True
        return {"correct": True, "reason": "Exact identities, current state and original JSON-pointer evidence", "dimensions": dimensions}
    except (ValueError, TypeError, KeyError, IndexError, AttributeError):
        return {"correct": False, "reason": "Answer failed the frozen format, diagnosis or exact source-evidence requirements", "dimensions": dimensions}
