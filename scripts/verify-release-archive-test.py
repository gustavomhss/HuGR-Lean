#!/usr/bin/env python3
"""Positive and mutation controls for the exact archive verifier."""
import base64
import hashlib
import importlib.util
import io
import json
import pathlib
import tarfile
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("release_verifier", pathlib.Path(__file__).with_name("verify-release-archive.py"))
v = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v)

class ArchiveTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        self.stage = self.root/"stage"
        self.stage.mkdir()
        self.candidate = "a"*40
        self.version = "9.8.7"
        self.filename = "hugr-lean-9.8.7.tgz"
        self.members = {name:b"fixture\n" for name in v.REQUIRED}
        self.members["package.json"] = json.dumps({"name":"hugr-lean","version":self.version}).encode()
        self.members["fixtures/proof/SOURCES.md"] = b"provenance\n"
        self.write()

    def write(self, extra=None, alter_metadata=None):
        path = self.stage/self.filename
        with tarfile.open(path,"w:gz") as t:
            for name, body in list(self.members.items())+(extra or []):
                member = tarfile.TarInfo("package/"+name)
                member.size = len(body)
                t.addfile(member,io.BytesIO(body))
        body=path.read_bytes()
        self.sha=v.digest(body)
        record = {"name":"hugr-lean","version":self.version,"filename":self.filename,
                  "size":len(body),"shasum":v.digest(body,"sha1"),
                  "integrity":"sha512-"+base64.b64encode(hashlib.sha512(body).digest()).decode(),
                  "files":[{"path":name,"size":len(data)} for name,data in self.members.items()]}
        if alter_metadata: alter_metadata(record)
        (self.stage/"pack.json").write_text(json.dumps([record]))
        (self.stage/"source-commit.txt").write_text(self.candidate+"\n")
        (self.stage/(self.filename+".sha256")).write_text(self.sha+"  "+self.filename+"\n")

    def check(self):
        return v.verify(self.stage,self.candidate,self.version,self.sha)

    def test_good(self):
        self.assertEqual(self.check()["files"],len(self.members))

    def test_tampered_tar(self):
        with (self.stage/self.filename).open("ab") as f: f.write(b"changed")
        with self.assertRaisesRegex(ValueError,"Archive digest mismatch"): self.check()

    def test_sidecar(self):
        (self.stage/(self.filename+".sha256")).write_text(self.sha+"  source-commit.txt\n")
        with self.assertRaisesRegex(ValueError,"Checksum sidecar mismatch"): self.check()

    def test_source(self):
        (self.stage/"source-commit.txt").write_text("b"*40+"\n")
        with self.assertRaisesRegex(ValueError,"Source identity mismatch"): self.check()

    def test_extra(self):
        (self.stage/"unexpected").write_text("x")
        with self.assertRaisesRegex(ValueError,"Unexpected or missing"): self.check()

    def test_archive_duplicate(self):
        self.write(extra=[("README.md",self.members["README.md"])])
        with self.assertRaisesRegex(ValueError,"Unexpected/duplicate"): self.check()

    def test_archive_traversal(self):
        self.write(extra=[("../escape",b"fixture")])
        with self.assertRaisesRegex(ValueError,"Unexpected/duplicate"): self.check()

    def test_raw_fixture_rejected(self):
        self.members["fixtures/proof/raw.zip"]=b"fixture"
        self.write()
        with self.assertRaisesRegex(ValueError,"Disallowed"): self.check()

    def test_implicit_fixture_readme_and_license_rejected(self):
        for name in ["fixtures/proof/README.md", "fixtures/proof/LICENSE"]:
            with self.subTest(name=name):
                self.members[name]=b"fixture"
                self.write()
                with self.assertRaisesRegex(ValueError,"Disallowed"): self.check()
                del self.members[name]

    def test_metadata_integrity(self):
        self.write(alter_metadata=lambda r:r.update(integrity="sha512-bad"))
        with self.assertRaisesRegex(ValueError,"npm integrity mismatch"): self.check()

    def test_repository_only_document_link_rejected(self):
        self.members["README.md"] = b"[missing](docs/RELEASE.md)\n"
        self.write()
        with self.assertRaisesRegex(ValueError, "Broken packaged documentation link"):
            self.check()

    def test_packaged_link_and_repository_url_admitted(self):
        self.members["README.md"] = b"[notice](NOTICE)\n[manual](https://github.com/example/repo/blob/main/docs/MANUAL.md)\n"
        self.members["docs/BENCHMARK_REAL.md"] = b"[readme](../README.md#install)\n"
        self.write()
        self.assertEqual(self.check()["files"], len(self.members))

    def test_missing_notice(self):
        del self.members["NOTICE"]; self.write()
        with self.assertRaisesRegex(ValueError,"Required package files missing"): self.check()

class StructuralBundleTest(unittest.TestCase):
    def setUp(self):
        self.manifest = {"devDependencies": {"js-tiktoken":"1.0.21", "base64-js":"1.5.1"}}
        self.names = set(v.REQUIRED) | v.STRUCTURAL_REQUIRED
        self.hashes = dict(v.STRUCTURAL_PINS)

    def check(self):
        return v.verify_structural_bundle(self.manifest, self.names, self.hashes)

    def test_legacy_and_exact_closure(self):
        self.assertFalse(v.verify_structural_bundle({}, v.REQUIRED, {}))
        self.assertTrue(self.check())

    def test_missing_each_required_file(self):
        for name in v.STRUCTURAL_REQUIRED:
            with self.subTest(name=name):
                self.names.remove(name)
                with self.assertRaisesRegex(ValueError, "Structural bundle or notice missing"):
                    self.check()
                self.names.add(name)

    def test_mutated_each_hash(self):
        for name, original in v.STRUCTURAL_PINS.items():
            with self.subTest(name=name):
                self.hashes[name] = "0"*64
                with self.assertRaisesRegex(ValueError, "Structural artifact digest differs"):
                    self.check()
                self.hashes[name] = original

    def test_extra_asset(self):
        self.names.add("dist/cli/structural-tokenizer-assets/lite/tiktoken_bg.wasm")
        with self.assertRaisesRegex(ValueError, "Unexpected structural tokenizer asset"):
            self.check()

    def test_runtime_dependency(self):
        self.manifest["dependencies"] = {"js-tiktoken":"1.0.21"}
        with self.assertRaisesRegex(ValueError, "Unexpected structural runtime dependency"):
            self.check()

    def test_changed_build_pin(self):
        self.manifest["devDependencies"]["js-tiktoken"] = "^1.0.21"
        with self.assertRaisesRegex(ValueError, "Structural build dependency pin differs"):
            self.check()

if __name__ == "__main__":
    unittest.main()
