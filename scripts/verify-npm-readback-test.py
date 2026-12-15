#!/usr/bin/env python3
import base64
import copy
import hashlib
import json
import os
import pathlib
import runpy
import subprocess
import sys
import tempfile
import unittest

verify = runpy.run_path(str(pathlib.Path(__file__).with_name("verify-npm-readback.py")))["verify"]

class ReadbackTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = pathlib.Path(self.temp.name)
        self.checked = root / "checked.tgz"
        self.downloaded = root / "downloaded.tgz"
        self.metadata = root / "registry.json"
        self.data = b"bounded synthetic archive bytes\x00\n"
        self.checked.write_bytes(self.data)
        self.downloaded.write_bytes(self.data)
        self.version = "0.7.0"
        self.sha256 = hashlib.sha256(self.data).hexdigest()
        self.record = {"name": "hugr-lean", "version": self.version, "dist": {
            "tarball": "https://registry.npmjs.org/hugr-lean/-/hugr-lean-0.7.0.tgz",
            "shasum": hashlib.sha1(self.data, usedforsecurity=False).hexdigest(),
            "integrity": "sha512-" + base64.b64encode(hashlib.sha512(self.data).digest()).decode("ascii")}}
        self.write(self.record)

    def write(self, record):
        self.metadata.write_text(json.dumps(record), encoding="utf-8")

    def check(self, **overrides):
        args = dict(version=self.version, expected_sha256=self.sha256, archive=self.checked,
                    downloaded=self.downloaded, metadata=self.metadata)
        args.update(overrides)
        return verify(**args)

    def test_exact(self):
        self.assertTrue(self.check()["byteExact"])

    def test_modified_registry_bytes(self):
        self.downloaded.write_bytes(self.data + b"x")
        with self.assertRaisesRegex(ValueError, "bytes differ"):
            self.check()

    def test_modified_checked_bytes(self):
        self.checked.write_bytes(self.data + b"x")
        with self.assertRaisesRegex(ValueError, "digest mismatch"):
            self.check()

    def test_wrong_expected_sha(self):
        with self.assertRaisesRegex(ValueError, "digest mismatch"):
            self.check(expected_sha256="a" * 64)

    def test_identity_and_integrity_mutations(self):
        for key, value in [("name", "other"), ("version", "0.8.0"), ("dist", None)]:
            with self.subTest(key=key):
                record = copy.deepcopy(self.record)
                record[key] = value
                self.write(record)
                with self.assertRaises(ValueError):
                    self.check()
        for key, value in [("tarball", "https://example.invalid/archive.tgz"),
                           ("shasum", "0" * 40), ("integrity", "sha512-wrong")]:
            with self.subTest(key=key):
                record = copy.deepcopy(self.record)
                record["dist"][key] = value
                self.write(record)
                with self.assertRaises(ValueError):
                    self.check()

    def test_missing_integrity(self):
        del self.record["dist"]["integrity"]
        self.write(self.record)
        with self.assertRaisesRegex(ValueError, "integrity mismatch"):
            self.check()

    def test_duplicate_metadata_key(self):
        self.metadata.write_text('{"name":"other",' + json.dumps(self.record)[1:], encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            self.check()

    def test_array_metadata(self):
        self.write([self.record])
        with self.assertRaisesRegex(ValueError, "object"):
            self.check()

    def test_invalid_version(self):
        with self.assertRaisesRegex(ValueError, "Invalid version"):
            self.check(version="../0.7.0")

    def test_empty_download(self):
        self.downloaded.write_bytes(b"")
        with self.assertRaisesRegex(ValueError, "Invalid file size"):
            self.check()

    def test_symlink_rejected(self):
        self.downloaded.unlink()
        self.downloaded.symlink_to(self.checked)
        with self.assertRaisesRegex(ValueError, "regular file"):
            self.check()

    def run_shell(self, missing=0, corrupt=False, direct=False):
        """Exercise the real shell with an exact-version, read-only fake registry."""
        root = pathlib.Path(self.temp.name)
        bin_path = root / "bin"
        bin_path.mkdir()
        calls = root / "commands.jsonl"
        fixture = {"direct": direct, "missing": missing, "corrupt": corrupt, "metadata": str(self.metadata),
                   "archive": str(self.checked), "calls": str(calls)}
        shim = '''import json, pathlib, sys
config = json.loads(CONFIG)
log = pathlib.Path(config["calls"])
commands = [json.loads(line) for line in log.read_text().splitlines()] if log.exists() else []
name = pathlib.Path(sys.argv[0]).name
with log.open("a") as handle: handle.write(json.dumps([name, *sys.argv[1:]]) + "\\n")
if name == "npm":
    assert sys.argv[1:3] == ["view", "hugr-lean@0.7.0"], "only exact-version reads allowed"
    if sum(row[0] == "npm" for row in commands) < config["missing"]: sys.exit(1)
    print(pathlib.Path(config["metadata"]).read_text())
elif name == "curl" and "https://registry.npmjs.org/hugr-lean/0.7.0" in sys.argv:
    if not config["direct"]: sys.exit(22)
    target = pathlib.Path(sys.argv[sys.argv.index("-o") + 1])
    target.write_bytes(pathlib.Path(config["metadata"]).read_bytes())
elif name == "curl":
    assert "https://registry.npmjs.org/hugr-lean/-/hugr-lean-0.7.0.tgz" in sys.argv
    target = pathlib.Path(sys.argv[sys.argv.index("-o") + 1])
    target.write_bytes(pathlib.Path(config["archive"]).read_bytes() + (b"changed" if config["corrupt"] else b""))
elif name == "sleep":
    assert sys.argv[1:] == ["45"]
else: raise AssertionError("unexpected command")
'''.replace("CONFIG", repr(json.dumps(fixture)))
        for name in ["npm", "curl", "sleep"]:
            executable = bin_path / name
            executable.write_text("#!" + sys.executable + "\n" + shim)
            executable.chmod(0o700)
        script = pathlib.Path(__file__).with_name("npm-registry-readback.sh")
        result = subprocess.run(["bash", str(script), self.version, self.sha256, str(self.checked)],
                                env={**os.environ, "PATH": str(bin_path) + os.pathsep + os.environ["PATH"]},
                                capture_output=True, text=True, timeout=20)
        return result, [json.loads(line) for line in calls.read_text().splitlines()]

    def test_shell_waits_for_propagation_without_republishing(self):
        result, calls = self.run_shell(missing=2)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue(json.loads(result.stdout)["byteExact"])
        self.assertEqual([row[0] for row in calls], ["npm", "curl", "sleep", "npm", "curl", "sleep", "npm", "curl"])
        caches = [row[row.index("--cache") + 1] for row in calls if row[0] == "npm"]
        self.assertEqual(len(set(caches)), 3)

    def test_shell_registry_unavailability_is_bounded(self):
        result, calls = self.run_shell(missing=99)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("12 read-only attempts", result.stderr)
        self.assertEqual(sum(row[0] == "npm" for row in calls), 12)
        self.assertEqual(sum(row[0] == "sleep" for row in calls), 11)
        lookups = [row for row in calls if row[0] == "curl"]
        self.assertEqual(len(lookups), 12)
        for row in lookups:
            self.assertIn("https://registry.npmjs.org/hugr-lean/0.7.0", row)

    def test_shell_reads_exact_version_if_index_lags(self):
        result, calls = self.run_shell(missing=99, direct=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue(json.loads(result.stdout)["byteExact"])
        self.assertEqual([row[0] for row in calls], ["npm", "curl", "curl"])

    def test_shell_rejects_wrong_direct_identity_without_retry(self):
        self.write({**self.record, "version": "0.8.0"})
        result, calls = self.run_shell(missing=99, direct=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Registry package identity mismatch", result.stderr)
        self.assertEqual([row[0] for row in calls], ["npm", "curl", "curl"])

    def test_shell_stops_on_wrong_readable_bytes_without_retry(self):
        result, calls = self.run_shell(corrupt=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Registry archive bytes differ", result.stderr)
        self.assertEqual([row[0] for row in calls], ["npm", "curl"])

if __name__ == "__main__":
    unittest.main()
