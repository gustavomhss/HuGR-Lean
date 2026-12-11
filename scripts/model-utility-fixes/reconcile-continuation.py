#!/usr/bin/env python3
"""Offline continuation reconciliation; preserve v1 and count every raw attempt.

The static reconcile_call below is copied from gustavomhss/HuGR-Lean,
fc19ab2459ccaf0d40ac6f663a9174f25298563b,
scripts/model-utility-080/reconcile-provider.py (MIT; copyright 2026 gmhelmold).
Its only source change is the tool fanout bound 2 -> 8. The exact substitution
is checked before binding to an isolated instance of the pinned reader helpers.
The original reader is separately loaded for the original v1 raw evidence.
"""
import argparse
import ast
from collections import Counter
from copy import deepcopy
import csv
import importlib.util
import json
import math
from pathlib import Path
import statistics
import sys
from types import FunctionType


KEYS = ("input", "output", "total")
REVISION = "recall-fanout8-continuation-v2"
LEGACY = "frozen-observation-fixes-v1"
BLOCKED = ("summarize-shell-recall", 1, "lean")
RESULTS = ("calls.json", "tasks.json", "task-history.json", "pairs.json", "inclusive-pairs.json",
           "cases.json", "summary.json", "pairs.csv", "report.md")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def local(name):
    spec = importlib.util.spec_from_file_location("continuation_" + name.replace("-", "_"), Path(__file__).with_name(name + ".py"))
    module = importlib.util.module_from_spec(spec)
    previous = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = previous
    return module


def function_source(path, name):
    source = path.read_text(encoding="utf-8")
    nodes = [n for n in ast.parse(source).body if isinstance(n, ast.FunctionDef) and n.name == name]
    require(len(nodes) == 1, "expected one static reader function")
    node = nodes[0]
    return "".join(source.splitlines(keepends=True)[node.lineno - 1:node.end_lineno])


def fanout_reader(audit_root, run):
    reader = run.delegate(audit_root, "reconcile-provider.py")
    original = function_source(audit_root / "scripts/model-utility-080/reconcile-provider.py", "reconcile_call")
    require(original.count("len(tool_calls) > 2") == 1, "reader source cap is not unique")
    actual = function_source(Path(__file__), "reconcile_call")
    require(actual == original.replace("len(tool_calls) > 2", "len(tool_calls) > 8"),
            "static reader changed beyond the declared fanout substitution")
    reader.reconcile_call = FunctionType(reconcile_call.__code__, reader.__dict__, "reconcile_call", reconcile_call.__defaults__)
    return reader, {"originalFunctionSha256": run.sha(original), "forkFunctionSha256": run.sha(actual),
                    "allowedChange": {"before": "len(tool_calls) > 2", "after": "len(tool_calls) > 8"}}


def slot_key(row):
    return row["case"], row["repetition"], row["arm"]


def collect(reader, extension, cases, slots, execution, plan, runtime, calls, errors, revision):
    tasks = []
    indexed = {case["id"]: case for case in cases}
    for slot in slots:
        case = indexed[slot["case"]]
        task = reader.reconcile_task(case, slot["arm"], slot["repetition"], execution, plan, calls)
        task["executionRevision"] = revision
        for row in task["_calls"]:
            row["executionRevision"] = revision
            extension.extra_call_checks(row, case, runtime)
        tasks.append(task)
    planned = {row["path"] for row in calls}
    for path in execution.glob("tasks/*/*/call-*"):
        if path.is_dir() and str(path) not in planned:
            case = indexed.get(path.parent.parent.name, {"id": path.parent.parent.name, "question": "", "native": "", "lean": "", "expected": None})
            identity = path.parent.name.split("-", 1)
            rep = int(identity[0][1:]) if identity[0][1:].isdigit() else 0
            arm = identity[1] if len(identity) == 2 and identity[1] in ("native", "lean") else "native"
            row = reader.reconcile_call(path, case, arm, rep, int(path.name[5:]) if path.name[5:].isdigit() else 0, plan)
            row.update(executionRevision=revision, ledgerRole="unplanned")
            row["errors"].append("unplanned_call")
            calls.append(row); errors.append("unplanned_call_retained:" + str(path))
    return tasks


def historical_block(call, task, plan, run):
    require(slot_key(call) == BLOCKED and call["call"] == 1, "historical blocked call identity differs")
    expected_errors = ["tool_call_shape_invalid", "extension:[Errno 2] No such file or directory: " +
                       repr(str(Path(call["path"]) / "tool-0/tool-receipt.json"))]
    require(call["errors"] == expected_errors and not task["errors"], "unexpected historical integrity error")
    require(task["recordedStatus"] == "tool_calls_exceed_two_per_generation" and not task["terminal"], "historical interruption status differs")
    require({key: call["usage"][key] for key in KEYS} == {"input": 1264, "output": 683, "total": 1947}, "historical overhead differs")
    raw = run.read(Path(call["path"]) / "response.json")
    tools = raw["choices"][0]["message"]["tool_calls"]
    require(len(tools) == 4 and not list(Path(call["path"]).glob("tool-*")), "historical calls were not unexecuted fanout")
    call["ledgerRole"] = "prior_harness_interruption"
    call["semanticOutcome"] = "no_final_answer_unexecuted_tool_request"
    task["ledgerRole"] = "prior_harness_interruption"
    return {"case": BLOCKED[0], "repetition": 1, "arm": "lean", "knownUsage": {key: call["usage"][key] for key in KEYS},
            "requestedRecalls": len(tools), "executedRecalls": 0, "generationId": call["generationId"],
            "path": call["path"], "errorsPreserved": call["errors"], "gradeInterpretation":
            "The unchanged v1 reader grades non-final tool-request prose after its cap failure; this is not a model wrong-answer event."}


def audit_global(overview, plan, prior_calls, new_calls, reader, errors):
    known = reader.totals(prior_calls + new_calls)
    expected = {"globalKnownUsage": known, "globalKnownTotalTokens": known["total"],
                "globalRequestsAttempted": len(prior_calls) + len(new_calls),
                "globalAttemptsWithUnknownUsage": sum(not c["usage"]["complete"] for c in prior_calls + new_calls),
                "priorRequestsAttempted": len(prior_calls), "priorKnownUsage": reader.totals(prior_calls),
                "priorArchive": plan["priorArchive"], "reusedTasks": plan["reusedTasks"], "restartedTasks": plan["restartedTasks"]}
    for key, value in expected.items():
        if not reader.exact(overview.get(key), value):
            errors.append("global_counter_or_selection_disagrees:" + key)
    elapsed, combined = overview.get("elapsedSeconds"), overview.get("globalElapsedSeconds")
    if (type(elapsed) not in (int, float) or not math.isfinite(elapsed) or elapsed < 0 or
            type(combined) not in (int, float) or not math.isfinite(combined) or
            not math.isclose(combined, plan["priorElapsedSeconds"] + elapsed, abs_tol=1e-9)):
        errors.append("global_active_elapsed_disagrees")
    return expected


def inclusive_pair(pair, overhead, reader):
    """A separate observed cost path, not an additional or identical-harness A/B pair."""
    extra = overhead["knownUsage"] if (pair["case"], pair["repetition"]) == BLOCKED[:2] else dict.fromkeys(KEYS, 0)
    delta = {key: reader.delta(pair["delta"][key]["native"], pair["delta"][key]["lean"] + extra[key]) for key in KEYS}
    valid = pair["valid"] and pair["bothCorrect"]
    change = delta["total"]["difference"]
    return {"case": pair["case"], "repetition": pair["repetition"], "primaryPairValid": pair["valid"],
            "bothCorrect": pair["bothCorrect"], "priorInterruptedUsage": extra, "delta": delta,
            "interpretation": "observed_cost_path_across_fanout2_restart_and_fanout8" if extra["total"] else "same_as_selected_pair",
            "economicStatus": ("custo menor" if change < 0 else "custo maior" if change > 0 else "custo igual") if valid else "sem prova suficiente"}


def case_row(case, pairs, inclusive, extension, reader):
    values = [p["delta"]["total"]["percent"] for p in pairs if p["valid"] and p["delta"]["total"]["percent"] is not None]
    proxy = []
    for pair, total in zip(pairs, inclusive):
        row = deepcopy(pair); row["delta"] = total["delta"]; proxy.append(row)
    ordinary = extension.classify(case, pairs, reader)
    all_cost = extension.classify(case, proxy, reader)["status"]
    return {"case": case["id"], **ordinary, "validPairs": sum(p["valid"] for p in pairs),
            "nativeCorrect": sum(p["nativeCorrect"] for p in pairs), "leanCorrect": sum(p["leanCorrect"] for p in pairs),
            "totalDeltaPercentMedian": statistics.median(values) if values else None,
            "totalDeltaPercentMin": min(values) if values else None, "totalDeltaPercentMax": max(values) if values else None,
            "executionRevisions": sorted({p["executionRevision"] for p in pairs}),
            "reusedV1PairsWithoutTools": sum(p["executionRevision"] == LEGACY for p in pairs),
            "inclusiveObservedCostStatus": all_cost, "inclusiveInterpretation": "Includes the previous shell Lean r1 interruption; mixed-limit history is not a new A/B pair."}


def report_exit_code(summary):
    return int(bool(summary["errors"] or summary["newCallErrorCount"] or summary["unexpectedHistoricalCallErrorCount"] or summary["taskErrorCount"]))


def reconcile(args):
    continuation, extension = local("run-continuation"), local("reconcile")
    args.continuation_reconciler = Path(__file__).resolve()
    bundle = continuation.validate_continuation(args, check_package=False)
    plan, prior_plan, cases, run = (bundle[key] for key in ("plan", "priorPlan", "cases", "v1"))
    require((args.execution / "plan.json").read_bytes() == args.plan.read_bytes(), "executed continuation plan bytes differ")
    for source in (args.prior_evidence, args.execution, args.cases.parent):
        require(args.output != source and source not in args.output.parents and args.output not in source.parents,
                "output must be separate from raw inputs")
    old_reader = run.delegate(args.audit_root, "reconcile-provider.py")
    reader, fork_proof = fanout_reader(args.audit_root, run)
    prior_execution = args.prior_evidence / "execution"
    old_runtime, runtime = run.read(prior_execution / "runtime.json"), run.read(args.execution / "runtime.json")
    require(old_runtime["executorSha256"] == prior_plan["executorSha256"] and old_runtime["tool"] == run.TOOL,
            "prior runtime identity differs")
    expected_runtime = {key: plan[key] for key in ("executorSha256", "priorExecutorSha256", "frozenHarnessSha256",
                        "sourceTaskFunctionSha256", "taskFunctionSha256", "maximumToolCallsPerGeneration", "executionRevision")}
    require(all(runtime.get(key) == value for key, value in expected_runtime.items()) and runtime.get("tool") == run.TOOL,
            "continuation runtime identity differs")
    errors, prior_calls, new_calls = [], [], []
    old_slots = plan["reusedTasks"] + plan["restartedTasks"]
    old_tasks = collect(old_reader, extension, cases, old_slots, prior_execution, prior_plan, old_runtime, prior_calls, errors, LEGACY)
    new_tasks = collect(reader, extension, cases, plan["scheduledTasks"], args.execution, plan, runtime, new_calls, errors, REVISION)
    calls = prior_calls + new_calls
    seen = extension.deduplicate(calls)
    sources = [{"directory": str(path), "planSha256": run.sha((path / "plan.json").read_bytes()),
                "executorSha256": item["executorSha256"], "executionRevision": revision}
               for path, item, revision in ((prior_execution, prior_plan, LEGACY), (args.execution, plan, REVISION))]
    reader.audit_execution_counters(sources, {str(prior_execution): prior_plan, str(args.execution): plan}, calls, errors)
    overview = run.read(args.execution / "execution.json")
    global_audit = audit_global(overview, plan, prior_calls, new_calls, reader, errors)
    require(overview.get("source") == plan["source"] and overview.get("executionRevision") == REVISION and
            overview.get("model") == run.MODEL and overview.get("provider") == "Meta", "continuation overview identity differs")
    for task in old_tasks:
        old_reader.finish_task(task, prior_plan)
    for task in new_tasks:
        reader.finish_task(task, plan)
    historical = next(t for t in old_tasks if slot_key(t) == BLOCKED)
    require(len(historical["_calls"]) == 1, "historical overhead call count differs")
    overhead = historical_block(historical["_calls"][0], historical, plan, run)
    reused = [task for task in old_tasks if slot_key(task) != BLOCKED]
    require(len(reused) == 6 and all(t["terminal"] and t["traceValid"] and t["correct"] and
            t["calls"] == 1 and t["recalls"] == 0 for t in reused), "retained tasks are not six complete correct no-tool responses")
    tasks = reused + new_tasks
    for task in tasks:
        task["ledgerRole"] = "selected_primary"
        for call in task["_calls"]:
            call["ledgerRole"] = "selected_primary"
    indexed = {slot_key(task): task for task in tasks}
    require(len(indexed) == 66, "selected primary task inventory differs")
    pairs, inclusive, case_rows = [], [], []
    for case in cases:
        rows, cost_rows = [], []
        for rep in range(1, 4):
            native, lean = (indexed[(case["id"], rep, arm)] for arm in ("native", "lean"))
            require(native["executionRevision"] == lean["executionRevision"], "a pair mixes execution revisions")
            pair = reader.pair(case, rep, native, lean, errors)
            pair["executionRevision"] = native["executionRevision"]
            pair["taskProofs"] = {arm: [c["path"] for c in indexed[(case["id"], rep, arm)]["_calls"]] for arm in ("native", "lean")}
            rows.append(pair); cost_rows.append(inclusive_pair(pair, overhead, reader))
        pairs.extend(rows); inclusive.extend(cost_rows)
        case_rows.append(case_row(case, rows, cost_rows, extension, reader))
    tools = [tool["receipt"] for call in calls for tool in call["tools"]]
    cohorts = [{"executionRevision": revision, "attemptedCalls": len(group), "knownUsage": reader.totals(group),
                "unknownUsageAttempts": sum(not c["usage"]["complete"] for c in group),
                "knownSubcounts": {key: sum(c["usage"][key] for c in group if c["counted"] and c["usage"][key] is not None) for key in ("reasoning", "cachedInput")}}
               for revision, group in ((LEGACY, prior_calls), (REVISION, new_calls))]
    summary = {"harness": run.HARNESS, "executionRevision": REVISION, "auditSource": run.AUDIT, "source": plan["source"],
        "model": run.MODEL, "provider": "Meta", "inferenceConfigVersion": run.PROFILE, "nativeActivationClaim": False,
        "proofLimits": "Fixed installed-observation semantic replay and exact-JSON fixture oracle, not whole native host-session economy or general answer quality.",
        "casesSha256": plan["casesSha256"], "executions": sources, "readerFork": fork_proof, "errors": errors,
        "callErrorCount": sum(bool(c["errors"]) for c in calls), "newCallErrorCount": sum(bool(c["errors"]) for c in new_calls),
        "expectedHistoricalBlockedCallCount": 1,
        "unexpectedHistoricalCallErrorCount": sum(bool(c["errors"]) for c in prior_calls if c["ledgerRole"] != "prior_harness_interruption"),
        "taskErrorCount": sum(bool(t["errors"]) for t in old_tasks + new_tasks), "historicalInterruption": overhead,
        "statusCounts": dict(Counter(c["status"] for c in case_rows if c["selection"] == "candidate")),
        "diagnosticStatusCounts": dict(Counter(c["status"] for c in case_rows if c["selection"] == "published-diagnostic")),
        "attemptedCalls": len(calls), "uniqueGenerationIds": len(seen), "knownUsage": reader.totals(calls), "cohorts": cohorts,
        "knownSubcounts": {key: sum(c["usage"][key] for c in calls if c["counted"] and c["usage"][key] is not None) for key in ("reasoning", "cachedInput")},
        "unknownUsageAttempts": sum(not c["usage"]["complete"] for c in calls),
        "unknownSubcountAttempts": {key: sum(c["usage"][key] is None for c in calls) for key in ("reasoning", "cachedInput")},
        "knownUsageFromFailedCalls": reader.totals([c for c in calls if c["errors"]]),
        "knownUsageFromIncorrectAnswers": reader.totals([c for c in calls if not c["errors"] and c["grade"] is not None and not c["rawCorrect"]]),
        "duplicateGenerationAttempts": sum(not c["counted"] for c in calls), "unexecutedTasks": sum(not t["attempted"] for t in tasks),
        "validPairs": sum(p["valid"] for p in pairs), "reusedV1ValidPairs": sum(p["valid"] and p["executionRevision"] == LEGACY for p in pairs),
        "newV2ValidPairs": sum(p["valid"] and p["executionRevision"] == REVISION for p in pairs),
        "attemptedPrimaryTasks": sum(t["attempted"] for t in tasks), "terminalPrimaryTasks": sum(t["terminal"] for t in tasks),
        "initialCorrectTasks": sum(t["initialCorrect"] is True for t in tasks),
        "firstAnswerCorrectTasks": sum(t["firstAnswerCorrect"] is True for t in tasks),
        "firstAnswerObservedTasks": sum(t["firstAnswerCorrect"] is not None for t in tasks),
        "eventualCorrectTasks": sum(t["correct"] for t in tasks), "answerRetries": sum(t["answerRetries"] for t in tasks),
        "recallRequests": len(tools), "successfulCLIRecalls": sum(t.get("exitCode") == 0 for t in tools),
        "successfulFindRecalls": sum(t.get("exitCode") == 0 and t.get("find") is not None for t in tools),
        "historicalRequestedUnexecutedRecalls": overhead["requestedRecalls"], "globalCounterAudit": global_audit,
        "activeElapsedSeconds": overview["globalElapsedSeconds"],
        "timingLimit": "Includes harness rate limiting and API scheduling; not measured native-product speedup.",
        "counterexamples": {key: [{"case": p["case"], "repetition": p["repetition"], "executionRevision": p["executionRevision"], "bothCorrect": p["bothCorrect"]} for p in pairs if p["valid"] and p[key]]
                            for key in ("firstInputDownTotalUp", "cumulativeInputDownTotalUp", "observationBytesDownTotalUp")}}
    args.output.mkdir(parents=True, exist_ok=True)
    public = lambda rows: [{key: value for key, value in row.items() if not key.startswith("_")} for row in rows]
    for name, value in (("calls", public(calls)), ("tasks", public(tasks)), ("task-history", public([historical])),
                        ("pairs", pairs), ("inclusive-pairs", inclusive), ("cases", case_rows), ("summary", summary)):
        run.save(args.output / (name + ".json"), value)
    write_report(args.output, summary, pairs, inclusive, case_rows)
    return summary


def write_report(output, summary, pairs, inclusive, cases):
    with (output / "pairs.csv").open("w", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["case", "rep", "revision", "valid", "nativeCorrect", "leanCorrect", "inputNative", "inputLean", "outputNative", "outputLean", "totalNative", "totalLean", "totalDeltaPercent", "inclusiveLeanTotal", "inclusiveEconomicStatus"])
        for pair, cost in zip(pairs, inclusive):
            value = lambda key, arm: pair["delta"][key][arm] if pair["valid"] else str(pair["delta"][key][arm]) + "+?"
            writer.writerow([pair["case"], pair["repetition"], pair["executionRevision"], pair["valid"], pair["nativeCorrect"], pair["leanCorrect"],
                             *[value(key, arm) for key in KEYS for arm in ("native", "lean")], pair["delta"]["total"]["percent"] if pair["valid"] else "",
                             cost["delta"]["total"]["lean"] if pair["valid"] else str(cost["delta"]["total"]["lean"]) + "+?", cost["economicStatus"]])
    lines = ["# Continuação da validação focada", "", "São 11 casos: nove candidatos e dois diagnósticos da publicação. Os pares são inteiros: três pares v1 sem ferramentas reaproveitados e até 30 pares v2. Nenhum par mistura revisões.", "",
             f"Campanha completa: {summary['attemptedCalls']} chamadas, uso conhecido {summary['knownUsage']}, tentativas sem uso completo: {summary['unknownUsageAttempts']}.",
             "Raciocínio e cache são subconjuntos dos totais oficiais e não são somados novamente. A interrupção v1 de shell Lean r1 custa 1.947 tokens (1.264 entrada + 683 saída), permanece no ledger e é incorporada ao custo inclusivo desse percurso.", "",
             "A classificação principal usa os pares concluídos. O custo inclusivo mostra também o reinício entre limites de ferramentas distintos; não é outro A/B nem prova de economia em uma sessão nativa completa. Contenção por identidade não tem meta de economia.", "",
             "Qualidade significa aderência ao oráculo JSON congelado. Uma primeira resposta que solicita ferramentas não equivale a uma resposta factual errada: o JSON registra initialCorrect, firstAnswerCorrect e correct separadamente. Tempos incluem o escalonamento do harness e não medem aceleração nativa.", "",
             "| Caso | Seleção | Resultado dos pares | Correto nativo/Lean | Pares válidos | Mediana do total | Resultado com custo inclusivo |",
             "| --- | --- | --- | --- | ---: | ---: | --- |"]
    for case in cases:
        median = f"{case['totalDeltaPercentMedian']:+.2f}%" if case["totalDeltaPercentMedian"] is not None else "sem prova"
        lines.append(f"| {case['case']} | {case['selection']} | {case['status']} | {case['nativeCorrect']}/3; {case['leanCorrect']}/3 | {case['validPairs']}/3 | {median} | {case['inclusiveObservedCostStatus']} |")
    shell = next(row for row in inclusive if (row["case"], row["repetition"]) == BLOCKED[:2])
    shell_cost = lambda arm: str(shell["delta"]["total"][arm]) + ("" if shell["primaryPairValid"] else "+?")
    lines.extend(["", "## Shell Lean r1: todos os custos até o desfecho", "",
                  f"Custo nativo: {shell_cost('native')}; Lean inclusivo: {shell_cost('lean')} (inclui 1.947 tokens interrompidos; +? indica subtotal sem desfecho válido). Estado: {shell['economicStatus']}. Par final válido: {shell['primaryPairValid']}; ambos corretos: {shell['bothCorrect']}.", "",
                  "[Todas as chamadas e erros preservados](calls.json) · [Pares por revisão](pairs.json) · [Custos inclusivos por par](inclusive-pairs.json) · [Interrupção original](task-history.json) · [Contadores completos](summary.json)."])
    (output / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def reconcile_call(area, case, arm, repetition, number, plan=None):
    errors, limits = [], []
    model = (plan or {}).get("model", MODEL)
    declaration = MODELS[model]
    profile = inference_profile(plan or {})
    request, response, receipt = [read(area / name, errors) for name in
                                  ("request.json", "response.json", "receipt.json")]
    request = request if isinstance(request, dict) else {}
    response = response if isinstance(response, dict) else {}
    receipt = receipt if isinstance(receipt, dict) else {}
    for name in ("request", "response"):
        path = area / (name + ".json")
        if path.exists() and sha(path.read_bytes()) != receipt.get(name + "Sha256"):
            errors.append(name + "_hash_mismatch_or_missing")
    u = usage(response)
    if not u["complete"]:
        errors.append("usage_missing_or_inconsistent")
    if u["reasoningInvalid"] or u["cachedInputInvalid"]:
        errors.append("invalid_usage_subcount")
    if u["cost"] != 0:
        errors.append("reported_cost_nonzero_or_unknown")
    if response.get("model") != model or response.get("provider") != declaration["provider"]:
        errors.append("response_identity_mismatch_or_missing")
    generation = response.get("id")
    if not isinstance(generation, str) or not generation:
        generation = None
        errors.append("generation_identity_missing")
    for key, raw_key in (("generationId", "id"), ("model", "model"), ("provider", "provider")):
        if receipt.get(key) != response.get(raw_key):
            errors.append("receipt_" + key + "_mismatch")
    if receipt.get("httpStatus") != 200 or receipt.get("errorType") or response.get("error"):
        errors.append("provider_rejected_or_interrupted")
    expected_config = {"model": model, "stream": False, "temperature": 0,
                       "max_tokens": 4096,
                       "provider": {"only": [declaration["route"]], "order": [declaration["route"]], "allow_fallbacks": False,
                                    "max_price": {"prompt": 0, "completion": 0, "request": 0}}}
    if declaration["seed"]:
        expected_config["seed"] = 1729 + repetition
    elif "seed" in request:
        errors.append("seed_not_supported_for_declared_model")
    if profile["reasoning"] is not None:
        expected_config["reasoning"] = profile["reasoning"]
    elif "reasoning" in request:
        errors.append("reasoning_must_be_omitted_for_declared_profile")
    if any(not exact(request.get(k), v) for k, v in expected_config.items()):
        errors.append("request_configuration_changed")
    messages = request.get("messages", [])
    first_user = case["question"] + "\n\nBEGIN OBSERVATION\n" + case[arm] + "\nEND OBSERVATION"
    if not isinstance(messages, list) or len(messages) < 2 or messages[1] != {"role": "user", "content": first_user}:
        errors.append("question_or_observation_mismatch")
        messages = []
    if messages and messages[0] != {"role": "system", "content": SYSTEM}:
        errors.append("system_prompt_changed")
    choices = response.get("choices")
    choice = choices[0] if isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict) else {}
    message = choice.get("message")
    if not isinstance(message, dict) or message.get("role") != "assistant":
        errors.append("assistant_message_shape_invalid")
        message = {}
    tool_calls = message.get("tool_calls") or []
    if not isinstance(tool_calls, list) or len(tool_calls) > 8:
        errors.append("tool_call_shape_invalid"); tool_calls = []
    tool_messages, tool_rows = [], []
    for index, tool in enumerate(tool_calls):
        tool_area = area / f"tool-{index}"
        tr = read(tool_area / "tool-receipt.json", errors) or {}
        if not isinstance(tr, dict):
            errors.append("tool_receipt_shape_invalid"); tr = {}
        result_file = tool_area / "tool-result.txt"
        result_bytes = result_file.read_bytes() if result_file.exists() else None
        if result_bytes is None:
            errors.append("tool_result_missing")
        elif tr.get("exitCode") == 0:
            if sha(result_bytes) != tr.get("stdoutSha256") or len(result_bytes) != tr.get("bytes"):
                errors.append("tool_stdout_hash_or_length_mismatch")
        else:
            limits.append("unsuccessful_recall_stdout_not_separately_retained")
        try:
            tool_messages.append({"role": "tool", "tool_call_id": tool["id"],
                                  "content": result_bytes.decode() if result_bytes is not None else ""})
            params = decode(tool["function"]["arguments"])
            if tool["function"]["name"] != "recall" or params.get("id") != case.get("recovery", {}).get("rawId"):
                raise ValueError("recall_identity")
            if tr.get("exitCode") == 0:
                command = tr.get("command", [])
                if len(command) < 6 or not command[1].endswith("dist/cli/index.js") or command[2:4] != ["recall", params["id"]]:
                    raise ValueError("recall_command")
        except (ValueError, TypeError, KeyError, IndexError, AttributeError):
            rejection = "Recovery unavailable: receipt or line range was not supplied by this observation."
            if tr.get("error") == "invalid_or_unavailable_recall" and result_bytes == rejection.encode():
                limits.append("model_recall_request_rejected_by_harness")
            else:
                errors.append("recall_identity_or_shape_invalid")
        tool_rows.append({"index": index, "receipt": tr, "resultSha256": sha(result_bytes) if result_bytes is not None else None})
    judged = grade(message.get("content") or "", case["expected"]) if not tool_calls else None
    if not tool_calls and message.get("content") and not isinstance(message.get("content"), str):
        errors.append("invalid_answer_shape")
    if judged is not None:
        answer_path = area / "answer.txt"
        if answer_path.exists() and answer_path.read_text() != (message.get("content") or ""):
            errors.append("saved_answer_differs_from_raw")
        saved_grade = read(area / "grade.json", errors, optional=True)
        if saved_grade is not None and (not isinstance(saved_grade, dict) or
                                        not exact(saved_grade.get("correct"), judged["correct"]) or
                                        not exact(saved_grade.get("actual"), judged["actual"])):
            errors.append("saved_grade_disagrees")
    summarized = receipt.get("providerUsage")
    if u["complete"] and (not isinstance(summarized, dict) or any(summarized.get(k) != u[k] for k in KEYS)):
        errors.append("receipt_usage_disagrees_with_raw")
    correct = bool(judged and judged["correct"] and choice.get("finish_reason") == "stop")
    elapsed = receipt.get("elapsedSeconds")
    if type(elapsed) not in (int, float) or not math.isfinite(elapsed) or elapsed < 0:
        errors.append("request_elapsed_seconds_unknown_or_invalid"); elapsed = None
    continuation = messages + [message] + tool_messages
    if not tool_calls and not correct:
        continuation.append({"role": "user", "content": RETRY})
    return {"path": str(area), "execution": str(area.parents[3]), "case": case["id"], "arm": arm, "repetition": repetition, "call": number,
            "generationId": generation, "model": response.get("model"), "provider": response.get("provider"),
            "inferenceConfigVersion": profile["id"], "providerError": response.get("error"),
            "usage": u, "counted": True, "httpStatus": receipt.get("httpStatus"),
            "elapsedSeconds": elapsed, "grade": judged, "rawCorrect": correct,
            "finishReason": choice.get("finish_reason"), "recalls": len(tool_calls), "tools": tool_rows,
            "errors": errors, "limitations": limits, "requestSha256": receipt.get("requestSha256"),
            "responseSha256": receipt.get("responseSha256"), "_messages": messages,
            "_continuation": continuation, "_config": {k: v for k, v in request.items() if k != "messages"},
            "_system": messages[0] if messages else None}



if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("audit-root", "prior-archive", "prior-evidence", "cases", "plan", "execution", "output"):
        parser.add_argument("--" + name, required=True, type=Path)
    args = parser.parse_args()
    for name, value in vars(args).items():
        setattr(args, name, value.resolve())
    result = reconcile(args)
    print(json.dumps(result, ensure_ascii=False))
    raise SystemExit(report_exit_code(result))
