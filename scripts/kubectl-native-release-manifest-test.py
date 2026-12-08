#!/usr/bin/env python3
"""Negative controls for prospective manifest admission; no historical bytes rewritten."""
import importlib
import json
from pathlib import Path
import subprocess
import sys
import unittest
sys.dont_write_bytecode = True
m = importlib.import_module("kubectl-native-release-manifest")
ROOT = Path(__file__).resolve().parents[1]

def encode(x):
    return (json.dumps(x,indent=2)+"\n").encode()

class Admission(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.freeze = json.loads((ROOT/"docs/benchmark/kubectl-pods-json-v2-k3-freeze.json").read_text())
        cls.historical = {name:subprocess.check_output(["git","show",m.HISTORICAL+":"+name],cwd=ROOT) for name in m.MANIFESTS}
        for name,body in cls.historical.items():
            if m.digest(body) != cls.freeze["sourceHashes"][name]:
                raise AssertionError("original frozen metadata differs: "+name)

    def proposed(self,version="99.0.0"):
        package = json.loads(self.historical["package.json"])
        lock = json.loads(self.historical["package-lock.json"])
        package["version"] = lock["version"] = lock["packages"][""]["version"] = version
        package["scripts"].update(m.REVIEWED_TEST_SCRIPTS)
        return package,lock

    def compare(self,package,lock,installed=None):
        current={"package.json":encode(package),"package-lock.json":encode(lock)}
        return m.compare_manifests(self.historical,current,current["package.json"] if installed is None else installed)

    def test_historical_exact(self):
        p=json.loads(self.historical["package.json"])
        l=json.loads(self.historical["package-lock.json"])
        self.assertEqual(self.compare(p,l)["testScriptMode"],"historical")

    def test_future_release(self):
        p,l=self.proposed()
        self.assertEqual(self.compare(p,l)["candidateVersion"],"99.0.0")
        self.assertEqual(self.compare(p,l)["testScriptMode"],"reviewed partition")

    def test_current_candidate(self):
        p,l=[json.loads((ROOT/name).read_bytes()) for name in ("package.json","package-lock.json")]
        receipt=self.compare(p,l)
        self.assertEqual(receipt["candidateVersion"],p["version"])

    def test_unapproved_manifest_fields(self):
        for edit in (
            lambda p:p["scripts"].update(build="node other.mjs"),
            lambda p:p["scripts"].update(test="echo fake"),
            lambda p:p.update(dependencies={"unknown":"1.0.0"}),
            lambda p:p["exports"].pop("./raw"),
            lambda p:p["files"].append("fixtures"),
            lambda p:p["engines"].update(node=">=18"),
            lambda p:p["bin"].update({"hugr-lean":"other.js"}),
        ):
            p,l=self.proposed()
            edit(p)
            with self.assertRaisesRegex(AssertionError,"outside release"):self.compare(p,l)

    def test_lock_dependency_mutation(self):
        p,l=self.proposed()
        key=next(k for k in l["packages"] if k)
        l["packages"][key]["version"]="0.0.0"
        with self.assertRaisesRegex(AssertionError,"lockfile changed"):self.compare(p,l)

    def test_lock_root_mismatch(self):
        for field in ("root","package"):
            p,l=self.proposed()
            if field=="root":l["version"]="0.0.0"
            else:l["packages"][""]["version"]="0.0.0"
            with self.assertRaisesRegex(AssertionError,"lockfile changed"):self.compare(p,l)

    def test_installed_bytes(self):
        p,l=self.proposed()
        with self.assertRaisesRegex(AssertionError,"installed manifest differs"):
            self.compare(p,l,encode(p)+b"\n")

if __name__ == "__main__":
    unittest.main()
