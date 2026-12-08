"""Feasibility of a host-side, read-only peer/pipe witness in ordinary Codex.

Only an owned CI subprocess can be the expected host. The local socket
receives one fixed request, never executes a command or reads pipe content.
This experiment is not a production daemon, capability, or compact gate.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import socket
import stat
import struct
import subprocess
import sys
import tempfile
import threading

ROOT = Path(__file__).resolve().parent.parent
def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

fixture_mod = load("host_boundary", ROOT / "scripts/gh-actions-codex-host-boundary.py")
peer = load("peer_probe", ROOT / "scripts/gh_codex_peer_boundary_probe.py")
base = fixture_mod.base
check, SHA, BINARY_SHA = fixture_mod.check, fixture_mod.SHA, fixture_mod.BINARY_SHA
MAX_FDS, MAX_ANCESTORS = 1024, 64
PROC = Path("/proc")


def process(pid):
    raw = (PROC / str(pid) / "stat").read_bytes()
    # Parent and start time are kernel fields after the final closing parenthesis.
    fields = raw[raw.rfind(b")") + 2:].split()
    if len(fields) < 20 or not raw.startswith(str(pid).encode() + b" ("):
        raise ValueError("stat framing")
    return int(fields[1]), int(fields[19])


def exe_identity(pid):
    info = (PROC / str(pid) / "exe").stat()
    return info.st_dev, info.st_ino


def fd_identity(pid, fd):
    root = PROC / str(pid)
    a = (root / "fd" / str(fd)).stat()
    data = (root / "fdinfo" / str(fd)).read_bytes()
    flags = re.findall(rb"(?m)^flags:\s*([0-7]+)$", data)
    b = (root / "fd" / str(fd)).stat()
    kind = lambda s: (s.st_dev, s.st_ino, stat.S_IFMT(s.st_mode), s.st_rdev)
    if len(flags) != 1 or kind(a) != kind(b):
        raise ValueError("descriptor changed")
    return kind(a), int(flags[0], 8) & os.O_ACCMODE


def ancestry(pid, host):
    seen, chain = set(), []
    while pid > 0 and len(seen) < MAX_ANCESTORS and pid not in seen:
        seen.add(pid)
        ppid, generation = process(pid)
        chain.append((pid, ppid, generation))
        if pid == host:
            return chain
        pid = ppid
    return None


def readers(host, sink):
    paths = list((PROC / str(host) / "fd").iterdir())
    if len(paths) > MAX_FDS:
        raise ValueError("host descriptor bound")
    result = []
    for path in paths:
        if not path.name.isdecimal():
            continue
        try:
            key, access = fd_identity(host, int(path.name))
            if key == sink and access == os.O_RDONLY:
                result.append(int(path.name))
        except (OSError, ValueError):
            continue
    return result


def observe(pid, uid, host_pid, pinned):
    result = {"sameUid": uid == os.getuid(), "registeredHostIdentityExact": False,
              "peerDescendsFromRegisteredHost": False, "distinctWritePipes": False,
              "stdoutMatchesHostReader": False, "stderrMatchesHostReader": False,
              "identitiesStable": False, "verdict": "unknown"}
    try:
        if not result["sameUid"] or host_pid is None:
            result["verdict"] = "no"
            return result
        host_identity = exe_identity(host_pid)
        result["registeredHostIdentityExact"] = host_identity == pinned
        if not result["registeredHostIdentityExact"]:
            result["verdict"] = "no"
            return result
        chain = ancestry(pid, host_pid)
        result["peerDescendsFromRegisteredHost"] = chain is not None and len(chain) > 1
        if not result["peerDescendsFromRegisteredHost"]:
            result["verdict"] = "no"
            return result
        first, second = fd_identity(pid, 1), fd_identity(pid, 2)
        result["distinctWritePipes"] = (first[0] != second[0] and
            all(x[0][2] == stat.S_IFIFO and x[1] == os.O_WRONLY for x in (first, second)))
        if not result["distinctWritePipes"]:
            result["verdict"] = "no"
            return result
        out, err = readers(host_pid, first[0]), readers(host_pid, second[0])
        result["stdoutMatchesHostReader"], result["stderrMatchesHostReader"] = bool(out), bool(err)
        if not out or not err:
            result["verdict"] = "no"
            return result
        # Recheck generations and exact matched descriptors while caller waits.
        result["identitiesStable"] = (ancestry(pid, host_pid) == chain and
            exe_identity(host_pid) == pinned and fd_identity(pid, 1) == first and fd_identity(pid, 2) == second and
            any(fd_identity(host_pid, fd) == (first[0], os.O_RDONLY) for fd in out) and
            any(fd_identity(host_pid, fd) == (second[0], os.O_RDONLY) for fd in err))
        result["verdict"] = "yes" if result["identitiesStable"] else "unknown"
    except (OSError, ValueError, IndexError):
        # Unavailable metadata is not a positive observation.
        pass
    return result


class Witness:
    def __init__(self, area, pinned):
        self.path = area / "witness.sock"
        self.pinned = pinned
        self.host_pid = None
        self.receipt = None
        self.ready = threading.Event()
        self.server = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.server.settimeout(8)
        self.server.bind(str(self.path))
        self.path.chmod(0o600)
        self.server.listen(1)
        self.thread = threading.Thread(target=self.run, daemon=True)
        self.thread.start()

    def run(self):
        try:
            if not self.ready.wait(5):
                return
            with self.server.accept()[0] as conn:
                conn.settimeout(5)
                pid, uid, _ = struct.unpack("3i", conn.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, struct.calcsize("3i")))
                data = conn.recv(64)
                if data != peer.REQUEST or conn.recv(1):
                    return
                self.receipt = observe(pid, uid, self.host_pid, self.pinned)
                conn.sendall(self.receipt["verdict"].encode() + b"\n")
        except OSError:
            return

    def register(self, pid):
        self.host_pid = pid
        self.ready.set()

    def finish(self):
        self.thread.join(timeout=15)
        self.server.close()
        if self.thread.is_alive():
            raise RuntimeError("metadata witness did not terminate")
        self.path.unlink(missing_ok=True)


def config_args(binary, area, fixture):
    cfg = base.native_config(area)
    cfg = {key: value for key, value in cfg.items() if not key.startswith("model_providers.openrouter.")}
    cfg.update({"model_provider": "local_fixture", "model_providers.local_fixture.name": "Local fixture",
                "model_providers.local_fixture.base_url": fixture.url,
                "model_providers.local_fixture.env_key": "LEAN_FIXTURE_KEY",
                "model_providers.local_fixture.wire_api": "responses",
                "model_providers.local_fixture.requires_openai_auth": False,
                "model_providers.local_fixture.supports_websockets": False,
                "model_providers.local_fixture.request_max_retries": 0,
                "model_providers.local_fixture.stream_max_retries": 0})
    argv = [str(binary)]
    for key, value in cfg.items():
        argv += ["-c", key + "=" + json.dumps(value)]
    return argv + ["exec", "--json", "--color", "never", "--sandbox", "workspace-write",
                   "--skip-git-repo-check", "--cd", str(area), "--model", fixture_mod.FIXTURE_MODEL, fixture_mod.PROMPT]


def case(binary, env, workspace, mode, pinned):
    with tempfile.TemporaryDirectory(prefix="lc-peer-", dir="/tmp") as short:
        sockdir = Path(short)
        witness = Witness(sockdir, pinned)
        target, redirect = workspace / "reply.txt", workspace / "out.txt"
        script = workspace / "probe.py"
        shutil.copyfile(ROOT / "scripts/gh_codex_peer_boundary_probe.py", script)
        command = shlex.join([sys.executable, str(script), str(witness.path), str(target)])
        if mode == "pipe":
            command += " | cat"
        elif mode == "redirect":
            command += " > " + shlex.quote(str(redirect))
        elif mode == "nested_direct":
            command = shlex.join(["/bin/bash", "-c", command])
        try:
            if mode == "ordinary":
                child = subprocess.Popen(["/bin/bash", "-lc", command], cwd=workspace,
                                         env=dict(env, CODEX_CI="1"), stdin=subprocess.DEVNULL,
                                         stdout=subprocess.PIPE, stderr=subprocess.PIPE)
                witness.register(child.pid) # wrong executable identity must decline
                output, errors = child.communicate(timeout=20)
                check(child.returncode == 0 and output == peer.MARKER and not errors, "ordinary control failed")
            else:
                with fixture_mod.ScriptedEndpoint(command) as fixture:
                    argv = config_args(binary, workspace, fixture)
                    child = subprocess.Popen(["/bin/bash", "-lc", "exec " + shlex.join(argv)], cwd=workspace,
                                             env=dict(env, LEAN_FIXTURE_KEY=fixture_mod.FIXTURE_KEY, RUST_LOG="off"),
                                             stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
                    witness.register(child.pid)
                    output, errors = child.communicate(timeout=90)
                    check(child.returncode == 0 and fixture.done and fixture.error is None and
                          fixture.arrivals == len(fixture.calls) + 1 and len(fixture.calls) == len(fixture.results),
                          "native scripted turn did not complete")
                    live = base.json_lines(output)
                    check(sum(x.get("type") == "turn.completed" for x in live) == 1 and
                          any(x.get("type") == "item.completed" and x.get("item", {}).get("text") == "LOCAL_FIXTURE_DONE"
                              for x in live), "native completion missing")
                    if mode == "redirect":
                        check(redirect.read_bytes() == peer.MARKER, "redirect changed")
                    else:
                        check(any(x["sha256"] == SHA(peer.MARKER) for x in fixture.results), "native receiver marker differs")
            answer = target.read_text().strip()
            check(answer in set(peer.REPLIES.values()) | {"connect_or_io_denied", "connect_or_io_unavailable", "invalid_reply"},
                  "unknown peer response")
        finally:
            # Only the owned process is stopped, if still alive.
            if "child" in locals() and child.poll() is None:
                child.kill()
                child.communicate()
            witness.finish()
        if witness.receipt is None:
            check(answer in {"connect_or_io_denied", "connect_or_io_unavailable", "invalid_reply"}, "peer result has no witness")
        else:
            check(answer == "observed_" + witness.receipt["verdict"], "peer/witness disagreement")
        return {"case": mode, "peerResult": answer, "witness": witness.receipt,
                "actualNativeTool": mode != "ordinary", "markerPreserved": True}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("node")
    p.add_argument("lean", type=Path)
    p.add_argument("--codex-bin", type=Path, required=True)
    args = p.parse_args()
    args.lean, args.codex_bin = args.lean.resolve(), args.codex_bin.resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"])
    report = {"candidateSha": os.environ.get("CANDIDATE_SHA"), "status": "failed", "qualification": False,
              "compactQualified": False, "modelCalled": False, "productionDaemon": False, "cases": []}
    def publish():
        raw = (json.dumps(report, sort_keys=True, indent=2) + "\n").encode()
        check(len(raw) <= 65536, "bounded witness receipt exceeded")
        base.assert_no_credentials(raw, [os.environ.get("GH_TOKEN"), os.environ.get("OPENROUTER_API_KEY")])
        (evidence / "codex-peer-boundary.json").write_bytes(raw)
    try:
        check(sys.platform == "linux" and os.environ.get("GITHUB_ACTIONS") == "true", "hosted Linux required")
        check(SHA(args.codex_bin.read_bytes()) == BINARY_SHA, "pinned host differs")
        info = args.codex_bin.stat()
        pinned = (info.st_dev, info.st_ino)
        provenance = json.loads((evidence / "package-provenance.json").read_text())
        check(provenance["source"] == report["candidateSha"] and
              provenance["sha256"] == "d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5",
              "installed package differs")
        report["package"] = provenance
        manifest = base.distribution_manifest(args.lean)
        env = base.private_environment()
        for key in ("GH_TOKEN", "GITHUB_TOKEN", "OPENAI_API_KEY", "OPENROUTER_API_KEY", "LEAN_FIXTURE_KEY", "CODEX_EXEC_SERVER_URL"):
            env.pop(key, None)
        env["SHELL"] = "/bin/bash"
        with tempfile.TemporaryDirectory(prefix="lean-codex-peer-", dir=os.environ["CAPTURE_DIR"]) as tmp:
            area = Path(tmp)
            root = Path(env.get("XDG_CONFIG_HOME", str(Path.home() / ".config"))) / "hugr-lean/global"
            check(not (root / "enabled").exists(), "runner already activated")
            activated = base.execute([args.node, str(args.lean), "on"], env, area)
            check((activated.returncode, activated.stdout, activated.stderr) == (0, b"on\n", b""), "activation failed")
            report["activationCount"] = 1
            for mode in ("direct", "pipe", "redirect", "nested_direct", "ordinary"):
                work = area / mode
                work.mkdir(mode=0o700)
                report["activeCase"] = mode
                report["cases"].append(case(args.codex_bin, env, work, mode, pinned))
                publish()
        observed = {x["case"]: x["peerResult"] for x in report["cases"]}
        check(all(observed[x] != "observed_yes" for x in ("pipe", "redirect", "ordinary")),
              "unsafe false positive in host-side witness")
        report["feasibility"] = ("direct_and_nested_host_readers_observed" if
            observed["direct"] == observed["nested_direct"] == "observed_yes" else "not_established")
        check(base.distribution_manifest(args.lean) == manifest and SHA(args.codex_bin.read_bytes()) == BINARY_SHA,
              "installed package or host changed")
        report.update({"status": "observed_peer_boundary", "activeCase": None, "distributionUnchangedAfter": True})
    except Exception as error:
        report["error"] = str(error) if isinstance(error, fixture_mod.direct.ProofError) else "private peer probe failed: " + type(error).__name__
    publish()
    print(json.dumps({"status": report["status"], "feasibility": report.get("feasibility"), "cases": len(report["cases"])}))
    return 0 if report["status"] == "observed_peer_boundary" else 1


if __name__ == "__main__":
    raise SystemExit(main())
