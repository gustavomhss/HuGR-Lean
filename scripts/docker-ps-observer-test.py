#!/usr/bin/env python3
"""Offline adversarial controls for observer evidence, never kernel/model calls."""
import argparse
import copy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from docker_ps_trace import TraceIncomplete, docker_executions, events
from docker_ps_terminal import Terminal
from docker_strace_build import ARCHIVE_SHA, ORIGINAL, SOURCE_COMMIT, encoded, sha
from docker_strace_capture import checkpoint, finish, validate_build
from docker_strace_proof import ARCH, CONT, EXIT_STOP, SC_INFO, SYSCALL, SYSGOOD, ObserverIncomplete, cancelled_entries

FAILED_TRACE = None
FAILED_TRACE_SHA = "4b9ca43c85e7f6e79d9660393429edfccce38dd8ce7360631a92b7e6577ded6d"
TRACE = b"11 1.000001 ???( <unfinished ...>\n"
CAPTURE = {"captureId": "a" * 64, "buildId": "b" * 64, "ownerPid": 99,
           "architecture": "x86_64", "system": "Linux", "kernel": "7.0.0-test"}


class Log:
    def __init__(self):
        self.rows, self.gen, self.wait, self.active = [], {}, {}, {}
        self.add("header", 0, schema="hugr-lean/strace-observer/1", captureId=CAPTURE["captureId"], buildId=CAPTURE["buildId"], owner=99)

    def add(self, kind, pid=11, **fields):
        seq = len(self.rows) + 1
        if kind == "alloc":
            self.gen[pid], self.active[pid] = seq, 0
        if kind == "wait":
            self.wait[pid] = seq
            fields.update(result=pid, error=0, options=0x40000000)
        if kind == "dispatch":
            self.active[pid] = fields["wait"]
        row = dict(seq=seq, kind=kind, pid=pid, generation=self.gen.get(pid, 0),
                   activeWait=self.active.get(pid, 0), lastWait=self.wait.get(pid, 0), **fields)
        self.rows.append(row)
        if kind == "drop":
            self.gen[pid], self.active[pid] = 0, 0
        return row

    def stop(self, status=SYSGOOD, event=3, entering=0, pid=11, dispatch=True):
        waited = self.add("wait", pid, status=status)
        if dispatch:
            self.add("dispatch", pid, wait=waited["seq"], status=status, event=event, entering=entering)
        return waited

    def query(self, op=2, kind="probe", pid=11, **overrides):
        fields = dict(request=SC_INFO, result=33 if op == 2 else 80, error=0,
                      bytes=33 if op == 2 else 80, op=op, arch=ARCH, seccomp=0, tgid=10)
        fields.update(dict(rval=8, isError=0) if op == 2 else dict(nr=1))
        if op == 255:
            fields.update(result=-1, error=3, bytes=0, arch=0, seccomp=-1, tgid=-1)
            fields.pop("nr", None)
        fields.update(overrides)
        return self.add(kind, pid, **fields)

    def resume(self, request=SYSCALL, **fields):
        return self.add("ptrace", request=request, result=0, error=0, signal=0, **fields)

    def raw(self):
        return b"".join(encoded(row) for row in self.rows)


def fixture(*, fresh_entry=False, queued_terminal=False, exit_stop=False, entry_hook=None,
            before_hook=None, after_hook=None, anchor=True, filter_pending=False):
    log = Log()
    log.add("alloc")
    if filter_pending:
        log.add("alloc", 12)
        log.stop(entering=1, pid=12)
        log.query(1, pid=12, nr=317)
    if anchor:
        log.stop()
        log.query()
        if before_hook:
            before_hook(log)
        log.resume()
    entry = log.stop(entering=1, dispatch=False)
    if queued_terminal:
        terminal = log.stop(status=0, event=7, entering=0, dispatch=False)
    log.add("dispatch", wait=entry["seq"], status=SYSGOOD, event=3, entering=1)
    log.query(1 if fresh_entry else 255)
    if entry_hook:
        entry_hook(log)
    log.query(255, kind="ptrace")
    log.add("unavailable", offset=TRACE.index(b"???(") + 4, result=-1, unknown=1)
    if after_hook:
        after_hook(log)
    if exit_stop:
        log.stop(EXIT_STOP, 9, 0)
        log.resume(CONT)
    if not queued_terminal:
        terminal = log.stop(status=0, event=7, entering=0, dispatch=False)
    log.add("dispatch", wait=terminal["seq"], status=0, event=7, entering=0)
    log.add("drop")
    return log


class ObserverProofTest(unittest.TestCase):
    def check(self, log, capture=CAPTURE, trace=TRACE):
        return cancelled_entries(trace, log.raw(), capture)

    def reject(self, log, pattern=None, **kwargs):
        with self.assertRaises((AssertionError, ObserverIncomplete)) as failure:
            self.check(log, **kwargs)
        if pattern:
            self.assertRegex(str(failure.exception), pattern)

    def test_exit_anchor_proves_unresumed_entry(self):
        proof = self.check(fixture())[0]
        self.assertEqual(proof["method"], "fresh-exit-next-stop")

    def test_fresh_entry_needs_no_inferred_alternation(self):
        proof = self.check(fixture(fresh_entry=True, anchor=False))[0]
        self.assertEqual(proof["method"], "fresh-entry")

    def test_kernel_terminal_wait_may_be_queued_before_failed_decode(self):
        proof = self.check(fixture(queued_terminal=True))[0]
        self.assertLess(proof["terminalWait"], proof["failedQuery"])

    def test_resume_of_later_exit_stop_is_distinct_from_unknown_entry(self):
        self.check(fixture(exit_stop=True))

    def test_no_anchor_or_unfiltered_kernel_receipt(self):
        self.reject(fixture(anchor=False), "No prior exit anchor")
        for field, value in (("op", 1), ("bytes", 32), ("error", 3), ("arch", 0), ("seccomp", 2), ("tgid", -1)):
            log = fixture()
            next(r for r in log.rows if r["kind"] == "probe")[field] = value
            self.reject(log)

    def test_current_fresh_exit_cannot_be_classified_as_entry(self):
        log = fixture(fresh_entry=True)
        [r for r in log.rows if r["kind"] == "probe"][-1].update(op=2, bytes=33, result=33)
        self.reject(log)

    def test_all_restart_operators_from_unknown_entry_are_rejected(self):
        for request in (7, 9, 17, 24, 31, 32, 0x4208):
            with self.subTest(request=request):
                self.reject(fixture(after_hook=lambda log: log.resume(request)), "Unknown entry was resumed")

    def test_failed_or_signalled_exit_restart_cannot_anchor_alternation(self):
        for field, value in (("result", -1), ("error", 3), ("signal", 15), ("request", CONT)):
            log = fixture()
            next(r for r in log.rows if r["kind"] == "ptrace" and r["request"] == SYSCALL)[field] = value
            self.reject(log, "successful PTRACE_SYSCALL")

    def test_register_mutation_invalidates_no_resume_proof(self):
        self.reject(fixture(after_hook=lambda log: log.add("ptrace", request=13, result=0, error=0)), "changed unknown-stop state")

    def test_real_query_cannot_be_replaced_by_a_cached_or_stale_number(self):
        for field, value in (("bytes", 80), ("op", 1), ("error", 5), ("result", 80)):
            log = fixture()
            next(r for r in log.rows if r["kind"] == "ptrace" and r["request"] == SC_INFO)[field] = value
            self.reject(log)

    def test_later_conflicting_query_is_rejected(self):
        self.reject(fixture(after_hook=lambda log: log.query(2, kind="ptrace")), "Repeated or missing query")

    def test_pending_tsync_and_prctl_calls_in_another_thread_are_rejected(self):
        self.reject(fixture(filter_pending=True), "filter-capable syscall")
        def install(log):
            log.add("alloc", 12)
            log.stop(pid=12, entering=1)
            log.query(1, pid=12, nr=157)
        self.reject(fixture(before_hook=install), "filter-capable syscall")

    def test_failed_probe_in_another_thread_cannot_hide_filter_install(self):
        def uncertain(log):
            log.add("alloc", 12)
            log.stop(pid=12, entering=1)
            log.query(255, pid=12)
            # A later upstream success cannot retroactively freshen the probe.
            log.query(1, kind="ptrace", pid=12, nr=317)
        self.reject(fixture(before_hook=uncertain), "filter-capable syscall")

    def test_x32_and_unqualified_numbers_cannot_bypass_tsync_guard(self):
        for number in (0x40000000 + 157, 0x40000000 + 317, 512, 0xFFFFFFFFFFFFFFFF):
            log = fixture(filter_pending=True)
            next(r for r in log.rows if r["kind"] == "probe" and r["pid"] == 12)["nr"] = number
            self.reject(log, "filter-capable syscall")

    def test_missing_reordered_and_cross_generation_receipts_are_rejected(self):
        log = fixture()
        del log.rows[3]
        self.reject(log, "Missing or reordered")
        log = fixture()
        next(r for r in log.rows if r["kind"] == "unavailable")["generation"] += 1
        self.reject(log, "generation")
        log = fixture()
        next(r for r in log.rows if r["kind"] == "ptrace" and r["request"] == SC_INFO)["activeWait"] -= 1
        self.reject(log, "active stop")

    def test_terminal_stop_without_death_is_not_completion(self):
        log = fixture(exit_stop=True)
        log.rows = log.rows[:next(i for i, r in enumerate(log.rows) if r["kind"] == "wait" and r["status"] == 0)]
        self.reject(log, "terminal wait")
        log = fixture()
        log.rows.pop()
        self.reject(log, "generation closure")

    def test_signal_exec_seccomp_between_unknown_and_exit_are_rejected(self):
        for status, event in ((0xA7F, 4), (0x4057F, 8), (0x7057F, 10)):
            self.reject(fixture(after_hook=lambda log: log.stop(status, event, 0)), "intervening nonterminal")

    def test_fresh_exit_requires_literally_next_wait_for_that_tid(self):
        self.reject(fixture(before_hook=lambda log: log.stop(0xA7F, 4, 1)), "Intervening non-syscall")

    def test_trace_capture_owner_and_build_binding(self):
        for field, value in (("captureId", "c" * 64), ("buildId", "c" * 64), ("ownerPid", 100), ("kernel", "4.7"), ("architecture", "aarch64")):
            self.reject(fixture(), capture=dict(CAPTURE, **{field: value}))
        self.reject(fixture(), trace=TRACE.replace(b"11 ", b"12 "))
        log = fixture()
        next(r for r in log.rows if r["kind"] == "unavailable")["offset"] -= 1
        self.reject(log, "exact trace bytes")

    def test_truncated_sidecar_never_yields_a_certificate(self):
        with self.assertRaises(ObserverIncomplete):
            cancelled_entries(TRACE, fixture().raw()[:-1], CAPTURE)

    def test_live_observer_ahead_of_trace_is_incomplete(self):
        with self.assertRaises(ObserverIncomplete):
            cancelled_entries(TRACE[:5], fixture().raw(), CAPTURE)
        with self.assertRaises(ObserverIncomplete):
            cancelled_entries(TRACE[:-1], fixture().raw(), CAPTURE)

    def test_missing_probe_and_duplicate_fields_cannot_hide_events(self):
        log = fixture()
        first = next(r for r in log.rows if r["kind"] == "probe")
        first["kind"] = "ptrace"
        self.reject(log, "Missing fresh probe")
        raw = fixture().raw().replace(b'{', b'{"seq":99,', 1)
        with self.assertRaisesRegex(AssertionError, "Duplicate observer field"):
            cancelled_entries(TRACE, raw, CAPTURE)

    def test_checkpoint_does_not_reread_advanced_live_files(self):
        with tempfile.TemporaryDirectory() as directory:
            prefix = Path(directory) / "native.strace"
            accepted = {"captureId": "a" * 64, "buildId": "b" * 64,
                        "trace": {"bytes": len(TRACE), "sha256": sha(TRACE)},
                        "observer": {"bytes": 4, "sha256": sha(b"old\n")}, "cancelledEntries": []}
            prefix.write_bytes(TRACE + b"future unflushed record")
            Path(str(prefix) + ".observer.jsonl").write_bytes(b"future incomplete JSON")
            checkpoint(prefix, accepted)
            saved = json.loads(Path(str(prefix) + ".observer-checkpoints.jsonl").read_bytes())
            self.assertEqual(saved, accepted)

    def test_closure_retains_fatal_exit_and_forced_kill_before_rejecting(self):
        for status, forced in ((125 << 8, False), (9, True), (None, False)):
            with self.subTest(status=status), tempfile.TemporaryDirectory() as directory:
                prefix = Path(directory) / "native.strace"
                binary = Path(directory) / "observer"
                binary.write_bytes(b"test-only executable identity; never run")
                capture = {"captureId": "a" * 64, "buildId": "b" * 64,
                           "binary": {"path": str(binary), "sha256": sha(binary.read_bytes())},
                           "nativeExecutable": {"path": str(binary), "sha256": sha(binary.read_bytes())}}
                Path(str(prefix) + ".observer-capture.json").write_bytes(encoded(capture))
                prefix.write_bytes(TRACE)
                with self.assertRaisesRegex(AssertionError, "Observer did not exit normally"):
                    finish(prefix, status, forced)
                saved = json.loads(Path(str(prefix) + ".observer-closed.json").read_bytes())
                self.assertFalse(saved["observerCompletedSuccessfully"])
                self.assertEqual(saved["observerWait"]["raw"], status)
                self.assertEqual(saved["observerWait"]["forcedTermination"], forced)

    def test_terminal_close_delivers_real_wait_status_to_observer_gate(self):
        terminal = Terminal.__new__(Terminal)
        terminal.pid, terminal.fd, terminal.trace = 99, 100, Path("never-opened")
        terminal.save = lambda: None
        with patch("docker_ps_terminal.os.write"), patch("docker_ps_terminal.os.close"), \
             patch("docker_ps_terminal.os.waitpid", return_value=(99, 125 << 8)), \
             patch("docker_ps_terminal.finish_observer") as done:
            terminal.close()
            done.assert_called_once_with(terminal.trace, 125 << 8, False)
        with patch("docker_ps_terminal.os.write"), patch("docker_ps_terminal.os.close"), \
             patch("docker_ps_terminal.os.waitpid", return_value=(99, 9)), \
             patch("docker_ps_terminal.os.kill") as killed, \
             patch("docker_ps_terminal.time.monotonic", side_effect=[0, 6]), \
             patch("docker_ps_terminal.finish_observer") as done:
            terminal.close()
            killed.assert_called_once_with(99, 9)
            done.assert_called_once_with(terminal.trace, 9, True)

    def test_changed_instrumentation_material_is_rejected(self):
        here = Path(__file__).parent
        materials = {"upstream": SOURCE_COMMIT, "archive": ARCHIVE_SHA, "original": ORIGINAL,
                     "instrumenterSha256": sha((here / "docker_strace_build.py").read_bytes()),
                     "observerSha256": sha((here / "docker_strace_observer.c").read_bytes())}
        build = {"schema": "hugr-lean/strace-observer-build/1", "materials": materials,
                 "buildId": sha(encoded(materials)), "binary": {"path": "strace-6.19/src/strace"}}
        validate_build(build)
        changed = copy.deepcopy(build)
        changed["materials"]["observerSha256"] = "0" * 64
        changed["buildId"] = sha(encoded(changed["materials"]))
        with self.assertRaisesRegex(AssertionError, "Observer source identity"):
            validate_build(changed)

    def test_unknown_without_its_original_sidecar_stays_incomplete(self):
        with tempfile.TemporaryDirectory() as directory:
            prefix = Path(directory) / "native.strace"
            prefix.write_bytes(TRACE)
            with self.assertRaises(TraceIncomplete):
                events(prefix)

    def test_certificate_cannot_hide_an_earlier_pending_write(self):
        with tempfile.TemporaryDirectory() as directory:
            prefix = Path(directory) / "native.strace"
            first = b'11 1.000000 write(1, "\\x41", 1 <unfinished ...>\n'
            prefix.write_bytes(first + TRACE)
            with patch("docker_ps_trace.certificates", return_value={len(first): {"pid": 11}}):
                with self.assertRaisesRegex(AssertionError, "cannot hide an unfinished"):
                    events(prefix)

    def test_real_historical_ci_trace_stays_incomplete(self):
        if FAILED_TRACE is None:
            self.skipTest("Pass --failed-trace for the preserved external CI artifact")
        raw = FAILED_TRACE.read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(), FAILED_TRACE_SHA)
        with self.assertRaisesRegex(TraceIncomplete, "21849"):
            docker_executions(FAILED_TRACE, Path("/usr/bin/docker"))
        self.assertEqual(hashlib.sha256(FAILED_TRACE.read_bytes()).hexdigest(), FAILED_TRACE_SHA)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--failed-trace", type=Path)
    args, rest = parser.parse_known_args()
    FAILED_TRACE = args.failed_trace
    unittest.main(argv=[__file__, *rest])
