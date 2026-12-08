#!/usr/bin/env python3
"""Bind the npm registry's exact-version response to the already checked archive."""
import argparse
import base64
import hashlib
import json
import pathlib
import re

MAX_ARCHIVE = 64 * 1024 * 1024
MAX_METADATA = 4 * 1024 * 1024

def require(condition, message):
    if not condition:
        raise ValueError(message)

def read_regular(path, limit):
    path = pathlib.Path(path)
    require(path.is_file() and not path.is_symlink(), "Expected regular file: " + path.name)
    require(0 < path.stat().st_size <= limit, "Invalid file size: " + path.name)
    return path.read_bytes()

def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "Duplicate metadata key: " + key)
        result[key] = value
    return result

def verify(version, expected_sha256, archive, downloaded, metadata):
    require(re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version) is not None, "Invalid version")
    require(re.fullmatch(r"[0-9a-f]{64}", expected_sha256) is not None, "Invalid expected SHA-256")
    original = read_regular(archive, MAX_ARCHIVE)
    received = read_regular(downloaded, MAX_ARCHIVE)
    require(hashlib.sha256(original).hexdigest() == expected_sha256, "Checked archive digest mismatch")
    require(received == original, "Registry archive bytes differ")
    record = json.loads(read_regular(metadata, MAX_METADATA), object_pairs_hook=unique_object)
    require(isinstance(record, dict), "Expected exact-version metadata object")
    require(record.get("name") == "hugr-lean" and record.get("version") == version, "Registry package identity mismatch")
    dist = record.get("dist")
    require(isinstance(dist, dict), "Missing dist metadata")
    expected_url = "https://registry.npmjs.org/hugr-lean/-/hugr-lean-" + version + ".tgz"
    require(dist.get("tarball") == expected_url, "Unexpected registry tarball URL")
    sha1 = hashlib.sha1(original, usedforsecurity=False).hexdigest()
    integrity = "sha512-" + base64.b64encode(hashlib.sha512(original).digest()).decode("ascii")
    require(dist.get("shasum") == sha1, "Registry SHA-1 mismatch")
    require(dist.get("integrity") == integrity, "Registry SHA-512 integrity mismatch")
    return {"name": "hugr-lean", "version": version, "bytes": len(original),
            "sha256": expected_sha256, "registryIntegrity": integrity,
            "registryShasum": sha1, "tarball": expected_url, "byteExact": True}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version")
    parser.add_argument("sha256")
    parser.add_argument("checked_archive")
    parser.add_argument("downloaded_archive")
    parser.add_argument("metadata")
    args = parser.parse_args()
    print(json.dumps(verify(args.version, args.sha256, args.checked_archive,
                            args.downloaded_archive, args.metadata), sort_keys=True))

if __name__ == "__main__":
    main()
