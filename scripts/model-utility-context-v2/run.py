#!/usr/bin/env python3
"""Context v2: MIT context/run.py at ddf5a0a, with build identity and nine-case schedule.
Provider requests, first-final stopping, recovery and accounting policy are unchanged.
"""
import argparse
import hashlib
import importlib.util
import os
from pathlib import Path
import re
import signal
import stat
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
REUSED = {"scripts/model-utility-fixes/run.py": "9f68aa96f4b885e0169e964c9f89eba6b65191def27754712c74e95e45fb9380",
          "scripts/model-utility-fixes/reconcile.py": "525e9dd5580853c42033ad9bce2c0635c241860bc44d48f8dd572682d9b096ab"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    previous = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = previous
    return module


for relative, digest in REUSED.items():
    require(hashlib.sha256((ROOT / relative).read_bytes()).hexdigest() == digest, "reused module changed: " + relative)
legacy = load(ROOT / "scripts/model-utility-fixes/run.py", "context_pinned_recovery")
sha, read, save, decode = legacy.sha, legacy.read, legacy.save, legacy.decode
IDS = [case["id"] for case in read(Path(__file__).with_name("catalog.json"))["cases"]]
HARNESS = "frozen-observation-context-v2"
PROMPT_FORMAT = "context-recovery-shared-v1"
SETTINGS = {"schema": "hugr-lean/model-utility-context-plan/v2", "harness": HARNESS,
            "auditSource": legacy.AUDIT, "model": legacy.MODEL, "provider": "Meta",
            "inferenceConfigVersion": legacy.PROFILE, "nativeActivationClaim": False, "promptFormat": PROMPT_FORMAT,
            "repetitions": 3, "maximumCallsPerTask": 6, "maximumToolCallsPerGeneration": 8,
            "maximumRequests": 324, "maximumKnownTokens": 650000, "maximumSeconds": 3600,
            "minimumRequestSpacingSeconds": 3.1, "requestTimeoutSeconds": 90, "maximumInFlight": 1,
            "clientHTTPRetries": 0, "temperature": 0, "maximumOutputTokens": 4096, "frozenHarnessSha256": legacy.RUNNER}
CONFIG = {"model": legacy.MODEL, "stream": False, "temperature": 0, "max_tokens": 4096,
          "provider": {"only": ["meta"], "order": ["meta"], "allow_fallbacks": False,
                       "max_price": {"prompt": 0, "completion": 0, "request": 0}}}
TERMINAL = {"answered", "answer_truncated", "task_limit_no_final", "task_limit_fanout"}


def schedule():
    result = []
    for repetition in range(1, 4):
        offset = (repetition - 1) * 7 % len(IDS)
        for cid in IDS[offset:] + IDS[:offset]:
            for arm in (("native", "lean") if (IDS.index(cid) + repetition) % 2 else ("lean", "native")):
                result.append({"case": cid, "arm": arm, "repetition": repetition})
    return result


def compose_message(case, arm):
    access = ("\n\nRecovery available for this observation: hugr-lean recall " + case["recovery"]["rawId"]) if case.get("recovery") else ""
    return case["context"] + "\n\n" + case["question"] + access + "\n\nBEGIN OBSERVATION\n" + case[arm] + "\nEND OBSERVATION"


def request_body(case, messages):
    body = {**CONFIG, "messages": messages}
    if case.get("recovery"):
        body.update(tools=[legacy.TOOL], tool_choice="auto")
    return body


def compact(value):
    return legacy.json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def validate_inputs(args, plan, cases, check_package=True):
    for key, expected in SETTINGS.items():
        require(type(plan.get(key)) is type(expected) and plan[key] == expected, "frozen setting differs: " + key)
    require(not {"reasoning", "seed"}.intersection(plan), "inference defaults changed")
    require(plan.get("caseIds") == IDS and plan.get("cases") == 9 and plan.get("scheduledTasks") == schedule(), "case schedule differs")
    require(plan.get("reusedModules") == REUSED, "reused module manifest differs")
    require(isinstance(plan.get("executorSource"), str) and re.fullmatch(r"[a-f0-9]{40}", plan["executorSource"]), "executor source missing")
    product = plan["executorSource"]
    require(plan.get("source") == plan.get("productSource") == product, "product and executor source differ")
    folder = args.cases.parent
    for path, field in ((args.cases, "casesSha256"), (folder / "provenance.json", "provenanceSha256"),
                        (folder / "catalog.json", "catalogSha256"), (folder / "recovery-manifest.json", "recoveryManifestSha256"),
                        (Path(__file__), "executorSha256"), (Path(__file__).with_name("prepare.mjs"), "preparerSha256"),
                        (Path(__file__).with_name("reconcile.py"), "reconcilerSha256"), (Path(__file__).with_name("test_context.py"), "harnessTestsSha256")):
        require(sha(path.read_bytes()) == plan.get(field), "frozen digest differs: " + field)
    catalog = read(folder / "catalog.json")
    require((folder / "catalog.json").read_bytes() == (Path(__file__).with_name("catalog.json")).read_bytes(), "catalog differs from versioned source")
    require(plan["system"] == catalog["system"] and sha(plan["system"]) == plan["systemSha256"], "system prompt differs")
    require([case["id"] for case in cases] == IDS and [case["id"] for case in catalog["cases"]] == IDS, "case selection differs")
    provenance = read(folder / "provenance.json")
    require(provenance["productSource"] == product and provenance["executorSource"] == plan["executorSource"]
            and provenance["auditSource"] == legacy.AUDIT, "source provenance differs")
    for case, frozen in zip(cases, catalog["cases"]):
        require(all(case.get(key) == frozen.get(key) for key in ("id", "context", "question", "rubric")), "case task/rubric differs: " + case["id"])
        require("expected" not in case and all(isinstance(case.get(k), str) for k in ("context", "question", "native", "lean")), "unexpected exact oracle or missing text")
        metadata = case["metadata"]
        require(metadata["productSource"] == product and metadata["executorSource"] == plan["executorSource"]
                and metadata["nativeActivationObserved"] is False and metadata["mode"] == "controlled-contextual-replay",
                "case attribution differs")
        require(metadata["source"] == frozen["source"] and metadata["presentation"] == frozen["presentation"], "source selection differs")
        for field in ("native", "lean", "context", "question"):
            require(sha(case[field]) == metadata[field + "Sha256"], "fixture digest differs: " + case["id"] + "/" + field)
        require(sha(compact(case["rubric"])) == metadata["rubricSha256"], "rubric digest differs")
        require(len(case["native"].encode()) == metadata["inputBytes"] and len(case["lean"].encode()) == metadata["outputBytes"], "observation byte count differs")
        require(metadata["nativeAndLeanIdentical"] is (case["native"] == case["lean"]), "identity result differs")
        replay, = [row for row in provenance["replay"] if row["case"] == case["id"]]
        require(all(metadata.get(k) == v for k, v in replay.items()), "replay provenance differs")
    package = provenance["packages"]["candidate"]
    require(package["kind"] == "exact-source-build" and package["source"] == product
            and package["tarballSha256"] == plan["candidateTarballSha256"] and package["distributionSha256"] == plan["candidateDistributionSha256"], "frozen product identity differs")
    require(sha(compact(package["files"])) == plan["candidateDistributionSha256"], "distribution manifest differs")
    require(sha((folder.parent / "packages/candidate/hugr-lean-0.8.0.tgz").read_bytes()) == plan["candidateTarballSha256"], "retained product tarball differs")
    if check_package:
        require(args.package is not None, "installed package required")
        actual = [{"path": str(p.relative_to(args.package)), "sha256": sha(p.read_bytes())}
                  for p in sorted((args.package / "dist").rglob("*")) if p.is_file()]
        require(sorted(actual, key=lambda v: v["path"]) == sorted(package["files"], key=lambda v: v["path"]), "installed distribution differs")
        require(sha((args.package / "package.json").read_bytes()) == package["packageManifestSha256"], "installed manifest differs")
        if plan["executorSource"] != "0" * 40:
            head = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
            require(head == plan["executorSource"], "executing checkout differs from executorSource")
    recoverable = {case["id"]: case for case in cases if case.get("recovery")}
    records = read(folder / "recovery-manifest.json")
    require(len(records) == len(recoverable) and {row["case"] for row in records} == set(recoverable), "raw manifest selection differs")
    for entry in records:
        require(re.fullmatch(r"recovery/summarize-context/[a-f0-9]{32}\.json", entry["path"]) is not None, "raw path differs")
        path, case = folder / entry["path"], recoverable[entry["case"]]
        raw = read(path)
        require(sha(path.read_bytes()) == entry["recordSha256"] and sha(raw["text"]) == entry["textSha256"], "raw digest differs")
        require(raw["id"] == entry["rawId"] == case["recovery"]["rawId"] and raw["text"] == case["native"] == case["recovery"]["original"], "raw original differs")
        require(entry["directory"] == case["recovery"]["directory"] == "recovery/summarize-context"
                and entry["createdAt"] == raw["createdAt"] and entry["expiresAt"] == raw["expiresAt"]
                and entry["genuineRawStorePut"] is True, "raw retention provenance differs")
        preflight = folder / "preflight-recalls" / raw["id"]
        require(read(preflight / "receipt.json") == {k: v for k, v in entry.items() if k != "case"}, "full recall receipt differs")
        require(entry["exitCode"] == 0 and (preflight / "stdout.bin").read_bytes() == case["native"].encode()
                and not (preflight / "stderr.bin").read_bytes(), "full recall differs from original")
        require(entry["stdoutSha256"] == sha(case["native"]) and entry["stderrSha256"] == sha(b"")
                and entry["bytes"] == len(case["native"].encode()), "preflight stream hashes differ")
        if check_package:
            require(os.name != "posix" or (stat.S_IMODE(path.stat().st_mode) == 0o600 and stat.S_IMODE(path.parent.stat().st_mode) == 0o700), "raw modes differ")
            require(min(raw["expiresAt"], raw["createdAt"] + 7 * 86400000) > time.time() * 1000 + (plan["maximumSeconds"] + 120) * 1000, "raw record expires before collection ends")
    return provenance


def runtime(plan, args):
    return {"source": plan["productSource"], "executorSource": plan["executorSource"], "executorSha256": plan["executorSha256"],
            "casesSha256": plan["casesSha256"], "systemSha256": plan["systemSha256"], "promptFormat": PROMPT_FORMAT,
            "frozenHarnessSha256": legacy.RUNNER, "reusedModules": REUSED, "tool": legacy.TOOL,
            "packageDirectory": str(args.package), "casesDirectory": str(args.cases.parent),
            "semanticGrading": "offline_blind_after_collection", "answerFeedback": False}


def run_task(case, arm, repetition, args, secret, state, plan, provider):
    area = args.output / "tasks" / case["id"] / f"r{repetition}-{arm}"
    area.mkdir(parents=True, exist_ok=False)
    messages = [{"role": "system", "content": plan["system"]}, {"role": "user", "content": compose_message(case, arm)}]
    task = {"case": case["id"], "arm": arm, "repetition": repetition, "status": "running",
            "outcome": "pending", "semanticGrade": "pending_offline", "answerRetries": 0,
            "requestedRecalls": 0, "recalls": 0, "observationSha256": sha(case[arm]), "completeAccounting": True}
    tool_ids = set()
    try:
        for number in range(1, plan["maximumCallsPerTask"] + 1):
            directory = area / f"call-{number}"
            response, _ = provider.request(directory, request_body(case, messages), secret, state, plan)
            usage = provider.usage_of(response)
            require(usage is not None and not usage["invalidSubcounts"], "invalid provider usage subsets")
            choices = response.get("choices")
            require(isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict), "invalid choice shape")
            choice = choices[0]; message = choice.get("message")
            require(isinstance(message, dict) and message.get("role") == "assistant", "invalid assistant message")
            tools = message.get("tool_calls")
            tools = [] if tools is None else tools
            require(isinstance(tools, list), "invalid tool call shape")
            messages.append(message)
            if tools:
                require(case.get("recovery"), "undeclared tool generation")
                require(choice.get("finish_reason") == "tool_calls", "tool finish reason differs")
                task["requestedRecalls"] += len(tools)
                if len(tools) > plan["maximumToolCallsPerGeneration"]:
                    task.update(status="task_limit_fanout", outcome="task_budget"); break
                for call in tools:
                    require(isinstance(call, dict) and isinstance(call.get("id"), str) and call["id"]
                            and call["id"] not in tool_ids and isinstance(call.get("function"), dict)
                            and isinstance(call["function"].get("name"), str) and isinstance(call["function"].get("arguments"), str),
                            "invalid or duplicate tool call identity")
                    tool_ids.add(call["id"])
                for index, call in enumerate(tools):
                    tool_area = directory / f"tool-{index}"; tool_area.mkdir()
                    messages.append(legacy.recover(case, call, args, tool_area)); task["recalls"] += 1
                continue
            answer, finish = message.get("content"), choice.get("finish_reason")
            answer = "" if answer is None else answer
            require(isinstance(answer, str) and finish in ("stop", "length"), "invalid final answer protocol")
            (directory / "answer.txt").write_text(answer)
            task.update(status="answered" if finish == "stop" else "answer_truncated",
                        outcome="pending_semantic_review" if finish == "stop" else "task_budget",
                        answerPath=f"call-{number}/answer.txt", answerSha256=sha(answer), finishReason=finish)
            break
        else:
            task.update(status="task_limit_no_final", outcome="task_budget")
    except KeyboardInterrupt:
        task.update(status="stopped_by_user_signal", outcome="interrupted", completeAccounting=False)
        raise
    except (RuntimeError, ValueError, TypeError, KeyError, OSError) as error:
        task.update(status="blocked", outcome="infrastructure", reason=str(error), completeAccounting=False)
        raise RuntimeError(str(error)) from error
    finally:
        receipts = [read(p) for p in sorted(area.glob("call-*/receipt.json"))]
        task["calls"] = receipts
        task["knownUsage"] = {key: sum(row["providerUsage"][key] for row in receipts if row.get("providerUsage")) for key in ("input", "output", "total")}
        if any(row.get("providerUsage") is None for row in receipts):
            task["completeAccounting"] = False
        save(area / "task.json", task)
    return task


def execute(args, cases, plan, provider):
    require(plan["executorSource"] != "0" * 40 and not plan.get("pendingScripts"), "local preparation cannot invoke the provider")
    require(not args.output.exists() or not any(args.output.iterdir()), "fresh execution directory required")
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "plan.json").write_bytes(args.plan.read_bytes())
    save(args.output / "runtime.json", runtime(plan, args))
    state = {"requests": 0, "knownTotalTokens": 0, "lastRequest": 0, "started": time.monotonic(), "ids": set()}
    result = {"status": "running", "source": plan["productSource"], "executorSource": plan["executorSource"], "model": legacy.MODEL,
              "provider": "Meta", "casesSha256": plan["casesSha256"], "run": os.environ.get("GITHUB_RUN_ID"), "clientHTTPRetries": 0}
    def interrupted(*_):
        raise KeyboardInterrupt("collection interrupted")
    signal.signal(signal.SIGTERM, interrupted)
    indexed = {case["id"]: case for case in cases}
    try:
        secret = os.environ.get("OPENROUTER_API_KEY", "")
        if not secret:
            raise RuntimeError("LEAN_OPENROUTER_NATIVE_TEST_KEY_unavailable")
        for index, slot in enumerate(plan["scheduledTasks"]):
            task = run_task(indexed[slot["case"]], slot["arm"], slot["repetition"], args, secret, state, plan, provider)
            print(legacy.json.dumps({"completedTasks": index + 1, "taskStatus": task["status"]}), flush=True)
            save(args.output / "execution.json", result)
        result["status"] = "completed"
    except KeyboardInterrupt:
        result["status"] = "stopped_by_user_signal"
    except (RuntimeError, ValueError, OSError) as error:
        result.update(status="blocked", reason=str(error))
    finally:
        tasks = [read(p) for p in sorted((args.output / "tasks").glob("*/*/task.json"))]
        receipts = [read(p) for p in (args.output / "tasks").glob("*/*/call-*/receipt.json")]
        attempted = {(row["case"], row["arm"], row["repetition"]) for row in tasks if row["calls"]}
        result.update(tasks=[{k: row[k] for k in ("case", "arm", "repetition", "status", "outcome", "knownUsage")} for row in tasks],
                      unexecutedTasks=[slot for slot in plan["scheduledTasks"] if (slot["case"], slot["arm"], slot["repetition"]) not in attempted],
                      requestsAttempted=state["requests"], attemptsWithUnknownUsage=sum(row.get("providerUsage") is None for row in receipts),
                      knownUsage={key: sum(row["providerUsage"][key] for row in receipts if row.get("providerUsage")) for key in ("input", "output", "total")},
                      elapsedSeconds=time.monotonic() - state["started"])
        save(args.output / "execution.json", result)
        print(legacy.json.dumps({"status": result["status"], "observedTasks": len(tasks), "requestsAttempted": state["requests"]}), flush=True)
    return 0 if result["status"] == "completed" else 2


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("audit-root", "cases", "plan", "package"):
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--check-only", action="store_true")
    args = parser.parse_args()
    for key, value in vars(args).items():
        if isinstance(value, Path):
            setattr(args, key, value.resolve())
    provider = legacy.delegate(args.audit_root)
    cases, plan = read(args.cases), read(args.plan)
    validate_inputs(args, plan, cases)
    if args.check_only:
        print(legacy.json.dumps({"status": "verified-no-inference", "tasks": len(plan["scheduledTasks"]), "planSha256": sha(args.plan.read_bytes())}))
        return 0
    require(args.output is not None, "--output required")
    return execute(args, cases, plan, provider)


if __name__ == "__main__":
    raise SystemExit(main())
