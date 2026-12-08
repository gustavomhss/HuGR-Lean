"""Compose the official 0.174.0 native hook with the qualified pipe broker.

Test-only closed literal dispatch; no global installation or permission change.
The local scripted receiver sees the actual native tool result, not a fabricated
compact view. Public GH baseline and recall are separately verified.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import stat
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / "scripts" / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


rewrite = load("rewrite", "gh-actions-codex-native-rewrite.py")
broker = load("broker", "gh-actions-pipe-broker-proof.py")
host, check, SHA = rewrite.host, rewrite.check, rewrite.SHA
from docker_ps_trace import events, executable

COMMAND = "gh " + " ".join(broker.ARGV)
EXPECTED_SHA = "fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9"
EXPECTED_BYTES = 5079086
BINARY_SHA = "3ad531ae35b6619a9a6545d8d337aefb6efe9a63c7595da813a2c1e837944c1f"
PKG_SHA = "d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5"


class CompactFixture(rewrite.ReleaseFixture):
    def receive(self, body):
        reply = super().receive(body)
        # The actual transport is already authenticated/checked by ReleaseFixture;
        # preserve private exact result bytes for the independent receipt oracle.
        if self.done:
            outputs = [i for i in body["input"] if i.get("type") == "function_call_output"]
            check(len(outputs) == len(self.calls) == 1, "expected one ordinary native exec, no stdin or repeated command")
            result = host.tool_result(outputs[0], allow_truncation=True)
            check(result["sessionId"] is None and result["exitCode"] == 0 and not result["truncated"],
                  "native result incomplete or nonzero")
            self.output = result["output"].encode()
        return reply


def native_argv(binary, node, cli, gh, fixture, env, workspace):
    # Network access is the same explicitly selected workspace-write GH
    # qualification profile used by the earlier public harness runs, not
    # unrestricted sandbox mode or an escalation. Provider stays loopback.
    settings = {
        "model_provider": "local_fixture", "model_providers.local_fixture.name": "Owned fixture",
        "model_providers.local_fixture.base_url": fixture.url, "model_providers.local_fixture.env_key": "LEAN_FIXTURE_KEY",
        "model_providers.local_fixture.wire_api": "responses", "model_providers.local_fixture.requires_openai_auth": False,
        "model_providers.local_fixture.supports_websockets": False,
        "model_providers.local_fixture.request_max_retries": 0, "model_providers.local_fixture.stream_max_retries": 0,
        "approval_policy": "never", "features.shell_snapshot": False,
        "analytics.enabled": False, "feedback.enabled": False,
        "otel.exporter": "none", "otel.trace_exporter": "none", "otel.metrics_exporter": "none",
        "sandbox_workspace_write.network_access": True,
        "shell_environment_policy.inherit": "all",
        "shell_environment_policy.ignore_default_excludes": True,
        "shell_environment_policy.include_only": ["PATH", "HOME", "SHELL", "LANG", "TERM", "GH_TOKEN",
            "GH_PAGER", "PAGER", "GH_PROMPT_DISABLED", "NO_COLOR"],
        "shell_environment_policy.exclude": ["LEAN_FIXTURE_KEY"],
    }
    argv = [str(binary)]
    for k, v in settings.items():
        argv += ["-c", k + "=" + json.dumps(v)]
    return argv + ["exec", "--json", "--color", "never", "--sandbox", "workspace-write",
        "--skip-git-repo-check", "--cd", str(workspace), "--add-dir", str(Path(env["HOME"]) / ".cache"),
        "--model", host.FIXTURE_MODEL, host.PROMPT]


def native_case(args, env, workspace, command, trace_dir, diagnostic):
    with CompactFixture(command) as fixture:
        argv = native_argv(args.codex_bin, args.node, args.lean, args.gh, fixture, env, workspace)
        prefix = trace_dir / "exec.trace"
        # No environment, read or write payload tracing. Exactly the exec
        # lineage/argv oracle, not a same-invocation byte stream oracle.
        trace = [shutil.which("strace"), "--kill-on-exit", "--decode-pids=pidns", "-qq", "-ff", "-ttt",
                 "-xx", "-s", "16384", "-e", "trace=execve,exit,exit_group", "-o", str(prefix)]
        result = subprocess.run(trace + argv, env=dict(env, LEAN_FIXTURE_KEY=host.FIXTURE_KEY, RUST_LOG="off"),
                                cwd=workspace, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, timeout=120)
        diagnostic.update(rewrite.private_failure_metadata(result, fixture))
        check(result.returncode == 0 and fixture.done and fixture.error is None and
              fixture.arrivals == 2 and len(fixture.calls) == len(fixture.results) == 1,
              "native GH fixture did not complete exactly one ordinary call")
        live = rewrite.base.json_lines(result.stdout)
        check(sum(x.get("type") == "turn.completed" for x in live) == 1 and
              any(x.get("type") == "item.completed" and x.get("item", {}).get("text") == "LOCAL_FIXTURE_DONE"
                  for x in live), "native turn did not complete")
        files = list(prefix.parent.glob(prefix.name + ".[0-9]*"))
        check(files and len(files) <= 4096 and sum(p.stat().st_size for p in files) <= 64*1024*1024,
              "private exec trace exceeds bound")
        rows = events(prefix, legacy_mcp_nonreturning_exit=True)
        launches = []
        for row in rows:
            value = executable(row)
            if value is not None:
                launches.append(value)
        native = [(path, argv) for path, argv in launches if Path(os.fsdecode(path)).resolve() == args.gh]
        check(len(native) == 1 and native[0][1][1:] == [x.encode() for x in broker.ARGV], "native gh execution count or argv differs")
        if args.packaged_hook:
            check(native[0][1][0] == b"gh", "packaged route changed native argv0")
            hook_path = str(args.lean.with_name("gh-actions-codex-hook.js")).encode()
            reducer_path = str(args.lean.with_name("gh-actions-pipe-reducer.js")).encode()
            pipe_path = str(args.lean.with_name("gh-actions-pipe.js")).encode()
            hooks = [argv for path, argv in launches if Path(os.fsdecode(path)).resolve() == Path(args.node)
                     and len(argv) >= 2 and argv[1] == hook_path]
            check(len(hooks) == 1 and hooks[0][2:] == [str(args.configured_gh).encode()], "installed native hook invocation differs")
            brokers = [argv for path, argv in launches if Path(os.fsdecode(path)).name.startswith("ruby")
                       and reducer_path in argv and any(b"# Lean explicit GH pipe document broker." in v for v in argv)]
            pipes = [argv for path, argv in launches if Path(os.fsdecode(path)).resolve() == Path(args.node)
                     and len(argv) >= 2 and argv[1] == pipe_path]
            check(len(pipes) == len(brokers) and len(brokers) <= 1, "installed pipe entry/broker lineage differs")
            if pipes:
                check(pipes[0][2:] == [str(args.configured_gh).encode(), *[x.encode() for x in broker.ARGV]],
                      "installed pipe entry changed native arguments")
            diagnostic.update({"installedHookExecutions": len(hooks), "installedPipeEntries": len(pipes),
                               "nativeGhArgv0Exact": True})
        else:
            broker_path = str(ROOT / "scripts/gh-actions-pipe-broker.rb").encode()
            brokers = [argv for path, argv in launches if Path(os.fsdecode(path)).name.startswith("ruby")
                       and broker_path in argv]
        diagnostic.update({"nativeGhExecutions": len(native), "nativeGhArgvExact": True, "brokerExecutions": len(brokers)})
        return fixture.output, len(brokers)


def hook_program(log, replacement):
    # Exact single ASCII literal. Do not normalize or parse broader shell forms.
    return ("import hashlib,json,sys\nfrom pathlib import Path\n"
            "x=json.load(sys.stdin)\n"
            "assert x['hook_event_name']=='PreToolUse' and x['tool_name']=='Bash'\n"
            "command=x['tool_input']['command']\n"
            "selected=command==" + repr(COMMAND) + "\n"
            "with Path(" + repr(str(log)) + ").open('a',encoding='utf8') as f:\n"
            " f.write(json.dumps({'commandSHA256':hashlib.sha256(command.encode()).hexdigest(),'selected':selected})+'\\n')\n"
            "if selected:\n"
            " print(json.dumps({'hookSpecificOutput':{'hookEventName':'PreToolUse','permissionDecision':'allow',"
            "'updatedInput':{'command':" + repr(replacement) + "}}}))\n"
            "else: print('{}')\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    parser.add_argument("--codex-bin", type=Path, required=True)
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--gh", type=Path, required=True)
    parser.add_argument("--packaged-hook", action="store_true", help="Test the explicit new package-local candidate")
    args = parser.parse_args()
    args.node = str(Path(shutil.which(args.node)).resolve())
    args.lean, args.codex_bin, args.gh = args.lean.resolve(), args.codex_bin.resolve(), args.gh.resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"])
    report = {"candidateSha": os.environ["CANDIDATE_SHA"], "status": "failed", "cases": [],
              "harnessVersion": rewrite.VERSION, "modelCalled": False, "productionHook": False,
              "oldVersionQualified": False, "sameInvocationIndependentByteOracle": False,
              "nativeReceiverCompactObserved": False}

    def publish():
        raw = (json.dumps(report, sort_keys=True, indent=2) + "\n").encode()
        check(len(raw) <= 65536, "bounded composed receipt exceeded")
        rewrite.base.assert_no_credentials(raw, [os.environ.get("GH_TOKEN")])
        (evidence / "codex-gh-broker-composed.json").write_bytes(raw)

    try:
        check(sys.platform == "linux" and os.environ.get("GITHUB_ACTIONS") == "true", "hosted Linux required")
        check(SHA(args.archive.read_bytes()) == rewrite.ARCHIVE_SHA and SHA(args.codex_bin.read_bytes()) == BINARY_SHA,
              "official Codex provenance differs")
        package = json.loads((evidence / "package-provenance.json").read_text())
        check(package["source"] == report["candidateSha"], "installed package source differs")
        if args.packaged_hook:
            check(package["sha256"] != PKG_SHA, "new package candidate was not installed")
            for name in ("gh-actions-codex-hook", "gh-actions-codex-literal", "gh-actions-pipe",
                         "gh-actions-pipe-reducer", "gh-actions-pipe-broker", "gh-actions"):
                check(args.lean.with_name(name+".js").read_bytes() ==
                      (ROOT/"dist/cli"/(name+".js")).read_bytes(), "installed product module differs")
        else:
            check(package["sha256"] == PKG_SHA and package["bytes"] == 416979, "installed package provenance differs")
        report["packagedCandidate"] = args.packaged_hook
        report["package"] = package
        manifest = rewrite.base.distribution_manifest(args.lean)
        env = {k: v for k, v in os.environ.items() if k in ("PATH", "LANG", "LC_ALL", "LC_CTYPE", "USER", "LOGNAME", "GH_TOKEN")}
        env.update(SHELL="/bin/bash", GH_PAGER="cat", PAGER="cat", GH_PROMPT_DISABLED="1", NO_COLOR="1", TERM="dumb")
        check(bool(env.get("GH_TOKEN")), "public native GH credential unavailable")
        with tempfile.TemporaryDirectory(prefix="lean-composed-", dir=os.environ["CAPTURE_DIR"]) as tmp:
            area = Path(tmp)
            home, codex_home, workspace = area/"home", area/"codex", area/"workspace"
            for path in (home, codex_home, workspace, home/".cache"):
                path.mkdir(mode=0o700)
            env.update(HOME=str(home), CODEX_HOME=str(codex_home))
            # Use a private, exact pinned native gh PATH winner for both original
            # command and broker; no global shims or changes to the actual host.
            bin_dir = area/"bin"
            bin_dir.mkdir(mode=0o700)
            (bin_dir/"gh").symlink_to(args.gh)
            env["PATH"] = str(bin_dir) + os.pathsep + env["PATH"]
            check(broker.run([str(args.gh), "--version"], env, area).stdout.startswith(b"gh version 2.79.0"),
                  "native gh version differs")
            baseline = broker.run([str(args.gh), *broker.ARGV], env, area)
            check(baseline.returncode == 0 and not baseline.stderr and len(baseline.stdout) == EXPECTED_BYTES and
                  SHA(baseline.stdout) == EXPECTED_SHA, "frozen public source changed")
            report["baseline"] = {"bytes": len(baseline.stdout), "sha256": SHA(baseline.stdout)}
            script, log, config = area/"hook.py", area/"hook-log.jsonl", codex_home/"config.toml"
            if args.packaged_hook:
                args.configured_gh = bin_dir/"gh"
                hook_command = shlex.join([args.node, str(args.lean.with_name("gh-actions-codex-hook.js")), str(args.configured_gh)])
            else:
                replacement = shlex.join(broker.broker(args.node, args.lean, str(args.gh), broker.ARGV))
                script.write_text(hook_program(log, replacement))
                script.chmod(0o600)
                hook_command = shlex.join([sys.executable, str(script)])
            config.write_text('[features]\nhooks = true\n\n[[hooks.PreToolUse]]\nmatcher = "Bash"\n'
                '[[hooks.PreToolUse.hooks]]\ntype = "command"\ncommand = '+json.dumps(hook_command)+'\ntimeout = 5\n')
            config.chmod(0o600)
            report["trust"] = rewrite.trust_owned_hook(args.codex_bin, env, workspace, config, hook_command)
            cases = [
                ("literal", COMMAND, True),
                ("pipeline", COMMAND + " | sha256sum", False),
                ("redirect", COMMAND + " > result.log", False),
                ("compound", COMMAND + " | sha256sum; :", False),
            ]
            for name, command, selected in cases:
                report["activeCase"] = name
                diagnostic = {}
                report["activeDiagnostic"] = diagnostic
                trace_dir = area/name
                trace_dir.mkdir(mode=0o700)
                prior = log.read_bytes() if log.exists() else b""
                output, brokers = native_case(args, env, workspace, command, trace_dir, diagnostic)
                if not args.packaged_hook:
                    records = [json.loads(x) for x in log.read_bytes()[len(prior):].splitlines()]
                    check(records == [{"commandSHA256": SHA(command.encode()), "selected": selected}],
                          "host literal hook admission differed")
                else:
                    check(not log.exists() and diagnostic["installedHookExecutions"] == 1,
                          "installed hook not independently observed")
                check(brokers == int(selected), "broker ran on wrong command")
                if selected:
                    restored = broker.recover(args.node, args.lean,
                        subprocess.CompletedProcess([], 0, output, b""), baseline.stdout, env, area)
                    check(output.count(b"GitHub Actions") >= 1 and restored["compactBytes"] < 16384,
                          "native receiver did not get a compact document")
                    report["nativeReceiverCompactObserved"] = True
                    record = {"case": name, **restored, "actualScriptedReceiver": True}
                elif name == "redirect":
                    check(output == b"" and (workspace/"result.log").read_bytes() == baseline.stdout,
                          "native redirect differs")
                    record = {"case": name, "nativeFileByteExact": True}
                else:
                    check(output.split() == [EXPECTED_SHA.encode(), b"-"], "native pipeline bytes differ")
                    record = {"case": name, "nativePipelineDigestExact": True}
                report["cases"].append({**record, "nativeGhArgvExact": True, "brokerExecutions": brokers,
                                        "installedHookObserved": args.packaged_hook})
                publish()
            check(rewrite.base.distribution_manifest(args.lean) == manifest and SHA(args.codex_bin.read_bytes()) == BINARY_SHA,
                  "installed package or native harness changed")
        report.update(status=("observed_packaged_native_gh_broker" if args.packaged_hook else
                              "observed_native_gh_broker_composition"), activeCase=None, activeDiagnostic=None)
    except Exception as error:
        report["error"] = str(error) if isinstance(error, (host.direct.ProofError, AssertionError)) else "private composed probe failed: " + type(error).__name__
    publish()
    print(json.dumps({"status": report["status"], "cases": len(report["cases"]),
                      "nativeReceiverCompactObserved": report["nativeReceiverCompactObserved"]}))
    return 0 if report["status"] in ("observed_native_gh_broker_composition", "observed_packaged_native_gh_broker") else 1


if __name__ == "__main__":
    raise SystemExit(main())
