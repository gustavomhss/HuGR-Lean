#!/usr/bin/env python3
"""Second, independent raw-only arithmetic and answer-shape spot audit.

Reads the frozen Muse artifact and reconciled outputs. Does not execute any
model/recall/executor; writes only --output. Full trace checking is performed by
the separately preserved reconcile-provider.py.
"""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load(path):
    return json.loads(path.read_bytes())


def unique(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError("duplicate JSON key")
        result[key] = value
    return result


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, allow_nan=False)


def answer(text):
    if not isinstance(text, str):
        return None
    text = text.strip()
    for prefix in ("```json\n", "```\n"):
        if text.startswith(prefix) and text.endswith("\n```"):
            text = text[len(prefix):-4]
            break
    try:
        return json.loads(text, object_pairs_hook=unique,
                          parse_constant=lambda _: (_ for _ in ()).throw(ValueError()))
    except (ValueError, TypeError):
        return None


def main():
    ap = argparse.ArgumentParser()
    for name in ("execution", "cases", "reconciled", "output"):
        ap.add_argument("--" + name, type=Path, required=True)
    ap.add_argument("--intake", type=Path)
    ap.add_argument("--runner", type=Path)
    args = ap.parse_args()
    cases = {c["id"]: c for c in load(args.cases)}
    summary = load(args.reconciled / "summary.json")
    pairs = load(args.reconciled / "pairs.json")
    tasks = load(args.reconciled / "tasks.json")
    out = {"state": "raw_audit_complete", "errors": [], "rawCallSamples": []}
    errors = out["errors"]
    calls, tools, docker = [], [], []
    arms = defaultdict(Counter)
    finish = Counter()
    for rp in sorted((args.execution / "tasks").glob("*/*/call-*/response.json")):
        d = rp.parent
        case, task, call = d.relative_to(args.execution / "tasks").parts
        repetition, arm = task.split("-")
        n = int(call.split("-")[1])
        req, raw, receipt = [load(d / f) for f in ("request.json", "response.json", "receipt.json")]
        u = raw["usage"]
        usage = {"input": u["prompt_tokens"], "output": u["completion_tokens"],
                 "total": u["total_tokens"],
                 "reasoning": u["completion_tokens_details"]["reasoning_tokens"],
                 "cachedInput": u["prompt_tokens_details"]["cached_tokens"]}
        checks = {
            "raw_arithmetic": usage["input"] + usage["output"] == usage["total"],
            "subcounts": 0 <= usage["reasoning"] <= usage["output"] and 0 <= usage["cachedInput"] <= usage["input"],
            "integer_counts": all(type(x) is int for x in usage.values()),
            "http": receipt["httpStatus"] == 200 and not receipt.get("errorType"),
            "identity": raw["model"] == req["model"] == "meta/muse-ember-1.1:free" and raw["provider"] == "Meta",
            "generation": receipt["generationId"] == raw["id"],
            "request_hash": receipt["requestSha256"] == sha(d / "request.json"),
            "response_hash": receipt["responseSha256"] == sha(rp),
            "mandatory_reasoning_default": "seed" not in req and "reasoning" not in req,
            "pinned_provider": req["provider"] == {"only": ["meta"], "order": ["meta"], "allow_fallbacks": False,
                                                     "max_price": {"prompt": 0, "completion": 0, "request": 0}},
            "fixed_parameters": req["max_tokens"] == 4096 and req["temperature"] == 0 and req["stream"] is False,
            "reported_zero_cost": u["cost"] == 0,
        }
        for name, ok in checks.items():
            if not ok:
                errors.append(str(rp.relative_to(args.execution)) + ":" + name)
        choice = raw["choices"][0]
        msg = choice["message"]
        parsed = answer(msg.get("content")) if not msg.get("tool_calls") else None
        correct = canonical(parsed) == canonical(cases[case]["expected"])
        row = {"case": case, "repetition": int(repetition[1:]), "arm": arm, "call": n,
               "generationId": raw["id"], "response": str(rp.relative_to(args.execution)),
               "responseSha256": sha(rp), "usage": usage, "finishReason": choice["finish_reason"],
               "strictCorrect": correct, "hasToolCalls": bool(msg.get("tool_calls"))}
        calls.append(row)
        arms[arm].update(usage)
        arms[arm]["calls"] += 1
        finish[choice["finish_reason"]] += 1
        if (d / "grade.json").exists() and load(d / "grade.json")["correct"] != correct:
            errors.append(row["response"] + ":independent_grade_disagrees")
        if case == "profile-docker-ps-running":
            normalized = dict(parsed) if isinstance(parsed, dict) else {}
            published = normalized.get("published")
            shape = isinstance(published, list) and len(published) == 1
            if shape:
                normalized["published"] = published[0]
            docker.append({**row, "onlyDifferenceSingletonPublishedArray": shape and
                           canonical(normalized) == canonical(cases[case]["expected"]),
                           "notRegraded": True})
        for i, tool in enumerate(msg.get("tool_calls") or []):
            td = d / f"tool-{i}"
            tr = load(td / "tool-receipt.json")
            content = (td / "tool-result.txt").read_text()
            nxt = load(d.parent / f"call-{n+1}" / "request.json")
            continuation = {"role": "tool", "tool_call_id": tool["id"], "content": content}
            item = {"case": case, "task": task, "call": n, "arguments": tool["function"]["arguments"],
                    "receipt": str((td / "tool-receipt.json").relative_to(args.execution)),
                    "resultSha256": sha(td / "tool-result.txt"), "resultBytes": (td / "tool-result.txt").stat().st_size,
                    "continuationExact": continuation in nxt["messages"],
                    "successfulCLI": tr.get("exitCode") == 0, "error": tr.get("error")}
            if tr.get("exitCode") == 0:
                item.update(command=tr["command"], stdoutHashMatches=tr["stdoutSha256"] == item["resultSha256"],
                            byteCountMatches=tr["bytes"] == item["resultBytes"])
            if not item["continuationExact"] or item.get("stdoutHashMatches") is False or item.get("byteCountMatches") is False:
                errors.append(item["receipt"] + ":recall_continuation_or_hash")
            tools.append(item)
    total = {k: sum(c["usage"][k] for c in calls) for k in ("input", "output", "total", "reasoning", "cachedInput")}
    for k in ("input", "output", "total"):
        if total[k] != summary["knownUsage"][k]:
            errors.append("reconciler_total_disagrees:" + k)
    if len({c["generationId"] for c in calls}) != len(calls):
        errors.append("duplicate_generation")
    length = [c for c in calls if c["finishReason"] == "length"]
    quality = {"initialCorrect": sum(t["initialCorrect"] for t in tasks),
               "firstAnswerCorrect": sum(t["firstAnswerCorrect"] for t in tasks),
               "eventualCorrect": sum(t["correct"] for t in tasks),
               "failedAtLimit": sum(not t["correct"] for t in tasks),
               "byArm": {a: {"correct": sum(t["correct"] for t in tasks if t["arm"] == a),
                             "tasks": sum(t["arm"] == a for t in tasks)} for a in arms}}
    aggregate = {}
    for name, selected in [("allPairs", pairs), ("bothEventuallyCorrectPostHoc", [p for p in pairs if p["bothCorrect"]])]:
        native = sum(p["delta"]["total"]["native"] for p in selected)
        lean = sum(p["delta"]["total"]["lean"] for p in selected)
        aggregate[name] = {"pairs": len(selected), "native": native, "lean": lean, "difference": lean-native,
                           "percent": 100*(lean-native)/native, "notAnApprovalOrPopulationEstimate": True}
    counter = {}
    for flag in ("firstInputDownTotalUp", "cumulativeInputDownTotalUp", "observationBytesDownTotalUp"):
        selected = [p for p in pairs if p[flag]]
        counter[flag] = {"pairs": len(selected), "cases": len({p["case"] for p in selected}),
                         "allBothEventuallyCorrect": all(p["bothCorrect"] for p in selected)}
    out.update(rawCalls=len(calls), uniqueGenerationIds=len({c["generationId"] for c in calls}),
               knownUsage=total, byArm=dict(arms), finishReasons=dict(finish),
               knownSubcountsNotAddedAgain=True, quality=quality, aggregateDescriptiveOnly=aggregate,
               counterexamples=counter, lengthCappedResponses=length, recallRequests=tools,
               successfulCLIRecalls=sum(t["successfulCLI"] for t in tools),
               rejectedRecallRequests=sum(bool(t["error"]) for t in tools),
               answerRetries=sum(t["answerRetries"] for t in tasks),
               dockerShapeAudit=docker, statusCounts=summary["statusCounts"],
               rawCallSamples=[min(calls, key=lambda c: load(args.execution/c["response"])["created"]),
                               max(calls, key=lambda c: c["usage"]["reasoning"])],
               sourceHashes={"cases": sha(args.cases), "plan": sha(args.execution/"plan.json"),
                             "execution": sha(args.execution/"execution.json"), "reconciledSummary": sha(args.reconciled/"summary.json")},
               noOracleChanges=True, nativeActivationClaim=False,
               proofLimits="Controlled fixed-observation replay; no claim about total native host sessions or unseen workloads.")
    overview = load(args.execution / "execution.json")
    overview_ok = (overview["requestsAttempted"] == len(calls) and overview["knownTotalTokens"] == total["total"] and
                   overview["knownUsage"] == {k: total[k] for k in ("input", "output", "total")} and
                   overview["attemptsWithUnknownUsage"] == summary["unknownUsageAttempts"] == 0)
    if not overview_ok:
        errors.append("execution_overview_does_not_match_raw")
    out.update(unknownUsageAttempts=summary["unknownUsageAttempts"], attemptedTasks=len(tasks),
               terminalTasks=sum(t["terminal"] for t in tasks), validPairs=sum(p["valid"] for p in pairs),
               threeValidPairCases=sum(c["validPairs"] == 3 for c in load(args.reconciled / "cases.json")),
               overviewCounterCheck="matched" if overview_ok else "mismatch",
               executionStatus=overview["status"], elapsedSeconds=overview["elapsedSeconds"],
               hashIdentityConfigurationGradeErrors=summary["errors"],
               totalNonReasoningCompletionRemainder=total["output"]-total["reasoning"],
               priorCohortsSeparate={"knownTokens": 276655, "unknownUsageAttempts": 4,
                                     "notAnEconomicComparison": True},
               campaignAdministrativeSubtotal={"attemptedCalls": len(calls)+242,
                    "knownTokens": total["total"]+276655, "unknownUsageAttempts": 4,
                    "notAnEconomicComparison": True})
    if args.intake:
        out["artifact"] = {k: v for k, v in load(args.intake).items() if k != "files"}
        out["sourceHashes"]["archiveIntake"] = sha(args.intake)
    if args.runner:
        out["sourceHashes"]["executor"] = sha(args.runner)
    out["sourceHashes"]["rawAuditor"] = sha(Path(__file__))
    args.output.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({k: out[k] for k in ("errors", "rawCalls", "knownUsage", "byArm", "finishReasons", "quality",
                                         "counterexamples", "successfulCLIRecalls", "rejectedRecallRequests", "answerRetries")}))
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
