#!/usr/bin/env python3
"""Read-only inventory of a GitHub CLI 2.79.0 run-log cache, never log bodies.

Usage: python3 scripts/gh-actions-archive-proof.py --run-id 123 --output proof.json
       [--cache-dir /the/final/gh/cache/directory]

The output must be a NEW file outside the cache. Exit 0 means a diagnostic JSON
was written, including missing/malformed/limited archives; exit 2 means invalid
arguments or inability to write it. No network, extraction, ZIP copy, cleanup or
API matching occurs. CRC32 and sizes are central-directory declarations, not
payload verification. Filename-shape counts do NOT establish job/step matches
or explain UNKNOWN STEP. Names are not sanitized or truncated to gh's 90 UTF-16
units: the observed ZIP names are retained, subject to explicit display limits.

Primary references (behavior inspected, no upstream implementation copied):
https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/cmd/run/view/view.go
  RunLogCache.filepath, getRunLog: run-log-<run.ID>-<StartedTime.Unix()>.zip.
https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/cmd/run/view/logs.go
  getZipLogMap, jobLogFilenameRegexp, stepLogFilenameRegexp: name matching is
  separate from archive presence. The helper reports only filename shapes.
https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/go.mod
  Pins github.com/cli/go-gh/v2 v2.12.2, whose CacheDir implementation is:
https://github.com/cli/go-gh/blob/e1048dfe671b9aee9367a5e3e720831f4d64b33a/pkg/config/config.go
  XDG_CACHE_HOME/gh; then LocalAppData/GitHub CLI (Windows); HOME/.cache/gh
  (USERPROFILE on Windows); then the OS temporary directory/gh-cli-cache.
  GH_CACHE_DIR is NOT supported by that version. POSIX fallback uses TMPDIR or
  /tmp like Go; Windows without a configured home requires --cache-dir rather
  than guessing the native GetTempPath result.

Resource bounds: 4,096 directory entries, eight matching archive filenames,
64 MiB per archive and 128 MiB total hashing, 1 MiB ZIP metadata reads per
archive, 128 reported entries total, 256 UTF-8 bytes per displayed entry name,
and at most 65,536 bytes for the entire JSON. Every limit is reported. Hashes
are SHA-256 of complete archive bytes only; unavailable hashes are null.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
import zipfile

MAX_CACHE_ENTRIES = 4096
MAX_ARCHIVES = 8
MAX_ARCHIVE_BYTES = 64 * 1024 * 1024
MAX_HASH_BYTES = 128 * 1024 * 1024
MAX_METADATA_BYTES = 1024 * 1024
MAX_REPORTED_ENTRIES = 128
MAX_NAME_BYTES = 256
MAX_JSON_BYTES = 65536
HASH_CHUNK_BYTES = 65536


class MetadataLimit(Exception):
    pass


class MetadataReader:
    """Reject oversized ZIP metadata reads before zipfile allocates them."""

    def __init__(self, source, size):
        self.source, self.size, self.remaining = source, size, MAX_METADATA_BYTES

    def seek(self, *args):
        return self.source.seek(*args)

    def tell(self):
        return self.source.tell()

    def read(self, size=-1):
        count = self.size - self.tell() if size < 0 else size
        if count < 0 or count > self.remaining:
            raise MetadataLimit()
        self.remaining -= count
        return self.source.read(count)


def cache_directory(explicit, env=None, platform=None):
    env = os.environ if env is None else env
    platform = sys.platform if platform is None else platform
    if explicit is not None:
        return Path(explicit), "--cache-dir"
    if env.get("XDG_CACHE_HOME"):
        return Path(env["XDG_CACHE_HOME"]) / "gh", "XDG_CACHE_HOME"
    if platform == "win32" and env.get("LocalAppData"):
        return Path(env["LocalAppData"]) / "GitHub CLI", "LocalAppData"
    home_key = "USERPROFILE" if platform == "win32" else "HOME"
    if env.get(home_key):
        return Path(env[home_key]) / ".cache" / "gh", home_key
    if platform == "win32":
        raise ValueError("No configured Windows cache/home; specify --cache-dir")
    return Path(env.get("TMPDIR") or "/tmp") / "gh-cli-cache", "temporary-directory"


def text_field(value, limit=MAX_NAME_BYTES):
    raw = value.encode("utf-8", errors="surrogatepass")
    shortened = len(raw) > limit
    result = {"name": raw[:limit].decode("utf-8", errors="ignore") if shortened else value,
              "name_utf8_bytes": len(raw), "name_truncated": shortened}
    if shortened:
        result["name_utf8_sha256"] = hashlib.sha256(raw).hexdigest()
    return result


def filename_shape(name):
    if name.endswith("/"):
        return "directory"
    if re.fullmatch(r"-?[0-9]+_[^/]+\.txt", name):
        return "job"
    if re.fullmatch(r"[^/]+/[0-9]+_[^/]*\.txt", name):
        return "step"
    return "other"


def fingerprint(info):
    return info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns


def open_archive(path):
    """Open read-only, rejecting leaf reparse points and concurrent Windows writers."""
    if sys.platform != "win32":
        return os.open(path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0))

    # Windows path-stat and CRT fstat may report different file identities for
    # the same NTFS file. Do not discard identity fields to make them match.
    # Bind the observation to one native handle, deny concurrent write/delete
    # sharing, and inspect the handle itself for reparse/directory attributes.
    import ctypes
    from ctypes import wintypes
    import msvcrt

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    create = kernel.CreateFileW
    create.argtypes = (wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD,
                       wintypes.LPVOID, wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE)
    create.restype = wintypes.HANDLE
    close = kernel.CloseHandle
    close.argtypes = (wintypes.HANDLE,)
    close.restype = wintypes.BOOL
    file_type = kernel.GetFileType
    file_type.argtypes = (wintypes.HANDLE,)
    file_type.restype = wintypes.DWORD
    attributes = kernel.GetFileInformationByHandleEx
    attributes.argtypes = (wintypes.HANDLE, ctypes.c_int, wintypes.LPVOID, wintypes.DWORD)
    attributes.restype = wintypes.BOOL

    class AttributeTag(ctypes.Structure):
        _fields_ = [("attributes", wintypes.DWORD), ("tag", wintypes.DWORD)]

    # GENERIC_READ, FILE_SHARE_READ only, OPEN_EXISTING,
    # FILE_FLAG_OPEN_REPARSE_POINT (do not follow the leaf).
    handle = create(str(path), 0x80000000, 0x00000001, None, 3, 0x00200000, None)
    if handle == ctypes.c_void_p(-1).value:
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        info = AttributeTag()
        if not attributes(handle, 9, ctypes.byref(info), ctypes.sizeof(info)):
            raise ctypes.WinError(ctypes.get_last_error())
        if file_type(handle) != 1 or info.attributes & (0x10 | 0x400):
            raise OSError("Archive must be a regular disk file without a reparse point")
        descriptor = msvcrt.open_osfhandle(handle, os.O_RDONLY | os.O_BINARY | os.O_NOINHERIT)
        handle = None  # The descriptor owns the handle after successful transfer.
        return descriptor
    finally:
        if handle is not None:
            close(handle)


def archive_inventory(path, budget):
    report = {**text_field(path.name), "status": "unreadable_archive", "sha256": None,
              "archive_bytes": None, "entries_total": None, "filename_shape_counts": None,
              "entries": [], "entries_omitted": None, "truncation_reasons": []}
    try:
        before = path.lstat()
        if not stat.S_ISREG(before.st_mode):
            report["status"] = "skipped_nonregular"
            return report
        descriptor = open_archive(path)
        with os.fdopen(descriptor, "rb") as source:
            initial = os.fstat(source.fileno())
            # On Windows the read-locked, non-reparse native handle defines the
            # observation boundary; retain full before/after descriptor fingerprints.
            if (not stat.S_ISREG(initial.st_mode) or
                    (sys.platform != "win32" and fingerprint(before) != fingerprint(initial)) or
                    (sys.platform == "win32" and before.st_size != initial.st_size)):
                report["status"] = "changed_archive"
                return report
            size = initial.st_size
            report["archive_bytes"] = size
            if size > MAX_ARCHIVE_BYTES or size > budget["hash_bytes"]:
                report["status"] = "archive_limit"
                report["truncation_reasons"].append("archive_bytes" if size > MAX_ARCHIVE_BYTES else "total_hash_bytes")
                return report
            digest, remaining = hashlib.sha256(), size
            while remaining:
                chunk = source.read(min(HASH_CHUNK_BYTES, remaining))
                if not chunk:
                    report["status"] = "changed_archive"
                    return report
                digest.update(chunk)
                remaining -= len(chunk)
                budget["hash_bytes"] -= len(chunk)
            report["sha256"] = digest.hexdigest()
            try:
                with zipfile.ZipFile(MetadataReader(source, size)) as archive:
                    entries = archive.infolist()
                    report["entries_total"] = len(entries)
                    counts = dict.fromkeys(("job", "step", "directory", "other"), 0)
                    for entry in entries:
                        name = entry.orig_filename
                        shape = filename_shape(name)
                        counts[shape] += 1
                        if budget["entries"]:
                            row = {**text_field(name), "filename_shape": shape,
                                   "compression_method": entry.compress_type,
                                   "compressed_bytes": entry.compress_size,
                                   "uncompressed_bytes": entry.file_size,
                                   "declared_crc32": f"{entry.CRC:08x}"}
                            report["entries"].append(row)
                            budget["entries"] -= 1
                            if row["name_truncated"] and "entry_name_bytes" not in report["truncation_reasons"]:
                                report["truncation_reasons"].append("entry_name_bytes")
                    report["filename_shape_counts"] = counts
                    report["entries_omitted"] = len(entries) - len(report["entries"])
                    if report["entries_omitted"]:
                        report["truncation_reasons"].append("reported_entries")
                    report["status"] = "ok"
            except MetadataLimit:
                report["status"] = "metadata_limit"
                report["truncation_reasons"].append("metadata_bytes")
            except (zipfile.BadZipFile, UnicodeError, ValueError, EOFError):
                report["status"] = "malformed_archive"
            except NotImplementedError:
                report["status"] = "unsupported_archive"
            if fingerprint(initial) != fingerprint(os.fstat(source.fileno())):
                report.update(status="changed_archive", sha256=None)
    except OSError as error:
        report.update(status="unreadable_archive", error_errno=error.errno)
    return report


def inventory(run_id, cache, cache_source):
    report = {"schema": "hugr-lean/gh-actions-archive-proof/1", "run_id": run_id,
              "gh_version": "2.79.0", "gh_commit": "6b19a854710ff2c81070f109f35434cd20e40115",
              "status": "inventory", "cache_directory": text_field(str(cache), 1024),
              "cache_source": cache_source, "gh_cache_dir_supported": False,
              "scope": "ZIP central-directory declarations; filename shapes only",
              "api_matching": "not_performed", "unknown_step_cause": "not_determined",
              "payloads_extracted": False, "payload_crc_verified": False,
              "cache_entries_scanned": 0, "matching_filenames_observed": 0,
              "scan_complete": True, "archives": [], "truncated": False, "truncation_reasons": [],
              "limits": {"cache_entries": MAX_CACHE_ENTRIES, "archives": MAX_ARCHIVES,
                         "archive_bytes": MAX_ARCHIVE_BYTES, "total_hash_bytes": MAX_HASH_BYTES,
                         "metadata_bytes_per_archive": MAX_METADATA_BYTES,
                         "reported_entries": MAX_REPORTED_ENTRIES, "entry_name_utf8_bytes": MAX_NAME_BYTES,
                         "json_bytes": MAX_JSON_BYTES}}
    candidates = []
    pattern = re.compile(r"run-log-" + re.escape(run_id) + r"-.+\.zip")
    try:
        with os.scandir(cache) as items:
            for item in items:
                if report["cache_entries_scanned"] == MAX_CACHE_ENTRIES:
                    report["scan_complete"] = False
                    report["truncation_reasons"].append("cache_entries")
                    break
                report["cache_entries_scanned"] += 1
                if pattern.fullmatch(item.name):
                    report["matching_filenames_observed"] += 1
                    if len(candidates) < MAX_ARCHIVES:
                        candidates.append(cache / item.name)
        if report["matching_filenames_observed"] > len(candidates):
            report["truncation_reasons"].append("archives")
    except FileNotFoundError:
        report["status"] = "missing_archive"
        report["cache_exists"] = False
    except OSError as error:
        report.update(status="cache_unavailable", scan_complete=False, error_errno=error.errno)
    if report["status"] == "inventory" and not candidates:
        report["status"] = "missing_archive" if report["scan_complete"] else "incomplete_scan"
    budget = {"hash_bytes": MAX_HASH_BYTES, "entries": MAX_REPORTED_ENTRIES}
    for path in sorted(candidates):
        report["archives"].append(archive_inventory(path, budget))
    if report["cache_directory"]["name_truncated"]:
        report["truncation_reasons"].append("cache_path_bytes")
    report["truncated"] = bool(report["truncation_reasons"] or
                               any(a["truncation_reasons"] for a in report["archives"]))
    return report


def encode_report(report):
    while True:
        encoded = (json.dumps(report, ensure_ascii=True, separators=(",", ":")) + "\n").encode("utf-8")
        if len(encoded) <= MAX_JSON_BYTES:
            return encoded
        available = [a for a in report["archives"] if a["entries"]]
        if not available:
            raise ValueError("Diagnostic metadata exceeds JSON byte limit")
        archive = max(available, key=lambda a: len(a["entries"]))
        archive["entries"].pop()
        archive["entries_omitted"] += 1
        if "json_bytes" not in archive["truncation_reasons"]:
            archive["truncation_reasons"].append("json_bytes")
        report["truncated"] = True


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--run-id", required=True)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--cache-dir", type=Path)
    args = parser.parse_args()
    if not re.fullmatch(r"[1-9][0-9]{0,19}", args.run_id):
        parser.error("--run-id must be a positive decimal run ID (at most 20 digits)")
    try:
        cache, source = cache_directory(args.cache_dir)
        cache, output = cache.resolve(), args.output.resolve()
        if output == cache or cache in output.parents:
            raise ValueError("--output must be outside the cache directory")
        encoded = encode_report(inventory(args.run_id, cache, source))
        descriptor = os.open(output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, "wb") as target:
            target.write(encoded)
    except (OSError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
