#!/usr/bin/env python3
"""Offline fresh-round accounting composed from the immutable #250 readers."""
import argparse
from collections import Counter
import csv
import importlib.util
import json
from pathlib import Path
import statistics
import sys

spec = importlib.util.spec_from_file_location("economy_run", Path(__file__).with_name("run.py"))
run = importlib.util.module_from_spec(spec)
previous = sys.dont_write_bytecode
try:
    sys.dont_write_bytecode = True
    spec.loader.exec_module(run)
finally:
    sys.dont_write_bytecode = previous


def classify(case, rows, reader):
    identity = case["native"] == case["lean"]
    status = reader.case_status(rows)
    if identity and len(rows) == 3 and all(row["valid"] and row["bothCorrect"] for row in rows):
        status = "PASS contenção por identidade"
    return {"status": status, "nativeAndLeanIdentical": identity,
            "economicGate": "not_applicable_identity" if identity else "three_correct_pairs_total_lower"}


def analyze(cases, plan, execution, runtime, audit_root):
    extension, continuation = run.reused("reconcile.py"), run.reused("reconcile-continuation.py")
    reader, proof = continuation.fanout_reader(audit_root, run.legacy)
    calls, errors = [], []
    tasks = continuation.collect(reader, extension, cases, plan["scheduledTasks"], execution, plan, runtime, calls, errors, run.HARNESS)
    seen = extension.deduplicate(calls)
    sources = [{"directory": str(execution), "planSha256": run.sha((execution / "plan.json").read_bytes()),
                "executorSha256": plan["executorSha256"], "frozenHarnessSha256": run.legacy.RUNNER}]
    overview = run.read(execution / "execution.json")
    if any(overview.get(key) != plan[key] for key in ("source", "model", "provider", "casesSha256")):
        errors.append("execution_identity_differs")
    reader.audit_execution_counters(sources, {str(execution): plan}, calls, errors)
    for task in tasks:
        reader.finish_task(task, plan)
    indexed = {(task["case"], task["repetition"], task["arm"]): task for task in tasks}
    pairs, case_rows = [], []
    for case in cases:
        rows = [reader.pair(case, rep, indexed[(case["id"], rep, "native")], indexed[(case["id"], rep, "lean")], errors) for rep in range(1, 4)]
        pairs.extend(rows)
        percentages = [row["delta"]["total"]["percent"] for row in rows if row["valid"] and row["delta"]["total"]["percent"] is not None]
        case_rows.append({"case": case["id"], **classify(case, rows, reader), "validPairs": sum(row["valid"] for row in rows),
                          "nativeCorrect": sum(row["nativeCorrect"] for row in rows), "leanCorrect": sum(row["leanCorrect"] for row in rows),
                          "totalDeltaPercentMedian": statistics.median(percentages) if percentages else None,
                          "totalDeltaPercentMin": min(percentages) if percentages else None,
                          "totalDeltaPercentMax": max(percentages) if percentages else None})
    tools = [tool["receipt"] for call in calls for tool in call["tools"]]
    summary = {"harness": run.HARNESS, "baseSource": run.BASE, "auditSource": run.legacy.AUDIT, "source": plan["source"],
        "model": run.legacy.MODEL, "provider": "Meta", "inferenceConfigVersion": run.legacy.PROFILE,
        "nativeActivationClaim": False, "proofLimits": "Fresh fixed-observation replay; historical #250 costs remain separate; no full native host-session economy claim.",
        "casesSha256": plan["casesSha256"], "executions": sources, "readerFork": proof, "errors": errors,
        "callErrorCount": sum(bool(call["errors"]) for call in calls), "taskErrorCount": sum(bool(task["errors"]) for task in tasks),
        "statusCounts": dict(Counter(case["status"] for case in case_rows)), "attemptedCalls": len(calls), "uniqueGenerationIds": len(seen),
        "knownUsage": reader.totals(calls),
        "knownSubcounts": {key: sum(call["usage"][key] for call in calls if call["counted"] and call["usage"][key] is not None) for key in ("reasoning", "cachedInput")},
        "unknownUsageAttempts": sum(not call["usage"]["complete"] for call in calls),
        "unknownSubcountAttempts": {key: sum(call["usage"][key] is None for call in calls) for key in ("reasoning", "cachedInput")},
        "knownUsageFromFailedCalls": reader.totals([call for call in calls if call["errors"]]),
        "knownUsageFromIncorrectAnswers": reader.totals([call for call in calls if call["grade"] is not None and not call["rawCorrect"]]),
        "duplicateGenerationAttempts": sum(not call["counted"] for call in calls), "unexecutedTasks": sum(not task["attempted"] for task in tasks),
        "validPairs": sum(pair["valid"] for pair in pairs), "initialCorrectTasks": sum(task["initialCorrect"] is True for task in tasks),
        "eventualCorrectTasks": sum(task["correct"] for task in tasks), "answerRetries": sum(task["answerRetries"] for task in tasks),
        "recallRequests": len(tools), "successfulCLIRecalls": sum(tool.get("exitCode") == 0 for tool in tools),
        "successfulFindRecalls": sum(tool.get("exitCode") == 0 and tool.get("find") is not None for tool in tools),
        "counterexamples": {key: [{"case": pair["case"], "repetition": pair["repetition"], "bothCorrect": pair["bothCorrect"]} for pair in pairs if pair[key]]
                            for key in ("firstInputDownTotalUp", "cumulativeInputDownTotalUp", "observationBytesDownTotalUp")}}
    public = lambda rows: [{key: value for key, value in row.items() if not key.startswith("_")} for row in rows]
    return {"calls": public(calls), "tasks": public(tasks), "pairs": pairs, "cases": case_rows, "summary": summary}


def write_results(output, results):
    output.mkdir(parents=True, exist_ok=True)
    for name, value in results.items():
        run.save(output / (name + ".json"), value)
    with (output / "pairs.csv").open("w", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["case", "rep", "valid", "nativeCorrect", "leanCorrect", "inputNative", "inputLean", "outputNative", "outputLean", "totalNative", "totalLean", "totalDeltaPercent"])
        for pair in results["pairs"]:
            writer.writerow([pair["case"], pair["repetition"], pair["valid"], pair["nativeCorrect"], pair["leanCorrect"],
                             *[pair["delta"][key][arm] for key in ("input", "output", "total") for arm in ("native", "lean")], pair["delta"]["total"]["percent"]])
    summary = results["summary"]
    lines = ["# Focused economy round", "", "Only this round's generations are counted. Historical #250 costs remain separate.", "",
             f"Known usage: {summary['knownUsage']}; unknown attempts: {summary['unknownUsageAttempts']}.", "",
             "| Case | Status | Correct native/Lean | Valid pairs | Median total delta |", "| --- | --- | --- | ---: | ---: |"]
    for case in results["cases"]:
        median = "unknown" if case["totalDeltaPercentMedian"] is None else f"{case['totalDeltaPercentMedian']:+.2f}%"
        lines.append(f"| {case['case']} | {case['status']} | {case['nativeCorrect']}/3; {case['leanCorrect']}/3 | {case['validPairs']} | {median} |")
    (output / "report.md").write_text("\n".join(lines) + "\n")


def reconcile(args):
    task, _, _ = run.load_modules(args.audit_root)
    cases, plan = run.read(args.cases), run.read(args.execution / "plan.json")
    run.validate_inputs(args, plan, cases, check_package=args.package is not None)
    runtime = run.read(args.execution / "runtime.json")
    expected = {"source": plan["source"], "executorSha256": plan["executorSha256"], "casesSha256": plan["casesSha256"],
                "reusedModules": run.REUSED, "maximumToolCallsPerGeneration": 8, "tool": run.legacy.TOOL, **task.task_function_proof(args.audit_root)}
    run.require(all(runtime.get(key) == value for key, value in expected.items()), "runtime identity differs")
    run.require(args.output != args.execution and args.execution not in args.output.parents and args.output not in args.execution.parents
                and args.output != args.cases.parent, "results must be separate from raw inputs")
    results = analyze(cases, plan, args.execution, runtime, args.audit_root)
    write_results(args.output, results)
    return results["summary"]


def report_exit_code(summary):
    return run.reused("reconcile.py").report_exit_code(summary)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("audit-root", "cases", "execution", "output"):
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--package", type=Path)
    args = parser.parse_args()
    for key, value in vars(args).items():
        if isinstance(value, Path):
            setattr(args, key, value.resolve())
    result = reconcile(args)
    print(json.dumps(result, ensure_ascii=False))
    raise SystemExit(report_exit_code(result))
