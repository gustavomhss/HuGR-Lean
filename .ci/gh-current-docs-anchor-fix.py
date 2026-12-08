#!/usr/bin/env python3
from pathlib import Path

path = Path("src/cli/MANUAL.md")
text = path.read_text(encoding="utf-8")
old = (
    '<a id="github-actions-matrix-logs-unreleased-candidate"></a>\n'
    '### GitHub Actions matrix logs (integrated, unreleased)\n\n'
    'After installing a package built from this delivery source, run `hugr-lean on` once and open a normal new\n'
)
new = (
    '### GitHub Actions matrix logs (unreleased candidate)\n\n'
    '**Status: integrated in the delivery source after v0.7.0; not present in the published v0.7.0 package.**\n\n'
    'After installing a package built from this delivery source, run `hugr-lean on` once and open a normal new\n'
)
if text.count(old) != 1:
    raise SystemExit(f"expected one temporary heading, found {text.count(old)}")
path.write_text(text.replace(old, new), encoding="utf-8")
