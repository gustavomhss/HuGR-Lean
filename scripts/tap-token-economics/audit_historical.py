#!/usr/bin/env python3
"""Offline TAP receipt and npm baseline audit; no package code or inference runs."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import statistics
import subprocess
import tarfile
import zipfile

SOURCE = "fc5f8ef87497d207f5458a29c9f3e93afc1b9744"
HEAD = "9cf600113cab9a8693077e5eb8a35202c3bd0716"
EVIDENCE = "20f1208968cfc09f96b6bf7db2b072ff1b1cf26d"
ARCHIVE_SHA = "ef1ee65b70a3bdeee6713a54f0f96ec5099a127712e5c7932034a4b0a552c789"
NPM_SHA = "d1303a0dbcc0c19de2b0f468387de41d1025c5dc3af6f908fb9341c7cdde54ec"
HISTORICAL_PACKAGE_SHA = "b46238c5f2fee220ec49a130334ff3b30c00463768a6b64bbbe33bb89bfcccb8"
CAPTURE_SHA = "4c590a20881ca871fc798547801eec593c79a50acb97d726da6faf33ed9f254b"
PREFIX = "execution/tasks/tap-mixed-triage/"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def size(value):
    return len(value.encode()) if isinstance(value, str) else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--npm", type=Path, required=True)
    parser.add_argument("--repo", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    archive_bytes, npm_bytes = args.archive.read_bytes(), args.npm.read_bytes()
    assert digest(archive_bytes) == ARCHIVE_SHA
    assert digest(npm_bytes) == NPM_SHA
    z = zipfile.ZipFile(io.BytesIO(archive_bytes))
    assert z.testzip() is None
    assert len(z.namelist()) == len(set(z.namelist()))
    read_json = lambda path: json.loads(z.read(path))
    provenance = read_json("prepared/provenance.json")
    plan = read_json("prepared/plan.json")
    case = next(c for c in read_json("prepared/cases.json") if c["id"] == "tap-mixed-triage")
    raw = case["native"]
    assert digest(raw.encode()) == CAPTURE_SHA
    assert case["recovery"]["original"] == raw
    assert len(raw.encode()) == 10895 and len(case["lean"].encode()) == 10615
    raw_lines = raw.splitlines(keepends=True)
    assert len(raw_lines) == 243

    # Verify the full old distribution against its archived provenance, then
    # compare the 18 core and two raw JavaScript entries with downloaded npm.
    old_package = z.read("product-package.tgz")
    assert digest(old_package) == HISTORICAL_PACKAGE_SHA
    old_tar = tarfile.open(fileobj=io.BytesIO(old_package), mode="r:gz")
    npm_tar = tarfile.open(fileobj=io.BytesIO(npm_bytes), mode="r:gz")
    old_members = {m.name: m for m in old_tar.getmembers() if m.isfile()}
    npm_members = {m.name: m for m in npm_tar.getmembers() if m.isfile()}
    old_read = lambda path: old_tar.extractfile(old_members[path]).read()
    npm_read = lambda path: npm_tar.extractfile(npm_members[path]).read()
    for row in provenance["distribution"]:
        b = old_read("package/dist/" + row["path"])
        assert len(b) == row["bytes"] and digest(b) == row["sha256"]
    assert {"package/dist/" + row["path"] for row in provenance["distribution"]} == {p for p in old_members if p.startswith("package/dist/")}
    assert provenance["productSource"] == SOURCE
    old_manifest = json.loads(old_read("package/package.json"))
    npm_manifest = json.loads(npm_read("package/package.json"))
    assert old_manifest["version"] == "0.9.0" and npm_manifest["version"] == "0.10.2"
    paths = sorted(p for p in old_members if p.startswith(("package/dist/core/", "package/dist/raw/")) and p.endswith(".js"))
    assert set(paths) == {p for p in npm_members if p.startswith(("package/dist/core/", "package/dist/raw/")) and p.endswith(".js")}
    assert sum("/core/" in p for p in paths) == 18
    assert sum("/raw/" in p for p in paths) == 2
    compared = []
    for path in paths:
        a, b = old_read(path), npm_read(path)
        assert a == b, path
        compared.append({"path": path, "bytes": len(a), "sha256": digest(a), "equal": True})
    changed_sources = subprocess.check_output([
        "git", "diff", "--name-only", SOURCE, HEAD, "--",
        "src/core", "src/raw", "fixtures/summarize", "src/types.ts"
    ], cwd=args.repo, text=True).splitlines()
    assert changed_sources == []
    identity = {
        "schema": "tap-baseline-identity/v1", "method": "archive bytes and Git objects only; no package execution",
        "historicalSource": SOURCE, "currentDeliverySource": HEAD,
        "historicalArchiveSha256": ARCHIVE_SHA,
        "historicalPackage": {"version": old_manifest["version"], "bytes": len(old_package), "sha256": digest(old_package), "files": len(old_members)},
        "publishedPackage": {"url": "https://registry.npmjs.org/hugr-lean/-/hugr-lean-0.10.2.tgz", "version": npm_manifest["version"], "bytes": len(npm_bytes), "sha256": digest(npm_bytes), "files": len(npm_members)},
        "historicalDistributionInventoryVerified": len(provenance["distribution"]),
        "coreJs": 18, "rawJs": 2, "compared": compared,
        "changedCoreRawCaptureTypesPaths": changed_sources,
        "scope": "TAP/core/raw source and specified JS files are equal; whole packages differ and are not relabelled as identical.",
    }
    (args.output / "baseline-identity.json").write_text(json.dumps(identity, indent=2) + "\n")
    (args.output / "historical-product-fc5f8ef8.tgz").write_bytes(old_package)

    tasks, calls, generation_ids = [], [], []
    for arm in ["native", "lean"]:
        for repetition in range(1, 4):
            task_id = f"r{repetition}-{arm}"
            task_prefix = PREFIX + task_id + "/"
            task = read_json(task_prefix + "task.json")
            assert task["status"] == "answered" and task["answerRetries"] == 0
            assert task["completeAccounting"] and task["finalTextPresent"]
            assert digest(z.read(task_prefix + task["answerPath"])) == task["answerSha256"]
            names = sorted(n for n in z.namelist() if n.startswith(task_prefix) and n.endswith("/receipt.json"))
            first_messages, preceding_messages, previous_response = None, None, None
            task_calls, seen_recall_rows, tool_count = [], set(), 0
            for name in names:
                cp = name.removesuffix("receipt.json")
                receipt, request, response = read_json(name), read_json(cp + "request.json"), read_json(cp + "response.json")
                assert receipt == task["calls"][len(task_calls)]
                assert digest(z.read(cp + "request.json")) == receipt["requestSha256"]
                assert digest(z.read(cp + "response.json")) == receipt["responseSha256"]
                u, original_u = receipt["providerUsage"], response["usage"]
                assert receipt["httpStatus"] == 200 and receipt["errorType"] is None
                assert receipt["model"] == response["model"] == request["model"] == "meta/muse-ember-1.1:free"
                assert receipt["provider"] == response["provider"] == "Meta"
                assert receipt["generationId"] == response["id"]
                assert u["input"] == original_u["prompt_tokens"]
                assert u["output"] == original_u["completion_tokens"]
                assert u["total"] == original_u["total_tokens"] == u["input"] + u["output"]
                assert u["reasoning"] == original_u["completion_tokens_details"]["reasoning_tokens"]
                assert u["cachedInput"] == original_u["prompt_tokens_details"]["cached_tokens"]
                assert 0 <= u["reasoning"] <= u["output"] and 0 <= u["cachedInput"] <= u["input"]
                assert u["cost"] == original_u["cost"] == 0 and u["invalidSubcounts"] == []
                assert request["provider"] == {"only": ["meta"], "order": ["meta"], "allow_fallbacks": False, "max_price": {"prompt": 0, "completion": 0, "request": 0}}
                assert request["max_tokens"] == 8192 and request["temperature"] == 0
                assert request["stream"] is False and request["tool_choice"] == "auto"
                assert "reasoning" not in request and "reasoning_effort" not in request
                assert [t["function"]["name"] for t in request["tools"]] == ["recall"]
                generation_ids.append(response["id"])
                messages = request["messages"]
                if first_messages is None:
                    assert len(messages) == 2
                    assert messages[0] == {"role": "system", "content": plan["system"]}
                    assert case[arm] in messages[1]["content"]
                    first_messages = messages
                else:
                    assert messages[:2] == first_messages
                    assert messages[:len(preceding_messages)] == preceding_messages
                    assert messages[len(preceding_messages)] == previous_response
                message_sizes = [{
                    "role": m["role"], "keys": sorted(m), "canonicalJsonBytes": len(canonical(m)),
                    "contentUtf8Bytes": size(m.get("content")),
                    "reasoningUtf8Bytes": size(m.get("reasoning")),
                    "reasoningDetailsCanonicalJsonBytes": len(canonical(m["reasoning_details"])) if "reasoning_details" in m else 0,
                    "reasoningDetailTypes": [d.get("type") for d in m.get("reasoning_details", [])],
                    "canonicalSha256": digest(canonical(m)),
                } for m in messages]
                model_message = response["choices"][0]["message"]
                tool_calls = model_message.get("tool_calls", [])
                retrieved = []
                for index, tool in enumerate(tool_calls):
                    tp = cp + f"tool-{index}/"
                    tr, arguments = read_json(tp + "tool-receipt.json"), json.loads(tool["function"]["arguments"])
                    stdout, stderr, result = z.read(tp + "stdout.bin"), z.read(tp + "stderr.bin"), z.read(tp + "tool-result.txt")
                    assert tr["executed"] and tr["exitCode"] == 0 and tool["function"]["name"] == "recall"
                    assert digest(stdout) == tr["stdoutSha256"] and digest(stderr) == tr["stderrSha256"]
                    assert len(stdout) == tr["bytes"] and stderr == b"" and tr["stderrBytes"] == 0
                    assert stdout == result and arguments["id"] == case["recovery"]["rawId"]
                    assert tr["find"] == arguments.get("find") and tr["lines"] == arguments.get("lines")
                    assert tr["command"][0] == "node" and tr["command"][2:4] == ["recall", arguments["id"]]
                    if "find" in arguments:
                        assert tr["command"][-2:] == ["--find", arguments["find"]]
                    elif "lines" in arguments:
                        assert tr["command"][-2:] == ["--lines", arguments["lines"]]
                    ranges = []
                    if "find" in arguments:
                        obj = json.loads(result)
                        assert obj["status"] == "complete" and obj["truncated"] is False
                        assert obj["matchedLines"] == sum(arguments["find"] in line for line in raw_lines)
                        for rng in obj["ranges"]:
                            assert rng["text"] == "".join(raw_lines[rng["startLine"]-1:rng["endLine"]])
                            ranges.append([rng["startLine"], rng["endLine"]])
                    else:
                        start, end = map(int, arguments["lines"].split("-"))
                        assert result.decode() == "\n".join(raw.splitlines()[start-1:end])
                        ranges.append([start, end])
                    rows = {i for start, end in ranges for i in range(start, end+1)}
                    retrieved.append({"kind": "find" if "find" in arguments else "range", "arguments": arguments,
                                      "stdoutBytes": len(stdout), "stdoutSha256": digest(stdout), "sourceRanges": ranges,
                                      "sourceRowsAlreadyReturnedInTask": len(rows & seen_recall_rows),
                                      "elapsedSeconds": tr["elapsedSeconds"], "exactSourceRanges": True})
                    seen_recall_rows |= rows
                    tool_count += 1
                if not tool_calls:
                    assert response["choices"][0]["finish_reason"] == "stop" and name == names[-1]
                else:
                    assert response["choices"][0]["finish_reason"] == "tool_calls" and name != names[-1]
                    next_cp = cp.rsplit("call-", 1)[0] + f"call-{int(cp.rsplit('call-', 1)[1].rstrip('/'))+1}/"
                    next_messages = read_json(next_cp + "request.json")["messages"]
                    actual_tools = next_messages[len(messages)+1:]
                    assert len(actual_tools) == len(tool_calls)
                    for index, actual in enumerate(actual_tools):
                        assert actual["role"] == "tool" and actual["tool_call_id"] == tool_calls[index]["id"]
                        assert actual["content"] == z.read(cp + f"tool-{index}/tool-result.txt").decode()
                row = {"task": task_id, "call": int(cp.rsplit("call-", 1)[1].rstrip("/")),
                       "generationId": receipt["generationId"], "model": receipt["model"], "provider": receipt["provider"],
                       "providerUsage": u, "requestSha256": receipt["requestSha256"], "responseSha256": receipt["responseSha256"],
                       "requestFileBytes": len(z.read(cp + "request.json")), "requestMessages": message_sizes,
                       "firstMessagesExactlyRepeated": messages[:2] == first_messages,
                       "priorConversationExactlyPreserved": True,
                       "recalls": retrieved, "finishReason": response["choices"][0]["finish_reason"],
                       "providerSeconds": receipt["elapsedSeconds"]}
                calls.append(row)
                task_calls.append(row)
                preceding_messages, previous_response = messages, model_message
            totals = {k: sum(c["providerUsage"][k] for c in task_calls) for k in ["input", "output", "total", "cachedInput", "reasoning", "cost"]}
            assert {k: totals[k] for k in ["input", "output", "total"]} == task["knownUsage"]
            assert task["recalls"] == task["requestedRecalls"] == tool_count
            tasks.append({"id": task_id, "arm": arm, "repetition": repetition, "calls": len(task_calls), "recalls": tool_count,
                          "firstInput": task_calls[0]["providerUsage"]["input"], "totals": totals,
                          "taskSeconds": task["elapsedSeconds"], "providerSeconds": sum(c["providerSeconds"] for c in task_calls),
                          "recallSeconds": sum(t["elapsedSeconds"] for c in task_calls for t in c["recalls"])})
    assert len(calls) == len(set(generation_ids)) == 15
    assert len(calls) == sum(n.startswith(PREFIX) and n.endswith("/receipt.json") for n in z.namelist())
    assert {t["id"] for t in tasks} == {n[len(PREFIX):].split("/")[0] for n in z.namelist() if n.startswith(PREFIX) and n.endswith("/task.json")}
    arms = {}
    for arm in ["native", "lean"]:
        relevant = [t for t in tasks if t["arm"] == arm]
        arms[arm] = {"totals": {k: sum(t["totals"][k] for t in relevant) for k in ["input", "output", "total", "cachedInput", "reasoning", "cost"]},
                     "firstInput": sum(t["firstInput"] for t in relevant), "requests": sum(t["calls"] for t in relevant),
                     "recalls": sum(t["recalls"] for t in relevant), "taskSeconds": sum(t["taskSeconds"] for t in relevant),
                     "medianTotalTokens": statistics.median(t["totals"]["total"] for t in relevant)}
    assert arms["native"]["totals"]["total"] == 44809 and arms["lean"]["totals"]["total"] == 66587
    decomposition = {"inputDelta": arms["lean"]["totals"]["input"] - arms["native"]["totals"]["input"],
                     "outputDelta": arms["lean"]["totals"]["output"] - arms["native"]["totals"]["output"],
                     "totalDelta": arms["lean"]["totals"]["total"] - arms["native"]["totals"]["total"],
                     "firstTwoCallsLeanTotal": sum(c["providerUsage"]["total"] for c in calls if c["task"].endswith("lean") and c["call"] <= 2),
                     "thirdCallsLeanInput": sum(c["providerUsage"]["input"] for c in calls if c["call"] == 3),
                     "thirdCallsLeanOutput": sum(c["providerUsage"]["output"] for c in calls if c["call"] == 3),
                     "note": "Accounting decomposition only: the Lean tasks had no final answer after two calls. Truncating there is not a valid semantic counterfactual."}
    report = {"schema": "tap-historical-call-audit/v1", "archiveSha256": ARCHIVE_SHA, "evidenceCommit": EVIDENCE,
              "captureSha256": CAPTURE_SHA, "captureBytes": 10895, "leanDisplayBytes": 10615,
              "initialDisplaySavedBytes": 280, "allRequestResponseAndRecallHashesVerified": True,
              "uniqueGenerationIds": len(set(generation_ids)), "unknownUsage": 0, "httpErrors": 0, "modelCallsPerformedByAudit": 0,
              "historicalTaskOrder": [t for t in plan["scheduledTasks"] if t["case"] == "tap-mixed-triage"],
              "tokenAccounting": "Provider input plus output on every turn; cached input is included and reasoning is a subset of output. Neither subset is added again.",
              "messageSizeAccounting": "Canonical JSON byte counts use sorted keys, no extra whitespace and UTF-8. They describe transport structure, not attribution of provider tokens. Opaque reasoning details are counted as bytes only, not decoded.",
              "arms": arms, "tasks": tasks, "calls": calls, "decomposition": decomposition,
              "interpretation": "Two silent-pass identities were removed for only 280 net bytes. Lean performed additional voluntary queries about those passes and needed a third generation; every continuation replayed the entire observation and prior conversation. This explains where observed consumption accumulated but does not prove that the presentation alone caused the behavior.",
              "limits": ["Three paired historical repetitions, one capture and one task.", "Temperature zero does not establish determinism; cache and order differ.", "Transport retains prior assistant reasoning summary and opaque reasoning details. Byte counts do not identify how the provider bills each field.", "This audit verifies accounting and exact source retrieval, not a new blind semantic review."]}
    (args.output / "historical-audit.json").write_text(json.dumps(report, indent=2) + "\n")
    lines = ["# Independent historical TAP audit", "", "Offline reconstruction from the immutable CI archive; no model calls and no package execution.", "",
             f"Archive SHA-256: `{ARCHIVE_SHA}`. Evidence commit: `{EVIDENCE}`.", "",
             "## Complete per-task accounting", "", "| Task | First input | All input | Output | Cached input subset | Reasoning subset | Total | Requests | Recalls | Task seconds |",
             "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"]
    for t in tasks:
        u=t["totals"]
        lines.append(f"| {t['id']} | {t['firstInput']} | {u['input']} | {u['output']} | {u['cachedInput']} | {u['reasoning']} | {u['total']} | {t['calls']} | {t['recalls']} | {t['taskSeconds']:.6f} |")
    lines += ["", "## Every provider call", "", "| Task/call | Input | Output | Cache subset | Reasoning subset | Total | Requested recall |", "| --- | ---: | ---: | ---: | ---: | ---: | --- |"]
    for c in calls:
        u=c["providerUsage"]
        tools="; ".join(("find " + repr(t["arguments"]["find"])) if t["kind"] == "find" else "lines " + t["arguments"]["lines"] for t in c["recalls"]) or "final answer"
        lines.append(f"| {c['task']}/{c['call']} | {u['input']} | {u['output']} | {u['cachedInput']} | {u['reasoning']} | {u['total']} | {tools} |")
    lines += ["", "All 15 generation IDs are unique and agree between receipt and response. All calls used `meta/muse-ember-1.1:free` from Meta, reported zero cost, and returned HTTP 200. Requests retain Meta-only routing, zero price ceilings, no fallback, temperature 0, default reasoning and output cap 8192. All request/response hashes and 11 installed recall outputs verify. All literal results are exact original source spans; the range follows the existing CLI line-range join without a final LF.", "",
              "## Mechanism and limits", "", "The production display saved 280 of 10,895 UTF-8 bytes. First input fell 4,712 → 4,656 tokens (56 tokens, 1.19%). Original used two generations per task; Lean used three. Summed input rose 34,929 → 56,108, output 9,880 → 10,479, total 44,809 → 66,587 (+48.60%). Cached input is included and reasoning is already part of output.", "",
              "The first two Lean calls total 40,523 tokens, 4,286 below the complete original tasks. The three additional third calls add 26,064 tokens: 21,924 input and 4,140 output. Their net contribution produces the 21,778-token regression. This is an accounting decomposition, not a valid proposal to stop Lean after two calls: no Lean final answer existed then.", "",
              "In repetitions 1–2, Lean queried `ok 4`, then `ok 5` and `Subtest:`. In repetition 3 it queried `ok `, then lines 220–243. All original repetitions queried `noncolliding reference-shaped`. The initial full question/observation repeats unchanged on each continuation; previous assistant messages, reasoning summary, opaque reasoning details and tool results also remain. Additional investigation therefore resubmits the large diagnostic context. Some source rows returned by later searches were already in earlier searches; per-call JSON records their overlap.", "",
              "The trace supports a plausible link between omitted passing-test context and additional investigation, but three pairs cannot establish causal or population effects. Reading the original is valid behavior. The response accounting does not isolate provider tokenization of individual message fields, so serialized byte sizes are reported separately. No new semantic judgments were performed by this audit.", "",
              "## npm 0.10.2 identity", "", f"The actual npm archive downloaded from `https://registry.npmjs.org/hugr-lean/-/hugr-lean-0.10.2.tgz` has SHA-256 `{NPM_SHA}`. The archived source package has SHA-256 `{HISTORICAL_PACKAGE_SHA}`. All 18 `dist/core/*.js` and two `dist/raw/*.js` entries match byte for byte. All 310 historical distribution inventory entries verify. Source diff between `fc5f8ef8` and `9cf600113` is empty for core, raw, summarize captures and types. `baseline-identity.json` lists every compared file and digest. Whole-package identity is explicitly not claimed.", "",
              "## Reproduction", "", "```sh", "python3 audit_historical.py --archive ci-49034517783-1.zip --npm hugr-lean-0.10.2.tgz --repo /path/to/HuGR-Lean --output /path/to/new-audit", "```", "", "The script only reads JSON, ZIP/tar members and Git objects; writes derived audit files plus the already archived historical package; and asserts pinned hashes. It never executes research-branch or package code, contacts a model, or changes historical evidence."]
    (args.output / "HISTORICAL-AUDIT.md").write_text("\n".join(lines) + "\n")
    print(json.dumps({"status": "PASS", "requests": len(calls), "recalls": sum(t["recalls"] for t in tasks), "npmCoreRawEqual": len(compared), "arms": arms}, indent=2))


if __name__ == "__main__":
    main()
