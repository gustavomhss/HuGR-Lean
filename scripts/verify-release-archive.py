#!/usr/bin/env python3
"""Verify release handoff without extracting untrusted paths or running package code."""
import argparse
import base64
import hashlib
import json
import pathlib
import posixpath
import re
import tarfile

MAX_BYTES = 64 * 1024 * 1024
ROOT_FILES = {"package.json", "README.md", "LICENSE", "NOTICE", "CHANGELOG.md",
              "SECURITY.md", "docs/BENCHMARK_REAL.md"}
REQUIRED = ROOT_FILES | {"dist/index.js", "dist/index.d.ts", "dist/core/index.js",
                         "dist/core/index.d.ts", "dist/raw/index.js", "dist/raw/index.d.ts",
                         "dist/cli/index.js", "dist/cli/shell.js", "licenses/TRS-MIT.txt"}

STRUCTURAL_ASSET = "dist/cli/structural-tokenizer-assets/tokenizer.cjs"
STRUCTURAL_PINS = {
    STRUCTURAL_ASSET: "e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff",
    "licenses/TIKTOKEN-MIT.txt": "418cb499b436128d653d79941333a5437b7be2ea9213dcc2f04d15d5d2c51d86",
    "licenses/BASE64-JS-MIT.txt": "5b37224c080cdcc97c871ada971c224e9926370fe74f11b539aa1cf9f3b1aca1",
}
STRUCTURAL_REQUIRED = set(STRUCTURAL_PINS) | {
    "dist/cli/structural-native.js", "dist/cli/structural-async.js",
    "dist/cli/structural-worker.js", "dist/cli/structural-recover.js",
    "dist/profiles/structural/document.js",
}

def require(condition, message):
    if not condition:
        raise ValueError(message)

def digest(data, algorithm="sha256"):
    return hashlib.new(algorithm, data).hexdigest()

def verify_structural_bundle(manifest, inventory, hashes):
    """Verify the new self-contained runtime without breaking retained legacy archives."""
    prefix = "dist/cli/structural-tokenizer-assets/"
    dev = manifest.get("devDependencies", {})
    detected = bool(STRUCTURAL_REQUIRED.intersection(inventory)) or any(
        n.startswith(prefix) for n in inventory) or "js-tiktoken" in dev
    if not detected:
        return False
    require(STRUCTURAL_REQUIRED <= set(inventory), "Structural bundle or notice missing")
    require({n for n in inventory if n.startswith(prefix)} == {STRUCTURAL_ASSET},
            "Unexpected structural tokenizer asset")
    require(not any(manifest.get(k) for k in ("dependencies", "optionalDependencies",
        "peerDependencies", "bundleDependencies", "bundledDependencies")),
        "Unexpected structural runtime dependency")
    require(dev.get("js-tiktoken") == "1.0.21" and dev.get("base64-js") == "1.5.1",
            "Structural build dependency pin differs")
    for name, expected in STRUCTURAL_PINS.items():
        require(hashes.get(name) == expected, "Structural artifact digest differs: " + name)
    return True

def regular_bytes(path, limit=MAX_BYTES):
    require(path.is_file() and not path.is_symlink(), "Expected regular file: " + path.name)
    require(path.stat().st_size <= limit, "File exceeds verification bound: " + path.name)
    return path.read_bytes()

def allowed(name):
    if not isinstance(name, str) or not name or "\\" in name or "\x00" in name:
        return False
    parts = name.split("/")
    if any(not p or p in {".", ".."} or p.startswith(".") for p in parts):
        return False
    return (name in ROOT_FILES or
            (parts[0] in {"dist", "licenses"} and len(parts) > 1) or
            (len(parts) >= 3 and parts[0] == "fixtures" and parts[-1] == "SOURCES.md"))

# The main user-facing Markdown files are shipped, while most repository
# manuals and benchmark inputs are deliberately not. Check inline local links
# against the actual package inventory, not just the checkout.
PUBLIC_DOCS = {"README.md", "SECURITY.md", "CHANGELOG.md", "docs/BENCHMARK_REAL.md"}

def verify_public_doc_links(name, body, inventory):
    fence = None
    for line in body.decode("utf-8").splitlines():
        marker = re.match(r"^ {0,3}(\x60{3,}|~{3,})(.*)$", line)
        if fence:
            if marker and marker[1][0] == fence[0] and len(marker[1]) >= len(fence) and not marker[2].strip():
                fence = None
            continue
        if marker:
            fence = marker[1]
            continue
        for ref in re.findall(r"\]\(([^)\s]+)\)", line):
            if ref.startswith("#") or re.match(r"^(?:https?://|mailto:)", ref, re.I):
                continue
            target = posixpath.normpath(posixpath.join(posixpath.dirname(name), ref.split("#", 1)[0]))
            require(target in inventory, "Broken packaged documentation link: " + name + " -> " + ref)
    require(fence is None, "Unclosed packaged documentation fence: " + name)

def verify(directory, candidate, version, sha256, source=None):
    directory = pathlib.Path(directory)
    require(re.fullmatch(r"[0-9a-f]{40}", candidate) is not None, "Invalid source identity")
    require(re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version) is not None, "Invalid version")
    require(re.fullmatch(r"[0-9a-f]{64}", sha256) is not None, "Invalid expected digest")
    filename = f"hugr-lean-{version}.tgz"
    require({p.name for p in directory.iterdir()} ==
            {filename, filename + ".sha256", "source-commit.txt", "pack.json"},
            "Unexpected or missing release handoff files")
    require(regular_bytes(directory / "source-commit.txt", 128) == (candidate+"\n").encode(), "Source identity mismatch")
    require(regular_bytes(directory / (filename+".sha256"), 256) == (sha256+"  "+filename+"\n").encode(), "Checksum sidecar mismatch")
    archive_path = directory / filename
    archive = regular_bytes(archive_path)
    require(digest(archive) == sha256, "Archive digest mismatch")
    metadata = json.loads(regular_bytes(directory/"pack.json", 8*1024*1024))
    require(isinstance(metadata, list) and len(metadata) == 1, "Expected one npm pack record")
    pack = metadata[0]
    require(pack["name"] == "hugr-lean" and pack["version"] == version and pack["filename"] == filename, "npm pack identity mismatch")
    require(pack["size"] == len(archive), "npm pack compressed size mismatch")
    require(pack["shasum"] == digest(archive, "sha1"), "npm pack SHA1 mismatch")
    require(pack["integrity"] == "sha512-"+base64.b64encode(hashlib.sha512(archive).digest()).decode(), "npm integrity mismatch")
    expected = {}
    for row in pack["files"]:
        name = row["path"]
        require(allowed(name) and name not in expected, "Disallowed or duplicate npm pack path: " + repr(name))
        require(type(row["size"]) is int and 0 <= row["size"] <= MAX_BYTES, "Invalid declared file size")
        expected[name] = row["size"]
    require(REQUIRED <= expected.keys(), "Required package files missing")
    require(len(expected) <= 10000 and sum(expected.values()) <= MAX_BYTES, "Archive inventory exceeds bounds")
    seen = set()
    manifest = None
    structural_hashes = {}
    with tarfile.open(archive_path, "r:gz") as tar:
        for member in tar:
            require(member.isfile() and member.name.startswith("package/"), "Unexpected archive member kind or prefix")
            name = member.name[len("package/"):]
            require(name in expected and name not in seen and member.size == expected[name], "Unexpected/duplicate archive member or size")
            seen.add(name)
            with tar.extractfile(member) as file:
                body = file.read(MAX_BYTES+1)
            require(len(body) == member.size, "Truncated archive member")
            if name in STRUCTURAL_PINS:
                structural_hashes[name] = digest(body)
            if name == "package.json":
                manifest = json.loads(body)
            if name in PUBLIC_DOCS:
                verify_public_doc_links(name, body, expected)
            if source is not None:
                original = pathlib.Path(source)/name
                require(regular_bytes(original) == body, "Archive differs from source/build: "+name)
    require(seen == expected.keys(), "Missing declared archive member")
    require(manifest and manifest.get("name") == "hugr-lean" and manifest.get("version") == version, "Installed manifest identity mismatch")
    structural = verify_structural_bundle(manifest, seen, structural_hashes)
    if source is not None:
        source = pathlib.Path(source)
        notes = {p.relative_to(source).as_posix() for p in (source/"fixtures").rglob("SOURCES.md") if p.is_file()}
        require(notes and notes <= seen, "Missing fixture source notes")
        for folder in ["dist", "licenses"]:
            files = {p.relative_to(source).as_posix() for p in (source/folder).rglob("*") if p.is_file()}
            require(files and files <= seen, "Missing build/license files: "+folder)
    return {"candidate":candidate, "version":version, "sha256":sha256, "bytes":len(archive), "files":len(seen), "sourceCompared":source is not None, "structuralBundleVerified":structural}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory")
    parser.add_argument("candidate")
    parser.add_argument("version")
    parser.add_argument("sha256")
    parser.add_argument("--source")
    args = parser.parse_args()
    print(json.dumps(verify(args.directory,args.candidate,args.version,args.sha256,args.source),sort_keys=True))
