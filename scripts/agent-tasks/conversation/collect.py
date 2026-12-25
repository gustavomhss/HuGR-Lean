"""Fresh slot controller and trusted fixed-route transport parent.
Referenced progressive transport is used as an immutable library, never its old journal.
"""
import json,os,sys,time,http.client,subprocess
from pathlib import Path
from email.utils import parsedate_to_datetime
import transport
from infra import (STATE,PACK,STUDY,PREP,REFERENCE,MANIFEST,SCHEDULE,SPACING,WINDOW,REQ,G,read,write,digest,rid,shard,name,rows,sid,expected_start,confirm_artifact)
import campaign
import instrument

def plan():return read(STATE/"wave-plan.json")
def local():return read(STATE/"local.json")
def quota():
    p=plan();G(p["request"]["mode"]=="scored","quota mode")
    log={};w=transport.Wire();w.gate(12*len(p["shards"])+12,log)
    rem=log["quota"]["remaining"];usable=rem-12;counts=[len(x) for x in p["shards"]];total=sum(counts)
    p["budgets"]=[min(12*n,12+int((usable-12*len(counts))*n/total)) for n in counts];p["quota_remaining"]=rem
    G(sum(p["budgets"])<=usable,"unsafe quota split");write(STATE/"wave-plan.json",p)
    print("CONVERSATION QUOTA",rem,"reserved",sum(p["budgets"]),"workers",len(counts),"budgets",p["budgets"])
    print("CONVERSATION ROUTE",json.dumps(log["route"],sort_keys=True))
def setup():
    p,a=confirm_artifact(name("plan",rid()),"wave-plan.json",rid(),"CONVERSATION_PLAN")
    G(p["request"]==read(REQ) and p["run"]==rid() and 0<=shard()<len(p["shards"]) and p["study"]==STUDY,"sealed assignment mismatch")
    campaign.ref.frozen.verify(PACK);rows();write(STATE/"wave-plan.json",p);write(STATE/"local.json",{"starts":[],"outcomes":[],"used":0})
    print("CONVERSATION SHARD PLAN",shard(),p["shards"][shard()],"budget",p["budgets"][shard()],"artifact",a["id"])
def prepare(n):
    p=plan();l=local();i=shard();assigned=p["shards"][i]
    for filename in ("start.json","outcome.json","diagnostic.json"):
        (STATE/filename).unlink(missing_ok=True)
    active=n<len(assigned) and len(l["starts"])==n and len(l["outcomes"])==n and l["used"]+12<=p["budgets"][i]
    if active:write(STATE/"start.json",expected_start(p,i,n,l["starts"],l["outcomes"]))
    print("CONVERSATION SLOT",i,n,assigned[n] if n<len(assigned) else "-","active",active,"used",l["used"])
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:
        print("active="+("yes" if active else "no"),file=f);print("crash="+("yes" if active and p["fake_interrupt"] and i==0 and n==0 else "no"),file=f)
def mark(n):
    p=plan();l=local();rec=read(STATE/"start.json")
    a,m=confirm_artifact(name("start",rid(),shard(),n),"start.json",rid(),"CONVERSATION_START")
    G(a==rec and a==expected_start(p,shard(),n,l["starts"],l["outcomes"]),"start readback mismatch")
    if p["request"]["mode"]=="scored":
        d,_=confirm_artifact(name("diagnostic",rid(),shard(),n),"diagnostic.json",rid(),"CONVERSATION_DIAG")
        G(d==read(STATE/"diagnostic.json") and d["status"]=="ok" and d["authenticated"] and d["probe_digest"]==p["probe_digest"],"diagnostic verification absent")
    l["starts"].append(rec);write(STATE/"local.json",l)
    print("CONVERSATION START VERIFIED",rec["slot"],"arm",rec["row"]["arm"],m["id"])
def close(n):
    l=local();v=read(STATE/"outcome.json");a,m=confirm_artifact(name("outcome",rid(),shard(),n),"outcome.json",rid(),"CONVERSATION_OUTCOME")
    G(v==a and len(l["starts"])==n+1 and v["start_digest"]==digest(l["starts"][-1]),"outcome readback mismatch")
    l["outcomes"].append(v);write(STATE/"local.json",l)
    tokens=sum((c.get("usage") or {}).get("total_tokens") or 0 for c in v["calls"])
    known=all(type((c.get("usage") or {}).get("total_tokens")) is int for c in v["calls"])
    print("CONVERSATION OUTCOME VERIFIED",v["slot"],"arm",v["assignment"]["arm"],v["status"],"phases",len(v["phases"]),"submitted",sum(x["submitted"] for x in v["phases"]),"strict",sum(x["strict"] for x in v["phases"]),"fact_grounded",sum(x["fact_grounded"] is True for x in v["phases"]),"generations",len(v["calls"]),"reported_tokens",tokens if known else None,"artifact",m["id"])
def clock_check():
    c=http.client.HTTPSConnection("openrouter.ai",timeout=15)
    a=time.time()
    try:
        c.request("GET","/api/v1/models/"+transport.MODEL+"/endpoints",headers={"Cache-Control":"no-cache","User-Agent":"HuGR-Lean-matrix-clock/1"})
        r=c.getresponse();b=time.time();dt=parsedate_to_datetime(r.getheader("Date")).timestamp()
        if r.status!=200 or dt-b < -1.5 or dt+1-a > 1.5:raise transport.Blocked("global_clock_not_verified")
        return b-a
    except (ValueError,TypeError,AttributeError,OSError,http.client.HTTPException):raise transport.Blocked("global_clock_not_verified") from None
    finally:c.close()
class PacedWire(transport.Wire):
    def generate(self,request,max_tokens=4096):
        p=read(STATE/"wave-plan.json");l=read(STATE/"local.json");i=shard()
        if l["used"]>=p["budgets"][i]:return {"error":"matrix_quota_reservation_exhausted","receipt":{}}
        start=time.monotonic();period=len(p["shards"])*SPACING
        try:
            clock_check()
            # First or next generation must acquire its one fixed phase in a future
            # global frame. No catch-up, no second permit in a window, no retries.
            while True:
                now=time.time();mono=time.monotonic();future=now+4
                target=(int(future//period)*period)+i*SPACING
                if target<future:target+=period
                time.sleep(max(0,target-now))
                actual=time.time()
                if abs((actual-now)-(time.monotonic()-mono))>.5:raise transport.Blocked("global_clock_jump")
                if 0<=actual-target<=WINDOW:break
            l=read(STATE/"local.json")
            if l["used"]>=p["budgets"][i]:raise transport.Blocked("matrix_quota_reservation_exhausted")
            l["used"]+=1;write(STATE/"local.json",l)
            # Original four-second pacing remains a minimum. Record additional lane wait.
            w=round((time.monotonic()-start)*1000);result=super().generate(request,max_tokens)
            receipt=result["receipt"];receipt["pacing_ms"]=receipt.get("pacing_ms",0)+w
            receipt["conversation_lane"]={"shard":i,"width":len(p["shards"]),"window":target,"dispatch":actual,"spacing_seconds":SPACING}
            return result
        except transport.Blocked as e:return {"error":str(e),"receipt":{"pacing_ms":round((time.monotonic()-start)*1000)}}

def diagnose():
    p=plan();G(p["request"]["mode"]=="scored" and p["probe_digest"],"unforced diagnostic proof absent")
    log={"kind":"unscored-conversation-gate","status":"blocked","authenticated":False,"probe_digest":p["probe_digest"]}
    try:
        w=transport.Wire();w.gate(12,log);clock_check();log["status"]="ok"
    except (transport.Blocked,ValueError,KeyError,TypeError,IndexError,ArithmeticError) as e:
        log["reason"]=str(e) if isinstance(e,transport.Blocked) else "gate_"+type(e).__name__
    write(STATE/"diagnostic.json",log);print("CONVERSATION GATE",log["status"],log.get("reason",""),"quota",log.get("quota"))
    if log["status"]!="ok":raise SystemExit(2)
def record(result,mode):
    start=read(STATE/"start.json");G(result["slot"]==start["slot"] and result["assignment"]==start["row"] and result["scripted"]==(mode=="fake"),"result/start mismatch")
    result.update(study=STUDY,schedule=SCHEDULE,control=start["control"],start_digest=digest(start),run=start["run"],mode=mode)
    write(STATE/"outcome.json",result)
def emit(v):print(json.dumps(v,ensure_ascii=False,separators=(",",":"),allow_nan=False),flush=True)
def worker():
    G(not any(os.environ.get(k) for k in ("OPENROUTER_API_KEY","GITHUB_TOKEN","GH_TOKEN","ACTIONS_RUNTIME_TOKEN")),"credential leaked into worker")
    start=read(STATE/"start.json");G(start["study"]==STUDY and start["mode"]=="scored","worker mode")
    def provider(req):
        emit({"op":"generation","payload":req});return json.loads(sys.stdin.readline())
    result=instrument.measure(start["row"],provider,False)
    record(result,"scored");emit({"op":"finish","status":result["status"]})
def score():
    G(read(STATE/"diagnostic.json")["status"]=="ok","diagnostic absent")
    key=PacedWire()
    G(read(STATE/"start.json")["mode"]=="scored","score mode")
    env={k:os.environ[k] for k in ("PATH","HOME","LANG","RUNNER_TEMP","RTK","LEAN","PYTHONPATH","STUDY_MANIFEST_SHA256") if k in os.environ}
    count=0;status="harness_fault"
    with subprocess.Popen([sys.executable,"-B",str(Path(__file__).resolve()),"worker"],env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding="utf-8") as child:
        for line in child.stdout:
            msg=json.loads(line)
            if msg.get("op")=="finish":status=msg["status"];break
            if msg.get("op")!="generation" or count>=10 or set(msg["payload"])!={"tools","messages"}:
                child.kill();raise ValueError("invalid worker request")
            count+=1;packet=key.generate(msg["payload"])
            child.stdin.write(json.dumps(packet,ensure_ascii=False)+"\n");child.stdin.flush()
        child.stdin.close()
        G(child.wait(timeout=60)==0,"worker stopped")
    print("CONVERSATION SCORE",read(STATE/"start.json")["slot"],status,"generations",count)
    if status in ("harness_fault","provider_interrupted"):raise SystemExit(2)
def fake():
    from fake_control import fake_provider
    G(not os.environ.get("OPENROUTER_API_KEY"),"unexpected fake secret")
    row=read(STATE/"start.json")["row"]
    result=instrument.measure(row,fake_provider(row),True);record(result,"fake")
    G(result["status"]=="complete" and result["scripted"],"scripted slot discrepancy")
if __name__=="__main__":
    op=sys.argv[1]
    if op in ("prepare","mark","close"):globals()[op](int(sys.argv[2]))
    elif op in ("quota","setup","diagnose","score","worker","fake","clock_check"):globals()[op]()
    else:raise ValueError("unknown collection command")
