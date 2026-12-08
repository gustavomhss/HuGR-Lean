"""Official 0.174.0 rewrite correlation challenge. No model or production admission.

Never uses a shared pending lease as authority. Distinct call IDs are native
dispatch identities, not authorization tokens for an unrelated shim.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("rewrite", ROOT / "scripts/gh-actions-codex-native-rewrite.py")
rewrite = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rewrite)
host, base, check, SHA = rewrite.host, rewrite.base, rewrite.check, rewrite.SHA
private_failure_metadata = rewrite.private_failure_metadata
COMMAND = "printf 'LEAN_PAIR_ORIGINAL\\n'"
IDS = ["lean-pair-call-1", "lean-pair-call-2"]

class PairFixture(rewrite.ReleaseFixture):
    def receive(self, body):
        check(not self.done and self.error is None, "pair fixture after completion")
        self.arrivals += 1
        check(self.arrivals <= 2 and body.get("model") == host.FIXTURE_MODEL and body.get("stream") is True,
              "unexpected pair fixture request")
        items = body.get("input")
        check(isinstance(items, list), "pair input is not array")
        calls = [i for i in items if i.get("type") == "function_call"]
        outputs = [i for i in items if i.get("type") == "function_call_output"]
        if self.arrivals == 1:
            check(not calls and not outputs, "unexpected prior tool calls")
            matches = []
            for tool in body.get("tools", []):
                if tool.get("type") == "function" and tool.get("name") == "exec_command":
                    matches.append(None)
                elif tool.get("type") == "namespace":
                    for member in tool.get("tools", []):
                        if member.get("type") == "function" and member.get("name") == "exec_command":
                            matches.append(tool.get("name"))
            check(len(matches) == 1, "native exec advertisement ambiguous")
            ns = matches[0]
            check(ns is None or isinstance(ns, str) and re.fullmatch(r"[A-Za-z0-9_]{1,64}", ns), "invalid namespace")
            for cid in IDS:
                item = {"type": "function_call", "name": "exec_command", "call_id": cid,
                        "arguments": json.dumps({"cmd": self.command, "yield_time_ms": 10000, "max_output_tokens": 12000})}
                if ns is not None:
                    item["namespace"] = ns
                self.calls.append(item)
            events = host.fixture_events(1, self.calls[0])
            events.insert(2, {"type": "response.output_item.done", "item": self.calls[1]})
            return events
        check(len(calls) == len(outputs) == 2 and {i.get("call_id") for i in calls} == set(IDS)
              and {i.get("call_id") for i in outputs} == set(IDS), "pair call IDs missing or ambiguous")
        for expected in self.calls:
            cid = expected["call_id"]
            call = next(i for i in calls if i["call_id"] == cid)
            check(call.get("name") == expected["name"] and call.get("namespace") == expected.get("namespace")
                  and json.loads(call["arguments"]) == json.loads(expected["arguments"]), "pair native history differs")
            output = next(i for i in outputs if i["call_id"] == cid)
            result = host.tool_result(output, allow_truncation=True)
            check(result["sessionId"] is None and result["exitCode"] == 0 and not result["truncated"],
                  "pair must finish directly without truncation or stdin")
            raw = result["output"].encode()
            self.results.append({"callId": cid, "sha256": SHA(raw), "bytes": len(raw)})
        self.done = True
        return host.fixture_events(2, {"type": "message", "role": "assistant",
            "id": "lean-local-finished", "content": [{"type": "output_text", "text": "LOCAL_FIXTURE_DONE"}]})

def execute_pair(binary, env, workspace, command, diagnostic):
    with PairFixture(command) as fixture:
        settings = {
            "model_provider": "local_fixture", "model_providers.local_fixture.name": "Owned fixture",
            "model_providers.local_fixture.base_url": fixture.url, "model_providers.local_fixture.env_key": "LEAN_FIXTURE_KEY",
            "model_providers.local_fixture.wire_api": "responses", "model_providers.local_fixture.requires_openai_auth": False,
            "model_providers.local_fixture.supports_websockets": False,
            "model_providers.local_fixture.request_max_retries": 0, "model_providers.local_fixture.stream_max_retries": 0,
            "approval_policy": "never", "features.shell_snapshot": False,
            "analytics.enabled": False, "feedback.enabled": False,
            "otel.exporter": "none", "otel.trace_exporter": "none", "otel.metrics_exporter": "none",
            "shell_environment_policy.inherit": "all",
            "shell_environment_policy.ignore_default_excludes": True,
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
        diagnostic.update(private_failure_metadata(result, fixture))
        check(result.returncode == 0 and fixture.done and fixture.error is None and
              fixture.arrivals == 2 and len(fixture.calls) == len(fixture.results),
              "scripted native command conversation incomplete")
        check(len(fixture.calls) == 2 and len(fixture.results) == 2, "pair did not complete in two independent direct calls")
        live = base.json_lines(result.stdout)
        check(sum(x.get("type") == "turn.completed" for x in live) == 1 and
              any(x.get("type") == "item.completed" and x.get("item", {}).get("text") == "LOCAL_FIXTURE_DONE"
                  for x in live), "native completion missing")
        return fixture.results



def hook_program(log, mode_file):
    return '''import json, os, sys, time
from pathlib import Path
x=json.load(sys.stdin)
assert x["hook_event_name"]=="PreToolUse" and x["tool_name"]=="Bash"
cid=x["tool_use_id"]
assert cid in ("lean-pair-call-1","lean-pair-call-2")
assert x["tool_input"]["command"]==''' + repr(COMMAND) + '''
assert x["session_id"] and x["turn_id"]
mode=Path(''' + repr(str(mode_file)) + ''').read_text()
def record(phase):
    row={"phase":phase,"id":cid,"session":x["session_id"],"turn":x["turn_id"],"mode":mode,"ns":time.monotonic_ns()}
    fd=os.open(''' + repr(str(log)) + ''',os.O_WRONLY|os.O_APPEND|os.O_CREAT,0o600)
    try:
        raw=(json.dumps(row)+"\\n").encode()
        assert os.write(fd,raw)==len(raw)
    finally:
        os.close(fd)
record("start")
time.sleep(0.65)
if cid.endswith("-2") and mode=="timeout":
    time.sleep(10)
record("finish")
if cid.endswith("-2") and mode=="crash":
    sys.exit(7)
if cid.endswith("-2") and mode=="malformed":
    print("{invalid")
    sys.exit(0)
marker="LEAN_PAIR_REWRITTEN_"+cid[-1]+"\\\\n"
print(json.dumps({"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"command":"printf '"+marker+"'"}}}))
'''

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--codex-bin", required=True, type=Path)
    p.add_argument("--archive", required=True, type=Path)
    args=p.parse_args()
    evidence=Path(os.environ["EVIDENCE_DIR"])
    report={"candidateSha":os.environ["CANDIDATE_SHA"],"status":"failed","harnessVersion":rewrite.VERSION,
            "modelCalled":False,"productionAdmission":False,"oldVersionLeaseQualified":False,"cases":[]}
    def publish():
        raw=(json.dumps(report,sort_keys=True,indent=2)+"\n").encode()
        check(len(raw)<=65536,"bounded pair receipt exceeded")
        (evidence/"codex-hook-correlation.json").write_bytes(raw)
    try:
        binary=args.codex_bin.resolve()
        check(SHA(args.archive.read_bytes())==rewrite.ARCHIVE_SHA,"official archive differs")
        digest=SHA(binary.read_bytes())
        check(digest=="3ad531ae35b6619a9a6545d8d337aefb6efe9a63c7595da813a2c1e837944c1f","official binary differs")
        env={k:v for k,v in os.environ.items() if k in ("PATH","LANG","LC_ALL","LC_CTYPE","TERM","USER","LOGNAME","SHELL")}
        env["SHELL"]="/bin/bash"
        with tempfile.TemporaryDirectory(prefix="lean-hook-correlation-",dir=os.environ["CAPTURE_DIR"]) as tmp:
            area=Path(tmp)
            home, codex_home, workspace=area/"home",area/"codex",area/"workspace"
            for d in (home,codex_home,workspace): d.mkdir(mode=0o700)
            env.update(HOME=str(home),CODEX_HOME=str(codex_home))
            script, log, mode_file, config=area/"hook.py",area/"hook-log.jsonl",area/"mode",codex_home/"config.toml"
            script.write_text(hook_program(log,mode_file))
            script.chmod(0o600)
            hook_command=shlex.join([sys.executable,str(script)])
            config.write_text('[features]\nhooks = true\n\n[[hooks.PreToolUse]]\nmatcher = "Bash"\n'
                '[[hooks.PreToolUse.hooks]]\ntype = "command"\ncommand = '+json.dumps(hook_command)+'\ntimeout = 5\n')
            config.chmod(0o600)
            report["trust"]=rewrite.trust_owned_hook(binary,env,workspace,config,hook_command)
            for mode in ("both","crash","malformed","timeout"):
                report["activeCase"]=mode
                diagnostic={}
                report["activeDiagnostic"]=diagnostic
                mode_file.write_text(mode)
                log.unlink(missing_ok=True)
                results=execute_pair(binary,env,workspace,COMMAND,diagnostic)
                records=[json.loads(line) for line in log.read_text().splitlines()]
                starts={x["id"]:x for x in records if x["phase"]=="start"}
                ends={x["id"]:x for x in records if x["phase"]=="finish"}
                check(len(records)==(3 if mode=="timeout" else 4) and set(starts)==set(IDS)
                      and set(ends)==({IDS[0]} if mode=="timeout" else set(IDS)), "hook execution count differs")
                check(len({x["session"] for x in records})==len({x["turn"] for x in records})==1
                      and all(x["mode"]==mode for x in records),"hook call/turn/session correlation differs")
                overlap=max(x["ns"] for x in starts.values())<min(x["ns"] for x in ends.values())
                for row in results:
                    suffix=row["callId"][-1]
                    expected=("LEAN_PAIR_ORIGINAL\n" if suffix=="2" and mode!="both" else "LEAN_PAIR_REWRITTEN_"+suffix+"\n").encode()
                    check(row["sha256"]==SHA(expected) and row["bytes"]==len(expected),"rewrite or native fallback crossed call identity")
                report["cases"].append({"case":mode,"twoDistinctCallIds":True,"sameSessionTurn":True,
                    "overlappingHookExecutions":overlap,"receiverBytesExact":True,"results":results})
                publish()
            check(SHA(binary.read_bytes())==digest,"host binary changed")
        report.update(status="observed_hook_call_correlation",activeCase=None,activeDiagnostic=None,
                      allCasesOverlapped=all(x["overlappingHookExecutions"] for x in report["cases"]))
    except Exception as error:
        report["error"]=str(error) if isinstance(error,host.direct.ProofError) else "private pair probe failed: "+type(error).__name__
    publish()
    print(json.dumps({"status":report["status"],"cases":len(report["cases"]),"allCasesOverlapped":report.get("allCasesOverlapped")}))
    return 0 if report["status"]=="observed_hook_call_correlation" else 1

if __name__=="__main__":
    raise SystemExit(main())
