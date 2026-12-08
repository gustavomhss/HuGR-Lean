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

class CLIAdmission(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.historical = subprocess.check_output(["git","show",m.HISTORICAL+":"+m.CLI_ENTRY],cwd=ROOT)
        freeze = json.loads((ROOT/"docs/benchmark/kubectl-pods-json-v2-k3-freeze.json").read_text())
        assert m.digest(cls.historical) == freeze["sourceHashes"][m.CLI_ENTRY]
        cls.qualified = m.expected_gh_recall_cli(cls.historical)
        cls.helper = "import { dirname, join } from \"node:path\";\nimport { defaultRawDirectory } from \"../raw/index.js\";\n\n/** Keep verified gh receipts outside stores whose writers opt into eviction. */\nexport function ghActionsRawDirectory(): string {\n  return join(dirname(defaultRawDirectory()), \"gh-actions\");\n}\n\n/** Only this exact CLI namespace selects the isolated store. */\nexport function ghActionsRecallId(receipt: string): string | undefined {\n  return /^gh-actions:([a-f0-9]{32})$/u.exec(receipt)?.[1];\n}\n".encode()
        assert m.git_blob(cls.helper) == m.GH_RECALL_HELPER_BLOB

    def test_historical_cli(self):
        self.assertEqual(m.compare_cli(self.historical,self.historical,None)["mode"],"historical-exact")

    def test_only_reviewed_gh_recall(self):
        self.assertEqual(m.git_blob(self.qualified),m.GH_RECALL_ENTRY_BLOB)
        self.assertEqual(m.compare_cli(self.historical,self.qualified,self.helper)["mode"],"gh-actions-recall-only")

    def test_unreviewed_delta(self):
        for current in (self.historical+b"\n",self.qualified+b"\n",
                        self.qualified.replace(b"get(ghId ?? id)",b"get(id)"),
                        self.qualified.replace(b"const INPUT_LIMIT = 4",b"const INPUT_LIMIT = 5")):
            with self.assertRaisesRegex(AssertionError,"unreviewed frozen CLI delta"):
                m.compare_cli(self.historical,current,self.helper)

    def test_missing_or_changed_helper(self):
        for helper in (None,self.helper+b"\n"):
            with self.assertRaisesRegex(AssertionError,"reviewed GH recall helper differs"):
                m.compare_cli(self.historical,self.qualified,helper)

if __name__ == "__main__":
    unittest.main()
