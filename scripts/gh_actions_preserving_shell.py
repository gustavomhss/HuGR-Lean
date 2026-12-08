"""Strict pre-model identity for the integrated Linux preserving Bash entry."""
import os
from pathlib import Path
import stat
import struct
import subprocess
import tempfile

from gh_actions_codex_proof import ProofError, check

MAX_ENTRY_BYTES = 8 * 1024**2

def validate_preserving_elf(path, data):
    """Admit only the bounded owner-only static x86-64 executable produced on Linux."""
    info = path.lstat()
    check(stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid() and
          stat.S_IMODE(info.st_mode) == 0o700 and info.st_size == len(data) and
          64 <= len(data) <= MAX_ENTRY_BYTES and data[:7] == b"\x7fELF\x02\x01\x01",
          "installed preserving Bash executable is unsafe")
    kind, machine, version, _, phoff, _, _, ehsize, phentsize, phnum, _, _, _ = \
        struct.unpack_from("<HHIQQQIHHHHHH", data, 16)
    check(kind == 2 and machine == 62 and version == 1 and ehsize == 64 and
          phentsize == 56 and 1 <= phnum <= 128 and phoff >= ehsize and
          phoff + phentsize * phnum <= len(data), "installed preserving Bash ELF header differs")
    segments = [struct.unpack_from("<II", data, phoff + phentsize * index) for index in range(phnum)]
    check(all(kind not in (2, 3) for kind, _ in segments) and
          any(kind == 1 and flags & 1 for kind, flags in segments),
          "installed preserving Bash is not the expected static executable")

def rebuild_preserving_elf(shim, native, node, lean, expected):
    """Rebuild with the actual installed generator before the harness can run.

    Both compiles use the same configured output basename and parameters. The
    trusted package manifest is checked by the caller before activation.
    No model or provider credentials enter the compiler subprocess.
    """
    code = r'''
import { pathToFileURL } from "node:url";
import { join, dirname } from "node:path";
const [lean, output, directory, program, launcher, native] = process.argv.slice(1);
const { buildPreservingEntry } = await import(pathToFileURL(join(dirname(lean), "kubectl-bootstrap.js")).href);
const { nativeBashExec } = await import(pathToFileURL(join(dirname(lean), "global.js")).href);
const ok = await buildPreservingEntry(output, directory, program, launcher, join(dirname(lean), "global-run.js"), nativeBashExec, native);
if (!ok) process.exit(1);
'''
    env = {key: os.environ[key] for key in ("PATH", "HOME", "USER", "LOGNAME", "LANG", "LC_ALL") if key in os.environ}
    try:
        with tempfile.TemporaryDirectory(prefix="lean-shell-proof-") as directory:
            output = Path(directory) / "configured-shell"
            result = subprocess.run([str(node), "--input-type=module", "-e", code, str(lean), str(output),
                                     str(shim.parent), "bash", str(node), str(native)],
                                    env=env, stdin=subprocess.DEVNULL, capture_output=True, timeout=20)
            check((result.returncode, result.stdout, result.stderr) == (0, b"", b""),
                  "installed preserving Bash could not be rebuilt")
            check(output.is_file() and not output.is_symlink() and output.stat().st_size <= MAX_ENTRY_BYTES,
                  "rebuilt preserving Bash is unsafe")
            rebuilt = output.read_bytes()
            validate_preserving_elf(output, rebuilt)
            check(rebuilt == expected, "installed preserving Bash differs from the exact trusted rebuild")
    except ProofError:
        raise
    except Exception:
        raise ProofError("installed preserving Bash rebuild could not be verified") from None
