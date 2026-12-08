"""Owned test-only peer: request a metadata-only host observation.

Never send a PID, path, descriptor, command, or credential as a request.
No shell interception or changes to the native sandbox.
"""
import errno
from pathlib import Path
import socket
import sys

REQUEST = b"lean-peer-boundary-v1\n"
MARKER = b"LEAN_PEER_BOUNDARY_DONE\n"
REPLIES = {b"yes\n": "observed_yes", b"no\n": "observed_no", b"unknown\n": "observed_unknown"}


def query(path):
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
            client.settimeout(5)
            client.connect(path)
            client.sendall(REQUEST)
            client.shutdown(socket.SHUT_WR)
            reply = client.recv(32)
            if client.recv(1) or reply not in REPLIES:
                return "invalid_reply"
            return REPLIES[reply]
    except OSError as error:
        return "connect_or_io_denied" if error.errno in (errno.EACCES, errno.EPERM, errno.ENOENT, errno.ECONNREFUSED) else "connect_or_io_unavailable"


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(2)
    value = query(sys.argv[1])
    with Path(sys.argv[2]).open("xb") as output:
        output.write(value.encode() + b"\n")
    sys.stdout.buffer.write(MARKER)
    sys.stdout.flush()
