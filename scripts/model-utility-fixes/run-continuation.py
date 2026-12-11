#!/usr/bin/env python3
"""Continue only the 60 uncompleted frozen slots, preserving the v1 cost and evidence."""
import argparse
import ast
import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path, PurePosixPath
import signal
import sys
import time
import zipfile

SOURCE = "5364aa31ce0e8c52f0d0954b01f58408fc327458"
REVISION = "recall-fanout8-continuation-v2"
V1 = "9f68aa96f4b885e0169e964c9f89eba6b65191def27754712c74e95e45fb9380"
PRIOR_ARCHIVE = {"path": "raw/run-48881161840.zip", "sha256": "cfca97c448b3487484ee42bf97d0f315533b3c2e13eb292e69c062a336739b15",
                 "bytes": 983474, "runId": 48881161840, "artifactId": 16571618008, "source": SOURCE}
TASK_CHANGES = (("len(message[\"tool_calls\"]) > 2", "len(message[\"tool_calls\"]) > 8"),
                ("tool_calls_exceed_two_per_generation", "tool_calls_exceed_eight_per_generation"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def function_source(path, name="run_task"):
    text = path.read_text(encoding="utf-8")
    functions = [node for node in ast.parse(text).body if isinstance(node, ast.FunctionDef) and node.name == name]
    require(len(functions) == 1, "expected one static task function")
    node = functions[0]
    return "".join(text.splitlines(keepends=True)[node.lineno - 1:node.end_lineno])


def task_function_proof(audit_root):
    original = function_source(audit_root / "scripts/model-utility-080/run-muse-r2.py")
    expected = original
    for old, new in TASK_CHANGES:
        require(expected.count(old) == 1, "declared task change is not unique")
        expected = expected.replace(old, new)
    actual = function_source(Path(__file__))
    require(actual == expected, "static task function changed beyond the two declared substitutions")
    return {"sourceTaskFunctionSha256": digest(original.encode()), "taskFunctionSha256": digest(actual.encode())}


def load_modules(audit_root):
    path = Path(__file__).with_name("run.py")
    require(digest(path.read_bytes()) == V1, "frozen v1 wrapper changed")
    spec = importlib.util.spec_from_file_location("lean_fixes_continuation_v1", path)
    v1 = importlib.util.module_from_spec(spec)
    previous = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(v1)
    finally:
        sys.dont_write_bytecode = previous
    delegate = v1.delegate(audit_root)
    task_function_proof(audit_root)
    # Bind the existing implementations; the static function below changes only its fanout cap.
    globals().update(SYSTEM=delegate.SYSTEM, MODEL=delegate.MODEL, TOOL=v1.TOOL,
                     request=delegate.request, grade=delegate.grade, recover=v1.recover,
                     sha=delegate.sha, save=delegate.save)
    return v1, delegate


def verify_prior_archive(args):
    raw = args.prior_archive.read_bytes()
    require(len(raw) == PRIOR_ARCHIVE["bytes"] and digest(raw) == PRIOR_ARCHIVE["sha256"], "prior ZIP bytes/digest differ")
    expected = set()
    with zipfile.ZipFile(args.prior_archive) as archive:
        for member in archive.infolist():
            path = PurePosixPath(member.filename)
            require(not path.is_absolute() and all(part not in (".", "..") for part in member.filename.split("/"))
                    and "\\" not in member.filename, "unsafe prior ZIP path")
            if member.is_dir():
                continue
            require(member.filename not in expected, "duplicate prior ZIP member")
            expected.add(member.filename)
            installed = args.prior_evidence.joinpath(*path.parts)
            require(installed.is_file() and not installed.is_symlink(), "prior retained member missing or linked")
            require(installed.read_bytes() == archive.read(member), "prior extracted member bytes differ: " + member.filename)
    actual = {path.relative_to(args.prior_evidence).as_posix() for path in args.prior_evidence.rglob("*") if path.is_file()}
    require(actual == expected, "prior extraction inventory differs")


def prior_accounting(args, v1, delegate, cases):
    execution = args.prior_evidence / "execution"
    overview = v1.read(execution / "execution.json")
    require(overview.get("source") == SOURCE and overview.get("run") == str(PRIOR_ARCHIVE["runId"]), "prior run/source differs")
    require(overview.get("status") == "blocked" and overview.get("reason") == "tool_calls_exceed_two_per_generation", "prior stop reason differs")
    by_case = {case["id"]: case for case in cases}
    totals, generation_ids, receipts = {key: 0 for key in ("input", "output", "total")}, set(), []
    for path in sorted(execution.glob("tasks/*/*/call-*/receipt.json")):
        receipt = v1.read(path)
        request_raw, response_raw = (path.parent / "request.json").read_bytes(), (path.parent / "response.json").read_bytes()
        require(digest(request_raw) == receipt["requestSha256"] and digest(response_raw) == receipt["responseSha256"], "prior call digest differs")
        response = v1.decode(response_raw)
        usage = delegate.usage_of(response)
        require(usage is not None and usage == receipt["providerUsage"] and usage["cost"] == 0 and not usage["invalidSubcounts"], "prior call accounting differs")
        require(receipt["httpStatus"] == 200 and response["model"] == v1.MODEL and response["provider"] == "Meta", "prior provider identity differs")
        require(response["id"] == receipt["generationId"] and response["id"] not in generation_ids, "prior generation ID differs or repeats")
        generation_ids.add(response["id"])
        for key in totals:
            totals[key] += usage[key]
        receipts.append(path)
    require(len(receipts) == overview["requestsAttempted"] == 7 and totals == overview["knownUsage"]
            and totals == {"input": 6403, "output": 7827, "total": 14230}
            and overview["attemptsWithUnknownUsage"] == 0, "prior cumulative accounting differs")
    reused, restarted = [], []
    for slot in v1.schedule():
        area = execution / "tasks" / slot["case"] / f"r{slot['repetition']}-{slot['arm']}"
        if not (area / "task.json").exists():
            continue
        task = v1.read(area / "task.json")
        require(all(task[key] == slot[key] for key in slot), "prior task identity differs")
        paths = sorted(area.glob("call-*/receipt.json"))
        require(len(paths) == 1, "prior task is not the recorded one-generation attempt")
        response = v1.read(paths[0].parent / "response.json")
        choice, case = response["choices"][0], by_case[slot["case"]]
        message = choice["message"]
        row = {**slot, "taskSha256": digest((area / "task.json").read_bytes()),
               "knownUsage": task["knownUsage"], "generationIds": [response["id"]]}
        if task["status"] == "correct":
            judged = delegate.grade(message.get("content") or "", case["expected"])
            require(not message.get("tool_calls") and choice["finish_reason"] == "stop" and judged["correct"]
                    and task["correct"] is True and task["completeAccounting"] is True, "prior completed task is not independently correct")
            reused.append(row)
        else:
            require(slot == {"case": "summarize-shell-recall", "arm": "lean", "repetition": 1}
                    and task["status"] == "tool_calls_exceed_two_per_generation" and len(message["tool_calls"]) == 4
                    and task["knownUsage"] == {"input": 1264, "output": 683, "total": 1947}, "unexpected prior partial task")
            restarted.append({**row, "priorStatus": task["status"], "startsFresh": True,
                              "maximumNewCallsPerTask": 3, "priorConversationContinued": False})
    require([{key: row[key] for key in ("case", "arm", "repetition")} for row in reused] == v1.schedule()[:6]
            and len(restarted) == 1, "prior reusable/restarted slots differ")
    return {"overview": overview, "knownUsage": totals, "generationIds": sorted(generation_ids),
            "reusedTasks": reused, "restartedTasks": restarted}


def build_continuation(args, check_package=False):
    v1, delegate = load_modules(args.audit_root)
    verify_prior_archive(args)
    prior_plan = v1.read(args.prior_evidence / "fixtures/plan.json")
    require((args.prior_evidence / "fixtures/plan.json").read_bytes() == (args.prior_evidence / "execution/plan.json").read_bytes(), "prior plan copies differ")
    require(args.cases.read_bytes() == (args.prior_evidence / "fixtures/cases.json").read_bytes(), "continuation cases changed")
    for name in ("provenance.json", "recovery-manifest.json"):
        require((args.cases.parent / name).read_bytes() == (args.prior_evidence / "fixtures" / name).read_bytes(), "continuation fixture metadata changed")
    cases = v1.read(args.cases)
    provenance = v1.validate_inputs(args, prior_plan, cases, check_package=check_package)
    prior = prior_accounting(args, v1, delegate, cases)
    reconciler = getattr(args, "continuation_reconciler", None) or Path(__file__).with_name("reconcile-continuation.py")
    require(reconciler.is_file() and not reconciler.is_symlink(), "continuation reconciler must be frozen before the plan")
    plan = copy.deepcopy(prior_plan)
    plan.update(schema="hugr-lean/model-utility-fixes-continuation/v1", executionRevision=REVISION,
        source=SOURCE, executorSha256=digest(Path(__file__).read_bytes()),
        priorPlanSha256=digest((args.prior_evidence / "fixtures/plan.json").read_bytes()),
        priorExecutorSha256=prior_plan["executorSha256"], priorReconcilerSha256=prior_plan["reconcilerSha256"],
        continuationReconcilerSha256=digest(reconciler.read_bytes()),
        maximumToolCallsPerGeneration=8, priorMaximumToolCallsPerGeneration=2,
        priorArchive=PRIOR_ARCHIVE, priorExecutionSha256=digest((args.prior_evidence / "execution/execution.json").read_bytes()),
        priorRuntimeSha256=digest((args.prior_evidence / "execution/runtime.json").read_bytes()),
        priorKnownUsage=prior["knownUsage"], priorRequestsAttempted=7, priorAttemptsWithUnknownUsage=0,
        priorElapsedSeconds=prior["overview"]["elapsedSeconds"], priorGenerationIds=prior["generationIds"],
        reusedTasks=prior["reusedTasks"], restartedTasks=prior["restartedTasks"], scheduledTasks=v1.schedule()[6:],
        maximumNewRequestsBySlots=180, maximumCombinedRequestsBySlots=187,
        candidateTarballSha256=provenance["packages"]["candidate"]["tarballSha256"],
        candidateDistributionSha256=provenance["packages"]["candidate"]["distributionSha256"],
        taskFunctionAllowedChanges=[{"before": old, "after": new} for old, new in TASK_CHANGES],
        continuationPolicy="Reuse six completed tasks; restart shell Lean r1 as a new v2 task with up to three generations; never continue its v1 conversation. Preserve all v1 requests, tokens and active elapsed time in the global budget. Report the interrupted 1947 tokens in both total campaign accounting and the separately labeled shell task history; do not describe that history as one identical-harness pair.",
        **task_function_proof(args.audit_root))
    require(len(plan["scheduledTasks"]) == 60, "continuation must select exactly 60 original slots")
    return {"plan": plan, "priorPlan": prior_plan, "cases": cases, "prior": prior, "v1": v1, "delegate": delegate}


def validate_continuation(args, check_package=False):
    bundle = build_continuation(args, check_package=check_package)
    actual = bundle["v1"].read(args.plan)
    exact = lambda value: json.dumps(value, sort_keys=True, ensure_ascii=False, allow_nan=False)
    require(exact(actual) == exact(bundle["plan"]), "continuation plan differs from frozen inputs, schedule or code")
    bundle["plan"] = actual
    return bundle


def run_task(case, arm, repetition, args, secret, state, plan):
    area = args.output / "tasks" / case["id"] / f"r{repetition}-{arm}"
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content":
        case["question"] + "\n\nBEGIN OBSERVATION\n" + case[arm] + "\nEND OBSERVATION"}]
    task = {"case": case["id"], "arm": arm, "repetition": repetition, "correct": False,
            "completeAccounting": True, "calls": [], "recalls": 0, "answerRetries": 0,
            "observationSha256": sha(case[arm]), "status": "running"}
    started = time.monotonic()
    try:
        for attempt in range(1, plan["maximumCallsPerTask"] + 1):
            body = {"model": MODEL, "stream": False, "temperature": 0,
                    "max_tokens": 4096,
                    "provider": {"only": ["meta"], "order": ["meta"], "allow_fallbacks": False,
                                 "max_price": {"prompt": 0, "completion": 0, "request": 0}},
                    "messages": messages}
            if case.get("recovery"):
                body["tools"] = [TOOL]
                body["tool_choice"] = "auto"
            call_area = area / f"call-{attempt}"
            data, receipt = request(call_area, body, secret, state, plan)
            task["calls"].append(receipt)
            choices = data.get("choices", [])
            if not isinstance(choices, list) or len(choices) != 1 or not isinstance(choices[0], dict):
                raise RuntimeError("choice_count_changed")
            choice = choices[0]
            message = choice.get("message", {})
            if not isinstance(message, dict) or message.get("role") != "assistant":
                raise RuntimeError("assistant_message_missing")
            messages.append(message)
            if message.get("tool_calls"):
                if not isinstance(message["tool_calls"], list) or len(message["tool_calls"]) > 8:
                    raise RuntimeError("tool_calls_exceed_eight_per_generation")
                for index, call in enumerate(message["tool_calls"]):
                    if (not isinstance(call, dict) or not isinstance(call.get("id"), str)
                            or not call["id"] or not isinstance(call.get("function"), dict)
                            or not isinstance(call["function"].get("arguments"), str)):
                        raise RuntimeError("invalid_tool_call_shape")
                    task["recalls"] += 1
                    tool_area = call_area / f"tool-{index}"
                    tool_area.mkdir()
                    messages.append(recover(case, call, args, tool_area))
                continue
            answer = message.get("content") or ""
            if not isinstance(answer, str):
                raise RuntimeError("invalid_answer_shape")
            (call_area / "answer.txt").write_text(answer)
            judged = grade(answer, case["expected"])
            save(call_area / "grade.json", judged)
            task["correct"] = judged["correct"] and choice.get("finish_reason") == "stop"
            if task["correct"]:
                task["status"] = "correct"
                break
            if attempt < plan["maximumCallsPerTask"]:
                task["answerRetries"] += 1
                messages.append({"role": "user", "content":
                    "Check your answer against the original task and available evidence. "
                    "Correct any mistake and return only the requested JSON object. "
                    "Recover omitted evidence if it is necessary. No answer key is supplied."})
        if not task["correct"]:
            task["status"] = "failed_at_declared_task_limit"
    except KeyboardInterrupt:
        task["status"] = "stopped_by_user_signal"
        task["completeAccounting"] = False
        raise
    except RuntimeError as error:
        task["status"] = str(error)
        task["completeAccounting"] = False
        raise
    except (ValueError, TypeError, KeyError, OSError) as error:
        task["status"] = "invalid_harness_or_provider_shape:" + type(error).__name__
        task["completeAccounting"] = False
        raise RuntimeError(task["status"]) from error
    finally:
        # Include known usage from an unsuccessful final request as well.
        task["calls"] = [json.loads(p.read_text()) for p in sorted(area.glob("call-*/receipt.json"))]
        if any(c.get("providerUsage") is None for c in task["calls"]):
            task["completeAccounting"] = False
        task["knownUsage"] = {key: sum(c["providerUsage"][key] for c in task["calls"]
            if c.get("providerUsage")) for key in ("input", "output", "total")}
        task["elapsedSeconds"] = time.monotonic() - started
        save(area / "task.json", task)
    return task


def execute(args, bundle):
    plan, cases, v1, delegate = (bundle[key] for key in ("plan", "cases", "v1", "delegate"))
    require(args.output is not None, "--output is required for execution")
    for source in (args.prior_evidence, args.cases.parent):
        require(args.output != source and source not in args.output.parents and args.output not in source.parents, "execution output must be separate from inputs")
    require(not args.output.exists() or not any(args.output.iterdir()), "fresh continuation execution required")
    args.output.mkdir(parents=True, exist_ok=True)
    save(args.output / "plan.json", plan)
    save(args.output / "runtime.json", {"packageDirectory": str(args.package), "casesDirectory": str(args.cases.parent),
        "executorSha256": plan["executorSha256"], "priorExecutorSha256": V1, "frozenHarnessSha256": v1.RUNNER,
        "sourceTaskFunctionSha256": plan["sourceTaskFunctionSha256"], "taskFunctionSha256": plan["taskFunctionSha256"],
        "maximumToolCallsPerGeneration": 8, "executionRevision": REVISION, "tool": TOOL})
    signal.signal(signal.SIGTERM, delegate.interrupted)
    started = time.monotonic()
    state = {"requests": plan["priorRequestsAttempted"], "knownTotalTokens": plan["priorKnownUsage"]["total"],
             "lastRequest": 0, "started": started - plan["priorElapsedSeconds"], "ids": set(plan["priorGenerationIds"])}
    result = {"status": "running", "harness": v1.HARNESS, "executionRevision": REVISION,
              "nativeActivationClaim": False, "model": v1.MODEL, "provider": "Meta", "casesSha256": plan["casesSha256"],
              "source": SOURCE, "executorSource": os.environ.get("GITHUB_SHA"), "run": os.environ.get("GITHUB_RUN_ID"),
              "clientHTTPRetries": 0, "priorArchive": PRIOR_ARCHIVE,
              "priorRequestsAttempted": plan["priorRequestsAttempted"], "priorKnownUsage": plan["priorKnownUsage"],
              "reusedTasks": plan["reusedTasks"], "restartedTasks": plan["restartedTasks"]}
    indexed = {case["id"]: case for case in cases}
    try:
        secret = os.environ.get("OPENROUTER_API_KEY", "")
        if not secret:
            raise RuntimeError("LEAN_OPENROUTER_NATIVE_TEST_KEY_unavailable")
        for slot in plan["scheduledTasks"]:
            task = run_task(indexed[slot["case"]], slot["arm"], slot["repetition"], args, secret, state, plan)
            print(json.dumps({key: task[key] for key in ("case", "arm", "repetition", "status", "knownUsage", "recalls", "answerRetries")}), flush=True)
            save(args.output / "execution.json", result)
        result["status"] = "completed"
    except KeyboardInterrupt:
        result["status"] = "stopped_by_user_signal"
    except (RuntimeError, AssertionError) as error:
        result.update(status="blocked", reason=str(error))
    finally:
        tasks = [v1.read(path) for path in sorted(args.output.glob("tasks/*/*/task.json"))]
        receipts = [v1.read(path) for path in args.output.glob("tasks/*/*/call-*/receipt.json")]
        result["tasks"] = [{key: task[key] for key in ("case", "arm", "repetition", "status", "correct", "completeAccounting", "knownUsage", "recalls", "answerRetries")} for task in tasks]
        attempted = {(task["case"], task["arm"], task["repetition"]) for task in tasks if task["calls"]}
        result["unexecutedTasks"] = [slot for slot in plan["scheduledTasks"] if (slot["case"], slot["arm"], slot["repetition"]) not in attempted]
        known = {key: sum(receipt["providerUsage"][key] for receipt in receipts if receipt.get("providerUsage")) for key in ("input", "output", "total")}
        result.update(knownUsage=known, knownTotalTokens=known["total"], requestsAttempted=state["requests"] - plan["priorRequestsAttempted"],
                      attemptsWithUnknownUsage=sum(receipt.get("providerUsage") is None for receipt in receipts),
                      elapsedSeconds=time.monotonic() - started)
        result.update(globalKnownUsage={key: plan["priorKnownUsage"][key] + known[key] for key in known},
                      globalRequestsAttempted=state["requests"], globalKnownTotalTokens=state["knownTotalTokens"],
                      globalAttemptsWithUnknownUsage=plan["priorAttemptsWithUnknownUsage"] + result["attemptsWithUnknownUsage"],
                      globalElapsedSeconds=plan["priorElapsedSeconds"] + result["elapsedSeconds"])
        save(args.output / "execution.json", result)
        print(json.dumps({key: value for key, value in result.items() if key not in ("tasks", "reusedTasks", "restartedTasks")}), flush=True)
    return 0 if result["status"] == "completed" else 2


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("audit-root", "prior-archive", "prior-evidence", "cases", "plan", "package"):
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--continuation-reconciler", type=Path)
    parser.add_argument("--freeze-plan", action="store_true")
    args = parser.parse_args()
    for name, value in vars(args).items():
        if isinstance(value, Path):
            setattr(args, name, value.resolve())
    if args.freeze_plan:
        require(not args.plan.exists(), "a frozen continuation plan cannot be overwritten")
        bundle = build_continuation(args, check_package=True)
        bundle["v1"].save(args.plan, bundle["plan"])
        print(json.dumps({"status": "frozen-no-inference", "scheduledTasks": 60, "reusedTasks": 6,
                          "priorKnownUsage": bundle["plan"]["priorKnownUsage"], "planSha256": digest(args.plan.read_bytes())}))
        return 0
    return execute(args, validate_continuation(args, check_package=True))


if __name__ == "__main__":
    raise SystemExit(main())
