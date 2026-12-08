#!/usr/bin/env python3
"""Prospective release admission without changing immutable historical codec evidence."""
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

# Independently reviewed, exact two-hunk CLI delta in #217 candidate 28c54590.
# The default historical proof still admits only all 17 exact original hashes.
CLI_ENTRY = "src/cli/index.ts"
GH_RECALL_HELPER = "src/cli/gh-actions-recovery.ts"
GH_RECALL_ENTRY_BLOB = "667abe09e136052682c8a9c1878de7a5d6bbc84e"
GH_RECALL_HELPER_BLOB = "20b568a1f3e465ab52322a6b447c1660505b905f"
CLI_IMPORT = b'import { RawStore, defaultRawDirectory, recallLines } from "../raw/index.js";\n'
CLI_RECALL = b'  const text = await new RawStore(typeof directory === "string" ? { directory } : {}).get(id);\n'
GH_IMPORT = b'import { ghActionsRawDirectory, ghActionsRecallId } from "./gh-actions-recovery.js";\n'
GH_RECALL = (b'  const ghId = ghActionsRecallId(id);\n'
             b'  const selectedDirectory = typeof directory === "string" ? directory : ghId ? ghActionsRawDirectory() : undefined;\n'
             b'  const text = await new RawStore(selectedDirectory === undefined ? {} : { directory: selectedDirectory }).get(ghId ?? id);\n')

def git_blob(body):
    return hashlib.sha1(b"blob "+str(len(body)).encode()+b"\0"+body).hexdigest()

def expected_gh_recall_cli(historical):
    assert historical.count(CLI_IMPORT) == historical.count(CLI_RECALL) == 1
    return historical.replace(CLI_IMPORT,CLI_IMPORT+GH_IMPORT).replace(CLI_RECALL,GH_RECALL)

def compare_cli(historical, current, recovery_helper):
    mode = "historical-exact"
    receipt = {"historicalSha256":digest(historical), "candidateSha256":digest(current)}
    if current != historical:
        assert current == expected_gh_recall_cli(historical), "unreviewed frozen CLI delta"
        assert git_blob(current) == GH_RECALL_ENTRY_BLOB, "reviewed CLI blob differs"
        assert recovery_helper is not None and git_blob(recovery_helper) == GH_RECALL_HELPER_BLOB, "reviewed GH recall helper differs"
        mode = "gh-actions-recall-only"
        receipt["ghRecallHelperSha256"] = digest(recovery_helper)
    return {**receipt,"mode":mode,"scope":"explicit CLI compatibility only; new native proof required; no historical model evidence transfer"}

def verify_release_cli(repository, freeze):
    assert freeze["frozenCodecSha"] == HISTORICAL
    historical = subprocess.check_output(["git","show",HISTORICAL+":"+CLI_ENTRY],cwd=repository)
    assert digest(historical) == freeze["sourceHashes"][CLI_ENTRY], "historical CLI identity differs"
    current = (Path(repository)/CLI_ENTRY).read_bytes()
    helper = Path(repository)/GH_RECALL_HELPER
    return compare_cli(historical,current,helper.read_bytes() if helper.is_file() else None)
