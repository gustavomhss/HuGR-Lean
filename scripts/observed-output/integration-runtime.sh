#!/usr/bin/env bash
# Retained historical admission tests require the exact official Node/npm distribution.
set -euo pipefail
: "${INTEGRATION_EVIDENCE:?Choose the qualification evidence directory}"
: "${RUNNER_TEMP:?Runner temporary directory required}"
: "${GITHUB_PATH:?GitHub Actions path handoff required}"
mkdir -p "$INTEGRATION_EVIDENCE"
integration_node_directory=$(mktemp -d "$RUNNER_TEMP/lean-integration-node.XXXXXX")
curl --fail --silent --show-error --location --connect-timeout 30 --max-time 120 \
  https://nodejs.org/dist/v24.22.3/node-v24.22.3-linux-x64.tar.xz \
  --output "$integration_node_directory/node.tar.xz"
python3 - "$integration_node_directory" <<'PY'
import hashlib
import json
import os
import pathlib
import sys
import tarfile

directory = pathlib.Path(sys.argv[1])
archive = directory / "node.tar.xz"
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
assert digest == "4f2b175a6d53a5c617a80dba2676238a0688cef28c6da4eba35c7d844e66fcfb"
with tarfile.open(archive, "r:xz") as package:
    package.extractall(directory, filter="data")
runtime = directory / "node-v24.22.3-linux-x64"
executable_digest = hashlib.sha256((runtime / "bin/node").read_bytes()).hexdigest()
assert executable_digest == "a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01"
record = {"url": "https://nodejs.org/dist/v24.22.3/node-v24.22.3-linux-x64.tar.xz",
          "archiveSHA256": digest, "nodeExecutableSHA256": executable_digest,
          "runtimeDirectory": str(runtime), "scope": "Exact official distribution for retained tests and prospective Linux integration"}
(pathlib.Path(os.environ["INTEGRATION_EVIDENCE"]) / "node-distribution.json").write_text(json.dumps(record, indent=2) + "\n")
with open(os.environ["GITHUB_PATH"], "a") as handoff:
    handoff.write(str(runtime / "bin") + "\n")
PY
