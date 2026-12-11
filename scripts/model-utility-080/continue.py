#!/usr/bin/env python3
"""Explicit continuation of unattempted slots; imports the frozen v1 harness."""
import argparse
import json
import os
from pathlib import Path
import time

import run as frozen


def original_schedule(cases, repetitions):
    positions = {case["id"]: index for index, case in enumerate(cases)}
    rows = []
    for repetition in range(1, repetitions + 1):
        shift = (repetition - 1) * 7 % len(cases)
        for case in cases[shift:] + cases[:shift]:
            arms = ("native", "lean") if (positions[case["id"]] + repetition) % 2 else ("lean", "native")
            rows.extend({"case": case["id"], "arm": arm, "repetition": repetition} for arm in arms)
    return rows


def identity(row):
    return row["case"], row["arm"], row["repetition"]


def validate_prior_and_schedule(cases, plan, prior):
    attempted = {identity(t) for t in prior["tasks"]}
    assert len(attempted) == len(prior["tasks"]), "duplicate prior task"
    excluded = set(plan["excludedCases"])
    schedule = [r for r in original_schedule(cases, plan["repetitions"])
                if identity(r) not in attempted and r["case"] not in excluded]
    assert schedule == plan["scheduledTasks"], "continuation changes original unattempted schedule"
    assert len(schedule) == plan["plannedTasks"] == 346
    assert prior["requestsAttempted"] == plan["priorRequests"] == 23
    assert prior["knownTotalTokens"] == plan["priorKnownTokens"] == 8833
    assert prior["attemptsWithUnknownUsage"] == plan["priorUnknownUsageAttempts"] == 1
    assert prior["elapsedSeconds"] == plan["priorElapsedSeconds"]
    assert {r["case"] for r in prior["tasks"] if not r["completeAccounting"]} == excluded
    ids = [c["generationId"] for t in prior["tasks"] for c in t.get("calls", []) if c.get("generationId")]
    # execution.json intentionally has compact tasks; generation IDs are frozen separately.
    if ids:
        assert set(ids) == set(plan["priorGenerationIds"])
    assert len(set(plan["priorGenerationIds"])) == len(plan["priorGenerationIds"]) == 22
    return schedule


def isolated_infrastructure_failure(error, task, state, plan):
    calls = task.get("calls", [])
    terminal = calls[-1] if calls else {}
    usage = terminal.get("providerUsage")
    if usage and (usage.get("cost") != 0 or usage.get("invalidSubcounts")):
        return False
    if terminal.get("model") not in (None, frozen.MODEL) or terminal.get("provider") not in (None, "Nvidia"):
        return False
    if terminal.get("generationId") in state["ids"]:
        return False
    return (str(error) == "provider_blocked_or_request_incomplete"
            and bool(calls) and terminal.get("httpStatus") in (502, 503, 504)
            and state["knownTotalTokens"] <= plan["maximumKnownTokens"]
            and state["requests"] < plan["maximumRequests"]
            and time.monotonic() - state["started"] < plan["maximumSeconds"])


def main():
    parser = argparse.ArgumentParser()
    for name in ("cases", "plan", "prior", "package", "output"):
        parser.add_argument("--" + name, required=True, type=Path)
    args = parser.parse_args()
    args.package = args.package.resolve()
    cases = json.loads(args.cases.read_text())
    plan = json.loads(args.plan.read_text())
    prior = json.loads(args.prior.read_text())
    assert frozen.sha(args.cases.read_bytes()) == plan["casesSha256"]
    assert frozen.sha(Path(__file__).read_bytes()) == plan["executorSha256"]
    assert frozen.sha(Path(frozen.__file__).read_bytes()) == plan["frozenHarnessSha256"]
    assert frozen.sha(args.prior.read_bytes()) == plan["priorExecutionSha256"]
    schedule = validate_prior_and_schedule(cases, plan, prior)
    assert not args.output.exists() or not any(args.output.iterdir()), "fresh output required"
    args.output.mkdir(parents=True, exist_ok=True)
    frozen.save(args.output / "plan.json", plan)
    started = time.monotonic()
    state = {"requests": plan["priorRequests"], "knownTotalTokens": plan["priorKnownTokens"],
             "lastRequest": 0, "started": started - plan["priorElapsedSeconds"],
             "ids": set(plan["priorGenerationIds"])}
    result = {"status": "running", "casesSha256": plan["casesSha256"], "tasks": [],
              "model": frozen.MODEL, "harness": "frozen-observation-080-v1", "nativeActivationClaim": False,
              "clientHTTPRetries": 0, "source": os.environ.get("GITHUB_SHA"),
              "run": os.environ.get("GITHUB_RUN_ID"), "attempt": os.environ.get("GITHUB_RUN_ATTEMPT"),
              "priorRun": plan["priorRun"], "priorUnknownUsageAttempts": plan["priorUnknownUsageAttempts"],
              "caseBlocks": [], "skippedScheduledTasks": []}
    blocked_cases = set()
    consecutive_infrastructure = 0
    by_id = {case["id"]: case for case in cases}
    secret = os.environ.get("OPENROUTER_API_KEY", "")
    try:
        if not secret:
            raise RuntimeError("LEAN_OPENROUTER_NATIVE_TEST_KEY_unavailable")
        for slot in schedule:
            if slot["case"] in blocked_cases:
                result["skippedScheduledTasks"].append({**slot, "reason": "earlier_infrastructure_failure_in_case"})
                continue
            try:
                row = frozen.run_task(by_id[slot["case"]], slot["arm"], slot["repetition"],
                                      args, secret, state, plan)
            except RuntimeError as error:
                task_path = args.output / "tasks" / slot["case"] / f"r{slot['repetition']}-{slot['arm']}" / "task.json"
                task = json.loads(task_path.read_text()) if task_path.exists() else {}
                if not isolated_infrastructure_failure(error, task, state, plan):
                    raise
                blocked_cases.add(slot["case"])
                if task["calls"][-1].get("generationId"):
                    state["ids"].add(task["calls"][-1]["generationId"])
                consecutive_infrastructure += 1
                result["caseBlocks"].append({**slot, "httpStatus": task["calls"][-1]["httpStatus"],
                    "reason": str(error), "knownUsage": task["knownUsage"],
                    "completeAccounting": task["completeAccounting"]})
                frozen.save(args.output / "execution.json", result)
                print(json.dumps({"caseBlocked": result["caseBlocks"][-1]}), flush=True)
                if consecutive_infrastructure >= 3:
                    raise RuntimeError("three_consecutive_infrastructure_case_blocks")
                continue
            consecutive_infrastructure = 0
            result["tasks"].append({key: row[key] for key in (
                "case", "arm", "repetition", "status", "correct", "knownUsage", "recalls", "answerRetries")})
            frozen.save(args.output / "execution.json", result)
            print(json.dumps(result["tasks"][-1]), flush=True)
        result["status"] = "completed_with_case_blocks" if blocked_cases else "completed"
    except (RuntimeError, AssertionError) as error:
        result["status"] = "blocked"
        result["reason"] = str(error)
    finally:
        all_tasks = [json.loads(path.read_text()) for path in sorted(args.output.glob("tasks/*/*/task.json"))]
        result["tasks"] = [{key: task[key] for key in (
            "case", "arm", "repetition", "status", "correct", "completeAccounting", "knownUsage", "recalls", "answerRetries")}
            for task in all_tasks]
        attempted = {identity(task) for task in all_tasks}
        result["unexecutedTasks"] = [slot for slot in schedule if identity(slot) not in attempted]
        receipts = [json.loads(path.read_text()) for path in args.output.glob("tasks/*/*/call-*/receipt.json")]
        result["requestsAttempted"] = state["requests"] - plan["priorRequests"]
        result["knownUsage"] = {key: sum(c["providerUsage"][key] for c in receipts if c.get("providerUsage"))
                                for key in ("input", "output", "total")}
        result["knownTotalTokens"] = result["knownUsage"]["total"]
        result["attemptsWithUnknownUsage"] = sum(c.get("providerUsage") is None for c in receipts)
        result["elapsedSeconds"] = time.monotonic() - started
        result["campaignCumulativeRequests"] = state["requests"]
        result["campaignCumulativeKnownTokens"] = state["knownTotalTokens"]
        result["campaignCumulativeUnknownUsageAttempts"] = plan["priorUnknownUsageAttempts"] + result["attemptsWithUnknownUsage"]
        result["campaignCompleteAccounting"] = result["campaignCumulativeUnknownUsageAttempts"] == 0
        frozen.save(args.output / "execution.json", result)
        print(json.dumps({key: value for key, value in result.items() if key != "tasks"}), flush=True)
    raise SystemExit(0 if result["status"] in ("completed", "completed_with_case_blocks") else 2)


if __name__ == "__main__":
    main()
