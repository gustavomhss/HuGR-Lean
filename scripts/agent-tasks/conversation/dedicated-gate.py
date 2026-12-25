"""Owner-authorized dedicated secret auth/route/quota inspection. No generation, no state changes."""
import json,os,subprocess,sys
from pathlib import Path
REQ="docs/benchmark/conversation/dedicated-gate-request.json"
OWN={REQ,"scripts/agent-tasks/conversation/dedicated-gate.py",".github/workflows/lean-conversation-qualification-key-gate.yml"}
def git(*a):return subprocess.check_output(["git",*a],text=True,timeout=60).strip()
def check(ok,msg):
    if not ok:raise ValueError(msg)
def verify():
    r=json.loads(Path(REQ).read_text())
    check(r=={"study":"conversation-v1","mode":"dedicated-secret-auth-quota-only","head":"ae9673f26847d454b924f97c5dd4c02faf974da5","control":"5e8a79b3d201a4793b0acdc0e6b527a3acc5ce4e","checkpoint":"a8d12fcca4662a750f306127a828e40096cc4f776a066d102b375e5094bc624b","min_remaining":24},"gate identity")
    check(os.environ["GITHUB_REPOSITORY"]=="gustavomhss/HuGR-Lean" and os.environ["GITHUB_REF"]=="refs/heads/codex/lean-conversation-qualification" and os.environ["GITHUB_ACTOR"]=="gustavomhss" and os.environ["GITHUB_EVENT_NAME"]=="push" and os.environ["GITHUB_RUN_ATTEMPT"]=="1","gate invoker")
    check(git("rev-parse","HEAD")==os.environ["GITHUB_SHA"] and git("show","-s","--format=%P","HEAD")==r["head"],"gate parent")
    check(set(git("diff","--name-only",r["head"],"HEAD").splitlines())==OWN,"gate scope")
    check(git("-C","reference","rev-parse","HEAD")=="9fa34a154b4771bcae4b0a8bbd0059212778d180","transport ref drift")
    q=json.loads(Path("scripts/agent-tasks/conversation/collect-request.json").read_text())
    check(q["control"]==r["control"] and q["previous"]==r["checkpoint"],"checkpoint mismatch")
    print("DEDICATED GATE VERIFIED - READ ONLY, NO MODEL CALL")
def gate():
    import transport
    log={};status="blocked";reason=None
    try:
        w=transport.Wire()
        # Explicit guard: even accidental call to inference is forbidden.
        original=w.http
        def read_only(path,body=None,auth=False):
            if body is not None or path not in ("/api/v1/key","/api/v1/models/"+transport.MODEL+"/endpoints"):
                raise transport.Blocked("read_only_gate_no_model")
            return original(path,body,auth)
        w.http=read_only
        w.gate(24,log);status="ok"
    except transport.Blocked as e:reason=str(e)
    except (ValueError,TypeError,KeyError,ArithmeticError,IndexError) as e:reason="gate_"+type(e).__name__
    v={"study":"conversation-v1","mode":"read-only-dedicated-auth-quota","status":status,"reason":reason,
       "model_requests":0,"authenticated":bool(log.get("authenticated")),"quota":log.get("quota"),"route":log.get("route")}
    p=Path(os.environ["RUNNER_TEMP"])/"conversation-dedicated-gate";p.mkdir(exist_ok=True);(p/"gate-result.json").write_text(json.dumps(v,sort_keys=True,indent=2)+"\n")
    print("DEDICATED GATE RESULT",json.dumps(v,sort_keys=True))
    if status!="ok":raise SystemExit(2)
if __name__=="__main__":
    if sys.argv[1:]==["verify"]:verify()
    elif sys.argv[1:]==["gate"]:gate()
    else:raise ValueError("unknown gate command")
