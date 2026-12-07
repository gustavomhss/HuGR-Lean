#!/usr/bin/env python3
"""Exact source and additive research scope, with no network or model calls."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

BASE = 'd601013bb60d91df4c55fa443cfea22566b458e5'
BASE_TREE = 'aba97f0f20321cf45f019d3ecf7af80af66a8d05'
PREFIX = 'scripts/observed-output/request-context/'
ALLOWED = {
    '.github/workflows/request-context-boundary.yml',
    'docs/plans/observed-output/REQUEST-CONTEXT-BOUNDARY.md',
    'docs/plans/observed-output/REQUEST-CONTEXT-BOUNDARY-RESULTS.md',
    'tests/observed-request-context.test.ts',
    *[PREFIX + name for name in ['boundary.ts', 'plugin.ts', 'native-host.mjs', 'native-provider.mjs',
      'reverse_probe.py', 'mutation.mjs', 'namespace.sh', 'identity.py', 'verify-native.py', 'inventory.py']],
    *['fixtures/observed-output/request-context/' + name for name in ['CONTRACT.md', 'upstream-sources.zip',
      'upstream-report.md', 'reader-controls.zip', 'reader-receipt.json', 'SOURCES.md',
      'upstream-rg-supplement.zip', 'source-reviews.zip', 'native-proof.zip', 'retained-result.json']],
}
REQUIRED = ALLOWED - {
    'docs/plans/observed-output/REQUEST-CONTEXT-BOUNDARY-RESULTS.md',
    *['fixtures/observed-output/request-context/' + name for name in ['upstream-rg-supplement.zip',
      'source-reviews.zip', 'native-proof.zip', 'retained-result.json']],
}

def git(*args):
    return subprocess.check_output(['git', *args])

def tree(ref):
    entries = {}
    for item in git('ls-tree', '-rz', ref).split(b'\0'):
        if item:
            meta, path = item.decode().split('\t', 1)
            entries[path] = meta
    return entries

def main():
    assert len(sys.argv) == 2
    out = Path(sys.argv[1]); out.mkdir(exist_ok=True)
    head = git('rev-parse', 'HEAD').decode().strip()
    assert head == os.environ['GITHUB_SHA'] == os.environ['GITHUB_WORKFLOW_SHA']
    assert git('status', '--porcelain', '--untracked-files=no') == b''
    git('merge-base', '--is-ancestor', BASE, head)
    assert git('rev-parse', BASE + '^{tree}').decode().strip() == BASE_TREE
    base, candidate = tree(BASE), tree(head)
    assert len(base) == 4925
    assert all(candidate.get(path) == value for path, value in base.items()), 'Existing file changed'
    added = set(candidate) - set(base)
    assert REQUIRED <= added <= ALLOWED, sorted(added ^ REQUIRED)
    assert all(candidate[path].startswith('100644 blob ') for path in added)
    extra = ['src/core/structured-json.ts', 'src/core/types.ts', 'scripts/opencode-boundary.mjs',
      'scripts/automatic-host-proof.mjs', 'scripts/observed-output/utility-client-dependencies.mjs',
      'scripts/observed-output/native-dependencies/package.json',
      'scripts/observed-output/native-dependencies/package-lock.json',
      'scripts/observed-output/codemode-native-dependencies-install.mjs',
      'scripts/observed-output/codemode-process-supervisor.py', 'scripts/observed-output/integration-runtime.sh']
    pins = []
    for name in sorted(added | set(extra)):
        raw = Path(name).read_bytes()
        assert raw == git('show', head + ':' + name)
        pins.append({'file': name, 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
    result = {'schema': 'request-context-source-identity-1', 'sourceCommit': head,
      'sourceTree': git('rev-parse', 'HEAD^{tree}').decode().strip(), 'base': BASE,
      'baselineFilesPreserved': len(base), 'baselineUnchanged': True, 'addedFiles': sorted(added),
      'sourcePins': pins, 'productionActivation': False, 'externalModelCalls': 0,
      'compressionClaim': False, 'scope': 'Research-only final-request boundary and controlled native proof'}
    (out / 'source-identity.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({'pass': True, 'baselinePreserved': len(base), 'sourcePins': len(pins), 'added': len(added)}))

if __name__ == '__main__':
    main()
