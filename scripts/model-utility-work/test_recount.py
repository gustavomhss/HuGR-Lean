#!/usr/bin/env python3
"""Synthetic offline receipts; these tests neither call the provider nor prove Docker execution."""
import gzip
import importlib.util
import io
import json
import os
from pathlib import Path
import shlex
import shutil
import sys
import tarfile
import tempfile
import unittest
import uuid
from types import SimpleNamespace

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
spec = importlib.util.spec_from_file_location("repair_recount", Path(__file__).with_name("recount.py"))
r = importlib.util.module_from_spec(spec); spec.loader.exec_module(r)


def packed(values):
    stream = io.BytesIO()
    with tarfile.open(fileobj=stream, mode="w:gz") as tar:
        for name, data in values.items():
            member = tarfile.TarInfo(name); member.size = len(data); tar.addfile(member, io.BytesIO(data))
    return stream.getvalue()


def tap(names, green=True):
    lines = ["TAP version 13"]
    for i, name in enumerate(names, 1):
        lines += ["# Subtest: " + name, ("ok" if green or i > 3 else "not ok") + f" {i} - {name}"]
    lines += ["1..5", "# tests 5", "# pass " + ("5" if green else "2"), "# fail " + ("0" if green else "3"),
              "# cancelled 0", "# skipped 0", "# todo 0"]
    return "\n".join(lines) + "\n"


class RecountTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # The reviewed workflow and local development both provide this pinned checkout.
        cls.provider = r.transport(Path(os.environ.get("HUGR_WORK_AUDIT_ROOT", r.ROOT.parent / "audit")))

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="repair-recount-test-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.baseline = {"src/fix.ts": b"export const value = 1;\n", "package.json": b"{}\n", "tests/frozen.ts": b"// frozen\n"}
        self.task = {"requiredAcceptance": {"testNames": [f"case {i}" for i in range(5)]},
                     "acceptanceCommand": ["node", "--test", "tests/frozen.ts"],
                     "immutableInputs": {k: r.sha(v) for k, v in self.baseline.items() if not k.startswith("src/")}}
        self.plan = {**r.SETTINGS, "source": "b" * 40, "imageId": "sha256:" + "a" * 64,
                     "system": r.SYSTEM, "task": "Repair the production defect.", "initial": {}}
        self.audit = r.Audit(self.plan, self.provider.usage_of, {"historic-generation"}, 1005554, self.baseline, self.task)

    def response(self, identity=None, message=None, finish="stop"):
        return {"id": identity or "gen-synthetic-" + uuid.uuid4().hex, "model": r.MODEL, "provider": "Meta",
                "usage": {"prompt_tokens": 100, "completion_tokens": 40, "total_tokens": 140, "cost": 0,
                          "completion_tokens_details": {"reasoning_tokens": 30}, "prompt_tokens_details": {"cached_tokens": 25}},
                "choices": [{"message": message or {"role": "assistant", "content": "Done."}, "finish_reason": finish}]}

    def call(self, area, data=None, messages=None, status=200):
        area.mkdir(parents=True)
        request = {**r.CONFIG, "messages": messages or [], "tools": r.TOOLS, "tool_choice": "auto"}
        request_bytes = json.dumps(request, ensure_ascii=False, separators=(",", ":")).encode()
        response_bytes = json.dumps(data if data is not None else self.response()).encode()
        data = r.decode(response_bytes)
        (area / "request.json").write_bytes(request_bytes); (area / "response.json").write_bytes(response_bytes)
        receipt = {"status": "received", "httpStatus": status, "errorType": None, "elapsedSeconds": 0.1,
                   "requestSha256": r.sha(request_bytes), "responseSha256": r.sha(response_bytes),
                   "providerUsage": self.provider.usage_of(data), "generationId": data.get("id"),
                   "model": data.get("model"), "provider": data.get("provider")}
        r.save(area / "receipt.json", receipt)
        return receipt, data

    def verification(self, area, green=True):
        source = {"src/fix.ts": b"export const value = 2;\n"}
        (area / "final-src").mkdir(parents=True); (area / "final-src/fix.ts").write_bytes(source["src/fix.ts"])
        evidence = area / "final-evidence"; evidence.mkdir()
        bundle = packed(source); (evidence / "source.tar.gz").write_bytes(bundle)
        difference = "".join(r.difflib.unified_diff(self.baseline["src/fix.ts"].decode().splitlines(True),
                                                   source["src/fix.ts"].decode().splitlines(True), fromfile="a/src/fix.ts", tofile="b/src/fix.ts"))
        (evidence / "diff.patch").write_text(difference)
        digest = r.inventory({**self.baseline, **source})
        checks = {}
        for name in ("acceptance", "typecheck", "build"):
            directory = name + "-" + uuid.uuid4().hex
            path = area / "project-records" / directory; path.mkdir(parents=True)
            stdout = tap(self.task["requiredAcceptance"]["testNames"], green) if name == "acceptance" else ""
            command = self.task["acceptanceCommand"] if name == "acceptance" else ["npm", "run", name]
            record = {"kind": "bash", "check": name, "command": shlex.join(command), "state": "finished",
                      "streams": "separate exact stdout/stderr; no arrival-order assertion", "projectInventorySha256": digest,
                      "image": {"id": self.plan["imageId"]}, "argv": ["docker", "run", "--network", "none", "--read-only", *command],
                      "stdout": stdout, "stderr": "", "stdoutSha256": r.sha(stdout), "stderrSha256": r.sha(""),
                      "exitCode": 0 if name != "acceptance" or green else 1, "signal": None,
                      "complete": True, "cleanupComplete": True, "infrastructure": False, "durationMs": 1, "limit": None,
                      "receiptPath": f"/external/r1-lean/receipts/{directory}/receipt.json",
                      "stdoutPath": f"/external/r1-lean/receipts/{directory}/stdout.bin",
                      "stderrPath": f"/external/r1-lean/receipts/{directory}/stderr.bin"}
            (path / "stdout.bin").write_bytes(stdout.encode()); (path / "stderr.bin").write_bytes(b"")
            r.save(path / "receipt.json", record)
            checks[name] = {k: v for k, v in record.items() if k not in r.PRIVATE_CHECK}
        result = {"passed": green, "changedPaths": ["src/fix.ts"], "illegalChanges": [],
                  "immutableInputs": {k: True for k in self.task["immutableInputs"]},
                  "sourceInventorySha256": digest, "diffSha256": r.sha(difference), "finalSourceSha256": r.sha(bundle),
                  "checks": checks, "verificationSnapshotUnchanged": True, "projectUnchangedDuringVerification": True,
                  "acceptanceInventoryMatches": green}
        r.save(evidence / "verification.json", result)
        return result

    def full_task(self, green=True, slot=None):
        slot = slot or r.schedule()[0]; arm = slot["arm"]
        label = f"r{slot['repetition']}-{arm}"; area = self.root / "tasks" / label
        operation = {"kind": "bash", "command": "node --test tests/frozen.ts", "exitCode": 1, "signal": None,
                     "complete": True, "stdout": "initial red\n", "stderr": ""}
        self.audit.initial_operation = operation
        view = {"op": "present", "arm": arm, "tool": "bash", "args": {"command": operation["command"]},
                "metadata": {"exit": 1, "signal": None, "complete": True, "truncated": False}, "streams": {}, "receiptIds": []}
        if arm in self.plan["initial"]:
            view = self.plan["initial"][arm]["audit"]
        for channel in ("stdout", "stderr"):
            text, identity = operation[channel], view["streams"].get(channel, {}).get("raw", {}).get("id", uuid.uuid4().hex)
            view["streams"][channel] = {"text": text, "raw": {"id": identity, "sha256": r.sha(text), "bytes": len(text.encode())},
                                       "view": {"sha256": r.sha(text), "bytes": len(text.encode())}, "changed": False}
            r.save(area / "raw" / (identity + ".json"), {"format": "hugr-lean/raw/2", "id": identity, "text": text})
        shown = r.packet(operation, view); self.plan["initial"][arm] = {"audit": view, "packet": shown}
        messages = [{"role": "system", "content": self.plan["system"]},
                    {"role": "user", "content": self.plan["task"] + "\n\nInitial failed check:\n" + r.text_packet(shown)}]
        call = {"id": "edit-1", "type": "function", "function": {"name": "replace_text",
                "arguments": json.dumps({"path": "./src//fix.ts", "old": "value = 1", "new": "value = 2"})}}
        first, data = self.call(area / "call-1", self.response(message={"role": "assistant", "content": None, "tool_calls": [call]},
                                                            finish="tool_calls"), messages)
        step = area / "call-1/tool-0"; step.mkdir()
        r.save(step / "call.json", call)
        edited = b"export const value = 2;\n"
        operation = {"ok": True, "kind": "edit", "path": "src/fix.ts", "changed": True,
                     "beforeSha256": r.sha(self.baseline["src/fix.ts"]), "afterSha256": r.sha(edited), "bytes": len(edited)}
        r.save(step / "operation.json", operation); content = r.text_packet(operation); (step / "model-result.txt").write_text(content)
        messages += [data["choices"][0]["message"], {"role": "tool", "tool_call_id": "edit-1", "content": content}]
        second, data = self.call(area / "call-2", messages=messages)
        messages.append(data["choices"][0]["message"]); r.save(area / "conversation.json", messages)
        (area / "final-answer.txt").write_text("Done.")
        task = {**slot, "status": "final", "toolActions": 1, "recalls": 0, "answerRetries": 0, "calls": [first, second],
                "knownUsage": {"input": 200, "output": 80, "total": 280}, "completeAccounting": True,
                "finishReason": "stop", "finalAnswerSha256": r.sha("Done."), "verification": self.verification(area, green),
                "agentElapsedSeconds": 1.5, "verificationElapsedSeconds": 0.5,
                "workspace": {"source": r.BASE, "image": self.plan["imageId"], "taskManifestSha256": r.TASK_SHA,
                              "initialInventorySha256": r.inventory(self.baseline)}}
        r.save(area / "task.json", task)
        for path in (area / "call-1", area / "call-2"):
            self.audit.call(path, label)
        return area, slot

    def execution(self, status):
        tasks = []
        for slot in r.schedule():
            path = self.root / "tasks" / f"r{slot['repetition']}-{slot['arm']}" / "task.json"
            task = r.read(path) if path.exists() else {**slot, "status": "not_started", "knownUsage": {"input": 0, "output": 0, "total": 0}}
            tasks.append({key: task[key] for key in ("case", "arm", "repetition", "status", "knownUsage")})
        receipts = [r.read(path) for path in (self.root / "tasks").glob("*/call-*/receipt.json")]
        usage = {key: sum(row["providerUsage"][key] for row in receipts if row["providerUsage"]) for key in ("input", "output", "total")}
        r.save(self.root / "execution.json", {"source": self.plan["source"], "status": status, "tasks": tasks,
               "historicalKnownTokens": 1005554, "historicalGenerationIds": ["historic-generation"],
               "requestsAttempted": len(receipts), "knownUsage": usage,
               "attemptsWithUnknownUsage": sum(row["providerUsage"] is None for row in receipts),
               "historicalPlusCurrentKnownTokens": 1005554 + usage["total"]})
        initial = self.audit.initial_operation
        self.audit = r.Audit(self.plan, self.provider.usage_of, {"historic-generation"}, 1005554, self.baseline, self.task)
        self.audit.initial_operation = initial

    def test_complete_six_slot_collection_recounts_primary_records_and_elapsed(self):
        for slot in r.schedule():
            self.full_task(slot=slot)
        self.execution("completed")
        tasks = r.collect(self.audit, self.root)
        summary = r.emit(self.audit, tasks, self.root / "output", "c" * 64)
        self.assertFalse(self.audit.errors or self.audit.infrastructure, (self.audit.errors, self.audit.infrastructure))
        self.assertEqual(summary["requestsAttempted"], 12)
        self.assertEqual(summary["knownUsage"], {"input": 1200, "output": 480, "total": 1680})
        self.assertEqual(summary["totalTokenChangePercent"], 0)
        self.assertEqual(summary["historicalPlusCurrentKnownTokens"], 1007234)
        for task in r.read(self.root / "output/tasks.json"):
            self.assertEqual(task["agentElapsedSeconds"], 1.5)
            self.assertEqual(task["verificationElapsedSeconds"], 0.5)
            self.assertAlmostEqual(task["providerElapsedSeconds"], 0.2)

    def test_interrupted_request_keeps_known_cost_unknown_usage_and_unstarted_slots(self):
        area, _ = self.full_task()
        second = area / "call-2"
        receipt = {"status": "started", "requestSha256": r.sha((second / "request.json").read_bytes()),
                   "providerUsage": None, "responseSha256": None}
        r.save(second / "receipt.json", receipt); (second / "response.json").unlink()
        (area / "final-answer.txt").unlink()
        r.save(area / "conversation.json", r.read(area / "conversation.json")[:-1])
        task = r.read(area / "task.json")
        task.update(status="interrupted", verification=None, completeAccounting=False,
                    knownUsage={"input": 100, "output": 40, "total": 140}, calls=[task["calls"][0], receipt])
        for key in ("finishReason", "finalAnswerSha256", "verificationElapsedSeconds"):
            task.pop(key)
        r.save(area / "task.json", task)
        shutil.rmtree(area / "final-evidence"); shutil.rmtree(area / "project-records")
        self.execution("interrupted")
        tasks = r.collect(self.audit, self.root)
        summary = r.emit(self.audit, tasks, self.root / "output", "c" * 64)
        self.assertFalse(self.audit.errors, self.audit.errors)
        self.assertTrue(self.audit.infrastructure)
        self.assertEqual(summary["knownUsage"]["total"], 140)
        self.assertEqual(summary["attemptsWithUnknownUsage"], 1)
        self.assertEqual(summary["requestsAttempted"], 2)
        self.assertEqual(sum(task["status"] == "not_started" for task in tasks), 5)
        self.assertFalse(summary["completeAccounting"])
        self.assertIsNone(summary["totalTokenChangePercent"])
        self.assertIsNone(tasks[0]["verificationElapsedSeconds"])

    def test_truncated_communication_does_not_erase_verified_repair(self):
        area, slot = self.full_task()
        response = r.read(area / "call-2/response.json")
        response["choices"][0]["finish_reason"] = "length"
        r.save(area / "call-2/response.json", response)
        receipt = r.read(area / "call-2/receipt.json")
        receipt["responseSha256"] = r.sha((area / "call-2/response.json").read_bytes())
        r.save(area / "call-2/receipt.json", receipt)
        task = r.read(area / "task.json")
        task.update(status="final_truncated", finishReason="length", calls=[task["calls"][0], receipt])
        r.save(area / "task.json", task)
        self.execution("interrupted")
        for path in (area / "call-1", area / "call-2"):
            self.audit.call(path, "r1-native")
        result = self.audit.task_result(self.root, slot)
        self.assertFalse(self.audit.errors or self.audit.infrastructure, (self.audit.errors, self.audit.infrastructure))
        self.assertTrue(result["verification"]["passed"])
        self.assertTrue(result["modelCompletion"]["finalTextPresent"])
        self.assertFalse(result["modelCompletion"]["complete"])
        self.assertEqual(result["status"], "final_truncated")

    def test_reasoning_only_length_keeps_repair_and_usage_without_final_text(self):
        area, slot = self.full_task()
        response = r.read(area / "call-2/response.json")
        response["choices"][0].update(finish_reason="length", native_finish_reason="max_output_tokens")
        response["choices"][0]["message"]["content"] = None
        response["usage"].update(completion_tokens=8192, total_tokens=8292)
        response["usage"]["completion_tokens_details"]["reasoning_tokens"] = 8192
        r.save(area / "call-2/response.json", response)
        receipt = r.read(area / "call-2/receipt.json")
        receipt.update(responseSha256=r.sha((area / "call-2/response.json").read_bytes()),
                       providerUsage=self.provider.usage_of(response))
        r.save(area / "call-2/receipt.json", receipt)
        conversation = r.read(area / "conversation.json")
        conversation[-1] = response["choices"][0]["message"]
        r.save(area / "conversation.json", conversation)
        (area / "final-answer.txt").write_text("")
        task = r.read(area / "task.json")
        task.update(status="final_truncated", finishReason="length", finalAnswerSha256=r.sha(""),
                    calls=[task["calls"][0], receipt], knownUsage={"input": 200, "output": 8232, "total": 8432})
        r.save(area / "task.json", task)
        self.execution("interrupted")
        for path in (area / "call-1", area / "call-2"):
            self.audit.call(path, "r1-native")
        result = self.audit.task_result(self.root, slot)
        self.assertFalse(self.audit.errors or self.audit.infrastructure, (self.audit.errors, self.audit.infrastructure))
        self.assertTrue(result["verification"]["passed"])
        self.assertEqual(result["status"], "final_truncated")
        self.assertEqual(result["finalAnswer"], "")
        self.assertEqual(result["modelCompletion"], {"finalTextPresent": False, "complete": False, "finishReason": "length"})
        self.assertEqual(result["knownUsage"], {"input": 200, "output": 8232, "total": 8432})
        self.assertEqual(self.audit.calls[-1]["usage"]["reasoning"], 8192)

    def test_elapsed_mutation_cannot_hide_provider_time(self):
        area, slot = self.full_task()
        task = r.read(area / "task.json"); task["agentElapsedSeconds"] = 0
        r.save(area / "task.json", task)
        self.audit.task_result(self.root, slot)
        self.assertTrue(any("excludes provider time" in error for error in self.audit.errors))

    def test_real_usage_function_does_not_add_reasoning_or_cache_twice(self):
        area = self.root / "call-1"; self.call(area)
        row = self.audit.call(area, "r1-native")
        self.assertEqual(r.totals([row]), {"input": 100, "output": 40, "total": 140})
        self.assertEqual((row["usage"]["reasoning"], row["usage"]["cachedInput"]), (30, 25))
        self.assertFalse(self.audit.errors or self.audit.infrastructure)

    def test_receipt_response_and_request_mutations_fail_without_erasing_usage(self):
        for number, mutate in enumerate(("receipt", "response", "request"), 1):
            area = self.root / f"call-{number}"; receipt, data = self.call(area)
            if mutate == "receipt":
                receipt["providerUsage"]["total"] = 999; r.save(area / "receipt.json", receipt)
            elif mutate == "response":
                data["usage"].update(prompt_tokens=101, total_tokens=141); r.save(area / "response.json", data)
            else:
                request = r.read(area / "request.json"); request["temperature"] = 1; r.save(area / "request.json", request)
            self.audit.call(area, "r1-native")
        self.assertEqual(r.totals(self.audit.calls)["total"], 421)
        self.assertGreaterEqual(len(self.audit.errors), 3)

    def test_historical_or_duplicate_id_fails_and_nonzero_cost_is_infrastructure(self):
        for i, identity in enumerate(("historic-generation", "gen-new", "gen-new"), 1):
            area = self.root / f"call-{i}"; self.call(area, self.response(identity)); self.audit.call(area, "r1-native")
        self.assertEqual(sum("generation ID reused" in error for error in self.audit.errors), 2)
        data = self.response(); data["usage"]["cost"] = 0.01
        area = self.root / "call-4"; self.call(area, data); self.audit.call(area, "r1-native")
        self.assertTrue(self.audit.infrastructure)
        self.assertEqual(r.totals(self.audit.calls)["total"], 560)

    def test_missing_usage_remains_unknown_and_global_budget_response_is_retained(self):
        area = self.root / "call-1"; self.call(area, {"error": {"message": "unavailable"}}, status=503)
        unknown = self.audit.call(area, "r1-native")
        self.assertIsNone(unknown["usage"]); self.assertFalse(unknown["returnedToRunner"])
        self.plan["maximumKnownTokens"] = 100
        area = self.root / "call-2"; self.call(area)
        known = self.audit.call(area, "r1-native")
        self.assertEqual(known["usage"]["total"], 140); self.assertFalse(known["returnedToRunner"])

    def test_green_and_red_repairs_recount_without_treating_red_as_bad_evidence(self):
        area, slot = self.full_task(green=False)
        result = self.audit.task_result(self.root, slot)
        self.assertTrue(result["modelCompletion"]["complete"])
        self.assertFalse(result["verification"]["passed"])
        self.assertEqual(result["verification"]["acceptanceCounts"]["fail"], 3)
        self.assertEqual(result["knownUsage"]["total"], 280)
        self.assertFalse(self.audit.errors or self.audit.infrastructure, (self.audit.errors, self.audit.infrastructure))

    def test_normalized_edit_path_and_final_source_are_checked_independently(self):
        area, slot = self.full_task()
        result = self.audit.task_result(self.root, slot)
        self.assertTrue(result["verification"]["passed"])
        self.assertFalse(self.audit.errors, self.audit.errors)
        (area / "final-src/fix.ts").write_text("unrecorded change\n")
        self.audit.task_result(self.root, slot)
        self.assertTrue(any("recorded edits" in error for error in self.audit.errors))

    def test_coaching_and_continuing_after_blocked_response_are_detected(self):
        area, slot = self.full_task()
        request_path = area / "call-2/request.json"
        request = r.read(request_path); request["messages"].append({"role": "user", "content": "Here is the answer."})
        r.save(request_path, request)
        self.audit.documents[str(area / "call-2")] = (request, *self.audit.documents[str(area / "call-2")][1:])
        self.audit.documents[str(area / "call-1")][3]["returnedToRunner"] = False
        self.audit.task_result(self.root, slot)
        self.assertTrue(any("conversation request" in error for error in self.audit.errors))
        self.assertTrue(any("continued after unusable" in error for error in self.audit.errors))
        self.assertEqual(r.totals(self.audit.calls)["total"], 280)

    def test_six_blind_slots_keep_mapping_and_costs_separate_and_redact_external_paths(self):
        tasks = [self.audit.task_result(self.root, slot) for slot in r.schedule()]
        tasks[0]["verification"] = {"available": False, "passed": None, "checks": {
            "build": {"stdout": "", "stderr": "failed at /tmp/workspaces/r1-lean/project/src/a.ts:5"}}}
        summary = r.emit(self.audit, tasks, self.root / "output", "c" * 64)
        packet = r.read(self.root / "output/blind-review.json")
        mapping = r.read(self.root / "output/blind-mapping.json")
        self.assertEqual(len(packet["entries"]), 6)
        self.assertEqual(len({row["blindId"] for row in packet["entries"]}), 6)
        text = json.dumps(packet)
        self.assertNotIn("r1-lean", text); self.assertNotIn("knownUsage", text); self.assertNotIn('"arm"', text)
        self.assertEqual(mapping["packetSha256"], summary["blindPacketSha256"])
        self.assertIsNone(summary["totalTokenChangePercent"])
        self.assertIn("r1-lean", tasks[0]["verification"]["checks"]["build"]["stderr"])

    def test_command_log_tamper_fails_but_explicit_binary_capture_is_not_tampering(self):
        area = self.root / "task"; result = self.verification(area)
        row = result["checks"]["acceptance"]
        records = area / "project-records"; path = records / Path(row["receiptPath"]).parent.name
        (path / "stdout.bin").write_bytes(b"\xff")
        record = r.read(path / "receipt.json")
        record.update(stdout="Non-UTF-8 output retained in command evidence.", stdoutSha256=r.sha(b"\xff"),
                      complete=False, encodingError=True)
        r.save(path / "receipt.json", record)
        row = {key: value for key, value in record.items() if key not in r.PRIVATE_CHECK}
        self.audit.command(row, records, "synthetic")
        self.assertFalse(self.audit.errors, self.audit.errors)
        (path / "stdout.bin").write_bytes(b"changed")
        self.audit.command(row, records, "synthetic")
        self.assertTrue(any("stream hash" in error for error in self.audit.errors))

    def test_setup_checks_real_pins_and_synthetic_receipt_package_plumbing(self):
        # Actual Git/task pins, synthetic command/provider records; never execute a check.
        preflight, collection = self.root / "preflight", self.root / "collection"
        preflight.mkdir(); collection.mkdir()
        self.task = r.read(r.EVIDENCE / "task/manifest.json")
        base_tar = r.git_archive(r.BASE); baseline = r.archive(base_tar)
        for relative, name in self.task["overlayInstallPaths"].items():
            baseline[name] = (r.EVIDENCE / "task" / relative).read_bytes()
        initial_area, reference_area = self.root / "initial", self.root / "reference"
        initial = self.verification(initial_area, False)["checks"]["acceptance"]
        record_path = initial_area / "project-records" / Path(initial["receiptPath"]).parent.name / "receipt.json"
        record = r.read(record_path); record["projectInventorySha256"] = r.inventory(baseline); r.save(record_path, record)
        initial["ok"] = True
        reference = self.verification(reference_area, True)
        shutil.copytree(initial_area / "project-records", preflight / "preflight-receipts/initial")
        shutil.copytree(reference_area / "project-records", preflight / "preflight-receipts/reference")
        shutil.copytree(reference_area / "final-evidence", preflight / "reference-final")
        r.save(preflight / "initial-capture.json", initial); r.save(preflight / "reference-verification.json", reference)
        model = {"id": r.MODEL, "pricing": {"prompt": "0", "completion": "0"}, "context_length": 65536}
        catalog = json.dumps({"data": [model]}).encode()
        (preflight / "provider-models.json.gz").write_bytes(gzip.compress(catalog))
        r.save(preflight / "provider-model.json", {"catalogSha256": r.sha(catalog), "model": model})
        source = r.subprocess.check_output(["git", "-C", str(r.ROOT), "rev-parse", "HEAD"], text=True).strip()
        scripts = {name: r.sha(data) for name, data in r.archive(r.git_archive(source, "scripts/model-utility-work")).items()
                   if Path(name).suffix in (".py", ".mjs")}
        plan = {**r.SETTINGS, "source": source, "projectSource": r.BASE, "modelTasksAlreadyRun": 0,
                "config": r.CONFIG, "tools": r.TOOLS, "system": r.SYSTEM, "schedule": r.schedule(), "scripts": scripts,
                "imageId": self.plan["imageId"], "task": r.TASK_PATH.read_text(), "taskSha256": r.sha(r.TASK_PATH.read_bytes()),
                "acceptanceManifestSha256": r.sha((r.EVIDENCE / "task/acceptance.sha256").read_bytes()),
                "initialCaptureSha256": r.sha((preflight / "initial-capture.json").read_bytes()),
                "providerMetadataSha256": r.sha((preflight / "provider-model.json").read_bytes()),
                "workspaces": {"initial": {"sourceArchiveSha256": r.sha(base_tar), "initialInventorySha256": r.inventory(baseline)}}, "initial": {}}
        context = {"advertisedContextTokens": 65536, "requestedOutputTokens": r.CONFIG["max_tokens"],
                   "historyTruncation": False, "postPresentationTruncation": False, "exactInputTokenizerAvailable": False,
                   "largestSourceFiles": [], "initialRequestUtf8Bytes": {}}
        for arm in ("native", "lean"):
            view = {"op": "present", "arm": arm, "tool": "bash", "args": {"command": initial["command"]},
                    "metadata": {"exit": 1, "signal": None, "complete": True, "truncated": False}, "streams": {}, "receiptIds": []}
            for channel in ("stdout", "stderr"):
                text, identity = initial[channel], uuid.uuid4().hex
                descriptor = {"sha256": r.sha(text), "bytes": len(text.encode())}
                view["streams"][channel] = {"text": text, "raw": {"id": identity, **descriptor}, "view": descriptor, "changed": False}
                r.save(preflight / "initial-raw" / (identity + ".json"), {"format": "hugr-lean/raw/2", "id": identity, "text": text})
            shown = r.packet(initial, view); plan["initial"][arm] = {"audit": view, "packet": shown}
            r.save(preflight / f"initial-{arm}-audit.json", view)
            body = {**r.CONFIG, "tools": r.TOOLS, "tool_choice": "auto", "messages": [
                {"role": "system", "content": r.SYSTEM}, {"role": "user", "content": plan["task"] + "\n\nInitial failed check:\n" + r.text_packet(shown)}]}
            context["initialRequestUtf8Bytes"][arm] = len(json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode())
        plan["contextPreflight"] = context; r.save(preflight / "context-preflight.json", context)
        plan["initialRawFiles"] = {name: {"sha256": r.sha(data), "bytes": len(data)} for name, data in r.files(preflight / "initial-raw").items()}
        package = {"package/package.json": b'{"name":"hugr-lean"}', "package/dist/index.js": b"export const fixture = true;\n"}
        distribution = [{"path": "dist/index.js", "sha256": r.sha(package["package/dist/index.js"])}]
        plan["package"] = {"manifestSha256": r.sha(package["package/package.json"]), "files": distribution,
                           "distributionSha256": r.sha(json.dumps(distribution, sort_keys=True, separators=(",", ":")))}
        tarball = packed(package); (self.root / "packages").mkdir(); target = self.root / "packages/fixture.tgz"; target.write_bytes(tarball)
        plan["tarballSha256"] = r.sha(tarball); r.save(preflight / "plan.json", plan)
        (collection / "plan.json").write_bytes((preflight / "plan.json").read_bytes())
        args = SimpleNamespace(plan=preflight / "plan.json", collection=collection)
        checked = r.setup(args, self.provider)
        self.assertFalse(checked.errors or checked.infrastructure, (checked.errors, checked.infrastructure))
        package["package/dist/index.js"] = b"changed\n"; target.write_bytes(packed(package))
        changed = r.setup(args, self.provider)
        self.assertTrue(any("archived installed observer" in error for error in changed.errors))


if __name__ == "__main__":
    unittest.main()
