#!/usr/bin/env python3
"""Qualify installed kubectl routing without a new benchmark or external model."""
import argparse
import importlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import traceback

sys.dont_write_bytecode = True
common = importlib.import_module("kubectl-native-common")
fixtures = importlib.import_module("kubectl-native-fixtures")
release_manifest = importlib.import_module("kubectl-native-release-manifest")


def frozen_sources(lean, prospective_release=False):
    repository = Path(__file__).resolve().parents[1]
    record = repository / "docs/benchmark/kubectl-pods-json-v2-k3-freeze.json"
    freeze = json.loads(record.read_text())
    assert freeze["schema"] == "hugr-lean/kubectl-pods-json-v2-k3-freeze/1"
    assert freeze["frozenCodecSha"] == "31ec4d88b5fcc3fda1934fd143bd13136ebda609"
    assert len(freeze["sourceHashes"]) == 17
    actual, installed = {}, {}
    dist = lean.resolve().parent.parent
    manifest_comparison = cli_comparison = None
    if prospective_release:
        manifest_comparison = release_manifest.verify_release_manifests(repository, freeze, dist.parent / "package.json")
        cli_comparison = release_manifest.verify_release_cli(repository, freeze)
    for name, expected in freeze["sourceHashes"].items():
        path = Path(name)
        assert not path.is_absolute() and ".." not in path.parts
        actual[name] = common.sha((repository / path).read_bytes())
        if not (prospective_release and name in release_manifest.MANIFESTS | {release_manifest.CLI_ENTRY}):
            assert actual[name] == expected, "historical frozen source differs: " + name
        if name.startswith("src/") and name.endswith(".ts"):
            compiled = dist / path.relative_to("src").with_suffix(".js")
            installed[str(compiled.relative_to(dist))] = common.sha(compiled.read_bytes())
    return {"record": str(record.relative_to(repository)), "recordSha256": common.sha(record.read_bytes()),
            "frozenCodecSha": freeze["frozenCodecSha"], "observedSourceHashes": actual,
            "allSourceHashesMatch": actual == freeze["sourceHashes"],
            "allFrozenNonManifestSourceHashesMatch": all(actual[n] == h for n, h in freeze["sourceHashes"].items() if n not in release_manifest.MANIFESTS),
            "allFrozenNonManifestAndNonEntrySourceHashesMatch": True,
            "releaseManifestComparison": manifest_comparison,
            "releaseCLIComparison": cli_comparison, "installedModuleHashes": installed,
            "installedHashScope": "actual package bytes; source freeze is checked separately against the historical record"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lean", type=Path, required=True)
    parser.add_argument("--fixtures", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--shell", choices=("bash", "zsh"), required=True)
    parser.add_argument("--client-version", choices=fixtures.PINS, required=True)
    parser.add_argument("--kubectl", type=Path)
    parser.add_argument("--replay-only", action="store_true")
    parser.add_argument("--opencode", type=Path)
    parser.add_argument("--dependencies", type=Path)
    parser.add_argument("--candidate-sha")
    parser.add_argument("--package-provenance", type=Path)
    parser.add_argument("--prospective-release", action="store_true",
                        help="Admit only reviewed manifest and exact GH-recall / bounded recall-find CLI differences")
    args = parser.parse_args()
    assert platform.system() == "Linux", "qualification requires Linux process semantics"
    assert args.lean.is_absolute() and args.lean.is_file()
    assert (args.replay_only or args.kubectl) and bool(args.opencode) == bool(args.dependencies)
    for path in (args.fixtures, args.output, args.kubectl, args.opencode, args.dependencies):
        assert path is None or path.is_absolute(), "proof paths must be absolute"
    args.output.mkdir(parents=True, exist_ok=False)
    manifest = fixtures.verify(args.fixtures)
    assert manifest["clientVersion"] == args.client_version
    shell = "/bin/" + args.shell
    assert Path(shell).is_file() and Path("/usr/bin/ruby").is_file(), "installed Bash/Zsh and Ruby required"
    source = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    if args.candidate_sha:
        assert re.fullmatch("[a-f0-9]{40}", args.candidate_sha) and source == args.candidate_sha
    if args.prospective_release:
        assert args.candidate_sha and args.package_provenance, "prospective release requires candidate and package provenance"
    freeze = frozen_sources(args.lean, args.prospective_release)
    proof = {"schema": "hugr-lean/kubectl-native-qualification/1", "status": "running", "candidateSha": source,
             "shell": shell, "clientVersion": args.client_version, "platform": platform.platform(),
             "installedCli": {"path": str(args.lean.resolve()), "sha256": common.sha(args.lean.resolve().read_bytes())},
             "fixtureManifestSha256": common.sha((args.fixtures / "fixtures.json").read_bytes()),
             "externalModelRequests": 0, "rendererOrCodecChanges": not freeze["allFrozenNonManifestAndNonEntrySourceHashesMatch"],
             "freeze": freeze, "phases": {}}
    if args.package_provenance:
        proof["package"] = json.loads(args.package_provenance.read_text())
        assert proof["package"]["source"] == source
    source_files = list(Path(__file__).parent.glob("kubectl-native-*.py"))
    host = Path(__file__).with_name("kubectl-native-host.mjs")
    if host.is_file():
        source_files.append(host)
    source_files.append(Path(__file__).with_name("curl-terminal-sigkill-smoke.py"))
    proof["proofSources"] = {path.name: common.sha(path.read_bytes()) for path in sorted(source_files)}
    target = args.output / "qualification.json"
    common.save(target, proof)
    try:
        proof["phases"]["deterministicReplay"] = importlib.import_module("kubectl-native-replay").prove(
            args.lean, args.fixtures, shell, args.output / "replay")
        common.save(target, proof)
        if not args.replay_only:
            proof["phases"]["realClientControlledAPI"] = importlib.import_module("kubectl-native-client").prove(
                args.lean, args.kubectl, args.fixtures, shell, args.output / "client", args.opencode, args.dependencies, source)
        proof["status"] = "passed"
    except BaseException as error:
        proof["status"] = "failed"
        proof["failure"] = {"type": type(error).__name__, "message": str(error), "traceback": traceback.format_exc()}
        raise
    finally:
        common.save(target, proof)
    print(json.dumps({"status": proof["status"], "clientVersion": args.client_version, "shell": args.shell,
                      "phases": list(proof["phases"]), "externalModelRequests": 0}))


if __name__ == "__main__":
    main()
