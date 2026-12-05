"""A command owns its PTY session; no persistent shell holds its terminal open."""
import errno
import fcntl
import os
from pathlib import Path
import pty
import select
import signal
import struct
import termios
import time


def session_group_exists(owner):
    for path in Path("/proc").iterdir():
        if not path.name.isdigit():
            continue
        try:
            data = (path / "stat").read_text()
            fields = data[data.rfind(")") + 2:].split()
            if int(fields[2]) == owner and int(fields[3]) == owner:
                return True
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            pass
    return False


class SessionTerminal:
    def __init__(self, executable, args, env):
        self.output = bytearray()
        self.status = None
        self.eof = False
        self.pid, self.fd = pty.fork()
        if self.pid == 0:
            try:
                attributes = termios.tcgetattr(0)
                attributes[1] &= ~termios.OPOST
                attributes[3] &= ~termios.ECHO
                attributes[3] |= termios.NOFLSH | termios.TOSTOP
                termios.tcsetattr(0, termios.TCSANOW, attributes)
                fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", 37, 240, 0, 0))
                os.execvpe(str(executable), [str(executable), *args], env)
            except BaseException:
                os._exit(126)

    def poll(self):
        if self.status is None:
            pid, status = os.waitpid(self.pid, os.WNOHANG)
            if pid:
                self.status = os.waitstatus_to_exitcode(status)
        return self.status

    def pump(self):
        self.poll()
        if self.eof:
            time.sleep(.01)
            return
        if select.select([self.fd], [], [], .025)[0]:
            try:
                value = os.read(self.fd, 65536)
            except OSError as error:
                if error.errno != errno.EIO:
                    raise
                value = b""
            if value:
                self.output.extend(value)
            else:
                self.eof = True
        self.poll()

    def finish(self, timeout=20):
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            self.pump()
            if self.status is not None and self.eof:
                return bytes(self.output), self.status
        raise AssertionError(("session completion timed out", self.pid, self.status, self.eof, len(self.output)))

    def __enter__(self):
        return self

    def __exit__(self, *_):
        try:
            # Cleanup may only signal the new session and group created above.
            if self.status is None or session_group_exists(self.pid):
                try:
                    os.killpg(self.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
            if self.status is None:
                deadline = time.monotonic() + 3
                while self.status is None and time.monotonic() < deadline:
                    self.poll()
                    time.sleep(.01)
                assert self.status is not None, ("failed to reap killed session owner", self.pid)
        finally:
            os.close(self.fd)
