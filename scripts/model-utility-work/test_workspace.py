#!/usr/bin/env python3
"""Offline boundary tests; synthetic Docker receipts do not prove isolation."""
import importlib.util
import io
import json
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("repair_workspace", Path(__file__).with_name("workspace.py"))
w = importlib.util.module_from_spec(spec)
spec.loader.exec_module(w)
ROOT = Path(__file__).resolve().parents[2]
IMAGE = "sha256:" + "a" * 64


def tap(names, passed=True):
    rows = ["TAP version 13"]
    for index, name in enumerate(names, 1):
        rows += ["# Subtest: " + name, ("ok" if passed or index > 3 else "not ok") + f" {index} - {name}"]
    rows += [f"1..{len(names)}", f"# tests {len(names)}", f"# pass {len(names) if passed else 2}",
             f"# fail {0 if passed else 3}", "# cancelled 0", "# skipped 0", "# todo 0"]
    return "\n".join(rows) + "\n"


class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="repair-workspace-test-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.work = self.root / "work"
        for relative in ("project/src", "project/tests", "authority/baseline/src", "authority/acceptance", "receipts", "deps"):
            (self.work / relative).mkdir(parents=True, exist_ok=True)
        self.project = self.work / "project"
        values = {"src/main.ts": "export const value = 1;\n// 雪\n// token\n",
                  "package.json": '{"scripts":{"build":"node scripts/build.mjs"}}\n',
                  "tests/noise-editor-collision.test.ts": "// frozen test\n",
                  "tests/noise-editor-json-reference-proof.ts": "// frozen helper\n"}
        for relative, text in values.items():
            (self.project / relative).write_text(text)
            if relative.startswith("src/"):
                (self.work / "authority/baseline" / relative).write_text(text)
        self.task = {"acceptanceCommand": ["node", "--import", "tsx", "--test", "--test-reporter=tap", "tests/noise-editor-collision.test.ts"],
                     "requiredAcceptance": {"testNames": ["case " + str(i) for i in range(5)]},
                     "immutableInputs": {p: w.sha(t.encode()) for p, t in values.items() if not p.startswith("src/")}}
        self.ws = w.Workspace(self.work, self.work / "deps", IMAGE, self.task, w.inventory(self.project), {})

    def test_intentional_range_is_complete_capture_and_offset_is_equivalent(self):
        whole = self.ws.dispatch("read_file", {"path": "src/main.ts"})
        self.assertTrue(whole["complete"])
        self.assertFalse(whole["partialFile"])
        first = self.ws.read_file("src/main.ts", start_line=2, end_line=2)
        second = self.ws.read_file("/workspace/src/main.ts", offset=2, limit=1)
        self.assertEqual(first, second)
        self.assertEqual((first["complete"], first["truncated"], first["partialFile"]), (True, False, True))
        self.assertIn("2: // 雪", first["output"])
        self.assertIn("Use offset=3 to continue.", first["output"])
        tail = self.ws.read_file("src/main.ts", offset=first["nextOffset"])
        self.assertIn("3: // token", tail["output"])
        self.assertTrue(tail["complete"])
        self.assertFalse(self.ws.dispatch("read_file", {"path": "src/main.ts", "offset": 2, "start_line": 1})["ok"])
        self.assertFalse(self.ws.dispatch("read_file", {"path": "src/main.ts", "limit": 1, "end_line": 1})["ok"])

    def test_byte_cap_is_explicit_and_unicode_continuation_keeps_lines(self):
        path = self.project / "large.txt"
        path.write_text(("雪" * 30 + "\n") * 14000)
        first = self.ws.read_file("large.txt")
        self.assertFalse(first["complete"])
        self.assertTrue(first["truncated"])
        self.assertLessEqual(len(first["output"].encode()), w.READ_BYTES)
        second = self.ws.read_file("large.txt", offset=first["nextOffset"])
        self.assertEqual(second["startLine"], first["endLine"] + 1)
        self.assertEqual(second["endLine"], 14000)
        self.assertTrue(second["complete"])
        path.write_text("x" * w.READ_BYTES)
        self.assertFalse(self.ws.dispatch("read_file", {"path": "large.txt"})["ok"])

    def test_listing_and_literal_search_paginate_without_changing_total(self):
        (self.project / "src/many.ts").write_text("token. literal\n" * 250)
        result = self.ws.search("token.", offset=195, limit=10)
        self.assertEqual((result["total"], result["nextOffset"], len(result["matches"])), (250, 205, 10))
        self.assertEqual(result["matches"][0]["line"], 196)
        self.assertTrue(result["truncated"])
        self.assertTrue(result["complete"])
        listing = self.ws.list_files("src", limit=1)
        self.assertEqual(listing["total"], 2)
        self.assertEqual(self.ws.list_files("src", offset=listing["nextOffset"])["files"], ["src/many.ts"])
        self.assertFalse(self.ws.dispatch("search", {"query": "", "path": "src"})["ok"])

    def test_paths_symlinks_and_edit_scope_cannot_reach_other_files(self):
        outside = self.root / "outside.ts"; outside.write_text("secret sentinel")
        (self.project / "src/link.ts").symlink_to(outside)
        for op, args in [("read_file", {"path": "../outside.ts"}), ("read_file", {"path": str(outside)}),
                         ("read_file", {"path": "src/link.ts"}), ("search", {"query": "sentinel", "path": "src"}),
                         ("replace_text", {"path": "src/link.ts", "old": "secret", "new": "changed"}),
                         ("replace_text", {"path": "package.json", "old": "build", "new": "skip"}),
                         ("replace_text", {"path": "src/new.ts", "old": "x", "new": "y"})]:
            self.assertFalse(self.ws.dispatch(op, args)["ok"], (op, args))
        self.assertEqual(outside.read_text(), "secret sentinel")

    def test_replace_requires_unique_literal_and_diff_does_not_seal(self):
        path = self.project / "src/main.ts"
        path.write_text("aaaa\n")
        self.assertFalse(self.ws.dispatch("replace_text", {"path": "src/main.ts", "old": "aa", "new": "b"})["ok"])
        self.assertFalse(self.ws.dispatch("replace_text", {"path": "src/main.ts", "old": "", "new": "b"})["ok"])
        path.write_text((self.work / "authority/baseline/src/main.ts").read_text())
        result = self.ws.dispatch("replace_text", {"path": "src/main.ts", "old": "value = 1", "new": "value = 2"})
        self.assertTrue(result["ok"])
        diff = self.ws.dispatch("diff", {})
        self.assertEqual(diff["changedPaths"], ["src/main.ts"])
        self.assertIn("-export const value = 1;", diff["output"])
        self.assertIn("+export const value = 2;", diff["output"])
        self.assertFalse(self.ws.sealed)

    def test_docker_command_has_only_readonly_inputs_and_no_host_environment(self):
        args = self.ws._argv(["docker", "--host", "unix:///var/run/docker.sock"], self.project, "owned-name", ["npm", "run", "build"])
        for key, value in [("--network", "none"), ("--cap-drop", "ALL"), ("--security-opt", "no-new-privileges"),
                           ("--user", "1000:1000"), ("--pids-limit", "128")]:
            self.assertEqual(args[args.index(key) + 1], value)
        self.assertIn("--read-only", args)
        self.assertIn("--pull=never", args)
        self.assertIn("-i", args)
        mounts = [args[i + 1] for i, v in enumerate(args) if v == "--mount"]
        self.assertEqual(len(mounts), 3)
        self.assertTrue(all(x.endswith(",readonly") for x in mounts))
        self.assertFalse(any("docker.sock" in x or "/receipts" in x or "/baseline" in x for x in mounts))
        self.assertEqual(args[-3:], ["npm", "run", "build"])
        self.assertEqual(set(w.CONTROL_ENV), {"PATH", "LC_ALL"})

    def test_no_docker_is_a_retained_failure_not_host_execution(self):
        with patch.object(w.shutil, "which", return_value=None), patch.object(w.subprocess, "Popen") as launched:
            result = self.ws.dispatch("check", {"name": "acceptance"})
        launched.assert_not_called()
        self.assertEqual(result["kind"], "bash")
        self.assertFalse(result["complete"])
        self.assertTrue(result["infrastructure"])
        self.assertIsNone(result["exitCode"])
        self.assertTrue(Path(result["receiptPath"]).is_file())
        self.assertTrue(Path(result["stdoutPath"]).is_file())

    def test_dependency_import_resolves_from_the_mounted_real_path(self):
        # Node follows the workspace symlink before resolving dependencies of tsx.
        # Exercise that behavior with inert packages, without Docker or project code.
        argv = self.ws._argv(["docker"], self.project, "resolution", ["node"])
        mounts = [argv[index + 1] for index, item in enumerate(argv) if item == "--mount"]
        mount = next(item for item in mounts if f"src={self.ws.deps_root}," in item)
        destination = dict(part.split("=", 1) for part in mount.split(",") if "=" in part)["dst"]
        container = self.root / "container"
        modules = container / destination.lstrip("/")
        for name, body in (("tsx", "import { sentinel } from 'esbuild'; export default sentinel;\n"),
                           ("esbuild", "export const sentinel = 'resolved';\n")):
            package = modules / name
            package.mkdir(parents=True)
            (package / "package.json").write_text(json.dumps({"type": "module", "exports": "./index.mjs"}))
            (package / "index.mjs").write_text(body)
        project = container / "workspace"
        project.mkdir(parents=True)
        link = shlex.split(next(line for line in w.LAUNCH.splitlines() if line.startswith("ln -s ")))
        (container / link[3].lstrip("/")).symlink_to(container / link[2].lstrip("/"))
        result = subprocess.run(["node", "--input-type=module", "-e",
                                 "import value from 'tsx'; if (value !== 'resolved') process.exit(1);"],
                                cwd=project, capture_output=True, text=True, timeout=10)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_capture_limit_and_timeout_preserve_partial_bytes_and_cleanup(self):
        # These are synthetic capture clients, not project code or isolation proof.
        for name, script, timeout, bound, expected in [
            ("timeout", "import time; print('partial',flush=True); time.sleep(2)", 0.05, 4096, "timeout"),
            ("output", "print('x'*1000,flush=True)", 2, 64, "output_bytes")]:
            area = self.work / name; area.mkdir()
            with patch.object(w, "CHECK_SECONDS", timeout), patch.object(w, "CAPTURE_BYTES", bound), \
                    patch.object(w.subprocess, "run", return_value=subprocess.CompletedProcess([], 0, b"", b"")) as stop:
                result = self.ws._capture([sys.executable, "-u", "-c", script], area, ["docker"], "owned-only")
            self.assertFalse(result["complete"])
            self.assertEqual(result["limit"], expected)
            self.assertTrue(result["cleanupComplete"])
            self.assertGreater((area / "stdout.bin").stat().st_size, 0)
            self.assertLessEqual((area / "stdout.bin").stat().st_size, bound)
            stop.assert_called_once()

    def test_verifier_uses_fresh_snapshot_and_is_independent_of_model_final(self):
        self.ws.replace_text("src/main.ts", "value = 1", "value = 2")
        snapshots = []
        def check(name, *, project):
            snapshots.append(project)
            self.assertNotEqual(project, self.project)
            self.assertEqual(w.inventory(project), w.inventory(self.project))
            return {"stdout": tap(self.task["requiredAcceptance"]["testNames"]) if name == "acceptance" else "", "stderr": "",
                    "exitCode": 0, "signal": None, "complete": True, "cleanupComplete": True}
        with patch.object(self.ws, "check", side_effect=check):
            result = self.ws.verify()
        self.assertTrue(result["passed"])
        self.assertEqual(len(snapshots), 3)
        self.assertTrue(Path(result["finalSourcePath"]).is_file())
        self.assertTrue(Path(result["verificationPath"]).is_file())
        self.assertTrue(Path(result["diffPath"]).is_file())
        self.assertFalse(self.ws.dispatch("replace_text", {"path": "src/main.ts", "old": "2", "new": "3"})["ok"])

    def test_verifier_retains_red_results_and_rejects_modified_acceptance(self):
        self.ws.replace_text("src/main.ts", "value = 1", "value = 2")
        with patch.object(self.ws, "check", return_value={"stdout": tap(self.task["requiredAcceptance"]["testNames"], False),
                          "stderr": "", "exitCode": 1, "complete": True}):
            result = self.ws.verify()
        self.assertFalse(result["passed"])
        self.assertEqual(len(result["checks"]), 3)
        self.ws.sealed = False
        shutil.rmtree(self.work / "final")
        (self.project / "tests/noise-editor-collision.test.ts").write_text("removed test")
        with patch.object(self.ws, "check") as check:
            rejected = self.ws.verify()
        check.assert_not_called()
        self.assertFalse(rejected["passed"])
        self.assertIn("tests/noise-editor-collision.test.ts", rejected["illegalChanges"])


class PreparationTests(unittest.TestCase):
    def fixture(self, root, unsafe=False):
        evidence = ROOT / "docs/evidence/noise-editor-pilot"
        task = json.loads((evidence / "task/manifest.json").read_text())
        source = root / "source"; source.mkdir()
        deps = root / "dependencies/node_modules"; deps.mkdir(parents=True)
        (deps.parent / "package-lock.json").write_bytes((ROOT / "package-lock.json").read_bytes())
        for name in ("tsx", "typescript", "@types/node"):
            path = deps / name; path.mkdir(parents=True)
            (path / "package.json").write_text('{"version":"synthetic"}')
        values = {p: (ROOT / p).read_bytes() for p in task["immutableInputs"] if not p.startswith("tests/")}
        values.update({"src/main.ts": b"export const original = true;\n", "AGENTS.md": b"Unchanged synthetic instructions.\n"})
        if unsafe:
            values["../outside"] = b"escape"
        data = io.BytesIO()
        with tarfile.open(fileobj=data, mode="w") as tar:
            for name, content in values.items():
                item = tarfile.TarInfo(name); item.size = len(content); item.mode = 0o644
                tar.addfile(item, io.BytesIO(content))
        def git(args, **kwargs):
            self.assertEqual(args[-3:], ["archive", "--format=tar", w.BASE])
            kwargs["stdout"].write(data.getvalue())
            return subprocess.CompletedProcess(args, 0)
        return source, evidence, deps, git

    def test_preparation_pins_source_acceptance_and_excludes_history_reference(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); source, evidence, deps, git = self.fixture(root)
            with patch.object(w.subprocess, "run", side_effect=git):
                workspace = w.prepare(source, evidence, root / "work", deps, IMAGE)
            self.assertFalse((workspace.project / ".git").exists())
            self.assertFalse((workspace.project / "reference").exists())
            self.assertFalse((workspace.project / "node_modules").exists())
            self.assertEqual((workspace.project / "AGENTS.md").read_text(), "Unchanged synthetic instructions.\n")
            for path, digest in workspace.task["immutableInputs"].items():
                self.assertEqual(w.sha((workspace.project / path).read_bytes()), digest)
            self.assertFalse((workspace.work_root / "source.tar").exists())

    def test_preparation_rejects_unsafe_archive_and_mutable_image_tag(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); source, evidence, deps, git = self.fixture(root, unsafe=True)
            with self.assertRaises(w.ToolError):
                w.prepare(source, evidence, root / "tag", deps, "node:22.17.1")
            with patch.object(w.subprocess, "run", side_effect=git), self.assertRaises(w.ToolError):
                w.prepare(source, evidence, root / "work", deps, IMAGE)
            self.assertFalse((root / "outside").exists())


if __name__ == "__main__":
    unittest.main()
