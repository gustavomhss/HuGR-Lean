#!/usr/bin/env python3
"""Boundary regression tests only: no OpenCode, model, namespace or network."""
import os
import pathlib
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
from runtime_guard import create_fresh_runtime, require_no_git_ancestor


class NeutralRuntimeGuardTests(unittest.TestCase):
    def test_empty_cwd_under_git_checkout_is_rejected(self):
        with tempfile.TemporaryDirectory(prefix='native-stop-guard-', dir='/tmp') as base:
            repo = pathlib.Path(base) / 'checkout'
            cwd = repo / 'diagnostics' / 'run-1' / 'native-runtime' / 'cwd'
            cwd.mkdir(parents=True)
            (repo / '.git').write_text('gitdir: /not-opened-by-this-test\n')
            with self.assertRaisesRegex(ValueError, 'Git ancestry'):
                require_no_git_ancestor(cwd)

    def test_symlink_into_git_checkout_is_rejected(self):
        with tempfile.TemporaryDirectory(prefix='native-stop-guard-', dir='/tmp') as base:
            root = pathlib.Path(base)
            cwd = root / 'checkout' / 'cwd'
            cwd.mkdir(parents=True)
            (cwd.parent / '.git').mkdir()
            alias = root / 'apparently-neutral'
            alias.symlink_to(cwd, target_is_directory=True)
            with self.assertRaisesRegex(ValueError, 'Git ancestry'):
                require_no_git_ancestor(alias)

    def test_explicit_tmp_root_ignores_checkout_tmpdir(self):
        with tempfile.TemporaryDirectory(prefix='native-stop-guard-', dir='/tmp') as base:
            repo = pathlib.Path(base) / 'checkout'
            repo.mkdir()
            (repo / '.git').mkdir()
            with patch.dict(os.environ, {'TMPDIR': str(repo)}):
                receipt = create_fresh_runtime()
            runtime = pathlib.Path(receipt['runtimeRoot'])
            try:
                self.assertEqual(runtime.parent, pathlib.Path('/tmp').resolve())
                self.assertNotEqual(runtime.parent, repo)
                self.assertEqual(receipt['ancestry']['gitMarkersFound'], [])
                self.assertEqual(receipt['expectedNativeProjectID'], 'global')
                self.assertEqual(runtime.stat().st_ino, receipt['identity']['inode'])
            finally:
                shutil.rmtree(runtime)


if __name__ == '__main__':
    unittest.main(verbosity=2)
