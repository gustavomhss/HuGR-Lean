"""Bind a terminal capture to the exact observer build and immutable prefixes."""
import json
import os
from pathlib import Path
import platform
import secrets
import shutil
import subprocess

from docker_strace_build import ARCHIVE_SHA, ORIGINAL, SOURCE_COMMIT, encoded, sha
from docker_strace_proof import ObserverIncomplete, cancelled_entries

SETTING = "LEAN_DOCKER_OBSERVER_MANIFEST"


class Certificates(dict):
    """Certificates and the exact immutable pair of prefixes that proved them."""

    def __init__(self, values, checkpoint):
        super().__init__(values)
        self.checkpoint = checkpoint


def path(prefix, suffix):
    return Path(str(prefix) + suffix)


def validate_build(build):
    assert build["schema"] == "hugr-lean/strace-observer-build/1"
    materials = build["materials"]
    assert materials["upstream"] == SOURCE_COMMIT and materials["archive"] == ARCHIVE_SHA
    assert materials["original"] == ORIGINAL
    here = Path(__file__).parent
    assert materials["observerSha256"] == sha((here / "docker_strace_observer.c").read_bytes()), "Observer source identity differs"
    assert materials["instrumenterSha256"] == sha((here / "docker_strace_build.py").read_bytes()), "Instrumenter identity differs"
    assert sha(encoded(materials)) == build["buildId"], "Observer build identity differs"
    assert build["binary"]["path"] == "strace-6.19/src/strace"


def launch(prefix, env, docker, arguments):
    """Keep legacy capture when not configured; a configured bad build fails."""
    setting = env.get(SETTING)
    if not setting:
        tracer = shutil.which("strace")
        assert tracer, "The native proof requires strace"
        return [tracer, *arguments], env
    manifest = Path(setting).resolve()
    build = json.loads(manifest.read_bytes())
    validate_build(build)
    binary = (manifest.parent / build["binary"]["path"]).resolve()
    assert sha(binary.read_bytes()) == build["binary"]["sha256"], "Actual observer binary differs"
    version = subprocess.check_output([str(binary), "--version"], text=True)
    assert version == build["binary"]["version"], "Actual observer version differs"
    assert platform.system() == "Linux" and platform.machine() == "x86_64"
    native = Path(docker).resolve()
    capture_id = secrets.token_hex(32)
    argv = [str(binary), "--kill-on-exit", *arguments]
    capture = {"schema": "hugr-lean/strace-observer-capture/1", "captureId": capture_id,
               "buildId": build["buildId"], "build": build, "architecture": platform.machine(),
               "system": platform.system(), "kernel": platform.release(), "uname": list(platform.uname()),
               "binary": {"path": str(binary), "sha256": sha(binary.read_bytes()), "version": version},
               "nativeExecutable": {"path": str(native), "sha256": sha(native.read_bytes())},
               "argv": argv, "traceFile": prefix.name, "observerFile": prefix.name + ".observer.jsonl",
               "phase": "recording", "candidateSha": env.get("CANDIDATE_SHA") or env.get("GITHUB_SHA")}
    with path(prefix, ".observer-capture.json").open("xb") as output:
        output.write(encoded(capture))
    child_env = dict(env, LEAN_STRACE_PROOF_PATH=str(path(prefix, ".observer.jsonl").resolve()),
                     LEAN_STRACE_PROOF_ID=capture_id)
    child_env.pop(SETTING, None)
    return argv, child_env


def validate_capture(capture, prefix):
    assert capture["schema"] == "hugr-lean/strace-observer-capture/1"
    validate_build(capture["build"])
    assert capture["buildId"] == capture["build"]["buildId"]
    assert capture["binary"]["sha256"] == capture["build"]["binary"]["sha256"]
    assert capture["binary"]["version"] == capture["build"]["binary"]["version"]
    assert capture["traceFile"] == prefix.name and capture["observerFile"] == prefix.name + ".observer.jsonl"
    # Exact trace options: no injected syscalls, seccomp fast path, status filter,
    # attached process or separate per-TID log can silently acquire this proof.
    from docker_ps_trace import trace_arguments
    assert capture["argv"][0] == capture["binary"]["path"]
    assert capture["argv"][1:-1] == ["--kill-on-exit", *trace_arguments(prefix)[:-1]], "Observer trace configuration differs"
    assert Path(capture["argv"][-1]).name == prefix.name


def bind_owner(prefix, pid):
    capture_path = path(prefix, ".observer-capture.json")
    if capture_path.exists():
        capture = json.loads(capture_path.read_bytes())
        with path(prefix, ".observer-owner.json").open("xb") as output:
            output.write(encoded({"captureId": capture["captureId"], "ownerPid": pid}))


def certificates(prefix, trace):
    capture_path = path(prefix, ".observer-capture.json")
    if not capture_path.exists():
        return {}
    capture = json.loads(capture_path.read_bytes())
    validate_capture(capture, prefix)
    owner_path = path(prefix, ".observer-owner.json")
    if not owner_path.exists():
        raise ObserverIncomplete("No observer launch identity")
    owner = json.loads(owner_path.read_bytes())
    assert owner["captureId"] == capture["captureId"]
    capture["ownerPid"] = owner["ownerPid"]
    proof_path = path(prefix, ".observer.jsonl")
    if not proof_path.exists():
        raise ObserverIncomplete("Observer has not started")
    raw = proof_path.read_bytes()
    result = cancelled_entries(trace, raw, capture)
    # Each checked snapshot binds the exact bytes read from both growing files.
    # The final artifact may be longer; these prefixes remain byte-verifiable.
    checkpoint = {"captureId": capture["captureId"], "buildId": capture["buildId"],
                  "trace": {"bytes": len(trace), "sha256": sha(trace)},
                  "observer": {"bytes": len(raw), "sha256": sha(raw)},
                  "cancelledEntries": list(result.values())}
    return Certificates(result, checkpoint)


def checkpoint(prefix, accepted):
    """Persist the accepted snapshot; never reread either live recorder here."""
    if accepted is None:
        return
    checkpoint_path = path(prefix, ".observer-checkpoints.jsonl")
    line = encoded(accepted)
    previous = checkpoint_path.read_bytes().splitlines()[-1:] if checkpoint_path.exists() else []
    if previous != [line.rstrip(b"\n")]:
        with checkpoint_path.open("ab") as output:
            output.write(line)
            output.flush()
            os.fsync(output.fileno())


def finish(prefix, wait_status, forced=False):
    capture_path = path(prefix, ".observer-capture.json")
    if not capture_path.exists():
        return
    capture = json.loads(capture_path.read_bytes())
    binary = Path(capture["binary"]["path"])
    assert sha(binary.read_bytes()) == capture["binary"]["sha256"], "Observer changed during capture"
    assert sha(Path(capture["nativeExecutable"]["path"]).read_bytes()) == capture["nativeExecutable"]["sha256"], "Native executable changed during capture"
    exited = type(wait_status) is int and os.WIFEXITED(wait_status)
    signalled = type(wait_status) is int and os.WIFSIGNALED(wait_status)
    completed = exited and os.WEXITSTATUS(wait_status) == 0 and not forced
    receipt = {"captureId": capture["captureId"], "buildId": capture["buildId"], "phase": "closed",
               "qualification": "Closure alone is not a passed native-output proof", "files": {},
               "observerCompletedSuccessfully": completed,
               "observerWait": {"raw": wait_status, "forcedTermination": forced,
                                "exitCode": os.WEXITSTATUS(wait_status) if exited else None,
                                "signal": os.WTERMSIG(wait_status) if signalled else None}}
    checkpoints = path(prefix, ".observer-checkpoints.jsonl")
    if checkpoints.exists():
        final_trace, final_observer = prefix.read_bytes(), path(prefix, ".observer.jsonl").read_bytes()
        for line in checkpoints.read_bytes().splitlines():
            accepted = json.loads(line)
            assert accepted["captureId"] == capture["captureId"] and accepted["buildId"] == capture["buildId"]
            for key, raw in (("trace", final_trace), ("observer", final_observer)):
                assert len(raw) >= accepted[key]["bytes"]
                assert sha(raw[:accepted[key]["bytes"]]) == accepted[key]["sha256"], "Accepted recorder prefix changed"
    for file in (prefix, path(prefix, ".observer.jsonl"), capture_path, path(prefix, ".observer-owner.json")):
        if not file.exists():
            receipt["files"][file.name] = {"missing": True}
            continue
        raw = file.read_bytes()
        receipt["files"][file.name] = {"bytes": len(raw), "sha256": sha(raw)}
    with path(prefix, ".observer-closed.json").open("xb") as output:
        output.write(encoded(receipt))
        output.flush()
        os.fsync(output.fileno())
    assert completed, "Observer did not exit normally with status zero; capture invalid"
