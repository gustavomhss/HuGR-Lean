"""Exercise a separate pipe broker, not production admission or Codex compact support."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import stat
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
ARGV = ["run", "view", "46908238911", "--log", "--attempt", "1", "--repo", "jqlang/jq"]
SHA = lambda value: hashlib.sha256(value).hexdigest()
MAX = 16 * 1024 * 1024


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def run(command, env, area, timeout=180):
    return subprocess.run(command, env=env, cwd=area, stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=timeout)


def broker(node, cli, executable, args, reducer=None):
    return ["/usr/bin/ruby", "--disable=gems", str(ROOT / "scripts/gh-actions-pipe-broker.rb"),
            node, str(reducer or ROOT / "scripts/gh-actions-pipe-reducer.mjs"),
            str(cli.with_name("gh-actions.js")), executable, *args]


def recover(node, cli, result, original, env, area):
    require(result.returncode == 0 and not result.stderr, "public broker command failed")
    require(0 < len(result.stdout) <= 16*1024 and len(result.stdout) < len(original), "compact view not bounded")
    ids = re.findall(rb"\[full output: hugr-lean recall (gh-actions:[a-f0-9]{32})\]", result.stdout)
    require(len(ids) == 1, "missing or duplicate recovery receipt")
    require((f"[original: {len(original)} bytes; SHA-256 {SHA(original)}; local retention up to 7 days]\n").encode()
            in result.stdout, "original digest/length differs")
    restored = run([node, str(cli), "recall", ids[0].decode()], env, area)
    require((restored.returncode, restored.stdout, restored.stderr) == (0, original, b""), "recall bytes differ")
    directory = Path(env["HOME"]) / ".cache/hugr-lean/gh-actions"
    raw = directory / (ids[0].decode().split(":")[1] + ".json")
    require(stat.S_IMODE(directory.stat().st_mode) == 0o700 and stat.S_IMODE(raw.stat().st_mode) == 0o600 and
            directory.stat().st_uid == raw.stat().st_uid == os.getuid(), "raw permissions differ")
    return {"originalBytes": len(original), "compactBytes": len(result.stdout), "originalSHA256": SHA(original),
            "recalledSHA256": SHA(restored.stdout), "byteExactRecall": True, "ownerOnlyRaw": True}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("node")
    p.add_argument("lean", type=Path)
    args = p.parse_args()
    args.node = str(Path(shutil.which(args.node)).resolve())
    args.lean = args.lean.resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"])
    receipt = {"candidateSha": os.environ.get("CANDIDATE_SHA"), "status": "failed",
               "productionAdmission": False, "codexCompactQualified": False, "modelCalled": False,
               "scope": "explicit test-only pipe broker; separate public baseline; no native host qualification", "cases": []}

    def publish():
        raw = (json.dumps(receipt, sort_keys=True, indent=2) + "\n").encode()
        require(len(raw) <= 32768, "receipt bound exceeded")
        (evidence / "gh-pipe-broker.json").write_bytes(raw)

    try:
        require(sys.platform == "linux" and os.environ.get("GITHUB_ACTIONS") == "true", "hosted Linux required")
        provenance = json.loads((evidence / "package-provenance.json").read_text())
        require(provenance["source"] == receipt["candidateSha"] and
                provenance["sha256"] == "d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5", "package changed")
        receipt["package"] = provenance
        native = str(Path(shutil.which("gh")).resolve())
        with tempfile.TemporaryDirectory(prefix="lean-pipe-broker-", dir=os.environ["CAPTURE_DIR"]) as tmp:
            area = Path(tmp)
            home = area / "home"
            home.mkdir(mode=0o700)
            env = {k: v for k, v in os.environ.items() if k in ("PATH", "LANG", "LC_ALL", "LC_CTYPE", "GH_TOKEN", "GH_CONFIG_DIR", "GH_HOST")}
            env.update(HOME=str(home), GH_PAGER="cat", PAGER="cat", GH_PROMPT_DISABLED="1", NO_COLOR="1", TERM="dumb")
            require(run([native, "--version"], env, area).stdout.startswith(b"gh version 2.79.0"), "native version differs")
            baseline = run([native, *ARGV], env, area)
            require(baseline.returncode == 0 and not baseline.stderr and 1024*1024 < len(baseline.stdout) <= MAX, "public source outside scope")
            # Real public producer through an explicit owned broker, with exact native argv.
            result = run(broker(args.node, args.lean, native, ARGV), env, area)
            receipt["cases"].append({"case": "public_log", **recover(args.node, args.lean, result, baseline.stdout, env, area),
                                      "sameInvocationIndependentOracle": False})
            publish()

            # Owned deterministic producer for same-input/recovery and reducer
            # rejection cases. It checks the exact argv; no real gh impersonation
            # or native-host claim is inferred from this synthetic replay.
            replay_input = area / "replay-input.bin"
            replay = area / "controlled-producer"
            replay.write_text("#!/usr/bin/env python3\nimport pathlib,sys\nassert sys.argv[1:]=="
                              + repr(ARGV) + "\nsys.stdout.buffer.write(pathlib.Path("
                              + repr(str(replay_input)) + ").read_bytes())\n")
            replay.chmod(0o700)
            replay_input.write_bytes(baseline.stdout)
            got = run(broker(args.node, args.lean, str(replay), ARGV), env, area)
            receipt["cases"].append({"case": "controlled_replay", **recover(args.node, args.lean, got, baseline.stdout, env, area),
                                      "controlledSourceExact": True})
            publish()
            replay_input.write_bytes(b"\xff\xfe\x00\n")
            got = run(broker(args.node, args.lean, str(replay), ARGV), env, area)
            require((got.returncode, got.stdout, got.stderr) == (0, replay_input.read_bytes(), b""),
                    "installed reducer invalid UTF-8 fallback differs")
            receipt["cases"].append({"case": "installed_reducer_invalid_utf8", "byteExact": True})
            publish()
            replay_input.write_bytes(baseline.stdout)
            bad_home = area / "bad-home"
            bad_home.mkdir(mode=0o700)
            # A file at the intended cache root makes recovery creation fail.
            (bad_home / ".cache").write_bytes(b"owned test blocker")
            got = run(broker(args.node, args.lean, str(replay), ARGV), dict(env, HOME=str(bad_home)), area)
            require((got.returncode, got.stdout, got.stderr) == (0, baseline.stdout, b""),
                    "installed reducer storage failure fallback differs")
            receipt["cases"].append({"case": "installed_reducer_storage_failure", "byteExact": True})
            publish()

            # Controlled native fixtures are independent byte oracles. Reducer receives
            # the native argv; fault reducers intentionally produce no valid replacement.
            producer = str(Path(sys.executable).resolve())
            fail = area / "fault.mjs"
            fault_sources = {
                "empty": "for await (const _ of process.stdin) {}",
                "crash": "process.kill(process.pid, 'SIGKILL')",
                "partial": "for await (const _ of process.stdin) {} ; process.stdout.write(Buffer.from([0,0,0,9,65]))",
                "trailing": "for await (const _ of process.stdin) {} ; process.stdout.write(Buffer.from([0,0,0,1,65,66]))",
                "nonzero": "for await (const _ of process.stdin) {} ; process.stdout.write(Buffer.from([0,0,0,1,65])); process.exitCode=7",
                "stall": "for await (const _ of process.stdin) {} ; setInterval(()=>{},1000)"
            }
            payload = b"literal source\r\n" * 2048
            source = area / "payload.bin"
            source.write_bytes(payload)
            read = "import pathlib,sys;sys.stdout.buffer.write(pathlib.Path(sys.argv[1]).read_bytes())"
            for name, program in fault_sources.items():
                fail.write_text(program)
                expected = run([producer, "-c", read, str(source)], env, area)
                got = run(broker(args.node, args.lean, producer, ["-c", read, str(source)], fail), env, area, timeout=30)
                require((got.returncode, got.stdout, got.stderr) == (expected.returncode, expected.stdout, expected.stderr),
                        "fault fallback differs: " + name)
                receipt["cases"].append({"case": "reducer_" + name, "originalBytes": len(payload),
                                          "sha256": SHA(payload), "byteExact": True})
                publish()
            fail.write_text("process.exit(97)")
            controls = [
                ("nonzero", "import sys;sys.stdout.buffer.write(b'out\\r\\n');sys.stderr.buffer.write(b'err\\xff');sys.exit(23)"),
                ("stderr", "import sys;sys.stdout.buffer.write(b'out\\r\\n');sys.stderr.buffer.write(b'warning\\n')"),
                ("invalid_utf8", "import sys;sys.stdout.buffer.write(b'\\xff\\xfe\\x00\\n')"),
                ("oversize", "import sys;sys.stdout.buffer.write(b'x'*(16*1024*1024+123))"),
                ("idle", "import sys,time;sys.stdout.write('first\\n');sys.stdout.flush();time.sleep(2.3);sys.stdout.write('last\\n')"),
                ("native_signal", "import sys,os,signal;sys.stdout.write('before\\n');sys.stdout.flush();os.kill(os.getpid(),signal.SIGTERM)"),
            ]
            for name, code in controls:
                expected = run([producer, "-c", code], env, area)
                got = run(broker(args.node, args.lean, producer, ["-c", code], fail), env, area, timeout=30)
                require((got.returncode, got.stdout, got.stderr) == (expected.returncode, expected.stdout, expected.stderr),
                        "native control differs: " + name)
                receipt["cases"].append({"case": name, "stdoutBytes": len(expected.stdout), "stderrBytes": len(expected.stderr),
                                          "exitCode": expected.returncode, "stdoutSHA256": SHA(expected.stdout),
                                          "stderrSHA256": SHA(expected.stderr), "byteExact": True})
                publish()
        receipt["status"] = "observed_explicit_pipe_broker"
    except Exception as error:
        receipt["error"] = str(error) if isinstance(error, AssertionError) else "private broker proof failed: " + type(error).__name__
    publish()
    print(json.dumps({"status": receipt["status"], "cases": len(receipt["cases"])}))
    return 0 if receipt["status"] == "observed_explicit_pipe_broker" else 1


if __name__ == "__main__":
    raise SystemExit(main())
