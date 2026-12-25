"""Secretless qualification only. Scripted decisions are not model evidence."""
from pathlib import Path
import argparse
import json
import os
import tempfile
import time

from adapters import Session, chunk, CAP
from controller import trial, frozen
from ledger import (STUDY,MANIFEST,SOURCE,digest,slots,slot_id,reconstruct,
                    start,write)

def tool(name, **args): return (name,args)

def script(task):
    name,jobs,phases=task; job=jobs[0]
    read=lambda j:tool("read_lines",job=j,start=1,end=100000)
    find=lambda j,q:tool("search",job=j,query=q)
    openj=lambda j:tool("open_job",job=j)
    if name=="regression":
        ops=[[read(job)],[],[openj(jobs[1]),read(jobs[1])]]
    elif name=="cluster":
        ops=[[find(job,"# fail")],[find(job,"error:")]]
    elif name=="cascade":
        ops=[[find(job,"# fail"),find(job,"not ok 1 -")],[find(job,"error:")]]
    elif name=="large":
        ops=[[find(job,"# pass"),find(job,"# fail")],[find(job,"legacy bookmarks")]]
    elif name=="slowest":
        ops=[[read(job),openj(jobs[1]),read(jobs[1])],[]]
    elif name=="audit":
        ops=[[read(job)],[openj(jobs[1]),find(jobs[1],"HUGR_GO_SKIP_SENTINEL"),find(jobs[1],"TestNativeUnicodeSkipReason")]]
    else:
        ops=[[read(job)]]+[[] for _ in phases[1:]]
    return [x for queries,(_,answer) in zip(ops,phases) for x in [*queries,tool("answer",value=answer)]]

class Fake:
    def __init__(self,ops): self.ops=iter(ops);self.count=0
    def __call__(self,request):
        self.count+=1; name,args=next(self.ops)
        msg={"role":"assistant","content":None,"tool_calls":[
            {"id":"script-"+str(self.count),"type":"function","function":{"name":name,"arguments":json.dumps(args)}}]}
        return {"message":msg,"receipt":{"model":"scripted-no-inference","provider":"local-fake",
                    "usage":None,"response_hash":digest(msg),"provider_ms":0,"pacing_ms":0}}

def scripted(pack,row):
    task=next(t for t in frozen.TASKS+[frozen.STRESS] if t[0]==row["task"])
    return trial(pack,row,Fake(script(task)),mode="fake")

def ledger_test(rows):
    prev=reconstruct(rows,[],[],"fake")
    request={"study":STUDY,"manifest":MANIFEST,"driver":SOURCE,"mode":"fake",
             "slot":prev["next"],"previous":prev["checkpoint"],"nonce":"1"*16}
    rec=start(rows,prev,request,1,1,"fake")
    orphan=reconstruct(rows,[rec],[],"fake")
    assert orphan["next"]==slot_id(rows[1]) and orphan["ledger"][0]["status"]=="interrupted"
    def rejected(fn):
        try: fn()
        except ValueError: return True
        return False
    assert rejected(lambda:start(rows,orphan,request,2,1,"fake"))
    assert rejected(lambda:reconstruct(rows,[rec,rec],[],"fake"))
    assert rejected(lambda:start(rows,prev,request,1,2,"fake"))
    req2=dict(request,slot=orphan["next"],previous=orphan["checkpoint"],nonce="2"*16)
    rec2=start(rows,orphan,req2,2,1,"fake")
    done={"slot":rec2["slot"],"start_digest":digest(rec2),"status":"complete"}
    state=reconstruct(rows,[rec,rec2],[done],"fake")
    assert state["next"]==slot_id(rows[2]) and state["ledger"][1]["status"]=="complete"
    assert rejected(lambda:reconstruct(rows,[rec2],[done],"fake"))
    assert rejected(lambda:reconstruct(rows,[rec,rec2],[dict(done,start_digest="wrong")],"fake"))
    return {"orphan":rec["slot"],"next":rec2["slot"],"final_checkpoint":state["checkpoint"]}

def transport_checks():
    from transport import Wire, Blocked
    from ledger import MODEL, PROVIDER, ENDPOINT, PROVIDER_TAG
    from copy import deepcopy
    endpoint={"name":ENDPOINT,"tag":PROVIDER_TAG,"model_id":MODEL,"provider_name":PROVIDER,
        "pricing":{"prompt":"0","completion":"0"},"context_length":1048576,
        "max_completion_tokens":4096,"supported_parameters":["tools","tool_choice","reasoning","temperature","max_tokens"],
        "status":0,"uptime_last_5m":100,"uptime_last_30m":100}
    w=Wire.__new__(Wire)
    def simulate(e,remaining=12):
        w.http=lambda path,body=None,auth=False: (
          {"data":{"free_model_daily_requests":{"limit":50,"used":50-remaining,"remaining":remaining}}}
          if path=="/api/v1/key" and auth else {"data":{"id":MODEL,"endpoints":[e]}}, "mock")
        return w.gate(12,{})
    assert simulate(endpoint)["authenticated"]
    for patch,remaining,code in [
        ({"name":"changed"},12,"endpoint_version_drift"),
        ({"tag":"changed"},12,"endpoint_version_drift"),
        ({"pricing":{"prompt":"0","completion":"0.01"}},12,"nonzero_or_unconfirmed_pricing"),
        ({"uptime_last_5m":0,"uptime_last_30m":0},12,"route_reports_zero_recent_uptime"),
        ({"status":1},12,"route_status_not_healthy"),
        ({},11,"quota_insufficient_or_unknown")]:
        try: simulate(dict(deepcopy(endpoint),**patch),remaining)
        except Blocked as exc: assert str(exc)==code,(str(exc),code)
        else: raise AssertionError("unsafe transport gate")
    # Mock every byte of the diagnostic response; no authenticated transport.
    packets=[]
    def generate(req,max_tokens):
        packets.append(deepcopy(req))
        receipt={"usage":{"prompt_tokens":10,"completion_tokens":5,"cost":0}}
        if len(packets)==1:
            msg={"content":None,"reasoning_details":[{"type":"reasoning.encrypted","data":"test"}],
                 "tool_calls":[{"id":"mock","function":{"name":"echo_check","arguments":'{"value":"ready"}'}}]}
        else:
            assert req["messages"][1]["reasoning_details"][0]["data"]=="test"
            msg={"content":"ready"}
        return {"message":msg,"receipt":receipt}
    w.generate=generate;log={};w.diagnostic(log)
    assert len(packets)==2 and log["tool_exchange_verified"]

def checks(pack,rows):
    transport_checks()
    original=("x"*(CAP-257)+"🔥"+"z"*500).encode()
    a,end=chunk(original,0,"job","r1"); b,after=chunk(original,end,"job","r1")
    assert len(a.encode())<=CAP and a.split("\n[HARNESS CUTOFF")[0].encode()+b.encode()==original and after==len(original)
    # Wrong/forged/stale receipt and unrelated job are rejected without a shell.
    for arm in ("rtk","lean-cli","lean-mcp"):
        s=Session(pack,frozen.TASKS[0],arm)
        try:
            v=s.observe("core","initial")
            route={"rtk":"rtk_recall","lean-cli":"lean_cli","lean-mcp":"lean_recall"}[arm]
            assert "error" in s.use(route,{"id":"not-issued"})
            assert "error" in s.use("open_job",{"job":"candidate"})
            assert "error" in s.use("read_lines",{"job":"../anything","start":1,"end":50})
            assert "error" in s.use("page",{"result":"unseen","offset":0})
            if arm.startswith("lean"):
                rid=json.loads(v["receipt"])["id"]
                p=s.use(route,{"id":rid,"test":"source slices","context":0})
                assert p.get("status")==0 and "source slices" in p["text"]
                assert s.use(route,{"id":rid,"directory":"/etc"}).get("error")
                if arm=="lean-mcp":
                    page=s.use(route,{"id":rid,"offset":1,"limit":1})
                    assert page.get("status")==0
                    nxt=json.loads(page["text"])["next"]
                    assert s.use(route,nxt).get("status")==0
            if arm=="rtk": assert s.use("rtk_recall",{"list":True}).get("status")==0
        finally:s.close()
    bad=trial(pack,rows[0],Fake([tool("answer",value={})]),"fake")
    assert bad["status"]=="incorrect" and bad["calls"][0]["usage"] is None
    fake=Fake([tool("answer",value=frozen.TASKS[0][2][0][1])])
    wrong=trial(pack,rows[0],fake,"scored");assert wrong["status"]=="provider_interrupted" and wrong["reason"]=="route_drift"
    coverage=next(r for r in rows if r["task"]=="coverage" and r["arm"]=="lean-cli")
    unanswered=trial(pack,coverage,Fake([tool("answer",value=a) for _,a in frozen.TASKS[1][2]]),"fake")
    assert unanswered["status"]=="unfounded" and unanswered["phases"][1]["verdict"]=="unfounded"
    looping=trial(pack,rows[0],Fake([tool("search",job="core",query="tests")]*11),"fake")
    assert looping["status"]=="incomplete" and len(looping["calls"])==10
    def oversized(_):
        m={"tool_calls":[{"id":str(i),"function":{"name":"page","arguments":"{}"}} for i in range(13)]}
        return {"message":m,"receipt":{"usage":None}}
    limited=trial(pack,rows[0],oversized,"fake")
    assert limited["reason"]=="tool_budget" and limited["tool_calls"]==0
    # Alter disposable copy only: frozen verifier must refuse the changed input.
    import shutil
    with tempfile.TemporaryDirectory() as t:
        p=Path(t)/"pack";shutil.copytree(pack,p)
        with (p/"core.log").open("ab") as f:f.write(b"mutation")
        try:frozen.verify(p)
        except AssertionError:pass
        else:raise AssertionError("mutation accepted")
    return ledger_test(rows)

def main(pack,out):
    if os.environ.get("OPENROUTER_API_KEY"): raise RuntimeError("no provider credentials in qualification")
    if not __debug__ or os.environ.get("STUDY_MANIFEST_SHA256")!=MANIFEST: raise ValueError("fixed manifest required")
    frozen.verify(pack); rows=slots(pack); resumed=checks(pack,rows)
    out.mkdir(parents=True,exist_ok=True)
    # Prove the staged regression in every arm before exercising the entire schedule.
    for r in [r for r in rows if r["task"]=="regression" and r["repetition"]==1]:
        res=scripted(pack,r)
        write(out/("regression-"+r["arm"]+".json"),res)
        if res["status"]!="complete": raise AssertionError("scripted regression "+r["arm"]+" "+str([(p["phase"],p["verdict"]) for p in res["phases"]]))
    summary=[]; errs=[]
    for r in rows:
        res=scripted(pack,r)
        row={k:res[k] for k in ("slot","assignment","status","reason","phases","tool_calls","model_generations","elapsed_ms") if k in res}
        summary.append(row)
        if res["status"]!="complete":
            errs.append((res["slot"],res["reason"],[p["verdict"] for p in res["phases"]]))
            if len(errs)<3: write(out/("first-fault-"+str(len(errs))+".json"),res)
    write(out/"scripted-qualification.json",{"mode":"fake","manifest":MANIFEST,"crash_recovery":resumed,"assignments":summary})
    write(out/"scored-ledger.json",{"mode":"scored","manifest":MANIFEST,"provider_calls":0,"assignments":reconstruct(rows,[],[],"scored")["ledger"]})
    blank=reconstruct(rows,[],[],"scored")
    print("EMPTY LEDGER",blank["next"],blank["checkpoint"])
    print("SCRIPTED ONLY",len(rows),"slots; discrepancies",len(errs),errs[:5])
    if errs:raise AssertionError("qualification discrepancy, no scoring")

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("pack",type=Path);p.add_argument("out",type=Path)
    a=p.parse_args();main(a.pack,a.out)
