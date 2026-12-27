"""Disabling the fixture context isolation must reproduce the exact original failure."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys

file = Path("scripts/curl-terminal-sigkill-smoke.py")
original = file.read_bytes()
needle = b'    env.pop("npm_lifecycle_event", None)\n'
assert original.count(needle) == 1
pattern = "lean on compacts the same interactive curl and bypasses pipes, files, errors and unsupported calls"
command = ["node", "--import", "tsx", "--test", "--test-name-pattern", pattern, "tests/json-references.test.ts"]

def run():
    p = subprocess.run(command, capture_output=True, timeout=90, env=os.environ)
    print(p.stdout.decode(errors="replace"), end="", flush=True)
    print(p.stderr.decode(errors="replace"), end="", flush=True)
    return p

try:
    file.write_bytes(original.replace(needle, b""))
    red = run()
    combined = red.stdout + red.stderr
    assert red.returncode == 1, red.returncode
    assert b"broker, = children(terminal.job)" in combined
    assert b"ValueError: not enough values to unpack (expected 1, got 0)" in combined
    assert b"not ok" in combined and b"# fail 1" in combined
finally:
    file.write_bytes(original)
assert file.read_bytes() == original
green = run()
assert green.returncode == 0 and b"# pass 1" in green.stdout and b"# fail 0" in green.stdout
print("CURL MUTATION original lifecycle failure reproduced; exact source restored", hashlib.sha256(original).hexdigest(), flush=True)
