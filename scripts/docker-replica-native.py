"""Installed explicit-shell Docker proof; no model calls or daemon replay.

Reuse the MIT #246 scale cohort (61c9aff1a2d5b361f7930fe179283941f92dde14,
scripts/structural-docker-scale.py) and the current pinned independent observer.
The new route uses null stdin and two distinct sockets, not an interactive PTY.
Only disposable containers created by this proof may be removed.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import selectors
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time

from docker_ps_trace import docker_executions, trace_arguments
from docker_strace_capture import bind_owner, checkpoint, finish, launch

archive, installed, tokenizer, out = map(lambda p: Path(p).resolve(), sys.argv[1:])
out.mkdir(parents=True, exist_ok=False)
dist = installed / "node_modules/hugr-lean/dist"
shell, cli = dist / "cli/shell.js", dist / "cli/index.js"
node, docker = shutil.which("node"), shutil.which("docker")
assert node and docker and shell.is_file() and cli.is_file()
docker = Path(docker).resolve()
assert os.environ.get("LEAN_DOCKER_OBSERVER_MANIFEST"), "Pinned observer build is mandatory"
assert os.environ.get("GITHUB_ACTIONS") == "true", "Native daemon proof must run on the disposable CI runner"
source = os.environ["GITHUB_SHA"]
assert re.fullmatch(r"[0-9a-f]{40}", source)
sha = lambda b: hashlib.sha256(b).hexdigest()
assert sha(tokenizer.read_bytes()) == "e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff"
package_proof = json.loads((archive.parent / "result.json").read_text())
assert package_proof["candidate"] == source and package_proof["status"] == "PASS"
assert package_proof["packageSha256"] == sha(archive.read_bytes())
headers = [b"CONTAINER ID", b"IMAGE", b"COMMAND", b"CREATED", b"STATUS", b"PORTS", b"NAMES"]
image = "busybox:1.37.0"
rows, owned = [], []
prefix = "lean-replica-" + str(os.getpid()) + "-" + str(time.time_ns())


def run(args, env, check=True):
    r = subprocess.run([str(x) for x in args], env=env, stdin=subprocess.DEVNULL, capture_output=True, timeout=120)
    if check:
        assert r.returncode == 0, (args, r.returncode, r.stderr[-2000:])
    return r


def fields(raw):
    lines = raw.splitlines()
    assert lines and raw.endswith(b"\n")
    starts = [lines[0].index(h) for h in headers]
    cells = [[line[start:starts[i+1] if i+1 < len(starts) else len(line)].rstrip(b" ")
              for i, start in enumerate(starts)] for line in lines]
    assert cells[0] == headers
    return cells[1:]


def capture(command, label, env):
    trace = out / (label + ".strace")
    argv, trace_env = launch(trace, env, docker, trace_arguments(trace))
    a, b = socket.socketpair(); c, d = socket.socketpair()
    with a, b, c, d, selectors.DefaultSelector() as sel:
        child = subprocess.Popen([*argv, node, str(shell), "-c", command], env=trace_env,
                                 stdin=subprocess.DEVNULL, stdout=b, stderr=d, start_new_session=True)
        bind_owner(trace, child.pid)
        b.close(); d.close()
        buffers = [bytearray(), bytearray()]
        sel.register(a, selectors.EVENT_READ, 0); sel.register(c, selectors.EVENT_READ, 1)
        wait_status = None
        forced = False
        try:
            deadline = time.monotonic() + 60
            while sel.get_map():
                assert time.monotonic() < deadline, "native socket output deadline"
                for key, _ in sel.select(0.1):
                    data = key.fileobj.recv(65536)
                    if data:
                        buffers[key.data].extend(data)
                        assert len(buffers[key.data]) <= 2 * 1024 * 1024
                    else:
                        sel.unregister(key.fileobj)
            while wait_status is None:
                pid, status = os.waitpid(child.pid, os.WNOHANG)
                if pid:
                    wait_status = status
                    child.returncode = os.waitstatus_to_exitcode(status)
                    break
                assert time.monotonic() < deadline, "observer completion deadline"
                time.sleep(0.02)
            visible, stderr = map(bytes, buffers)
            (out / (label + ".visible")).write_bytes(visible)
            (out / (label + ".visible.stderr")).write_bytes(stderr)
            observed = docker_executions(trace, docker)
            assert len(observed) == 1, "expected one real producer invocation"
            native = observed[0]
            checkpoint(trace, native.get("observerCheckpoint"))
            return visible, stderr, child.returncode, native
        finally:
            if wait_status is None:
                forced = True
                try:
                    os.killpg(child.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                _, wait_status = os.waitpid(child.pid, 0)
                child.returncode = os.waitstatus_to_exitcode(wait_status)
            # Prove exact recorder closure even on a failed candidate comparison.
            # The observer's normal return may be the tracee's nonzero status.
            # finish() requires exit zero; use successful observations here only.
            finish(trace, wait_status, forced)


def save(version, image_id, complete=False):
    (out / "receipt.json").write_text(json.dumps({"status": "PASS" if complete else "PARTIAL",
        "source": source, "packageSHA256": sha(archive.read_bytes()), "image": image, "imageId": image_id,
        "version": version, "rows": rows, "modelRequests": 0,
        "scope": "real daemon; independent same-invocation observer; installed explicit shell, separate sockets and null stdin"}, indent=2) + "\n")


def observe(label, command, argv, expected_ids, env, version, image_id, control=False):
    visible, stderr, status, native = capture(command, label, env)
    raw = native["stdout"]
    assert native["argv"] == argv and status == native["status"] == 0
    assert stderr == native["stderr"] == b""
    cells = fields(raw)
    assert len(cells) == len(expected_ids) and {r[0].decode() for r in cells} == {x[:12] for x in expected_ids}
    assert all(row[-1].decode().startswith(prefix) for row in cells)
    admitted = visible != raw
    original = out / (label + ".native.stdout"); original.write_bytes(raw)
    (out / (label + ".native.stderr")).write_bytes(native["stderr"])
    shown = out / (label + ".visible")
    if control:
        assert not admitted, "ordinary pipe or compound may not acquire capture authority"
    locator = re.search(rb"\[full output: hugr-lean recall ([0-9a-f]{32})\]\n$", visible)
    if admitted:
        assert locator and visible.endswith(locator[0])
        assert b"# original " + str(len(raw)).encode() + b" bytes SHA-256 " + sha(raw).encode() + b"\n" in visible
        assert 10 * len(visible) <= 3 * len(raw)
        inverse = run([node, cli, "recall", locator[1].decode()], env)
        assert inverse.stdout == raw and not inverse.stderr
        (out / (label + ".recall")).write_bytes(inverse.stdout)
    else:
        assert visible == raw and not locator
    # Reuse the separately implemented field/group oracle and the exact
    # historical tokenizer; both are qualification tools, not runtime code.
    code = """import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {verifyReplicaSummary} from './scripts/docker-replica-oracle.mjs';
const [source,visible,tokenizer,mode]=process.argv.slice(1),a=readFileSync(source,'utf8'),b=readFileSync(visible,'utf8');
const t=createRequire(import.meta.url)(tokenizer).open(), count=s=>t.encode(s,[],[]).length;
const oracle=mode==='true'?verifyReplicaSummary(a,b.slice(0,b.lastIndexOf('# original '))):null;
console.log(JSON.stringify({inputTokens:count(a),outputTokens:count(b),oracle}));"""
    measured = run([node, "--input-type=module", "-e", code, original, shown, tokenizer, str(admitted).lower()], env)
    metrics = json.loads(measured.stdout)
    row = {"name": label, "command": command, "nativeArgv": native["argv"], "nativePid": native["pid"],
           "nativeThreads": native["threads"], "executions": 1, "status": status, "inputBytes": len(raw),
           "outputBytes": len(visible), "nativeSHA256": sha(raw), "visibleSHA256": sha(visible),
           "admitted": admitted, "exactRecovery": admitted, "control": control, **metrics}
    rows.append(row); save(version, image_id); print(json.dumps(row), flush=True)


with tempfile.TemporaryDirectory(prefix="lean-docker-real-capture-") as temp:
    home = Path(temp) / "home"; home.mkdir()
    # Explicit environment: no provider, workflow credentials, user shell
    # settings, or SSH startup variables enter the traced producer.
    env = {"PATH": os.environ["PATH"], "HOME": str(home), "XDG_CONFIG_HOME": str(Path(temp) / "config"),
           "DOCKER_CONFIG": str(Path(temp) / "docker-config"), "SHELL": "/bin/bash", "HUGR_LEAN_REAL_SHELL": "/bin/bash",
           "TERM": "dumb", "LC_ALL": "C", "TZ": "UTC", "CANDIDATE_SHA": source,
           "LEAN_DOCKER_OBSERVER_MANIFEST": os.environ["LEAN_DOCKER_OBSERVER_MANIFEST"]}
    # Keep the package and proof paths independent of user aliases or startup.
    assert not run([docker, "ps", "-aq"], env).stdout.strip(), "refuse nonempty daemon"
    run([docker, "pull", image], env)
    image_id = run([docker, "image", "inspect", image, "--format", "{{.Id}}"], env).stdout.decode().strip()
    version = run([docker, "version"], env).stdout.decode()
    def create(name, args):
        cid = run([docker, "create", "--network", "none", "--name", name, image, *args], env).stdout.decode().strip()
        assert re.fullmatch(r"[a-f0-9]{64}", cid)
        owned.append(cid)
    def cleanup():
        if owned:
            run([docker, "rm", "--force", *owned], env); owned.clear()
    def check(label, command, ids, control=False):
        observe(label, command, command.split(" | ", 1)[0].split(" && ", 1)[0].split(), ids,
                env, version, image_id, control)
    try:
        for i in range(16): create(prefix + "-job-" + str(i), ["sh", "-c", "exit " + str(i % 7)])
        run([docker, "start", *owned[:8]], env)
        for i, cid in enumerate(owned[:8]): assert run([docker, "wait", cid], env).stdout.strip() == str(i % 7).encode()
        check("mixed-16", "docker ps -a", owned); cleanup()
        for i in range(32): create(prefix + "-replica-" + str(i).zfill(3), ["sleep", "600"])
        check("replicas-32", "docker ps -a", owned)
        for i in range(32, 64): create(prefix + "-replica-" + str(i).zfill(3), ["sleep", "600"])
        check("replicas-64", "docker ps --all", owned)
        run([docker, "start", *owned[:8]], env)
        check("running-8", "docker ps", owned[:8]); check("mixed-64", "docker ps -a", owned)
        check("control-pipe", "docker ps -a | cat", owned, True)
        check("control-compound", "docker ps -a && true", owned, True)
        assert any(r["admitted"] for r in rows if r["name"] in ("replicas-32", "replicas-64", "mixed-64")), "no real repeated workload admitted"
    finally:
        cleanup()
    assert not run([docker, "ps", "-aq"], env).stdout.strip()
    assert run([docker, "image", "inspect", image, "--format", "{{.Id}}"], env).stdout.decode().strip() == image_id
    save(version, image_id, complete=True)
