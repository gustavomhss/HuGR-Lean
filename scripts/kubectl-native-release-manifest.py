#!/usr/bin/env python3
"""Prospective packaging-only compatibility with immutable historical codec evidence."""
import copy
import hashlib
import json
from pathlib import Path
import re
import subprocess

MANIFESTS = frozenset(("package.json", "package-lock.json"))
HISTORICAL = "31ec4d88b5fcc3fda1934fd143bd13136ebda609"
REVIEWED_TEST_SCRIPTS = {
    "test": "node scripts/ci-test-partition.mjs general",
    "test:research": "node scripts/ci-test-partition.mjs research",
}

def digest(body):
    return hashlib.sha256(body).hexdigest()

def compare_manifests(historical, current, installed):
    """Allow only version identities and the exact new developer-only test entrypoints."""
    assert installed == current["package.json"], "installed manifest differs from candidate"
    old = json.loads(historical["package.json"])
    new = json.loads(current["package.json"])
    old_lock = json.loads(historical["package-lock.json"])
    new_lock = json.loads(current["package-lock.json"])
    assert old["name"] == new["name"] == "hugr-lean"
    assert old["type"] == new["type"] == "module"
    version = new["version"]
    assert isinstance(version, str) and re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version)
    expected = copy.deepcopy(old)
    expected["version"] = version
    script_mode = "historical"
    if new["scripts"] != old["scripts"]:
        expected["scripts"].update(REVIEWED_TEST_SCRIPTS)
        script_mode = "reviewed partition"
    assert new == expected, "manifest changed outside release version / reviewed test entrypoints"
    assert old_lock["version"] == old_lock["packages"][""]["version"] == old["version"]
    assert old_lock["name"] == old_lock["packages"][""]["name"] == old["name"]
    expected_lock = copy.deepcopy(old_lock)
    expected_lock["version"] = version
    expected_lock["packages"][""]["version"] = version
    assert new_lock == expected_lock, "lockfile changed outside root version identities"
    return {"historicalVersion":old["version"], "candidateVersion":version,
            "testScriptMode":script_mode, "installedManifestMatchesCandidate":True,
            "historicalHashes":{k:digest(v) for k,v in historical.items()},
            "candidateHashes":{k:digest(v) for k,v in current.items()},
            "scope":"prospective packaging metadata only; no transfer of historical model qualification"}

def verify_release_manifests(repository, freeze, installed_manifest):
    assert freeze["frozenCodecSha"] == HISTORICAL
    historical = {}
    current = {}
    for name in sorted(MANIFESTS):
        body = subprocess.check_output(["git","show",HISTORICAL+":"+name],cwd=repository)
        assert digest(body) == freeze["sourceHashes"][name], "historical manifest identity differs: "+name
        historical[name] = body
        current[name] = (Path(repository)/name).read_bytes()
    return compare_manifests(historical,current,Path(installed_manifest).read_bytes())
