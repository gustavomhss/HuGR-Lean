#!/usr/bin/env bash
# Native capture only. Never enables Lean or changes its launcher.
set -euo pipefail
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
exec python3 "$script_dir/kubectl-pods-capture.py" "$@"
