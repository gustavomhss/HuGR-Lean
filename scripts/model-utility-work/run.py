#!/usr/bin/env python3
"""Execute actual repairs. Reuse only the pinned provider request and usage functions."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import signal
import time

from common import (ROOT, EVIDENCE, TASK_PATH, CONFIG, SETTINGS, SYSTEM, TOOLS, git, decode,
                    read, save, sha, require, transport, schedule, package_manifest, script_hashes,
                    present, packet, model_text, observation_request, file_manifest)
from workspace import prepare


def historical():
    area = ROOT / "docs/evidence/model-utility-context-v2"
    prior = read(area / "independent/historical-ids.json")
    calls = read(area / "collection/calls.json")
    ids = [item for archive in prior["archives"] for item in archive["ids"]]
    ids += [row["generationId"] for row in calls]
    require(len(ids) == len(set(ids)) == 235, "historical generation ledger differs")
    return set(ids), prior["knownTokens"] + sum(row["usage"]["total"] for row in calls)


def validate(args, plan):
    for name, value in SETTINGS.items():
        require(type(plan.get(name)) is type(value) and plan[name] == value, "frozen setting differs: " + name)
    require(plan["source"] == git("rev-parse", "HEAD"), "executor checkout differs")
    require(plan["scripts"] == script_hashes(), "executor files differ")
    require(plan["config"] == CONFIG and plan["system"] == SYSTEM and plan["tools"] == TOOLS,
            "model request contract differs")
    require(plan["schedule"] == schedule(), "schedule differs")
    require(plan["task"] == TASK_PATH.read_text() and plan["taskSha256"] == sha(TASK_PATH.read_bytes()), "task differs")
    require(plan["package"] == package_manifest(args.package), "installed observer differs")
    require(plan["tarballSha256"] == sha(args.tarball.read_bytes()), "installed tarball differs")
    require(plan["providerMetadataSha256"] == sha((args.plan.parent / "provider-model.json").read_bytes()), "provider metadata differs")
    require(plan["contextPreflight"] == read(args.plan.parent / "context-preflight.json"), "context preflight differs")
    require(plan["initialCaptureSha256"] == sha((args.plan.parent / "initial-capture.json").read_bytes()), "initial capture differs")
    require(plan["initialRawFiles"] == file_manifest(args.plan.parent / "initial-raw"), "initial retained originals differ")
    require(plan["acceptanceManifestSha256"] == sha((EVIDENCE / "task/acceptance.sha256").read_bytes()), "acceptance manifest differs")
    require(plan["modelTasksAlreadyRun"] == 0 and plan["nativeActivationClaim"] is False, "preparation attribution differs")
    for arm in ("native", "lean"):
        require(plan["initial"][arm]["audit"] == read(args.plan.parent / f"initial-{arm}-audit.json"), "initial view differs")
        require(plan["initial"][arm]["packet"] == packet(read(args.plan.parent / "initial-capture.json"), plan["initial"][arm]["audit"]),
                "initial model packet differs")


def ids_from(audit):
    return {stream["raw"]["id"] for stream in audit["streams"].values()} | set(audit["receiptIds"])


def action(workspace, name, params, arm, args, area, raw_dir, allowed):
    if name == "recall":
        require(isinstance(params, dict) and set(params) <= {"id", "lines", "find"}, "invalid recall arguments")
        require(isinstance(params.get("id"), str) and params["id"] in allowed, "capture id is not available in this attempt")
        require(not ("lines" in params and "find" in params), "lines and find are mutually exclusive")
        require(all(isinstance(value, str) for value in params.values()), "recall fields must be strings")
        if params.get("lines"):
            match = re.fullmatch(r"([1-9][0-9]*)(?:-([1-9][0-9]*)?)?", params["lines"].strip())
            require(match is not None, "lines must look like 120-240, 120- or 120")
            start = int(match[1])
            require(start <= 2**53 - 1 and (match[2] is None or int(match[2]) >= start), "invalid line range")
        if "find" in params:
            require(0 < len(params["find"].encode()) <= 256 and not any(c in params["find"] for c in "\r\n"),
                    "find must be one nonempty line of at most 256 UTF-8 bytes")
        rendered = present(args.package, raw_dir, {**params, "op": "recall"})
        save(area / "recall.json", rendered)
        return rendered["text"]
    require(name in {row["function"]["name"] for row in TOOLS} - {"recall"}, "unknown tool")
    result = workspace.dispatch(name, params)
    save(area / "operation.json", result)
    if result.get("infrastructure"):
        raise RuntimeError("project check infrastructure unavailable; see operation.json")
    if result.get("kind") in ("read", "bash") and result.get("ok", True):
        view = present(args.package, raw_dir, observation_request(arm, result))
        save(area / "presentation.json", view)
        allowed.update(ids_from(view))
        return model_text(packet(result, view))
    return model_text(result)


def totals(receipts):
    return {key: sum(row["providerUsage"][key] for row in receipts if row.get("providerUsage"))
            for key in ("input", "output", "total")}


def run_task(slot, args, plan, provider, secret, state):
    label = f"r{slot['repetition']}-{slot['arm']}"
    area = args.output / "tasks" / label
    area.mkdir(parents=True, exist_ok=False)
    work = prepare(ROOT, EVIDENCE, args.output.parent / "workspaces" / label, args.deps, plan["imageId"])
    raw_dir = area / "raw"
    shutil.copytree(args.plan.parent / "initial-raw", raw_dir)
    initial = plan["initial"][slot["arm"]]
    allowed = ids_from(initial["audit"])
    messages = [{"role": "system", "content": plan["system"]},
                {"role": "user", "content": plan["task"] + "\n\nInitial failed check:\n" + model_text(initial["packet"])}]
    task = {**slot, "status": "running", "toolActions": 0, "recalls": 0, "answerRetries": 0,
            "completeAccounting": True, "verification": None, "selfChecks": [], "workspace": work.manifest}
    started, initial_tokens, tool_ids = time.monotonic(), state["knownTotalTokens"], set()
    blocked = False
    try:
        for number in range(1, plan["maximumCallsPerTask"] + 1):
            if time.monotonic() - started >= plan["maximumSecondsPerTask"]:
                task["status"] = "task_time_budget"; break
            if state["knownTotalTokens"] - initial_tokens >= plan["maximumKnownTokensPerTask"]:
                task["status"] = "task_token_budget"; break
            body = {**plan["config"], "messages": messages, "tools": plan["tools"], "tool_choice": "auto"}
            call_area = area / f"call-{number}"
            data, _ = provider.request(call_area, body, secret, state, plan)
            usage = provider.usage_of(data)
            require(usage is not None and not usage["invalidSubcounts"], "invalid usage subcounts")
            choices = data.get("choices")
            require(isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict), "invalid choices")
            choice = choices[0]
            message = choice.get("message")
            require(isinstance(message, dict) and message.get("role") == "assistant", "invalid assistant message")
            messages.append(message)
            calls = [] if message.get("tool_calls") is None else message["tool_calls"]
            require(isinstance(calls, list), "invalid tool calls")
            if not calls:
                require(choice.get("finish_reason") in ("stop", "length"), "invalid final finish_reason")
                answer = "" if message.get("content") is None else message["content"]
                require(isinstance(answer, str), "invalid final text")
                (area / "final-answer.txt").write_text(answer, encoding="utf-8")
                task.update(status="final" if choice.get("finish_reason") == "stop" else "final_truncated",
                            finishReason=choice.get("finish_reason"), finalAnswerSha256=sha(answer))
                break
            if choice.get("finish_reason") == "length":
                task.update(status="tool_batch_truncated", finishReason="length")
                break
            require(choice.get("finish_reason") == "tool_calls", "invalid tool finish_reason")
            batch_ids = set()
            for call in calls:
                require(isinstance(call, dict) and call.get("type") == "function"
                        and isinstance(call.get("id"), str) and call["id"]
                        and call["id"] not in tool_ids | batch_ids
                        and isinstance(call.get("function"), dict)
                        and isinstance(call["function"].get("name"), str)
                        and isinstance(call["function"].get("arguments"), str), "invalid tool batch")
                batch_ids.add(call["id"])
            # Process ordinary multi-tool responses in order. A failing check or edit error
            # goes back as a tool result; it never requests a coached replacement answer.
            for index, call in enumerate(calls):
                if task["toolActions"] >= plan["maximumToolActionsPerTask"]:
                    task["status"] = "task_action_budget"; break
                if time.monotonic() - started >= plan["maximumSecondsPerTask"]:
                    task["status"] = "task_time_budget"; break
                tool_ids.add(call["id"])
                step = call_area / f"tool-{index}"
                step.mkdir()
                save(step / "call.json", call)
                name = call["function"].get("name")
                task["toolActions"] += 1
                task["recalls"] += int(name == "recall")
                try:
                    params = decode(call["function"]["arguments"])
                    require(isinstance(params, dict), "tool arguments must be an object")
                    content = action(work, name, params, slot["arm"], args, step, raw_dir, allowed)
                    if name == "check":
                        task["selfChecks"].append({"name": params.get("name"), "operation": str((step / "operation.json").relative_to(area))})
                except (ValueError, TypeError, KeyError) as error:
                    content = model_text({"ok": False, "error": str(error)})
                    save(step / "tool-error.json", {"type": type(error).__name__, "error": str(error)})
                (step / "model-result.txt").write_text(content, encoding="utf-8")
                messages.append({"role": "tool", "tool_call_id": call["id"], "content": content})
            if task["status"] != "running":
                break
        else:
            task["status"] = "task_call_budget"
    except KeyboardInterrupt:
        task["status"] = "interrupted"
        blocked = True
        raise
    except Exception as error:
        status = "campaign_budget" if str(error) in ("request_budget_exhausted", "campaign_deadline", "known_token_budget_exhausted") else "infrastructure_blocked"
        task.update(status=status, reason=str(error))
        blocked = True
    finally:
        task["agentElapsedSeconds"] = time.monotonic() - started
        save(area / "conversation.json", messages)
        # A final explanation is not a repair oracle. Verify even budget exhaustion
        # and truncated finals; keep completion and repair correctness separate.
        if task["status"] != "interrupted":
            verification_started = time.monotonic()
            try:
                task["verification"] = work.verify()
            except Exception as error:
                task["verification"] = {"passed": False, "infrastructureError": str(error)}
            if task["verification"].get("infrastructureError") or any(
                    row.get("infrastructure") for row in task["verification"].get("checks", {}).values()):
                task.update(status="infrastructure_blocked", reason="independent verification infrastructure unavailable")
                blocked = True
            task["verificationElapsedSeconds"] = time.monotonic() - verification_started
        receipts = [read(path) for path in sorted(area.glob("call-*/receipt.json"))]
        task.update(calls=receipts, knownUsage=totals(receipts),
                    completeAccounting=all(row.get("providerUsage") is not None for row in receipts))
        task["artifact"] = {"finalSource": "final-src", "projectRecords": "project-records", "finalEvidence": "final-evidence"}
        shutil.copytree(work.project / "src", area / "final-src")
        if (work.work_root / "receipts").exists():
            shutil.copytree(work.work_root / "receipts", area / "project-records")
        if (work.work_root / "final").exists():
            shutil.copytree(work.work_root / "final", area / "final-evidence")
        save(area / "task.json", task)
        print(json.dumps({"slot": label, "status": task["status"], "checksPassed": (task["verification"] or {}).get("passed"),
                          "calls": len(receipts), "knownTokens": task["knownUsage"]["total"]}), flush=True)
    return task, blocked


def execute(args, plan, provider):
    require(not args.output.exists() or not any(args.output.iterdir()), "execution output must be fresh")
    require(os.environ.get("GITHUB_ACTIONS") == "true", "model collection runs in the reviewed Linux CI")
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "plan.json").write_bytes(args.plan.read_bytes())
    prior_ids, prior_tokens = historical()
    state = {"requests": 0, "knownTotalTokens": 0, "lastRequest": 0, "started": time.monotonic(), "ids": set(prior_ids)}
    result = {"status": "running", "source": plan["source"], "historicalKnownTokens": prior_tokens,
              "historicalGenerationIds": sorted(prior_ids), "run": os.environ.get("GITHUB_RUN_ID"), "tasks": []}
    secret = os.environ.pop("OPENROUTER_API_KEY", "")
    require(secret, "LEAN_OPENROUTER_NATIVE_TEST_KEY unavailable")
    def interrupted(*_):
        raise KeyboardInterrupt("collection interrupted")
    signal.signal(signal.SIGTERM, interrupted)
    try:
        for slot in plan["schedule"]:
            task, blocked = run_task(slot, args, plan, provider, secret, state)
            result["tasks"].append({key: task[key] for key in ("case", "arm", "repetition", "status", "knownUsage")})
            save(args.output / "execution.json", result)
            if blocked:
                result["status"] = task["status"]; break
        else:
            result["status"] = "completed"
    except KeyboardInterrupt:
        result["status"] = "interrupted"
    except Exception as error:
        result.update(status="infrastructure_blocked", reason=str(error))
    finally:
        # Rebuild from durable task files, including an interrupted current task.
        result["tasks"] = []
        for slot in plan["schedule"]:
            record = args.output / "tasks" / f"r{slot['repetition']}-{slot['arm']}" / "task.json"
            task = read(record) if record.exists() else {**slot, "status": "not_started", "knownUsage": {"input": 0, "output": 0, "total": 0}}
            result["tasks"].append({key: task[key] for key in ("case", "arm", "repetition", "status", "knownUsage")})
        receipts = [read(path) for path in (args.output / "tasks").glob("*/call-*/receipt.json")]
        result.update(requestsAttempted=len(receipts), knownUsage=totals(receipts),
                      attemptsWithUnknownUsage=sum(row.get("providerUsage") is None for row in receipts),
                      elapsedSeconds=time.monotonic() - state["started"])
        result["historicalPlusCurrentKnownTokens"] = prior_tokens + result["knownUsage"]["total"]
        save(args.output / "execution.json", result)
    return 0 if result["status"] == "completed" else 2


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("audit-root", "plan", "package", "tarball", "deps", "output"):
        parser.add_argument("--" + name, type=Path, required=True)
    parser.add_argument("--check-only", action="store_true")
    args = parser.parse_args()
    for name, value in vars(args).items():
        if isinstance(value, Path):
            setattr(args, name, value.resolve())
    plan = read(args.plan)
    validate(args, plan)
    provider = transport(args.audit_root)
    if args.check_only:
        print(json.dumps({"verified": True, "tasks": 6, "modelCalls": 0})); return 0
    return execute(args, plan, provider)


if __name__ == "__main__":
    raise SystemExit(main())
