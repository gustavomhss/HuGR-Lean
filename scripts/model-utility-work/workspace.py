"""Owned workspace and fixed checks for the known JSON repair task.

No provider access. Edited code runs only in a fresh, networkless Linux container.
The host tools read text or replace one literal occurrence; they never eval it.
"""
from __future__ import annotations

import difflib
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import selectors
import shlex
import shutil
import subprocess
import tarfile
import tempfile
import time
import uuid

BASE = "624da70d48e601b9e602790db987ecf7e57284d3"
TASK_SHA256 = "50f5389a1a67c228b75679588287460688a6bec8ab4a629241b7ce04c129ddd6"
READ_BYTES = 1024 * 1024
FILE_BYTES = 32 * READ_BYTES
CAPTURE_BYTES = 16 * READ_BYTES
CHECK_SECONDS = 120
CONTROL_ENV = {"PATH": "/usr/local/bin:/usr/bin:/bin", "LC_ALL": "C.UTF-8"}
LAUNCH = """set -eu
cp -R /input/. /workspace/
ln -s /deps/node_modules /workspace/node_modules
cp /acceptance/noise-editor-collision.test.ts /workspace/tests/noise-editor-collision.test.ts
cp /acceptance/noise-editor-json-reference-proof.ts /workspace/tests/noise-editor-json-reference-proof.ts
cd /workspace
exec "$@"
"""


class ToolError(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise ToolError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def inventory(root):
    rows = {}
    for directory, dirs, names in os.walk(root, followlinks=False):
        for name in [*dirs, *names]:
            path = Path(directory) / name
            require(not path.is_symlink(), "symlink in project: " + str(path.relative_to(root)))
        for name in names:
            path = Path(directory) / name
            require(path.is_file(), "non-regular project file")
            rows[str(path.relative_to(root))] = sha(path.read_bytes())
    return dict(sorted(rows.items()))


def digest_inventory(rows):
    return sha(json.dumps(rows, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode())


def integer(value, low, high, label):
    require(type(value) is int and low <= value <= high, "invalid " + label)
    return value


def prepare(source_root, evidence_root, work_root, deps_root, image):
    """Export BASE plus frozen acceptance; deps_root is an existing node_modules.

    Image must be a locally available immutable Docker image ID. Docker availability
    is checked by check(), allowing read/edit-only local tests without a daemon.
    """
    source, evidence, work, deps = (Path(p).resolve() for p in (source_root, evidence_root, work_root, deps_root))
    require(isinstance(image, str) and re.fullmatch(r"sha256:[a-f0-9]{64}", image) is not None, "immutable Docker image ID required")
    for protected in (source, evidence, deps):
        require(work != protected and not work.is_relative_to(protected) and not protected.is_relative_to(work), "workspace must be isolated")
    require(not work.exists(), "fresh workspace required")
    require(all("," not in str(p) and "\n" not in str(p) for p in (work, deps)), "unsupported mount path")
    task_bytes = (evidence / "task/manifest.json").read_bytes()
    require(sha(task_bytes) == TASK_SHA256, "frozen task manifest differs")
    task = json.loads(task_bytes)
    require(task["startingSource"] == BASE, "task source differs")
    require(deps.is_dir(), "dependency directory missing")
    require(sha((deps.parent / "package-lock.json").read_bytes()) == task["immutableInputs"]["package-lock.json"], "dependency lock differs")
    for package in ("tsx", "typescript", "@types/node"):
        require((deps / package / "package.json").is_file(), "required dependency missing: " + package)
    work.mkdir(parents=True)
    project, authority, receipts = (work / name for name in ("project", "authority", "receipts"))
    for folder in (project, authority, receipts):
        folder.mkdir()
    acceptance = authority / "acceptance"
    acceptance.mkdir()
    archive = work / "source.tar"
    try:
        with archive.open("wb") as stream:
            subprocess.run(["git", "-C", str(source), "archive", "--format=tar", BASE], stdout=stream, stderr=subprocess.PIPE, check=True)
        archive_sha = sha(archive.read_bytes())
        with tarfile.open(archive) as tar:
            for member in tar:
                parts = PurePosixPath(member.name).parts
                require(parts and not member.name.startswith("/") and not {"..", ".git", "node_modules"}.intersection(parts), "unsafe source archive path")
                require(member.isdir() or member.isfile(), "non-regular source archive member")
                path = project.joinpath(*parts)
                if member.isdir():
                    path.mkdir(parents=True, exist_ok=True)
                else:
                    path.parent.mkdir(parents=True, exist_ok=True)
                    with tar.extractfile(member) as incoming, path.open("xb") as outgoing:
                        shutil.copyfileobj(incoming, outgoing)
                    path.chmod(0o644)
    finally:
        archive.unlink(missing_ok=True)
    for relative, target in task["overlayInstallPaths"].items():
        data = (evidence / "task" / relative).read_bytes()
        require(sha(data) == task["immutableInputs"][target], "acceptance bytes differ")
        (project / target).parent.mkdir(parents=True, exist_ok=True)
        (project / target).write_bytes(data)
        (acceptance / Path(target).name).write_bytes(data)
    for relative, expected in task["immutableInputs"].items():
        require(sha((project / relative).read_bytes()) == expected, "immutable input differs: " + relative)
    initial = inventory(project)
    for relative in initial:
        if relative.startswith("src/"):
            target = authority / "baseline" / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(project / relative, target)
    save(authority / "task.json", task)
    save(authority / "initial.json", initial)
    manifest = {"schema": "hugr-lean/repair-workspace/v1", "source": BASE, "sourceArchiveSha256": archive_sha,
                "taskManifestSha256": TASK_SHA256, "initialInventorySha256": digest_inventory(initial),
                "image": image, "deps": str(deps), "project": str(project), "modelHasGitHistory": False,
                "knownSolutionIncluded": False, "execution": "fresh Linux container per check; host snapshot read-only"}
    save(work / "workspace.json", manifest)
    return Workspace(work, deps, image, task, initial, manifest)


class Workspace:
    def __init__(self, work_root, deps_root, image, task, initial, manifest):
        self.work_root, self.deps_root, self.image = Path(work_root), Path(deps_root), image
        self.project, self.authority, self.receipts = (self.work_root / n for n in ("project", "authority", "receipts"))
        self.task, self.initial, self.manifest, self.sealed = task, initial, manifest, False

    def _path(self, value, directory=False):
        require(isinstance(value, str) and 0 < len(value) <= 1024 and not any(c in value for c in "\0\r\n<>\\"), "invalid path")
        value = "." if value == "/workspace" else value.removeprefix("/workspace/")
        path = PurePosixPath(value)
        require(not path.is_absolute() and ".." not in path.parts and not {".git", "node_modules"}.intersection(path.parts), "path is outside the project")
        target = self.project.joinpath(*path.parts)
        cursor = self.project
        for part in path.parts:
            cursor /= part
            require(not cursor.is_symlink(), "symlink paths are not supported")
        require(target.resolve().is_relative_to(self.project.resolve()), "path is outside the project")
        require(target.exists() and (target.is_dir() if directory else target.is_file()), "path not found or wrong type")
        return target

    def _text(self, path):
        require(path.stat().st_size <= FILE_BYTES, "file exceeds 32 MiB read/search limit")
        return path.read_bytes().decode("utf-8")

    def _files(self, value):
        try:
            target = self._path(value)
            return [target]
        except ToolError:
            target = self._path(value, directory=True)
        paths = []
        for directory, dirs, names in os.walk(target, followlinks=False):
            dirs[:] = sorted(d for d in dirs if d not in (".git", "node_modules"))
            for name in [*dirs, *names]:
                require(not (Path(directory) / name).is_symlink(), "symlink in requested scope")
            paths.extend(Path(directory) / name for name in names)
        return sorted(paths)

    def list_files(self, path=".", offset=0, limit=200):
        offset, limit = integer(offset, 0, 2**31 - 1, "offset"), integer(limit, 1, 200, "limit")
        paths = [str(p.relative_to(self.project)) for p in self._files(path)]
        rows = paths[offset:offset + limit]
        return {"kind": "list", "path": path, "files": rows, "total": len(paths), "offset": offset,
                "truncated": offset + len(rows) < len(paths), "nextOffset": offset + len(rows) if offset + len(rows) < len(paths) else None}

    def read_file(self, path, start_line=None, end_line=None, offset=None, limit=None):
        """offset/start_line are 1-based; limit counts lines, not bytes.

        complete describes capture of the requested range. partialFile describes
        intentional or capped file coverage; only the byte cap makes truncated.
        """
        if offset is not None:
            integer(offset, 1, 2**31 - 1, "offset")
            require(start_line is None or start_line == offset, "offset conflicts with start_line")
        start = integer(offset if offset is not None else (1 if start_line is None else start_line), 1, 2**31 - 1, "start_line")
        require(limit is None or end_line is None, "limit cannot be combined with end_line")
        requested_end = integer(end_line, start, 2**31 - 1, "end_line") if end_line is not None else None
        if limit is not None:
            requested_end = start + integer(limit, 1, 2**31 - 1, "limit") - 1
        target = self._path(path)
        text = self._text(target)
        lines = text.split("\n")
        if text.endswith("\n") or not text:
            lines.pop()
        total, selected, used = len(lines), [], 0
        require(start <= total + 1, "start_line is beyond EOF")
        stop = min(requested_end or total, total)
        for index in range(start - 1, stop):
            row = f"{index + 1}: {lines[index]}"
            if used + len(row.encode()) + 1 > READ_BYTES - 2048:
                require(selected, "one line exceeds the 1 MiB read limit")
                break
            selected.append(row); used += len(row.encode()) + 1
        last = start + len(selected) - 1
        eof = last >= total
        footer = f"(End of file - total {total} lines)" if eof else f"(Showing lines {start}-{last} of {total}. Use offset={last + 1} to continue.)"
        virtual = "/workspace/" + str(target.relative_to(self.project))
        output = f"<path>{virtual}</path>\n<type>file</type>\n<content>\n" + "\n".join(selected) + "\n" + footer + "\n</content>"
        return {"kind": "read", "path": virtual, "startLine": start, "endLine": last, "totalLines": total,
                "output": output, "complete": last >= stop, "truncated": last < stop,
                "partialFile": start > 1 or not eof,
                "nextStartLine": last + 1 if last < total else None, "nextOffset": last + 1 if last < total else None, "limitBytes": READ_BYTES}

    def search(self, query, path="src", offset=0, limit=200):
        require(isinstance(query, str) and 0 < len(query.encode()) <= 256 and not any(c in query for c in "\n\r\0"), "literal query must be 1-256 bytes on one line")
        offset, limit = integer(offset, 0, 2**31 - 1, "offset"), integer(limit, 1, 200, "limit")
        rows, skipped, total = [], [], 0
        for target in self._files(path):
            relative = str(target.relative_to(self.project))
            try:
                text = self._text(target)
            except (UnicodeError, ToolError):
                skipped.append(relative); continue
            for index, line in enumerate(text.split("\n"), 1):
                if query in line:
                    if offset <= total < offset + limit:
                        data = line.encode()
                        rows.append({"path": relative, "line": index, "text": data[:2048].decode("utf-8", errors="ignore"), "textTruncated": len(data) > 2048})
                    total += 1
        return {"kind": "search", "query": query, "path": path, "matches": rows, "total": total, "offset": offset,
                "truncated": offset + len(rows) < total, "nextOffset": offset + len(rows) if offset + len(rows) < total else None,
                "complete": not skipped, "skippedFiles": skipped[:200], "skippedTotal": len(skipped)}

    def replace_text(self, path, old, new):
        require(not self.sealed, "workspace is sealed after final verification")
        target = self._path(path)
        relative = str(target.relative_to(self.project))
        require(relative.startswith("src/") and relative.endswith(".ts"), "only existing .ts files under src/ may be edited")
        require(isinstance(old, str) and old and isinstance(new, str), "old must be nonempty and new must be text")
        require(max(len(old.encode()), len(new.encode())) <= READ_BYTES, "replacement exceeds 1 MiB")
        original = target.read_bytes(); text = original.decode("utf-8")
        index = text.find(old)
        require(index >= 0 and text.find(old, index + 1) == -1, "old text must occur exactly once")
        revised = (text[:index] + new + text[index + len(old):]).encode()
        require(len(revised) <= READ_BYTES, "edited source exceeds 1 MiB")
        if revised != original:
            temporary = target.with_name(target.name + "." + uuid.uuid4().hex + ".tmp")
            try:
                temporary.write_bytes(revised); temporary.chmod(target.stat().st_mode & 0o777)
                temporary.replace(target)
            finally:
                temporary.unlink(missing_ok=True)
        return {"kind": "edit", "path": relative, "changed": revised != original,
                "beforeSha256": sha(original), "afterSha256": sha(revised), "bytes": len(revised)}

    def _docker(self):
        executable = shutil.which("docker")
        require(executable is not None, "Docker is unavailable; edited code cannot run on the host")
        return [executable, "--host", "unix:///var/run/docker.sock"]

    def _image(self, docker):
        result = subprocess.run([*docker, "image", "inspect", self.image], capture_output=True, timeout=15, env=CONTROL_ENV)
        require(result.returncode == 0, "pinned Docker image is unavailable")
        rows = json.loads(result.stdout)
        require(len(rows) == 1 and rows[0]["Id"] == self.image and rows[0]["Os"] == "linux", "Docker image identity/platform differs")
        require("NODE_VERSION=22.17.1" in rows[0].get("Config", {}).get("Env", []), "Node 22.17.1 image required")
        return {"id": self.image, "os": rows[0]["Os"], "architecture": rows[0]["Architecture"], "nodeVersion": "22.17.1"}

    def _argv(self, docker, project, name, command):
        return [*docker, "run", "--rm", "--pull=never", "--name", name, "--network", "none", "--read-only",
                "--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--pids-limit", "128",
                "--memory", "2g", "--cpus", "2", "--user", "1000:1000", "--log-driver", "none",
                "--tmpfs", "/tmp:rw,nosuid,nodev,size=256m,mode=1777", "--tmpfs", "/workspace:rw,nosuid,nodev,size=1g,mode=1777",
                "--mount", f"type=bind,src={project},dst=/input,readonly",
                "--mount", f"type=bind,src={self.deps_root},dst=/deps/node_modules,readonly",
                "--mount", f"type=bind,src={self.authority / 'acceptance'},dst=/acceptance,readonly",
                "--workdir", "/workspace", "--entrypoint", "/usr/bin/env", self.image,
                "-i", "PATH=/usr/local/bin:/usr/bin:/bin", "TMPDIR=/tmp", "npm_config_cache=/tmp/npm-cache",
                "/bin/sh", "-c", LAUNCH, "work-check", *command]

    def _capture(self, argv, area, docker, name):
        started = time.monotonic(); limit = None; cleanup = True
        streams = {"stdout": bytearray(), "stderr": bytearray()}
        for key in streams:
            (area / (key + ".bin")).write_bytes(b"")
        process = subprocess.Popen(argv, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=CONTROL_ENV)
        try:
            with selectors.DefaultSelector() as selector:
                for key, stream in (("stdout", process.stdout), ("stderr", process.stderr)):
                    os.set_blocking(stream.fileno(), False); selector.register(stream, selectors.EVENT_READ, key)
                while selector.get_map() or process.poll() is None:
                    if time.monotonic() - started >= CHECK_SECONDS:
                        limit = "timeout"; break
                    for entry, _ in selector.select(0.1):
                        try:
                            chunk = os.read(entry.fd, 65536)
                        except BlockingIOError:
                            continue
                        if not chunk:
                            selector.unregister(entry.fileobj); entry.fileobj.close(); continue
                        remaining = CAPTURE_BYTES - sum(map(len, streams.values()))
                        retained = chunk[:remaining]; streams[entry.data].extend(retained)
                        with (area / (entry.data + ".bin")).open("ab") as output:
                            output.write(retained)
                        if len(chunk) > remaining:
                            limit = "output_bytes"; break
                    if limit:
                        break
        finally:
            if limit or process.poll() is None:
                try:
                    stop = subprocess.run([*docker, "rm", "--force", name], capture_output=True, timeout=10, env=CONTROL_ENV)
                    cleanup = stop.returncode == 0 or b"No such container" in stop.stderr
                except (OSError, subprocess.TimeoutExpired):
                    cleanup = False
                if process.poll() is None:
                    process.kill()
            code = process.wait(timeout=10)
            for stream in (process.stdout, process.stderr):
                if not stream.closed:
                    stream.close()
        result = {"exitCode": code if code >= 0 else None, "signal": -code if code < 0 else None,
                  "complete": limit is None and code >= 0 and code != 125, "durationMs": (time.monotonic() - started) * 1000,
                  "limit": limit, "cleanupComplete": cleanup, "infrastructure": not cleanup or code == 125}
        for key, data in streams.items():
            (area / (key + ".bin")).write_bytes(data)
            result[key + "Sha256"] = sha(data)
            try:
                result[key] = bytes(data).decode("utf-8")
            except UnicodeError:
                result[key] = "Non-UTF-8 output retained in command evidence."
                result["complete"] = False; result["encodingError"] = True
        return result

    def check(self, name, *, project=None):
        require(name in ("acceptance", "typecheck", "build"), "unknown check")
        command = self.task["acceptanceCommand"] if name == "acceptance" else ["npm", "run", name]
        area = self.receipts / (name + "-" + uuid.uuid4().hex); area.mkdir()
        project = Path(project or self.project)
        record = {"kind": "bash", "command": shlex.join(command), "check": name, "state": "running",
                  "streams": "separate exact stdout/stderr; no arrival-order assertion", "projectInventorySha256": digest_inventory(inventory(project)),
                  "receiptPath": str(area / "receipt.json"), "stdoutPath": str(area / "stdout.bin"), "stderrPath": str(area / "stderr.bin")}
        for stream in ("stdout", "stderr"):
            (area / (stream + ".bin")).write_bytes(b"")
        save(area / "receipt.json", record)
        try:
            docker = self._docker(); record["image"] = self._image(docker)
            container = "hugr-work-" + uuid.uuid4().hex
            argv = self._argv(docker, project, container, command)
            record["argv"] = argv
            save(area / "receipt.json", record)
            record.update(self._capture(argv, area, docker, container))
        except KeyboardInterrupt:
            record.update(state="interrupted", complete=False, error="interrupted")
            save(area / "receipt.json", record)
            raise
        except (ToolError, OSError, ValueError, TypeError, KeyError, IndexError, subprocess.SubprocessError) as error:
            record.update(stdout="", stderr=str(error), exitCode=None, signal=None, complete=False, durationMs=0,
                          error="container_unavailable", infrastructure=True)
        record["state"] = "finished"
        save(area / "receipt.json", record)
        return {key: value for key, value in record.items() if key not in ("argv", "image", "projectInventorySha256", "state", "streams")}

    def dispatch(self, op, args):
        try:
            require(op in ("list_files", "read_file", "search", "replace_text", "diff", "check"), "unknown operation")
            require(isinstance(args, dict), "arguments must be an object")
            if op == "check":
                require(set(args) == {"name"}, "check accepts only name")
            return {"ok": True, **getattr(self, op)(**args)}
        except (ToolError, OSError, TypeError, UnicodeError) as error:
            return {"ok": False, "kind": "error", "operation": op, "error": str(error)}

    def _diff(self, current):
        changed = sorted(p for p in set(self.initial) | set(current) if self.initial.get(p) != current.get(p))
        illegal = [p for p in changed if p not in self.initial or p not in current or not p.startswith("src/") or not p.endswith(".ts")]
        output = "".join("".join(difflib.unified_diff((self.authority / "baseline" / p).read_bytes().decode("utf-8").splitlines(True),
                                                      (self.project / p).read_bytes().decode("utf-8").splitlines(True), fromfile="a/" + p, tofile="b/" + p))
                         for p in changed if p not in illegal)
        return changed, illegal, output

    def diff(self):
        changed, illegal, output = self._diff(inventory(self.project))
        data = output.encode()
        return {"kind": "diff", "output": data[:READ_BYTES].decode("utf-8", errors="ignore"), "changedPaths": changed,
                "illegalChanges": illegal, "complete": len(data) <= READ_BYTES, "truncated": len(data) > READ_BYTES}

    def verify(self):
        """Freeze a new copy, run original checks independently, retain final source/diff."""
        require(not self.sealed, "final verification already started")
        self.sealed = True
        final = self.work_root / "final"; final.mkdir()
        current = inventory(self.project)
        changed, illegal, diff = self._diff(current)
        frozen = {p: current.get(p) == expected for p, expected in self.task["immutableInputs"].items()}
        (final / "diff.patch").write_text(diff)
        with tarfile.open(final / "source.tar.gz", "w:gz") as tar:
            tar.add(self.project / "src", arcname="src")
        result = {"passed": False, "changedPaths": changed, "illegalChanges": illegal, "immutableInputs": frozen,
                  "sourceInventorySha256": digest_inventory(current), "diffSha256": sha(diff.encode()),
                  "finalSourceSha256": sha((final / "source.tar.gz").read_bytes()), "checks": {},
                  "verificationPath": str(final / "verification.json"), "finalSourcePath": str(final / "source.tar.gz"), "diffPath": str(final / "diff.patch")}
        if not illegal and all(frozen.values()):
            with tempfile.TemporaryDirectory(prefix="verify-", dir=self.work_root) as directory:
                snapshot = Path(directory) / "project"; shutil.copytree(self.project, snapshot)
                for name in ("acceptance", "typecheck", "build"):
                    result["checks"][name] = self.check(name, project=snapshot)
                result["verificationSnapshotUnchanged"] = inventory(snapshot) == current
            answer = result["checks"]["acceptance"]
            stats = {k: int(v) for k, v in re.findall(r"^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$", answer["stdout"], re.M)}
            names = re.findall(r"^# Subtest: (.+)$", answer["stdout"], re.M)
            result["acceptanceInventoryMatches"] = names == self.task["requiredAcceptance"]["testNames"] and stats == {"tests": 5, "pass": 5, "fail": 0, "cancelled": 0, "skipped": 0, "todo": 0}
            result["passed"] = bool(changed) and result["acceptanceInventoryMatches"] and result["verificationSnapshotUnchanged"] and all(row["complete"] and row["exitCode"] == 0 and row.get("cleanupComplete", True) for row in result["checks"].values())
        result["projectUnchangedDuringVerification"] = inventory(self.project) == current
        result["passed"] = result["passed"] and result["projectUnchangedDuringVerification"]
        save(final / "verification.json", result)
        return result
