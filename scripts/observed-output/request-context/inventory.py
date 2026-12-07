#!/usr/bin/env python3
"""Retain reports/raw bodies, excluding temporary host homes, dependencies and caches."""
import hashlib
import json
from pathlib import Path
import shutil
import sys

assert len(sys.argv) == 3
source, out = map(Path, sys.argv[1:]); assert source.is_dir() and not out.exists(); out.mkdir()
pins = []
for item in sorted(source.rglob('*')):
    relative = item.relative_to(source)
    if any(part in {'runtime', 'cache', 'node_modules', '__pycache__'} for part in relative.parts):
        continue
    assert not item.is_symlink(), str(relative)
    if not item.is_file():
        continue
    raw = item.read_bytes(); assert len(raw) <= 32 * 1024 * 1024
    target = out / relative; target.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(item, target)
    pins.append({'file': relative.as_posix(), 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
assert pins
manifest = {'schema': 'request-context-boundary-artifact-1', 'files': pins,
  'fileCountExcludingManifest': len(pins), 'totalBytesExcludingManifest': sum(item['bytes'] for item in pins),
  'exclusions': ['runtime', 'cache', 'node_modules', '__pycache__'],
  'externalModelCalls': 0, 'compressionClaim': False}
(out / 'artifact-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
print(json.dumps({'files': len(pins), 'bytes': manifest['totalBytesExcludingManifest']}))
