#!/usr/bin/env python3
import hashlib
import json
import os
import pathlib
import tarfile

root = pathlib.Path(os.environ["RUNNER_TEMP"])
old_meta = json.loads((root / "old-pack.json").read_text(encoding="utf-8"))[0]
new_meta = json.loads((root / "new-pack.json").read_text(encoding="utf-8"))[0]
old_path = root / "old-pack" / old_meta["filename"]
new_path = root / "new-pack" / new_meta["filename"]
old_bytes = old_path.read_bytes()
new_bytes = new_path.read_bytes()
old_sha = hashlib.sha256(old_bytes).hexdigest()
new_sha = hashlib.sha256(new_bytes).hexdigest()
if old_sha != os.environ["OLD_PACKAGE_SHA256"]:
    raise SystemExit(f"old package digest mismatch: {old_sha}")


def members(path: pathlib.Path) -> dict[str, bytes]:
    result: dict[str, bytes] = {}
    with tarfile.open(path, "r:gz") as archive:
        for member in archive.getmembers():
            if member.issym() or member.islnk():
                raise SystemExit(f"unexpected link in package: {member.name}")
            if member.isfile():
                if member.name in result:
                    raise SystemExit(f"duplicate package member: {member.name}")
                source = archive.extractfile(member)
                if source is None:
                    raise SystemExit(f"unreadable package member: {member.name}")
                result[member.name] = source.read()
    return result


old = members(old_path)
new = members(new_path)
if set(old) != set(new):
    raise SystemExit("package member inventory changed")
changed = sorted(name for name in old if old[name] != new[name])
allowed_documentation = {"package/README.md", "package/dist/cli/MANUAL.md"}
if "package/README.md" not in changed or not set(changed) <= allowed_documentation:
    raise SystemExit(f"unexpected changed package members: {changed}")

required = [
    "package/package.json",
    "package/dist/cli/index.js",
    "package/dist/cli/global.js",
    "package/dist/cli/global-run.js",
    "package/dist/cli/runner.js",
    "package/dist/cli/foreground-terminal.js",
    "package/dist/cli/gh-actions.js",
    "package/dist/cli/gh-actions-recovery.js",
    "package/dist/profiles/gh-actions.js",
    "package/dist/profiles/gh-actions-parser.js",
    "package/dist/profiles/gh-actions-view.js",
    "package/dist/raw/index.js",
]
for name in required:
    if name not in old or old[name] != new[name]:
        raise SystemExit(f"runtime/verifier member changed: {name}")

hashes = {name: hashlib.sha256(new[name]).hexdigest() for name in required}
proof = root / "public-docs-proof"
proof.mkdir(parents=True, exist_ok=True)
receipt = {
    "schema": "hugr-lean/package-documentation-equivalence/1",
    "candidateSha": os.environ["FINAL_SHA"],
    "candidateTree": os.environ["FINAL_TREE"],
    "productAncestor": os.environ["PRODUCT_SHA"],
    "oldPackage": {
        "bytes": len(old_bytes),
        "sha256": old_sha,
        "filename": old_meta["filename"],
    },
    "newPackage": {
        "bytes": len(new_bytes),
        "sha256": new_sha,
        "filename": new_meta["filename"],
    },
    "memberCount": len(new),
    "changedMembers": changed,
    "runtimeAndVerifierMembersByteIdentical": True,
    "requiredMemberSHA256": hashes,
    "evidenceTransferBoundary": (
        "Only packaged public documentation bytes changed; every other package member, "
        "including executable, reducer, broker, recovery and verifier members, is byte-identical."
    ),
    "releasePublished": False,
}
(proof / "package-documentation-equivalence.json").write_text(
    json.dumps(receipt, indent=2) + "\n", encoding="utf-8"
)
(proof / "candidate-sha.txt").write_text(os.environ["FINAL_SHA"] + "\n", encoding="utf-8")
(proof / "new-package-sha256.txt").write_text(new_sha + "\n", encoding="utf-8")
print(json.dumps(receipt, sort_keys=True))
