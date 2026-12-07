"""Verify the ordinary uv-installed OpenHands package without importing its code.

References (inspected, not copied): OpenHands/OpenHands-CLI
2963442dacc7cea44e39b7c4e73724295c853465 {README.md,pyproject.toml,uv.lock};
official PyPI openhands/1.16.0 JSON; astral-sh/uv 65950801cc3c609b65be34938bb407ab6e30a9fe (0.11.6)
crates/uv-install-wheel/src/wheel.rs (MIT/Apache-2.0), console-template fingerprint.
No harness patch, provider adapter, inference, or raw file content is published.
"""
import argparse
import base64
import csv
import hashlib
import importlib.metadata as metadata
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import sys
import sysconfig
import urllib.request
import zipfile

SCHEMA = "openhands-python-package-v1"
VERSION = "1.16.0"
SOURCE = "2963442dacc7cea44e39b7c4e73724295c853465"
SDK_VERSION = "1.21.0"
SDK_SOURCE = "4110929b788604d50d83ec693bc445ef8e0a3d38"
PYTHON_VERSION = "3.12.16"
UV_VERSION = "0.11.6"
ENTRYPOINT = "openhands_cli.entrypoint:main"
PROVENANCE = "openhands-package-provenance.json"
CONSOLE_BODY_SHA = "e3a4b8725af1c34529ff22160c1c7354576bb7c03f7147c4f75914d9eea18de8"
MAX_FILES, MAX_BYTES, MAX_FILE_BYTES = 100000, 2 * 1024**3, 256 * 1024**2
CATEGORIES = ("bytecode", "pythonSource", "distributionMetadata", "otherFiles",
              "directories", "symlinks", "interpreter")
STAGES = ("arguments", "baseline_read", "runtime_identity", "console_entrypoint", "inventory",
          "installed_records", "pinned_versions", "console_metadata", "interpreter_identity", "ci_identity",
          "evidence_scope", "snapshot_comparison", "wheel_metadata", "wheel_download", "wheel_contents",
          "provenance_write", "result")
WHEELS = (
    ("openhands", VERSION, 218947, "e5495ddc76bff6ad8cf332b2e366c665f6735da31bc60fba9d430e19d11ffd3d",
     "9b/af/5a3e5dca3c6e4beaac030bf944227e9efe54c40f3b3eca226d33d4680760"),
    ("openhands-sdk", SDK_VERSION, 537757, "4bf77fe25c9dd4908f70fef2a2e90fede32ff555359ca08fe9f4f3a3acee930b",
     "2a/94/63e7f502baa209e61e37e8b3e3d8aa7d41fc2866aa65c3b410e6eb2c823f"),
    ("openhands-tools", SDK_VERSION, 176279, "97a0a910388881525e964165686a114d48cdb70788797f7048584d5aa839a61a",
     "24/b9/c9e42b32d3f9a46f715c71f5c4b44d7586375ebb55d22e065f362c375118"),
)


class PackageError(Exception):
    pass


def check(value):
    if not value:
        raise PackageError("native package provenance is unverified")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()


def stage(diagnostic, value):
    check(value in STAGES)
    if diagnostic is not None:
        diagnostic["stage"] = value


def category_summary(rows):
    """Name-based inventory classes, never an assertion that a change is benign."""
    groups = {name: [] for name in CATEGORIES}
    for row in rows:
        path, kind = row[:2]
        if path == "@python-interpreter":
            category = "interpreter"
        elif kind in ("directory", "symlink"):
            category = {"directory": "directories", "symlink": "symlinks"}[kind]
        elif any(part.endswith((".dist-info", ".egg-info")) for part in PurePosixPath(path).parts):
            category = "distributionMetadata"
        else:
            category = {".pyc": "bytecode", ".py": "pythonSource"}.get(PurePosixPath(path).suffix, "otherFiles")
        groups[category].append(row)
    return {name: {"entries": len(group), "bytes": sum(row[3] for row in group
                  if row[1] == "file" or row[0] == "@python-interpreter"),
                  "sha256": sha(canonical(group))} for name, group in groups.items()}


def diagnostic_snapshot(value):
    """Project only validated counts and digests, even from an altered baseline."""
    try:
        categories = value["inventoryCategories"]
        check(isinstance(categories, dict) and set(categories) == set(CATEGORIES))
        result = {}
        for name in CATEGORIES:
            row = categories[name]
            check(isinstance(row, dict) and set(row) == {"entries", "bytes", "sha256"})
            check(type(row["entries"]) is int and 0 <= row["entries"] <= MAX_FILES + 1 and
                  type(row["bytes"]) is int and 0 <= row["bytes"] <= MAX_BYTES and
                  isinstance(row["sha256"], str) and re.fullmatch(r"[a-f0-9]{64}", row["sha256"]))
            result[name] = {key: row[key] for key in ("entries", "bytes", "sha256")}
        check(isinstance(value["manifestDigest"], str) and re.fullmatch(r"[a-f0-9]{64}", value["manifestDigest"]) and
              type(value["files"]) is int and 0 < value["files"] <= MAX_FILES + 1 and
              type(value["bytes"]) is int and 0 <= value["bytes"] <= MAX_BYTES)
        check(sum(row["entries"] for row in result.values()) <= MAX_FILES + 1 and
              sum(row["bytes"] for row in result.values()) == value["bytes"] and
              sum(row["entries"] for name, row in result.items() if name != "directories") == value["files"] and
              result["interpreter"]["entries"] == 1 and
              result["directories"]["bytes"] == result["symlinks"]["bytes"] == 0)
        return {"manifestDigest": value["manifestDigest"], "files": value["files"],
                "bytes": value["bytes"], "categories": result}
    except Exception:
        return None


def failure_diagnostic(diagnostic):
    before, after = (diagnostic_snapshot(diagnostic.get(key)) for key in ("baseline", "current"))
    both = before is not None and after is not None
    return {"schema": "openhands-package-diagnostic-v1",
            "stage": diagnostic["stage"] if diagnostic.get("stage") in STAGES else "arguments",
            "qualification": False, "rawUploaded": False, "baseline": before, "current": after,
            "manifestMatches": before["manifestDigest"] == after["manifestDigest"] if both else None,
            "changedCategories": [name for name in CATEGORIES if before["categories"][name] != after["categories"][name]]
                                 if both else None}


def read_file(path, limit):
    with open(path, "rb", opener=lambda name, flags: os.open(name, flags | os.O_NOFOLLOW | os.O_NONBLOCK)) as stream:
        before = os.fstat(stream.fileno())
        check(stat.S_ISREG(before.st_mode) and before.st_size <= limit)
        data = stream.read(limit + 1)
        after = os.fstat(stream.fileno())
    check(len(data) <= limit and len(data) == before.st_size and
          (before.st_dev, before.st_ino, before.st_size, before.st_mtime_ns, before.st_ctime_ns) ==
          (after.st_dev, after.st_ino, after.st_size, after.st_mtime_ns, after.st_ctime_ns))
    return data


def file_digest(path):
    digest, size = hashlib.sha256(), 0
    with open(path, "rb", opener=lambda name, flags: os.open(name, flags | os.O_NOFOLLOW | os.O_NONBLOCK)) as stream:
        before = os.fstat(stream.fileno())
        check(stat.S_ISREG(before.st_mode) and before.st_size <= MAX_FILE_BYTES)
        while chunk := stream.read(1024**2):
            size += len(chunk)
            check(size <= MAX_FILE_BYTES)
            digest.update(chunk)
        after = os.fstat(stream.fileno())
    check(size == before.st_size and
          (before.st_dev, before.st_ino, before.st_mode, before.st_size, before.st_mtime_ns, before.st_ctime_ns) ==
          (after.st_dev, after.st_ino, after.st_mode, after.st_size, after.st_mtime_ns, after.st_ctime_ns))
    return digest.hexdigest(), size, stat.S_IMODE(before.st_mode)


def manifest(root, interpreter):
    """Every environment entry, including bytecode and unexpected added files."""
    rows, files, total = [], {}, 0
    def unavailable(_error):
        raise PackageError("native package inventory is unavailable")
    for folder, directories, names in os.walk(root, followlinks=False, onerror=unavailable):
        for name in sorted(directories + names):
            path = Path(folder) / name
            relative = path.relative_to(root).as_posix()
            check(len(relative) <= 2048 and len(rows) < MAX_FILES)
            info = path.lstat()
            if stat.S_ISLNK(info.st_mode):
                target = os.readlink(path)
                check(len(target) <= 2048 and (path.resolve().is_relative_to(root) or
                      (path.parent == root / "bin" and path.name in ("python", "python3", "python3.12") and
                       path.resolve() == interpreter)))
                rows.append([relative, "symlink", target])
            elif stat.S_ISDIR(info.st_mode):
                rows.append([relative, "directory", stat.S_IMODE(info.st_mode)])
            else:
                check(stat.S_ISREG(info.st_mode))
                digest, size, mode = file_digest(path)
                total += size
                check(total <= MAX_BYTES)
                files[path] = (digest, size)
                rows.append([relative, "file", mode, size, digest])
    check(rows and files)
    python_digest, python_bytes, python_mode = file_digest(interpreter)
    rows.append(["@python-interpreter", str(interpreter), python_digest, python_bytes, python_mode])
    rows.sort(key=lambda row: row[0])
    check(total + python_bytes <= MAX_BYTES)
    return {"manifestDigest": sha(canonical(rows)), "files": sum(row[1] != "directory" for row in rows),
            "bytes": total + python_bytes, "inventoryCategories": category_summary(rows)}, files


def normalized(name):
    check(isinstance(name, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,127}", name))
    return re.sub(r"[-_.]+", "-", name).lower()


def record_checks(site, root, inventory):
    distributions, versions, checked, unhashed, rows = {}, [], 0, 0, []
    for dist in metadata.distributions(path=[str(site)]):
        name, version = normalized(dist.metadata["Name"]), dist.version
        check(name not in distributions and len(distributions) < 512 and
              isinstance(version, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9.!+_-]{0,127}", version))
        distributions[name] = dist
        versions.append({"name": name, "version": version})
        record_files = [item for item in dist.files or [] if str(item).endswith(".dist-info/RECORD")]
        check(len(record_files) == 1)
        record_path = Path(dist.locate_file(record_files[0])).resolve()
        check(record_path.is_relative_to(root) and record_path in inventory)
        record = read_file(record_path, 8 * 1024**2)
        seen = set()
        for row in csv.reader(io.StringIO(record.decode("utf-8"))):
            check(len(row) == 3 and row[0] not in seen and len(seen) < MAX_FILES)
            seen.add(row[0])
            path = Path(dist.locate_file(row[0])).resolve()
            check(path.is_relative_to(root) and path in inventory)
            digest, size = inventory[path]
            if row[1]:
                check(row[1].startswith("sha256=") and row[2].isdigit() and int(row[2]) == size and
                      row[1][7:] == base64.urlsafe_b64encode(bytes.fromhex(digest)).decode().rstrip("="))
                checked += 1
            else:
                check(not row[2] and (path == record_path or path.suffix == ".pyc"))
                unhashed += 1
        rows.append([name, sha(record), len(seen)])
    check(distributions)
    return distributions, sorted(versions, key=lambda item: item["name"]), {
        "distributions": len(distributions), "hashedFiles": checked,
        "unhashedRecordOrBytecodeFiles": unhashed, "recordDigest": sha(canonical(sorted(rows)))}


def wheel_identity(pin):
    name, version, size, digest, location = pin
    filename = f"{name.replace('-', '_')}-{version}-py3-none-any.whl"
    return {"name": name, "version": version, "filename": filename, "bytes": size, "sha256": digest,
            "url": f"https://files.pythonhosted.org/packages/{location}/{filename}"}


def verify_wheel(blob, expected, dist, inventory):
    check(len(blob) == expected["bytes"] and sha(blob) == expected["sha256"])
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        members = archive.infolist()
        check(0 < len(members) <= 4096 and len({item.filename for item in members}) == len(members) and
              sum(item.file_size for item in members) <= 32 * 1024**2)
        count = 0
        for item in members:
            path = PurePosixPath(item.filename)
            check(not item.is_dir() and not path.is_absolute() and ".." not in path.parts and
                  "\\" not in item.filename and not stat.S_ISLNK(item.external_attr >> 16))
            if item.filename.endswith(".dist-info/RECORD"):
                continue
            actual = Path(dist.locate_file(item.filename)).resolve()
            data = archive.read(item)
            check(actual in inventory and inventory[actual] == (sha(data), len(data)))
            count += 1
    return {**expected, "verifiedInstalledFiles": count}


def ci_identity():
    identity = {"candidateSha": os.environ.get("CANDIDATE_SHA", ""),
                "githubRunId": os.environ.get("GITHUB_RUN_ID", ""),
                "githubRunAttempt": os.environ.get("GITHUB_RUN_ATTEMPT", "")}
    check(re.fullmatch(r"[0-9a-f]{40}", identity["candidateSha"]) and
          all(re.fullmatch(r"[1-9][0-9]{0,19}", identity[key]) for key in ("githubRunId", "githubRunAttempt")))
    return identity


def inspect_installation(console, diagnostic=None):
    stage(diagnostic, "runtime_identity")
    root, interpreter = Path(sys.prefix).resolve(), Path(sys.executable).resolve()
    site = Path(sysconfig.get_path("purelib")).resolve()
    check(sys.prefix != sys.base_prefix and sys.version.split()[0] == PYTHON_VERSION and
          sys.platform == "linux" and site.is_relative_to(root) and console == root / "bin/openhands" and
          not console.is_symlink() and os.access(console, os.X_OK))
    stage(diagnostic, "console_entrypoint")
    script = read_file(console, 4096)
    shebang, separator, body = script.partition(b"\n")
    check(separator and shebang.startswith(b"#!/") and
          Path(shebang[2:].decode()).parent == root / "bin" and
          Path(shebang[2:].decode()).resolve() == interpreter and sha(body) == CONSOLE_BODY_SHA)
    stage(diagnostic, "inventory")
    snapshot, inventory = manifest(root, interpreter)
    if diagnostic is not None:
        diagnostic["current"] = snapshot
    stage(diagnostic, "installed_records")
    distributions, versions, records = record_checks(site, root, inventory)
    stage(diagnostic, "pinned_versions")
    for name, version in (("openhands", VERSION), ("openhands-sdk", SDK_VERSION),
                          ("openhands-tools", SDK_VERSION), ("openhands-workspace", "1.11.1"),
                          ("libtmux", "0.53.0"), ("litellm", "1.83.14")):
        check(name in distributions and distributions[name].version == version)
    stage(diagnostic, "console_metadata")
    entrypoints = [entry.value for entry in distributions["openhands"].entry_points
                   if entry.group == "console_scripts" and entry.name == "openhands"]
    check(entrypoints == [ENTRYPOINT])
    stage(diagnostic, "interpreter_identity")
    python_digest, _, _ = file_digest(interpreter)
    stage(diagnostic, "ci_identity")
    result = {"schema": SCHEMA, **ci_identity(), "version": VERSION, "source": SOURCE,
        "sdkVersion": SDK_VERSION, "sdkSource": SDK_SOURCE, "uvVersion": UV_VERSION,
        "repositoryLockUsed": False, "installation": "official_uv_tool_install", "compileBytecode": True,
        "console": {"path": str(console), "sha256": sha(script), "entrypoint": ENTRYPOINT},
        "python": {"path": str(Path(sys.executable)), "resolvedPath": str(interpreter),
                   "version": PYTHON_VERSION, "sha256": python_digest},
        "environmentPath": str(root), **snapshot, "installedRecords": records, "resolvedDependencies": versions}
    return result, distributions, inventory


def verify_snapshot(current, previous, diagnostic=None):
    stage(diagnostic, "snapshot_comparison")
    check(isinstance(previous, dict) and set(previous) == {*current, "wheels"} and
          all(previous[key] == value for key, value in current.items()))
    stage(diagnostic, "wheel_metadata")
    wheels = previous["wheels"]
    check(isinstance(wheels, list) and len(wheels) == len(WHEELS))
    for wheel, pin in zip(wheels, WHEELS):
        expected = wheel_identity(pin)
        check(isinstance(wheel, dict) and set(wheel) == {*expected, "verifiedInstalledFiles"} and
              all(wheel[key] == value for key, value in expected.items()) and
              type(wheel["verifiedInstalledFiles"]) is int and 0 < wheel["verifiedInstalledFiles"] <= 4096)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--console", type=Path, required=True)
    parser.add_argument("--evidence-dir", type=Path, required=True)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    diagnostic = {"stage": "arguments"}
    try:
        console, evidence = args.console.absolute(), args.evidence_dir.absolute()
        check(all("\n" not in str(path) and "\r" not in str(path) for path in (console, evidence)) and
              evidence.is_dir() and not evidence.is_symlink())
        destination = evidence / PROVENANCE
        if args.verify:
            stage(diagnostic, "baseline_read")
            previous = json.loads(read_file(destination, 128 * 1024))
            diagnostic["baseline"] = previous
        current, distributions, inventory = inspect_installation(console, diagnostic)
        stage(diagnostic, "evidence_scope")
        environment = Path(current["environmentPath"])
        check(not evidence.resolve().is_relative_to(environment) and
              not environment.is_relative_to(evidence.resolve()))
        if args.verify:
            verify_snapshot(current, previous, diagnostic)
        else:
            current["wheels"] = []
            for pin in WHEELS:
                expected = wheel_identity(pin)
                stage(diagnostic, "wheel_download")
                with urllib.request.urlopen(expected["url"], timeout=60) as response:
                    check(response.geturl() == expected["url"])
                    blob = response.read(expected["bytes"] + 1)
                stage(diagnostic, "wheel_contents")
                current["wheels"].append(verify_wheel(blob, expected, distributions[pin[0]], inventory))
            stage(diagnostic, "provenance_write")
            data = canonical(current) + b"\n"
            check(len(data) <= 128 * 1024)
            with open(destination, "xb", opener=lambda name, flags: os.open(name, flags | os.O_NOFOLLOW, 0o644)) as stream:
                stream.write(data)
            if os.environ.get("GITHUB_OUTPUT"):
                with open(os.environ["GITHUB_OUTPUT"], "a") as stream:
                    stream.write(f"console={console}\npython={sys.executable}\nprovenance={destination}\n")
        stage(diagnostic, "result")
        print(json.dumps({"verified": True, "manifestDigest": current["manifestDigest"], "files": current["files"]}))
    except Exception:
        print(json.dumps({"verified": False, "reason": "native_package_provenance_unverified",
                          "diagnostic": failure_diagnostic(diagnostic)}))
        raise SystemExit(1) from None


if __name__ == "__main__":
    main()
