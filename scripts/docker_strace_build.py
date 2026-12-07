#!/usr/bin/env python3
"""Build an observationally instrumented, hash-pinned strace for Linux proof.

Upstream v6.19 / 1d78a4ce1bfa3754b3b99b1e4bb15790001b77cb is LGPL-2.1-or-later.
The official release archive and its copyright/licenses remain in the build
directory. Only the explicitly listed instrumentation below changes upstream.
This tool never launches a traced process or a model request.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import subprocess
import tarfile
import urllib.request

ARCHIVE_URL = "https://github.com/strace/strace/releases/download/v6.19/strace-6.19.tar.xz"
ARCHIVE_SHA = "e076c851eec0972486ec842164fdc54547f9d17abd3d1449de8b120f5d299143"
SOURCE_COMMIT = "1d78a4ce1bfa3754b3b99b1e4bb15790001b77cb"
ORIGINAL = {
    "src/strace.c": "0b8012dd676a43e0bc1f89a03dd81481f01cd19b63c9a7d3d935b27a927f16e0",
    "src/syscall.c": "955544f2b5787b4438fdaa203fd1fe1e0dd0542e64359383a45fac0ca6da18c9",
    "src/ptrace.h": "c18091559f00f83fb66e6e83a5105c8790171473e5ce8df0051df803e8be06e7",
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encoded(value):
    return (json.dumps(value, sort_keys=True, separators=(",", ":")) + "\n").encode()


def instrument(root):
    observer = Path(__file__).with_name("docker_strace_observer.c")
    material = {"upstream": SOURCE_COMMIT, "archive": ARCHIVE_SHA, "original": ORIGINAL,
                "instrumenterSha256": sha(Path(__file__).read_bytes()), "observerSha256": sha(observer.read_bytes())}
    build_id = sha(encoded(material))
    replacements = {
        "src/strace.c": [
            ('#include "secontext.h"', '#include "secontext.h"\n#include "lean_proof.c"'),
            ('\tint status;          /**< status, returned by wait4() */',
             '\tint status;          /**< status, returned by wait4() */\n\tunsigned long long lean_wait_seq;'),
            ('\t\t\ttcp->pid = pid;\n\t\t\tmaybe_load_task_comm(tcp);',
             '\t\t\ttcp->pid = pid;\n\t\t\tlean_proof_life("alloc", pid);\n\t\t\tmaybe_load_task_comm(tcp);'),
            ('\tif (tcp->pid == 0)\n\t\treturn;\n',
             '\tif (tcp->pid == 0)\n\t\treturn;\n\tlean_proof_life("drop", tcp->pid);\n'),
            ('\ttcp = execve_thread;\n\ttcp->pid = pid;',
             '\ttcp = execve_thread;\n\tlean_proof_life("drop", tcp->pid);\n\ttcp->pid = pid;\n\tlean_proof_life("alloc", pid);'),
            ('\t\twd->status = status;', '\t\twd->status = status;\n\t\twd->lean_wait_seq = lean_proof_last_wait;'),
            ('\tint status = wd ? wd->status : 0;',
             '\tint status = wd ? wd->status : 0;\n\tif (wd && current_tcp && wd->lean_wait_seq)\n\t\tlean_proof_dispatch(current_tcp, status, te, wd->lean_wait_seq);'),
            ('main(int argc, char *argv[])\n{', 'main(int argc, char *argv[])\n{\n\tlean_proof_init();'),
        ],
        "src/syscall.c": [
            ('\t\ttprints_arg_begin(tcp_sysent(tcp)->sys_name);',
             '\t\ttprints_arg_begin(tcp_sysent(tcp)->sys_name);\n\t\tlean_proof_unavailable(tcp, res);'),
        ],
        "src/ptrace.h": [
            ('#endif /* !STRACE_PTRACE_H */',
             'struct tcb;\nlong lean_proof_ptrace(unsigned int, int, void *, void *);\n'
             'void lean_proof_unavailable(struct tcb *, int);\n'
             '#if defined(IN_STRACE) && IN_STRACE\n'
             '#define ptrace(request, pid, addr, data) \\\n lean_proof_ptrace((unsigned int) (request), (int) (pid), (void *) (uintptr_t) (addr), (void *) (uintptr_t) (data))\n'
             '#endif\n'
             '#endif /* !STRACE_PTRACE_H */'),
        ],
    }
    patched = {}
    for name, items in replacements.items():
        path = root / name
        raw = path.read_bytes()
        assert sha(raw) == ORIGINAL[name], "Upstream source hash differs: " + name
        text = raw.decode()
        for old, new in items:
            assert text.count(old) == 1, "Instrumentation anchor is not unique: " + name
            text = text.replace(old, new, 1)
        path.write_text(text)
        patched[name] = sha(path.read_bytes())
    (root / "src/lean_proof.c").write_bytes(observer.read_bytes())
    (root / "src/lean_proof_build.h").write_text('#define LEAN_PROOF_BUILD_ID "' + build_id + '"\n')
    return {"schema": "hugr-lean/strace-observer-build/1", "buildId": build_id, "materials": material,
            "patchedSourceHashes": patched, "license": "LGPL-2.1-or-later upstream; MIT added observer",
            "modifications": "ptrace and wait receipts, queued-wait identities, TID generations, unavailable trace offsets; no syscall policy/tracee mutation"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--archive", type=Path)
    args = parser.parse_args()
    assert platform.system() == "Linux" and platform.machine() == "x86_64", "Observer qualification requires Linux x86_64"
    args.output.mkdir(parents=True, exist_ok=False)
    archive = args.output / "strace-6.19.tar.xz"
    if args.archive:
        raw = args.archive.read_bytes()
    else:
        with urllib.request.urlopen(ARCHIVE_URL, timeout=90) as response:
            raw = response.read(3_000_001)
    assert len(raw) == 2743524 and sha(raw) == ARCHIVE_SHA, "Official strace archive identity differs"
    archive.write_bytes(raw)
    with tarfile.open(archive) as package:
        package.extractall(args.output, filter="data")
    source = args.output / "strace-6.19"
    receipt = instrument(source)
    configure = ["./configure", "--enable-bundled=yes", "--enable-mpers=no", "--with-libdw=no", "--with-libunwind=no", "--with-libiberty=no", "--with-libselinux=no"]
    receipt["configure"] = configure
    receipt["compiler"] = subprocess.check_output(["cc", "--version"], text=True)
    with (args.output / "build.log").open("wb") as log:
        subprocess.run(configure, cwd=source, stdout=log, stderr=subprocess.STDOUT, check=True)
        subprocess.run(["make", "-j2"], cwd=source, stdout=log, stderr=subprocess.STDOUT, check=True)
    binary = source / "src/strace"
    receipt["binary"] = {"path": "strace-6.19/src/strace", "sha256": sha(binary.read_bytes()),
                         "version": subprocess.check_output([str(binary.resolve()), "--version"], text=True)}
    (args.output / "observer-build.json").write_bytes(encoded(receipt))
    print(json.dumps({"manifest": str((args.output / "observer-build.json").resolve()), "buildId": receipt["buildId"]}))


if __name__ == "__main__":
    main()
