"""Reuse #191's live controlling terminal; collect exact merged PTY bytes."""
import importlib.util
import os
from pathlib import Path
import select
import time

_spec = importlib.util.spec_from_file_location("curl_terminal_sigkill", Path(__file__).with_name("curl-terminal-sigkill-smoke.py"))
_curl = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_curl)
processes, children, until = _curl.processes, _curl.children, _curl.until


class Terminal(_curl.Terminal):
    def finish(self, timeout=25):
        deadline, status, quiet_since = time.monotonic() + timeout, None, None
        while time.monotonic() < deadline:
            read = [self.fd] + ([self.status] if status is None else [])
            ready = select.select(read, [], [], .04)[0]
            if self.fd in ready:
                self.output.extend(os.read(self.fd, 65536))
                quiet_since = None
            if self.status in ready:
                status = int(self.status.readline())
            if status is not None and self.fd not in ready:
                quiet_since = quiet_since or time.monotonic()
                if time.monotonic() - quiet_since > .12:
                    return bytes(self.output), status
        raise AssertionError(("terminal completion timed out", status, len(self.output)))


def collector_under(parent):
    """Identify the wrapper from its executable argv, not from its inherited descriptors."""
    pending = [parent]
    while pending:
        pid = pending.pop()
        try:
            command = Path(f"/proc/{pid}/cmdline").read_bytes().split(b"\0")
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            command = []
        if any(value.endswith(b"/cli/global-run.js") for value in command):
            return pid
        pending.extend(children(pid))
    return None
