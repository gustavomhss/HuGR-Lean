"""Read-only causal controls around the frozen real PTY/HTTPS smoke."""
import argparse
import concurrent.futures
import contextlib
import importlib.util
import json
import os
import pathlib
import re
import shlex
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import traceback

P = pathlib.Path
KEYS = ("npm_lifecycle_event", "npm_package_json", "npm_lifecycle_script", "npm_config_argv", "BERRY_BIN_FOLDER", "PROJECT_CWD")
LIFECYCLE = {"npm_lifecycle_event": "test", "npm_package_json": "/fixture/package.json",
             "npm_lifecycle_script": "node scripts/ci-test-partition.mjs general"}
MARK = "CURL_DIAG "

def run(argv, env, cwd, timeout=90):
    return subprocess.run(argv, env=env, cwd=cwd, capture_output=True, timeout=timeout)

def module_at(path):
    spec = importlib.util.spec_from_file_location("frozen_curl_smoke", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

def process_name(pid):
    try:
        return P("/proc", str(pid), "comm").read_text().strip()
    except OSError:
        return "<gone>"

def present(env):
    return {key: key in env for key in KEYS}

def admission(cli):
    module = cli.parent / "package-script.js"
    code = "import {inPackageScript} from " + json.dumps(module.as_uri()) + "; process.stdout.write(JSON.stringify(inPackageScript(process.env)))"
    return json.loads(subprocess.check_output([shutil.which("node"), "--input-type=module", "-e", code]))

def native_passthrough(mod, cli, scratch):
    server, cert, gates = mod.fixture(scratch)
    home = scratch / "home"
    home.mkdir()
    env = dict(os.environ, HOME=str(home), XDG_CONFIG_HOME=str(home / "config"), SHELL="/bin/bash",
               CURL_CA_BUNDLE=str(cert), NO_PROXY="127.0.0.1", no_proxy="127.0.0.1")
    env.pop("BASH_ENV", None)
    assert mod.run([sys.argv[1], str(cli), "on"], env).returncode == 0
    shim = mod.run(["/bin/bash", "-lc", "command -v curl"], env, check=True).stdout.decode().strip()
    assert shim == str(home / "config/hugr-lean/global/bin/curl")
    sent, release = gates["/during"]
    try:
        with mod.Terminal(shim, ["-q", "-fsS", "https://127.0.0.1:" + str(server.server_port) + "/during"], env) as terminal:
            try:
                assert sent.wait(5)
                direct = process_name(terminal.job) == "curl"
                descendants = mod.children(terminal.job)
                prefix = terminal.collect(65536, exact=False)
                assert mod.BODY.startswith(prefix) and len(prefix) <= mod.SPLIT
                release.set()
                assert terminal.collect(len(mod.BODY)) == mod.BODY
                status = terminal.event()
                assert status == 0 and terminal.quiet()
                assert direct and not descendants
                return {"direct_native": direct, "child_count": len(descendants), "prefix_bytes": len(prefix),
                        "exact_output": True, "status": status}
            finally:
                release.set()
    finally:
        server.shutdown()

def inner(args):
    cli = P(args.cli).resolve()
    root = P(args.root).resolve()
    mod = module_at(root / "scripts/curl-terminal-sigkill-smoke.py")
    environment = present(os.environ)
    gate = admission(cli)
    calls = []
    original_children = mod.children
    def observed_children(parent):
        pids = original_children(parent)
        calls.append({"parent_name": process_name(parent), "child_count": len(pids),
                      "child_names": [process_name(pid) for pid in pids]})
        return pids
    mod.children = observed_children
    # The original proof uses argv[1] to invoke Node. No product/test file changes.
    sys.argv = [str(root / "scripts/curl-terminal-sigkill-smoke.py"), shutil.which("node"), str(cli)]
    result = {"present": environment, "in_package_script": gate}
    started = time.monotonic()
    with tempfile.TemporaryDirectory(prefix="curl-boundary-inner-") as tmp:
        try:
            if args.passthrough:
                result["passthrough"] = native_passthrough(mod, cli, P(tmp))
            else:
                mod.prove(cli, P(tmp))
            result["proof"] = "pass"
        except Exception as error:
            result["proof"] = "fail"
            result["error_type"] = type(error).__name__
            result["expected_unpack_failure"] = isinstance(error, ValueError) and str(error) == "not enough values to unpack (expected 1, got 0)"
            frames = traceback.extract_tb(error.__traceback__)
            result["proof_location"] = [{"name": p.name, "line": p.lineno} for p in frames if p.filename.endswith("curl-terminal-sigkill-smoke.py")]
    result["observed_children"] = calls
    result["elapsed_ms"] = round((time.monotonic() - started) * 1000)
    print(MARK + json.dumps(result, separators=(",", ":")), flush=True)

def main(args):
    root = P(args.root).resolve()
    cli = P(args.cli).resolve()
    assert os.readlink("/proc/self/ns/net") != os.environ["LEAN_DIAG_PARENT_NS"]
    assert sorted(name for _, name in socket.if_nameindex()) == ["lo"]
    assert not any(x.split()[1] == "00000000" for x in open("/proc/net/route").read().splitlines()[1:] if len(x.split()) > 1)
    all_results = []
    with tempfile.TemporaryDirectory(prefix="curl-lifecycle-control-") as tmp:
        env = {"PATH": os.environ["PATH"], "HOME": tmp, "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8",
               "TERM": "dumb", "CI": "1"}
        script = P(__file__).resolve()
        command = [sys.executable, str(script), "--inner", "--root", str(root), "--cli", str(cli)]
        npm_project = P(tmp) / "npm-project"
        npm_project.mkdir()
        (npm_project / "package.json").write_text(json.dumps({"name": "curl-synthetic-lifecycle", "version": "1.0.0",
                                                               "private": True, "scripts": {"test": shlex.join(command)}}))
        def case(label, variables=None, actual_npm=False, passthrough=False):
            controlled = {**env, **(variables or {})}
            cmd = [shutil.which("npm"), "--prefix", str(npm_project), "test", "--silent"] if actual_npm else [*command, *(["--passthrough"] if passthrough else [])]
            p = run(cmd, controlled, root)
            assert p.returncode == 0, (label, p.returncode, p.stderr.decode(errors="replace")[-1200:])
            lines = [x for x in p.stdout.decode().splitlines() if x.startswith(MARK)]
            assert len(lines) == 1, (label, len(lines))
            row = json.loads(lines[0][len(MARK):])
            row["case"] = label
            return row
        # Same original proof uninstrumented. No reliance on the diagnostic monkeypatch.
        for label, additions, expected_pass in (("unmodified-clean", {}, True), ("unmodified-lifecycle", LIFECYCLE, False)):
            p = run([sys.executable, str(root / "scripts/curl-terminal-sigkill-smoke.py"), shutil.which("node"), str(cli)],
                    {**env, **additions}, root)
            expected_signature = b"not enough values to unpack (expected 1, got 0)" in p.stderr and b"broker, = children(terminal.job)" in p.stderr
            all_results.append({"case": label, "unmodified_exit": p.returncode, "expected_signature": expected_signature})
            assert (p.returncode == 0) == expected_pass and (expected_signature != expected_pass)
        all_results += [case("clean"), case("synthetic-lifecycle", LIFECYCLE), case("actual-npm-lifecycle", actual_npm=True)]
        for key in LIFECYCLE:
            all_results.append(case("without-" + key, {k:v for k,v in LIFECYCLE.items() if k != key}))
        all_results.append(case("lifecycle-native-passthrough", LIFECYCLE, passthrough=True))
        # Two simultaneous real isolated HTTPS+PTY proofs: representative of the
        # suite's two-process concurrency, not a claim of identical suite load.
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            all_results.extend([f.result() for f in [pool.submit(case,"parallel-clean-1"),pool.submit(case,"parallel-clean-2")]])
            all_results.extend([f.result() for f in [pool.submit(case,"parallel-lifecycle-1",LIFECYCLE),pool.submit(case,"parallel-lifecycle-2",LIFECYCLE)]])
    P(args.out).write_text(json.dumps({"rows":all_results}, indent=2, sort_keys=True)+"\n")
    print("CURL CAUSAL " + json.dumps({"rows":all_results}, separators=(",", ":")),flush=True)
    for row in all_results[2:]:
        bad = row["case"] in ("synthetic-lifecycle", "actual-npm-lifecycle", "parallel-lifecycle-1", "parallel-lifecycle-2")
        if row["case"] == "lifecycle-native-passthrough":
            assert row["in_package_script"] and row["proof"] == "pass" and row["passthrough"]["exact_output"]
        elif bad:
            assert row["in_package_script"] and row["proof"] == "fail" and row["expected_unpack_failure"], row
            assert row["observed_children"][-1] == {"parent_name":"curl", "child_count":0, "child_names":[]}, row
        else:
            assert not row["in_package_script"] and row["proof"] == "pass", row
            assert len(row["observed_children"]) == 4 and all(x["child_count"]==1 for x in row["observed_children"]), row
            assert all(x["child_names"] == ["ruby"] for x in row["observed_children"][::2]), row
            assert all(x["child_names"] == ["curl"] for x in row["observed_children"][1::2]), row

if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    parser.add_argument("--cli", required=True)
    parser.add_argument("--out")
    parser.add_argument("--inner", action="store_true")
    parser.add_argument("--passthrough",action="store_true")
    args=parser.parse_args()
    inner(args) if args.inner else main(args)
