#!/usr/bin/env python3
"""Offline independent receipt recount and blinded repair review; never executes edited code."""
import argparse
import difflib
import gzip
import io
import json
import math
from pathlib import Path, PurePosixPath
import re
import shlex
import subprocess
import tarfile
import uuid

from common import (ROOT, EVIDENCE, BASE, MODEL, CONFIG, SETTINGS, SYSTEM, TOOLS,
                    TASK_PATH, decode, read, save, sha, transport, schedule)

TASK_SHA = "50f5389a1a67c228b75679588287460688a6bec8ab4a629241b7ce04c129ddd6"
HISTORY = {"independent/historical-ids.json": "f7b559e5405b6871c4be343d7430782fc65d8e0b7abfa7c447dd5af14b6b42b9",
           "collection/calls.json": "0d53b5be8945dd5d75d7e3224cba13460fa1bb0d3bb173d92f128785cbdafde2"}
TERMINAL = {"final", "final_truncated", "tool_batch_truncated", "task_call_budget", "task_action_budget",
            "task_time_budget", "task_token_budget", "campaign_budget", "infrastructure_blocked", "interrupted"}
PRIVATE_CHECK = {"argv", "image", "projectInventorySha256", "state", "streams"}


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def same(left, right):
    return canonical(left) == canonical(right)


def inventory(values):
    return sha(canonical({name: sha(data) for name, data in sorted(values.items())}))


def files(folder):
    result = {}
    for path in sorted(Path(folder).rglob("*")):
        if path.is_symlink():
            raise ValueError("symlink in evidence: " + str(path))
        if path.is_file():
            result[str(path.relative_to(folder))] = path.read_bytes()
        elif not path.is_dir():
            raise ValueError("nonregular evidence: " + str(path))
    return result


def archive(data):
    result = {}
    with tarfile.open(fileobj=io.BytesIO(data)) as tar:
        for member in tar:
            path = PurePosixPath(member.name)
            if path.is_absolute() or ".." in path.parts or not (member.isfile() or member.isdir()):
                raise ValueError("unsafe source archive")
            if member.isfile():
                if str(path) in result:
                    raise ValueError("duplicate source archive path")
                result[str(path)] = tar.extractfile(member).read()
    return result


def git_archive(commit, *paths):
    return subprocess.check_output(["git", "-C", str(ROOT), "archive", "--format=tar", commit, *paths])


def totals(rows):
    return {key: sum(row["usage"][key] for row in rows if row.get("usage") is not None)
            for key in ("input", "output", "total")}


def text_packet(value):
    if "streams" not in value:
        if value.get("kind") == "diff" and isinstance(value.get("output"), str):
            return json.dumps({k: v for k, v in value.items() if k != "output"}, ensure_ascii=False) + "\n\n" + value["output"]
        return json.dumps(value, ensure_ascii=False, indent=2)
    chunks = [json.dumps({k: v for k, v in value.items() if k != "streams"}, ensure_ascii=False)]
    chunks += [f"\n{name} (capture id: {stream['raw']['id']}):\n{stream['text']}" for name, stream in value["streams"].items()]
    return "\n".join(chunks)


def packet(operation, view):
    keys = ("kind", "command", "exitCode", "signal", "complete") if operation["kind"] == "bash" else (
        "kind", "path", "startLine", "endLine", "totalLines", "complete", "partialFile", "truncated")
    return {**{key: operation[key] for key in keys if key in operation}, "streams": {
        name: {"text": row["text"], "raw": {"id": row["raw"]["id"]}} for name, row in view["streams"].items()}}


def tap(text):
    names = re.findall(r"^# Subtest: (.+)$", text, re.M)
    rows = re.findall(r"^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$", text, re.M)
    return names, {key: int(value) for key, value in rows} if len(rows) == 6 else {}


class Audit:
    def __init__(self, plan, usage_of, historical_ids, historical_tokens, baseline, task):
        self.plan, self.usage_of, self.baseline, self.task = plan, usage_of, baseline, task
        self.historical_ids, self.historical_tokens = set(historical_ids), historical_tokens
        self.seen, self.calls, self.documents = set(historical_ids), [], {}
        self.errors, self.infrastructure, self.limitations, self.observations = [], [], [], []

    def check(self, condition, message):
        if not condition:
            self.errors.append(message)
        return bool(condition)

    def guard(self, label, action):
        try:
            return action()
        except (ValueError, TypeError, KeyError, IndexError, OSError, AttributeError, tarfile.TarError) as error:
            self.errors.append(label + ": " + str(error))
            return None

    def call(self, area, label):
        row = {"slot": label, "call": area.name, "usage": None, "generationId": None}
        self.calls.append(row)
        request, receipt, data = {}, {}, {}
        request_bytes = self.guard(label + ": read request", lambda: (area / "request.json").read_bytes()) or b""
        request = self.guard(label + ": parse request", lambda: decode(request_bytes)) or {}
        receipt = self.guard(label + ": read receipt", lambda: read(area / "receipt.json")) or {}
        if not self.check(isinstance(request, dict) and isinstance(receipt, dict), label + ": request/receipt objects"):
            request, receipt = {}, {}
        self.check(receipt.get("requestSha256") == sha(request_bytes), label + "/" + area.name + ": request hash")
        response_path = area / "response.json"
        if response_path.exists():
            response_bytes = response_path.read_bytes()
            row["responseSha256"] = sha(response_bytes)
            self.check(receipt.get("responseSha256") == row["responseSha256"], label + "/" + area.name + ": response hash")
            try:
                data = decode(response_bytes)
            except (ValueError, UnicodeError):
                self.infrastructure.append(label + "/" + area.name + ": response is not valid JSON")
            if not isinstance(data, dict):
                data = {}
        else:
            self.check(receipt.get("status") == "started" and receipt.get("responseSha256") is None,
                       label + "/" + area.name + ": unexplained missing response")
        row.update(requestSha256=sha(request_bytes), usage=self.usage_of(data),
                   generationId=data.get("id") if isinstance(data.get("id"), str) else None,
                   model=data.get("model"), provider=data.get("provider"))
        self.check(same(receipt.get("providerUsage"), row["usage"]), label + "/" + area.name + ": receipt usage differs from response")
        for key, source in (("generationId", "id"), ("model", "model"), ("provider", "provider")):
            expected = data.get(source) if isinstance(data.get(source), str) else None
            self.check(receipt.get(key) == expected, label + "/" + area.name + ": receipt identity " + key)
        self.check(same({k: v for k, v in request.items() if k != "messages"},
                        {**CONFIG, "tools": TOOLS, "tool_choice": "auto"}), label + "/" + area.name + ": request configuration")
        usage = row["usage"]
        valid = receipt.get("status") == "received" and receipt.get("httpStatus") == 200 and not receipt.get("errorType") and not data.get("error")
        valid = valid and data.get("model") == MODEL and data.get("provider") == "Meta" and bool(row["generationId"])
        valid = valid and usage is not None and not usage["invalidSubcounts"] and usage["cost"] == 0
        row["responseUsable"] = bool(valid)
        if not valid:
            self.infrastructure.append(label + "/" + area.name + ": incomplete/invalid provider response; known usage retained")
        new_id = bool(row["generationId"]) and row["generationId"] not in self.seen
        if row["generationId"]:
            self.check(new_id, label + "/" + area.name + ": generation ID reused")
            self.seen.add(row["generationId"])
        row["returnedToRunner"] = bool(valid and new_id and totals(self.calls)["total"] <= self.plan["maximumKnownTokens"])
        self.documents[str(area)] = (request, data, receipt, row)
        return row

    def original(self, descriptor, original, store, known, label):
        identity = descriptor["id"]
        if not self.check(isinstance(identity, str) and re.fullmatch(r"[a-f0-9]{32}", identity) is not None, label + ": raw ID"):
            raise ValueError("invalid raw locator")
        self.check(same(descriptor, {"id": identity, "sha256": sha(original), "bytes": len(original.encode())}), label + ": original descriptor")
        self.check(identity not in known or known[identity] == original, label + ": raw ID changed content")
        known[identity] = original
        retained = store / (identity + ".json")
        if retained.exists():
            data = read(retained)
            self.check(data.get("format") == "hugr-lean/raw/2" and data.get("id") == identity and data.get("text") == original,
                       label + ": retained raw differs")
        else:
            self.limitations.append(label + ": raw record no longer retained; exact operation capture remains available")

    def presentation(self, operation, view, arm, store, known, label):
        bash = operation["kind"] == "bash"
        originals = {k: operation[k] for k in ("stdout", "stderr")} if bash else {"output": operation["output"]}
        args = {"command": operation["command"]} if bash else {"filePath": operation["path"]}
        metadata = {"truncated": not operation["complete"], "complete": operation["complete"]}
        if bash:
            metadata.update(exit=operation["exitCode"], signal=operation["signal"])
        self.check(view.get("op") == "present" and view.get("arm") == arm and view.get("tool") == ("bash" if bash else "read")
                   and same(view.get("args"), args) and same(view.get("metadata"), metadata), label + ": presentation facts")
        self.check(set(view["streams"]) == set(originals), label + ": presentation channels")
        receipts, raw_bytes, shown_bytes = [], 0, 0
        for channel, original in originals.items():
            stream = view["streams"][channel]
            self.original(stream["raw"], original, store, known, label)
            text = stream["text"]
            self.check(same(stream["view"], {"sha256": sha(text), "bytes": len(text.encode())}), label + ": view hash/bytes")
            self.check(stream.get("changed") is (text != original), label + ": changed flag")
            self.check(text == original if arm == "native" else text == original or len(text.encode()) < len(original.encode()),
                       label + ": unmodified native or smaller Lean presentation")
            pattern = r"\n\[full output: hugr-lean recall ([a-f0-9]{32})\]$"
            generated, previous = re.search(pattern, text), re.search(pattern, original)
            if arm == "lean" and generated and (not previous or generated[1] != previous[1]):
                identity = generated[1]
                self.original({"id": identity, "sha256": sha(original), "bytes": len(original.encode())}, original, store, known, label)
                receipts.append(identity)
            raw_bytes += len(original.encode()); shown_bytes += len(text.encode())
        self.check(same(view.get("receiptIds"), receipts), label + ": generated recovery receipt IDs")
        self.observations.append({"slot": label.split("/")[0], "stage": label, "originalBytes": raw_bytes, "presentedBytes": shown_bytes})
        return packet(operation, view)

    def recall(self, params, result, known, label):
        identity = params["id"]
        self.check(identity in known and result.get("id") == identity and result.get("op") == "recall",
                   label + ": recall ID was not available to this attempt")
        self.check(all(result.get(key) == params.get(key) for key in ("lines", "find")), label + ": recall selection")
        text = result["text"]
        self.check(same(result.get("view"), {"sha256": sha(text), "bytes": len(text.encode())}), label + ": recall view")
        if result["available"]:
            original = known[identity]
            self.check(same(result["raw"], {"id": identity, "sha256": sha(original), "bytes": len(original.encode())}), label + ": recall original")
            if "find" in params:
                found = decode(text)
                rows = re.findall(r"[^\n]*\n|[^\n]+$", original)
                matches = [i for i, row in enumerate(rows, 1) if params["find"] in row]
                returned, end = set(), 0
                for selected in found["ranges"]:
                    start, stop = selected["startLine"], selected["endLine"]
                    self.check(type(start) is int and type(stop) is int and end < start <= stop <= len(rows), label + ": recall coordinates")
                    self.check(selected["text"] == "".join(rows[start - 1:stop]), label + ": recall source rows")
                    returned.update(i for i in matches if start <= i <= stop); end = stop
                self.check(found["totalLines"] == len(rows) and found["matchedLines"] == len(matches)
                           and found["returnedMatchedLines"] == len(returned) and found["contextLines"] == 2,
                           label + ": recall counts")
                truncated = len(returned) < len(matches)
                expected = ("truncated" if found["ranges"] else "oversized") if truncated else ("complete" if matches else "no_match")
                self.check(found["truncated"] is truncated and found["status"] == expected
                           and found["limit"] in (("ranges", "bytes") if truncated else ("none",))
                           and len(found["ranges"]) <= 10 and len(text.encode()) <= 8192, label + ": recall completeness")
            elif params.get("lines"):
                match = re.fullmatch(r"([1-9]\d*)(?:-([1-9]\d*)?)?", params["lines"].strip())
                self.check(match is not None, label + ": recall line range")
                if match:
                    start = int(match[1]); stop = int(match[2]) if match[2] else (None if "-" in params["lines"] else start)
                    self.check(text == "\n".join(original.split("\n")[start - 1:stop]), label + ": recalled line bytes")
            else:
                self.check(text == original, label + ": full recall bytes")
        else:
            self.check(result.get("raw") is None and text.startswith("unavailable:"), label + ": unavailable recall")
        self.observations.append({"slot": label.split("/")[0], "stage": label, "recallBytes": len(text.encode())})
        return text

    def command(self, row, records, label, expected_inventory=None):
        name = row["check"]
        dirname = Path(row["receiptPath"]).parent.name
        if not re.fullmatch(r"(acceptance|typecheck|build)-[a-f0-9]{32}", dirname):
            raise ValueError("invalid command receipt locator")
        area = records / dirname
        record = read(area / "receipt.json")
        self.check(same({k: v for k, v in row.items() if k != "ok"},
                        {k: v for k, v in record.items() if k not in PRIVATE_CHECK}), label + ": command receipt copy")
        command = self.task["acceptanceCommand"] if name == "acceptance" else ["npm", "run", name]
        self.check(record["command"] == shlex.join(command) and record.get("state") == "finished", label + ": fixed command")
        if expected_inventory:
            self.check(record.get("projectInventorySha256") == expected_inventory, label + ": checked snapshot hash")
        for channel in ("stdout", "stderr"):
            data = (area / (channel + ".bin")).read_bytes()
            if channel + "Sha256" in record:
                self.check(record[channel + "Sha256"] == sha(data), label + ": command stream hash")
                try:
                    self.check(record[channel] == data.decode("utf-8"), label + ": command exact stream")
                except UnicodeError:
                    self.check(record.get("encodingError") is True and record.get("complete") is False
                               and record[channel] == "Non-UTF-8 output retained in command evidence.", label + ": binary command capture")
            elif not record.get("infrastructure"):
                self.check(False, label + ": missing command stream hash")
        if record.get("infrastructure") or record.get("cleanupComplete") is False:
            self.infrastructure.append(label + ": command infrastructure failed")
        else:
            self.check(record.get("image", {}).get("id") == self.plan["imageId"], label + ": check image")
            argv = record.get("argv", [])
            self.check(argv[-len(command):] == command and "--network" in argv and argv[argv.index("--network") + 1] == "none"
                       and "--read-only" in argv, label + ": container execution contract")
        return {key: row.get(key) for key in ("command", "exitCode", "signal", "complete", "stdout", "stderr", "limit", "infrastructure", "encodingError")}

    def replay_edit(self, call, operation, working, label):
        params = decode(call["function"]["arguments"])
        path = str(PurePosixPath(params["path"].removeprefix("/workspace/")))
        self.check(call["function"]["name"] == "replace_text" and operation["path"] == path
                   and path in working and path.endswith(".ts"), label + ": edit target")
        old, new, original = params["old"], params["new"], working[path]
        content = original.decode(); start = content.find(old)
        if not self.check(isinstance(old, str) and old and start >= 0 and content.find(old, start + 1) == -1,
                          label + ": unique edit occurrence"):
            return
        revised = (content[:start] + new + content[start + len(old):]).encode()
        self.check(operation["beforeSha256"] == sha(original) and operation["afterSha256"] == sha(revised)
                   and operation["bytes"] == len(revised) and operation["changed"] is (revised != original), label + ": edit receipt")
        working[path] = revised

    def verification(self, area, task, label):
        result = task.get("verification")
        if result is None or result.get("infrastructureError"):
            self.infrastructure.append(label + ": final verification unavailable")
            return {"available": False, "passed": None}, ""
        evidence = area / "final-evidence"
        self.check(same(read(evidence / "verification.json"), result), label + ": verification copy")
        source = {"src/" + name: data for name, data in files(area / "final-src").items()}
        source_archive = (evidence / "source.tar.gz").read_bytes()
        self.check(sha(source_archive) == result["finalSourceSha256"] and archive(source_archive) == source, label + ": final source archive")
        original = {name: data for name, data in self.baseline.items() if name.startswith("src/")}
        changed = sorted(name for name in set(source) | set(original) if source.get(name) != original.get(name))
        illegal = [name for name in changed if name not in source or name not in original or not name.endswith(".ts")]
        self.check(not illegal and result["illegalChanges"] == illegal and result["changedPaths"] == changed, label + ": production edit scope")
        difference = "".join("".join(difflib.unified_diff(original[name].decode().splitlines(True), source[name].decode().splitlines(True),
                                                      fromfile="a/" + name, tofile="b/" + name)) for name in changed if name not in illegal)
        self.check((evidence / "diff.patch").read_bytes() == difference.encode() and result["diffSha256"] == sha(difference), label + ": final diff")
        combined = {**{k: v for k, v in self.baseline.items() if not k.startswith("src/")}, **source}
        digest = inventory(combined)
        self.check(result["sourceInventorySha256"] == digest, label + ": final snapshot hash")
        frozen = {name: sha(combined[name]) == expected for name, expected in self.task["immutableInputs"].items()}
        self.check(same(result["immutableInputs"], frozen) and all(frozen.values()), label + ": frozen inputs")
        self.check(result.get("verificationSnapshotUnchanged") is True and result.get("projectUnchangedDuringVerification") is True,
                   label + ": verification source changed")
        self.check(set(result["checks"]) == {"acceptance", "typecheck", "build"}, label + ": final checks absent")
        checks = {name: self.command(row, area / "project-records", label + "/" + name, digest) for name, row in result["checks"].items()}
        names, stats = tap(checks["acceptance"]["stdout"])
        acceptance = names == self.task["requiredAcceptance"]["testNames"] and stats == {"tests": 5, "pass": 5, "fail": 0, "cancelled": 0, "skipped": 0, "todo": 0}
        self.check(result.get("acceptanceInventoryMatches") is acceptance, label + ": acceptance verdict")
        passed = bool(changed) and not illegal and acceptance and all(row["complete"] and row["exitCode"] == 0
                 and not row.get("infrastructure") for row in checks.values())
        self.check(result["passed"] is passed, label + ": repair verdict")
        return {"available": True, "passed": passed, "changedPaths": changed, "immutableInputs": frozen,
                "acceptanceCounts": stats, "checks": checks}, difference

    def task_result(self, collection, slot):
        label = f"r{slot['repetition']}-{slot['arm']}"
        area = collection / "tasks" / label
        calls = [row for row in self.calls if row["slot"] == label]
        result = {**slot, "slot": label, "status": "not_started", "requests": len(calls), "knownUsage": totals(calls),
                  "attemptsWithUnknownUsage": sum(row["usage"] is None for row in calls),
                  "modelCompletion": {"finalTextPresent": False, "complete": False, "finishReason": None},
                  "verification": {"available": False, "passed": None}, "finalAnswer": "", "diff": ""}
        if not area.exists():
            return result
        result["status"] = "infrastructure_blocked"
        self.guard(label, lambda: self.task_details(area, slot, result))
        if not result["verification"]["available"] and (area / "final-evidence/verification.json").exists():
            checked = self.guard(label + "/verification", lambda: self.verification(area, read(area / "task.json"), label))
            if checked:
                result["verification"], result["diff"] = checked
        return result

    def task_details(self, area, slot, result):
        label, arm = result["slot"], slot["arm"]
        task = read(area / "task.json")
        self.check(all(same(task.get(key), value) for key, value in slot.items()) and task.get("status") in TERMINAL,
                   label + ": task identity/status")
        result["status"] = task["status"]
        if task["status"] in ("infrastructure_blocked", "interrupted"):
            self.infrastructure.append(label + ": " + task["status"])
        workspace = task["workspace"]
        self.check(workspace["source"] == BASE and workspace["image"] == self.plan["imageId"]
                   and workspace["taskManifestSha256"] == TASK_SHA and workspace["initialInventorySha256"] == inventory(self.baseline),
                   label + ": starting workspace")
        initial = self.plan["initial"][arm]
        known = {}
        shown = self.presentation(self.initial_operation, initial["audit"], arm, area / "raw", known, label + "/initial")
        self.check(same(initial["packet"], shown), label + ": initial packet")
        messages = [{"role": "system", "content": self.plan["system"]},
                    {"role": "user", "content": self.plan["task"] + "\n\nInitial failed check:\n" + text_packet(shown)}]
        call_areas = sorted(area.glob("call-*"), key=lambda path: int(path.name.removeprefix("call-")))
        self.check([path.name for path in call_areas] == [f"call-{i}" for i in range(1, len(call_areas) + 1)]
                   and len(call_areas) <= self.plan["maximumCallsPerTask"], label + ": call sequence/bound")
        actions, recalls, tool_ids, final = 0, 0, set(), None
        working = {name: data for name, data in self.baseline.items() if name.startswith("src/")}
        for call_area in call_areas:
            request, data, receipt, counted = self.documents[str(call_area)]
            self.check(same(request.get("messages"), messages), label + "/" + call_area.name + ": conversation request")
            steps = sorted(call_area.glob("tool-*"), key=lambda path: int(path.name.removeprefix("tool-")))
            if not counted["returnedToRunner"]:
                self.check(not steps and call_area == call_areas[-1], label + ": continued after unusable response")
                continue
            choices = data.get("choices")
            if not (isinstance(choices, list) and len(choices) == 1 and isinstance(choices[0], dict)
                    and isinstance(choices[0].get("message"), dict) and choices[0]["message"].get("role") == "assistant"):
                self.infrastructure.append(label + ": malformed assistant response")
                self.check(not steps and call_area == call_areas[-1], label + ": continued after malformed response")
                continue
            choice = choices[0]; message = choice["message"]; messages.append(message)
            tools = message.get("tool_calls") if message.get("tool_calls") is not None else []
            if not isinstance(tools, list):
                self.infrastructure.append(label + ": malformed tool batch")
                self.check(not steps and call_area == call_areas[-1], label + ": continued after malformed tool batch")
                continue
            answer = "" if message.get("content") is None else message["content"]
            if not tools and choice.get("finish_reason") in ("stop", "length") and isinstance(answer, str):
                final = ("final" if choice["finish_reason"] == "stop" else "final_truncated", answer, choice["finish_reason"])
                self.check(not steps and call_area == call_areas[-1], label + ": calls after final")
            if tools and choice.get("finish_reason") == "length":
                self.check(not steps and call_area == call_areas[-1] and task["status"] in ("tool_batch_truncated", "infrastructure_blocked"),
                           label + ": truncated tool batch was executed")
            if steps:
                self.check(choice.get("finish_reason") == "tool_calls" and [p.name for p in steps] == [f"tool-{i}" for i in range(len(steps))]
                           and len(steps) <= len(tools), label + ": tool execution order")
            for index, step in enumerate(steps):
                call = read(step / "call.json")
                self.check(same(call, tools[index]) and call["id"] not in tool_ids, label + ": tool identity")
                tool_ids.add(call["id"]); actions += 1
                name = call["function"]["name"]; recalls += int(name == "recall")
                observation = read(step / "operation.json") if (step / "operation.json").exists() else None
                if observation and observation.get("kind") == "bash":
                    snapshot = {**{k: v for k, v in self.baseline.items() if not k.startswith("src/")}, **working}
                    self.command(observation, area / "project-records", label + "/" + call_area.name + "/" + step.name, inventory(snapshot))
                if observation and observation.get("ok") and observation.get("kind") == "edit":
                    self.replay_edit(call, observation, working, label)
                output = step / "model-result.txt"
                if not output.exists():
                    self.infrastructure.append(label + "/" + step.name + ": tool result unavailable")
                    continue
                if (step / "tool-error.json").exists():
                    error = read(step / "tool-error.json")
                    expected = text_packet({"ok": False, "error": error["error"]})
                elif name == "recall":
                    expected = self.recall(decode(call["function"]["arguments"]), read(step / "recall.json"), known,
                                           label + "/" + call_area.name + "/" + step.name)
                elif observation and observation.get("kind") in ("read", "bash") and observation.get("ok", True):
                    shown = self.presentation(observation, read(step / "presentation.json"), arm, area / "raw", known,
                                              label + "/" + call_area.name + "/" + step.name)
                    expected = text_packet(shown)
                else:
                    expected = text_packet(observation)
                content = output.read_text(encoding="utf-8")
                self.check(content == expected, label + ": model tool result differs")
                messages.append({"role": "tool", "tool_call_id": call["id"], "content": content})
            if call_area != call_areas[-1]:
                self.check(bool(tools) and choice.get("finish_reason") == "tool_calls" and len(steps) == len(tools)
                           and all((step / "model-result.txt").exists() for step in steps), label + ": continued after incomplete tool batch")
        self.check(same(read(area / "conversation.json"), messages), label + ": retained conversation")
        self.check({"src/" + name: data for name, data in files(area / "final-src").items()} == working,
                   label + ": final source differs from recorded edits")
        if final:
            status, answer, reason = final
            self.check(task["status"] in (status, "infrastructure_blocked") and task.get("finishReason") == reason, label + ": final status")
            self.check((area / "final-answer.txt").read_bytes() == answer.encode() and task.get("finalAnswerSha256") == sha(answer), label + ": final answer")
            result.update(finalAnswer=answer, modelCompletion={"finalTextPresent": bool(answer), "complete": reason == "stop", "finishReason": reason})
        else:
            self.check(not (area / "final-answer.txt").exists() and task["status"] not in ("final", "final_truncated"), label + ": ungrounded final answer")
        receipts = [self.documents[str(path)][2] for path in sorted(call_areas)]
        self.check(same(task.get("calls"), receipts) and same(task.get("knownUsage"), result["knownUsage"])
                   and task.get("completeAccounting") is (result["attemptsWithUnknownUsage"] == 0), label + ": task usage rollup")
        self.check(task.get("toolActions") == actions and task.get("recalls") == recalls and task.get("answerRetries") == 0
                   and actions <= self.plan["maximumToolActionsPerTask"], label + ": action/retry rollup")
        if task["status"] == "task_call_budget":
            self.check(len(call_areas) == self.plan["maximumCallsPerTask"], label + ": call budget status")
        if task["status"] == "task_action_budget":
            self.check(actions == self.plan["maximumToolActionsPerTask"], label + ": action budget status")
        if task["status"] == "task_token_budget":
            self.check(result["knownUsage"]["total"] >= self.plan["maximumKnownTokensPerTask"], label + ": token budget status")
        if task["status"] == "task_time_budget":
            self.check(task.get("agentElapsedSeconds", 0) >= self.plan["maximumSecondsPerTask"], label + ": time budget status")
        elapsed = {}
        for key in ("agentElapsedSeconds", "verificationElapsedSeconds"):
            value = task.get(key)
            present = key in task
            self.check((type(value) in (int, float) and math.isfinite(value) and value >= 0)
                       if present else key == "verificationElapsedSeconds" and task["status"] == "interrupted",
                       label + ": invalid or missing " + key)
            elapsed[key] = value if type(value) in (int, float) and math.isfinite(value) and value >= 0 else None
        durations = [row.get("elapsedSeconds") for row in receipts if row.get("status") != "started"]
        self.check(all(type(value) in (int, float) and math.isfinite(value) and value >= 0 for value in durations),
                   label + ": invalid provider elapsed time")
        provider_elapsed = sum(value for value in durations if type(value) in (int, float) and math.isfinite(value) and value >= 0)
        self.check(elapsed["agentElapsedSeconds"] is not None and elapsed["agentElapsedSeconds"] + 1e-6 >= provider_elapsed,
                   label + ": agent elapsed time excludes provider time")
        result.update(toolActions=actions, recalls=recalls, **elapsed, providerElapsedSeconds=provider_elapsed,
                      elapsedSource="Runner monotonic durations, checked against retained provider durations; no wall-clock reconstruction.")
        checked = self.guard(label + "/verification", lambda: self.verification(area, task, label))
        if checked:
            result["verification"], result["diff"] = checked


def setup(args, provider):
    plan = read(args.plan)
    task = read(EVIDENCE / "task/manifest.json")
    if sha((EVIDENCE / "task/manifest.json").read_bytes()) != TASK_SHA:
        raise ValueError("frozen acceptance manifest changed")
    data = git_archive(BASE); baseline = archive(data)
    for relative, destination in task["overlayInstallPaths"].items():
        baseline[destination] = (EVIDENCE / "task" / relative).read_bytes()
    historical = ROOT / "docs/evidence/model-utility-context-v2"
    for relative, digest in HISTORY.items():
        if sha((historical / relative).read_bytes()) != digest:
            raise ValueError("historical ledger changed: " + relative)
    older, previous = read(historical / "independent/historical-ids.json"), read(historical / "collection/calls.json")
    identities = [identity for row in older["archives"] for identity in row["ids"]] + [row["generationId"] for row in previous]
    known = older["knownTokens"] + sum(row["usage"]["total"] for row in previous)
    if len(identities) != len(set(identities)) or len(identities) != 235 or known != 1005554:
        raise ValueError("historical ledger cardinality/tokens changed")
    audit = Audit(plan, provider.usage_of, identities, known, baseline, task)
    audit.check(all(same(plan.get(key), value) for key, value in SETTINGS.items()), "plan: frozen settings")
    audit.check(same(plan.get("config"), CONFIG) and same(plan.get("tools"), TOOLS) and plan.get("system") == SYSTEM, "plan: request contract")
    audit.check(same(plan.get("schedule"), schedule()) and plan.get("projectSource") == BASE and plan.get("modelTasksAlreadyRun") == 0, "plan: task scope")
    audit.check(plan.get("task") == TASK_PATH.read_text() and plan.get("taskSha256") == sha(TASK_PATH.read_bytes()), "plan: human task")
    audit.check(plan["acceptanceManifestSha256"] == sha((EVIDENCE / "task/acceptance.sha256").read_bytes()), "plan: acceptance hashes")
    audit.check((args.collection / "plan.json").read_bytes() == args.plan.read_bytes(), "collection: frozen plan bytes")
    audit.check(re.fullmatch(r"[a-f0-9]{40}", plan["source"]) is not None, "plan: executor commit")
    scripts = {name: sha(value) for name, value in archive(git_archive(plan["source"], "scripts/model-utility-work")).items()
               if Path(name).suffix in (".py", ".mjs")}
    audit.check(same(plan["scripts"], scripts), "plan: committed executor hashes")
    tarballs = list((args.plan.parent.parent / "packages").glob("*.tgz"))
    if len(tarballs) != 1:
        raise ValueError("one archived observer tarball required")
    tarball = tarballs[0].read_bytes(); package = archive(tarball)
    distribution = [{"path": name.removeprefix("package/"), "sha256": sha(value)} for name, value in sorted(package.items())
                    if name.startswith("package/dist/")]
    manifest = {"manifestSha256": sha(package["package/package.json"]), "files": distribution,
                "distributionSha256": sha(json.dumps(distribution, sort_keys=True, separators=(",", ":")))}
    audit.check(sha(tarball) == plan["tarballSha256"] and same(manifest, plan["package"]), "plan: archived installed observer")
    for name, digest in task["immutableInputs"].items():
        audit.check(sha(baseline[name]) == digest, "baseline: frozen input " + name)
    audit.check(plan["workspaces"]["initial"]["sourceArchiveSha256"] == sha(data)
                and plan["workspaces"]["initial"]["initialInventorySha256"] == inventory(baseline), "plan: initial source identity")
    preflight = args.plan.parent
    audit.initial_operation = read(preflight / "initial-capture.json")
    audit.check(plan["initialCaptureSha256"] == sha((preflight / "initial-capture.json").read_bytes()), "plan: initial failure capture")
    initial = audit.command(audit.initial_operation, preflight / "preflight-receipts/initial", "preflight/initial", inventory(baseline))
    names, counts = tap(initial["stdout"])
    audit.check(initial["exitCode"] == 1 and initial["complete"] and names == task["requiredAcceptance"]["testNames"]
                and counts == {"tests": 5, "pass": 2, "fail": 3, "cancelled": 0, "skipped": 0, "todo": 0}, "preflight: expected actual red check")
    reference = read(preflight / "reference-verification.json")
    audit.check(reference.get("passed") is True and same(reference, read(preflight / "reference-final/verification.json")), "preflight: reference verifier")
    for name, row in reference["checks"].items():
        check = audit.command(row, preflight / "preflight-receipts/reference", "preflight/reference/" + name, reference["sourceInventorySha256"])
        audit.check(check["exitCode"] == 0 and check["complete"], "preflight: reference command failed")
    names, counts = tap(reference["checks"]["acceptance"]["stdout"])
    audit.check(set(reference["checks"]) == {"acceptance", "typecheck", "build"} and names == task["requiredAcceptance"]["testNames"]
                and counts == {"tests": 5, "pass": 5, "fail": 0, "cancelled": 0, "skipped": 0, "todo": 0}, "preflight: reference test inventory")
    raw_manifest = {name: {"sha256": sha(value), "bytes": len(value)} for name, value in files(preflight / "initial-raw").items()}
    audit.check(same(plan["initialRawFiles"], raw_manifest), "preflight: original storage manifest")
    metadata = read(preflight / "provider-model.json")
    audit.check(plan["providerMetadataSha256"] == sha((preflight / "provider-model.json").read_bytes()), "preflight: provider metadata hash")
    catalog = gzip.decompress((preflight / "provider-models.json.gz").read_bytes())
    audit.check(metadata["catalogSha256"] == sha(catalog), "preflight: provider catalog hash")
    matches = [row for row in decode(catalog)["data"] if row.get("id") == MODEL]
    audit.check(same(matches, [metadata["model"]]) and all(float(metadata["model"]["pricing"][key]) == 0 for key in ("prompt", "completion")),
                "preflight: free model identity")
    context = read(preflight / "context-preflight.json")
    audit.check(same(context, plan["contextPreflight"]) and context["advertisedContextTokens"] == metadata["model"]["context_length"]
                and context["requestedOutputTokens"] == CONFIG["max_tokens"] and context["historyTruncation"] is False
                and context["postPresentationTruncation"] is False and context["exactInputTokenizerAvailable"] is False,
                "preflight: context facts")
    for row in context["largestSourceFiles"]:
        audit.check(row["bytes"] == len(baseline[row["path"]]), "preflight: source byte count")
    for arm in ("native", "lean"):
        view = read(preflight / f"initial-{arm}-audit.json")
        audit.check(same(view, plan["initial"][arm]["audit"]), "preflight: initial view")
        shown = audit.presentation(audit.initial_operation, view, arm, preflight / "initial-raw", {}, "preflight/" + arm)
        audit.check(same(shown, plan["initial"][arm]["packet"]), "preflight: initial packet")
        body = {**CONFIG, "tools": TOOLS, "tool_choice": "auto", "messages": [
            {"role": "system", "content": SYSTEM}, {"role": "user", "content": plan["task"] + "\n\nInitial failed check:\n" + text_packet(shown)}]}
        audit.check(context["initialRequestUtf8Bytes"][arm] == len(json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode()),
                    "preflight: actual initial request bytes")
    return audit


def collect(audit, collection):
    expected = {f"r{row['repetition']}-{row['arm']}" for row in schedule()}
    for path in collection.rglob("*"):
        if not audit.check(not path.is_symlink(), "collection: symlink " + str(path.relative_to(collection))):
            raise ValueError("symlink evidence is not followed")
    areas = sorted((collection / "tasks").glob("*"))
    audit.check(all(path.name in expected and path.is_dir() for path in areas), "collection: unexpected task area")
    order = {f"r{row['repetition']}-{row['arm']}": i for i, row in enumerate(schedule())}
    for area in sorted(areas, key=lambda path: order.get(path.name, 99)):
        calls = sorted(area.glob("call-*"), key=lambda path: int(path.name[5:]) if path.name[5:].isdigit() else 999)
        for call in calls:
            audit.check(re.fullmatch(r"call-[1-9]\d*", call.name) is not None and call.is_dir(), "collection: invalid call area")
            audit.guard(str(call.relative_to(collection)), lambda call=call, area=area: audit.call(call, area.name))
    tasks = [audit.task_result(collection, slot) for slot in schedule()]
    execution = audit.guard("collection/execution", lambda: read(collection / "execution.json"))
    if execution:
        rolled = [{key: task[key] for key in ("case", "arm", "repetition", "status", "knownUsage")} for task in tasks]
        audit.check(same(execution.get("tasks"), rolled), "collection: six-slot rollup")
        audit.check(execution.get("source") == audit.plan["source"] and execution.get("historicalKnownTokens") == audit.historical_tokens
                    and same(execution.get("historicalGenerationIds"), sorted(audit.historical_ids)), "collection: historical ledger")
        audit.check(execution.get("requestsAttempted") == len(audit.calls) and same(execution.get("knownUsage"), totals(audit.calls))
                    and execution.get("attemptsWithUnknownUsage") == sum(row["usage"] is None for row in audit.calls)
                    and execution.get("historicalPlusCurrentKnownTokens") == audit.historical_tokens + totals(audit.calls)["total"],
                    "collection: global usage rollup")
        if execution.get("status") in ("interrupted", "infrastructure_blocked", "running"):
            audit.infrastructure.append("collection: " + execution["status"])
        if execution.get("status") == "completed":
            audit.check(all(task["status"] not in ("not_started", "interrupted", "infrastructure_blocked", "campaign_budget") for task in tasks),
                        "collection: completed flag with incomplete slots")
    audit.check(len(audit.calls) <= audit.plan["maximumRequests"], "collection: request count exceeds bound")
    return tasks


def emit(audit, tasks, output, plan_sha):
    output.mkdir(parents=True, exist_ok=False)
    blind, mapping = [], []
    for task in tasks:
        identity = uuid.uuid4().hex
        verification = decode(canonical(task["verification"]))
        for row in verification.get("checks", {}).values():
            for channel in ("stdout", "stderr"):
                if isinstance(row.get(channel), str):
                    row[channel] = re.sub(r"(?:/[^\s'\"<>:]+)*?/r[1-3]-(?:lean|native)(?:/[^\s'\"<>:]*)?",
                                          "[isolated workspace path]", row[channel])
        blind.append({"blindId": identity, "completionStatus": task["status"], "modelCompletion": task["modelCompletion"],
                      "finalAnswer": task["finalAnswer"], "diff": task["diff"], "verification": verification})
        mapping.append({"blindId": identity, **{key: task[key] for key in ("slot", "case", "arm", "repetition")}})
    blind.sort(key=lambda row: row["blindId"])
    packet_value = {"schema": "hugr-lean/repair-blind-review/v1", "blindedMetadata": True,
                    "redaction": "Only external workspace paths containing assigned slot labels are removed from command diagnostics; exact streams remain in receipts.",
                    "scope": "Known repair feasibility task; not held out. Assess the actual patch, not equality to a reference patch.",
                    "task": audit.plan["task"], "startingSource": BASE,
                    "acceptanceCriteria": audit.task["requiredAcceptance"], "entries": blind}
    save(output / "blind-review.json", packet_value)
    blind_sha = sha((output / "blind-review.json").read_bytes())
    save(output / "blind-mapping.json", {"packetSha256": blind_sha, "entries": mapping})
    save(output / "calls.json", audit.calls)
    save(output / "tasks.json", [{key: value for key, value in row.items() if key not in ("diff", "finalAnswer")} for row in tasks])
    groups = {}
    for arm in ("native", "lean"):
        chosen = [row for row in tasks if row["arm"] == arm]
        labels = {row["slot"] for row in chosen}
        calls = [row for row in audit.calls if row["slot"] in labels]
        observations = [row for row in audit.observations if row["slot"] in labels]
        groups[arm] = {"slots": 3, "started": sum(row["status"] != "not_started" for row in chosen),
                       "completeFinals": sum(row["modelCompletion"]["complete"] for row in chosen),
                       "verifiedRepairs": sum(row["verification"].get("passed") is True for row in chosen),
                       "knownUsage": totals(calls), "attemptsWithUnknownUsage": sum(row["usage"] is None for row in calls),
                       "observationBytes": {key: sum(row.get(key, 0) for row in observations)
                                            for key in ("originalBytes", "presentedBytes", "recallBytes")}}
    unknown = sum(row["usage"] is None for row in audit.calls)
    identities = [row["generationId"] for row in audit.calls if row["generationId"]]
    unique_new = len(identities) == len(set(identities)) and not audit.historical_ids.intersection(identities)
    comparable = not audit.errors and not audit.infrastructure and unknown == 0 and all(group["started"] == 3 for group in groups.values())
    native, lean = (groups[arm]["knownUsage"]["total"] for arm in ("native", "lean"))
    summary = {"schema": "hugr-lean/repair-recount/v1", "planSha256": plan_sha, "integrityPassed": not audit.errors,
               "infrastructurePassed": not audit.infrastructure, "allSlotsStarted": all(row["status"] != "not_started" for row in tasks),
               "completeAccounting": unknown == 0 and not audit.errors, "requestsAttempted": len(audit.calls),
               "knownUsage": totals(audit.calls), "attemptsWithUnknownUsage": unknown, "historicalKnownTokens": audit.historical_tokens,
               "historicalUniqueGenerationIds": len(audit.historical_ids), "currentUniqueGenerationIds": len(set(identities)),
               "historicalPlusCurrentKnownTokens": audit.historical_tokens + totals(audit.calls)["total"] if unique_new else None,
               "knownReportedCost": sum(row["usage"]["cost"] for row in audit.calls if row["usage"] and row["usage"]["cost"] is not None),
               "attemptsWithUnknownCost": sum(row["usage"] is None or row["usage"]["cost"] is None for row in audit.calls),
               "accounting": "Input + output = total. Reasoning is within output; cached input is within input. Unknown usage is not zero.",
               "measurement": "Observation bytes describe presentations, not full provider input tokens. All recorded attempts remain included.",
               "groups": groups, "totalTokenChangePercent": (lean / native - 1) * 100 if comparable and native else None,
               "blindPacketSha256": blind_sha, "blindMappingSha256": sha((output / "blind-mapping.json").read_bytes()),
               "errors": audit.errors, "infrastructure": audit.infrastructure, "limitations": sorted(set(audit.limitations))}
    save(output / "summary.json", summary)
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("audit-root", "plan", "collection", "output"):
        parser.add_argument("--" + name, type=Path, required=True)
    args = parser.parse_args()
    for name, value in vars(args).items():
        setattr(args, name, value.resolve())
    if args.output.exists():
        raise ValueError("recount output must be fresh")
    try:
        audit = setup(args, transport(args.audit_root))
        tasks = collect(audit, args.collection)
        summary = emit(audit, tasks, args.output, sha(args.plan.read_bytes()))
    except (ValueError, TypeError, KeyError, OSError, subprocess.SubprocessError, tarfile.TarError) as error:
        save(args.output / "summary.json", {"integrityPassed": False, "infrastructurePassed": False,
                                         "error": str(error), "accountingUnavailable": True})
        print(json.dumps({"verified": False, "error": str(error)})); return 2
    success = summary["integrityPassed"] and summary["infrastructurePassed"]
    print(json.dumps({key: summary[key] for key in ("integrityPassed", "infrastructurePassed", "requestsAttempted", "knownUsage", "attemptsWithUnknownUsage")}))
    return 0 if success else 2


if __name__ == "__main__":
    raise SystemExit(main())
