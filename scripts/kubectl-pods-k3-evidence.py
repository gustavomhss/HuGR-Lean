"""Pure validation for controlled K3 observations and offline OpenCode exports.

This is a benchmark oracle, not a production parser or arbitrary-boundary proof.
It never invokes a process, reads credentials, or changes comparator policy.
"""
import hashlib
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


def source_oracle_round4(raw, truth):
    """Prospective evidence placement for the same finite, truth-bound corpus.

    Legacy source_oracle and its return shape stay unchanged. Events never prove
    current readiness; only a literal rendered field path grants container scope.
    """
    oracle = source_oracle(raw, truth)
    _, parsed, _ = native_blocks(raw)
    require(len({pod["namespace"] for pod in parsed.values()}) == 1, "Round4 requires exactly one namespace")
    oracle["namespace"] = next(iter(parsed.values()))["namespace"]
    oracle["round4"] = {}
    for block in re.split(r"(?m)(?=^Name:[ \t]+)", raw):
        if not block.strip():
            continue
        pod = re.match(r"Name:[ \t]+(\S+)", block)[1]
        record = {"conditions": [], "events": [], "containerEvents": {}}
        section = None
        for line in block.splitlines():
            if line and not line.startswith(" "):
                section = line if line in ("Conditions:", "Events:") else None
                continue
            literal = line.strip()
            if not literal:
                continue
            if section == "Conditions:":
                record["conditions"].append(literal)
            elif section == "Events:":
                columns = re.split(r"[ \t]{2,}", literal, maxsplit=4)
                if len(columns) != 5 or columns[0] not in ("Normal", "Warning"):
                    continue
                record["events"].append(literal)
                field = re.match(r"spec\.(containers|initContainers)\{([a-z0-9][a-z0-9.-]*)\}:(?:\s|$)", columns[4])
                if field:
                    kind = "Containers:" if field[1] == "containers" else "Init Containers:"
                    if parsed[pod]["kinds"].get(field[2]) == kind:
                        record["containerEvents"].setdefault(field[2], []).append(literal)
        oracle["round4"][pod] = record
    return oracle


def numeric(value):
    return type(value) in (int, float) and math.isfinite(value) and value >= 0


def verify_input_receipt(value, prepare_only):
    require(isinstance(value, dict) and value.get("status") == "verified", "Input preflight did not verify")
    require(type(value.get("runtimeWorkingTreeDirty")) is bool, "Input preflight lacks working-tree state")
    require(prepare_only or value["runtimeWorkingTreeDirty"] is False, "Inference requires a clean runtime working tree")
    return value


def verify_consumed_inputs(receipt, consumed):
    """Bind the exact buffers used by the scorer/model, after preflight reads."""
    require(isinstance(receipt, dict) and receipt.get("status") == "verified", "Input preflight did not verify")
    require(isinstance(consumed, dict) and set(consumed) == {"input", "view", "truth", "warnings"},
            "Consumed inputs must contain the four verified buffers")
    verified = {}
    for name, data in consumed.items():
        record = receipt.get(name)
        require(isinstance(record, dict), "Missing input preflight record: " + name)
        require(isinstance(record.get("path"), str) and bool(record["path"]), "Missing input path: " + name)
        require(type(record.get("bytes")) is int and record["bytes"] >= 0, "Invalid input byte count: " + name)
        require(isinstance(record.get("sha256"), str) and re.fullmatch(r"[0-9a-f]{64}", record["sha256"]),
                "Invalid input SHA256: " + name)
        require(type(data) is bytes, "Consumed input must be bytes: " + name)
        actual = {"sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data)}
        require(actual["sha256"] == record["sha256"] and actual["bytes"] == record["bytes"],
                "Consumed bytes differ from input preflight: " + name)
        verified[name] = actual
    return {"status": "verified", "inputs": verified}


def part_identity(part, session_id, message_id=None):
    # OpenCode 1.18.17 session.ts partBase requires all three IDs, including text.
    require(isinstance(part, dict), "Unknown message part")
    require(all(isinstance(part.get(key), str) and bool(part[key]) for key in ("id", "sessionID", "messageID")),
            "Missing part identity")
    require(part["sessionID"] == session_id and (message_id is None or part["messageID"] == message_id),
            "Part ownership disagrees with message")
    require(part.get("ignored", False) is False and part.get("synthetic", False) is False,
            "Export includes synthetic or ignored content")
    return part["id"]


def native_usage(usage):
    require(isinstance(usage, dict) and isinstance(usage.get("cache"), dict), "Missing native token usage")
    require(all(field in usage and numeric(usage[field]) for field in ("input", "output", "reasoning")),
            "Missing or invalid native token usage")
    require(all(field in usage["cache"] and numeric(usage["cache"][field]) for field in ("read", "write")),
            "Missing or invalid native cache usage")
    require("total" not in usage or numeric(usage["total"]), "Invalid native total token usage")
    return usage


def verify_export(data, session_id, prompt, answer, model, events):
    """Validate existing export/transcript data, without invoking the harness."""
    require(isinstance(session_id, str) and bool(session_id), "Missing live session ID")
    require(all(isinstance(value, str) for value in (prompt, answer, model)) and "/" in model, "Invalid comparison identity")
    require(isinstance(data, dict) and isinstance(data.get("info"), dict), "Unknown OpenCode export schema")
    require(data["info"].get("id") == session_id and "parentID" not in data["info"], "Export session identity is not fresh")
    require(isinstance(events, list) and bool(events) and all(isinstance(event, dict) for event in events),
            "Unknown transcript event schema")
    messages = data.get("messages")
    require(isinstance(messages, list) and bool(messages), "Missing exported messages")
    users, assistants, message_ids, exported_parts = [], [], set(), {}
    for message in messages:
        require(isinstance(message, dict) and isinstance(message.get("info"), dict), "Unknown message schema")
        info, parts = message["info"], message.get("parts")
        require(info.get("sessionID") == session_id, "Message belongs to another session")
        identifier = info.get("id")
        require(isinstance(identifier, str) and identifier and identifier not in message_ids, "Missing or repeated message ID")
        message_ids.add(identifier)
        require(isinstance(parts, list) and bool(parts), "Missing message parts")
        for part in parts:
            part_id = part_identity(part, session_id, identifier)
            require(part_id not in exported_parts, "Repeated exported part ID")
            exported_parts[part_id] = part
        role = info.get("role")
        require(role in ("user", "assistant"), "Unexpected exported message role")
        (users if role == "user" else assistants).append(message)
    require(len(users) == 1 and assistants and messages[0] is users[0], "Session is not one fresh user turn")
    require(all(part.get("type") == "text" and isinstance(part.get("text"), str) for part in users[0]["parts"]),
            "User prompt includes other content")
    require("".join(part["text"] for part in users[0]["parts"]) == prompt, "Exported prompt differs from submitted prompt")
    provider, model_id = model.split("/", 1)
    tokens, exported_text, exported_text_ids = [], [], []
    for message in assistants:
        info = message["info"]
        require(info.get("providerID") == provider and info.get("modelID") == model_id, "Exported model differs")
        require("error" not in info and info.get("parentID") == users[0]["info"]["id"],
                "Assistant error or unexpected parent turn")
        for part in message["parts"]:
            require(part.get("type") in ("text", "reasoning", "step-start", "step-finish"), "Export includes tool or unsupported content")
            if part["type"] == "text":
                require(isinstance(part.get("text"), str), "Assistant text is invalid")
                exported_text.append(part["text"])
                exported_text_ids.append(part["id"])
        tokens.append(native_usage(info.get("tokens")))
    require("".join(exported_text) == answer, "Exported answer differs from streamed answer")
    assistant_ids = {message["info"]["id"] for message in assistants}
    event_types = {"text": "text", "reasoning": "reasoning", "step_start": "step-start", "step_finish": "step-finish"}
    live_text, live_text_ids = [], []
    for event in events:
        kind = event.get("type")
        require(isinstance(kind, str) and kind in event_types, "Transcript includes a tool, error or unsupported event")
        require(event.get("sessionID") == session_id, "Transcript spans sessions or lacks ownership")
        require(type(event.get("timestamp")) is int and event["timestamp"] > 0, "Missing native event timestamp")
        part = event.get("part")
        part_id = part_identity(part, session_id)
        require(part["messageID"] in assistant_ids and part_id in exported_parts, "Live part is absent from assistant export")
        exported = exported_parts[part_id]
        require(part["messageID"] == exported["messageID"] and part.get("type") == exported.get("type") == event_types[kind],
                "Live/exported part identity or type differs")
        if kind in ("text", "reasoning"):
            require(isinstance(part.get("text"), str) and part["text"] == exported.get("text"), "Live/exported part text differs")
            timing = part.get("time")
            require(isinstance(timing, dict) and all(type(timing.get(key)) is int for key in ("start", "end"))
                    and 0 <= timing["start"] <= timing["end"] and timing["end"] > 0,
                    "Native text/reasoning part was not completed")
            exported_timing = exported.get("time")
            require(isinstance(exported_timing, dict) and all(type(exported_timing.get(key)) is int for key in ("start", "end"))
                    and timing == exported_timing, "Live/exported part timing differs")
        if kind == "text":
            live_text.append(part["text"])
            live_text_ids.append(part_id)
    require(live_text_ids == exported_text_ids and "".join(live_text) == answer,
            "Streamed answer does not bind exactly to exported text parts")
    require(sum(t["input"] + t["output"] for t in tokens) > 0, "No real model token usage")
    completed = assistants[-1]["info"].get("time")
    require(isinstance(completed, dict) and numeric(completed.get("completed")) and completed["completed"] > 0,
            "Final assistant completion time is missing")
    require(assistants[-1]["info"].get("finish") == "stop",
            "Final assistant message is incomplete")
    return {"providerTokens": tokens, "freshSessionVerified": True, "exportBindingVerified": True,
            "livePartBindingVerified": True, "boundLivePartCount": len(events),
            "fullWorkflowTokens": {field: sum(t[field] for t in tokens) for field in ("input", "output", "reasoning")},
            "fullWorkflowCacheTokens": {field: sum(t["cache"][field] for t in tokens) for field in ("read", "write")}}
