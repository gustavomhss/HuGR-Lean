#!/usr/bin/env python3
import base64
import copy
import hashlib
import json
import pathlib
import runpy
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

if __name__ == "__main__":
    unittest.main()
