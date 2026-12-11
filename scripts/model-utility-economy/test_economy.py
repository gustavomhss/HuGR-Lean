#!/usr/bin/env python3
"""Offline composition and receipt mutation tests; all generations below are synthetic."""
import argparse
import contextlib
from copy import deepcopy
import importlib.util
import io
import json
import os
from pathlib import Path
import re
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("economy_test_reader", Path(__file__).with_name("reconcile.py"))
reader = importlib.util.module_from_spec(spec)
previous = sys.dont_write_bytecode
try:
    sys.dont_write_bytecode = True
    spec.loader.exec_module(reader)
finally:
    sys.dont_write_bytecode = previous
run = reader.run
AUDIT = None


class EconomyCompositionTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="economy-offline-only-")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.task, self.legacy, self.provider = run.load_modules(AUDIT)
        self.cases = [{"id": ident, "native": '{"answer":1,"unused":"offline fixture"}', "lean": '{"answer":1}',
                       "question": "Return JSON with answer from this offline fixture.", "expected": {"answer": 1}} for ident in run.IDS]
        self.cases[1]["lean"] = self.cases[1]["native"]
        self.plan = {**run.SETTINGS, "source": run.BASE, "scheduledTasks": run.schedule(), "casesSha256": run.sha(json.dumps(self.cases)),
                     "executorSha256": run.sha(Path(run.__file__).read_bytes())}
        self.args = SimpleNamespace(audit_root=AUDIT, cases=self.root / "fixtures/cases.json", plan=self.root / "fixtures/plan.json",
                                    package=self.root / "package", output=self.root / "execution")
        run.save(self.args.plan, self.plan)
        self.observed_start = None

    def synthetic_request(self, area, body, secret, state, plan):
        if self.observed_start is None:
            self.observed_start = (state["requests"], state["knownTotalTokens"], set(state["ids"]))
        lean = area.parent.name.endswith("-lean")
        inp, out = (5, 9) if lean else (10, 2)
        response = {"id": "OFFLINE_TEST_GENERATION_" + str(state["requests"]), "model": self.legacy.MODEL, "provider": "Meta",
                    "choices": [{"finish_reason": "stop", "message": {"role": "assistant", "content": '{"answer":1}'}}],
                    "usage": {"prompt_tokens": inp, "completion_tokens": out, "total_tokens": inp + out, "cost": 0,
                              "completion_tokens_details": {"reasoning_tokens": 1}, "prompt_tokens_details": {"cached_tokens": 2}}}
        area.mkdir(parents=True)
        run.save(area / "request.json", body)
        run.save(area / "response.json", response)
        receipt = {"httpStatus": 200, "errorType": None, "elapsedSeconds": 0.01,
                   "requestSha256": run.sha((area / "request.json").read_bytes()), "responseSha256": run.sha((area / "response.json").read_bytes()),
                   "providerUsage": self.provider.usage_of(response), "generationId": response["id"], "model": self.legacy.MODEL, "provider": "Meta"}
        run.save(area / "receipt.json", receipt)
        state["requests"] += 1
        state["knownTotalTokens"] += inp + out
        state["ids"].add(response["id"])
        return response, receipt

    def exercise(self):
        with patch.object(self.task, "request", self.synthetic_request), patch.dict(os.environ, {"OPENROUTER_API_KEY": "OFFLINE_NOT_A_SECRET"}, clear=True), \
                patch.object(run.signal, "signal"), contextlib.redirect_stdout(io.StringIO()):
            status = run.execute(self.args, self.cases, self.plan, self.task, self.provider)
        self.assertEqual(status, 0)
        self.assertEqual((self.args.output / "plan.json").read_bytes(), self.args.plan.read_bytes())
        runtime = run.read(self.args.output / "runtime.json")
        return reader.analyze(self.cases, self.plan, self.args.output, runtime, AUDIT)

    def test_audited_composition_starts_zero_and_keeps_negative_economics(self):
        self.assertIs(self.task.request, self.provider.request)
        self.assertIs(self.task.recover, self.legacy.recover)
        results = self.exercise()
        summary = results["summary"]
        self.assertEqual(self.observed_start, (0, 0, set()))
        self.assertEqual((summary["attemptedCalls"], summary["uniqueGenerationIds"], summary["validPairs"]), (30, 30, 15))
        self.assertEqual(summary["knownUsage"], {"input": 225, "output": 165, "total": 390})
        self.assertEqual(summary["knownSubcounts"], {"reasoning": 30, "cachedInput": 60})
        self.assertEqual(summary["statusCounts"], {"FAIL econômico": 4, "PASS contenção por identidade": 1})
        self.assertEqual(reader.report_exit_code(summary), 0)
        collision = next(case for case in results["cases"] if case["case"] == "native-curl-json-lexemes")
        self.assertEqual(collision["economicGate"], "three_correct_pairs_total_lower")
        self.assertFalse(collision["nativeAndLeanIdentical"])

    def test_tampered_receipt_fails_integrity_and_retains_raw_usage(self):
        self.exercise()
        receipt_path = next(self.args.output.glob("tasks/*/*/call-*/receipt.json"))
        original = receipt_path.read_bytes()
        receipt = run.read(receipt_path)
        receipt["providerUsage"]["total"] += 1
        run.save(receipt_path, receipt)
        runtime = run.read(self.args.output / "runtime.json")
        changed = reader.analyze(self.cases, self.plan, self.args.output, runtime, AUDIT)
        self.assertEqual(reader.report_exit_code(changed["summary"]), 1)
        self.assertEqual(changed["summary"]["knownUsage"]["total"], 390)
        self.assertTrue(any("receipt_usage_disagrees_with_raw" in call["errors"] for call in changed["calls"]))
        receipt_path.write_bytes(original)
        restored = reader.analyze(self.cases, self.plan, self.args.output, runtime, AUDIT)
        self.assertEqual(reader.report_exit_code(restored["summary"]), 0)

    def test_probe_question_oracle_and_declaration_mutations_are_rejected(self):
        original = {case["id"]: case for name in self.legacy.INPUT_HASHES
                    for case in run.read(AUDIT / self.legacy.FIXTURES / name)}
        source = original["summarize-read-recall"]
        declarations = {
            "25": '25: export const previewVisiblePolicy = { batch: "PV-025", minimumCopies: 2, region: "west-fixture-1" };\n',
            "65": '65: export const previewOmittedPolicy = { batch: "PO-065", minimumCopies: 6, region: "east-fixture-3" };\n',
        }
        derived = "".join(declarations.get(line.split(":", 1)[0], line) for line in source["native"].splitlines(keepends=True))
        cases = [deepcopy(source)]
        for ident, name, line, batch, copies, region in (
                ("read-prefix-visible", "previewVisiblePolicy", 25, "PV-025", 2, "west-fixture-1"),
                ("read-prefix-omitted", "previewOmittedPolicy", 65, "PO-065", 6, "east-fixture-3")):
            probe = deepcopy(source)
            probe.update(id=ident, native=derived, question=source["question"].replace("auditPolicy", name),
                         expected={"path": source["expected"]["path"], "line": line, "batch": batch, "minimumCopies": copies, "region": region})
            cases.append(probe)
        collision = deepcopy(original["native-curl-json-lexemes"])
        holdout = deepcopy(collision)
        holdout.update(id="native-curl-json-no-collision", native=re.sub(r'("literal"\s*:\s*)"@1"', r'\1"@99"', holdout["native"]))
        holdout["expected"]["literal"] = "@99"
        cases.extend((holdout, collision))
        run.validate_cases(cases, AUDIT)
        for index in (1, 2):
            for field in ("question", "expected", "native"):
                with self.subTest(case=cases[index]["id"], field=field):
                    changed = deepcopy(cases)
                    if field == "question":
                        changed[index][field] += " Changed task."
                    elif field == "expected":
                        changed[index][field]["region"] = "changed-region"
                    else:
                        altered = derived.replace(cases[index]["expected"]["batch"], "CHANGED-BATCH")
                        changed[1]["native"] = changed[2]["native"] = altered
                    with self.assertRaisesRegex(ValueError, "read probe"):
                        run.validate_cases(changed, AUDIT)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--audit-root", required=True, type=Path)
    args, rest = parser.parse_known_args()
    AUDIT = args.audit_root.resolve()
    unittest.main(argv=[sys.argv[0], *rest])
