"""Offline exact-checkout and installed-package identity for the hybrid study.

This verifies bytes, not a person's identity or a hostile operator/machine.
A human must independently verify real review/owner references before live use.
"""
import hashlib
import json
import pathlib
import re
import subprocess
import tarfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = "7375296e8fa97ef79f4c6715066f13f6dd8b120f"
FROZEN_BUILD = {
    "src": "c8c514d040201ace064ee157f598b543422d1c91",
    "package.json": "0bd749ac8b67f56404c8d71e2255748772c54bad",
    "package-lock.json": "afa221dc4071e84dd43f6809d5590b0ff207afa7",
    "tsconfig.json": "8101615ca939674f32b7c8e4aeb4a1dc9c59d032",
    "tsconfig.build.json": "778f71d360afbf5b8091177fc781126a3c602150",
    "scripts/build.mjs": "e3f12e58f4205262e5d92dae8a31563d05a014df",
    "scripts/stage-structural-tokenizer.mjs": "655643025b1c7fb7a03a47238aa24f9d90cabf8f"
}
EXECUTOR_FILES = (
    "scripts/structural-model-hybrid-runner.py",
    "scripts/structural-model-hybrid-provenance.py",
    "scripts/structural-model-replay.py",
    "scripts/structural-model-plan.py",
)
MAX_PACKAGE = 64 * 1024 * 1024
MAX_FILES = 4096


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False,
                      allow_nan=False).encode()


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args], timeout=30,
                                   stderr=subprocess.PIPE)


def checkout():
    head = git("rev-parse", "HEAD").decode().strip()
    require(re.fullmatch(r"[a-f0-9]{40}", head), "invalid executor checkout")
    require(not git("status", "--porcelain", "--untracked-files=no"), "dirty tracked executor checkout")
    for path, wanted in FROZEN_BUILD.items():
        require(git("rev-parse", "HEAD:" + path).decode().strip() == wanted,
                "frozen candidate build input changed")
    hashes = {}
    for path in EXECUTOR_FILES:
        data = (ROOT / path).read_bytes()
        require(data == git("show", "HEAD:" + path), "executor or imported source differs from HEAD")
        hashes[path] = digest(data)
    return head, hashes


def archived_files(archive):
    require(archive.is_file() and not archive.is_symlink()
            and 0 < archive.stat().st_size <= MAX_PACKAGE, "invalid package archive")
    files, total, members = {}, 0, 0
    # Read only: never extract archive paths or follow archive links.
    with tarfile.open(archive, mode="r:gz") as tar:
        for m in tar:
            members += 1
            require(members <= MAX_FILES, "package member limit")
            path = pathlib.PurePosixPath(m.name)
            require(not path.is_absolute() and len(path.parts) >= 1 and path.parts[0] == "package"
                    and ".." not in path.parts and "\\" not in m.name, "package member path")
            if m.isdir():
                continue
            require(m.isfile() and len(path.parts) > 1 and m.size >= 0
                    and m.size <= MAX_PACKAGE - total, "package member type or size")
            relative = "/".join(path.parts[1:])
            require(relative not in files, "duplicate package member")
            handle = tar.extractfile(m)
            require(handle is not None, "package member unavailable")
            with handle:
                data = handle.read(m.size + 1)
            require(len(data) == m.size, "package member length")
            total += len(data)
            files[relative] = digest(data)
    require("package.json" in files and "dist/cli/index.js" in files
            and "dist/cli/structural-hybrid-docker.js" in files
            and "dist/cli/structural-tokenizer-assets/tokenizer.cjs" in files,
            "package runtime missing")
    return files


def installed_files(root):
    require(root.is_dir() and not root.is_symlink(), "invalid installed package")
    files, total, visited = {}, 0, 0
    for p in root.rglob("*"):
        visited += 1
        require(visited <= MAX_FILES and not p.is_symlink(), "installed package member limit or link")
        if p.is_dir():
            continue
        require(p.is_file() and p.stat().st_size <= MAX_PACKAGE - total, "installed package type or size")
        data = p.read_bytes()
        total += len(data)
        require(total <= MAX_PACKAGE, "installed package byte limit")
        files[p.relative_to(root).as_posix()] = digest(data)
    return files


def measure(archive, dist):
    head, hashes = checkout()
    require(archive is not None and dist.name == "dist", "exact package archive required")
    archive = archive.absolute()
    dist = dist.absolute()
    require(not dist.is_symlink(), "installed dist link")
    packed = archived_files(archive)
    installed = installed_files(dist.parent)
    require(packed == installed, "installed bytes differ from reviewed archive")
    tokenizer = packed["dist/cli/structural-tokenizer-assets/tokenizer.cjs"]
    require(tokenizer == "e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff",
            "tokenizer identity")
    return {"schema": "hugr-lean/hybrid-execution-provenance/1", "candidateSource": SOURCE,
            "executorCommit": head, "executorFiles": hashes, "frozenBuildObjects": FROZEN_BUILD,
            "packageSHA256": digest(archive.read_bytes()),
            "installedManifestSHA256": digest(canonical(packed)),
            "packageFileCount": len(packed), "tokenizerSHA256": tokenizer}
