"""Compare sandbox-local runtime facts across official Codex commands and controls.

Uses the already qualified test-only loopback Responses fixture. This is not
a model run, an admission implementation, or a compact-output qualification.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import shlex
import shutil
import stat
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

fixture_mod = load("host_boundary", ROOT / "scripts/gh-actions-codex-host-boundary.py")
probe = load("local_namespace", ROOT / "scripts/gh_codex_local_namespace_probe.py")
base = fixture_mod.base
check, SHA, BINARY_SHA, VERSION = fixture_mod.check, fixture_mod.SHA, fixture_mod.BINARY_SHA, fixture_mod.VERSION
MARKER = probe.MARKER
FIELDS = {
    "schema", "stdoutKind", "stderrKind", "stdinKind", "stdinIsNullDevice", "stdoutStderrDistinct",
    "stdoutWriteOnly", "codexMarkerPresent", "visibleProcessCount", "visiblePinnedCodexProcessCount",
    "visibleStdoutReaderProcesses", "visiblePinnedCodexStdoutReaderProcesses", "readerInventoryComplete",
    "uninspectableProcessCount", "pid1ExeIsPinnedCodex", "pid1StdoutMatches", "pid1StderrMatches",
    "parentStdoutMatches", "parentStderrMatches", "parentExeIsPinnedCodex", "procPid1Present"}


def read_probe(path):
    info = path.lstat()
    check(stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid() and 0 < info.st_size <= 4096,
          "owned probe receipt missing or outside bounds")
    value = json.loads(path.read_bytes())
    check(set(value) == FIELDS and value["schema"] == "lean-codex-local-namespace-v1",
          "probe report shape differs")
    for key in ("stdoutKind", "stderrKind", "stdinKind"):
        check(value[key] in ("pipe", "socket", "file", "character", "other"), "unknown descriptor kind")
    for key in ("visibleProcessCount", "visiblePinnedCodexProcessCount", "visibleStdoutReaderProcesses",
                "visiblePinnedCodexStdoutReaderProcesses", "uninspectableProcessCount"):
        check(type(value[key]) is int and 0 <= value[key] <= probe.MAX_PROCESSES, "invalid inventory count")
    for key in FIELDS - {"schema", "stdoutKind", "stderrKind", "stdinKind", "visibleProcessCount",
                         "visiblePinnedCodexProcessCount", "visibleStdoutReaderProcesses",
                         "visiblePinnedCodexStdoutReaderProcesses", "uninspectableProcessCount"}:
        if key in ("pid1StdoutMatches", "pid1StderrMatches", "parentStdoutMatches", "parentStderrMatches"):
            check(value[key] is None or type(value[key]) is bool, "invalid descriptor equality")
        else:
            check(type(value[key]) is bool, "invalid probe flag")
    return value


def native_case(args, env, area, name, command, report_path, redirected=None):
    with fixture_mod.ScriptedEndpoint(command) as fixture:
        cfg = base.native_config(area)
        cfg = {key: value for key, value in cfg.items() if not key.startswith("model_providers.openrouter.")}
        cfg.update({"model_provider": "local_fixture", "model_providers.local_fixture.name": "Local fixture",
                    "model_providers.local_fixture.base_url": fixture.url,
                    "model_providers.local_fixture.env_key": "LEAN_FIXTURE_KEY",
                    "model_providers.local_fixture.wire_api": "responses",
                    "model_providers.local_fixture.requires_openai_auth": False,
                    "model_providers.local_fixture.supports_websockets": False,
                    "model_providers.local_fixture.request_max_retries": 0,
                    "model_providers.local_fixture.stream_max_retries": 0})
        argv = [str(args.codex_bin)]
        for key, value in cfg.items():
            argv += ["-c", key + "=" + json.dumps(value)]
        argv += ["exec", "--json", "--color", "never", "--sandbox", "workspace-write", "--skip-git-repo-check",
                 "--cd", str(area), "--model", fixture_mod.FIXTURE_MODEL, fixture_mod.PROMPT]
        result = subprocess.run(["/bin/bash", "-lc", shlex.join(argv)],
                                env=dict(env, LEAN_FIXTURE_KEY=fixture_mod.FIXTURE_KEY, RUST_LOG="off"),
                                cwd=area, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90)
        check(fixture.error is None and fixture.done and result.returncode == 0 and
              fixture.arrivals == len(fixture.calls) + 1 and len(fixture.calls) == len(fixture.results),
              "scripted native namespace case incomplete")
        live = base.json_lines(result.stdout)
        check(sum(row.get("type") == "thread.started" for row in live) == 1 and
              sum(row.get("type") == "turn.completed" for row in live) == 1 and
              any(row.get("type") == "item.completed" and row.get("item", {}).get("text") == "LOCAL_FIXTURE_DONE"
                  for row in live), "scripted native turn not complete")
        if redirected is not None:
            check(redirected.read_bytes() == MARKER, "redirected probe marker changed")
        else:
            # The fixed short marker proves native result delivery, with no model inference.
            check(any(x["sha256"] == SHA(MARKER) for x in fixture.results),
                  "native receiver did not receive the exact probe marker")
        return {"case": name, "local": read_probe(report_path), "nativeCalls": len(fixture.calls),
                "scriptedRequests": fixture.arrivals, "redirectByteExact": redirected is not None}


def ordinary_case(env, area, name, command, report_path):
    result = subprocess.run(["/bin/bash", "-lc", command], env=dict(env, CODEX_CI="1"),
                            cwd=area, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, timeout=30)
    check(result.returncode == 0 and result.stdout == MARKER and not result.stderr,
          "ordinary spoofed-marker control failed")
    return {"case": name, "local": read_probe(report_path), "ordinaryControl": True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    parser.add_argument("--codex-bin", required=True, type=Path)
    args = parser.parse_args()
    args.lean, args.codex_bin = args.lean.resolve(), args.codex_bin.resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"])
    report = {"candidateSha": os.environ.get("CANDIDATE_SHA"), "status": "failed", "cases": [],
              "qualification": False, "compactQualified": False, "modelCalled": False, "rawUploaded": False}
    def publish():
        raw = (json.dumps(report, indent=2, sort_keys=True) + "\n").encode()
        check(len(raw) <= 65536, "bounded namespace receipt exceeded")
        base.assert_no_credentials(raw, [os.environ.get("GH_TOKEN"), os.environ.get("OPENROUTER_API_KEY")])
        (evidence / "codex-local-namespace.json").write_bytes(raw)
    try:
        check(sys.platform == "linux" and os.environ.get("GITHUB_ACTIONS") == "true", "hosted Linux required")
        # No GitHub/LLM credentials are needed in the actual native tool probe.
        env = base.private_environment()
        for key in ("GH_TOKEN", "GITHUB_TOKEN", "OPENAI_API_KEY", "OPENROUTER_API_KEY", "LEAN_FIXTURE_KEY"):
            env.pop(key, None)
        env["SHELL"] = "/bin/bash"
        check(SHA(args.codex_bin.read_bytes()) == BINARY_SHA, "pinned Codex binary differs")
        manifest = base.distribution_manifest(args.lean)
        provenance = json.loads((evidence / "package-provenance.json").read_text())
        check(provenance["source"] == report["candidateSha"] and
              provenance["sha256"] == "d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5",
              "package provenance differs")
        report["package"] = provenance
        root = Path(env.get("XDG_CONFIG_HOME", str(Path.home() / ".config"))) / "hugr-lean/global"
        check(not (root / "enabled").exists(), "runner already activated")
        with tempfile.TemporaryDirectory(prefix="lean-codex-namespace-", dir=os.environ["CAPTURE_DIR"]) as temp:
            area = Path(temp)
            activation = base.execute([args.node, str(args.lean), "on"], env, area)
            check((activation.returncode, activation.stdout, activation.stderr) == (0, b"on\n", b""), "activation failed")
            report["activationCount"] = 1
            # Separate native turns with a local, deterministic endpoint; no edits to host configuration.
            for name in ("direct", "pipe", "redirect", "nested_direct", "nested_pipe", "ordinary_direct", "ordinary_pipe", "ordinary_namespace"):
                work = area / name
                work.mkdir(mode=0o700)
                script = work / "probe.py"
                shutil.copyfile(ROOT / "scripts/gh_codex_local_namespace_probe.py", script)
                target = work / "snapshot.json"
                command = shlex.join([sys.executable, str(script), str(target), str(args.codex_bin)])
                redirection = None
                if name in ("pipe", "nested_pipe", "ordinary_pipe"):
                    command += " | cat"
                elif name == "redirect":
                    redirection = work / "result.txt"
                    command += " > " + shlex.quote(str(redirection))
                if name.startswith("nested_"):
                    command = shlex.join(["/bin/bash", "-c", command])
                if name == "ordinary_namespace":
                    # Independent negative control, not a change to the Codex sandbox.
                    # A regular subprocess owns the actual reader outside this fresh PID
                    # namespace. PID 1 and child inherit the same output descriptors.
                    shell = command + '; rc=$?; exit "$rc"'
                    command = shlex.join(["bwrap", "--unshare-pid", "--as-pid-1",
                                          "--ro-bind", "/", "/", "--proc", "/proc",
                                          "--dev-bind", "/dev", "/dev",
                                          "--bind", str(work), str(work),
                                          "--chdir", str(work), "/bin/bash", "-c", shell])
                report["activeCase"] = name
                if name.startswith("ordinary_"):
                    result = ordinary_case(env, work, name, command, target)
                else:
                    result = native_case(args, env, work, name, command, target, redirection)
                report["cases"].append(result)
                publish()
            cases = {x["case"]: x["local"] for x in report["cases"]}
            check(cases["direct"]["stdoutKind"] == cases["pipe"]["stdoutKind"] == "pipe" and
                  cases["redirect"]["stdoutKind"] == "file", "unexpected native sink types")
            check(all(cases[name]["codexMarkerPresent"] for name in cases), "marker control not exercised")
            # Do not infer a negative reader identity when inventory was incomplete.
            report["observed"] = {
                "directVisiblePinnedHostReaders": cases["direct"]["visiblePinnedCodexStdoutReaderProcesses"],
                "directReaderInventoryComplete": cases["direct"]["readerInventoryComplete"],
                "directAndOrdinaryMarkerBothSet": True,
                "directAndNestedDirectPid1StdoutMatchEqual": cases["direct"]["pid1StdoutMatches"] == cases["nested_direct"]["pid1StdoutMatches"],
                "directAndPipePid1StdoutMatchEqual": cases["direct"]["pid1StdoutMatches"] == cases["pipe"]["pid1StdoutMatches"],
                "localFactsOnly": True, "runtimeAdmissionEstablished": False}
            direct, ordinary = cases["direct"], cases["ordinary_namespace"]
            differences = sorted(key for key in FIELDS if direct[key] != ordinary[key])
            report["observed"]["ordinaryNamespaceComparedAllFields"] = True
            report["observed"]["ordinaryNamespaceDifferingFields"] = differences
            report["observed"]["ordinaryNamespaceExactCollision"] = not differences
            # A collision proves the observed fields cannot authorize a rewrite.
            # A difference does not establish a new trusted consumer identity.
            check(base.distribution_manifest(args.lean) == manifest and SHA(args.codex_bin.read_bytes()) == BINARY_SHA,
                  "installed package or host changed")
            report.update({"status": "observed_local_namespace_facts", "distributionUnchangedAfter": True, "activeCase": None})
    except Exception as error:
        report["error"] = str(error) if isinstance(error, fixture_mod.direct.ProofError) else "private namespace probe failed: " + type(error).__name__
    publish()
    print(json.dumps({"status": report["status"], "cases": len(report["cases"])}))
    return 0 if report["status"] == "observed_local_namespace_facts" else 1


if __name__ == "__main__":
    raise SystemExit(main())
