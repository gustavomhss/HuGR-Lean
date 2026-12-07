#!/usr/bin/env python3
"""Strict legacy MCP terminal-record regression and optional immutable CI replay."""
import argparse
import hashlib
import importlib.util
import pathlib
import sys
import tempfile
import unittest
import zipfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from docker_ps_trace import TraceIncomplete, events

ARTIFACT = None
ORIGINAL_SHA256 = "82b8af2e9e5509b47e63d0f77f69b05d04cf12953ca4da1f6e1fa7716110016c"
ENTRY = "exit_group(0 <unfinished ...>"
TERMINAL = "+++ exited with 0 +++"


class LegacyMCPExitTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="lean-mcp-trace-test-")
        self.addCleanup(temp.cleanup)
        self.area = pathlib.Path(temp.name)
        self.prefix = self.area / "producer.strace"

    def trace(self, rows, *, shared=False, clocks=None):
        path = self.prefix if shared else pathlib.Path(str(self.prefix) + ".4428")
        path.write_text("".join(
            (("4428 " if shared else "") +
             (clocks[i] if clocks else f"1796680624.{696299+i*138:06d}") +
             " " + body + "\n")
            for i, body in enumerate(rows)))
        return path

    def decode(self):
        return events(self.prefix, legacy_mcp_nonreturning_exit=True)

    def test_exact_observed_pair(self):
        path = self.trace([ENTRY, TERMINAL])
        original = path.read_bytes()
        result = self.decode()
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["pid"], 4428)
        self.assertEqual(result[0]["body"], TERMINAL)
        self.assertEqual(result[0]["nonreturningExit"], {
            "entryIndex": 0, "terminalIndex": 1,
            "entry": ENTRY, "terminal": TERMINAL,
        })
        self.assertEqual(path.read_bytes(), original)

    def test_default_decoder_remains_strict(self):
        self.trace([ENTRY, TERMINAL])
        with self.assertRaisesRegex(AssertionError, "New syscall"):
            events(self.prefix)

    def test_shared_decoder_remains_strict(self):
        self.trace([ENTRY, TERMINAL], shared=True)
        with self.assertRaisesRegex(AssertionError, "New syscall"):
            self.decode()

    def test_unfinished_io_cannot_disappear(self):
        for entry in ('read(0,  <unfinished ...>',
                      'write(1, "\\x41", 1 <unfinished ...>',
                      "???( <unfinished ...>"):
            with self.subTest(entry=entry):
                self.trace([entry, TERMINAL])
                with self.assertRaisesRegex(AssertionError, "New syscall"):
                    self.decode()

    def test_exit_status_and_grammar_must_match_observed_pair(self):
        for entry, terminal in [
            ("exit_group(1 <unfinished ...>", TERMINAL),
            (ENTRY, "+++ exited with 1 +++"),
            (ENTRY, "+++ killed by SIGKILL +++"),
            ("exit_group(0  <unfinished ...>", TERMINAL),
            ("exit(0 <unfinished ...>", TERMINAL),
        ]:
            with self.subTest(entry=entry, terminal=terminal):
                self.trace([entry, terminal])
                with self.assertRaisesRegex(AssertionError, "New syscall"):
                    self.decode()

    def test_intervening_signal_or_syscall_declines(self):
        for intervening in ["--- SIGURG {si_signo=SIGURG} ---",
                            'write(1, "\\x41", 1) = 1']:
            with self.subTest(intervening=intervening):
                self.trace([ENTRY, intervening, TERMINAL])
                with self.assertRaisesRegex(AssertionError, "New syscall"):
                    self.decode()

    def test_late_record_declines(self):
        for late in [TERMINAL, '<... exit_group resumed>) = ?',
                     'write(1, "\\x41", 1) = 1']:
            with self.subTest(late=late):
                self.trace([ENTRY, TERMINAL, late])
                with self.assertRaisesRegex(AssertionError, "Record after"):
                    self.decode()

    def test_terminal_cannot_precede_entry_clock(self):
        self.trace([ENTRY, TERMINAL], clocks=["1796680624.696437", "1796680624.696299"])
        with self.assertRaisesRegex(AssertionError, "Reversed"):
            self.decode()

    def test_missing_terminal_remains_incomplete(self):
        self.trace([ENTRY])
        with self.assertRaises(TraceIncomplete):
            self.decode()

    def test_normal_resumed_exit_unchanged(self):
        self.trace([ENTRY, "<... exit_group resumed>) = ?", TERMINAL])
        result = self.decode()
        self.assertEqual([x["body"] for x in result], ["exit_group(0) = ?", TERMINAL])
        self.assertTrue(all("nonreturningExit" not in x for x in result))

    def test_cross_tid_terminal_does_not_close_pending(self):
        self.trace([ENTRY])
        pathlib.Path(str(self.prefix) + ".4429").write_text(
            "1796680624.696437 " + TERMINAL + "\n")
        with self.assertRaises(TraceIncomplete):
            self.decode()

    def test_original_capture_replay(self):
        if ARTIFACT is None:
            self.skipTest("Optional immutable run 47928408427 ZIP not supplied")
        original = ARTIFACT.read_bytes()
        self.assertEqual(hashlib.sha256(original).hexdigest(), ORIGINAL_SHA256)
        prefix = "observed-native/proof/copy-versions/producer.strace."
        report = "observed-native/automatic-host-2HL1bJ/report.json"
        with zipfile.ZipFile(ARTIFACT) as archive:
            self.assertIsNone(archive.testzip())
            names = sorted(n for n in archive.namelist() if n.startswith(prefix))
            self.assertEqual(len(names), 11)
            for name in names:
                self.assertTrue(name.removeprefix(prefix).isdigit())
                (self.area / pathlib.PurePosixPath(name).name).write_bytes(archive.read(name))
            host = self.area / "host.json"
            host.write_bytes(archive.read(report))
        with self.assertRaisesRegex(AssertionError, "New syscall before pending return"):
            events(self.prefix)
        spec = importlib.util.spec_from_file_location(
            "mcp_trace", pathlib.Path(__file__).with_name("mcp-trace.py"))
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        receipt = module.prove(self.prefix,
            "/home/runner/work/_temp/observed-producers/kafka-mcp",
            "w0-multihop", host, self.area)
        self.assertEqual(receipt["nativeToolCalls"], 1)
        self.assertTrue(receipt["argumentsUnchanged"])
        self.assertTrue(receipt["producerPacketEqualsBeforeHook"])
        self.assertTrue(receipt["completeObservedLifetime"])
        self.assertEqual(receipt["nonreturningExitBoundaries"], [{
            "pid": 4428, "entryIndex": 1, "terminalIndex": 2,
            "entry": ENTRY, "terminal": TERMINAL,
        }])
        self.assertEqual(ARTIFACT.read_bytes(), original)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--artifact", type=pathlib.Path)
    options, rest = parser.parse_known_args()
    ARTIFACT = options.artifact
    unittest.main(argv=[sys.argv[0], *rest], verbosity=2)
