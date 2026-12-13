#!/usr/bin/env python3
"""One frozen TAP A/B/C collection; first-final stopping and optional raw recall.

MIT adaptation of scripts/model-utility-residual/run.py at
20f1208968cfc09f96b6bf7db2b072ff1b1cf26d. Changes: one case/three arms,
27 requests, frozen installed archives and an unchanged candidate. Original
transport functions remain byte-identical; no answer feedback or retries.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
POLICY = json.loads((HERE / "policy.json").read_text())
AUDIT = POLICY["transportSource"]
TRANSPORT = POLICY["transportSha256"]
MODEL, CONFIG, TOOL = (POLICY[k] for k in ("model", "config", "tool"))
ARMS = POLICY["arms"]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data if isinstance(data, bytes) else data.encode()).hexdigest()


def unique(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "duplicate JSON key")
        result[key] = value
    return result


def decode(text):
    return json.loads(text, object_pairs_hook=unique,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError("nonfinite JSON")))


def read(path):
    return decode(path.read_bytes())


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n")


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def schedule(ids):
    require(ids == ["tap-mixed-triage"], "only the frozen TAP case is allowed")
    return [{"case": ids[0], "arm": arm, "repetition": rep + 1}
            for rep in range(3) for arm in ARMS[rep:] + ARMS[:rep]]


def distribution(package):
    root = package / "dist"
    paths = list(root.rglob("*"))
    require(paths and not any(p.is_symlink() for p in paths), "missing/symlinked distribution")
    files = [{"path": p.relative_to(root).as_posix(), "bytes": p.stat().st_size, "sha256": sha(p.read_bytes())}
             for p in paths if p.is_file()]
    return sorted(files, key=lambda row: row["path"])


def recovery_directory(case, args):
    name = case["recovery"]["directory"]
    require(isinstance(name, str) and re.fullmatch(r"recovery/[A-Za-z0-9._/-]+", name)
            and all(p not in ("", ".", "..") for p in name.split("/")), "invalid recovery directory")
    directory = (args.cases.parent / name).resolve()
    require(directory.is_relative_to(args.cases.parent.resolve()), "recovery escapes prepared data")
    return directory


def validate_inputs(args, cases, plan):
    require(plan.get("schema") == "hugr-lean/tap-token-economics-plan/v1", "plan schema differs")
    for key, expected in POLICY.items():
        if key != "schema":
            require(plan.get(key) == expected, "policy differs: " + key)
    require(re.fullmatch(r"[a-f0-9]{40}", plan.get("candidateSource", "")), "candidate source missing")
    require(re.fullmatch(r"[a-f0-9]{40}", plan.get("executorSource", "")), "executor source missing")
    require(isinstance(cases, list) and len(cases) == 1, "exactly one case required")
    require([c.get("id") for c in cases] == POLICY["caseIds"], "case identities/order differ")
    require(plan.get("casesSha256") == sha(args.cases.read_bytes()), "frozen cases changed")
    require(plan.get("executorSha256") == sha(Path(__file__).read_bytes()), "frozen executor changed")
    require(plan.get("transportSha256") == TRANSPORT == sha(args.transport.read_bytes()), "transport changed")
    require(plan.get("systemSha256") == sha(POLICY["system"]), "system prompt differs")
    require(plan.get("scheduledTasks") == schedule(POLICY["caseIds"]), "schedule differs")
    frozen_path = args.cases.parent / "freeze.json"
    require(plan.get("freezeSha256") == sha(frozen_path.read_bytes()), "frozen specification changed")
    frozen = read(frozen_path)
    require(frozen.get("policy") == POLICY and frozen.get("candidateSource") == plan["candidateSource"], "freeze policy/source differs")
    for item in frozen["harnessFiles"]:
        relative = Path(item["path"])
        require(not relative.is_absolute() and ".." not in relative.parts, "unsafe harness path")
        source = HERE / relative
        require(source.stat().st_size == item["bytes"] and sha(source.read_bytes()) == item["sha256"], "frozen harness differs")
    for arm in ("published", "candidate"):
        package = getattr(args, arm)
        expected = frozen["packages"][arm]
        require(plan["packages"][arm] == expected, "package pin differs")
        require(sha((package / "package.json").read_bytes()) == expected["manifestSha256"], "installed manifest differs")
        require(sha(compact(distribution(package))) == expected["distributionSha256"], "installed distribution differs")
        archive = getattr(args, arm + "_archive")
        require(sha(archive.read_bytes()) == expected["archiveSha256"], "installed archive pin differs")
    require(plan.get("provenanceSha256") == sha((args.cases.parent / "provenance.json").read_bytes()), "provenance changed")
    templates_path = args.cases.parent / "request-templates.json"
    require(plan.get("requestTemplatesSha256") == sha(templates_path.read_bytes()), "request templates changed")
    templates = read(templates_path)
    for case in cases:
        require(all(isinstance(case.get(k), str) and case[k] for k in ("context", "question", *ARMS)), "missing observation")
        require(case["original"] == case["candidate"] and sha(case["original"]) == POLICY["rawSha256"], "identity control differs")
        require(case["presentation"]["candidate"]["status"] == "unchanged" and not case["presentation"]["candidate"]["productReceipt"], "invented candidate receipt")
        recovery = case["recovery"]
        require(re.fullmatch(r"[a-f0-9]{32}", recovery.get("rawId", "")), "invalid raw ID")
        require(recovery.get("original") == case["original"], "declared original differs")
        record = read(recovery_directory(case, args) / (recovery["rawId"] + ".json"))
        require(record.get("id") == recovery["rawId"] and record.get("text") == case["original"], "stored original differs")
        expires = min(record["expiresAt"], record["createdAt"] + 7 * 86400000)
        require(expires > time.time() * 1000 + (POLICY["maximumSeconds"] + 120) * 1000, "raw expires before collection ends")
        for arm in ARMS:
            request = {**CONFIG, "messages": [{"role": "system", "content": POLICY["system"]},
                       {"role": "user", "content": compose_message(case, arm)}], "tools": [TOOL], "tool_choice": "auto"}
            require(request == templates[arm], "first request differs from frozen template")
        require(templates["original"] == templates["candidate"], "identity-arm request differs")
    return plan


def load_transport(path):
    require(sha(path.read_bytes()) == TRANSPORT, "immutable #248 transport mismatch")
    spec = importlib.util.spec_from_file_location("tap_pinned_transport_248", path)
    module = importlib.util.module_from_spec(spec)
    previous = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = previous
    require(module.MODEL == MODEL, "transport model differs")
    return module


def compose_message(case, arm):
    # expected/rubric never enter messages. Both arms have the same task/access.
    access = ("\n\nOriginal available: hugr-lean recall " + case["recovery"]["rawId"]
              + ". Inspection is optional; full, range and literal search are available.") if case.get("recovery") else ""
    return case["context"] + "\n\n" + case["question"] + access + "\n\nBEGIN OBSERVATION\n" + case[arm] + "\nEND OBSERVATION"


def recall(case, call, args, area, state, arm):
    stdout, stderr = b"", b""
    content = "Recovery unavailable: use this observation's receipt and valid full/range/literal-search options."
    receipt = {"executed": False, "error": "invalid_or_unavailable_recall"}
    try:
        params = decode(call["function"]["arguments"])
        require(isinstance(params, dict) and call["function"]["name"] == "recall"
                and params.get("id") == case["recovery"]["rawId"]
                and not set(params) - {"id", "lines", "find"}
                and not ("lines" in params and "find" in params), "invalid recall parameters")
        if "lines" in params:
            value = params["lines"]
            require(isinstance(value, str) and re.fullmatch(r"[1-9][0-9]*-[1-9][0-9]*", value)
                    and int(value.split("-")[0]) <= int(value.split("-")[1]), "invalid line range")
        if "find" in params:
            value = params["find"]
            require(isinstance(value, str) and 1 <= len(value.encode()) <= 256
                    and not any(c in value for c in "\r\n\0"), "invalid literal search")
        require(time.monotonic() - state["started"] + 15 < POLICY["maximumSeconds"], "recall deadline")
        command = ["node", str(getattr(args, POLICY["recallPackageByArm"][arm]) / "dist/cli/index.js"), "recall", params["id"],
                   "--directory", str(recovery_directory(case, args))]
        for option in ("lines", "find"):
            if option in params:
                command += ["--" + option, params[option]]
        env = dict(os.environ)
        for key in ("OPENROUTER_API_KEY", "LEAN_OPENROUTER_NATIVE_TEST_KEY"):
            env.pop(key, None)
        receipt = {"executed": True, "command": command, "lines": params.get("lines"), "find": params.get("find")}
        started = time.monotonic()
        try:
            done = subprocess.run(command, capture_output=True, timeout=15, env=env)
            stdout, stderr = done.stdout, done.stderr
            receipt.update(exitCode=done.returncode, elapsedSeconds=time.monotonic() - started)
            content = stdout.decode("utf-8", errors="strict") if done.returncode == 0 else "Recovery unavailable: " + stderr.decode("utf-8", errors="replace")
        except subprocess.TimeoutExpired as error:
            stdout, stderr = error.stdout or b"", error.stderr or b""
            receipt.update(exitCode=None, errorType="TimeoutExpired", elapsedSeconds=time.monotonic() - started)
            content = "Recovery unavailable: installed CLI timed out."
    except (ValueError, TypeError, KeyError, OSError, UnicodeError) as error:
        receipt["errorType"] = type(error).__name__
    (area / "stdout.bin").write_bytes(stdout)
    (area / "stderr.bin").write_bytes(stderr)
    (area / "tool-result.txt").write_text(content)
    receipt.update(stdoutSha256=sha(stdout), stderrSha256=sha(stderr), bytes=len(stdout), stderrBytes=len(stderr))
    save(area / "tool-receipt.json", receipt)
    return {"role": "tool", "tool_call_id": call["id"], "content": content}


def run_task(case, slot, args, secret, state, plan, provider):
    started = time.monotonic()
    area = args.output / "tasks" / case["id"] / f'r{slot["repetition"]}-{slot["arm"]}'
    area.mkdir(parents=True, exist_ok=False)
    messages = [{"role": "system", "content": plan["system"]},
                {"role": "user", "content": compose_message(case, slot["arm"])}]
    task = {**slot, "status": "running", "semanticGrade": "pending_offline_blind", "answerRetries": 0,
            "requestedRecalls": 0, "recalls": 0, "completeAccounting": True,
            "finalTextPresent": False, "observationSha256": sha(case[slot["arm"]])}
    seen_tools = set()
    try:
        for number in range(1, 4):
            body = {**CONFIG, "messages": messages}
            if case.get("recovery"):
                body.update(tools=[TOOL], tool_choice="auto")
            elapsed = time.monotonic() - state["started"]
            wait = max(0, 3.1 - (time.monotonic() - state["lastRequest"]))
            require(elapsed + wait + 90 <= plan["maximumSeconds"], "campaign deadline reserve")
            # Reserve request UTF-8 bytes, capped completion and framing before
            # the transport's exact cumulative provider-accounting check.
            reserve = len(compact(body).encode()) + CONFIG["max_tokens"] + 1024
            require(state["knownTotalTokens"] + reserve <= plan["maximumKnownTokens"], "token budget reserve")
            directory = area / f"call-{number}"
            try:
                response, _ = provider.request(directory, body, secret, state, plan)
            finally:
                if directory.exists():
                    save(directory / "request-window.json", {
                        "startOffsetSeconds": state["lastRequest"] - state["started"],
                        "finishOffsetSeconds": time.monotonic() - state["started"],
                        "clock": "monotonic-campaign-relative"})
            usage = provider.usage_of(response)
            require(usage is not None and not usage["invalidSubcounts"], "invalid provider usage")
            choices = response.get("choices")
            require(isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict), "invalid choices")
            choice = choices[0]
            message = choice.get("message")
            require(isinstance(message, dict) and message.get("role") == "assistant", "invalid assistant message")
            tools = message.get("tool_calls")
            tools = [] if tools is None else tools
            require(isinstance(tools, list), "invalid tool calls")
            messages.append(message)
            if tools:
                require(case.get("recovery") and choice.get("finish_reason") == "tool_calls", "undeclared tool generation")
                task["requestedRecalls"] += len(tools)
                if len(tools) > plan["maximumToolCallsPerGeneration"]:
                    task["status"] = "task_limit_fanout"
                    break
                for call in tools:
                    require(isinstance(call, dict) and isinstance(call.get("id"), str) and call["id"]
                            and call["id"] not in seen_tools and isinstance(call.get("function"), dict)
                            and isinstance(call["function"].get("arguments"), str), "invalid tool identity")
                    seen_tools.add(call["id"])
                for index, call in enumerate(tools):
                    tool_area = directory / f"tool-{index}"
                    tool_area.mkdir()
                    messages.append(recall(case, call, args, tool_area, state, slot["arm"]))
                    task["recalls"] += 1
                continue
            answer = message.get("content")
            answer = "" if answer is None else answer
            finish = choice.get("finish_reason")
            require(isinstance(answer, str) and finish in ("stop", "length"), "invalid final answer")
            (directory / "answer.txt").write_text(answer)
            task.update(status="answer_truncated" if finish == "length" else "answered" if answer.strip() else "empty_final",
                        answerPath=f"call-{number}/answer.txt", answerSha256=sha(answer),
                        finishReason=finish, finalTextPresent=bool(answer.strip()))
            break  # No grade, answer-key feedback or quality retry exists here.
        else:
            task["status"] = "task_limit_no_final"
    except KeyboardInterrupt:
        task.update(status="stopped_by_user_signal", completeAccounting=False)
        raise
    except (RuntimeError, ValueError, TypeError, KeyError, OSError) as error:
        task.update(status="blocked", reason=str(error))
        raise RuntimeError(str(error)) from error
    finally:
        calls = [read(p) for p in sorted(area.glob("call-*/receipt.json"))]
        task["calls"] = calls
        if any(c.get("providerUsage") is None for c in calls):
            task["completeAccounting"] = False
        task["knownUsage"] = {k: sum(c["providerUsage"][k] for c in calls if c.get("providerUsage"))
                              for k in ("input", "output", "total")}
        task["elapsedSeconds"] = time.monotonic() - started
        save(area / "task.json", task)
    return task


def execute(args, cases, plan, provider):
    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("GITHUB_RUN_ATTEMPT") == "1", "live collection requires authorized CI attempt 1")
    root = Path(__file__).resolve().parents[2]
    head = subprocess.check_output(["git", "-C", str(root), "rev-parse", "HEAD"], text=True).strip()
    require(head == plan["executorSource"], "executor checkout changed after freezing")
    committed = subprocess.check_output(["git", "-C", str(root), "show", head + ":scripts/tap-token-economics/run.py"])
    require(sha(committed) == plan["executorSha256"], "executor is not the committed source")
    require(not args.output.exists() or not any(args.output.iterdir()), "fresh execution directory required")
    args.output.mkdir(parents=True, exist_ok=True)
    save(args.output / "plan.json", plan)
    save(args.output / "runtime.json", {"candidateSource": plan["candidateSource"], "executorSource": head,
        "transportSource": AUDIT, "transportSha256": TRANSPORT, "casesSha256": plan["casesSha256"],
        "executorSha256": plan["executorSha256"], "answerFeedback": False, "firstFinalStopping": True,
        "semanticGrading": "offline_blind_after_collection", "tool": TOOL, "config": CONFIG})
    state = {"requests": 0, "knownTotalTokens": 0, "lastRequest": 0, "started": time.monotonic(), "ids": set()}
    result = {"status": "running", "model": MODEL, "provider": "Meta", "candidateSource": plan["candidateSource"],
              "executorSource": head, "clientHTTPRetries": 0, "run": os.environ.get("GITHUB_RUN_ID")}
    indexed = {case["id"]: case for case in cases}
    def interrupted(*_):
        raise KeyboardInterrupt("user-requested interruption")
    signal.signal(signal.SIGTERM, interrupted)
    try:
        secret = os.environ.get("OPENROUTER_API_KEY", "")
        require(bool(secret), "LEAN_OPENROUTER_NATIVE_TEST_KEY_unavailable")
        for index, slot in enumerate(plan["scheduledTasks"]):
            task = run_task(indexed[slot["case"]], slot, args, secret, state, plan, provider)
            print(json.dumps({"completedTasks": index + 1, "taskStatus": task["status"]}), flush=True)
        result["status"] = "completed"
    except KeyboardInterrupt:
        result["status"] = "stopped_by_user_signal"
    except (RuntimeError, ValueError, OSError) as error:
        result.update(status="blocked", reason=str(error))
    finally:
        tasks = [read(p) for p in sorted(args.output.glob("tasks/*/*/task.json"))]
        receipts = [read(p) for p in args.output.glob("tasks/*/*/call-*/receipt.json")]
        attempted = {(t["case"], t["arm"], t["repetition"]) for t in tasks if t["calls"]}
        result.update(tasks=tasks, unexecutedTasks=[s for s in plan["scheduledTasks"]
            if (s["case"], s["arm"], s["repetition"]) not in attempted], requestsAttempted=state["requests"],
            attemptsWithUnknownUsage=sum(c.get("providerUsage") is None for c in receipts),
            knownUsage={k: sum(c["providerUsage"][k] for c in receipts if c.get("providerUsage"))
                        for k in ("input", "output", "total")}, elapsedSeconds=time.monotonic() - state["started"])
        save(args.output / "execution.json", result)
    return 0 if result["status"] == "completed" else 2


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("cases", "plan", "published", "candidate", "published-archive", "candidate-archive", "transport"):
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--check-only", action="store_true")
    args = parser.parse_args()
    for key, value in vars(args).items():
        if isinstance(value, Path):
            setattr(args, key, value.resolve())
    cases = read(args.cases)
    plan = validate_inputs(args, cases, read(args.plan))
    if args.check_only:
        print(json.dumps({"status": "verified-no-inference", "tasks": 9, "modelCalls": 0,
                          "casesSha256": plan["casesSha256"]}))
        return 0
    require(args.output is not None, "--output is required for collection")
    return execute(args, cases, plan, load_transport(args.transport))


if __name__ == "__main__":
    raise SystemExit(main())
