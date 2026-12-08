"""Fault tests for the acceptance proof. No provider, model, shell or gh is executed."""
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("gh_harness",
    Path(__file__).resolve().parent.parent / "scripts/gh-actions-opencode-smoke.py")
harness = importlib.util.module_from_spec(spec)
spec.loader.exec_module(harness)


class HarnessProof(unittest.TestCase):
    def setUp(self):
        self.area = tempfile.TemporaryDirectory(prefix="gh-harness-oracle-")
        self.addCleanup(self.area.cleanup)
        self.root = Path(self.area.name)
        self.native, self.node = self.root / "gh", self.root / "node"
        self.lean = self.root / "installed/dist/cli/index.js"
        self.lean.parent.mkdir(parents=True)
        self.entry = self.lean.with_name("global-run.js")
        self.global_root = self.root / "config/hugr-lean/global"
        self.shim = self.global_root / "bin/gh"
        self.shim.parent.mkdir(parents=True)
        self.enabled = self.global_root / "enabled"
        for file in (self.native, self.node, self.lean, self.entry, self.shim, self.enabled):
            file.write_text("controlled proof fixture\n")
        self.argv = [str(self.node), str(self.entry), str(self.enabled), "gh", str(self.native), *harness.ARGV]
        self.trace = self.root / "exec.trace"

    def event(self, executable, argv, pid=100):
        return f'{pid} execve({json.dumps(str(executable))}, {json.dumps(argv)}, 0x0 /* 0 vars */) = 0\n'

    def chain(self):
        return [self.event(self.shim, ["gh", *harness.ARGV]), self.event(self.node, self.argv),
                self.event(self.native, ["gh", *harness.ARGV])]

    def proof(self, events):
        self.trace.write_text("".join(events))
        return harness.activation_proof(self.trace, self.native, self.node, self.lean, self.global_root)

    def test_exact_installed_activation_chain_is_observed(self):
        proof = self.proof(self.chain())
        self.assertEqual(proof["shimExecutions"], 1)
        self.assertEqual(proof["installedGhCliExecutions"], 1)
        self.assertTrue(proof["sameProcessActivationChain"])
        self.assertEqual(proof["installedGlobalRunSHA256"], harness.SHA(self.entry.read_bytes()))

    def test_native_execution_alone_does_not_prove_activation(self):
        with self.assertRaisesRegex(AssertionError, "activated gh shim"):
            self.proof([self.chain()[-1]])

    def test_unrelated_or_reordered_installed_cli_does_not_prove_traversal(self):
        native_only = self.event(self.native, ["gh", *harness.ARGV], pid=101)
        other = self.argv.copy()
        other[1] = str(self.root / "other/global-run.js")
        for events in ([self.chain()[0], self.event(self.node, other), self.chain()[-1]],
                       [self.chain()[0], self.chain()[1], native_only],
                       [self.chain()[0], self.chain()[-1], self.chain()[1]],
                       [self.chain()[0], self.chain()[1], self.chain()[1], self.chain()[-1]]):
            with self.subTest(events=events), self.assertRaises(AssertionError):
                self.proof(events)

    def test_changed_native_arguments_and_incomplete_traces_are_rejected(self):
        altered = ["gh", *harness.ARGV, "--help"]
        with self.assertRaises(AssertionError):
            self.proof([*self.chain()[:2], self.event(self.native, altered)])
        incomplete = self.chain()[1].replace(") = 0\n", " <unfinished ...>\n")
        with self.assertRaises(AssertionError):
            self.proof([self.chain()[0], incomplete, self.chain()[-1]])

    def test_resumed_execve_and_quoted_brackets_keep_exact_argument_identity(self):
        # The real shell dispatcher contains brackets inside its quoted script.
        extra = self.event("/bin/bash", ["/bin/bash", "-c", '[[ -r "$1" ]] && exec "$@"'])
        call = self.chain()[1]
        before, after = call.split(", 0x0", 1)
        resumed = before + " <unfinished ...>\n100 <... execve resumed>, 0x0" + after
        proof = self.proof([extra, self.chain()[0], resumed, self.chain()[-1]])
        self.assertTrue(proof["sameProcessActivationChain"])

    def test_pending_provider_cannot_return_green_acceptance(self):
        evidence = self.root / "evidence"
        argv = ["gh-actions-opencode-smoke.py", str(self.node), str(self.lean), "--opencode-bin", str(self.native)]
        environment = {"CANDIDATE_SHA": "a" * 40, "EVIDENCE_DIR": str(evidence)}
        with patch.object(sys, "argv", argv), patch.dict(os.environ, environment), contextlib.redirect_stdout(io.StringIO()):
            with patch.object(harness, "prove", side_effect=harness.ProviderUnavailable("controlled unavailable provider")):
                with self.assertRaises(SystemExit) as result:
                    harness.main()
        self.assertNotEqual(result.exception.code, 0, "pending provider must fail the acceptance gate")
        receipt = json.loads((evidence / "opencode-native-receipt.json").read_text())
        self.assertEqual(receipt["status"], "pending_provider")
        self.assertFalse(receipt["nativeToolByteExact"])


if __name__ == "__main__":
    unittest.main()
