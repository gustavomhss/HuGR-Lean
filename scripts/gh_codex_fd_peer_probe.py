"""Test-only descriptor-bound peer request. No production admission or daemon."""
import array
import os
from pathlib import Path
import socket
import sys

REQUEST = b"lean-peer-fds-v1"
MARKER = b"LEAN_PEER_BOUNDARY_DONE\n"
RESULTS = {b"yes": "observed_yes", b"no": "observed_no", b"unknown": "observed_unknown"}


def query(path, mode):
    # A real broker must retain its output handles for the whole operation.
    # Keep independent duplicates, never allow a positive decision to select
    # another descriptor later. This fixture does not rewrite any output.
    fds = [os.dup(1), os.dup(2)]
    extra = None
    try:
        if mode == "alias":
            os.close(fds[0])
            fds[0] = os.dup(fds[1])
        elif mode == "substitute":
            extra = os.open("/dev/null", os.O_WRONLY)
            os.close(fds[0])
            fds[0] = os.dup(extra)
        elif mode == "swap":
            fds.reverse()
        with socket.socket(socket.AF_UNIX, socket.SOCK_SEQPACKET) as client:
            client.settimeout(5)
            client.connect(path)
            message = REQUEST if mode != "malformed" else b"invalid"
            rights = array.array("i", fds)
            check = client.sendmsg([message], [(socket.SOL_SOCKET, socket.SCM_RIGHTS, rights)])
            if check != len(message):
                return "invalid_reply"
            reply = client.recv(32)
            if reply not in RESULTS:
                return "invalid_reply"
            if mode == "replay":
                # A single-use connection must not admit a second request.
                try:
                    client.sendmsg([message], [(socket.SOL_SOCKET, socket.SCM_RIGHTS, rights)])
                    later = client.recv(32)
                    if later == b"yes":
                        return "replay_accepted"
                except OSError:
                    pass
                return "replay_rejected" if reply == b"yes" else RESULTS[reply]
            return RESULTS[reply]
    except OSError:
        return "unavailable"
    finally:
        for fd in fds:
            os.close(fd)
        if extra is not None:
            os.close(extra)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(2)
    value = query(sys.argv[1], sys.argv[3])
    with Path(sys.argv[2]).open("xb") as output:
        output.write(value.encode() + b"\n")
    sys.stdout.buffer.write(MARKER)
    sys.stdout.flush()
