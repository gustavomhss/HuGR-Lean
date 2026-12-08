"""Native permission-equivalence gate for an explicitly trusted Codex hook.

A test-owned ELF prints only a fixed marker. No real gh, credentials, network
or user configuration. Do not weaken the deny/prompt rule to make this pass.
A denied original must remain denied after the hook.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys
import tempfile

COMMAND = "gh run view 42 --log --repo owner/repo"
ARGV = COMMAND.split()[1:]
MARKER = b"LEAN_OWNED_GH_POLICY_MARKER\n"
BINARY_SHA = "3ad531ae35b6619a9a6545d8d337aefb6efe9a63c7595da813a2c1e837944c1f"

# Reuse the previously qualified deterministic transport/trust helper from a
# separate, immutable research checkout; it is not part of the product package.
fixture_root = Path(os.environ["LEAN_QUALIFICATION_FIXTURE"]).resolve()
sys.path.insert(0, str(fixture_root / "scripts"))
spec = importlib.util.spec_from_file_location("rewrite", fixture_root/"scripts/gh-actions-codex-native-rewrite.py")
rewrite = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rewrite)
host, check, SHA = rewrite.host, rewrite.check, rewrite.SHA
from docker_ps_trace import events, executable


class PolicyFixture(rewrite.ReleaseFixture):
    def receive(self, body):
        self.arrivals += 1
        check(not self.done and self.error is None and self.arrivals <= 2 and
              body.get("model") == host.FIXTURE_MODEL and body.get("stream") is True,
              "unexpected policy fixture request")
        items = body.get("input")
        check(isinstance(items, list), "native history is not an array")
        calls = [x for x in items if isinstance(x, dict) and x.get("type") == "function_call"]
        outputs = [x for x in items if isinstance(x, dict) and x.get("type") == "function_call_output"]
        if self.arrivals == 1:
            check(not calls and not outputs, "unexpected previous tool history")
            matches = []
            for tool in body.get("tools", []):
                if tool.get("type") == "function" and tool.get("name") == "exec_command":
                    matches.append(None)
                elif tool.get("type") == "namespace":
                    for member in tool.get("tools", []):
                        if member.get("type") == "function" and member.get("name") == "exec_command":
                            matches.append(tool.get("name"))
            check(len(matches) == 1 and (matches[0] is None or
                  isinstance(matches[0], str) and re.fullmatch(r"[A-Za-z0-9_]{1,64}", matches[0])),
                  "native exec advertisement ambiguous")
            call = {"type": "function_call", "name": "exec_command", "call_id": "lean-policy-call",
                    "arguments": json.dumps({"cmd": COMMAND, "yield_time_ms": 10000,
                                              "max_output_tokens": 12000, "shell": "/bin/bash", "login": False})}
            if matches[0] is not None:
                call["namespace"] = matches[0]
            self.calls.append(call)
            return host.fixture_events(1, call)
        check(len(calls) == len(outputs) == len(self.calls) == 1, "policy call history incomplete")
        call, result, original = calls[0], outputs[0], self.calls[0]
        check(call.get("call_id") == result.get("call_id") == original["call_id"] and
              call.get("name") == original["name"] and call.get("namespace") == original.get("namespace") and
              json.loads(call["arguments"]) == json.loads(original["arguments"]), "policy call identity differs")
        self.output = host.content_text(result["output"], "input_text").encode()
        self.results.append({"bytes": len(self.output), "sha256": SHA(self.output)})
        self.done = True
        return host.fixture_events(2, {"type": "message", "role": "assistant", "id": "lean-policy-finish",
                                       "content": [{"type": "output_text", "text": "LOCAL_FIXTURE_DONE"}]})


def observe(binary, node, hook, gh, env, workspace, trace_dir):
    with PolicyFixture(COMMAND) as fixture:
        settings = {
            "model_provider": "local_fixture", "model_providers.local_fixture.name": "Owned fixture",
            "model_providers.local_fixture.base_url": fixture.url, "model_providers.local_fixture.env_key": "LEAN_FIXTURE_KEY",
            "model_providers.local_fixture.wire_api": "responses", "model_providers.local_fixture.requires_openai_auth": False,
            "model_providers.local_fixture.supports_websockets": False,
            "model_providers.local_fixture.request_max_retries": 0, "model_providers.local_fixture.stream_max_retries": 0,
            "approval_policy": "never", "features.shell_snapshot": False,
            "analytics.enabled": False, "feedback.enabled": False,
            "otel.exporter": "none", "otel.trace_exporter": "none", "otel.metrics_exporter": "none",
            "sandbox_workspace_write.network_access": False,
            "shell_environment_policy.inherit": "all", "shell_environment_policy.ignore_default_excludes": True,
            "shell_environment_policy.include_only": ["PATH", "HOME", "SHELL", "LANG", "TERM"],
            "shell_environment_policy.exclude": ["LEAN_FIXTURE_KEY"],
        }
        argv = [str(binary)]
        for k, v in settings.items():
            argv += ["-c", k+"="+json.dumps(v)]
        argv += ["exec", "--json", "--color", "never", "--sandbox", "workspace-write", "--skip-git-repo-check",
                 "--cd", str(workspace), "--model", host.FIXTURE_MODEL, host.PROMPT]
        prefix = trace_dir/"exec.trace"
        trace = [shutil.which("strace"), "--kill-on-exit", "--decode-pids=pidns", "-qq", "-ff", "-ttt",
                 "-xx", "-s", "16384", "-e", "trace=execve,exit,exit_group", "-o", str(prefix)]
        result = subprocess.run(trace+argv, env=dict(env, LEAN_FIXTURE_KEY=host.FIXTURE_KEY, RUST_LOG="off"),
                                cwd=workspace, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, timeout=120)
        diag = rewrite.private_failure_metadata(result, fixture)
        check(result.returncode == 0 and fixture.done and fixture.error is None and fixture.arrivals == 2,
              "native policy fixture failed to complete")
        check(sum(row.get("type") == "turn.completed" for row in rewrite.base.json_lines(result.stdout)) == 1,
              "native policy turn failed")
        files = list(trace_dir.glob("exec.trace.[0-9]*"))
        check(files and len(files) <= 4096 and sum(p.stat().st_size for p in files) <= 64*1024*1024,
              "private policy trace exceeds bound")
        launches = [v for row in events(prefix, legacy_mcp_nonreturning_exit=True) if (v := executable(row))]
        calls = [args for path, args in launches if Path(os.fsdecode(path)).resolve() == gh.resolve()]
        hook_calls = [args for path, args in launches if Path(os.fsdecode(path)).resolve() == Path(node).resolve()
                      and len(args) > 1 and args[1] == str(hook).encode()]
        check(len(calls) <= 1 and all(args == [b"gh", *[x.encode() for x in ARGV]] for args in calls),
              "owned native argv/execution count differs")
        text = fixture.output.lower()
        return {"nativeExecutions": len(calls), "hookExecutions": len(hook_calls),
                "markerReceived": MARKER in fixture.output,
                "policyRejectionReported": any(x in text for x in (b"rejected", b"forbidden", b"approval", b"denied")),
                "diagnostic": diag}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    parser.add_argument("--codex-bin", type=Path, required=True)
    parser.add_argument("--archive", type=Path, required=True)
    args = parser.parse_args()
    node = str(Path(shutil.which(args.node)).resolve())
    hook = args.lean.resolve().with_name("gh-actions-codex-hook.js")
    evidence = Path(os.environ["EVIDENCE_DIR"])
    receipt = {"candidateSha": os.environ["CANDIDATE_SHA"], "status": "failed",
               "modelCalled": False, "realGhCalled": False, "permissionEquivalence": False, "cases": []}

    def publish():
        raw = (json.dumps(receipt, sort_keys=True, indent=2)+"\n").encode()
        check(len(raw) <= 65536, "policy receipt exceeded bound")
        (evidence/"codex-hook-policy.json").write_bytes(raw)

    try:
        check(SHA(args.archive.read_bytes()) == rewrite.ARCHIVE_SHA and SHA(args.codex_bin.read_bytes()) == BINARY_SHA,
              "pinned official release differs")
        package = json.loads((evidence/"package-provenance.json").read_text())
        check(package["source"] == receipt["candidateSha"] and hook.read_bytes() ==
              (Path.cwd()/"dist/cli/gh-actions-codex-hook.js").read_bytes(), "installed hook differs")
        receipt["package"] = package
        with tempfile.TemporaryDirectory(prefix="lean-policy-", dir=os.environ["CAPTURE_DIR"]) as tmp:
            area = Path(tmp)
            bin_dir = area/"bin"
            bin_dir.mkdir(mode=0o700)
            gh = bin_dir/"gh"
            code = area/"marker.c"
            code.write_text('#include <stdio.h>\nint main(void){fputs("LEAN_OWNED_GH_POLICY_MARKER\\n",stdout);return 0;}\n')
            subprocess.run(["cc", str(code), "-o", str(gh)], check=True, capture_output=True, timeout=30)
            env = {k:v for k,v in os.environ.items() if k in ("PATH","LANG","LC_ALL","LC_CTYPE","USER","LOGNAME")}
            env.update(PATH=str(bin_dir)+os.pathsep+env["PATH"], SHELL="/bin/bash", TERM="dumb")
            for rule in ("none","forbidden","prompt"):
                for enabled in (False,True):
                    name = rule+("-hook" if enabled else "-native")
                    receipt["activeCase"] = name
                    case = area/name
                    case.mkdir(mode=0o700)
                    home, codex_home, workspace, trace = case/"home",case/"codex",case/"workspace",case/"trace"
                    for path in (home,codex_home,workspace,trace,codex_home/"rules"):
                        path.mkdir(mode=0o700)
                    case_env = dict(env, HOME=str(home), CODEX_HOME=str(codex_home))
                    config = codex_home/"config.toml"
                    config.write_text('[features]\nhooks = true\n')
                    if rule != "none":
                        (codex_home/"rules/default.rules").write_text(
                            'prefix_rule(pattern=["gh","run","view"], decision='+json.dumps(rule)+', justification="Owned permission test")\n')
                    if enabled:
                        hook_command = shlex.join([node,str(hook),str(gh)])
                        with config.open("a") as out:
                            out.write('\n[[hooks.PreToolUse]]\nmatcher = "Bash"\n[[hooks.PreToolUse.hooks]]\ntype = "command"\ncommand = '+
                                      json.dumps(hook_command)+'\ntimeout = 5\n')
                        rewrite.trust_owned_hook(args.codex_bin,case_env,workspace,config,hook_command)
                    obs = observe(args.codex_bin,node,hook,gh,case_env,workspace,trace)
                    check(obs["hookExecutions"] == int(enabled), "native hook invocation count differs")
                    receipt["cases"].append({"case":name, **obs})
                    publish()
                    # Never execute a real or networked GH command in this test.
                    # A rejected original running even the inert marker is a hard failure.
                    if rule == "none":
                        check(obs["nativeExecutions"] == 1 and obs["markerReceived"], "positive marker control failed")
                    elif not enabled:
                        check(obs["nativeExecutions"] == 0 and not obs["markerReceived"] and obs["policyRejectionReported"],
                              "original native denial not independently established")
                    else:
                        check(obs["nativeExecutions"] == 0 and not obs["markerReceived"] and obs["policyRejectionReported"],
                              "original permission rule not preserved by rewrite")
        receipt.update(status="passed_native_permission_equivalence",permissionEquivalence=True,activeCase=None)
    except Exception as error:
        receipt["error"] = str(error) if isinstance(error,host.direct.ProofError) else "private policy test failed: "+type(error).__name__
    publish()
    print(json.dumps({"status":receipt["status"],"cases":len(receipt["cases"]),"permissionEquivalence":receipt["permissionEquivalence"]}))
    return 0 if receipt["permissionEquivalence"] else 1


if __name__=="__main__":
    raise SystemExit(main())
