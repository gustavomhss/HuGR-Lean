#!/usr/bin/env python3
"""Offline ordering/provenance controls; optional replay of the failed CI ZIP."""
import argparse
import hashlib
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

from docker_ps_trace import TraceIncomplete, docker_executions, retain_native_trace, trace_arguments

DOCKER = pathlib.Path("/usr/bin/docker")
ARTIFACT = None
OBSERVER_ARTIFACT = None
FAILED_ZIP_SHA256 = "95b030f959c5afa240aa38f7c218de5f1616d84a5a90dca3f523e4412215ac02"
OBSERVER_ZIP_SHA256 = "0554673a208b6c1ce5d2e294c4eab128f281a856d2b04e9d1fa4c41f71c8d5c4"


def string(value):
    return '"' + "".join("\\x" + format(byte, "02x") for byte in value) + '"'


def launch(path=b"/usr/bin/docker"):
    return "execve(" + string(path) + ", [" + string(path.rsplit(b"/", 1)[-1]) + ", " + string(b"ps") + "], 0x123 /* 1 var */) = 0"


def clone(child, flags="CLONE_VM|CLONE_FILES|CLONE_SIGHAND|CLONE_THREAD"):
    return f"clone3({{flags={flags}, exit_signal=0, stack=0x123, stack_size=4096}}, 88) = {child}"


def write(value, fd=1, returned=None):
    return f"write({fd}, {string(value)}, {len(value)}) = {len(value) if returned is None else returned}"


def native(body):
    return [(10, launch()), (10, clone(11)), (10, clone(12)), *body, (10, "exit_group(0) = ?")]


class NativeTraceTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="lean-docker-trace-test-")
        self.addCleanup(self.temp.cleanup)
        self.area = pathlib.Path(self.temp.name)
        self.prefix = self.area / "native.strace"

    def shared(self, rows, clocks=None):
        self.prefix.write_text("".join(
            f"{pid} {clocks[i] if clocks else '1.' + format(i, '06d')} {body}\n"
            for i, (pid, body) in enumerate(rows)))
        return self.prefix

    def legacy(self, rows):
        by_pid = {}
        for i, (pid, body) in enumerate(rows):
            by_pid.setdefault(pid, []).append(f"1.{i:06d} {body}\n")
        for pid, lines in by_pid.items():
            pathlib.Path(str(self.prefix) + "." + str(pid)).write_text("".join(lines))
        return self.prefix

    def source(self):
        result = docker_executions(self.prefix, DOCKER)
        self.assertEqual(len(result), 1)
        return result[0]

    def test_completed_writes_migrate_between_proven_threads(self):
        self.shared(native([(11, write(b"CONTAINER ID")), (12, write(b"   IMAGE\n"))]))
        source = self.source()
        self.assertEqual(source["stdout"], b"CONTAINER ID   IMAGE\n")
        self.assertEqual(source["stderr"], b"")
        self.assertEqual(source["threads"], [10, 11, 12])
        self.assertEqual(source["status"], 0)

    def test_recorder_order_does_not_sort_wall_clock_timestamps(self):
        rows = native([(11, write(b"first")), (12, write(b"second"))])
        self.shared(rows, [f"{len(rows)-i}.000000" for i in range(len(rows))])
        self.assertEqual(self.source()["stdout"], b"firstsecond")

    def test_resumed_write_must_finish_before_the_next_write(self):
        self.shared(native([(11, f"write(1, {string(b'A')}, 1 <unfinished ...>"),
                            (12, "--- SIGURG {si_signo=SIGURG, si_code=SI_TKILL} ---"),
                            (11, "<... write resumed>) = 1"), (12, write(b"B"))]))
        self.assertEqual(self.source()["stdout"], b"AB")

    def test_resumed_group_exit_preserves_status_and_raw_record_boundaries(self):
        self.shared([(10, launch()), (10, write(b"A")),
                     (10, "exit_group(7 <unfinished ...>"), (10, "<... exit_group resumed>) = ?")])
        original = self.prefix.read_bytes()
        source = self.source()
        self.assertEqual((source["stdout"], source["status"]), (b"A", 7))
        self.assertEqual(source["traceBoundary"]["records"], [(10, 0), (10, 1), (10, 2), (10, 3)])
        retained = self.area / "retained.strace"
        retain_native_trace(self.prefix, retained, [source])
        self.assertEqual(retained.read_bytes(), original)
        self.assertEqual(self.prefix.read_bytes(), original)

    def test_resumed_thread_exit_closes_its_writer_generation(self):
        rows = [(11, write(b"A")), (11, "exit(0 <unfinished ...>"), (11, "<... exit resumed>) = ?")]
        self.shared(native([*rows, (12, write(b"B"))]))
        self.assertEqual(self.source()["stdout"], b"AB")
        self.shared(native([*rows, (11, write(b"late"))]))
        with self.assertRaisesRegex(AssertionError, "lacks observed process/thread origin"):
            self.source()

    def test_resumed_output_descriptor_closes_cannot_escape_identity_checks(self):
        for fd in (1, 2):
            with self.subTest(fd=fd):
                self.shared(native([(11, f"close({fd} <unfinished ...>"),
                                    (11, "<... close resumed>) = 0"), (12, write(b"A"))]))
                with self.assertRaisesRegex(AssertionError, "Native output descriptor closed"):
                    self.source()

    def test_unfinished_delimiter_is_exact_without_whitespace_normalization(self):
        for entry, resumed, message in [
            ("exit_group(0<unfinished ...>", "<... exit_group resumed>) = ?", "Malformed unfinished"),
            ("exit_group(0  <unfinished ...>", "<... exit_group resumed>) = ?", "Unknown event"),
            ("exit_group(0 <unfinished ...>", "<... exit resumed>) = ?", "Unmatched resumed"),
        ]:
            with self.subTest(entry=entry, resumed=resumed):
                self.shared([(10, launch()), (10, entry), (10, resumed)])
                with self.assertRaisesRegex(AssertionError, message):
                    self.source()

    def test_unknown_unfinished_entry_without_own_observer_receipt_stays_incomplete(self):
        self.shared(native([(11, "???( <unfinished ...>")]))
        with self.assertRaises(TraceIncomplete):
            self.source()

    def test_overlapping_writes_are_rejected_in_both_return_orders(self):
        for first_return in (11, 12):
            with self.subTest(first_return=first_return):
                second_return = 23 - first_return
                self.shared(native([(11, f"write(1, {string(b'A')}, 1 <unfinished ...>"),
                                    (12, f"write(1, {string(b'B')}, 1 <unfinished ...>"),
                                    (first_return, "<... write resumed>) = 1"),
                                    (second_return, "<... write resumed>) = 1")]))
                with self.assertRaisesRegex(AssertionError, "Overlapping native output writes"):
                    self.source()

    def test_complete_second_write_does_not_hide_first_pending_write(self):
        self.shared(native([(11, f"write(1, {string(b'A')}, 1 <unfinished ...>"),
                            (12, write(b"B")), (11, "<... write resumed>) = 1")]))
        with self.assertRaisesRegex(AssertionError, "Overlapping native output writes"):
            self.source()

    def test_separate_streams_are_not_concatenated_or_ordered_together(self):
        self.shared(native([(11, f"write(1, {string(b'A')}, 1 <unfinished ...>"),
                            (12, write(b"error", fd=2)), (11, "<... write resumed>) = 1")]))
        self.assertEqual((self.source()["stdout"], self.source()["stderr"]), (b"A", b"error"))

    def test_incomplete_and_mismatched_resumes_decline(self):
        cases = [([(11, f"write(1, {string(b'A')}, 1 <unfinished ...>")], TraceIncomplete),
                 ([(11, "<... write resumed>) = 1")], AssertionError),
                 ([(11, f"write(1, {string(b'A')}, 1 <unfinished ...>"),
                   (11, "<... writev resumed>) = 1")], AssertionError)]
        for rows, expected in cases:
            with self.subTest(rows=rows):
                self.shared(native(rows))
                with self.assertRaises(expected):
                    self.source()

    def test_partial_line_and_missing_exit_remain_incomplete(self):
        self.shared(native([(11, write(b"A"))]))
        self.prefix.write_text(self.prefix.read_text().removesuffix("\n"))
        with self.assertRaises(TraceIncomplete):
            self.source()
        self.shared(native([(11, write(b"A"))])[:-1])
        with self.assertRaises(TraceIncomplete):
            self.source()

    def test_write_cannot_cross_group_exit(self):
        self.shared([(10, launch()), (10, clone(11)),
                     (11, f"write(1, {string(b'A')}, 1 <unfinished ...>"),
                     (10, "exit_group(0) = ?"), (11, "<... write resumed>) = 1")])
        with self.assertRaisesRegex(AssertionError, "crosses the exit boundary"):
            self.source()

    def test_legacy_multiwriter_trace_is_not_retroactively_certified(self):
        self.legacy(native([(11, write(b"CONTAINER ID")), (12, write(b"   IMAGE\n"))]))
        with self.assertRaisesRegex(AssertionError, "Ambiguous multiple native writers"):
            self.source()

    def test_legacy_single_writer_is_compatible(self):
        self.legacy(native([(11, write(b"A")), (11, write(b"B"))]))
        self.assertEqual(self.source()["stdout"], b"AB")

    def test_mixed_capture_formats_are_rejected(self):
        rows = native([(11, write(b"A"))])
        self.shared(rows)
        self.legacy(rows)
        with self.assertRaisesRegex(AssertionError, "Mixed shared"):
            self.source()

    def test_missing_clone_receipt_cannot_supply_output(self):
        self.shared([(10, launch()), (11, write(b"orphan")), (10, "exit_group(0) = ?")])
        with self.assertRaisesRegex(AssertionError, "lacks observed process/thread origin"):
            self.source()

    def test_foreign_process_creation_and_private_descriptor_threads_decline(self):
        for creation in ["fork() = 11", "vfork() = 11", clone(11, "CLONE_VM|CLONE_FILES"),
                         clone(11, "CLONE_VM|CLONE_SIGHAND|CLONE_THREAD")]:
            with self.subTest(creation=creation):
                self.shared([(10, launch()), (10, creation), (11, write(b"A")), (10, "exit_group(0) = ?")])
                with self.assertRaisesRegex(AssertionError, "forked or split descriptors"):
                    self.source()

    def test_native_exec_replacement_declines(self):
        self.shared(native([(11, launch(b"/bin/foreign")), (11, write(b"A"))]))
        with self.assertRaises(AssertionError):
            self.source()

    def test_native_thread_exit_is_observed_and_tid_reuse_declines(self):
        self.shared(native([(11, write(b"A")), (11, "exit(0) = ?"), (12, write(b"B"))]))
        self.assertEqual(self.source()["stdout"], b"AB")
        self.shared(native([(11, "exit(0) = ?"), (10, clone(11)), (11, write(b"reused"))]))
        with self.assertRaisesRegex(AssertionError, "TID reused"):
            self.source()

    def test_partial_write_and_writev_use_returned_byte_count(self):
        vector = f"writev(1, [{{iov_base={string(b'abc')}, iov_len=3}}, {{iov_base={string(b'def')}, iov_len=3}}], 2) = 4"
        self.shared(native([(11, write(b"XYignored", returned=2)), (12, vector), (11, write(b"ignored", returned=0))]))
        self.assertEqual(self.source()["stdout"], b"XYabcd")

    def test_exact_sigurg_restart_counts_only_the_successful_write(self):
        interrupted = write(b"AB", returned="? ERESTARTSYS (To be restarted if SA_RESTART is set)")
        signal = "--- SIGURG {si_signo=SIGURG, si_code=SI_TKILL, si_pid=10, si_uid=1001} ---"
        self.shared(native([(11, interrupted), (11, signal), (12, write(b"C")),
                            (11, write(b"AB"))]))
        original = self.prefix.read_bytes()
        source = self.source()
        self.assertEqual(source["stdout"], b"CAB")
        retained = self.area / "restart.strace"
        retain_native_trace(self.prefix, retained, [source])
        self.assertEqual(retained.read_bytes(), original)
        self.assertEqual(docker_executions(retained, DOCKER)[0]["stdout"], b"CAB")

    def test_restart_mutations_fail_closed(self):
        interrupted = write(b"AB", returned="? ERESTARTSYS (To be restarted if SA_RESTART is set)")
        signal = "--- SIGURG {si_signo=SIGURG, si_code=SI_TKILL, si_pid=10, si_uid=1001} ---"
        for rows in [
            [(11, interrupted)],
            [(11, interrupted), (11, write(b"AB"))],
            [(11, interrupted), (11, signal.replace("si_pid=10,", "si_pid=99,")), (11, write(b"AB"))],
            [(11, interrupted), (11, signal.replace("SIGURG", "SIGUSR1")), (11, write(b"AB"))],
            [(11, interrupted), (11, signal), (12, write(b"AB"))],
            [(11, interrupted), (11, signal), (11, write(b"AC"))],
            [(11, interrupted), (11, signal), (11, write(b"AB", fd=2))],
            [(11, interrupted), (11, signal), (11, write(b"AB", returned=1))],
            [(11, interrupted), (11, signal), (11, "close(7) = 0"), (11, write(b"AB"))],
            [(11, interrupted.replace(", 2)", ", 3)")), (11, signal), (11, write(b"AB"))],
        ]:
            with self.subTest(rows=rows):
                self.shared(native(rows))
                with self.assertRaises(AssertionError):
                    self.source()
        self.prefix.unlink()
        self.legacy(native([(11, interrupted), (11, signal), (11, write(b"AB"))]))
        with self.assertRaises(AssertionError):
            self.source()

    def test_failed_restarted_truncated_and_oversized_writes_decline(self):
        bad = [write(b"A", returned="-1 EPIPE (Broken pipe)"), write(b"A", returned=2),
               write(b"A", returned="? ERESTARTSYS (To be restarted)"),
               f"write(1, {string(b'A')}..., 10) = 10", f"write(1, {string(b'A')}, 10) = 1",
               f"writev(1, [{{iov_base={string(b'A')}, iov_len=2}}], 1) = 1"]
        for body in bad:
            with self.subTest(body=body):
                self.shared(native([(11, body)]))
                with self.assertRaises(AssertionError):
                    self.source()

    def test_output_descriptor_identity_cannot_change(self):
        for body in ["close(1) = 0", "close_range(0, 1024, 0) = 0", "dup(7) = 1",
                     "dup2(7, 2) = 2", "dup3(7, 1, O_CLOEXEC) = 1",
                     "fcntl(7, F_DUPFD_CLOEXEC, 1) = 1", "unshare(CLONE_FILES) = 0",
                     "close_range(3, 1024, CLOSE_RANGE_UNSHARE) = 0"]:
            with self.subTest(body=body):
                self.shared(native([(11, body), (12, write(b"A"))]))
                with self.assertRaises(AssertionError):
                    self.source()

    def test_unrelated_descriptors_are_observed_without_becoming_output(self):
        self.shared(native([(11, "close(7) = 0"), (11, "close_range(3, 1024, 0) = 0"),
                            (11, "fcntl(1, F_GETFL) = 0x1 (flags O_WRONLY)"), (11, "dup2(1, 8) = 8"), (12, write(b"A"))]))
        self.assertEqual(self.source()["stdout"], b"A")

    def test_retention_excludes_foreign_host_and_later_reused_tid(self):
        rows = [(50, launch(b"/bin/bash")), (50, "fork() = 10"), *native([
            (50, write(b"PRIVATE-HOST-DATA")), (11, write(b"native")), (12, write(b"-output"))]),
            (50, "fork() = 11"), (11, launch(b"/bin/foreign")), (11, write(b"PRIVATE-LATER-GENERATION")),
            (11, "exit_group(0) = ?"), (50, "exit_group(0) = ?")]
        self.shared(rows)
        sources = docker_executions(self.prefix, DOCKER)
        self.assertEqual(sources[0]["stdout"], b"native-output")
        retained = self.area / "retained.strace"
        retain_native_trace(self.prefix, retained, sources)
        kept = retained.read_text()
        self.assertNotIn(string(b"PRIVATE-HOST-DATA"), kept)
        self.assertNotIn(string(b"PRIVATE-LATER-GENERATION"), kept)
        self.assertEqual(docker_executions(retained, DOCKER)[0]["stdout"], b"native-output")

    def test_retention_excludes_prior_foreign_generation_of_later_native_tid(self):
        self.shared([(50, launch(b"/bin/bash")), (50, "fork() = 10"), (10, launch()),
                     (50, "fork() = 11"), (11, launch(b"/bin/foreign")),
                     (11, write(b"PRIVATE-EARLIER-GENERATION")), (11, "exit_group(0) = ?"),
                     (10, clone(11)), (11, write(b"native")), (10, "exit_group(0) = ?"),
                     (50, "exit_group(0) = ?")])
        sources = docker_executions(self.prefix, DOCKER)
        self.assertEqual(sources[0]["stdout"], b"native")
        retained = self.area / "retained.strace"
        retain_native_trace(self.prefix, retained, sources)
        self.assertNotIn(string(b"PRIVATE-EARLIER-GENERATION"), retained.read_text())
        self.assertEqual(docker_executions(retained, DOCKER)[0]["stdout"], b"native")

    def test_legacy_retention_excludes_both_foreign_generations(self):
        self.legacy([(50, launch(b"/bin/bash")), (50, "fork() = 10"), (10, launch()),
                     (50, "fork() = 11"), (11, launch(b"/bin/foreign")),
                     (11, write(b"PRIVATE-BEFORE")), (11, "exit_group(0) = ?"),
                     (10, clone(11)), (11, write(b"native")), (10, "exit_group(0) = ?"),
                     (50, "fork() = 11"), (11, launch(b"/bin/foreign")),
                     (11, write(b"PRIVATE-AFTER")), (11, "exit_group(0) = ?"), (50, "exit_group(0) = ?")])
        sources = docker_executions(self.prefix, DOCKER)
        self.assertEqual(sources[0]["stdout"], b"native")
        retained = self.area / "retained.strace"
        retain_native_trace(self.prefix, retained, sources)
        kept = pathlib.Path(str(retained) + ".11").read_text()
        self.assertNotIn(string(b"PRIVATE-BEFORE"), kept)
        self.assertNotIn(string(b"PRIVATE-AFTER"), kept)
        self.assertEqual(docker_executions(retained, DOCKER)[0]["stdout"], b"native")

    def test_launch_flags_observe_shared_order_and_identity_boundaries(self):
        flags = trace_arguments(self.prefix)
        self.assertIn("-f", flags)
        self.assertNotIn("-ff", flags)
        self.assertFalse(any("status=" in arg or arg in ("-z", "-Z") for arg in flags))
        traced = next(arg for arg in flags if arg.startswith("trace=")).removeprefix("trace=").split(",")
        for name in ("clone", "clone3", "fork", "vfork", "exit", "exit_group", "write", "writev", "close", "dup2", "execveat"):
            self.assertIn(name, traced)

    def test_live_linux_recorder_with_two_sequential_threads(self):
        tracer = shutil.which("strace")
        if sys.platform != "linux" or not tracer:
            self.skipTest("Linux strace is unavailable")
        code = "import os,threading; t=threading.Thread(target=lambda:os.write(1,b'CONTAINER ID')); t.start(); t.join(); os.write(1,b'   IMAGE\\n')"
        child = subprocess.run([tracer, *trace_arguments(self.prefix), sys.executable, "-B", "-c", code],
                               capture_output=True, timeout=10)
        if child.returncode and b"Operation not permitted" in child.stderr and b"ptrace" in child.stderr:
            self.skipTest("Local environment denies ptrace; offline controls remain required")
        self.assertEqual(child.returncode, 0, child.stderr.decode(errors="replace"))
        source = docker_executions(self.prefix, pathlib.Path(sys.executable))[0]
        self.assertEqual(source["stdout"], child.stdout)
        self.assertEqual(source["stdout"], b"CONTAINER ID   IMAGE\n")
        self.assertGreaterEqual(len(source["threads"]), 2)

    def test_preserved_failed_ci_zip_stays_incomplete(self):
        if ARTIFACT is None:
            self.skipTest("Supply --preserved-artifact-zip to replay run 47820113044 without editing it")
        before = ARTIFACT.read_bytes()
        self.assertEqual(hashlib.sha256(before).hexdigest(), FAILED_ZIP_SHA256)
        with zipfile.ZipFile(ARTIFACT) as archive:
            names = [name for name in archive.namelist() if name.startswith("terminal-on.strace.") and name.rsplit(".", 1)[1].isdigit()]
            self.assertTrue(names)
            for name in names:
                (self.area / name).write_bytes(archive.read(name))
        with self.assertRaisesRegex(AssertionError, "Ambiguous multiple native writers"):
            docker_executions(self.area / "terminal-on.strace", DOCKER)
        self.assertEqual(ARTIFACT.read_bytes(), before)

    def test_observer_ci_zip_replays_without_relabeling_the_failed_run(self):
        if OBSERVER_ARTIFACT is None:
            self.skipTest("Supply --observer-artifact-zip to replay run 47846547138 without editing it")
        before = OBSERVER_ARTIFACT.read_bytes()
        self.assertEqual(hashlib.sha256(before).hexdigest(), OBSERVER_ZIP_SHA256)
        with zipfile.ZipFile(OBSERVER_ARTIFACT) as archive:
            for name in archive.namelist():
                self.assertEqual(pathlib.PurePosixPath(name).name, name)
                (self.area / name).write_bytes(archive.read(name))
        receipt = (self.area / "receipt.json").read_bytes()
        self.assertEqual(json.loads(receipt)["captureState"], "incomplete")
        for label in ("terminal-off", "terminal-on"):
            sources = docker_executions(self.area / (label + ".strace"), DOCKER)
            self.assertEqual([source["argv"] for source in sources],
                             [["docker", "ps"], ["docker", "ps", "-a"], ["docker", "ps", "--all"]])
            for name, source in zip(("ps", "ps-a", "ps-all"), sources):
                self.assertEqual(source["status"], 0)
                self.assertEqual(source["stderr"], b"")
                saved = self.area / (label + "-" + name + ".native.stdout")
                if saved.exists():
                    self.assertEqual(source["stdout"], saved.read_bytes())
            if label == "terminal-on":
                certificates = sources[-1]["observerCheckpoint"]["cancelledEntries"]
                self.assertEqual([(item["pid"], item["method"]) for item in certificates], [(39023, "fresh-entry")])
        self.assertEqual((self.area / "receipt.json").read_bytes(), receipt)
        self.assertEqual(OBSERVER_ARTIFACT.read_bytes(), before)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--preserved-artifact-zip", type=pathlib.Path)
    parser.add_argument("--observer-artifact-zip", type=pathlib.Path)
    args, remaining = parser.parse_known_args()
    ARTIFACT = args.preserved_artifact_zip
    OBSERVER_ARTIFACT = args.observer_artifact_zip
    unittest.main(argv=[sys.argv[0], *remaining])
