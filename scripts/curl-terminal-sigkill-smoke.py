"""Use the same native curl argv with and without Lean, then kill only its collector."""
import contextlib
import fcntl
import hashlib
import json
import os
from pathlib import Path
import pty
import select
import shlex
import shutil
import signal
import ssl
import struct
import subprocess
import sys
import tempfile
import termios
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BODY = json.dumps([{"id": i, "duplicate": "conteúdo" * 325} for i in range(110)],
                  ensure_ascii=False, separators=(",", ":")).encode()
SPLIT = len(BODY) // 2


def run(argv, env, **options):
    return subprocess.run(argv, env=env, capture_output=True, timeout=12, **options)


def processes():
    listing = subprocess.check_output(["/bin/ps", "-axo", "pid=,ppid=,stat="], text=True)
    return {int(pid): (int(parent), state) for pid, parent, state in
            (line.split() for line in listing.splitlines()) if not state.startswith("Z")}


def until(predicate, timeout=5):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        found = predicate()
        if found:
            return found
        time.sleep(0.01)
    raise AssertionError("timed out waiting for PTY proof boundary")


def children(parent):
    return [pid for pid, (ppid, _) in processes().items() if ppid == parent]


class Terminal:
    """Keep a controlling terminal alive after the foreground job is killed."""
    def __init__(self, executable, args, env):
        incoming, outgoing = os.pipe()
        done, close = os.pipe()
        self.driver, self.fd = pty.fork()
        if self.driver == 0:
            os.close(incoming)
            os.close(close)
            attrs = termios.tcgetattr(0)
            attrs[1] &= ~termios.OPOST
            attrs[3] |= termios.TOSTOP
            termios.tcsetattr(0, termios.TCSANOW, attrs)
            fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", 37, 240, 0, 0))
            signal.signal(signal.SIGTTOU, signal.SIG_IGN)
            wait, start = os.pipe()
            job = os.fork()
            if job == 0:
                signal.signal(signal.SIGTTOU, signal.SIG_DFL)
                os.setpgid(0, 0)
                os.read(wait, 1)
                os.closerange(3, os.sysconf("SC_OPEN_MAX"))
                os.execve(executable, [executable, *args], env)
            os.setpgid(job, job)
            os.tcsetpgrp(0, job)
            os.write(outgoing, f"{job}\n".encode())
            os.write(start, b"1")
            _, exit_status = os.waitpid(job, 0)
            os.tcsetpgrp(0, os.getpgrp())
            os.write(outgoing, f"{os.waitstatus_to_exitcode(exit_status)}\n".encode())
            os.close(outgoing)
            os.read(done, 1)
            os._exit(0)
        os.close(outgoing)
        os.close(done)
        self.status = os.fdopen(incoming, "rb", buffering=0)
        self.close = close
        self.job = self.event()
        self.output = bytearray()

    def event(self):
        assert select.select([self.status], [], [], 10)[0], "foreground status not received"
        return int(self.status.readline())

    def collect(self, length, exact=True):
        deadline = time.monotonic() + 6
        while len(self.output) < length and time.monotonic() < deadline:
            if select.select([self.fd], [], [], 0.05)[0]:
                self.output.extend(os.read(self.fd, 65536))
        assert len(self.output) >= length, (len(self.output), length)
        if exact:
            assert len(self.output) == length, (len(self.output), length)
        return bytes(self.output)

    def quiet(self):
        return not select.select([self.fd], [], [], 0.08)[0]

    def __enter__(self):
        return self

    def __exit__(self, *_):
        with contextlib.suppress(ProcessLookupError):
            os.killpg(self.job, signal.SIGKILL)
        os.close(self.close)
        # Close the PTY before reaping the session leader, including on an assertion.
        os.close(self.fd)
        os.waitpid(self.driver, 0)
        self.status.close()


def fixture(directory):
    cert, key = directory / "cert.pem", directory / "key.pem"
    subprocess.run(["openssl", "req", "-new", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
                    "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1",
                    "-keyout", key, "-out", cert], capture_output=True, check=True)
    gates = {path: (threading.Event(), threading.Event()) for path in ("/during", "/after")}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_GET(self):
            if self.path == "/missing":
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Length", str(len(BODY)))
            self.end_headers()
            if self.path in gates:
                sent, release = gates[self.path]
                self.wfile.write(BODY[:SPLIT])
                self.wfile.flush()
                sent.set()
                assert release.wait(10), "curl fixture was not released"
                with contextlib.suppress(BrokenPipeError, ConnectionResetError, ssl.SSLEOFError):
                    self.wfile.write(BODY[SPLIT:])
            else:
                self.wfile.write(BODY)

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(cert, key)
    server.socket = context.wrap_socket(server.socket, server_side=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, cert, gates


def prove(lean, directory):
    server, cert, gates = fixture(directory)
    home = directory / "home"
    home.mkdir()
    native = shutil.which("curl")
    assert native, "native curl required"
    env = dict(os.environ, HOME=str(home), XDG_CONFIG_HOME=str(home / "config"), SHELL="/bin/bash",
               CURL_CA_BUNDLE=str(cert), NO_PROXY="127.0.0.1", no_proxy="127.0.0.1")
    env.pop("BASH_ENV", None)
    # This fixture models an ordinary interactive terminal, not a package-manager
    # lifecycle child. npm run check/test otherwise carries those markers into
    # the test producer and correctly makes global-run decline capture.
    for key in ("npm_lifecycle_event", "npm_lifecycle_script", "npm_package_json",
                "npm_config_argv", "BERRY_BIN_FOLDER", "PROJECT_CWD"):
        env.pop(key, None)
    base = f"https://127.0.0.1:{server.server_port}"
    success, failure = [["-q", "-fsS", base + path] for path in ("/body", "/missing")]
    native_ok = run([native, *success], env)
    native_error = run([native, *failure], env)
    assert (native_ok.returncode, native_ok.stdout, native_ok.stderr) == (0, BODY, b""), native_ok.stderr
    assert native_error.returncode > 0 and b"404" in native_error.stderr
    assert run([sys.argv[1], str(lean), "on"], env).returncode == 0
    shim = run(["/bin/bash", "-lc", "command -v curl"], env, check=True).stdout.decode().strip()
    assert shim == str(home / "config/hugr-lean/global/bin/curl"), shim

    for args, original in ((success, native_ok), (failure, native_error)):
        call = "curl " + shlex.join(args)
        pipe = run(["/bin/bash", "-lc", "set -o pipefail; " + call + " | cat"], env)
        file = directory / "out"
        redirect = run(["/bin/bash", "-lc", call + " > " + shlex.quote(str(file))], env)
        assert (pipe.returncode, pipe.stdout, pipe.stderr) == (original.returncode, original.stdout, original.stderr)
        assert (redirect.returncode, file.read_bytes(), redirect.stderr) == (original.returncode, original.stdout, original.stderr)
    with Terminal(shim, failure, env) as terminal:
        assert terminal.collect(len(native_error.stderr)) == native_error.stderr
        assert terminal.event() == native_error.returncode and terminal.quiet()

    for path, (sent, release) in gates.items():
        with Terminal(shim, ["-q", "-fsS", base + path], env) as terminal:
            try:
                assert sent.wait(5), "native curl did not start the transfer"
                broker, = children(terminal.job)
                curl, = children(broker)
                assert terminal.quiet(), "expected original bytes held before the kill"
                if path == "/after":
                    os.kill(terminal.job, signal.SIGSTOP)
                    release.set()
                    until(lambda: curl not in processes())
                os.kill(terminal.job, signal.SIGKILL)
                assert terminal.event() == -signal.SIGKILL
                if path == "/during":
                    prefix = terminal.collect(65536, exact=False)
                    assert len(prefix) <= SPLIT and BODY.startswith(prefix)
                    release.set()
                assert terminal.collect(len(BODY)) == BODY
                until(lambda: broker not in processes())
                assert terminal.quiet(), "duplicate terminal bytes"
            finally:
                release.set()

    server.shutdown()
    print(json.dumps({"bytes": len(BODY), "sha256": hashlib.sha256(BODY).hexdigest(),
                      "normal_status": 0, "native_error_status": native_error.returncode,
                      "killed_collector_status": 128 + signal.SIGKILL,
                      "exact": ["kill-during-transfer", "kill-after-curl-exit", "pipe", "redirect"]}))


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="lean-curl-sigkill-") as scratch:
        prove(Path(sys.argv[2]).resolve(), Path(scratch))
