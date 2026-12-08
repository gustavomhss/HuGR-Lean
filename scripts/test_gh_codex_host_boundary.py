"""Unit checks for the bounded topology-only observer; never launch a provider."""
import importlib.util
import sys
from pathlib import Path
import unittest

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))
spec = importlib.util.spec_from_file_location("probe", SCRIPTS / "gh-actions-codex-host-boundary.py")
probe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(probe)


def quoted(text):
    return '"' + "".join("\\x%02x" % n for n in text.encode()) + '"'


def event(body, pid=1, time=10):
    return {"body": body, "pid": pid, "time": time}


class ProbeTests(unittest.TestCase):
    def test_exact_tokens_survive_unrelated_truncation(self):
        value = "execve(" + quoted("/bin/bash") + ", [" + quoted("bash") + ", " + quoted("-c") + ", " + quoted("partial") + "..., " + quoted("exec") + "], 0x123 /* 4 vars */) = 0"
        path, _, argv = probe.exec_prefix(event(value))
        self.assertEqual(path, b"/bin/bash")
        self.assertEqual(argv, [b"bash", b"-c", b"exec"])
        self.assertNotIn(b"partial", argv)

    def test_exact_native_argv_still_rejects_truncation(self):
        value = "execve(" + quoted("/usr/bin/gh") + ", [" + quoted("gh") + ", " + quoted("partial") + "...], 0x123 /* 4 vars */) = 0"
        with self.assertRaises(AssertionError):
            probe.executable(event(value))

    def test_ignore_failed_exec(self):
        self.assertIsNone(probe.exec_prefix(event("execve(" + quoted("/bin/gh") + ", [], 0x123) = -1 ENOENT (No such file or directory)")))

    def test_pipe_counts_use_returned_byte_counts_not_truncated_buffer(self):
        rows = [
            event('write(1<pipe:[5]>, "\\x61"..., 100) = 73'),
            event('writev(1<pipe:[5]>, [{iov_base="\\x61"..., iov_len=100}], 1) = 27'),
            event('write(2<pipe:[8]>, "\\x61"..., 19) = 19'),
            event('readv(4<pipe:[5]>, [{iov_base="\\x61"..., iov_len=100}], 1) = 100', pid=2),
            event('read(4<pipe:[5]>, "", 100) = 0', pid=2),
        ]
        self.assertEqual(probe.pipe_counts(rows, {1: 10}, "write", stdout_only=True), {b"pipe:[5]": 100})
        self.assertEqual(probe.pipe_counts(rows, {2: 10}, "read"), {b"pipe:[5]": 100})

if __name__ == "__main__":
    unittest.main()
