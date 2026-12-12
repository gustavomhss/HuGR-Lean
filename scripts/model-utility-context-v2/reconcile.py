#!/usr/bin/env python3
"""MIT context/reconcile.py at ddf5a0a; same raw accounting, current product from frozen plan."""
import argparse
import importlib.util
from pathlib import Path
import sys

spec = importlib.util.spec_from_file_location("context_run", Path(__file__).with_name("run.py"))
run = importlib.util.module_from_spec(spec)
sys.dont_write_bytecode = True
spec.loader.exec_module(run)
recovery = run.load(run.ROOT / "scripts/model-utility-fixes/reconcile.py", "context_recovery_audit")
KEYS = ("input", "output", "total", "reasoning", "cachedInput", "cost")


def check(row, condition, reason):
    if not condition:
        row["errors"].append(reason)


def parsed(path, row):
    try:
        value = run.read(path)
        run.require(isinstance(value, dict), "expected JSON object")
        return value
    except (ValueError, OSError, UnicodeError) as error:
        row["errors"].append(path.name + ":" + str(error))
        return {}


def totals(calls, unique=False):
    selected = [call for call in calls if call.get("usage") and (not unique or call["counted"])]
    return {key: sum(call["usage"].get(key) or 0 for call in selected) for key in KEYS}


def read_call(path, provider):
    row = {"path": str(path), "errors": [], "limitations": [], "blockers": [], "counted": True}
    request, response, receipt = (parsed(path / name, row) for name in ("request.json", "response.json", "receipt.json"))
    for name, field in (("request.json", "requestSha256"), ("response.json", "responseSha256")):
        data = (path / name).read_bytes() if (path / name).is_file() else b""
        row[field] = run.sha(data)
        check(row, receipt.get(field) == row[field], field + "_mismatch")
    usage = provider.usage_of(response)
    row.update(usage=usage, generationId=response.get("id"), model=response.get("model"), provider=response.get("provider"))
    check(row, receipt.get("providerUsage") == usage, "receipt_usage_mismatch")
    check(row, receipt.get("status") == ("received" if receipt.get("httpStatus") is not None else "interrupted"), "receipt_status_mismatch")
    for key, raw_key in (("generationId", "id"), ("model", "model"), ("provider", "provider")):
        check(row, receipt.get(key) == response.get(raw_key), "receipt_" + key + "_mismatch")
    if usage:
        check(row, not usage["invalidSubcounts"], "invalid_usage_subcounts")
        if usage["cost"] != 0:
            row["blockers"].append("nonzero_or_unknown_cost")
        details = response.get("usage", {}).get("cost_details") or {}
        check(row, isinstance(details, dict) and all(type(v) in (int, float) and v == 0 for v in details.values()), "nonzero_or_invalid_cost_details")
        for key in ("reasoning", "cachedInput"):
            if usage[key] is None:
                row["limitations"].append(key + "_not_reported")
    else:
        row["blockers"].append("unknown_usage")
    if receipt.get("httpStatus") != 200 or receipt.get("errorType") or response.get("error"):
        row["blockers"].append("provider_request_incomplete")
    if response.get("model") != run.legacy.MODEL or response.get("provider") != "Meta":
        row["blockers"].append("provider_identity_changed")
    if not isinstance(response.get("id"), str) or not response["id"]:
        row["blockers"].append("missing_generation_id")
    return row, request, response, receipt


def audit_task(case, slot, args, plan, runtime, provider):
    area = args.execution / "tasks" / case["id"] / f"r{slot['repetition']}-{slot['arm']}"
    task = {**slot, "errors": [], "status": "unexecuted", "outcome": "not_observed", "semanticGrade": "pending_offline",
            "answer": None, "answerRetries": 0, "requestedRecalls": 0, "recalls": 0, "calls": []}
    if not area.exists():
        task["knownUsage"] = totals([])
        return task, []
    record = parsed(area / "task.json", task)
    messages = [{"role": "system", "content": plan["system"]}, {"role": "user", "content": run.compose_message(case, slot["arm"])}]
    paths = sorted(area.glob("call-*"), key=lambda p: int(p.name.split("-")[1]) if p.name.split("-")[1].isdigit() else 999)
    if not paths and record.get("status") in ("blocked", "stopped_by_user_signal"):
        task.update(status=record["status"], outcome=record.get("outcome"))
    check(task, [p.name for p in paths] == [f"call-{i}" for i in range(1, len(paths) + 1)], "call_sequence_gap")
    check(task, len(paths) <= plan["maximumCallsPerTask"], "task_generation_bound")
    calls, receipts, tool_ids, finished = [], [], set(), False
    for path in paths:
        row, request, response, receipt = read_call(path, provider)
        row.update(slot); calls.append(row); receipts.append(receipt)
        check(row, not finished, "request_after_first_final_or_limit")
        check(row, request == run.request_body(case, messages), "request_config_or_conversation_mismatch")
        if row["blockers"]:
            task.update(status="blocked", outcome="infrastructure"); finished = True
            continue
        try:
            choices = response.get("choices")
            run.require(isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict), "invalid_choice_shape")
            choice, = choices
            message = choice.get("message")
            run.require(isinstance(message, dict) and message.get("role") == "assistant", "invalid_assistant_message")
            tools = message.get("tool_calls")
            tools = [] if tools is None else tools
            run.require(isinstance(tools, list), "invalid_tool_shape")
            messages.append(message)
            expected_tools = []
            if tools:
                run.require(case.get("recovery"), "undeclared_tool_generation")
                run.require(choice.get("finish_reason") == "tool_calls", "tool_finish_reason_differs")
                task["requestedRecalls"] += len(tools)
                if len(tools) > plan["maximumToolCallsPerGeneration"]:
                    task.update(status="task_limit_fanout", outcome="task_budget"); finished = True
                else:
                    for call in tools:
                        run.require(isinstance(call, dict) and isinstance(call.get("id"), str) and call["id"]
                                    and call["id"] not in tool_ids and isinstance(call.get("function"), dict)
                                    and isinstance(call["function"].get("name"), str) and isinstance(call["function"].get("arguments"), str),
                                    "invalid_or_duplicate_tool_identity")
                        tool_ids.add(call["id"])
                    recovery.extra_call_checks(row, case, runtime)
                    for index, call in enumerate(tools):
                        tool_area = path / f"tool-{index}"; expected_tools.append(tool_area.name)
                        content = (tool_area / "tool-result.txt").read_bytes().decode("utf-8")
                        messages.append({"role": "tool", "tool_call_id": call["id"], "content": content})
                        task["recalls"] += 1
                    task.update(status="task_limit_no_final", outcome="task_budget")
                check(row, not (path / "answer.txt").exists(), "answer_saved_for_tool_generation")
            else:
                answer, finish = message.get("content"), choice.get("finish_reason")
                answer = "" if answer is None else answer
                run.require(isinstance(answer, str) and finish in ("stop", "length"), "invalid_final_protocol")
                task.update(status="answered" if finish == "stop" else "answer_truncated",
                            outcome="pending_semantic_review" if finish == "stop" else "task_budget",
                            answer=answer, answerPath=f"{path.name}/answer.txt", answerSha256=run.sha(answer), finishReason=finish)
                check(row, (path / "answer.txt").read_bytes() == answer.encode(), "saved_first_final_mismatch")
                finished = True
            check(row, sorted(p.name for p in path.glob("tool-*")) == sorted(expected_tools), "tool_directory_coverage")
        except (ValueError, TypeError, KeyError, IndexError, OSError, UnicodeError) as error:
            row["errors"].append("protocol:" + str(error)); task.update(status="blocked", outcome="infrastructure"); finished = True
    if paths and not finished:
        check(task, len(paths) == plan["maximumCallsPerTask"], "unfinished_before_task_budget")
    for key in ("case", "arm", "repetition", "status", "outcome", "semanticGrade", "answerRetries", "recalls", "requestedRecalls"):
        check(task, record.get(key) == task[key], "task_record_" + key + "_mismatch")
    for key in ("answerPath", "answerSha256", "finishReason"):
        check(task, record.get(key) == task.get(key), "task_record_" + key + "_mismatch")
    task["knownUsage"] = totals(calls)
    check(task, record.get("knownUsage") == {k: task["knownUsage"][k] for k in ("input", "output", "total")}, "task_record_usage_mismatch")
    check(task, record.get("calls") == receipts, "task_receipt_coverage_mismatch")
    check(task, record.get("observationSha256") == run.sha(case[slot["arm"]]), "task_observation_digest_mismatch")
    task["calls"] = [row["path"] for row in calls]
    return task, calls


def recount(args, plan, cases, runtime, provider):
    indexed = {case["id"]: case for case in cases}
    tasks, calls = [], []
    for slot in plan["scheduledTasks"]:
        task, rows = audit_task(indexed[slot["case"]], slot, args, plan, runtime, provider)
        tasks.append(task); calls.extend(rows)
    seen = {}
    for call in calls:
        ident = call["generationId"]
        if isinstance(ident, str) and ident:
            if ident in seen:
                call["counted"] = False
                call["errors"].append("duplicate_generation_id"); seen[ident]["errors"].append("duplicate_generation_id")
                check(call, call["responseSha256"] == seen[ident]["responseSha256"], "duplicate_generation_payload_conflict")
                if call["usage"] and not seen[ident]["usage"]:
                    seen[ident]["counted"] = False; call["counted"] = True; seen[ident] = call
            else:
                seen[ident] = call
    index = {(t["case"], t["arm"], t["repetition"]): t for t in tasks}
    for task in tasks:
        related = [c for c in calls if (c["case"], c["arm"], c["repetition"]) == (task["case"], task["arm"], task["repetition"])]
        task["completeAccounting"] = bool(related) and not task["errors"] and all(c["usage"] and not c["errors"] and c["generationId"] for c in related)
    pairs = []
    for cid, repetition in dict.fromkeys((t["case"], t["repetition"]) for t in tasks):
        native, lean = (index.get((cid, arm, repetition)) for arm in ("native", "lean"))
        if not native or not lean:
            continue
        first, second = native["knownUsage"]["total"], lean["knownUsage"]["total"]
        complete = native["completeAccounting"] and lean["completeAccounting"]
        pairs.append({"case": cid, "repetition": repetition, "nativeStatus": native["status"], "leanStatus": lean["status"],
                      "nativeUsage": native["knownUsage"], "leanUsage": lean["knownUsage"],
                      "completeAccounting": complete, "savedTokens": first - second if complete else None,
                      "savingFraction": (first - second) / first if complete and first else None,
                      "quality": "pending_offline_blind_review", "economicAcceptance": "pending_quality_review"})
    summary = {"schema": "hugr-lean/model-utility-context-accounting/v2", "source": plan["productSource"],
               "executorSource": plan["executorSource"], "semanticGrading": "pending_offline_blind_review",
               "errors": [], "scheduledTasks": len(tasks), "observedTasks": sum(bool(t["calls"]) for t in tasks),
               "answers": sum(t["status"] == "answered" for t in tasks),
               "taskBudgetFailures": sum(t["outcome"] == "task_budget" for t in tasks),
               "infrastructureBlocks": sum(t["outcome"] == "infrastructure" for t in tasks),
               "requests": len(calls), "uniqueGenerationIds": len(seen), "duplicates": sum(not c["counted"] for c in calls),
               "unknownGenerationIdAttempts": sum(not isinstance(c["generationId"], str) or not c["generationId"] for c in calls),
               "unknownUsageAttempts": sum(c["usage"] is None for c in calls), "knownUsage": totals(calls, unique=True),
               "knownAttemptUsage": totals(calls), "answerRetries": 0, "historicalAttemptsIncluded": 0,
               "subsetAccounting": {k: {"known": totals(calls, unique=True)[k],
                                        "unreportedCalls": sum(not c["usage"] or c["usage"][k] is None for c in calls)}
                                    for k in ("reasoning", "cachedInput")}}
    observed = {Path(row["path"]).resolve() for row in calls}
    for name in ("request.json", "response.json", "receipt.json"):
        actual = {p.parent.resolve() for p in args.execution.rglob(name)}
        check(summary, actual == observed, "orphan_or_missing_" + name)
    check(summary, not list(args.execution.rglob("grade.json")), "online_grade_present")
    check(summary, len(calls) <= plan["maximumRequests"], "campaign_request_bound")
    overview = parsed(args.execution / "execution.json", summary)
    check(summary, overview.get("requestsAttempted") == len(calls), "execution_request_count_mismatch")
    check(summary, overview.get("knownUsage") == {k: totals(calls)[k] for k in ("input", "output", "total")}, "execution_usage_mismatch")
    check(summary, overview.get("attemptsWithUnknownUsage") == summary["unknownUsageAttempts"], "execution_unknown_usage_mismatch")
    check(summary, overview.get("source") == plan["productSource"] and overview.get("executorSource") == plan["executorSource"], "execution_source_mismatch")
    check(summary, overview.get("model") == run.legacy.MODEL and overview.get("provider") == "Meta" and overview.get("clientHTTPRetries") == 0, "execution_provider_policy_mismatch")
    if overview.get("status") == "completed":
        check(summary, all(t["status"] in run.TERMINAL for t in tasks), "completed_with_unfinished_tasks")
    summary["integrityErrors"] = sum(len(row["errors"]) for row in [summary, *tasks, *calls])
    summary["integrity"] = "PASS" if not summary["integrityErrors"] else "FAIL"
    summary["completeAccounting"] = (not summary["unknownUsageAttempts"] and not summary["unknownGenerationIdAttempts"] and not summary["duplicates"]
                                     and summary["observedTasks"] == summary["scheduledTasks"] and not summary["integrityErrors"])
    summary["collectionStatus"] = overview.get("status")
    return {"calls": calls, "tasks": tasks, "pairs": pairs, "summary": summary}


def blind_packet(plan, cases, tasks):
    answers, mapping = [], []
    for task in tasks:
        ident = run.sha(run.compact([plan["casesSha256"], task["case"], task["arm"], task["repetition"]]))[:20]
        answers.append({"blindId": ident, "case": task["case"], "status": task["status"], "answer": task["answer"]})
        mapping.append({"blindId": ident, **{k: task[k] for k in ("case", "arm", "repetition", "answerSha256") if k in task}})
    packet = {"schema": "hugr-lean/model-utility-context-blind-review/v1",
              "instructions": "Grade each first final using only the frozen required criteria, unacceptable claims and acceptable alternatives. Do not inspect costs or the separate mapping before recording grades. Task-budget outcomes are retained. No new model call or answer feedback is permitted.",
              "blindingLimit": "Labels and costs are hidden; answer wording may reveal that recovery occurred.",
              "cases": [{**{k: case[k] for k in ("id", "context", "question", "rubric")}, "originalObservation": case["native"]}
                        for case in cases],
              "answers": sorted(answers, key=lambda item: item["blindId"])}
    return packet, sorted(mapping, key=lambda item: item["blindId"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("audit-root", "cases", "execution", "output"):
        parser.add_argument("--" + key, required=True, type=Path)
    args = parser.parse_args()
    for key, value in vars(args).items():
        setattr(args, key, value.resolve())
    run.require(not args.output.is_relative_to(args.execution) and not args.output.is_relative_to(args.cases.parent), "results must be separate from retained inputs")
    args.package = None
    provider = run.legacy.delegate(args.audit_root)
    plan, cases, runtime = run.read(args.execution / "plan.json"), run.read(args.cases), run.read(args.execution / "runtime.json")
    run.validate_inputs(args, plan, cases, check_package=False)
    check_args = argparse.Namespace(package=Path(runtime["packageDirectory"]), cases=Path(runtime["casesDirectory"]) / "cases.json")
    run.require(runtime == run.runtime(plan, check_args), "runtime configuration differs")
    result = recount(args, plan, cases, runtime, provider)
    packet, mapping = blind_packet(plan, cases, result["tasks"])
    for name, data in {**result, "blind-answers": packet, "blind-mapping": mapping}.items():
        run.save(args.output / (name + ".json"), data)
    summary = result["summary"]
    print(run.legacy.json.dumps({k: summary[k] for k in ("integrity", "integrityErrors", "observedTasks", "semanticGrading")}))
    return 1 if summary["integrityErrors"] else (0 if summary["completeAccounting"] and summary["collectionStatus"] == "completed" else 2)


if __name__ == "__main__":
    raise SystemExit(main())
