"""Pure validation for controlled K3 observations and offline OpenCode exports.

This is a benchmark oracle, not a production parser or arbitrary-boundary proof.
It never invokes a process, reads credentials, or changes comparator policy.
"""
import math
import re


def require(condition, message):
    if not condition:
        raise ValueError(message)


def named(values, label):
    require(isinstance(values, list), label + " must be an array")
    result = {}
    for value in values:
        require(isinstance(value, dict), label + " contains a nonobject")
        name = value.get("name")
        require(isinstance(name, str) and bool(name), label + " lacks a literal name")
        require(name not in result, label + " repeats " + name)
        result[name] = value
    return result


def native_blocks(raw):
    require(isinstance(raw, str), "Native observation must be text")
    owned, parsed, unavailable = {}, {}, []
    for block in re.split(r"(?m)(?=^Name:[ \t]+)", raw):
        if not block.strip():
            continue
        match = re.match(r"Name:[ \t]+(\S+)\r?\n", block)
        require(match is not None, "Unknown controlled describe preamble")
        pod = match[1]
        require(pod not in owned, "Native describe repeats pod " + pod)
        source_lines = block.splitlines()
        namespaces = [m[1] for line in source_lines
                      if (m := re.fullmatch(r"Namespace:[ \t]+(\S+)[ \t]*", line))]
        require(len(namespaces) == 1, "Native namespace is missing or repeated for " + pod)
        owned[pod] = {"lines": [line.strip() for line in source_lines if line.strip()], "containers": {}}
        parsed[pod] = {"namespace": namespaces[0], "conditions": {}, "kinds": {}}
        if not any(line.startswith("Events:") for line in source_lines):
            unavailable.append(pod)
        section, container, seen_sections = None, None, set()
        for line in source_lines:
            if line and not line.startswith(" "):
                section = line if line in ("Containers:", "Init Containers:", "Conditions:") else None
                container = None
                if section:
                    require(section not in seen_sections, "Repeated controlled section in " + pod)
                    seen_sections.add(section)
            elif section == "Conditions:" and line.strip():
                if re.fullmatch(r"[ \t]+Type[ \t]+Status[ \t]*", line):
                    continue
                condition = re.fullmatch(r"[ \t]+(\S+)[ \t]+(True|False|Unknown)[ \t]*", line)
                require(condition is not None, "Unknown controlled condition in " + pod)
                name, value = condition.groups()
                require(name not in parsed[pod]["conditions"], "Repeated native condition in " + pod)
                parsed[pod]["conditions"][name] = value
            elif section in ("Containers:", "Init Containers:"):
                name = re.fullmatch(r"  ([a-z0-9][a-z0-9.-]*):", line)
                if name:
                    container = name[1]
                    require(container not in owned[pod]["containers"], "Repeated native container in " + pod)
                    owned[pod]["containers"][container] = []
                    parsed[pod]["kinds"][container] = section
                elif container:
                    owned[pod]["containers"][container].append(line.strip())
    require(bool(owned), "No controlled native pods")
    return owned, parsed, unavailable


def source_oracle(raw, truth):
    """Bind every controlled pod, condition and container readiness to API truth."""
    owned, parsed, unavailable = native_blocks(raw)
    require(isinstance(truth, dict) and isinstance(truth.get("items"), list), "Missing native pod truth")
    actual, expected = {}, {}
    for pod in truth["items"]:
        require(isinstance(pod, dict), "Nonobject pod in truth")
        metadata, spec, status = pod.get("metadata"), pod.get("spec"), pod.get("status")
        require(all(isinstance(value, dict) for value in (metadata, spec, status)), "Incomplete controlled pod truth")
        name = metadata.get("name")
        require(isinstance(name, str) and name not in actual, "Missing or repeated truth pod name")
        require(name in owned, "Truth pod is missing from native describe: " + name)
        actual[name] = pod
        require(metadata.get("namespace") == parsed[name]["namespace"], "Truth/native namespace disagreement: " + name)
        conditions = status.get("conditions")
        require(isinstance(conditions, list), "Missing truth conditions for " + name)
        condition_map = {}
        for condition in conditions:
            require(isinstance(condition, dict), "Nonobject truth condition")
            kind, value = condition.get("type"), condition.get("status")
            require(isinstance(kind, str) and kind not in condition_map and value in ("True", "False", "Unknown"),
                    "Invalid or repeated truth condition for " + name)
            condition_map[kind] = value
        require(condition_map == parsed[name]["conditions"], "Truth/native pod conditions disagree: " + name)
        require(condition_map.get("Ready") in ("True", "False"), "Controlled pod readiness is unavailable: " + name)
        all_containers, unready = set(), []
        for spec_key, status_key, section in (("containers", "containerStatuses", "Containers:"),
                                               ("initContainers", "initContainerStatuses", "Init Containers:")):
            containers = named(spec.get(spec_key, []), name + "/" + spec_key)
            statuses = named(status.get(status_key, []), name + "/" + status_key)
            observed = {key for key, kind in parsed[name]["kinds"].items() if kind == section}
            require(set(containers) == set(statuses) == observed, "Truth/native container identities disagree: " + name + "/" + spec_key)
            require(not all_containers.intersection(containers), "Container name occurs in two kinds: " + name)
            all_containers.update(containers)
            for container, current in statuses.items():
                ready = current.get("ready")
                require(type(ready) is bool, "Controlled container readiness is unavailable: " + name + "/" + container)
                rendered = [m[1] for line in owned[name]["containers"][container]
                            if (m := re.fullmatch(r"Ready:[ \t]+(True|False|Unknown)", line))]
                require(rendered == ["True" if ready else "False"], "Truth/native container readiness disagreement: " + name + "/" + container)
                if ready is False:
                    unready.append(container)
        require(bool(all_containers) and not spec.get("ephemeralContainers"), "Unsupported controlled container set: " + name)
        if condition_map["Ready"] == "False":
            expected[name] = unready
    require(set(actual) == set(owned), "Native/truth pod sets differ")
    require(len({p["metadata"]["namespace"] for p in actual.values()}) == 1, "Controlled case spans namespaces")
    return {"expected": expected, "owned": owned, "unavailable": sorted(unavailable)}


def numeric(value):
    return type(value) in (int, float) and math.isfinite(value) and value >= 0


def verify_input_receipt(value, prepare_only):
    require(isinstance(value, dict) and value.get("status") == "verified", "Input preflight did not verify")
    require(type(value.get("runtimeWorkingTreeDirty")) is bool, "Input preflight lacks working-tree state")
    require(prepare_only or value["runtimeWorkingTreeDirty"] is False, "Inference requires a clean runtime working tree")
    return value


def verify_export(data, session_id, prompt, answer, model, events):
    """Validate existing export/transcript data, without invoking the harness."""
    require(isinstance(session_id, str) and bool(session_id), "Missing live session ID")
    require(all(isinstance(value, str) for value in (prompt, answer, model)) and "/" in model, "Invalid comparison identity")
    require(isinstance(data, dict) and isinstance(data.get("info"), dict), "Unknown OpenCode export schema")
    require(data["info"].get("id") == session_id and not data["info"].get("parentID"), "Export session identity is not fresh")
    require(isinstance(events, list) and all(isinstance(event, dict) for event in events), "Unknown transcript event schema")
    require(not any(event.get("type") in ("tool_use", "error") for event in events), "Transcript includes a tool or error")
    require(all(event.get("sessionID", session_id) == session_id for event in events), "Transcript spans sessions")
    require(any(event.get("sessionID") == session_id for event in events), "Missing native session event")
    live_text = []
    for event in events:
        if event.get("type") == "text":
            part = event.get("part")
            require(isinstance(part, dict) and isinstance(part.get("text"), str), "Invalid native text event")
            live_text.append(part["text"])
    require("".join(live_text) == answer, "Answer differs from native text events")
    messages = data.get("messages")
    require(isinstance(messages, list) and bool(messages), "Missing exported messages")
    users, assistants, message_ids = [], [], set()
    for message in messages:
        require(isinstance(message, dict) and isinstance(message.get("info"), dict), "Unknown message schema")
        info, parts = message["info"], message.get("parts")
        require(info.get("sessionID") == session_id, "Message belongs to another session")
        identifier = info.get("id")
        require(isinstance(identifier, str) and identifier and identifier not in message_ids, "Missing or repeated message ID")
        message_ids.add(identifier)
        require(isinstance(parts, list) and bool(parts), "Missing message parts")
        for part in parts:
            require(isinstance(part, dict), "Unknown message part")
            require(part.get("sessionID", session_id) == session_id and part.get("messageID", identifier) == identifier,
                    "Part ownership disagrees with message")
            require(not part.get("ignored") and not part.get("synthetic"), "Export includes synthetic or ignored content")
        role = info.get("role")
        require(role in ("user", "assistant"), "Unexpected exported message role")
        (users if role == "user" else assistants).append(message)
    require(len(users) == 1 and assistants and messages[0] is users[0], "Session is not one fresh user turn")
    require(all(part.get("type") == "text" and isinstance(part.get("text"), str) for part in users[0]["parts"]),
            "User prompt includes other content")
    require("".join(part["text"] for part in users[0]["parts"]) == prompt, "Exported prompt differs from submitted prompt")
    provider, model_id = model.split("/", 1)
    tokens, exported_text = [], []
    for message in assistants:
        info = message["info"]
        require(info.get("providerID") == provider and info.get("modelID") == model_id, "Exported model differs")
        require(not info.get("error") and info.get("parentID", users[0]["info"]["id"]) == users[0]["info"]["id"],
                "Assistant error or unexpected parent turn")
        for part in message["parts"]:
            require(part.get("type") in ("text", "reasoning", "step-start", "step-finish"), "Export includes tool or unsupported content")
            if part["type"] == "text":
                require(isinstance(part.get("text"), str), "Assistant text is invalid")
                exported_text.append(part["text"])
        usage = info.get("tokens")
        require(isinstance(usage, dict) and isinstance(usage.get("cache", {}), dict), "Missing native token usage")
        require(all(numeric(usage.get(field, 0)) for field in ("input", "output", "reasoning")), "Invalid native token usage")
        require(all(numeric(usage.get("cache", {}).get(field, 0)) for field in ("read", "write")), "Invalid native cache usage")
        tokens.append(usage)
    require("".join(exported_text) == answer, "Exported answer differs from streamed answer")
    require(sum(t.get("input", 0) + t.get("output", 0) for t in tokens) > 0, "No real model token usage")
    completed = assistants[-1]["info"].get("time")
    require(isinstance(completed, dict) and numeric(completed.get("completed")) and completed["completed"] > 0,
            "Final assistant completion time is missing")
    require(assistants[-1]["info"].get("finish") == "stop",
            "Final assistant message is incomplete")
    return {"providerTokens": tokens, "freshSessionVerified": True, "exportBindingVerified": True,
            "fullWorkflowTokens": {field: sum(t.get(field, 0) for t in tokens) for field in ("input", "output", "reasoning")},
            "fullWorkflowCacheTokens": {field: sum(t.get("cache", {}).get(field, 0) for t in tokens) for field in ("read", "write")}}
