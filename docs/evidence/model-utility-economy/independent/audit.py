#!/usr/bin/env python3
"""Offline audit of the five-case economy round; standard library, no harness imports."""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import re
import statistics
import tarfile

SOURCE = "215750db5e37893fa8c94079f6ced98116991acc"
IDS = ["summarize-read-recall", "read-prefix-visible", "read-prefix-omitted",
       "native-curl-json-no-collision", "native-curl-json-lexemes"]
NATIVE_HASHES = dict(zip(IDS, [
    "605da49742ad4aeba750b2114d6098378a2c7dcfa7ecc63683226750b461f2a6",
    "df272213d09f1efdfdf37f5d0f4e30afde59c9dcf15d3684e9637f41448e1497",
    "df272213d09f1efdfdf37f5d0f4e30afde59c9dcf15d3684e9637f41448e1497",
    "a5d293e372bec7e0713346a4ae660c1f53e2ec369cee97ba5b79e73c0e4f9f52",
    "d6f2150894b94dbb4464f9f360874a8bce9097cc50000a78c745bf5a4b3f688e"]))
MODEL = "meta/muse-ember-1.1:free"
CONFIG = {"model": MODEL, "stream": False, "temperature": 0, "max_tokens": 4096,
          "provider": {"only": ["meta"], "order": ["meta"], "allow_fallbacks": False,
                       "max_price": {"prompt": 0, "completion": 0, "request": 0}}}
SYSTEM_HASH = "07dc5290107b002ecafd1c7669d90e932f0d721c4b6a9441a08b40b014875991"
TOOL_HASH = "96e888dc754d7783a61a13ab9f8ee4d088caf30976efe6c4c3fda89832e3023b"
RETRY = ("Check your answer against the original task and available evidence. "
         "Correct any mistake and return only the requested JSON object. "
         "Recover omitted evidence if it is necessary. No answer key is supplied.")
REJECTION = "Recovery unavailable: receipt or line range was not supplied by this observation."
COUNTS = ("input", "output", "total", "reasoning", "cachedInput", "cost")
errors, checks = [], 0


def check(condition, context):
    global checks
    checks += 1
    if not condition:
        errors.append(context)


def compact(value, sort=False):
    return json.dumps(value, ensure_ascii=False, sort_keys=sort, separators=(",", ":"), allow_nan=False)


def sha(value):
    return hashlib.sha256(value if isinstance(value, bytes) else value.encode()).hexdigest()


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON key: " + key)
        result[key] = value
    return result


def decode(text, numbers=False):
    def finite(value):
        number = float(value)
        if not math.isfinite(number):
            raise ValueError("nonfinite JSON number")
        return number
    def reject(value):
        raise ValueError("non-JSON constant: " + value)
    return json.loads(text, object_pairs_hook=unique, parse_constant=reject,
                      parse_int=str if numbers else int, parse_float=str if numbers else finite)


def read(path):
    return decode(path.read_bytes())


def equal(left, right):
    return compact(left, True) == compact(right, True)


def oracle(case):
    if case["id"].startswith("native-curl"):
        item, = [row for row in decode(case["native"], numbers=True) if row["id"] == "case-07"]
        return {"id": item["id"], "url": item["url"], "enabled": item["enabled"], "team": item["owner"]["team"],
                "note": item["owner"]["note"], "literal": item["literal"], "tags": item["tags"],
                "quotaToken": item["quota"], "negativeZeroToken": item["negativeZero"], "thresholdToken": item["threshold"]}
    declaration = dict(zip(IDS[:3], ("auditPolicy", "previewVisiblePolicy", "previewOmittedPolicy")))[case["id"]]
    pattern = r'(?m)^(\d+): export const ' + declaration + r' = \{ batch: "([^"]+)", minimumCopies: (\d+), region: "([^"]+)" \};$'
    match, = list(re.finditer(pattern, case["native"]))
    path, = re.findall(r"<path>([^<\n]+)</path>", case["native"])
    return {"path": path, "line": int(match[1]), "batch": match[2], "minimumCopies": int(match[3]), "region": match[4]}


def grade(answer, expected):
    try:
        text = answer.strip()
        fence = chr(96) * 3
        for opening in (fence + "json\n", fence + "\n"):
            if text.startswith(opening) and text.endswith("\n" + fence):
                text = text[len(opening):-4]
                break
        actual = decode(text)
        return equal(actual, expected), actual
    except (ValueError, TypeError, AttributeError):
        return False, None


def usage(response):
    raw = response.get("usage")
    if not isinstance(raw, dict):
        return None
    values = [raw.get(key) for key in ("prompt_tokens", "completion_tokens", "total_tokens")]
    if not all(type(v) is int and v >= 0 for v in values) or values[2] != values[0] + values[1]:
        return None
    result = dict(zip(COUNTS[:3], values)); result["invalidSubcounts"] = []
    for key, container, field, bound in (("reasoning", "completion_tokens_details", "reasoning_tokens", values[1]),
                                         ("cachedInput", "prompt_tokens_details", "cached_tokens", values[0])):
        details = raw.get(container)
        value = details.get(field) if isinstance(details, dict) else None
        if value is not None and not (type(value) is int and 0 <= value <= bound):
            result["invalidSubcounts"].append(field); value = None
        result[key] = value
    cost = raw.get("cost")
    result["cost"] = cost if type(cost) in (int, float) and math.isfinite(cost) and cost >= 0 else None
    return result


def totals(rows, counted=True):
    return {key: sum(row[key] for row in rows if (row["counted"] or not counted) and row[key] is not None) for key in COUNTS}


def physical_lines(text):
    return re.findall(r"[^\n]*\n|[^\n]+$", text)


def audit_find(text, query, result, context):
    lines = physical_lines(text)
    matches = [i + 1 for i, line in enumerate(lines) if query in line]
    ranges = result["ranges"]
    check(result["totalLines"] == len(lines) and result["matchedLines"] == len(matches) and result["contextLines"] == 2,
          context + ": find counts")
    check(len(ranges) <= 10, context + ": find range bound")
    previous = 0
    for row in ranges:
        start, end = row["startLine"], row["endLine"]
        check(1 <= start <= end <= len(lines) and start > previous, context + ": physical range")
        check(row["text"] == "".join(lines[start - 1:end]), context + ": whole original rows")
        previous = end + 1
    returned = sum(any(row["startLine"] <= index <= row["endLine"] for row in ranges) for index in matches)
    check(result["returnedMatchedLines"] == returned, context + ": returned match count")
    if not result["truncated"]:
        expected = []
        for index in matches:
            start, end = max(1, index - 2), min(len(lines), index + 2)
            if expected and start <= expected[-1][1] + 1:
                expected[-1][1] = end
            else:
                expected.append([start, end])
        check([[r["startLine"], r["endLine"]] for r in ranges] == expected and returned == len(matches), context + ": complete ranges")
        check(result["limit"] == "none" and result["status"] == ("complete" if matches else "no_match"), context + ": complete flags")
    else:
        check(result["limit"] in ("ranges", "bytes") and result["status"] == ("truncated" if ranges else "oversized"), context + ": truncation flags")
        check(result["limit"] != "ranges" or len(ranges) == 10, context + ": range-limit evidence")


def audit_tool(directory, call, case, runtime, records, created, root):
    context = str(directory.relative_to(root))
    receipt = read(directory / "tool-receipt.json")
    stdout, stderr = [(directory / (name + ".bin")).read_bytes() for name in ("stdout", "stderr")]
    content = (directory / "tool-result.txt").read_text()
    check(receipt["stdoutSha256"] == sha(stdout) and receipt["bytes"] == len(stdout), context + ": stdout receipt")
    check(receipt["stderrSha256"] == sha(stderr) and receipt["stderrBytes"] == len(stderr), context + ": stderr receipt")
    try:
        params = decode(call["function"]["arguments"])
        valid = (isinstance(params, dict) and call["function"]["name"] == "recall" and
                 params.get("id") == case.get("recovery", {}).get("rawId") and bool(params.get("id")) and
                 not set(params) - {"id", "find", "lines"} and not ("find" in params and "lines" in params))
        if "find" in params:
            query = params["find"]
            valid = valid and isinstance(query, str) and 1 <= len(query.encode()) <= 256 and not re.search(r"[\r\n\0]", query)
        if "lines" in params:
            value = params["lines"]
            valid = valid and isinstance(value, str) and bool(re.fullmatch(r"[1-9]\d*-[1-9]\d*", value))
            valid = valid and int(value.split("-")[0]) <= int(value.split("-")[1])
    except (ValueError, TypeError, KeyError):
        params, valid = {}, False
    check(bool(receipt["executed"]) == bool(valid), context + ": recovery admission")
    result = None
    if not valid:
        check(content == REJECTION and not stdout and not stderr, context + ": rejected recovery")
    else:
        record = records[case["id"]]
        command = ["node", runtime["packageDirectory"] + "/dist/cli/index.js", "recall", params["id"],
                   "--directory", runtime["casesDirectory"] + "/" + case["recovery"]["directory"]]
        for key in ("lines", "find"):
            if key in params:
                command.extend(["--" + key, params[key]])
        check(receipt["command"] == command and all(receipt.get(k) == params.get(k) for k in ("lines", "find")), context + ": CLI mapping")
        check(record["createdAt"] <= created * 1000 < record["expiresAt"], context + ": record TTL")
        if receipt.get("exitCode") == 0:
            check(content.encode() == stdout and not stderr, context + ": exact delivered stdout")
            if "find" in params:
                result = decode(stdout)
                check(len(stdout) <= 8192, context + ": find byte bound")
                audit_find(record["text"], params["find"], result, context)
                check(receipt["findResult"] == {k: v for k, v in result.items() if k != "ranges"}, context + ": find receipt")
                check(receipt["returnedRanges"] == [{k: v for k, v in r.items() if k != "text"} for r in result["ranges"]], context + ": range receipt")
            else:
                original = record["text"]
                if "lines" in params:
                    start, end = map(int, params["lines"].split("-")); original = "".join(physical_lines(original)[start - 1:end])
                check(stdout == original.encode(), context + ": exact original recall")
        else:
            check(content.startswith("Recovery unavailable:"), context + ": failed recovery retained")
    return {"role": "tool", "tool_call_id": call["id"], "content": content}, {
        "path": context, "requested": params, "executed": receipt["executed"], "exitCode": receipt.get("exitCode"),
        "bytes": len(stdout), "findStatus": result.get("status") if result else None,
        "truncated": result.get("truncated") if result else None, "ranges": receipt.get("returnedRanges")}


def fixtures(root, repo, expected_source):
    folder = root / "fixtures"
    cases_list, plan, provenance = [read(folder / (name + ".json")) for name in ("cases", "plan", "provenance")]
    check([c["id"] for c in cases_list] == IDS and plan["caseIds"] == IDS, "five frozen cases")
    cases = {c["id"]: c for c in cases_list}
    check(plan["source"] == provenance["candidateSource"] == expected_source, "candidate source")
    check(plan["baseSource"] == provenance["baseSource"] == "172f2deac511aae6f9ddcef0c2c01fee7ae735af", "base source")
    check(plan["auditSource"] == provenance["auditSource"] == "fc19ab2459ccaf0d40ac6f663a9174f25298563b", "immutable audit source")
    settings = {"model": MODEL, "provider": "Meta", "repetitions": 3, "maximumCallsPerTask": 3,
                "maximumToolCallsPerGeneration": 8, "maximumRequests": 90, "maximumKnownTokens": 250000,
                "maximumSeconds": 1800, "minimumRequestSpacingSeconds": 3.1, "requestTimeoutSeconds": 90,
                "maximumInFlight": 1, "clientHTTPRetries": 0, "cases": 5, "nativeActivationClaim": False}
    check(all(equal(plan.get(k), v) for k, v in settings.items()), "frozen settings")
    check(not any(k.startswith("prior") or k in ("reasoning", "seed") for k in plan), "no historical counters or inference override")
    schedule = []
    for repetition in range(1, 4):
        shift = (repetition - 1) * 7 % len(IDS)
        for cid in IDS[shift:] + IDS[:shift]:
            for arm in (("native", "lean") if (IDS.index(cid) + repetition) % 2 else ("lean", "native")):
                schedule.append({"case": cid, "arm": arm, "repetition": repetition})
    check(plan["scheduledTasks"] == schedule, "30-task frozen schedule")
    for file, field in (("cases", "casesSha256"), ("provenance", "provenanceSha256"), ("recovery-manifest", "recoveryManifestSha256")):
        check(sha((folder / (file + ".json")).read_bytes()) == plan[field], "plan digest: " + file)
    for file, field in (("run.py", "executorSha256"), ("prepare.mjs", "preparerSha256"), ("reconcile.py", "reconcilerSha256"), ("test_economy.py", "harnessTestsSha256")):
        check(sha((repo / "scripts/model-utility-economy" / file).read_bytes()) == plan[field], "source digest: " + file)
    for file, digest in plan["reusedModules"].items():
        if not file.startswith("scripts/model-utility-fixes/") or ".." in Path(file).parts:
            raise ValueError("unexpected reused module path")
        check(sha((repo / file).read_bytes()) == digest, "reused digest: " + file)
    check((root / "execution/plan.json").read_bytes() == (folder / "plan.json").read_bytes(), "executed plan bytes")
    native_read = cases[IDS[0]]["question"]
    check(sha(native_read) == "84b7f528a435879364a25abaee914fda0142571f2cceb85f76bc9e5045fbef3e", "read question frozen")
    oracle_rows = []
    for cid, case in cases.items():
        expected = oracle(case); case["derivedExpected"] = expected
        check(sha(case["native"]) == NATIVE_HASHES[cid], "original pinned: " + cid)
        check(equal(expected, case["expected"]), "derived oracle: " + cid)
        check(case["metadata"]["candidateSource"] == expected_source and case["metadata"]["nativeActivationObserved"] is False,
              "case attribution: " + cid)
        replay, = [row for row in provenance["replay"] if row["case"] == cid]
        check(all(equal(case["metadata"].get(k), v) for k, v in replay.items()), "replay attribution: " + cid)
        if cid.startswith("read-prefix-"):
            name = "previewVisiblePolicy" if cid == IDS[1] else "previewOmittedPolicy"
            check(case["question"] == native_read.replace("auditPolicy", name), "probe question: " + cid)
        elif cid.startswith("native-curl"):
            check(sha(case["question"]) == "029666f18a8ad700d4255534808819d95becaa4ea108c56c5685daafce8cda39", "JSON question frozen")
        for field in ("native", "lean", "question"):
            check(sha(case[field]) == case["metadata"][field + "Sha256"], "fixture hash: " + cid + "/" + field)
        check(sha(compact(case["expected"])) == case["metadata"]["expectedSha256"], "oracle hash: " + cid)
        check(len(case["native"].encode()) == case["metadata"]["inputBytes"] and len(case["lean"].encode()) == case["metadata"]["outputBytes"], "observation bytes: " + cid)
        oracle_rows.append({"case": cid, "nativeDerivedExpected": expected, "nativeSha256": sha(case["native"]), "leanSha256": sha(case["lean"])})
    check(cases[IDS[1]]["lean"] == cases[IDS[2]]["lean"] and cases[IDS[1]]["native"] == cases[IDS[2]]["native"], "probe shared observations")
    check("previewVisiblePolicy" in cases[IDS[1]]["lean"] and "previewOmittedPolicy" not in cases[IDS[2]]["lean"], "visible/omitted probe placement")
    records = {}
    for entry in read(folder / "recovery-manifest.json"):
        cid = entry["case"]; case = cases[cid]
        if not re.fullmatch(r"recovery/summarize-read-recall/[a-f0-9]{32}\.json", entry["path"]):
            raise ValueError("unexpected raw record path")
        raw = (folder / entry["path"]).read_bytes(); record = decode(raw); records[cid] = record
        check(sha(raw) == entry["recordSha256"] and sha(record["text"]) == entry["textSha256"], "raw record hashes: " + cid)
        check(record["text"] == case["native"] == case["recovery"]["original"] and record["id"] == entry["rawId"] == case["recovery"]["rawId"], "raw record identity: " + cid)
        preflight = folder / "preflight-recalls" / record["id"]
        check(read(preflight / "receipt.json") == {k: v for k, v in entry.items() if k != "case"}, "preflight receipt: " + cid)
        check((preflight / "stdout.bin").read_bytes() == case["native"].encode() and not (preflight / "stderr.bin").read_bytes(), "full preflight recall: " + cid)
        check(entry["exitCode"] == 0 and entry["bytes"] == len(case["native"].encode()) and entry["stdoutSha256"] == sha(case["native"]), "preflight success: " + cid)
    check(set(records) == set(IDS[:3]), "three recoverable cases")
    package = provenance["packages"]["candidate"]
    check(package["source"] == expected_source and package["kind"] == "unpublished-candidate", "package attribution")
    archive = root / "packages/candidate/hugr-lean-0.8.0.tgz"
    check(sha(archive.read_bytes()) == package["tarballSha256"], "candidate tarball")
    check(sha(compact(package["files"])) == package["distributionSha256"], "distribution manifest digest")
    with tarfile.open(archive, "r:gz") as tar:
        check(sha(tar.extractfile("package/package.json").read()) == package["packageManifestSha256"], "package manifest")
        for item in package["files"]:
            check(sha(tar.extractfile("package/" + item["path"]).read()) == item["sha256"], "distribution file: " + item["path"])
        check({m.name[8:] for m in tar.getmembers() if m.isfile() and m.name.startswith("package/dist/")} == {f["path"] for f in package["files"]}, "distribution file set")
    return cases, plan, records, oracle_rows, {"tarballSha256": package["tarballSha256"], "bytes": archive.stat().st_size, "filesChecked": len(package["files"])}


def audit(root, repo, expected_source):
    cases, plan, records, oracles, package = fixtures(root, repo, expected_source)
    runtime = read(root / "execution/runtime.json")
    check(all(runtime[k] == plan[k] for k in ("source", "executorSha256", "casesSha256", "maximumToolCallsPerGeneration", "reusedModules")), "runtime plan identity")
    check(sha(compact(runtime["tool"], True)) == TOOL_HASH, "frozen recall schema")
    check(runtime["sourceTaskFunctionSha256"] == "77f468d637786fb08c7a411f9c481936e34a52d435ebd5de341e18d0135db27e" and
          runtime["taskFunctionSha256"] == "2a25a6a7bd6abbb515d3bbc984a9a26ea611c1f43e79e831aff3f62bce20602e", "frozen fanout-eight task")
    calls, tasks, traces, seen = [], [], [], {}
    scheduled = {(slot["case"], slot["repetition"], slot["arm"]) for slot in plan["scheduledTasks"]}
    for area in sorted((root / "execution/tasks").glob("*/*")):
        if not area.is_dir():
            continue
        match = re.fullmatch(r"r([1-3])-(native|lean)", area.name)
        check(match is not None and area.parent.name in cases, "unexpected task path: " + str(area.relative_to(root)))
        if match is None or area.parent.name not in cases:
            continue
        cid, repetition, arm = area.parent.name, int(match[1]), match[2]
        case = cases[cid]; task = read(area / "task.json"); task_calls = []; messages = None; retries = 0
        check((task["case"], task["repetition"], task["arm"]) == (cid, repetition, arm), "task identity: " + str(area.relative_to(root)))
        directories = sorted(area.glob("call-*"), key=lambda p: int(p.name[5:]))
        check([int(p.name[5:]) for p in directories] == list(range(1, len(directories) + 1)) and len(directories) <= 3, "call sequence: " + cid)
        for directory in directories:
            context = str(directory.relative_to(root)); before = len(errors)
            request, receipt = [read(directory / (name + ".json")) for name in ("request", "receipt")]
            response_raw = (directory / "response.json").read_bytes() if (directory / "response.json").exists() else b""
            try:
                response = decode(response_raw)
                if not isinstance(response, dict):
                    response = {}
            except (ValueError, TypeError, UnicodeError):
                response = {}
            for name, raw in (("request", (directory / "request.json").read_bytes()), ("response", response_raw)):
                check(sha(raw) == receipt.get(name + "Sha256"), context + ": " + name + " hash")
            check(equal({k: v for k, v in request.items() if k not in ("messages", "tools", "tool_choice")}, CONFIG), context + ": inference config")
            if case.get("recovery"):
                check(request.get("tools") == [runtime["tool"]] and request.get("tool_choice") == "auto", context + ": tools config")
            else:
                check("tools" not in request and "tool_choice" not in request, context + ": no unsupplied recovery")
            if messages is None:
                system = request["messages"][0]
                check(system["role"] == "system" and sha(system["content"]) == SYSTEM_HASH, context + ": system prompt")
                messages = [system, {"role": "user", "content": case["question"] + "\n\nBEGIN OBSERVATION\n" + case[arm] + "\nEND OBSERVATION"}]
            check(request["messages"] == messages, context + ": complete conversation")
            known = usage(response)
            generation = response.get("id") if isinstance(response.get("id"), str) else None
            duplicate = bool(generation and generation in seen)
            check(receipt.get("providerUsage") == known, context + ": receipt usage")
            check(all(receipt.get(k) == response.get(v) for k, v in (("generationId", "id"), ("model", "model"), ("provider", "provider"))), context + ": response identity receipt")
            if generation:
                check(not duplicate, context + ": unique generation ID")
                seen.setdefault(generation, context)
            provider_ok = (receipt.get("httpStatus") == 200 and receipt.get("errorType") is None and
                           response.get("model") == MODEL and response.get("provider") == "Meta" and known is not None and
                           known["cost"] == 0 and bool(generation) and not duplicate and not response.get("error"))
            if known:
                check(not known["invalidSubcounts"], context + ": valid reasoning/cache subsets")
                details = response.get("usage", {}).get("cost_details")
                if isinstance(details, dict):
                    check(all(type(v) in (int, float) and v == 0 for v in details.values()), context + ": zero upstream costs")
            choices = response.get("choices", [])
            choice = choices[0] if isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict) else {}
            message = choice.get("message", {})
            valid_message = isinstance(message, dict) and message.get("role") == "assistant"
            tool_calls = (message.get("tool_calls") or []) if valid_message else []
            answer_correct, actual = None, None
            if valid_message:
                messages.append(message)
                if isinstance(tool_calls, list) and 0 < len(tool_calls) <= 8 and provider_ok:
                    for index, tool in enumerate(tool_calls):
                        delivered, trace = audit_tool(directory / f"tool-{index}", tool, case, runtime, records, response["created"], root)
                        messages.append(delivered); traces.append(trace)
                elif not tool_calls and provider_ok:
                    answer = message.get("content") or ""
                    answer_correct, actual = grade(answer, case["derivedExpected"])
                    check((directory / "answer.txt").read_text() == answer, context + ": exact answer text")
                    recorded = read(directory / "grade.json")
                    check(recorded["correct"] == answer_correct and equal(recorded.get("actual"), actual), context + ": independent grade")
                    if not (answer_correct and choice.get("finish_reason") == "stop") and int(directory.name[5:]) < 3:
                        retries += 1; messages.append({"role": "user", "content": RETRY})
            expected_tools = len(tool_calls) if isinstance(tool_calls, list) and len(tool_calls) <= 8 and provider_ok and valid_message else 0
            check({p.name for p in directory.glob("tool-*")} == {f"tool-{i}" for i in range(expected_tools)}, context + ": executed tool coverage")
            row = {"path": context, "case": cid, "repetition": repetition, "arm": arm, "generationId": generation,
                   "counted": not duplicate, "duplicate": duplicate, "completeUsage": known is not None,
                   **{k: known[k] if known else None for k in COUNTS},
                   "providerValid": provider_ok and valid_message and isinstance(tool_calls, list) and len(tool_calls) <= 8,
                   "invalidSubcounts": known["invalidSubcounts"] if known else [], "providerUsagePresent": "usage" in response,
                   "requestedRecalls": len(tool_calls) if isinstance(tool_calls, list) else None, "executedRecalls": expected_tools,
                   "answerCorrect": answer_correct, "actualAnswer": actual, "finishReason": choice.get("finish_reason"),
                   "requestSha256": sha((directory / "request.json").read_bytes()), "responseSha256": sha(response_raw),
                   "errors": errors[before:]}
            calls.append(row); task_calls.append(row)
        known = totals(task_calls); correct = bool(task_calls and task_calls[-1]["answerCorrect"] and task_calls[-1]["finishReason"] == "stop")
        check(task["knownUsage"] == {k: v for k, v in totals(task_calls, counted=False).items() if k in COUNTS[:3]}, "task known usage: " + cid)
        check(task["calls"] == [read(p / "receipt.json") for p in directories], "task receipt coverage: " + cid)
        check(task["correct"] == correct and task["answerRetries"] == retries and task["recalls"] == sum(r["executedRecalls"] for r in task_calls), "task quality/continuation counters: " + cid)
        check(task["observationSha256"] == sha(case[arm]), "task observation hash: " + cid)
        tasks.append({"case": cid, "repetition": repetition, "arm": arm, "calls": len(task_calls),
                      "correct": correct, "firstAnswerCorrect": next((r["answerCorrect"] for r in task_calls if r["answerCorrect"] is not None), None),
                      "valid": bool(task_calls) and all(r["providerValid"] and not r["errors"] for r in task_calls),
                      "completeUsage": all(r["completeUsage"] for r in task_calls), "status": task["status"],
                      "answerRetries": retries, "recalls": sum(r["executedRecalls"] for r in task_calls),
                      "firstInput": task_calls[0]["input"] if task_calls else None, **known})
    covered = {r["path"] for r in calls}
    for filename in ("request.json", "receipt.json", "response.json"):
        check({str(p.parent.relative_to(root)) for p in (root / "execution/tasks").rglob(filename)} == covered, "orphan/missing " + filename)
    check({str(p.parent.relative_to(root)) for p in (root / "execution/tasks").rglob("tool-receipt.json")} == {r["path"] for r in traces}, "orphan tool receipt")
    historical_ids = {row["generationId"] for row in read(repo / "docs/evidence/model-utility-fixes/independent/calls.json")}
    check(not set(seen).intersection(historical_ids), "no generation reused from the preceding round")
    indexed = {(t["case"], t["repetition"], t["arm"]): t for t in tasks}; pairs, case_rows = [], []
    for cid in IDS:
        rows = []
        for repetition in range(1, 4):
            native, lean = [indexed.get((cid, repetition, arm)) for arm in ("native", "lean")]
            valid = bool(native and lean and native["valid"] and lean["valid"])
            delta = 100 * (lean["total"] - native["total"]) / native["total"] if valid and native["total"] else None
            row = {"case": cid, "repetition": repetition, "valid": valid, "bothCorrect": bool(native and lean and native["correct"] and lean["correct"]),
                   "native": native, "lean": lean, "deltaPercent": delta,
                   "firstInputDownTotalUp": bool(valid and lean["firstInput"] < native["firstInput"] and lean["total"] > native["total"]),
                   "cumulativeInputDownTotalUp": bool(valid and lean["input"] < native["input"] and lean["total"] > native["total"])}
            rows.append(row); pairs.append(row)
        percentages = [r["deltaPercent"] for r in rows if r["deltaPercent"] is not None]
        identity = cases[cid]["native"] == cases[cid]["lean"]
        quality = all(r["valid"] and r["bothCorrect"] for r in rows)
        status = "INCONCLUSIVE" if not all(r["valid"] for r in rows) else "FAIL_QUALITY" if not quality else (
            "IDENTITY" if identity else "PASS" if all(p < 0 for p in percentages) else
            "FAIL" if all(p >= 0 for p in percentages) else "INCONCLUSIVE")
        case_rows.append({"case": cid, "identity": identity, "correctNative": sum(bool(r["native"] and r["native"]["correct"]) for r in rows),
                          "correctLean": sum(bool(r["lean"] and r["lean"]["correct"]) for r in rows),
                          "economicStatus": status, "passesEconomicGate": quality and not identity and len(percentages) == 3 and all(p < 0 for p in percentages),
                          "medianDeltaPercent": statistics.median(percentages) if percentages else None,
                          "rangeDeltaPercent": [min(percentages), max(percentages)] if percentages else None,
                          "pairDeltaPercent": [r["deltaPercent"] for r in rows],
                          "totalsByArm": {arm: {k: sum(r[arm][k] for r in rows if r[arm]) for k in COUNTS} for arm in ("native", "lean")},
                          "inputBytes": len(cases[cid]["native"].encode()), "outputBytes": len(cases[cid]["lean"].encode())})
    overview = read(root / "execution/execution.json"); counted = totals(calls)
    check(all(overview.get(k) == plan[k] for k in ("source", "model", "provider", "casesSha256")), "execution identity")
    check(overview["requestsAttempted"] == len(calls) and overview["knownUsage"] == {k: v for k, v in totals(calls, False).items() if k in COUNTS[:3]}, "execution counters")
    check(overview["attemptsWithUnknownUsage"] == sum(not r["completeUsage"] for r in calls), "execution unknown usage counter")
    complete = set(indexed) == scheduled and all(t["completeUsage"] and t["valid"] for t in tasks)
    summary = {"auditKind": "independent-economy-raw", "source": plan["source"], "model": MODEL, "provider": "Meta",
               "integrityStatus": "PASS" if not errors else "FAIL", "collectionComplete": complete,
               "attemptedCalls": len(calls), "uniqueGenerationIds": len(seen), "duplicateGenerationAttempts": sum(r["duplicate"] for r in calls),
               "missingGenerationIdAttempts": sum(not r["generationId"] for r in calls),
               "unknownUsageAttempts": sum(not r["completeUsage"] for r in calls),
               "unknownSubcountAttempts": {k: sum(r[k] is None for r in calls) for k in ("reasoning", "cachedInput")},
               "invalidSubcountAttempts": sum(bool(r["invalidSubcounts"]) for r in calls), "knownUsage": counted,
               "reportedAttemptUsageBeforeDeduplication": totals(calls, False), "historicalTokensAdded": 0,
               "knownUsageFromIncorrectAnswers": totals([r for r in calls if r["answerCorrect"] is False]),
               "knownUsageFromFailedCalls": totals([r for r in calls if not r["providerValid"] or r["errors"]]),
               "scheduledTasks": 30, "observedTasks": len(tasks), "unexecutedTasks": [list(k) for k in sorted(scheduled - set(indexed))],
               "pairs": len(pairs), "validPairs": sum(r["valid"] for r in pairs), "correctTasks": sum(t["correct"] for t in tasks),
               "answerRetries": sum(t["answerRetries"] for t in tasks), "recallRequests": sum(r["requestedRecalls"] or 0 for r in calls),
               "executedRecalls": len(traces), "recallStatuses": dict(Counter(t["findStatus"] for t in traces)),
               "maximumObservedRecallFanout": max((r["requestedRecalls"] or 0 for r in calls), default=0),
               "finishReasons": dict(Counter(r["finishReason"] for r in calls)),
               "truncatedFindResults": sum(t["truncated"] is True for t in traces), "caseResults": case_rows,
               "package": package, "oracles": oracles, "checks": checks, "errors": errors,
               "limits": ["Only this fresh collection is counted; failed attempts and answer retries remain included.",
                          "Reasoning/cache are subsets, never added to input + output. Unknowns are not zero measurements.",
                          "Find ranges are checked against physical original rows; source line 177 is physical row 180.",
                          "Truncated find traces receive bounds/whole-row/flag checks, not a re-execution of the product's exact truncation choice.",
                          "No model, installed CLI or tokenizer is executed. The 70% observation-token gate is separate.",
                          "Three repetitions of five controlled cases do not establish population or native-session savings."]}
    if (root / "results/pairs.json").exists():
        reported = read(root / "results/pairs.json")
        check({(r["case"], r["repetition"]) for r in reported} == {(r["case"], r["repetition"]) for r in pairs}, "reconciler pair coverage")
        for row in reported:
            pair = next(p for p in pairs if (p["case"], p["repetition"]) == (row["case"], row["repetition"]))
            check(pair["valid"] == row["valid"] and pair["bothCorrect"] == row["bothCorrect"], "reconciler pair quality: " + row["case"])
            for arm in ("native", "lean"):
                if pair[arm]:
                    check(all(pair[arm][k] == row["delta"][k][arm] for k in COUNTS[:3]), "reconciler raw totals: " + row["case"] + "/" + arm)
    summary.update(checks=checks, integrityStatus="PASS" if not errors else "FAIL")
    return {"audit": summary, "calls": calls, "tasks": tasks, "pairs": pairs, "recalls": traces}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True, help="extracted CI artifact (fixtures/execution/results/packages)")
    parser.add_argument("--output", type=Path, required=True, help="separate audit output directory")
    parser.add_argument("--expected-source", default=SOURCE)
    args = parser.parse_args(); root, output = args.root.resolve(), args.output.resolve()
    if output == root or root in output.parents or output in root.parents:
        parser.error("output must be separate from raw inputs")
    try:
        results = audit(root, Path(__file__).resolve().parents[4], args.expected_source)
    except (OSError, ValueError, TypeError, KeyError, IndexError, AttributeError) as error:
        errors.append("audit stopped on malformed/missing evidence: " + type(error).__name__ + ": " + str(error))
        results = {"audit": {"integrityStatus": "FAIL", "collectionComplete": False, "checks": checks, "errors": errors}}
    output.mkdir(parents=True, exist_ok=True)
    for name, value in results.items():
        (output / (name + ".json")).write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n")
    summary = results["audit"]
    print(json.dumps({k: v for k, v in summary.items() if k not in ("oracles", "caseResults")}, ensure_ascii=False))
    return 1 if errors else 0 if summary["collectionComplete"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
