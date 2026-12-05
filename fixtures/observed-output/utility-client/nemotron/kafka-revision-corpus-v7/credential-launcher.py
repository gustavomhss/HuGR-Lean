#!/usr/bin/env python3
"""Read the authorized key without echo; inherit it only into the native run."""
import getpass
import os
import sys

if not sys.stdin.isatty() or len(sys.argv) < 2:
    raise SystemExit("A private interactive stdin and a command are required")
credential = getpass.getpass("Temporary OpenRouter key (not echoed): ")
if not credential.startswith("sk-or-v1-") or any(c.isspace() for c in credential):
    raise SystemExit("Unexpected credential format")
native_env = os.environ.copy()
native_env["OPENROUTER_API_KEY"] = credential
del credential
os.execvpe(sys.argv[1], sys.argv[1:], native_env)
