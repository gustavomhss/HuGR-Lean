"""Test the released Codex's official PreToolUse input rewrite, without a model.

Uses only a fresh CI-owned CODEX_HOME and the host's documented hook trust RPC.
No trust bypass, sandbox relaxation, production hook or user config mutation.
The marker experiment deliberately does not claim GH compaction qualification.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import selectors
import shlex
import shutil
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("host_fixture", ROOT / "scripts/gh-actions-codex-host-boundary.py")
host = importlib.util.module_from_spec(spec)
spec.loader.exec_module(host)
base, check, SHA = host.base, host.check, host.SHA
VERSION = "0.174.0"
SOURCE = "2d42293d1d32079068f1e4ed8aa70fdbf146ec01"
ARCHIVE_SHA = "f724403204e9c42ce4d4f7d4a3de15b1d7aadb267cd0dd86e1f8d6e6da54aca1"
ORIGINAL = "printf 'LEAN_NATIVE_ORIGINAL\\n'"
REPLACEMENT = "printf 'LEAN_NATIVE_REWRITTEN\\n'"
ORIGINAL_BYTES = b"LEAN_NATIVE_ORIGINAL\n"
REPLACEMENT_BYTES = b"LEAN_NATIVE_REWRITTEN\n"


class AppServer:
    def __init__(self, binary, env, cwd):
        self.child = subprocess.Popen([str(binary), "app-server"], env=env, cwd=cwd,
                                      stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                      bufsize=0)
        self.buffer = b""
        self.seq = 0
        self.select = selectors.DefaultSelector()
        self.select.register(self.child.stdout, selectors.EVENT_READ)

    def send(self, obj):
        self.child.stdin.write((json.dumps(obj, separators=(",", ":")) + "\n").encode())
        self.child.stdin.flush()

    def request(self, method, params):
        self.seq += 1
        number = self.seq
        self.send({"id": number, "method": method, "params": params})
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            while b"\n" in self.buffer:
                line, self.buffer = self.buffer.split(b"\n", 1)
                value = json.loads(line)
                if value.get("id") == number:
                    check("error" not in value and "result" in value, "native app-server RPC rejected")
                    return value["result"]
            remaining = max(0, deadline - time.monotonic())
            if not self.select.select(remaining):
                break
            data = os.read(self.child.stdout.fileno(), 65536)
            check(data and len(self.buffer) + len(data) <= 4*1024*1024, "app-server response unavailable or oversized")
            self.buffer += data
        raise host.direct.ProofError("native app-server RPC timed out")

    def __enter__(self):
        self.request("initialize", {"clientInfo": {"name": "lean-owned-hook-test", "version": "1"},
                                    "capabilities": {"experimentalApi": True}})
        self.send({"method": "initialized"})
        return self

    def __exit__(self, *_):
        self.select.close()
        self.child.stdin.close()
        try:
            self.child.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self.child.terminate()
            try:
                self.child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.child.kill()
                self.child.wait()
        self.child.stdout.close()


def sole_hook(server, cwd, config, hook_command, status):
    result = server.request("hooks/list", {"cwds": [str(cwd)]})
    entries = result["data"]
    check(len(entries) == 1 and Path(entries[0]["cwd"]).resolve() == cwd.resolve(), "unexpected hook inventory scope")
    hooks = entries[0]["hooks"]
    check(len(hooks) == 1, "unexpected discovered hooks")
    h = hooks[0]
    check(h["eventName"] == "preToolUse" and h["handlerType"] == "command" and h["command"] == hook_command and
          h["matcher"] == "Bash" and h["source"] == "user" and h["enabled"] and not h["isManaged"] and
          h["trustStatus"] == status and Path(h["sourcePath"]).resolve() == config.resolve() and
          h["key"] == str(config.resolve()) + ":pre_tool_use:0:0" and
          re.fullmatch(r"sha256:[a-f0-9]{64}", h["currentHash"]), "native hook identity/trust differs")
    return h


def trust_owned_hook(binary, env, cwd, config, hook_command):
    with AppServer(binary, env, cwd) as server:
        h = sole_hook(server, cwd, config, hook_command, "untrusted")
        server.request("config/batchWrite", {"edits": [{"keyPath": "hooks.state",
            "value": {h["key"]: {"trusted_hash": h["currentHash"]}}, "mergeStrategy": "upsert"}],
            "reloadUserConfig": True})
    with AppServer(binary, env, cwd) as server:
        fresh = sole_hook(server, cwd, config, hook_command, "trusted")
        check(fresh["currentHash"] == h["currentHash"], "approved declaration changed")
    return {"approvedOnlyOwnedDeclaration": True, "nativeTrustStatusVerified": True,
            "declarationHash": h["currentHash"], "trustBypass": False}


def hook_script(log):
    return ("import hashlib,json,sys\nfrom pathlib import Path\n"
            "x=json.load(sys.stdin)\n"
            "assert x['hook_event_name']=='PreToolUse' and x['tool_name']=='Bash'\n"
            "v=x['tool_input']['command']\n"
            "chosen=v==" + repr(ORIGINAL) + "\n"
            "with Path(" + repr(str(log)) + ").open('a',encoding='utf8') as f:\n"
            " f.write(json.dumps({'commandSHA256':hashlib.sha256(v.encode()).hexdigest(),'rewrite':chosen})+'\\n')\n"
            "if chosen:\n"
            " print(json.dumps({'hookSpecificOutput':{'hookEventName':'PreToolUse','permissionDecision':'allow',"
            "'updatedInput':{'command':" + repr(REPLACEMENT) + "}}}))\n"
            "else: print('{}')\n")


def execute_case(binary, env, workspace, command):
    with host.ScriptedEndpoint(command) as fixture:
        settings = {
            "model_provider": "local_fixture", "model_providers.local_fixture.name": "Owned fixture",
            "model_providers.local_fixture.base_url": fixture.url, "model_providers.local_fixture.env_key": "LEAN_FIXTURE_KEY",
            "model_providers.local_fixture.wire_api": "responses", "model_providers.local_fixture.requires_openai_auth": False,
            "model_providers.local_fixture.supports_websockets": False,
            "model_providers.local_fixture.request_max_retries": 0, "model_providers.local_fixture.stream_max_retries": 0,
            "approval_policy": "never", "features.shell_snapshot": False,
            "analytics.enabled": False, "feedback.enabled": False,
            "otel.exporter": "none", "otel.trace_exporter": "none", "otel.metrics_exporter": "none",
            "shell_environment_policy.inherit": "none",
            "shell_environment_policy.include_only": ["PATH", "HOME", "SHELL", "LANG", "TERM"],
            "shell_environment_policy.exclude": ["LEAN_FIXTURE_KEY"],
        }
        argv = [str(binary)]
        for k, v in settings.items():
            argv += ["-c", k + "=" + json.dumps(v)]
        argv += ["exec", "--json", "--color", "never", "--sandbox", "workspace-write",
                 "--skip-git-repo-check", "--cd", str(workspace), "--model", host.FIXTURE_MODEL, host.PROMPT]
        result = subprocess.run(argv, env=dict(env, LEAN_FIXTURE_KEY=host.FIXTURE_KEY, RUST_LOG="off"), cwd=workspace,
                                stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90)
        check(result.returncode == 0 and fixture.done and fixture.error is None and
              fixture.arrivals == len(fixture.calls) + 1 and len(fixture.calls) == len(fixture.results),
              "scripted native command conversation incomplete")
        check(len(fixture.calls) == 1 and len(fixture.results) == 1, "short marker command did not complete in one call")
        live = base.json_lines(result.stdout)
        check(sum(x.get("type") == "turn.completed" for x in live) == 1 and
              any(x.get("type") == "item.completed" and x.get("item", {}).get("text") == "LOCAL_FIXTURE_DONE"
                  for x in live), "native completion missing")
        return fixture.results[0]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--codex-bin", required=True, type=Path)
    p.add_argument("--archive", required=True, type=Path)
    args = p.parse_args()
    binary = args.codex_bin.resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"])
    report = {"candidateSha": os.environ.get("CANDIDATE_SHA"), "status": "failed", "modelCalled": False,
              "productionHook": False, "compactQualified": False, "harnessVersion": VERSION,
              "harnessSource": SOURCE, "cases": []}

    def publish():
        (evidence / "codex-native-rewrite.json").write_text(json.dumps(report, sort_keys=True, indent=2) + "\n")

    try:
        check(SHA(args.archive.read_bytes()) == ARCHIVE_SHA, "official release archive differs")
        before = SHA(binary.read_bytes())
        env = {k: v for k, v in os.environ.items() if k in ("PATH", "LANG", "LC_ALL", "LC_CTYPE", "TERM", "USER", "LOGNAME", "SHELL")}
        env["SHELL"] = "/bin/bash"
        with tempfile.TemporaryDirectory(prefix="lean-native-hook-", dir=os.environ["CAPTURE_DIR"]) as tmp:
            area = Path(tmp)
            home, codex_home, workspace = area/"home", area/"codex", area/"workspace"
            for d in (home, codex_home, workspace):
                d.mkdir(mode=0o700)
            env.update(HOME=str(home), CODEX_HOME=str(codex_home))
            version = subprocess.run([str(binary), "--version"], env=env, capture_output=True, timeout=10)
            check(version.returncode == 0 and version.stdout.strip() == b"codex-cli 0.174.0", "unqualified release binary")
            report["binarySHA256"] = before
            script, log, config = area/"hook.py", area/"hook-log.jsonl", codex_home/"config.toml"
            script.write_text(hook_script(log))
            script.chmod(0o600)
            hook_command = shlex.join([sys.executable, str(script)])
            config.write_text('[features]\nhooks = true\n\n[[hooks.PreToolUse]]\nmatcher = "Bash"\n'
                '[[hooks.PreToolUse.hooks]]\ntype = "command"\ncommand = ' + json.dumps(hook_command) + '\ntimeout = 5\n')
            config.chmod(0o600)
            # Untrusted hook must not be executed.
            before_trust = execute_case(binary, env, workspace, ORIGINAL)
            check(before_trust["sha256"] == SHA(ORIGINAL_BYTES) and not log.exists(), "untrusted declaration ran")
            report["cases"].append({"case": "untrusted", "nativeOriginalExact": True})
            publish()
            report["trust"] = trust_owned_hook(binary, env, workspace, config, hook_command)
            cases = [
                ("literal", ORIGINAL, REPLACEMENT_BYTES, True),
                ("pipeline", ORIGINAL + " | cat", ORIGINAL_BYTES, False),
                ("compound", ORIGINAL + " ; :", ORIGINAL_BYTES, False),
                ("redirect", ORIGINAL + " > result.txt", b"", False),
            ]
            for name, command, expected, rewritten in cases:
                prior = log.read_bytes() if log.exists() else b""
                got = execute_case(binary, env, workspace, command)
                current = log.read_bytes()
                check(current.startswith(prior), "hook log history changed")
                records = [json.loads(x) for x in current[len(prior):].splitlines()]
                check(records == [{"commandSHA256": SHA(command.encode()), "rewrite": rewritten}],
                      "native hook did not observe exact command once")
                check(got["sha256"] == SHA(expected) and got["bytes"] == len(expected), "native receiver bytes differ")
                if name == "redirect":
                    check((workspace/"result.txt").read_bytes() == ORIGINAL_BYTES, "redirect file differs")
                report["cases"].append({"case": name, "rewritten": rewritten, "receiverByteExact": True})
                publish()
            check(SHA(binary.read_bytes()) == before, "host binary changed")
        report["status"] = "observed_official_native_hook_rewrite"
    except Exception as error:
        report["error"] = str(error) if isinstance(error, host.direct.ProofError) else "private rewrite probe failed: " + type(error).__name__
    publish()
    print(json.dumps({"status": report["status"], "cases": len(report["cases"])}))
    return 0 if report["status"] == "observed_official_native_hook_rewrite" else 1


if __name__ == "__main__":
    raise SystemExit(main())
