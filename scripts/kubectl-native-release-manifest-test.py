#!/usr/bin/env python3
"""Negative controls for prospective manifest admission; no historical bytes rewritten."""
import importlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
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

    def compare(self,package,lock,installed=None,notice=None):
        current={"package.json":encode(package),"package-lock.json":encode(lock)}
        return m.compare_manifests(self.historical,current,current["package.json"] if installed is None else installed,notice)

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
        receipt=self.compare(p,l,notice=(ROOT/"NOTICE").read_bytes())
        self.assertEqual(receipt["candidateVersion"],p["version"])
        self.assertEqual(receipt["licenseMode"],"exact native notice candidate")

    def test_exact_native_notice_metadata_is_not_general_license_admission(self):
        p,l=self.proposed(m.NATIVE_NOTICE_VERSION)
        n=(ROOT/"NOTICE").read_bytes()
        self.assertEqual(m.digest(n),m.NATIVE_NOTICE_SHA256)
        p["license"]=l["packages"][""]["license"]=m.NATIVE_NOTICE_LICENSE
        self.assertEqual(self.compare(p,l,notice=n)["licenseMode"],"exact native notice candidate")
        changed_offer = n.replace(b"at least three years",b"at least two years",1)
        self.assertNotEqual(changed_offer,n, "offer mutation must change the candidate bytes")
        for wrong in (None,n+b" ",changed_offer):
            with self.assertRaisesRegex(AssertionError,"exact candidate version and notice"):
                self.compare(p,l,notice=wrong)
        l["packages"][""]["license"]="MIT"
        with self.assertRaisesRegex(AssertionError,"lockfile changed"):
            self.compare(p,l,notice=n)
        l["packages"][""]["license"]=m.NATIVE_NOTICE_LICENSE
        p["version"]=l["version"]=l["packages"][""]["version"]="99.0.0"
        with self.assertRaisesRegex(AssertionError,"exact candidate version and notice"):
            self.compare(p,l,notice=n)
        p,l=self.proposed()
        p["license"]="GPL-3.0-only"
        with self.assertRaisesRegex(AssertionError,"outside release"):
            self.compare(p,l,notice=n)

    def test_unapproved_manifest_fields(self):
        for edit in (
            lambda p:p["scripts"].update(build="node other.mjs"),
            lambda p:p["scripts"].update(test="echo fake"),
            lambda p:p.update(mcpName="io.github.other/hugr-lean"),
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
        # Independent immutable objects from the reviewed 84aea245 candidate,
        # not expectations copied from whichever checkout runs these tests.
        cls.find_qualified = subprocess.check_output(["git","show","885e0c1d7a9bb0c87a4b1f33764cbc53654d2736"],cwd=ROOT)
        cls.raw_entry = subprocess.check_output(["git","show","2e81ff88ba1ad74b87fb613ff60dc22f9d0542a4"],cwd=ROOT)
        cls.find_helper = subprocess.check_output(["git","show","9129d03260bbe6fdf8b16b3c3d52036a1a04da78"],cwd=ROOT)
        # Reviewed GraphQL composition, independently pinned from the checkout.
        cls.graphql_raw_entry = subprocess.check_output(["git","show","cb99a43f7a73fc5d2fc8ada0a3858b4d7682dc74"],cwd=ROOT)
        cls.graphql_raw_base = subprocess.check_output(["git","show","81995cfec5d834f6c752f3d977c7949ccc12aa83:src/raw/index.ts"],cwd=ROOT)

    def compare_find(self,current=None,**changes):
        dependencies = {"recovery_helper":self.helper,"raw_entry":self.raw_entry,"find_helper":self.find_helper}
        dependencies.update(changes)
        return m.compare_cli(self.historical,self.find_qualified if current is None else current,**dependencies)

    def test_historical_cli(self):
        self.assertEqual(m.compare_cli(self.historical,self.historical,None)["mode"],"historical-exact")

    def test_only_reviewed_gh_recall(self):
        self.assertEqual(m.git_blob(self.qualified),m.GH_RECALL_ENTRY_BLOB)
        self.assertEqual(m.compare_cli(self.historical,self.qualified,self.helper)["mode"],"gh-actions-recall-only")

    def test_only_reviewed_recall_find(self):
        self.assertEqual(m.expected_recall_find_cli(self.historical),self.find_qualified)
        receipt = self.compare_find()
        self.assertEqual(receipt["mode"],"gh-actions-recall-and-find-only")
        self.assertEqual(receipt["rawEntryMode"],"recall-find-only")
        self.assertEqual(receipt["candidateSha256"],"8e2934c52e63e46c883ca64a7014588dd3fb08513874881b1f5ea2f74f9ab4b3")
        self.assertEqual(receipt["rawEntrySha256"],"cb5401429907750d480908aac0b6d5c3257fa5eb3a93636596c1504902853649")
        self.assertEqual(receipt["recallFindHelperSha256"],"00119f0dd51b3917e6d8088eba48d6c91e27009a8fc3e6ec45eb8dd7a50f50ec")

    def test_agent_check_requires_all_reviewed_hunks_and_exact_dependencies(self):
        def reviewed(path):
            return subprocess.check_output(["git","show","12f39ba5fddaaacdf1f43b2fac2fa71c5c7f197d:"+path],cwd=ROOT)
        entry = reviewed(m.CLI_ENTRY)
        sources = {path:reviewed(path) for path in m.AGENT_DEPENDENCIES}
        self.assertEqual(entry,m.expected_agent_cli(self.historical))
        def compare(current=entry, dependencies=sources, raw=self.graphql_raw_entry, **changes):
            return self.compare_find(current,raw_entry=raw,agent_sources=dependencies,**changes)
        self.assertEqual(compare()["mode"],"recall-find-and-agent-check")
        for old,new in m.AGENT_HUNKS:
            self.assertEqual(entry.count(new),1)
            with self.assertRaisesRegex(AssertionError,"unreviewed frozen CLI delta"):
                compare(entry.replace(new,old))
        for old,new in ((b".recoverKubectlPodsJsonV2(args)",b".recoverKubectlPodsJsonV2([])"),
                        (b"process.argv.slice(2)",b"process.argv.slice(3)"),
                        (b"await diagnoseAgent()",b"await other()")):
            self.assertIn(old,entry)
            with self.assertRaisesRegex(AssertionError,"unreviewed frozen CLI delta"):
                compare(entry.replace(old,new))
        for name,body in sources.items():
            for changed in ({k:v for k,v in sources.items() if k!=name},{**sources,name:body+b" "}):
                with self.subTest(path=name), self.assertRaisesRegex(AssertionError,"reviewed agent dependencies differ"):
                    compare(dependencies=changed)
        for changes in ({"raw":self.raw_entry},{"find_helper":None},{"recovery_helper":None}):
            with self.assertRaises(AssertionError):
                compare(**changes)

    def test_current_candidate_cli(self):
        freeze = json.loads((ROOT/"docs/benchmark/kubectl-pods-json-v2-k3-freeze.json").read_text())
        receipt = m.verify_release_cli(ROOT,freeze)
        self.assertEqual(receipt["mode"],m.MODERN_MCP_MODE)
        self.assertEqual(receipt["agentDependencySha256"],m.MODERN_MCP_DEPENDENCIES)
        self.assertEqual(receipt["rawEntryMode"],"verified-recovery-configurable-retention")

    def test_native_launch_exact_revision_keeps_previous_mcp_contract(self):
        def pinned(rev, path):
            return subprocess.check_output(["git","show",rev+":"+path],cwd=ROOT)
        old_rev = "d0518999bdf4c6414a072c5cf52c20af04e8bb92"
        reviewed_rev = "3ace7d758b99fe059ab63ad387ec1e0e2f16fe21"
        old = {path:pinned(old_rev,path) for path in m.MCP_DEPENDENCIES}
        new = {path:pinned(reviewed_rev,path) for path in m.NATIVE_LAUNCH_DEPENDENCIES}
        self.assertEqual({k:m.digest(v) for k,v in old.items()},m.MCP_DEPENDENCIES)
        self.assertEqual({k:m.digest(v) for k,v in new.items()},m.NATIVE_LAUNCH_DEPENDENCIES)
        changed = {k for k in old if old[k] != new[k]}
        self.assertEqual(changed,{"src/cli/agent-check.ts","src/cli/launch.ts","src/cli/kubectl-bootstrap.ts"})
        entry, raw = [pinned(old_rev,p) for p in (m.CLI_ENTRY,m.RAW_ENTRY)]
        self.assertEqual(entry,pinned(reviewed_rev,m.CLI_ENTRY))
        renderer = pinned(old_rev,m.RECALL_FIND_HELPER)
        def compare(sources):
            return self.compare_find(entry,raw_entry=raw,agent_sources=sources,find_helper=renderer)
        self.assertEqual(compare(old)["mode"],"optional-mcp-recall")
        self.assertEqual(compare(new)["mode"],m.NATIVE_LAUNCH_MODE)
        # No mixture of previous/new reviewed dependencies may be admitted.
        for path in changed:
            for mixed in ({**old,path:new[path]},{**new,path:old[path]}):
                with self.subTest(mixed=path),self.assertRaisesRegex(AssertionError,"scoped dependencies differ"):
                    compare(mixed)
        for path in new:
            for altered in ({k:v for k,v in new.items() if k!=path},{**new,path:new[path]+b" "}):
                with self.subTest(altered=path),self.assertRaisesRegex(AssertionError,"scoped dependencies differ"):
                    compare(altered)

    def test_modern_mcp_exact_revision_preserves_native_launch_pins(self):
        sealed_rev = "3ace7d758b99fe059ab63ad387ec1e0e2f16fe21"
        sealed={path:subprocess.check_output(["git","show",sealed_rev+":"+path],cwd=ROOT)
                for path in m.NATIVE_LAUNCH_DEPENDENCIES}
        current={path:(ROOT/path).read_bytes() for path in m.MODERN_MCP_DEPENDENCIES}
        self.assertEqual({k:m.digest(v) for k,v in sealed.items()},m.NATIVE_LAUNCH_DEPENDENCIES)
        self.assertEqual({k:m.digest(v) for k,v in current.items()},m.MODERN_MCP_DEPENDENCIES)
        self.assertEqual({k for k in sealed if current[k]!=sealed[k]},{"src/cli/mcp.ts"})
        reviewed_mcp=subprocess.check_output(["git","show","8d5514e3a3e4b6946874e8e6d8782f7f2fe2e936:src/cli/mcp.ts"],cwd=ROOT)
        self.assertEqual(current["src/cli/mcp.ts"],reviewed_mcp)
        entry,raw=[(ROOT/path).read_bytes() for path in (m.CLI_ENTRY,m.RAW_ENTRY)]
        renderer=(ROOT/m.RECALL_FIND_HELPER).read_bytes()
        def compare(sources):
            return self.compare_find(entry,raw_entry=raw,agent_sources=sources,find_helper=renderer)
        self.assertEqual(compare(sealed)["mode"],m.NATIVE_LAUNCH_MODE)
        self.assertEqual(compare(current)["mode"],m.MODERN_MCP_MODE)
        for path,body in current.items():
            for altered in ({k:v for k,v in current.items() if k!=path},{**current,path:body+b" "}):
                with self.subTest(altered=path),self.assertRaisesRegex(AssertionError,"scoped dependencies differ"):
                    compare(altered)
        # The modern handshake does not independently admit older launchers.
        old_rev="d0518999bdf4c6414a072c5cf52c20af04e8bb92"
        old={path:subprocess.check_output(["git","show",old_rev+":"+path],cwd=ROOT)
             for path in m.MCP_DEPENDENCIES}
        for path in sealed:
            if old[path]!=sealed[path]:
                with self.subTest(mixed=path),self.assertRaisesRegex(AssertionError,"scoped dependencies differ"):
                    compare({**current,path:old[path]})

    def test_executor_requires_reviewed_callers(self):
        entry,raw=[(ROOT/path).read_bytes() for path in (m.CLI_ENTRY,m.RAW_ENTRY)]
        sources={name:(ROOT/name).read_bytes() for name in m.MCP_DEPENDENCIES}
        renderer = (ROOT/m.RECALL_FIND_HELPER).read_bytes()
        for wrong in (None, self.find_helper, renderer+b" "):
            with self.assertRaisesRegex(AssertionError, "recall-find helper differs"):
                self.compare_find(entry, raw_entry=raw, agent_sources=sources, find_helper=wrong)
        for name,body in sources.items():
            for changed in ({k:v for k,v in sources.items() if k!=name},{**sources,name:body+b" "}):
                with self.subTest(path=name), self.assertRaisesRegex(AssertionError,"scoped dependencies differ"):
                    self.compare_find(entry,raw_entry=raw,agent_sources=changed,find_helper=renderer)
        with self.assertRaisesRegex(AssertionError,"unreviewed frozen CLI delta"):
            self.compare_find(entry+b" ",raw_entry=raw,agent_sources=sources,find_helper=renderer)

    def test_previous_selective_cli_keeps_its_own_dependencies(self):
        entry = subprocess.check_output(["git","show","3c1372595219bcd0d3f20e7ec809924ecd0a59c0:"+m.CLI_ENTRY],cwd=ROOT)
        sources = {k:subprocess.check_output(["git","show","3c1372595219bcd0d3f20e7ec809924ecd0a59c0:"+k],cwd=ROOT) for k in m.QUERY_DEPENDENCIES}
        receipt = self.compare_find(entry, raw_entry=(ROOT/m.RAW_ENTRY).read_bytes(), agent_sources=sources,
                                    find_helper=(ROOT/m.RECALL_FIND_HELPER).read_bytes())
        self.assertEqual(receipt["mode"],"optional-command-and-selective-recall")
        self.assertEqual(receipt["agentDependencySha256"],m.QUERY_DEPENDENCIES)

    def test_previous_executor_keeps_its_own_dependencies(self):
        entry = subprocess.check_output(["git","show","72c93f71e90e4e24e8728ee453f5162b1d4231c0:"+m.CLI_ENTRY],cwd=ROOT)
        raw=(ROOT/m.RAW_ENTRY).read_bytes()
        sources={name:subprocess.check_output(["git","show","72c93f71e90e4e24e8728ee453f5162b1d4231c0:"+name],cwd=ROOT) for name in m.OPTIONAL_DEPENDENCIES}
        receipt=self.compare_find(entry,raw_entry=raw,agent_sources=sources)
        self.assertEqual(receipt["mode"],"optional-command-and-verified-recovery")
        for name,body in sources.items():
            for changed in ({k:v for k,v in sources.items() if k!=name},{**sources,name:body+b" "}):
                with self.subTest(path=name), self.assertRaisesRegex(AssertionError,"scoped dependencies differ"):
                    self.compare_find(entry,raw_entry=raw,agent_sources=changed)
        with self.assertRaisesRegex(AssertionError,"unreviewed frozen CLI delta"):
            self.compare_find(entry+b" ",raw_entry=raw,agent_sources=sources)

    def test_scoped_entry_requires_exact_recovery_and_activation_sources(self):
        revision = "884e8c9e3d622133e1c8c5fd24021583ee73f568"
        def merged(path):
            return subprocess.check_output(["git","show",revision+":"+path],cwd=ROOT)
        entry, raw = merged(m.CLI_ENTRY), merged(m.RAW_ENTRY)
        sources = {path:merged(path) for path in m.SCOPED_DEPENDENCIES}
        self.assertTrue(set(m.AGENT_DEPENDENCIES).issubset(sources))
        def compare(current=entry, dependencies=sources, raw_entry=raw, **changes):
            return self.compare_find(current, raw_entry=raw_entry, agent_sources=dependencies, **changes)
        self.assertEqual(compare()["mode"],"scoped-activation-and-verified-recovery")
        for name,body in sources.items():
            for changed in ({k:v for k,v in sources.items() if k!=name},{**sources,name:body+b" "}):
                with self.subTest(path=name), self.assertRaisesRegex(AssertionError,"scoped dependencies differ"):
                    compare(dependencies=changed)
        for operand in (b"await new RawStore().putVerified(text);",b"processOnly",b".recoverKubectlPodsJsonV2(args)"):
            self.assertIn(operand,entry)
            with self.assertRaisesRegex(AssertionError,"unreviewed frozen CLI delta"):
                compare(entry.replace(operand,b""))
        for changes in ({"raw_entry":self.graphql_raw_entry},{"raw_entry":raw+b" "},{"raw_entry":None},
                        {"find_helper":None},{"recovery_helper":None},{"find_helper":self.find_helper+b" "},
                        {"recovery_helper":self.helper+b" "}):
            with self.assertRaises(AssertionError):
                compare(**changes)

    def test_only_reviewed_graphql_recall_entry(self):
        export = b'export { recallFind, type RecallFindRange, type RecallFindResult } from "./recall-find.js";\n\n'
        self.assertEqual(self.graphql_raw_entry.count(export),1)
        self.assertEqual(self.graphql_raw_entry.replace(export,b""),self.graphql_raw_base)
        self.assertEqual(m.git_blob(self.graphql_raw_entry),m.RAW_GRAPHQL_RECALL_ENTRY_BLOB)
        receipt = self.compare_find(raw_entry=self.graphql_raw_entry)
        self.assertEqual(receipt["mode"],"gh-actions-recall-and-find-only")
        self.assertEqual(receipt["rawEntryMode"],"graphql-verified-publication-and-recall-find")
        self.assertEqual(receipt["rawEntrySha256"],m.digest(self.graphql_raw_entry))
        self.assertIn("no historical model evidence transfer",receipt["scope"])

    def test_graphql_recall_entry_rejects_unreviewed_bytes(self):
        for before,after in (
            (b'this.publish(root, id, text, true)',b'this.publish(root, id, text, false)'),
            (b'if (record.text !== text)',b'if (false)'),
            (b'from "./recall-find.js"',b'from "./other-recall-find.js"'),
        ):
            with self.subTest(change=before):
                self.assertEqual(self.graphql_raw_entry.count(before),1)
                with self.assertRaisesRegex(AssertionError,"reviewed raw recall export differs"):
                    self.compare_find(raw_entry=self.graphql_raw_entry.replace(before,after))
        for raw_entry in (self.graphql_raw_base,self.graphql_raw_entry+b"\n",
                          self.graphql_raw_entry.replace(b"\n",b"\r\n")):
            with self.assertRaisesRegex(AssertionError,"reviewed raw recall export differs"):
                self.compare_find(raw_entry=raw_entry)

    def test_recall_find_requires_the_complete_reviewed_delta(self):
        for before,after in (
            (b", recallFind, recallLines }",b", recallLines }"),
            (b'(name !== "--find" && value.startsWith("--"))',b'value.startsWith("--")'),
            (b'flags(args, ["--lines", "--find", "--directory"])',b'flags(args, ["--lines", "--directory"])'),
            (b'|recall ID [--lines A-B | --find TEXT]',b'|recall ID [--lines A-B]'),
        ):
            with self.subTest(hunk=before):
                self.assertEqual(self.find_qualified.count(before),1)
                with self.assertRaisesRegex(AssertionError,"unreviewed frozen CLI delta"):
                    self.compare_find(self.find_qualified.replace(before,after))

    def test_recall_find_does_not_admit_other_cli_bytes(self):
        edits = (
            ("input limit",b"const INPUT_LIMIT = 4",b"const INPUT_LIMIT = 5"),
            ("argv",b"process.argv.slice(2)",b"process.argv.slice(3)"),
            ("launch arguments",b'.launch(args)',b'.launch(args.slice(1))'),
            ("launch executable",b'import("./launch.js")',b'import("./other-launch.js")'),
            ("stdout descriptor",b'if (command !== "launch") process.stdout.on',b'if (true) process.stdout.on'),
            ("stdin descriptor",b'of process.stdin',b'of process.stderr'),
            ("kubectl dispatch",b'args[0] === "kubectl-pods-json-v2"',b'args[0] === "kubectl-pods-json"'),
            ("kubectl arguments",b'.recoverKubectlPodsJsonV2(args)',b'.recoverKubectlPodsJsonV2([])'),
            ("missing record status",b'process.exitCode = 2;',b'process.exitCode = 0;'),
            ("GH record identity",b'get(ghId ?? id)',b'get(id)'),
            ("option namespace",b'name !== "--find"',b'name !== "--directory"'),
            ("raw purge",b'else if (action === "purge") await store.purge();',b'else if (action === "get") await store.purge();'),
        )
        for name,before,after in edits:
            with self.subTest(change=name):
                self.assertIn(before,self.find_qualified)
                with self.assertRaisesRegex(AssertionError,"unreviewed frozen CLI delta"):
                    self.compare_find(self.find_qualified.replace(before,after))
        for current in (self.find_qualified+b"\n",self.find_qualified.replace(b"\n",b"\r\n")):
            with self.assertRaisesRegex(AssertionError,"unreviewed frozen CLI delta"):
                self.compare_find(current)

    def test_recall_find_requires_exact_dependencies(self):
        for name,body,error in (
            ("recovery_helper",self.helper,"reviewed GH recall helper differs"),
            ("raw_entry",self.raw_entry,"reviewed raw recall export differs"),
            ("find_helper",self.find_helper,"reviewed recall-find helper differs"),
        ):
            for changed in (None,body+b"\n"):
                with self.subTest(dependency=name,missing=changed is None):
                    with self.assertRaisesRegex(AssertionError,error):
                        self.compare_find(**{name:changed})
        self.assertIn(b"MAX_RANGES = 10",self.find_helper)
        with self.assertRaisesRegex(AssertionError,"reviewed recall-find helper differs"):
            self.compare_find(find_helper=self.find_helper.replace(b"MAX_RANGES = 10",b"MAX_RANGES = 11"))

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

class FrozenSourceAdmission(unittest.TestCase):
    def test_prospective_entry_keeps_the_historical_source_gate(self):
        proof = importlib.import_module("kubectl-native-proof")
        record = ROOT/"docs/benchmark/kubectl-pods-json-v2-k3-freeze.json"
        original = record.read_bytes()
        freeze = json.loads(original)
        self.assertEqual(len(freeze["sourceHashes"]),17)
        for name,expected in freeze["sourceHashes"].items():
            historical = subprocess.check_output(["git","show",m.HISTORICAL+":"+name],cwd=ROOT)
            self.assertEqual(m.digest(historical),expected,name)
        with tempfile.TemporaryDirectory(prefix="lean-source-admission-") as temporary:
            package = Path(temporary)
            (package/"package.json").write_bytes((ROOT/"package.json").read_bytes())
            (package/"NOTICE").write_bytes((ROOT/"NOTICE").read_bytes())
            # Source-gate unit test only: these hashes are not executable proof.
            # A separate preflight checks frozen_sources against the actual build.
            for name in freeze["sourceHashes"]:
                if name.startswith("src/") and name.endswith(".ts"):
                    compiled = package/"dist"/Path(name).relative_to("src").with_suffix(".js")
                    compiled.parent.mkdir(parents=True,exist_ok=True)
                    compiled.write_bytes(b"// source-admission test placeholder\n")
            lean = package/"dist/cli/index.js"
            receipt = proof.frozen_sources(lean,True)
            self.assertEqual(receipt["releaseManifestComparison"]["licenseMode"],"exact native notice candidate")
            (package/"NOTICE").write_bytes((ROOT/"NOTICE").read_bytes()+b" ")
            with self.assertRaisesRegex(AssertionError,"installed native notice differs"):
                proof.frozen_sources(lean,True)
            (package/"NOTICE").write_bytes((ROOT/"NOTICE").read_bytes())
            self.assertEqual(receipt["releaseCLIComparison"]["mode"],m.MODERN_MCP_MODE)
            self.assertEqual(receipt["releaseCLIComparison"]["rawEntryMode"],"verified-recovery-configurable-retention")
            self.assertTrue(receipt["allFrozenNonManifestAndNonEntrySourceHashesMatch"])
            with self.assertRaisesRegex(AssertionError,"historical frozen source differs: src/cli/index.ts"):
                proof.frozen_sources(lean,False)
            original_read = Path.read_bytes
            guarded = set(freeze["sourceHashes"])-m.MANIFESTS-{m.CLI_ENTRY}
            self.assertEqual(len(guarded),14)
            for name in sorted(guarded):
                target = ROOT/name
                def changed(path):
                    body = original_read(path)
                    return body+b"\n" if path == target else body
                with self.subTest(frozen_source=name), patch.object(Path,"read_bytes",changed):
                    with self.assertRaisesRegex(AssertionError,"historical frozen source differs"):
                        proof.frozen_sources(lean,True)
        self.assertEqual(record.read_bytes(),original)

if __name__ == "__main__":
    unittest.main()
