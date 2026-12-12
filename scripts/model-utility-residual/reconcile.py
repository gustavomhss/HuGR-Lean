#!/usr/bin/env python3
"""Reconcile one frozen 36-slot collection offline; never judge answer quality.

Receipt/usage contract: MIT scripts/model-utility-080/run-muse-r2.py at
fc19ab2459ccaf0d40ac6f663a9174f25298563b (transport-248.py). This reader
independently checks retained bytes and accounting; it imports no executor,
contacts no provider and runs no product command. Blind keys stay separate.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import secrets

PRODUCT = "fc5f8ef87497d207f5458a29c9f3e93afc1b9744"
MODEL = "meta/muse-ember-1.1:free"
TRANSPORT = "c6abda864245a5de1dc1ca76cfd32a92a140d1fc07d50ff6ad2f6691aa1507b5"
CONFIG = {"model": MODEL, "stream": False, "temperature": 0, "max_tokens": 8192,
          "provider": {"only": ["meta"], "order": ["meta"], "allow_fallbacks": False,
                       "max_price": {"prompt": 0, "completion": 0, "request": 0}}}
PENDING = "pending_offline_blind"


def sha(value):
    return hashlib.sha256(value if isinstance(value, bytes) else value.encode("utf-8")).hexdigest()


def unique(pairs):
    value = {}
    for key, item in pairs:
        if key in value:
            raise ValueError("duplicate JSON key")
        value[key] = item
    return value


def decode(value):
    return json.loads(value, object_pairs_hook=unique,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError("nonfinite JSON")))


def dump(value):
    return json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n"


def number(value):
    return type(value) in (int, float) and math.isfinite(value) and value >= 0


def usage_of(response):
    """Match #248 accounting, including optional subcounts and unknown cost."""
    u = response.get("usage") if isinstance(response, dict) else None
    if not isinstance(u, dict):
        return None
    vals = [u.get(k) for k in ("prompt_tokens", "completion_tokens", "total_tokens")]
    if not all(type(v) is int and v >= 0 for v in vals) or vals[2] != vals[0] + vals[1]:
        return None
    details = [u.get("completion_tokens_details") or {}, u.get("prompt_tokens_details") or {}]
    subcounts, invalid = [], []
    for detail, key, limit in zip(details, ("reasoning_tokens", "cached_tokens"), (vals[1], vals[0])):
        value = detail.get(key) if isinstance(detail, dict) else None
        if value is not None and not (type(value) is int and 0 <= value <= limit):
            invalid.append(key)
            value = None
        subcounts.append(value)
    return dict(zip(("input", "output", "total"), vals), reasoning=subcounts[0], cachedInput=subcounts[1],
                invalidSubcounts=invalid, cost=u.get("cost") if number(u.get("cost")) else None)


def receipt_usage(value):
    if not isinstance(value, dict):
        return None
    raw = {"usage": {"prompt_tokens": value.get("input"), "completion_tokens": value.get("output"),
                     "total_tokens": value.get("total"), "cost": value.get("cost"),
                     "completion_tokens_details": {"reasoning_tokens": value.get("reasoning")},
                     "prompt_tokens_details": {"cached_tokens": value.get("cachedInput")}}}
    result = usage_of(raw)
    invalid = value.get("invalidSubcounts")
    valid_flags = isinstance(invalid, list) and all(k in ("reasoning_tokens", "cached_tokens") for k in invalid)
    return value if (result is not None and set(result) == set(value) and valid_flags and
                     all(result[k] == value[k] for k in result if k != "invalidSubcounts")) else None


def schedule(ids):
    rows = []
    for repetition in range(1, 4):
        offset = (repetition - 1) * 5 % len(ids)
        for cid in ids[offset:] + ids[:offset]:
            for arm in (("native", "lean") if (ids.index(cid) + repetition) % 2 else ("lean", "native")):
                rows.append({"case": cid, "arm": arm, "repetition": repetition})
    return rows


def prompt(case, arm):
    access = ("\n\nOriginal available: hugr-lean recall " + case["recovery"]["rawId"] +
              ". Inspection is optional; full, range and literal search are available.") if case.get("recovery") else ""
    return case["context"] + "\n\n" + case["question"] + access + "\n\nBEGIN OBSERVATION\n" + case[arm] + "\nEND OBSERVATION"


class Audit:
    def __init__(self, prepared, execution):
        self.prepared, self.execution = prepared, execution
        self.issues, self.generations = [], {}

    def path(self, path):
        for root, prefix in ((self.prepared, "prepared"), (self.execution, "execution")):
            if path.is_relative_to(root):
                return prefix + "/" + path.relative_to(root).as_posix()
        return path.name

    def check(self, valid, code, path, local=None):
        if not valid:
            issue = {"path": self.path(path), "code": code}
            self.issues.append(issue)
            if local is not None:
                local.append(issue)
        return bool(valid)

    def read(self, path, local=None, required=True, json_value=True):
        if not path.is_file():
            if required:
                self.check(False, "missing_file", path, local)
            return None
        try:
            value = path.read_bytes()
            return decode(value) if json_value else value
        except (OSError, ValueError, UnicodeError):
            self.check(False, "unreadable_or_invalid_JSON" if json_value else "unreadable_file", path, local)
            return None


def read_call(area, audit):
    issues = []
    receipt = audit.read(area / "receipt.json", issues)
    receipt = receipt if isinstance(receipt, dict) else {}
    request_bytes = audit.read(area / "request.json", issues, json_value=False)
    response_bytes = audit.read(area / "response.json", issues, required=False, json_value=False)
    request = audit.read(area / "request.json", issues) if request_bytes is not None else None
    response = None
    if response_bytes:
        try:
            response = decode(response_bytes)
        except (ValueError, UnicodeError):
            pass  # Interrupted/error responses remain accounted attempts.
    request_ok = audit.check(request_bytes is not None and receipt.get("requestSha256") == sha(request_bytes),
                             "request_SHA_mismatch_or_missing", area, issues)
    response_ok = response_bytes is not None and receipt.get("responseSha256") == sha(response_bytes)
    if receipt.get("responseSha256") is not None or response_bytes is not None:
        audit.check(response_ok, "response_SHA_mismatch_or_missing", area, issues)
    measured = usage_of(response)
    if isinstance(response, dict):
        audit.check(receipt.get("providerUsage") == measured, "receipt_usage_differs_from_response", area, issues)
        for key, response_key in (("generationId", "id"), ("model", "model"), ("provider", "provider")):
            audit.check(receipt.get(key) == response.get(response_key), "receipt_" + key + "_differs", area, issues)
    usage = measured or receipt_usage(receipt.get("providerUsage"))
    elapsed = receipt.get("elapsedSeconds")
    call = {"path": audit.path(area), "requestSha256": sha(request_bytes) if request_bytes is not None else None,
            "responseSha256": sha(response_bytes) if response_bytes is not None else None,
            "requestVerified": request_ok, "responseVerified": response_ok,
            "receiptStatus": receipt.get("status"), "httpStatus": receipt.get("httpStatus"),
            "errorType": receipt.get("errorType"), "generationId": receipt.get("generationId"),
            "model": receipt.get("model"), "provider": receipt.get("provider"), "usage": usage,
            "usageSource": "response" if measured else "receipt_unverified" if usage else "unknown",
            "usageVerified": bool(measured and response_ok and receipt.get("providerUsage") == measured),
            "providerSeconds": elapsed if number(elapsed) else None, "declaredRecallCalls": 0, "tools": [], "issues": issues}
    identity = isinstance(response, dict) and response.get("model") == MODEL and response.get("provider") == "Meta"
    call["identityVerified"] = bool(identity and response_ok)
    if isinstance(response, dict) and receipt.get("httpStatus") == 200 and not response.get("error"):
        audit.check(identity, "Muse_Meta_identity_mismatch", area, issues)
        generation = response.get("id")
        if audit.check(isinstance(generation, str) and bool(generation), "generation_ID_missing", area, issues):
            if generation in audit.generations:
                previous = audit.generations[generation]
                audit.check(False, "generation_ID_reused", area, issues)
                prior = {"path": previous["path"], "code": "generation_ID_reused"}
                previous["issues"].append(prior)
                audit.issues.append(prior)
            else:
                audit.generations[generation] = call
        audit.check(measured is not None, "provider_usage_unknown", area, issues)
    if usage:
        audit.check(not usage["invalidSubcounts"], "invalid_token_subcounts", area, issues)
        audit.check(usage["cost"] == 0, "reported_cost_nonzero_or_unknown", area, issues)
    if request is not None:
        audit.check(isinstance(request, dict), "request_not_object", area, issues)
        if isinstance(request, dict):
            for key, value in CONFIG.items():
                audit.check(request.get(key) == value, "request_config_differs_" + key, area, issues)
            audit.check(not set(request) - set(CONFIG) - {"messages", "tools", "tool_choice"},
                        "undeclared_request_setting", area, issues)
    call["transportComplete"] = bool(request_ok and response_ok and identity and measured and
        receipt.get("httpStatus") == 200 and not receipt.get("errorType") and
        isinstance(response, dict) and not response.get("error") and number(elapsed))
    return call, request, response, receipt


def read_tools(area, message, call, audit):
    messages = []
    declared = message.get("tool_calls") or []
    if not isinstance(declared, list):
        audit.check(False, "invalid_tool_calls", area, call["issues"])
        return messages
    # Fan-out beyond the frozen bound is a retained task limit, not executed recalls.
    expected_dirs = {"tool-" + str(i) for i in range(len(declared))} if len(declared) <= 8 else set()
    actual_dirs = {p.name for p in area.glob("tool-*") if p.is_dir()}
    for name in sorted(actual_dirs | expected_dirs):
        tool_area, local = area / name, []
        receipt = audit.read(tool_area / "tool-receipt.json", local)
        receipt = receipt if isinstance(receipt, dict) else {}
        streams = {}
        for stream in ("stdout", "stderr"):
            raw = audit.read(tool_area / (stream + ".bin"), local, json_value=False)
            streams[stream] = raw
            audit.check(raw is not None and receipt.get(stream + "Sha256") == sha(raw),
                        stream + "_SHA_mismatch_or_missing", tool_area, local)
            audit.check(raw is not None and receipt.get("bytes" if stream == "stdout" else "stderrBytes") == len(raw),
                        stream + "_byte_count_differs", tool_area, local)
        content = audit.read(tool_area / "tool-result.txt", local, json_value=False)
        if receipt.get("executed") is True and receipt.get("exitCode") == 0:
            audit.check(content == streams["stdout"], "tool_result_differs_from_successful_stdout", tool_area, local)
        elapsed = receipt.get("elapsedSeconds")
        call["tools"].append({"path": audit.path(tool_area), "executed": receipt.get("executed"),
                              "exitCode": receipt.get("exitCode"),
                              "seconds": elapsed if number(elapsed) else None, "issues": local})
        call["issues"].extend(local)
        match = re.fullmatch(r"tool-(\d+)", name)
        index = int(match[1]) if match else len(declared)
        if index < len(declared) and isinstance(declared[index], dict) and content is not None:
            try:
                messages.append((index, {"role": "tool", "tool_call_id": declared[index].get("id"),
                                         "content": content.decode("utf-8")}))
            except UnicodeError:
                audit.check(False, "tool_result_not_UTF8", tool_area, call["issues"])
        else:
            audit.check(False, "orphan_or_missing_tool_result", tool_area, call["issues"])
    return [message for _, message in sorted(messages)]


def read_task(area, slot, case, plan, runtime, audit):
    issues = []
    metadata = audit.read(area / "task.json", issues, required=False)
    metadata = metadata if isinstance(metadata, dict) else None
    paths = sorted((p for p in area.glob("call-*") if p.is_dir()),
                   key=lambda p: (int(p.name[5:]) if p.name[5:].isdigit() else 999, p.name))
    task = {**(slot or {}), "path": audit.path(area), "metadataPresent": metadata is not None,
            "recordedStatus": metadata.get("status") if metadata else "unexecuted" if not paths else "missing_metadata",
            "calls": [], "issues": issues, "final": None, "metadata": metadata}
    history = [{"role": "system", "content": plan["system"]},
               {"role": "user", "content": prompt(case, slot["arm"])}] if case and slot else None
    receipts, final_seen = [], False
    for index, path in enumerate(paths, 1):
        call, request, response, receipt = read_call(path, audit)
        task["calls"].append(call)
        receipts.append(receipt)
        audit.check(path.name == "call-" + str(index) and index <= 3, "call_order_or_limit_differs", path, call["issues"])
        audit.check(not final_seen, "request_after_first_final", path, call["issues"])
        if history is not None and isinstance(request, dict):
            audit.check(request.get("messages") == history, "request_conversation_differs", path, call["issues"])
            if case.get("recovery"):
                audit.check(request.get("tools") == [runtime.get("tool")] and request.get("tool_choice") == "auto",
                            "declared_recall_tool_differs", path, call["issues"])
            else:
                audit.check("tools" not in request and "tool_choice" not in request, "unexpected_recall_tool", path, call["issues"])
        choices = response.get("choices") if isinstance(response, dict) else None
        if not (isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict)):
            if call["transportComplete"]:
                audit.check(False, "invalid_choices", path, call["issues"])
            read_tools(path, {}, call, audit)
            continue
        choice, message = choices[0], choices[0].get("message")
        if not audit.check(isinstance(message, dict) and message.get("role") == "assistant",
                           "invalid_assistant_message", path, call["issues"]):
            read_tools(path, {}, call, audit)
            continue
        if history is not None:
            history.append(message)
        if message.get("tool_calls"):
            if isinstance(message["tool_calls"], list):
                call["declaredRecallCalls"] = len(message["tool_calls"])
            audit.check(choice.get("finish_reason") == "tool_calls" and bool(case and case.get("recovery")),
                        "invalid_recall_generation", path, call["issues"])
            tool_messages = read_tools(path, message, call, audit)
            if history is not None:
                history.extend(tool_messages)
            continue
        read_tools(path, message, call, audit)
        content, finish = message.get("content"), choice.get("finish_reason")
        content = "" if content is None else content
        if not audit.check(isinstance(content, str) and finish in ("stop", "length"),
                           "invalid_final_response", path, call["issues"]):
            continue
        if not final_seen:
            task["final"] = {"text": content, "finish": finish, "call": call, "answerPath": path / "answer.txt"}
        final_seen = True
    if metadata:
        for key, value in (slot or {}).items():
            audit.check(metadata.get(key) == value, "task_slot_differs_" + key, area, issues)
        audit.check(metadata.get("semanticGrade") == PENDING and metadata.get("answerRetries") == 0,
                    "premature_grade_or_answer_retry", area, issues)
        audit.check(metadata.get("calls") == receipts, "task_receipt_index_differs", area, issues)
        if case and slot:
            audit.check(metadata.get("observationSha256") == sha(case[slot["arm"]]), "observation_SHA_differs", area, issues)
        audit.check(metadata.get("knownUsage") == aggregate(task["calls"])["knownTokens"], "task_known_usage_differs", area, issues)
        if any(call["usage"] is None for call in task["calls"]):
            audit.check(metadata.get("completeAccounting") is False, "task_hides_unknown_usage", area, issues)
        audit.check(number(metadata.get("elapsedSeconds")), "task_latency_missing_or_invalid", area, issues)
        accounted = aggregate(task["calls"])
        if number(metadata.get("elapsedSeconds")):
            audit.check(metadata["elapsedSeconds"] + 0.000001 >= accounted["knownProviderSeconds"] + accounted["knownRecallSeconds"],
                        "task_latency_smaller_than_its_components", area, issues)
    elif paths:
        audit.check(False, "task_metadata_missing", area, issues)
    final = task["final"]
    declared_final = bool(metadata and (metadata.get("finalTextPresent") or metadata.get("answerPath") or
                                       metadata.get("status") in ("answered", "answer_truncated", "empty_final")))
    if final and declared_final:
        answer = audit.read(final["answerPath"], issues, json_value=False)
        audit.check(answer is not None and answer == final["text"].encode("utf-8"), "final_answer_file_differs", area, issues)
        if metadata:
            status = "answer_truncated" if final["finish"] == "length" else "answered" if final["text"].strip() else "empty_final"
            audit.check(metadata.get("answerSha256") == sha(final["text"]) and
                        metadata.get("answerPath") == final["answerPath"].relative_to(area).as_posix() and
                        metadata.get("finishReason") == final["finish"] and metadata.get("status") == status and
                        metadata.get("finalTextPresent") == bool(final["text"].strip()), "task_final_metadata_differs", area, issues)
    elif not final:
        audit.check(not declared_final, "task_claims_missing_final", area, issues)
    return task


def aggregate(calls):
    known = [row["usage"] for row in calls if row["usage"] is not None]
    tools = [tool for row in calls for tool in row["tools"]]
    return {"attemptedRequests": len(calls), "knownTokens": {key: sum(u[key] for u in known) for key in ("input", "output", "total")},
            "requestsWithUnknownUsage": len(calls) - len(known),
            "requestsWithUnverifiedUsage": sum(not c["usageVerified"] for c in calls if c["usage"] is not None),
            "knownReasoningTokens": sum(u["reasoning"] for u in known if u["reasoning"] is not None),
            "knownCachedInputTokens": sum(u["cachedInput"] for u in known if u["cachedInput"] is not None),
            "requestsWithUnknownReasoning": len(calls) - sum(u["reasoning"] is not None for u in known),
            "requestsWithUnknownCachedInput": len(calls) - sum(u["cachedInput"] is not None for u in known),
            "knownReportedCost": math.fsum(u["cost"] for u in known if u["cost"] is not None),
            "requestsWithUnknownCost": len(calls) - sum(u["cost"] is not None for u in known),
            "knownProviderSeconds": math.fsum(c["providerSeconds"] for c in calls if c["providerSeconds"] is not None),
            "requestsWithUnknownLatency": sum(c["providerSeconds"] is None for c in calls),
            "declaredRecallCalls": sum(c["declaredRecallCalls"] for c in calls),
            "recallOperations": len(tools), "executedRecalls": sum(t["executed"] is True for t in tools),
            "knownRecallSeconds": math.fsum(t["seconds"] for t in tools if t["seconds"] is not None),
            "executedRecallsWithUnknownLatency": sum(t["executed"] is True and t["seconds"] is None for t in tools)}


def aggregate_tasks(tasks):
    value = aggregate([call for task in tasks for call in task["calls"]])
    observed = [t["metadata"].get("elapsedSeconds") for t in tasks if t["metadata"] is not None]
    value["knownTaskSeconds"] = math.fsum(seconds for seconds in observed if number(seconds))
    value["recordedTasksWithUnknownLatency"] = sum(not number(seconds) for seconds in observed)
    value["attemptedTasksWithoutMetadata"] = sum(bool(t["calls"]) and t["metadata"] is None for t in tasks)
    return value


def validate_prepared(audit):
    cases = audit.read(audit.prepared / "cases.json")
    plan = audit.read(audit.prepared / "plan.json")
    provenance = audit.read(audit.prepared / "provenance.json")
    if not (isinstance(cases, list) and len(cases) == 6 and all(isinstance(c, dict) for c in cases)
            and isinstance(plan, dict) and isinstance(provenance, dict)):
        raise ValueError("six cases, plan and provenance are required")
    ids = [case.get("id") for case in cases]
    if not (all(isinstance(cid, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,95}", cid) for cid in ids)
            and len(set(ids)) == 6 and isinstance(plan.get("system"), str)):
        raise ValueError("invalid case identities or frozen system prompt")
    for case in cases:
        if not all(isinstance(case.get(key), str) and case[key] for key in ("context", "question", "native", "lean")) or "expected" not in case:
            raise ValueError("missing frozen case prompt, observation or oracle")
    checks = {"schema": "hugr-lean/model-utility-residual-plan/v1", "productSource": PRODUCT,
              "model": MODEL, "provider": "Meta", "cases": 6, "caseIds": ids, "repetitions": 3,
              "maximumCallsPerTask": 3, "maximumRequests": 108, "maximumKnownTokens": 750000,
              "maximumSeconds": 1800, "maximumInFlight": 1, "clientHTTPRetries": 0, "answerRetries": 0,
              "maxOutputTokens": 8192,
              "scheduledTasks": schedule(ids), "transportSha256": TRANSPORT,
              "casesSha256": sha((audit.prepared / "cases.json").read_bytes()),
              "provenanceSha256": sha((audit.prepared / "provenance.json").read_bytes()),
              "systemSha256": sha(plan["system"])}
    for key, value in checks.items():
        audit.check(plan.get(key) == value, "prepared_plan_differs_" + key, audit.prepared / "plan.json")
    for key in ("productSource", "packageManifestSha256", "distributionSha256"):
        audit.check(provenance.get(key) == plan.get(key), "provenance_differs_" + key, audit.prepared / "provenance.json")
    observation_rows = provenance.get("observations", [])
    observations = {row.get("id"): row for row in observation_rows if isinstance(row, dict)}
    audit.check(len(observation_rows) == 6 and set(observations) == set(ids),
                "provenance_observation_inventory_differs", audit.prepared / "provenance.json")
    for case in cases:
        expected = {"nativeSha256": sha(case["native"]), "leanSha256": sha(case["lean"]),
                    "questionSha256": sha(case["question"]), "nativeBytes": len(case["native"].encode()),
                    "leanBytes": len(case["lean"].encode())}
        audit.check(all(observations.get(case["id"], {}).get(k) == v for k, v in expected.items()),
                    "provenance_observation_differs_" + case["id"], audit.prepared / "provenance.json")
    return cases, plan


def reconcile(args):
    audit = Audit(args.prepared, args.execution)
    cases, plan = validate_prepared(audit)
    slots, indexed = schedule([case["id"] for case in cases]), {case["id"]: case for case in cases}
    execution = audit.read(args.execution / "execution.json", required=False)
    runtime = audit.read(args.execution / "runtime.json", required=False)
    runtime = runtime if isinstance(runtime, dict) else {}
    execution_plan = audit.read(args.execution / "plan.json", required=False)
    if execution_plan is not None:
        audit.check(isinstance(execution_plan, dict) and all(execution_plan.get(k) == v for k, v in plan.items()),
                    "execution_plan_differs", args.execution / "plan.json")
    expected_paths = {args.execution / "tasks" / s["case"] / f'r{s["repetition"]}-{s["arm"]}': s for s in slots}
    actual_paths = {p for p in (args.execution / "tasks").glob("*/*") if p.is_dir()}
    if actual_paths:
        audit.check(execution_plan is not None, "execution_plan_missing", args.execution)
        audit.check(runtime.get("config") == CONFIG and runtime.get("answerFeedback") is False and
                    runtime.get("firstFinalStopping") is True and runtime.get("semanticGrading") == "offline_blind_after_collection",
                    "runtime_contract_differs", args.execution)
        for key in ("productSource", "executorSource", "casesSha256", "executorSha256", "transportSha256"):
            audit.check(runtime.get(key) == plan.get(key), "runtime_pin_differs_" + key, args.execution)
    binding_valid = not audit.issues
    tasks = [read_task(path, slot, indexed[slot["case"]], plan, runtime, audit) for path, slot in expected_paths.items()]
    for path in sorted(actual_paths - set(expected_paths)):
        audit.check(False, "unplanned_task_directory", path)
        tasks.append(read_task(path, None, None, plan, runtime, audit))
    calls = [call for task in tasks for call in task["calls"]]
    totals = aggregate_tasks(tasks)
    audit.check(len(calls) <= 108 and totals["knownTokens"]["total"] <= 750000,
                "observed_request_or_token_budget_exceeded", args.execution)
    metadata = [t["metadata"] for t in tasks if t["metadata"] is not None]
    if isinstance(execution, dict):
        audit.check(execution.get("model") == MODEL and execution.get("provider") == "Meta" and
                    execution.get("productSource") == PRODUCT and execution.get("executorSource") == plan.get("executorSource"),
                    "execution_identity_differs", args.execution / "execution.json")
        audit.check(execution.get("tasks") == sorted(metadata, key=lambda t: (t.get("case", ""), f'r{t.get("repetition")}-{t.get("arm")}')),
                    "execution_task_index_differs", args.execution / "execution.json")
        audit.check(execution.get("knownUsage") == totals["knownTokens"] and execution.get("requestsAttempted") == len(calls) and
                    execution.get("attemptsWithUnknownUsage") == totals["requestsWithUnknownUsage"],
                    "execution_accounting_differs", args.execution / "execution.json")
        unexecuted = [s for s, t in zip(slots, tasks) if not t["calls"]]
        audit.check(execution.get("unexecutedTasks") == unexecuted, "execution_unexecuted_inventory_differs", args.execution / "execution.json")
        audit.check(number(execution.get("elapsedSeconds")), "execution_latency_missing_or_invalid", args.execution / "execution.json")
    elif calls:
        audit.check(False, "execution_index_missing", args.execution)
    review, key, slot_rows = [], [], []
    for task in tasks:
        final = task["final"]
        valid_calls = bool(task["calls"]) and all(c["transportComplete"] and not c["issues"] for c in task["calls"])
        eligible = bool(binding_valid and task.get("case") in indexed and valid_calls and
                        not task["issues"] and task["metadataPresent"])
        outcome_recorded = eligible and task["recordedStatus"] in (
            "answered", "answer_truncated", "empty_final", "task_limit_no_final", "task_limit_fanout")
        complete = bool(eligible and task["recordedStatus"] == "answered" and final and
                        final["text"].strip() and final["finish"] == "stop")
        task["complete"] = complete
        task["outcomeRecorded"] = outcome_recorded
        row = {k: task[k] for k in ("case", "arm", "repetition", "path", "metadataPresent", "recordedStatus") if k in task}
        row.update(finalTextPresent=bool(final and final["text"].strip()), outcomeRecorded=outcome_recorded, completeFinalAnswer=complete,
                   qualityStatus=PENDING, consumption=aggregate_tasks([task]), calls=task["calls"], issues=task["issues"])
        slot_rows.append(row)
        # Accounting uncertainty must not selectively discard a verifiable final
        # response. Its private key retains the incomplete collection status.
        accounting_issues = {"provider_usage_unknown", "reported_cost_nonzero_or_unknown",
                             "invalid_token_subcounts", "receipt_usage_differs_from_response"}
        reviewable = bool(final and final["call"]["requestVerified"] and final["call"]["responseVerified"] and
                          final["call"]["identityVerified"] and
                          all(issue["code"] in accounting_issues for issue in final["call"]["issues"]))
        if binding_valid and reviewable and final["text"].strip() and task.get("case") in indexed:
            opaque = "answer-" + secrets.token_hex(16)
            case = indexed[task["case"]]
            packet = {"id": opaque, "context": case["context"], "question": case["question"],
                      "expected": case["expected"], "answer": final["text"]}
            for field in ("rubric", "gradingPolicy"):
                if field in case:
                    packet[field] = case[field]
            review.append(packet)
            key.append({"id": opaque, **{k: task[k] for k in ("case", "arm", "repetition")},
                        "answerPath": audit.path(final["answerPath"]) if final["answerPath"].is_file() else None,
                        "responsePath": final["call"]["path"] + "/response.json", "answerSha256": sha(final["text"]),
                        "recordedStatus": task["recordedStatus"], "outcomeRecorded": outcome_recorded, "completeFinalAnswer": complete})
    pairs, by_case = [], []
    for case in cases:
        group = [t for t in tasks if t.get("case") == case["id"]]
        by_case.append({"case": case["id"], "surface": case.get("surface"), "qualityStatus": PENDING,
                        **{arm: aggregate_tasks([t for t in group if t["arm"] == arm]) for arm in ("native", "lean")}})
        for repetition in range(1, 4):
            arms = {t["arm"]: t for t in group if t["repetition"] == repetition}
            paired = all(arms[arm]["complete"] for arm in ("native", "lean"))
            pair = {"case": case["id"], "repetition": repetition, "pairedFinalEvidence": paired, "qualityStatus": PENDING,
                    "statuses": {arm: arms[arm]["recordedStatus"] for arm in ("native", "lean")}}
            if paired:
                pair["observedTokenDifferenceNativeMinusLean"] = aggregate(arms["native"]["calls"])["knownTokens"]["total"] - aggregate(arms["lean"]["calls"])["knownTokens"]["total"]
            pairs.append(pair)
    complete_slots = sum(t["outcomeRecorded"] for t in tasks[:36])
    summary = {"schema": "hugr-lean/model-utility-residual-summary/v1", "qualityStatus": PENDING, "qualityJudgments": 0,
               "productSource": PRODUCT, "model": MODEL, "provider": "Meta",
               "inputs": [{"path": audit.path(args.prepared / name), "sha256": sha((args.prepared / name).read_bytes())}
                          for name in ("cases.json", "plan.json", "provenance.json")],
               "collection": {"status": "complete" if complete_slots == 36 and not audit.issues else "incomplete_or_unverified",
                              "scheduledSlots": 36, "taskRecords": len(metadata), "attemptedSlots": sum(bool(t["calls"]) for t in tasks[:36]),
                              "completeSlots": complete_slots, "incompleteSlots": 36 - complete_slots,
                              "completeFinalAnswerSlots": sum(t["complete"] for t in tasks[:36]),
                              "unexpectedTaskDirectories": len(actual_paths - set(expected_paths)),
                              "pairedFinalEvidence": sum(p["pairedFinalEvidence"] for p in pairs),
                              "reportedExecutionStatus": execution.get("status") if isinstance(execution, dict) else None,
                              "reportedCampaignSeconds": execution.get("elapsedSeconds") if isinstance(execution, dict) else None},
               "integrity": {"status": "verified" if not audit.issues else "incomplete_or_invalid", "issues": audit.issues},
               "accountingNotes": ["All retained attempts contribute, including blocked, truncated and unpaired attempts.",
                                   "Known totals are reported evidence, not proof that unreported consumption was zero.",
                                   "Reasoning is a completion subcount; cached input is an input subcount. Neither is added twice.",
                                   "Provider and recall latency are components of task latency; do not add them to task seconds.",
                                   "Task seconds include observed harness work; campaign elapsed is reported separately.",
                                   "A recorded terminal outcome may be truncated, empty or tool-limited; these are not complete answer pairs.",
                                   "Paired final evidence and token differences are not judgments of answer quality."],
               "consumption": totals, "byCase": by_case, "pairs": pairs, "slots": slot_rows,
               "blindReviewAnswers": len(review)}
    review.sort(key=lambda item: item["id"])
    key.sort(key=lambda item: item["id"])
    blind = {"schema": "hugr-lean/model-utility-residual-blind-review/v1", "qualityStatus": PENDING,
             "instructions": "Judge the useful decision and material unsupported claims against the frozen semantic rubric. Reference fields are not a recitation checklist. Accept equivalent formulations and grounded hypotheses. Record judgments separately; this packet contains no automatic quality verdict.",
             "answers": review}
    blind_key = {"schema": "hugr-lean/model-utility-residual-blind-key/v1", "blindReviewSha256": sha(dump(blind)), "answers": key}
    return summary, blind, blind_key


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("prepared", "execution", "output"):
        parser.add_argument("--" + name, required=True, type=Path)
    args = parser.parse_args()
    args.prepared, args.execution, args.output = (p.resolve() for p in (args.prepared, args.execution, args.output))
    names = ("summary.json", "blind-review.json", "blind-key.json")
    if any((args.output / name).exists() for name in names):
        parser.error("use a fresh output directory; do not replace an existing blinded review/key")
    try:
        results = reconcile(args)
    except (ValueError, KeyError, TypeError, OSError) as error:
        parser.exit(2, "Cannot reconcile frozen inputs: " + type(error).__name__ + "; source evidence was not modified.\n")
    args.output.mkdir(parents=True, exist_ok=True)
    for name, value in zip(names, results):
        with (args.output / name).open("x", encoding="utf-8") as stream:
            stream.write(dump(value))
    summary = results[0]
    print(dump({"qualityStatus": PENDING, "collection": summary["collection"], "consumption": summary["consumption"],
                "integrityIssues": len(summary["integrity"]["issues"]), "blindReviewAnswers": summary["blindReviewAnswers"]}), end="")
    return 0 if summary["collection"]["status"] == "complete" else 2


if __name__ == "__main__":
    raise SystemExit(main())
