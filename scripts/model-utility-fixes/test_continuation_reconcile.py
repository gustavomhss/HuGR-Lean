#!/usr/bin/env python3
"""Offline continuation audit tests; generated provider examples are toy data only."""
import argparse
from copy import deepcopy
import importlib.util
import json
from pathlib import Path
import shutil
import sys
import tempfile
from types import SimpleNamespace
import unittest


def load(path):
    spec = importlib.util.spec_from_file_location("continuation_reader_test", path)
    module = importlib.util.module_from_spec(spec)
    previous = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = previous
    return module


reader = load(Path(__file__).with_name("reconcile-continuation.py"))
ROOT = PRIOR = ARCHIVE = None


class ContinuationReconcileTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.run = reader.local("run")
        self.audit, self.proof = reader.fanout_reader(ROOT, self.run)
        self.extension = reader.local("reconcile")
        self.case = {"id": "toy", "question": "Return the requested JSON.", "native": "head\r\nneedle\r\ntail", "lean": "head\r\nneedle\r\ntail",
                     "expected": {"answer": "ORACLE_ONLY_TEST"},
                     "recovery": {"rawId": "a" * 32, "directory": "recovery/summarize-read-recall", "original": "head\r\nneedle\r\ntail"}}
        self.plan = {"model": self.run.MODEL, "inferenceConfigVersion": self.run.PROFILE, "maximumCallsPerTask": 3}

    def call_fixture(self, count):
        area = self.root / "execution/tasks/toy/r1-lean/call-1"
        area.mkdir(parents=True)
        tools = [{"id": "toy-tool-" + str(i), "type": "function", "function": {"name": "recall", "arguments": json.dumps({"id": "a" * 32, "find": "needle"})}} for i in range(count)]
        request = {"model": self.run.MODEL, "stream": False, "temperature": 0, "max_tokens": 4096,
                   "provider": {"only": ["meta"], "order": ["meta"], "allow_fallbacks": False, "max_price": {"prompt": 0, "completion": 0, "request": 0}},
                   "messages": [{"role": "system", "content": self.audit.SYSTEM}, {"role": "user", "content": self.case["question"] + "\n\nBEGIN OBSERVATION\n" + self.case["lean"] + "\nEND OBSERVATION"}],
                   "tools": [self.run.TOOL], "tool_choice": "auto"}
        response = {"id": "toy-generation-never-sent", "model": self.run.MODEL, "provider": "Meta",
                    "choices": [{"finish_reason": "tool_calls", "message": {"role": "assistant", "content": "Requesting evidence.", "tool_calls": tools}}],
                    "usage": {"prompt_tokens": 5, "completion_tokens": 7, "total_tokens": 12, "cost": 0,
                              "completion_tokens_details": {"reasoning_tokens": 3}, "prompt_tokens_details": {"cached_tokens": 2}}}
        self.run.save(area / "request.json", request); self.run.save(area / "response.json", response)
        self.run.save(area / "receipt.json", {"httpStatus": 200, "errorType": None, "elapsedSeconds": 0.5,
            "requestSha256": self.run.sha((area / "request.json").read_bytes()), "responseSha256": self.run.sha((area / "response.json").read_bytes()),
            "providerUsage": {"input": 5, "output": 7, "total": 12}, "generationId": response["id"], "model": self.run.MODEL, "provider": "Meta"})
        runtime = {"packageDirectory": str(self.root / "package"), "casesDirectory": str(self.root / "fixtures")}
        if count <= 8:
            result = {"status": "complete", "totalLines": 3, "matchedLines": 1, "returnedMatchedLines": 1, "contextLines": 2,
                      "ranges": [{"startLine": 1, "endLine": 3, "text": self.case["native"]}], "truncated": False, "limit": "none"}
            stdout = json.dumps(result, separators=(",", ":")).encode()
            for index, tool in enumerate(tools):
                sub = area / ("tool-" + str(index)); sub.mkdir()
                (sub / "stdout.bin").write_bytes(stdout); (sub / "stderr.bin").write_bytes(b""); (sub / "tool-result.txt").write_bytes(stdout)
                params = self.run.recall_params(self.case, tool)
                self.run.save(sub / "tool-receipt.json", {"executed": True, "exitCode": 0, "elapsedSeconds": 0.01,
                    "command": self.run.recall_command(params, Path(runtime["packageDirectory"]), Path(runtime["casesDirectory"]), self.case["recovery"]["directory"]),
                    "find": "needle", "lines": None, "stdoutSha256": self.run.sha(stdout), "bytes": len(stdout), "stderrSha256": self.run.sha(b""), "stderrBytes": 0,
                    "findResult": {k: result[k] for k in ("status", "totalLines", "matchedLines", "returnedMatchedLines", "contextLines", "truncated", "limit")},
                    "returnedRanges": [{"startLine": 1, "endLine": 3}]})
        return area, runtime

    def test_four_tools_are_audited_without_changing_the_old_reader(self):
        area, runtime = self.call_fixture(4)
        new = self.audit.reconcile_call(area, self.case, "lean", 1, 1, self.plan)
        self.extension.extra_call_checks(new, self.case, runtime)
        self.assertEqual(new["errors"], [])
        self.assertEqual(new["recalls"], 4)
        self.assertIsNone(new["grade"])
        self.assertEqual(self.audit.totals([new]), {"input": 5, "output": 7, "total": 12})
        self.assertEqual((new["usage"]["reasoning"], new["usage"]["cachedInput"]), (3, 2))
        old = self.run.delegate(ROOT, "reconcile-provider.py").reconcile_call(area, self.case, "lean", 1, 1, self.plan)
        self.assertIn("tool_call_shape_invalid", old["errors"])

    def test_ninth_tool_is_an_integrity_error_with_known_usage_retained(self):
        area, _ = self.call_fixture(9)
        row = self.audit.reconcile_call(area, self.case, "lean", 1, 1, self.plan)
        self.assertIn("tool_call_shape_invalid", row["errors"])
        self.assertEqual(row["usage"]["total"], 12)

    def test_crlf_tool_mutation_fails_even_when_all_stream_hashes_match(self):
        area, runtime = self.call_fixture(4)
        sub = area / "tool-0"
        result = self.run.read(sub / "tool-result.txt")
        result["ranges"][0]["text"] = result["ranges"][0]["text"].replace("\r", "")
        altered = json.dumps(result).encode()
        (sub / "tool-result.txt").write_bytes(altered); (sub / "stdout.bin").write_bytes(altered)
        receipt = self.run.read(sub / "tool-receipt.json"); receipt.update(stdoutSha256=self.run.sha(altered), bytes=len(altered))
        self.run.save(sub / "tool-receipt.json", receipt)
        row = self.audit.reconcile_call(area, self.case, "lean", 1, 1, self.plan)
        self.extension.extra_call_checks(row, self.case, runtime)
        self.assertTrue(any("find text does not equal" in error for error in row["errors"]))

    def test_restart_cost_changes_the_inclusive_economic_result(self):
        pair = {"case": "summarize-shell-recall", "repetition": 1, "valid": True, "bothCorrect": True,
                "delta": {"input": self.audit.delta(50, 40), "output": self.audit.delta(50, 50), "total": self.audit.delta(100, 90)}}
        total = reader.inclusive_pair(pair, {"knownUsage": {"input": 1264, "output": 683, "total": 1947}}, self.audit)
        self.assertEqual(total["delta"]["total"]["lean"], 2037)
        self.assertEqual(total["delta"]["total"]["difference"], 1937)
        self.assertEqual(total["economicStatus"], "custo maior")
        self.assertEqual(pair["delta"]["total"]["lean"], 90)

    def test_fork_rejects_an_unapproved_source_mutation(self):
        path = self.root / "reconcile-mutant.py"
        source = Path(reader.__file__).read_text()
        self.assertIn("or len(tool_calls) > 8:", source)
        path.write_text(source.replace("or len(tool_calls) > 8:", "or len(tool_calls) > 9:"))
        mutant = load(path)
        with self.assertRaisesRegex(ValueError, "beyond the declared"):
            mutant.fanout_reader(ROOT, self.run)

    def test_integrity_gate_keeps_expected_old_failure_separate_from_new_errors(self):
        clean = {"errors": [], "newCallErrorCount": 0, "unexpectedHistoricalCallErrorCount": 0,
                 "taskErrorCount": 0, "callErrorCount": 1, "expectedHistoricalBlockedCallCount": 1,
                 "statusCounts": {"FAIL de qualidade": 1, "FAIL econômico": 2}}
        self.assertEqual(reader.report_exit_code(clean), 0)
        for field in ("newCallErrorCount", "unexpectedHistoricalCallErrorCount", "taskErrorCount"):
            changed = deepcopy(clean); changed[field] = 1
            self.assertEqual(reader.report_exit_code(changed), 1)
        changed = deepcopy(clean); changed["errors"] = ["bad global counter"]
        self.assertEqual(reader.report_exit_code(changed), 1)

    def test_frozen_prior_and_zero_new_calls_are_partial_not_free_or_correct(self):
        if not PRIOR or not ARCHIVE:
            self.skipTest("requires explicit retained prior paths")
        fixtures = self.root / "fixtures"
        shutil.copytree(PRIOR / "fixtures", fixtures)
        args = SimpleNamespace(audit_root=ROOT, prior_archive=ARCHIVE, prior_evidence=PRIOR,
                               cases=fixtures / "cases.json", plan=self.root / "continuation-plan.json",
                               execution=self.root / "execution", output=self.root / "results",
                               continuation_reconciler=Path(reader.__file__))
        continuation = reader.local("run-continuation")
        bundle = continuation.build_continuation(args, check_package=False)
        plan = bundle["plan"]
        args.execution.mkdir()
        self.run.save(args.plan, plan); self.run.save(args.execution / "plan.json", plan)
        runtime = {key: plan[key] for key in ("executorSha256", "priorExecutorSha256", "frozenHarnessSha256", "sourceTaskFunctionSha256", "taskFunctionSha256", "maximumToolCallsPerGeneration", "executionRevision")}
        runtime.update(tool=self.run.TOOL, packageDirectory="/offline-test/package", casesDirectory=str(fixtures))
        self.run.save(args.execution / "runtime.json", runtime)
        overview = {"status": "blocked", "reason": "EXPLICIT_OFFLINE_SELFTEST_NO_NEW_PROVIDER_CALLS", "source": plan["source"],
                    "model": self.run.MODEL, "provider": "Meta", "executionRevision": reader.REVISION,
                    "knownUsage": dict.fromkeys(reader.KEYS, 0), "knownTotalTokens": 0, "requestsAttempted": 0,
                    "attemptsWithUnknownUsage": 0, "elapsedSeconds": 0, "globalElapsedSeconds": plan["priorElapsedSeconds"],
                    "globalKnownUsage": plan["priorKnownUsage"], "globalKnownTotalTokens": 14230, "globalRequestsAttempted": 7,
                    "globalAttemptsWithUnknownUsage": 0, "priorRequestsAttempted": 7, "priorKnownUsage": plan["priorKnownUsage"],
                    "priorArchive": plan["priorArchive"], "reusedTasks": plan["reusedTasks"], "restartedTasks": plan["restartedTasks"]}
        self.run.save(args.execution / "execution.json", overview)
        result = reader.reconcile(args)
        self.assertEqual(result["knownUsage"], {"input": 6403, "output": 7827, "total": 14230})
        self.assertEqual((result["attemptedCalls"], result["validPairs"], result["unexecutedTasks"]), (7, 3, 60))
        self.assertEqual(result["knownUsageFromIncorrectAnswers"]["total"], 0)
        self.assertEqual(result["historicalInterruption"]["knownUsage"]["total"], 1947)
        self.assertEqual(reader.report_exit_code(result), 0)
        self.assertEqual(result["newCallErrorCount"], 0)
        self.assertIn("1947+?", (args.output / "pairs.csv").read_text())
        self.assertNotIn("PASS delimitado", (args.output / "report.md").read_text())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--audit-root", required=True, type=Path)
    parser.add_argument("--prior-evidence", type=Path)
    parser.add_argument("--prior-archive", type=Path)
    args, rest = parser.parse_known_args()
    ROOT = args.audit_root.resolve()
    PRIOR = args.prior_evidence.resolve() if args.prior_evidence else None
    ARCHIVE = args.prior_archive.resolve() if args.prior_archive else None
    unittest.main(argv=[sys.argv[0], *rest])
