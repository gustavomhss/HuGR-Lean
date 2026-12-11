#!/usr/bin/env python3
"""Offline focused audit composed from pinned #248 raw/accounting/grade functions."""
import argparse
from collections import Counter
import csv
import importlib.util
import json
from pathlib import Path
import re
import statistics
import sys

spec = importlib.util.spec_from_file_location("lean_fixes_run", Path(__file__).with_name("run.py"))
run = importlib.util.module_from_spec(spec)
previous = sys.dont_write_bytecode
try:
    sys.dont_write_bytecode = True
    spec.loader.exec_module(run)
finally:
    sys.dont_write_bytecode = previous


def verify_find(content, original, term):
    result = run.decode(content)
    required = {"status", "totalLines", "matchedLines", "returnedMatchedLines", "contextLines", "ranges", "truncated", "limit"}
    if not isinstance(result, dict) or set(result) != required or len(content.encode()) > 8192:
        raise ValueError("find JSON contract or byte bound")
    if any(type(result[key]) is not int or result[key] < 0 for key in ("totalLines", "matchedLines", "returnedMatchedLines", "contextLines")):
        raise ValueError("find counts must be nonnegative integers")
    lines = re.findall(r"[^\n]*\n|[^\n]+$", original)
    hits = [i + 1 for i, line in enumerate(lines) if term in line]
    if result["totalLines"] != len(lines) or result["matchedLines"] != len(hits) or result["contextLines"] != 2:
        raise ValueError("find counts differ from original")
    ranges = result["ranges"]
    if not isinstance(ranges, list) or len(ranges) > 10:
        raise ValueError("find range bound")
    previous_end = 0
    for row in ranges:
        if not isinstance(row, dict) or set(row) != {"startLine", "endLine", "text"}:
            raise ValueError("find range shape")
        start, end = row["startLine"], row["endLine"]
        if type(start) is not int or type(end) is not int or not previous_end < start <= end <= len(lines):
            raise ValueError("find physical line bounds/order")
        if row["text"] != "".join(lines[start - 1:end]):
            raise ValueError("find text does not equal original physical lines")
        previous_end = end
    visible = [hit for hit in hits if any(row["startLine"] <= hit <= row["endLine"] for row in ranges)]
    if result["returnedMatchedLines"] != len(visible):
        raise ValueError("find returned match count")
    if type(result["truncated"]) is not bool or result["limit"] not in ("none", "ranges", "bytes"):
        raise ValueError("find limit metadata")
    if result["truncated"]:
        if result["limit"] == "none" or result["status"] != ("truncated" if ranges else "oversized"):
            raise ValueError("find truncation status")
    elif result["limit"] != "none" or result["status"] != ("complete" if hits else "no_match") or visible != hits:
        raise ValueError("find completion status")
    if not hits:
        if ranges or result["truncated"] or result["status"] != "no_match":
            raise ValueError("no-match result must have no ranges or truncation")
    elif not result["truncated"]:
        expected = []
        for hit in hits:
            start, end = max(1, hit - 2), min(len(lines), hit + 2)
            if expected and start <= expected[-1][1] + 1:
                expected[-1][1] = max(expected[-1][1], end)
            else:
                expected.append([start, end])
        if [[row["startLine"], row["endLine"]] for row in ranges] != expected:
            raise ValueError("complete find result must preserve every context window")
    return result


def extra_call_checks(row, case, runtime):
    path = Path(row["path"])
    try:
        request, response = run.read(path / "request.json"), run.read(path / "response.json")
        if set(request) - {"model", "stream", "temperature", "max_tokens", "provider", "messages", "tools", "tool_choice"}:
            raise ValueError("undeclared request fields")
        if case.get("recovery"):
            if request.get("tools") != [run.TOOL] or request.get("tool_choice") != "auto":
                raise ValueError("declared recall tool differs")
        elif "tools" in request or "tool_choice" in request:
            raise ValueError("undeclared tool provided")
        choices = response.get("choices") or []
        calls = choices[0].get("message", {}).get("tool_calls", []) if choices else []
        for index, call in enumerate(calls):
            area = path / f"tool-{index}"
            receipt = run.read(area / "tool-receipt.json")
            stdout, stderr = (area / "stdout.bin").read_bytes(), (area / "stderr.bin").read_bytes()
            content = (area / "tool-result.txt").read_bytes().decode("utf-8")
            if (run.sha(stdout) != receipt.get("stdoutSha256") or len(stdout) != receipt.get("bytes") or
                    run.sha(stderr) != receipt.get("stderrSha256") or len(stderr) != receipt.get("stderrBytes")):
                raise ValueError("raw CLI stream hash/count differs")
            try:
                params = run.recall_params(case, call)
            except (ValueError, TypeError, KeyError, UnicodeError):
                if receipt.get("executed") is not False or content != run.REJECTION or stdout or stderr:
                    raise ValueError("invalid model recall was not retained as an unexecuted rejection")
                continue
            command = run.recall_command(params, Path(runtime["packageDirectory"]),
                                         Path(runtime["casesDirectory"]), case["recovery"]["directory"])
            if receipt.get("executed") is not True or receipt.get("command") != command:
                raise ValueError("actual CLI argv differs from the model request")
            if receipt.get("find") != params.get("find") or receipt.get("lines") != params.get("lines"):
                raise ValueError("recall options changed")
            if receipt.get("exitCode") == 0:
                if content.encode() != stdout:
                    raise ValueError("successful tool result differs from actual stdout")
                original = case["recovery"]["original"]
                if "find" in params:
                    parsed = verify_find(content, original, params["find"])
                    reported = {k: parsed[k] for k in ("status", "totalLines", "matchedLines", "returnedMatchedLines", "contextLines", "truncated", "limit")}
                    if receipt.get("findResult") != reported:
                        raise ValueError("find receipt summary differs")
                    if receipt.get("returnedRanges") != [{k: r[k] for k in ("startLine", "endLine")} for r in parsed["ranges"]]:
                        raise ValueError("find receipt line ranges differ")
                else:
                    expected = original
                    if "lines" in params:
                        start, end = map(int, params["lines"].split("-"))
                        expected = "\n".join(original.split("\n")[start - 1:end])
                    if stdout != expected.encode():
                        raise ValueError("full/line recovery differs from frozen original")
            elif receipt.get("errorType") == "TimeoutExpired":
                if content != "Recovery unavailable: installed CLI timed out.":
                    raise ValueError("timeout result changed")
            elif content != "Recovery unavailable: " + stderr.decode(errors="replace"):
                raise ValueError("failed CLI result did not preserve stderr")
        row["limitations"] = [limit for limit in row["limitations"] if limit != "unsuccessful_recall_stdout_not_separately_retained"]
    except (ValueError, TypeError, KeyError, IndexError, OSError, AttributeError) as error:
        row["errors"].append("extension:" + str(error))


def deduplicate(calls):
    seen = {}
    for call in calls:
        ident = call["generationId"]
        if ident and ident in seen:
            call["counted"] = False
            call["errors"].append("duplicate_generation_id")
            seen[ident]["errors"].append("duplicate_generation_id")
            if call["responseSha256"] != seen[ident]["responseSha256"]:
                call["errors"].append("duplicate_generation_payload_conflict")
            if call["usage"]["complete"] and not seen[ident]["usage"]["complete"]:
                seen[ident]["counted"] = False; call["counted"] = True; seen[ident] = call
        elif ident:
            seen[ident] = call
    return seen


def classify(case, rows, reconciler):
    diagnostic = case["id"].endswith("-published")
    identity = case["id"] in ("native-curl-json-lexemes", "native-eslint-foreground")
    utility = reconciler.case_status(rows)
    if identity and not any(p["qualityRegression"] for p in rows):
        utility = ("PASS contenção por identidade" if len(rows) == 3 and all(p["valid"] and p["bothCorrect"] for p in rows)
                   else "INCONCLUSIVO" if all(p["valid"] for p in rows) else "BLOQUEADO/PARCIAL")
    return {"status": utility, "selection": "published-diagnostic" if diagnostic else "candidate",
            "economicGate": "not_applicable_identity" if identity else "three_correct_pairs_total_lower",
            "nativeAndLeanIdentical": case["native"] == case["lean"]}


def report_exit_code(summary):
    return 1 if summary["errors"] or summary["callErrorCount"] or summary["taskErrorCount"] else 0


def reconcile(args):
    reconciler = run.delegate(args.audit_root, "reconcile-provider.py")
    run.delegate(args.audit_root)
    cases, plan = run.read(args.cases), run.read(args.execution / "plan.json")
    run.validate_inputs(args, plan, cases, check_package=False)
    runtime = run.read(args.execution / "runtime.json")
    if runtime.get("executorSha256") != plan["executorSha256"] or runtime.get("frozenHarnessSha256") != run.RUNNER or runtime.get("tool") != run.TOOL:
        raise ValueError("runtime extension identity differs")
    if args.output == args.execution or args.execution in args.output.parents or args.output in args.execution.parents or args.output == args.cases.parent:
        raise ValueError("output must be separate from raw inputs")
    errors, calls, tasks, pairs, case_rows = [], [], [], [], []
    for case in cases:
        for rep in range(1, 4):
            for arm in ("native", "lean"):
                task = reconciler.reconcile_task(case, arm, rep, args.execution, plan, calls)
                for row in task["_calls"]:
                    extra_call_checks(row, case, runtime)
                tasks.append(task)
    planned = {c["path"] for c in calls}
    for path in args.execution.glob("tasks/*/*/call-*"):
        if path.is_dir() and str(path) not in planned:
            errors.append("unplanned_call_retained:" + str(path))
            match = re.fullmatch(r"r([0-9]+)-(native|lean)", path.parent.name)
            case = next((c for c in cases if c["id"] == path.parent.parent.name),
                        {"id": path.parent.parent.name, "question": "", "native": "", "lean": "", "expected": None})
            row = reconciler.reconcile_call(path, case, match[2] if match else "native", int(match[1]) if match else 0,
                                            int(path.name[5:]) if path.name[5:].isdigit() else 0, plan)
            row["errors"].append("unplanned_call"); calls.append(row)
    seen = deduplicate(calls)
    sources = [{"directory": str(args.execution), "planSha256": run.sha((args.execution / "plan.json").read_bytes()),
                "executorSha256": plan["executorSha256"], "frozenHarnessSha256": run.RUNNER}]
    reconciler.audit_execution_counters(sources, {str(args.execution): plan}, calls, errors)
    for task in tasks:
        reconciler.finish_task(task, plan)
    indexed = {(t["case"], t["repetition"], t["arm"]): t for t in tasks}
    for case in cases:
        rows = [reconciler.pair(case, rep, indexed[(case["id"], rep, "native")], indexed[(case["id"], rep, "lean")], errors) for rep in range(1, 4)]
        pairs.extend(rows)
        percentages = [p["delta"]["total"]["percent"] for p in rows if p["valid"]]
        case_rows.append({"case": case["id"], **classify(case, rows, reconciler), "validPairs": sum(p["valid"] for p in rows),
                          "totalDeltaPercentMedian": statistics.median(percentages) if percentages else None,
                          "totalDeltaPercentMin": min(percentages) if percentages else None,
                          "totalDeltaPercentMax": max(percentages) if percentages else None,
                          "nativeCorrect": sum(p["nativeCorrect"] for p in rows), "leanCorrect": sum(p["leanCorrect"] for p in rows)})
    tools = [tool["receipt"] for call in calls for tool in call["tools"]]
    summary = {"harness": run.HARNESS, "auditSource": run.AUDIT, "source": plan["source"], "model": run.MODEL,
        "provider": "Meta", "inferenceConfigVersion": run.PROFILE, "nativeActivationClaim": False,
        "proofLimits": "Focused fixed-observation candidate replay; published diagnostics separate; no full native host-session economy claim.",
        "casesSha256": run.sha(args.cases.read_bytes()), "executions": sources, "errors": errors,
        "callErrorCount": sum(bool(c["errors"]) for c in calls),
        "taskErrorCount": sum(bool(t["errors"]) for t in tasks),
        "statusCounts": dict(Counter(c["status"] for c in case_rows if c["selection"] == "candidate")),
        "diagnosticStatusCounts": dict(Counter(c["status"] for c in case_rows if c["selection"] == "published-diagnostic")),
        "attemptedCalls": len(calls), "uniqueGenerationIds": len(seen), "knownUsage": reconciler.totals(calls),
        "knownSubcounts": {key: sum(c["usage"][key] for c in calls if c["counted"] and c["usage"][key] is not None) for key in ("reasoning", "cachedInput")},
        "unknownUsageAttempts": sum(not c["usage"]["complete"] for c in calls),
        "unknownSubcountAttempts": {key: sum(c["usage"][key] is None for c in calls) for key in ("reasoning", "cachedInput")},
        "knownUsageFromFailedCalls": reconciler.totals([c for c in calls if c["errors"]]),
        "knownUsageFromIncorrectAnswers": reconciler.totals([c for c in calls if c["grade"] is not None and not c["rawCorrect"]]),
        "duplicateGenerationAttempts": sum(not c["counted"] for c in calls), "unexecutedTasks": sum(not t["attempted"] for t in tasks),
        "validPairs": sum(p["valid"] for p in pairs), "initialCorrectTasks": sum(t["initialCorrect"] is True for t in tasks),
        "eventualCorrectTasks": sum(t["correct"] for t in tasks), "answerRetries": sum(t["answerRetries"] for t in tasks),
        "recallRequests": len(tools), "successfulCLIRecalls": sum(t.get("exitCode") == 0 for t in tools),
        "successfulFindRecalls": sum(t.get("exitCode") == 0 and t.get("find") is not None for t in tools),
        "counterexamples": {key: [{"case": p["case"], "repetition": p["repetition"], "bothCorrect": p["bothCorrect"]} for p in pairs if p[key]]
                            for key in ("firstInputDownTotalUp", "cumulativeInputDownTotalUp", "observationBytesDownTotalUp")}}
    args.output.mkdir(parents=True, exist_ok=True)
    public = lambda rows: [{k: v for k, v in row.items() if not k.startswith("_")} for row in rows]
    for name, value in (("calls", public(calls)), ("tasks", public(tasks)), ("pairs", pairs), ("cases", case_rows), ("summary", summary)):
        run.save(args.output / (name + ".json"), value)
    with (args.output / "pairs.csv").open("w", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["case", "rep", "valid", "nativeCorrect", "leanCorrect", "firstInputNative", "firstInputLean",
                         "inputNative", "inputLean", "outputNative", "outputLean", "totalNative", "totalLean", "totalDeltaPercent"])
        for p in pairs:
            writer.writerow([p["case"], p["repetition"], p["valid"], p["nativeCorrect"], p["leanCorrect"], p["firstInput"]["native"], p["firstInput"]["lean"],
                             *[p["delta"][key][arm] for key in ("input", "output", "total") for arm in ("native", "lean")], p["delta"]["total"]["percent"]])
    lines = ["# Focused model utility fixes", "", "Candidate results and published diagnostics are separate. Identity containment has no token-saving gate.", "",
             f"Known usage: {summary['knownUsage']}; unknown attempts: {summary['unknownUsageAttempts']}.", "",
             "| Case | Selection | Status | Correct native/Lean | Valid pairs | Median total delta |", "| --- | --- | --- | --- | ---: | ---: |"]
    for c in case_rows:
        median = f"{c['totalDeltaPercentMedian']:+.2f}%" if c["totalDeltaPercentMedian"] is not None else "unknown"
        lines.append(f"| {c['case']} | {c['selection']} | {c['status']} | {c['nativeCorrect']}/3; {c['leanCorrect']}/3 | {c['validPairs']} | {median} |")
    (args.output / "report.md").write_text("\n".join(lines) + "\n")
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for option in ("audit-root", "cases", "execution", "output"):
        parser.add_argument("--" + option, required=True, type=Path)
    args = parser.parse_args()
    for key in ("audit_root", "cases", "execution", "output"):
        setattr(args, key, getattr(args, key).resolve())
    result = reconcile(args)
    print(json.dumps(result, ensure_ascii=False))
    raise SystemExit(report_exit_code(result))
