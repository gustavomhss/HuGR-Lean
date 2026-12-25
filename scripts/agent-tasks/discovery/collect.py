"""Fresh slot controller and trusted fixed-route transport parent.
Referenced progressive transport is used as an immutable library, never its old journal.
"""
import json,os,sys,time,http.client,subprocess
from pathlib import Path
from email.utils import parsedate_to_datetime
import transport
from infra import (STATE,PACK,STUDY,PREP,REFERENCE,MANIFEST,SCHEDULE,SPACING,WINDOW,REQ,G,read,write,digest,rid,shard,name,rows,sid,expected_start,confirm_artifact)
import study

def plan():return read(STATE/"wave-plan.json")
def local():return read(STATE/"local.json")
def quota():
    p=plan();G(p["request"]["mode"]=="scored","quota mode")
    log={};w=transport.Wire();w.gate(12*len(p["shards"])+12,log)
    rem=log["quota"]["remaining"];usable=rem-12;counts=[len(x) for x in p["shards"]];total=sum(counts)
    p["budgets"]=[min(12*n,12+int((usable-12*len(counts))*n/total)) for n in counts];p["quota_remaining"]=rem
    G(sum(p["budgets"])<=usable,"unsafe quota split");write(STATE/"wave-plan.json",p)
    print("DISCOVERY QUOTA",rem,"reserved",sum(p["budgets"]),"workers",len(counts),"budgets",p["budgets"])
    print("DISCOVERY ROUTE",json.dumps(log["route"],sort_keys=True))
def setup():
    p,a=confirm_artifact(name("plan",rid()),"wave-plan.json",rid(),"DISCOVERY_PLAN")
    G(p["request"]==read(REQ) and p["run"]==rid() and 0<=shard()<len(p["shards"]) and p["study"]==STUDY,"sealed assignment mismatch")
    study.v1.frozen.verify(PACK);rows();write(STATE/"wave-plan.json",p);write(STATE/"local.json",{"starts":[],"outcomes":[],"used":0})
    print("DISCOVERY SHARD PLAN",shard(),p["shards"][shard()],"budget",p["budgets"][shard()],"artifact",a["id"])
def prepare(n):
    p=plan();l=local();i=shard();assigned=p["shards"][i]
    for filename in ("start.json","outcome.json","diagnostic.json"):
        (STATE/filename).unlink(missing_ok=True)
    active=n<len(assigned) and len(l["starts"])==n and len(l["outcomes"])==n and l["used"]+12<=p["budgets"][i]
    if active:write(STATE/"start.json",expected_start(p,i,n,l["starts"],l["outcomes"]))
    print("DISCOVERY SLOT",i,n,assigned[n] if n<len(assigned) else "-","active",active,"used",l["used"])
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:
        print("active="+("yes" if active else "no"),file=f);print("crash="+("yes" if active and p["fake_interrupt"] and i==0 and n==0 else "no"),file=f)
def mark(n):
    p=plan();l=local();rec=read(STATE/"start.json")
    a,m=confirm_artifact(name("start",rid(),shard(),n),"start.json",rid(),"DISCOVERY_START")
    G(a==rec and a==expected_start(p,shard(),n,l["starts"],l["outcomes"]),"start readback mismatch")
    if p["request"]["mode"]=="scored":
        d,_=confirm_artifact(name("diagnostic",rid(),shard(),n),"diagnostic.json",rid(),"DISCOVERY_DIAG")
        G(d==read(STATE/"diagnostic.json") and d["status"]=="ok" and d["tool_exchange_verified"],"diagnostic verification absent")
    l["starts"].append(rec);write(STATE/"local.json",l)
    print("DISCOVERY START VERIFIED",rec["slot"],"group",rec["row"]["group"],m["id"])
def close(n):
    l=local();v=read(STATE/"outcome.json");a,m=confirm_artifact(name("outcome",rid(),shard(),n),"outcome.json",rid(),"DISCOVERY_OUTCOME")
    G(v==a and len(l["starts"])==n+1 and v["start_digest"]==digest(l["starts"][-1]),"outcome readback mismatch")
    l["outcomes"].append(v);write(STATE/"local.json",l)
    metrics=study.metrics(v)
    tokens=sum((c.get("usage") or {}).get("total_tokens") or 0 for c in v["calls"])
    known=all(type((c.get("usage") or {}).get("total_tokens")) is int for c in v["calls"])
    print("DISCOVERY OUTCOME VERIFIED",v["slot"],"group",v["assignment"]["group"],v["status"],"native",metrics["native"],"selective",metrics["selective"],"generations",len(v["calls"]),"reported_tokens",tokens if known else None,"artifact",m["id"])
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
            receipt["discovery_lane"]={"shard":i,"width":len(p["shards"]),"window":target,"dispatch":actual,"spacing_seconds":SPACING}
            return result
        except transport.Blocked as e:return {"error":str(e),"receipt":{"pacing_ms":round((time.monotonic()-start)*1000)}}

def diagnose():
    old=STATE/"shard-diagnostic.json";log={"kind":"unscored-discovery-gate","status":"blocked","authenticated":False,"tool_exchange_verified":False,"diagnostic_calls":[]}
    try:
        w=PacedWire();w.gate(12,log)
        if not old.exists():
            w.diagnostic(log);log["status"]="ok";write(old,log)
        else:
            prior=read(old);G(prior["status"]=="ok" and prior["tool_exchange_verified"],"missing shard tool exchange")
            clock_check();log.update(status="ok",tool_exchange_verified=True,shard_probe_digest=digest(prior))
    except (transport.Blocked,ValueError,KeyError,TypeError,IndexError,ArithmeticError) as e:
        log["reason"]=str(e) if isinstance(e,transport.Blocked) else "diagnostic_"+type(e).__name__
    write(STATE/"diagnostic.json",log);print("DISCOVERY DIAGNOSTIC",log["status"],log.get("reason",""),"quota",log.get("quota"),"calls",len(log["diagnostic_calls"]))
    if log["status"]!="ok":raise SystemExit(2)
def record(result,bundles,mode):
    start=read(STATE/"start.json");G(result["slot"]==start["slot"] and result["assignment"]==start["row"] and result["mode"]==mode and len(result["calls"])==len(bundles),"result/start mismatch")
    result.update(study=STUDY,schedule=SCHEDULE,control=start["control"],start_digest=digest(start),run=start["run"],bundles=bundles)
    write(STATE/"outcome.json",result)
def emit(v):print(json.dumps(v,ensure_ascii=False,separators=(",",":"),allow_nan=False),flush=True)
def visible_receipts(req):
    ids=set()
    for i,msg in enumerate(req["messages"]):
        if i!=1 and msg["role"]!="tool":continue
        try:
            payload=json.loads(msg["content"]);obs=payload["initial"] if i==1 else payload
            rc=obs.get("receipt")
            if rc:
                r=json.loads(rc) if type(rc) is str else rc
                if type(r) is dict and type(r.get("id")) is str:ids.add(r["id"])
        except (ValueError,TypeError,KeyError,AttributeError):pass
    return ids
def summarize_bundle(req,packet):
    ids=visible_receipts(req);items=[]
    available={t["function"]["name"] for t in req["tools"]}
    msg=packet.get("message")
    if type(msg) is dict:
        for c in msg.get("tool_calls") or []:
            fn=c.get("function",{});tool=fn.get("name");item={"tool":tool if tool in available else "unknown"}
            try:a=json.loads(fn.get("arguments",""))
            except (ValueError,TypeError):a=None
            item["valid_object"]=type(a) is dict
            if tool in study.NATIVE:
                item["visible_receipt_id"]=type(a) is dict and type(a.get("id")) is str and a["id"] in ids
                if type(a) is dict:item["selectors"]=sorted(set(a)&{"test","find","errors","lines","slowest","around","context","offset","limit"})
            items.append(item)
    return {"received":type(msg) is dict,"tools":items,"visible_receipt_count":len(ids),"finish_reason":(packet.get("receipt") or {}).get("stop_reason")}
def worker():
    G(not any(os.environ.get(k) for k in ("OPENROUTER_API_KEY","GITHUB_TOKEN","GH_TOKEN","ACTIONS_RUNTIME_TOKEN")),"credential leaked into worker")
    start=read(STATE/"start.json");G(start["study"]==STUDY and start["mode"]=="scored","worker mode")
    bundles=[]
    def provider(req):
        emit({"op":"generation","payload":req});packet=json.loads(sys.stdin.readline());bundles.append(summarize_bundle(req,packet));return packet
    result=study.trial(PACK,start["row"],provider,mode="scored")
    record(result,bundles,"scored");emit({"op":"finish","status":result["status"]})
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
    print("DISCOVERY SCORE",read(STATE/"start.json")["slot"],status,"generations",count)
    if status in ("harness_fault","provider_interrupted"):raise SystemExit(2)
def fake():
    from fake_control import fake_provider
    G(not os.environ.get("OPENROUTER_API_KEY"),"unexpected fake secret")
    row=read(STATE/"start.json")["row"];bundles=[];f=fake_provider(row)
    def provider(req):
        packet=f(req);bundles.append(summarize_bundle(req,packet));return packet
    result=study.trial(PACK,row,provider,mode="fake");record(result,bundles,"fake")
    G(result["status"]=="complete" and not result["eligible_for_comparison"],"scripted slot discrepancy")
if __name__=="__main__":
    op=sys.argv[1]
    if op in ("prepare","mark","close"):globals()[op](int(sys.argv[2]))
    elif op in ("quota","setup","diagnose","score","worker","fake","clock_check"):globals()[op]()
    else:raise ValueError("unknown collection command")
