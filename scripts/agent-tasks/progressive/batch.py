"""Fixed batch entry points. Model tools only run in a secret-free worker."""
import json
import os
from pathlib import Path
import subprocess
import sys
from ledger import MANIFEST,digest,read,write,slots,slot_id

STATE=Path(os.environ["RUNNER_TEMP"])/"progressive-state"
PACK=STATE/"fixed"/"pack"
def emit(v):
    print(json.dumps(v,ensure_ascii=False,allow_nan=False,separators=(",",":")),flush=True)
def getrow():
    plan=read(STATE/"plan.json");req=plan["request"]
    rows=slots(PACK);row=next(x for x in rows if slot_id(x)==req["slot"])
    return req,row
def result_record(result):
    start=read(STATE/"start.json")
    if result["slot"]!=start["slot"] or result["mode"]!=start["mode"]:raise ValueError("wrong start")
    result["start_digest"]=digest(start);result["run"]=start["run"];result["driver"]=start["driver"]
    write(STATE/"outcome.json",result)
def diagnostics():
    from transport import Wire,Blocked
    log={"kind":"unscored","status":"blocked","authenticated":False,"tool_exchange_verified":False,"diagnostic_calls":[]}
    try:
        w=Wire();w.gate(12,log);w.diagnostic(log);log["status"]="ok"
    except Blocked as e:log["reason"]=str(e)
    except (ValueError,KeyError,TypeError,IndexError,ArithmeticError) as e:log["reason"]="invalid_metadata_"+type(e).__name__
    write(STATE/"diagnostic.json",log)
    print("UNSCORED diagnostic:",log["status"],log.get("reason",""),"generations",len(log["diagnostic_calls"]))
    return log["status"]=="ok"
def fake():
    from offline import scripted
    req,row=getrow();assert req["mode"]=="fake"
    result=scripted(PACK,row);result_record(result)
    return result["status"]=="complete"
def worker():
    # Only this process has model tools. It receives no API/GitHub tokens.
    from controller import trial
    req,row=getrow()
    if any(os.environ.get(k) for k in ("OPENROUTER_API_KEY","GITHUB_TOKEN","GH_TOKEN","ACTIONS_RUNTIME_TOKEN")):
        raise RuntimeError("unexpected worker credential")
    if req["mode"]!="scored":raise RuntimeError("wrong worker mode")
    def provider(req):
        emit({"op":"generation","payload":req})
        return json.loads(sys.stdin.readline())
    result=trial(PACK,row,provider,"scored");result_record(result)
    emit({"op":"finish","status":result["status"]})
def scored():
    from transport import Wire,Blocked
    key=Wire() # immediately removes secret from process environment
    # Only the trusted parent owns the key. Every child, including the first
    # Python worker, receives an explicit allowlist; model outputs never select executable or destination.
    if read(STATE/"diagnostic.json").get("status")!="ok":raise RuntimeError("diagnostic missing")
    req,row=getrow()
    if req["mode"]!="scored":raise RuntimeError("wrong transport mode")
    env={k:os.environ[k] for k in ("PATH","HOME","LANG","RUNNER_TEMP","RTK","LEAN","STUDY_MANIFEST_SHA256") if k in os.environ}
    count=0;status="harness_fault"
    with subprocess.Popen([sys.executable,"-B",str(Path(__file__).resolve()),"worker"],env=env,
                          stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding="utf-8") as child:
        for line in child.stdout:
            msg=json.loads(line)
            if msg.get("op")=="finish":status=msg["status"];break
            if msg.get("op")!="generation" or count>=10:
                child.kill();raise RuntimeError("invalid worker protocol")
            count+=1
            payload=msg["payload"]
            if set(payload)!={"tools","messages"}:child.kill();raise RuntimeError("invalid transport fields")
            packet=key.generate(payload)
            child.stdin.write(json.dumps(packet,ensure_ascii=False)+"\n");child.stdin.flush()
        child.stdin.close()
        if child.wait(timeout=60)!=0:raise RuntimeError("worker stopped")
    print("Scored assignment",req["slot"],"status",status,"requests",count)
    return status not in ("harness_fault","provider_interrupted")
if __name__=="__main__":
    mode=sys.argv[1]
    if mode=="diagnostic":sys.exit(0 if diagnostics() else 2)
    elif mode=="worker":worker()
    elif mode=="scored":sys.exit(0 if scored() else 2)
    elif mode=="fake":sys.exit(0 if fake() else 2)
    else:raise ValueError("unknown batch mode")
