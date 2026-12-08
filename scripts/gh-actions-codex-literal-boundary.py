"""Test whether matching writer handles can distinguish literal shell invocations.
No command is rewritten; report only bounded metadata, never argv contents.
A collision is an expected research finding, not production qualification.
"""
import argparse
import array
import fcntl
import importlib.util
import json
import os
from pathlib import Path
import select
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


old = load("old_witness", ROOT / "scripts/gh-actions-codex-peer-boundary.py")
peer = load("fd_peer", ROOT / "scripts/gh_codex_fd_peer_probe.py")
base, fixture_mod, check, SHA, BINARY_SHA = old.base, old.fixture_mod, old.check, old.SHA, old.BINARY_SHA
MAX_FDS = 8
UCRED_SIZE = struct.calcsize("3i")


def pinned_identity(fd):
    s = os.fstat(fd)
    return (s.st_dev, s.st_ino, stat.S_IFMT(s.st_mode), s.st_rdev), fcntl.fcntl(fd, fcntl.F_GETFL) & os.O_ACCMODE


def live(pidfd):
    poll = select.poll()
    poll.register(pidfd, select.POLLIN | select.POLLHUP | select.POLLERR)
    return not poll.poll(0)


def command_visibility(pid, host, literal, full):
    # Only inspect the owned test invocation's ancestry, with a hard read bound.
    # A mutable /proc cmdline match is diagnostic, never an authority.
    result = {"complete": True, "literalArgVisible": False, "fullArgVisible": False,
              "literalInShellAncestor": False, "fullInShellAncestor": False,
              "literalInBwrapAncestor": False, "fullInBwrapAncestor": False}
    identities = {}
    for name, path in (("Shell", "/bin/bash"), ("Bwrap", shutil.which("bwrap"))):
        if path:
            st = os.stat(path)
            identities[name] = (st.st_dev, st.st_ino)
    try:
        chain = old.ancestry(pid, host)
        if chain is None:
            result["complete"] = False
            return result
        for p, _, _ in chain:
            try:
                with (Path("/proc") / str(p) / "cmdline").open("rb") as f:
                    raw = f.read(65537)
                if not raw or len(raw) > 65536 or not raw.endswith(b"\0"):
                    result["complete"] = False
                    continue
                argv = raw[:-1].split(b"\0")
                a, b = literal.encode() in argv, full.encode() in argv
                result["literalArgVisible"] |= a
                result["fullArgVisible"] |= b
                exe = old.exe_identity(p)
                for name, identity in identities.items():
                    if p != pid and exe == identity:
                        result["literalIn" + name + "Ancestor"] |= a
                        result["fullIn" + name + "Ancestor"] |= b
            except (OSError, ValueError):
                result["complete"] = False
    except (OSError, ValueError):
        result["complete"] = False
    return result


def parse_ancillary(anc):
    handles, credentials, unknown = [], [], False
    for level, kind, data in anc:
        if level == socket.SOL_SOCKET and kind == socket.SCM_RIGHTS:
            a = array.array("i")
            if len(data) % a.itemsize:
                unknown = True
            a.frombytes(data[:len(data) - len(data) % a.itemsize])
            handles.extend(a)
        elif level == socket.SOL_SOCKET and kind == socket.SCM_CREDENTIALS and len(data) == UCRED_SIZE:
            credentials.append(struct.unpack("3i", data))
        else:
            unknown = True
    return handles, credentials, unknown


class FdWitness(old.Witness):
    def __init__(self, area, pinned):
        self.path = area / "fd-witness.sock"
        self.pinned = pinned
        self.host_pid = None
        self.receipt = None
        self.ready = threading.Event()
        self.server = socket.socket(socket.AF_UNIX, socket.SOCK_SEQPACKET)
        # Set before accept, so the first queued datagram receives credentials.
        self.server.setsockopt(socket.SOL_SOCKET, socket.SO_PASSCRED, 1)
        self.server.settimeout(8)
        self.server.bind(str(self.path))
        self.path.chmod(0o600)
        self.server.listen(1)
        self.thread = threading.Thread(target=self.run, daemon=True)
        self.thread.start()

    def run(self):
        handles, pidfds = [], []
        receipt = {"verdict": "unknown", "protocolValid": False, "credentialsMatch": False,
                   "peerAndHostPidfdLive": False, "receivedFdsMatchPeerStdoutStderr": False,
                   "hostReadersMatched": False, "recheckedBeforeReply": False}
        try:
            if not self.ready.wait(5):
                return
            with self.server.accept()[0] as conn:
                conn.settimeout(5)
                conn.setsockopt(socket.SOL_SOCKET, socket.SO_PASSCRED, 1)
                cred = struct.unpack("3i", conn.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, UCRED_SIZE))
                data, anc, flags, _ = conn.recvmsg(64, socket.CMSG_SPACE(MAX_FDS * array.array("i").itemsize) +
                                                    socket.CMSG_SPACE(UCRED_SIZE), socket.MSG_CMSG_CLOEXEC)
                handles, credentials, unknown = parse_ancillary(anc)
                receipt["protocolValid"] = (data == peer.REQUEST and not unknown and not
                    flags & (socket.MSG_TRUNC | socket.MSG_CTRUNC) and len(handles) == 2 and len(credentials) == 1)
                receipt["credentialsMatch"] = credentials == [cred] and cred[1] == os.getuid()
                if receipt["protocolValid"] and receipt["credentialsMatch"]:
                    pid, uid, _ = cred
                    # pidfd pins the observed process generation. No numeric caller ID is accepted.
                    for p in (pid, self.host_pid):
                        pidfds.append(os.pidfd_open(p))
                    receipt["peerAndHostPidfdLive"] = all(live(fd) for fd in pidfds)
                    first, second = [pinned_identity(fd) for fd in handles]
                    expected = [old.fd_identity(pid, fd) for fd in (1, 2)]
                    receipt["receivedFdsMatchPeerStdoutStderr"] = (
                        [first, second] == expected and first[0] != second[0] and
                        all(x[0][2] == stat.S_IFIFO and x[1] == os.O_WRONLY for x in expected))
                    if receipt["peerAndHostPidfdLive"] and receipt["receivedFdsMatchPeerStdoutStderr"]:
                        witness = old.observe(pid, uid, self.host_pid, self.pinned)
                        receipt["hostObservation"] = witness
                        receipt["commandVisibility"] = command_visibility(pid, self.host_pid, self.literal, self.full)
                        receipt["hostReadersMatched"] = witness["verdict"] == "yes"
                        if receipt["hostReadersMatched"]:
                            receipt["recheckedBeforeReply"] = (
                                all(live(fd) for fd in pidfds) and
                                [pinned_identity(fd) for fd in handles] ==
                                [old.fd_identity(pid, fd) for fd in (1, 2)] == expected and
                                old.observe(pid, uid, self.host_pid, self.pinned)["verdict"] == "yes")
                            receipt["verdict"] = "yes" if receipt["recheckedBeforeReply"] else "unknown"
                        else:
                            receipt["verdict"] = witness["verdict"]
                    else:
                        receipt["verdict"] = "no"
                else:
                    receipt["verdict"] = "no"
                # Release duplicates before replying; never keep a host pipe alive.
                for fd in handles:
                    os.close(fd)
                handles.clear()
                self.receipt = receipt
                conn.sendall(receipt["verdict"].encode())
                # Single use: close after reply; no persistent command service.
        except (OSError, ValueError, IndexError, TypeError):
            self.receipt = receipt
        finally:
            for fd in handles + pidfds:
                try:
                    os.close(fd)
                except OSError:
                    pass


def case(binary, env, workspace, mode, pinned):
    with tempfile.TemporaryDirectory(prefix="lc-fd-", dir="/tmp") as short:
        witness = FdWitness(Path(short), pinned)
        target, redirect = workspace / "reply.txt", workspace / "out.txt"
        script = workspace / "probe.py"
        shutil.copyfile(ROOT / "scripts/gh_codex_fd_peer_probe.py", script)
        mutation = mode if mode in ("alias", "substitute", "swap", "malformed", "replay") else "direct"
        command = shlex.join([sys.executable, str(script), str(witness.path), str(target), mutation])
        witness.literal = command
        if mode == "pipe":
            command += " | cat"
        elif mode == "redirect":
            command += " > " + shlex.quote(str(redirect))
        elif mode == "nested_direct":
            command = shlex.join(["/bin/bash", "-c", command])
        elif mode == "pipeline_last":
            command = "printf x | " + command
        elif mode == "explicit_stdout_dup":
            command += " 1>&1"
        elif mode == "explicit_stdin":
            command += " < /dev/null"
        elif mode == "compound":
            command += "; :"
        witness.full = command
        try:
            if mode == "ordinary":
                child = subprocess.Popen(["/bin/bash", "-lc", command], cwd=workspace,
                                         env=dict(env, CODEX_CI="1"), stdin=subprocess.DEVNULL,
                                         stdout=subprocess.PIPE, stderr=subprocess.PIPE)
                witness.register(child.pid)
                output, errors = child.communicate(timeout=20)
                check(child.returncode == 0 and output == peer.MARKER and not errors, "ordinary control failed")
            else:
                with fixture_mod.ScriptedEndpoint(command) as fixture:
                    argv = old.config_args(binary, workspace, fixture)
                    child = subprocess.Popen(["/bin/bash", "-lc", "exec " + shlex.join(argv)], cwd=workspace,
                                             env=dict(env, LEAN_FIXTURE_KEY=fixture_mod.FIXTURE_KEY, RUST_LOG="off"),
                                             stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
                    witness.register(child.pid)
                    output, errors = child.communicate(timeout=90)
                    check(child.returncode == 0 and fixture.done and fixture.error is None and
                          fixture.arrivals == len(fixture.calls) + 1 and len(fixture.calls) == len(fixture.results),
                          "native scripted turn incomplete")
                    if mode == "redirect":
                        check(redirect.read_bytes() == peer.MARKER, "redirect changed")
                    else:
                        check(any(x["sha256"] == SHA(peer.MARKER) for x in fixture.results), "native receiver marker differs")
            answer = target.read_text().strip()
        finally:
            if "child" in locals() and child.poll() is None:
                child.kill()
                child.communicate()
            witness.finish()
        check(answer in set(peer.RESULTS.values()) | {"unavailable", "invalid_reply", "replay_rejected", "replay_accepted"},
              "unknown peer result")
        if witness.receipt and answer.startswith("observed_"):
            check(answer == "observed_" + witness.receipt["verdict"], "peer/witness mismatch")
        return {"case": mode, "peerResult": answer, "witness": witness.receipt, "markerPreserved": True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    parser.add_argument("--codex-bin", type=Path, required=True)
    args = parser.parse_args()
    args.lean, args.codex_bin = args.lean.resolve(), args.codex_bin.resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"])
    report = {"candidateSha": os.environ.get("CANDIDATE_SHA"), "status": "failed",
              "qualification": False, "compactQualified": False, "modelCalled": False, "cases": []}

    def publish():
        raw = (json.dumps(report, sort_keys=True, indent=2) + "\n").encode()
        check(len(raw) <= 65536, "bounded literal report exceeded")
        base.assert_no_credentials(raw, [os.environ.get("GH_TOKEN"), os.environ.get("OPENROUTER_API_KEY")])
        (evidence / "codex-literal-boundary.json").write_bytes(raw)

    try:
        check(sys.platform == "linux" and os.environ.get("GITHUB_ACTIONS") == "true", "hosted Linux required")
        check(SHA(args.codex_bin.read_bytes()) == BINARY_SHA, "pinned Codex differs")
        info = args.codex_bin.stat()
        pinned = (info.st_dev, info.st_ino)
        provenance = json.loads((evidence / "package-provenance.json").read_text())
        check(provenance["source"] == report["candidateSha"] and
              provenance["sha256"] == "d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5", "package differs")
        report["package"] = provenance
        manifest = base.distribution_manifest(args.lean)
        env = base.private_environment()
        for key in ("GH_TOKEN", "GITHUB_TOKEN", "OPENAI_API_KEY", "OPENROUTER_API_KEY", "LEAN_FIXTURE_KEY", "CODEX_EXEC_SERVER_URL"):
            env.pop(key, None)
        env["SHELL"] = "/bin/bash"
        with tempfile.TemporaryDirectory(prefix="lean-codex-fd-", dir=os.environ["CAPTURE_DIR"]) as tmp:
            area = Path(tmp)
            root = Path(env.get("XDG_CONFIG_HOME", str(Path.home() / ".config"))) / "hugr-lean/global"
            check(not (root / "enabled").exists(), "runner already activated")
            act = base.execute([args.node, str(args.lean), "on"], env, area)
            check((act.returncode, act.stdout, act.stderr) == (0, b"on\n", b""), "activation failed")
            report["activationCount"] = 1
            for mode in ("direct", "nested_direct", "pipe", "redirect", "ordinary", "pipeline_last", "explicit_stdout_dup", "explicit_stdin", "compound"):
                work = area / mode
                work.mkdir(mode=0o700)
                report["activeCase"] = mode
                report["cases"].append(case(args.codex_bin, env, work, mode, pinned))
                publish()
        seen = {x["case"]: x["peerResult"] for x in report["cases"]}
        positives = ("direct", "nested_direct")
        negatives = ("pipe", "redirect", "ordinary")
        check(all(seen[x] == "observed_yes" for x in positives), "positive descriptor binding unavailable")
        check(all(seen[x] == "observed_no" for x in negatives), "negative descriptor control did not explicitly decline")
        ambiguous = ("pipeline_last", "explicit_stdout_dup", "explicit_stdin", "compound")
        report["nonliteralAdmittedByDescriptorWitness"] = [x for x in ambiguous if seen[x] == "observed_yes"]
        report["descriptorWitnessAloneFalsified"] = bool(report["nonliteralAdmittedByDescriptorWitness"])
        # Neither a negative nor a collision grants production authority.
        report["literalInvocationAuthorityEstablished"] = False
        check(base.distribution_manifest(args.lean) == manifest and SHA(args.codex_bin.read_bytes()) == BINARY_SHA,
              "installed package or host changed")
        report.update({"status": "observed_literal_boundary", "activeCase": None,
                       "distributionUnchangedAfter": True, "runtimeAdmissionEstablished": False})
    except Exception as error:
        report["error"] = str(error) if isinstance(error, fixture_mod.direct.ProofError) else "private fd probe failed: " + type(error).__name__
    publish()
    print(json.dumps({"status": report["status"], "cases": len(report["cases"])}))
    return 0 if report["status"] == "observed_literal_boundary" else 1


if __name__ == "__main__":
    raise SystemExit(main())
