#!/usr/bin/env python3
"""Independent raw audit, expanded from the MIT auditor at ddf5a0a.

No repository/harness imports. Accounting stays in private-accounting.json until
the two blind reviews are sealed. Standard output exposes integrity/counts only.
"""
import argparse
import json
from pathlib import Path
import re
import sys

from audit_inputs import (AUDIT_SOURCE, PRODUCT, PINS, Archive, Checks, compact, digest,
                          fixture_inputs, historical, source_catalog, strict_json)

MODEL = "meta/muse-ember-1.1:free"
USAGE_KEYS = ["input", "output", "total", "reasoning", "cachedInput", "cost"]
CONFIG = {"model": MODEL, "stream": False, "temperature": 0, "max_tokens": 4096,
          "provider": {"only": ["meta"], "order": ["meta"], "allow_fallbacks": False,
                       "max_price": {"prompt": 0, "completion": 0, "request": 0}}}
TOOL = {"type": "function", "function": {"name": "recall", "description":
    "Read original evidence using an explicit hugr-lean recall receipt printed in an observation.",
    "parameters": {"type": "object", "properties": {"id": {"type": "string"},
    "lines": {"type": "string", "description": "Optional inclusive original physical line range A-B; exclusive with find."},
    "find": {"type": "string", "description": "Optional case-sensitive literal text, 1-256 UTF-8 bytes with no newlines; exclusive with lines. Returns JSON containing matching original physical line ranges with two context lines. Results may be truncated; line numbers include original wrappers and prefixes."}},
    "required": ["id"], "additionalProperties": False}}}
REJECTION = "Recovery unavailable: receipt or line range was not supplied by this observation."
SETTINGS = {"schema": "hugr-lean/model-utility-context-plan/v2", "harness": "frozen-observation-context-v2",
    "model": MODEL, "provider": "Meta", "inferenceConfigVersion": "muse-meta-mandatory-reasoning-default-v1",
    "promptFormat": "context-recovery-shared-v1", "repetitions": 3, "maximumCallsPerTask": 6,
    "maximumToolCallsPerGeneration": 8, "maximumRequests": 324, "maximumKnownTokens": 650000,
    "maximumSeconds": 3600, "minimumRequestSpacingSeconds": 3.1, "requestTimeoutSeconds": 90,
    "maximumInFlight": 1, "clientHTTPRetries": 0, "temperature": 0, "maximumOutputTokens": 4096,
    "frozenHarnessSha256": "c6abda864245a5de1dc1ca76cfd32a92a140d1fc07d50ff6ad2f6691aa1507b5"}


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n")


def summed(rows):
    return {key: sum(row[key] for row in rows) for key in USAGE_KEYS}


def initial_messages(case, arm, system):
    access = "\n\nRecovery available for this observation: hugr-lean recall " + case["recovery"]["rawId"] if case.get("recovery") else ""
    return [{"role": "system", "content": system}, {"role": "user", "content":
        case["context"] + "\n\n" + case["question"] + access + "\n\nBEGIN OBSERVATION\n" + case[arm] + "\nEND OBSERVATION"}]


def expected_schedule(ids):
    slots = []
    for rep in range(1, 4):
        shift = ((rep - 1) * 7) % len(ids)
        for cid in ids[shift:] + ids[:shift]:
            for arm in ["native", "lean"] if (ids.index(cid) + rep) % 2 else ["lean", "native"]:
                slots.append({"case": cid, "arm": arm, "repetition": rep})
    return slots


def tool_result(archive, area, call, case, runtime, checks):
    # The frozen reconciler separately validates CLI option semantics and find
    # limits. This accountant proves that continuations contain retained streams.
    receipt = archive.json(area + "/tool-receipt.json")
    stdout, stderr = archive.raw(area + "/stdout.bin"), archive.raw(area + "/stderr.bin")
    content = archive.text(area + "/tool-result.txt")
    checks.require(digest(stdout) == receipt["stdoutSha256"] and digest(stderr) == receipt["stderrSha256"], "recovery stream hashes")
    checks.require(len(stdout) == receipt["bytes"] and len(stderr) == receipt["stderrBytes"], "recovery stream byte counts")
    if receipt["executed"]:
        command = receipt["command"]
        checks.require(command[:2] == ["node", runtime["packageDirectory"] + "/dist/cli/index.js"] and
                       command[2:5] == ["recall", case["recovery"]["rawId"], "--directory"] and
                       command[5] == runtime["casesDirectory"] + "/" + case["recovery"]["directory"], "installed recovery command identity")
        if receipt.get("exitCode") == 0 and not receipt.get("errorType"):
            checks.require(not stderr and content.encode() == stdout, "successful tool content is actual stdout")
            if receipt.get("find") is not None:
                result = strict_json(stdout)
                rows = re.findall(r"[^\n]*\n|[^\n]+$", case["native"])
                checks.require(result["totalLines"] == len(rows) and result["matchedLines"] == sum(receipt["find"] in row for row in rows), "find totals from original")
                for selected in result["ranges"]:
                    checks.require(selected["text"] == "".join(rows[selected["startLine"] - 1:selected["endLine"]]), "find range exact original rows")
            else:
                original = case["native"]
                if receipt.get("lines"):
                    first, last = map(int, receipt["lines"].split("-"))
                    original = "\n".join(original.split("\n")[first - 1:last])
                checks.require(stdout == original.encode(), "full or ranged original byte equality")
        else:
            checks.require(content.startswith("Recovery unavailable: "), "CLI failure remains explicit tool evidence")
    else:
        checks.require(not stdout and not stderr and content == REJECTION, "invalid recovery refused without execution")
    return {"role": "tool", "tool_call_id": call["id"], "content": content}


def execution_audit(archive, plan, cases, history_ids, checks, run_id):
    ids = [case["id"] for case in cases]
    schedule = expected_schedule(ids)
    for key, value in SETTINGS.items():
        checks.require(type(plan.get(key)) is type(value) and plan[key] == value, "fixed setting " + key)
    checks.require(not {"reasoning", "seed"}.intersection(plan), "provider default reasoning and absent seed")
    checks.require(plan["caseIds"] == ids and plan["cases"] == 9 and plan["scheduledTasks"] == schedule, "frozen 54-task schedule")
    checks.require(plan["system"] == archive.json("fixtures/catalog.json")["system"] and digest(plan["system"]) == plan["systemSha256"], "shared system prompt")
    checks.require(archive.raw("execution/plan.json") == archive.raw("fixtures/plan.json"), "execution used prepared plan bytes")
    runtime = archive.json("execution/runtime.json")
    expected_runtime = {k: plan[k] for k in ["executorSource", "executorSha256", "casesSha256", "systemSha256", "promptFormat", "frozenHarnessSha256", "reusedModules"]}
    expected_runtime.update(source=PRODUCT, tool=TOOL, packageDirectory=runtime["packageDirectory"], casesDirectory=runtime["casesDirectory"], semanticGrading="offline_blind_after_collection", answerFeedback=False)
    checks.require(runtime == expected_runtime, "runtime configuration and tool schema")
    checks.require(runtime["packageDirectory"].endswith("/candidate/node_modules/hugr-lean") and runtime["casesDirectory"].endswith("/evidence/fixtures"), "recorded installed runtime paths")
    overview = archive.json("execution/execution.json")
    checks.require(overview["source"] == overview["executorSource"] == PRODUCT and str(overview["run"]) == str(run_id), "actual collection run and commit")
    checks.require(overview["model"] == MODEL and overview["provider"] == "Meta" and overview["clientHTTPRetries"] == 0, "collection model and retry policy")
    checks.require(overview["casesSha256"] == plan["casesSha256"], "execution input digest")
    expected_tasks = {f'execution/tasks/{s["case"]}/r{s["repetition"]}-{s["arm"]}' for s in schedule}
    task_names = {n.removesuffix("/task.json") for n in archive.names if re.fullmatch(r"execution/tasks/[^/]+/[^/]+/task.json", n)}
    checks.check(task_names == expected_tasks, "all 54 and only scheduled tasks have receipts")
    checks.check(not any(n.endswith("/grade.json") for n in archive.names if n.startswith("execution/")), "no online grading artifact")
    all_generations, calls, tasks, used_call_dirs = set(), [], [], set()
    indexed = {case["id"]: case for case in cases}
    for slot in schedule:
        area = f'execution/tasks/{slot["case"]}/r{slot["repetition"]}-{slot["arm"]}'
        if area not in task_names:
            continue
        case, task = indexed[slot["case"]], archive.json(area + "/task.json")
        try:
            checks.require(all(task[k] == v for k, v in slot.items()), "task identity matches its scheduled slot")
            checks.require(task["answerRetries"] == 0 and task["semanticGrade"] == "pending_offline", "no answer repair or online semantic grading")
            checks.require(task["observationSha256"] == digest(case[slot["arm"]]), "task uses the prepared observation")
            numbers = sorted(int(n[len(area) + 6:].split("/")[0]) for n in archive.names if re.fullmatch(re.escape(area) + r"/call-[1-9]\d*/receipt.json", n))
            checks.require(numbers == list(range(1, len(numbers) + 1)) and 1 <= len(numbers) <= 6, "contiguous bounded task calls")
            messages, final, requested, recovered, tool_ids, receipts, task_calls = initial_messages(case, slot["arm"], plan["system"]), None, 0, 0, set(), [], []
            fanout_limited = False
            for number in numbers:
                call_area = area + f"/call-{number}"; used_call_dirs.add(call_area)
                receipt = archive.json(call_area + "/receipt.json"); receipts.append(receipt)
                request_raw, response_raw = archive.raw(call_area + "/request.json"), archive.raw(call_area + "/response.json")
                checks.require(digest(request_raw) == receipt["requestSha256"] and digest(response_raw) == receipt["responseSha256"], "raw request and response receipt hashes")
                request, response = strict_json(request_raw), strict_json(response_raw)
                expected = dict(CONFIG, messages=messages)
                if case.get("recovery"):
                    expected.update(tools=[TOOL], tool_choice="auto")
                checks.require(request == expected, "exact request with task context, observation and tool-only conversation")
                checks.require(receipt["httpStatus"] == 200 and receipt["errorType"] is None and not response.get("error"), "successful retained provider request")
                checks.require(response["model"] == receipt["model"] == MODEL and response["provider"] == receipt["provider"] == "Meta", "actual provider identity")
                ident = response["id"]
                checks.require(isinstance(ident, str) and ident and ident == receipt["generationId"] and ident not in all_generations and ident not in history_ids, "unique new generation ID")
                all_generations.add(ident)
                usage = response["usage"]
                counts = {"input": usage["prompt_tokens"], "output": usage["completion_tokens"], "total": usage["total_tokens"],
                          "reasoning": usage["completion_tokens_details"]["reasoning_tokens"], "cachedInput": usage["prompt_tokens_details"]["cached_tokens"], "cost": usage["cost"]}
                checks.require(all(type(counts[k]) is int and counts[k] >= 0 for k in USAGE_KEYS[:-1]), "known integer usage including subsets")
                checks.require(counts["input"] + counts["output"] == counts["total"] and counts["reasoning"] <= counts["output"] and counts["cachedInput"] <= counts["input"], "provider usage identity and non-additive subsets")
                checks.require(type(counts["cost"]) in (int, float) and counts["cost"] == 0, "zero reported provider price")
                checks.require(receipt["providerUsage"] == dict(counts, invalidSubcounts=[]), "receipt usage independently recomputed")
                row = {**slot, "number": number, "generationId": ident, **counts}
                calls.append(row); task_calls.append(row)
                checks.require(final is None and not fanout_limited, "no generation after first final or fanout limit")
                choices = response["choices"]
                checks.require(isinstance(choices, list) and len(choices) == 1, "one completion per request")
                choice, message = choices[0], choices[0]["message"]
                checks.require(message.get("role") == "assistant", "assistant response role")
                tool_calls = message.get("tool_calls") or []
                checks.require(isinstance(tool_calls, list), "tool call list")
                messages.append(message)
                actual_tools = {n.split("/tool-", 1)[0] + "/tool-" + n.split("/tool-", 1)[1].split("/")[0]
                                for n in archive.names if n.startswith(call_area + "/tool-")}
                if tool_calls:
                    checks.require(case.get("recovery") and choice["finish_reason"] == "tool_calls", "only declared recovery continues a task")
                    requested += len(tool_calls)
                    if len(tool_calls) > 8:
                        checks.require(not actual_tools and number == numbers[-1], "fanout limit preserves request and stops before tools")
                        fanout_limited = True; continue
                    checks.require(actual_tools == {call_area + f"/tool-{i}" for i in range(len(tool_calls))}, "every and only requested tool retained")
                    for i, call in enumerate(tool_calls):
                        checks.require(isinstance(call.get("id"), str) and call["id"] and call["id"] not in tool_ids and isinstance(call.get("function"), dict), "tool identity unique within task")
                        tool_ids.add(call["id"])
                        messages.append(tool_result(archive, call_area + f"/tool-{i}", call, case, runtime, checks)); recovered += 1
                    checks.require(call_area + "/answer.txt" not in archive.names, "tool request not misclassified as final")
                else:
                    checks.require(not actual_tools and choice["finish_reason"] in ("stop", "length"), "terminal completion shape")
                    answer = "" if message.get("content") is None else message["content"]
                    checks.require(isinstance(answer, str) and archive.raw(call_area + "/answer.txt") == answer.encode(), "retained first final raw content")
                    checks.require(number == numbers[-1], "stop on first final even if empty or truncated")
                    final = {"path": f"call-{number}/answer.txt", "sha256": digest(answer), "finish": choice["finish_reason"]}
            status = ("answered" if final["finish"] == "stop" else "answer_truncated") if final else "task_limit_fanout" if fanout_limited else "task_limit_no_final"
            checks.require(final is not None or fanout_limited or len(numbers) == 6, "missing final only at declared task budget")
            checks.require(task["status"] == status and task["requestedRecalls"] == requested and task["recalls"] == recovered, "independently reconstructed task status and recovery count")
            checks.require(task["calls"] == receipts and task["completeAccounting"] is True, "task receipt list completeness")
            totals = summed(task_calls)
            checks.require(task["knownUsage"] == {k: totals[k] for k in ["input", "output", "total"]}, "task known usage from raw responses")
            if final:
                checks.require(task["answerPath"] == final["path"] and task["answerSha256"] == final["sha256"] and task["finishReason"] == final["finish"], "final receipt association")
            tasks.append({**slot, "status": status, "calls": len(task_calls), "recalls": recovered, "requestedRecalls": requested, "usage": totals})
        except (ValueError, KeyError, TypeError, OSError, UnicodeError) as exc:
            checks.check(False, "task evidence audit could not complete: " + type(exc).__name__)
    recorded_call_dirs = {n.removesuffix("/receipt.json") for n in archive.names if re.fullmatch(r"execution/tasks/[^/]+/[^/]+/call-[1-9]\d*/receipt.json", n)}
    checks.check(recorded_call_dirs == used_call_dirs, "no orphan receipt directory")
    for filename in ["request.json", "response.json"]:
        found = {n.removesuffix("/" + filename) for n in archive.names if re.fullmatch(r"execution/tasks/[^/]+/[^/]+/call-[1-9]\d*/" + re.escape(filename), n)}
        checks.check(found == recorded_call_dirs, "no orphan or missing " + filename)
    totals = summed(calls)
    checks.check(overview["status"] == "completed" and not overview["unexecutedTasks"] and len(tasks) == 54, "all scheduled tasks completed")
    checks.check(overview["requestsAttempted"] == len(calls) == len(recorded_call_dirs) and len(calls) <= 324, "all attempted requests counted once")
    checks.check(overview["attemptsWithUnknownUsage"] == 0 and totals["total"] <= 650000, "known usage and declared campaign bound")
    checks.check(overview["knownUsage"] == {k: totals[k] for k in ["input", "output", "total"]}, "collection total from raw responses")
    summary = archive.json("results/summary.json")
    checks.check(summary["knownUsage"] == summary["knownAttemptUsage"] == totals, "published reconciler total independently agrees")
    checks.check(summary["requests"] == summary["uniqueGenerationIds"] == len(calls) and summary["observedTasks"] == 54, "published recount coverage")
    checks.check(summary["integrity"] == "PASS" and summary["completeAccounting"] is True and summary["answerRetries"] == 0, "published accounting claims")
    reconciled = archive.json("results/tasks.json")
    for row in tasks:
        matching = [r for r in reconciled if all(r[k] == row[k] for k in ["case", "arm", "repetition"])]
        checks.check(len(matching) == 1 and matching[0]["knownUsage"] == row["usage"] and matching[0]["status"] == row["status"], "reconciler task usage and outcome agreement")
    return {"knownUsage": totals, "calls": calls, "tasks": tasks, "uniqueGenerationIds": len(all_generations),
            "historicalIdsChecked": len(history_ids), "historicalOverlap": sorted(all_generations & history_ids),
            "interpretation": "Accounting and integrity only. Quality remains the separately sealed blinded rubric review; no economic approval is inferred."}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--source-only", action="store_true")
    parser.add_argument("--artifact", type=Path)
    parser.add_argument("--artifact-sha256")
    parser.add_argument("--run-id", default="48913354610")
    args = parser.parse_args(); args.output.mkdir(parents=True, exist_ok=True)
    checks = Checks(); accounting = None; package = None
    try:
        catalog = source_catalog(args.repo, checks)
        history_ids, history = historical(args.repo, checks)
        write(args.output / "historical-ids.json", history)
        if args.source_only:
            result = {"status": "PREPARED_NO_RUN", "checks": checks.count, "sourceCommit": PRODUCT,
                      "catalogCases": len(catalog["cases"]), "historicalUniqueGenerationIds": len(history_ids), "modelCallsMade": 0}
            write(args.output / "readiness.json", result); print(json.dumps(result)); return 0
        checks.require(args.artifact and args.artifact_sha256, "actual archive and independent GitHub digest required")
        raw = args.artifact.read_bytes()
        checks.require(digest(raw) == args.artifact_sha256, "artifact matches independent GitHub digest")
        archive = Archive(raw, checks)
        plan, cases, package = fixture_inputs(archive, args.repo, catalog, checks)
        accounting = execution_audit(archive, plan, cases, history_ids, checks, args.run_id)
        write(args.output / "private-accounting.json", accounting)
        write(args.output / "package-audit.json", package)
    except Exception as exc:
        checks.check(False, "audit stopped: " + type(exc).__name__ + ": " + str(exc))
    result = {"status": "PASS" if not checks.errors and accounting is not None else "FAIL", "checks": checks.count,
              "errors": len(checks.errors), "sourceCommit": PRODUCT, "modelCallsMade": 0,
              "historicalUniqueGenerationIds": len(history_ids) if "history_ids" in locals() else None,
              "generations": len(accounting["calls"]) if accounting else None,
              "tasks": len(accounting["tasks"]) if accounting else None,
              "qualityJudgment": "separate blinded review", "newCostDisclosure": "withheld until both blind reviews are sealed"}
    write(args.output / "integrity.json", result)
    write(args.output / "private-errors.json", checks.errors)
    print(json.dumps(result))
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
