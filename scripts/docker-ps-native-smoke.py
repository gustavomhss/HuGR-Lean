"""Capture real Docker tables, then qualify the installed candidate in a login PTY.

This is developer proof tooling, not a runtime adapter. Only named disposable
containers are removed. An unavailable native model harness remains pending.
"""
import argparse
import hashlib
import json
import os
import pathlib
import platform
import shutil
import signal
import socket
import subprocess
import threading
import time

from docker_ps_terminal import verify as verify_terminal

HEADERS = [b"CONTAINER ID", b"IMAGE", b"COMMAND", b"CREATED", b"STATUS", b"PORTS", b"NAMES"]
COMMANDS = {"ps": ["docker", "ps"], "ps-a": ["docker", "ps", "-a"],
            "ps-all": ["docker", "ps", "--all"]}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write_json(file, value):
    file.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def run(argv, env=None, check=True):
    result = subprocess.run(argv, env=env, stdin=subprocess.DEVNULL, capture_output=True, timeout=120)
    if check:
        assert result.returncode == 0, (argv, result.returncode, result.stderr.decode(errors="replace"))
    return result


def fields(data):
    """Independent byte oracle. Header offsets, no split-on-whitespace parser."""
    rows = data.replace(b"\r\n", b"\n").splitlines()
    assert len(rows) > 1 and all(b"\t" not in row for row in rows), data
    starts = [rows[0].index(header) for header in HEADERS]
    assert starts[0] == 0 and starts == sorted(set(starts))
    parsed = []
    for row in rows:
        cells = [row[start:starts[i + 1] if i + 1 < len(starts) else len(row)].rstrip(b" ")
                 for i, start in enumerate(starts)]
        assert len(cells) == 7
        parsed.append(cells)
    assert parsed[0] == HEADERS
    return parsed


def compact_oracle(data):
    return b"\n".join(b"\t".join(row) for row in fields(data)) + b"\n"


def capture_record(output, name, argv, env, version):
    result = run(argv, env, check=False)
    stdout, stderr = result.stdout, result.stderr
    (output / (name + ".stdout.txt")).write_bytes(stdout)
    (output / (name + ".stderr")).write_bytes(stderr)
    return {"name": name, "command": argv, "version": version,
            "termination": {"kind": "exited", "code": result.returncode},
            "completeness": "complete", "presentation": "unknown",
            "stdout": name + ".stdout.txt", "stderr": name + ".stderr",
            "boundary": {"bytes": len(stdout), "sha256": digest(stdout),
                         "readThroughEOF": True, "finalLF": stdout.endswith(b"\n")},
            "stderrBoundary": {"bytes": len(stderr), "sha256": digest(stderr)}}


def filter_installed(lean, output, command, status=0, completeness="complete"):
    core = lean.resolve().parents[2] / "dist/core/index.js"
    source = """import { readFileSync } from 'node:fs';
const { filter } = await import(process.argv[1]);
const input = JSON.parse(readFileSync(0, 'utf8'));
process.stdout.write(JSON.stringify(filter(input)));
"""
    observation = {"source": "shell", "command": command, "output": output.decode(),
                   "termination": {"kind": "exited", "code": status},
                   "completeness": completeness, "presentation": "unknown"}
    result = subprocess.run([shutil.which("node"), "--input-type=module", "-e", source, core.as_uri()],
                            input=json.dumps(observation).encode(), capture_output=True, timeout=30)
    assert result.returncode == 0, result.stderr
    return json.loads(result.stdout)


def interrupted_native(env):
    """Block a real Docker client's connection, then deliver a real signal.

    This endpoint never returns a successful response or a container table.
    It is used only for deterministic client termination at the native boundary.
    """
    accepted = threading.Event()
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as server:
        server.bind(("127.0.0.1", 0))
        server.listen(1)
        server.settimeout(10)
        blocked = dict(env, DOCKER_HOST="tcp://127.0.0.1:" + str(server.getsockname()[1]))
        for key in ("DOCKER_CONTEXT", "DOCKER_TLS_VERIFY", "DOCKER_CERT_PATH"):
            blocked.pop(key, None)

        def receive():
            try:
                connection, _ = server.accept()
                with connection:
                    connection.settimeout(10)
                    if connection.recv(4096):
                        accepted.set()
                    while connection.recv(4096):
                        pass
            except (OSError, TimeoutError):
                pass

        reader = threading.Thread(target=receive, daemon=True)
        reader.start()
        child = subprocess.Popen(["bash", "-c", "docker ps"], env=blocked,
                                 stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        try:
            assert accepted.wait(10), "Real Docker client never reached the controlled blocked connection"
            child.send_signal(signal.SIGTERM)
            stdout, stderr = child.communicate(timeout=10)
            assert child.returncode in (-signal.SIGTERM, 128 + signal.SIGTERM), (child.returncode, stdout, stderr)
            return stdout, stderr, child.returncode
        finally:
            if child.poll() is None:
                child.kill()
                child.communicate()
            reader.join(timeout=1)


def verify_installed(lean, output, records, env):
    checks = []
    for record in records:
        raw = (output / record["stdout"]).read_bytes()
        name, code = record["name"], record["termination"]["code"]
        result = filter_installed(lean, raw, " ".join(record["command"]), code)
        expected = compact_oracle(raw) if name in COMMANDS else raw
        assert result.get("replacement", raw.decode()).encode() == expected, (name, result)
        if name in COMMANDS:
            assert result["status"] == "reduced", (name, result)
            assert len(expected) < len(raw)
            (output / (name + ".expected.txt")).write_bytes(expected)
        checks.append({"name": name, "inputBytes": len(raw), "outputBytes": len(expected),
                       "status": result["status"], "fieldEquivalence": True})
    source = (output / "ps-a.stdout.txt").read_bytes()
    for name, raw, command, status, completeness in [
        ("unknown-row", source + b"UNRECOGNIZED PRODUCER DIAGNOSTIC\n", "docker ps -a", 0, "complete"),
        ("truncated-boundary", source, "docker ps -a", 0, "truncated"),
        ("missing-final-newline", source[:-1], "docker ps -a", 0, "complete"),
        ("failed-table", source, "docker ps -a", 7, "complete"),
    ]:
        result = filter_installed(lean, raw, command, status, completeness)
        assert "replacement" not in result, (name, result)
        checks.append({"name": name, "status": result["status"], "exact": True})
    checks.extend(verify_terminal(lean, output, env, COMMANDS, compact_oracle, run, interrupted_native))
    return checks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lean", nargs="?", type=pathlib.Path)
    parser.add_argument("--capture-only", action="store_true")
    parser.add_argument("--output", type=pathlib.Path, required=True)
    parser.add_argument("--image", default="busybox:1.37.0")
    args = parser.parse_args()
    assert args.capture_only or (args.lean and args.lean.is_absolute())
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    env = dict(os.environ)
    docker = shutil.which("docker")
    assert docker, "Docker executable is required; do not replace it with a fixture emitter"
    version = run([docker, "--version"], env).stdout.decode().strip()
    server_version = run([docker, "version"], env).stdout.decode()
    (output / "docker-version.txt").write_text(server_version)
    prefix = "lean-proof-" + str(os.getpid()) + "-" + str(time.time_ns())
    containers, records = [], []
    try:
        run([docker, "pull", args.image], env)
        image = run([docker, "image", "inspect", args.image, "--format", "{{.Id}}"], env).stdout.decode().strip()
        for name, network, ports in [("running-empty", "none", []),
                                     ("running-ports", "bridge", ["--publish", "127.0.0.1::8080"])]:
            command = [docker, "run", "--detach", "--network", network, "--name", prefix + "-" + name,
                       *ports, args.image, "sh", "-c", "sleep 600"]
            containers.append(run(command, env).stdout.decode().strip())
        stopped = run([docker, "create", "--network", "none", "--name", prefix + "-stopped",
                       args.image, "sh", "-c", "exit 7"], env).stdout.decode().strip()
        containers.append(stopped)
        stopped_run = run([docker, "start", "--attach", stopped], env, check=False)
        assert stopped_run.returncode in (0, 7), stopped_run.stderr
        assert run([docker, "inspect", "--format", "{{.State.ExitCode}}", stopped], env).stdout == b"7\n"
        for name, argv in COMMANDS.items():
            records.append(capture_record(output, name, argv, env, version))
        for name, argv in {
            "quiet": ["docker", "ps", "-q"],
            "format": ["docker", "ps", "--format", "json"],
            "no-trunc": ["docker", "ps", "--no-trunc"],
            "filter": ["docker", "ps", "--filter", "status=running"],
        }.items():
            records.append(capture_record(output, name, argv, env, version))
        failed_env = dict(env, DOCKER_HOST="unix://" + str(output / "missing.sock"))
        failure = capture_record(output, "failure", ["docker", "ps"], failed_env, version)
        assert failure["termination"]["code"] != 0 and failure["stderrBoundary"]["bytes"] > 0
        records.append(failure)
        # Preserve truthful raw provenance even if later coverage or installed checks fail.
        write_json(output / "receipt.json", {
            "schema": "hugr-lean/docker-native-receipt/1", "captureState": "incomplete",
            "platform": platform.platform(), "dockerExecutable": docker,
            "image": args.image, "imageId": image, "containerIds": containers, "cases": records,
            "checks": [], "harness": {"status": "pending"},
            "sourceCommit": os.environ.get("CANDIDATE_SHA") or os.environ.get("GITHUB_SHA"),
        })
        checks = [] if args.capture_only else verify_installed(args.lean, output, records, env)
        unicode_id = run([docker, "create", "--network", "none", "--name", prefix + "-unicode",
                          args.image, "echo", "café"], env).stdout.decode().strip()
        containers.append(unicode_id)
        unicode = capture_record(output, "unicode", ["docker", "ps", "-a"], env, version)
        unicode_raw = (output / unicode["stdout"]).read_bytes()
        assert "café".encode() in unicode_raw
        if not args.capture_only:
            result = filter_installed(args.lean, unicode_raw, "docker ps -a")
            assert "replacement" not in result
            checks.append({"name": "unicode", "status": result["status"], "exact": True})
        records.append(unicode)
        all_rows = fields((output / "ps-a.stdout.txt").read_bytes())[1:]
        assert any(b"Up " in row[4] for row in all_rows)
        assert any(b"Exited (7)" in row[4] for row in all_rows)
        assert any(row[5] for row in all_rows) and any(not row[5] for row in all_rows)
        assert any(b" " in row[2] for row in all_rows)
        receipt = {"schema": "hugr-lean/docker-native-receipt/1", "captureState": "complete", "platform": platform.platform(),
                   "capturedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                   "dockerExecutable": docker, "image": args.image, "imageId": image,
                   "containerIds": containers, "cases": records, "checks": checks,
                   "harness": {"status": "pending", "reason": "This Docker-only collector does not run a model harness; see the separate native OpenCode proof"},
                   "sourceCommit": os.environ.get("CANDIDATE_SHA") or os.environ.get("GITHUB_SHA")}
        write_json(output / "receipt.json", receipt)
        cases = []
        for record in records:
            name = record["name"]
            entry = {"name": "docker-ps/" + name, "family": "docker-ps", "command": record["command"],
                     "file": record["stdout"], "status": "reduced" if name in COMMANDS else "passthrough",
                     "termination": record["termination"], "completeness": record["completeness"],
                     "presentation": record["presentation"], "version": version, "platform": platform.platform(),
                     "provenance": {"kind": "native", "receipt": "receipt.json", "case": name,
                                    "sha256": record["boundary"]["sha256"]}}
            if name in COMMANDS:
                expected_file = name + ".expected.txt"
                (output / expected_file).write_bytes(compact_oracle((output / record["stdout"]).read_bytes()))
                entry["expectedFile"] = expected_file
            cases.append(entry)
        archives = ["docker-version.txt"]
        if (output / "redirected.stdout.txt").exists():
            archives.append("redirected.stdout.txt")
        write_json(output / "cases.json", {"schema": "hugr-lean/native-cases/1", "cases": cases, "archives": archives})
        (output / "SOURCES.md").write_text(
            "# Native Docker captures\n\nCaptured by `scripts/docker-ps-native-smoke.py` against a real Docker daemon.\n"
            "The original commands execute once per observation, with stdout and stderr captured separately through EOF.\n"
            "`receipt.json` binds each argv, version, exit status, byte length, and SHA-256 to its raw stdout file.\n"
            "The receipt also pins the disposable image ID and container IDs.\n\n"
            "Expected tables come from an independent Python byte-offset oracle that reads the native header positions\n"
            "and replaces only column padding with tabs. Unsupported flags, nonzero exits, and Unicode are exact cases.\n"
            "These are original execution captures; no third-party fixture or implementation was copied.\n",
            encoding="utf-8")
        print(json.dumps({"output": str(output), "cases": len(records), "checks": checks}, indent=2))
    finally:
        for container in reversed(containers):
            run([docker, "rm", "--force", container], env, check=False)


if __name__ == "__main__":
    main()
