"""Fresh real coding attempts; authenticated gates and exact upload/readback before inference."""
import http.client,json,os,sys,time
from email.utils import parsedate_to_datetime
from pathlib import Path
import transport
import runtime as r
import design
import driver
from workspace import Pool,index
from journal import G,STATE,REQ,STUDY,SPACING,WINDOW,MAX_GENERATIONS,read,write,digest,rid,shard,name,expected_start,confirm_artifact,check_outcome,history
def plan():return read(STATE/"plan.json")
def local():return read(STATE/"local.json")
def quota():
    p=plan();G(p["request"]["mode"]!="fake","real gate mode")
    log={};w=transport.Wire();w.gate(sum(p["budgets"])+12,log)
    p["quota_remaining"]=log["quota"]["remaining"];p["route"]=log["route"]
    G(sum(p["budgets"])+12<=p["quota_remaining"],"unsafe wave")
    write(STATE/"plan.json",p)
    print("ENGINEERING QUOTA",p["quota_remaining"],"reserved",sum(p["budgets"]),"workers",len(p["shards"]),flush=True)
    print("ENGINEERING ROUTE",json.dumps(log["route"],sort_keys=True),flush=True)
def setup():
    p,m=confirm_artifact(name("plan",rid()),"plan.json",rid(),"ENGINEERING_PLAN")
    G(p["request"]==read(REQ) and p["run"]==rid() and 0<=shard()<len(p["shards"]) and p["study"]==STUDY,"plan seal")
    write(STATE/"plan.json",p);write(STATE/"local.json",{"starts":[],"outcomes":[],"used":0,"blocked":False})
    print("ENGINEERING SHARD",shard(),p["shards"][shard()],"artifact",m["id"],flush=True)
    if p["request"]["mode"]=="fake":return
    row=next(x for x in design.rows(p["request"]["mode"]) if x["slot"]==p["shards"][shard()][0])
    t=r.task(row["task"]);pack=read(r.ROOT/"pack.json");q=pack["cases"][t["id"]]["qualification"]
    pool=Pool(t,Path(os.environ["GITHUB_WORKSPACE"])/"base-repo",Path(os.environ["GITHUB_WORKSPACE"])/"fixed-repo",STATE/"pool",q)
    write(STATE/"pool.json",{"task":t["id"],"base":str(pool.base),"base_repo":str(pool.base_repo),"fixed_repo":str(pool.fixed_repo),"area":str(pool.area),
                           "image":pool.image,"deps":pool.deps,"baseline":pool.baseline,"qualification":q})
    print("ENGINEERING POOL SEALED",t["id"],digest(pool.baseline),flush=True)
def resume_pool():
    v=read(STATE/"pool.json");p=Pool.__new__(Pool);p.t=r.task(v["task"])
    for k in ("base","base_repo","fixed_repo","area"):setattr(p,k,Path(v[k]))
    p.image=v["image"];p.deps=v["deps"];p.baseline=v["baseline"];p.qual=v["qualification"]
    G(index(p.base)==p.baseline,"sealed base snapshot mutated")
    return p
def prepare(n):
    p=plan();l=local();i=shard();ss=p["shards"][i]
    for fname in ("start.json","outcome.json","gate.json"):(STATE/fname).unlink(missing_ok=True)
    active=(not l["blocked"] and n<len(ss) and len(l["starts"])==len(l["outcomes"])==n and l["used"]+20<=p["budgets"][i])
    if active:write(STATE/"start.json",expected_start(p,i,n,l["starts"],l["outcomes"]))
    print("ENGINEERING SLOT",i,n,ss[n] if n<len(ss) else "-",active,"used",l["used"],flush=True)
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:
        print("active="+("yes" if active else "no"),file=f)
        print("crash="+("yes" if active and p["fake_interrupt"] and i==0 and n==0 else "no"),file=f)
def clock_check():
    c=http.client.HTTPSConnection("openrouter.ai",timeout=15);a=time.time()
    try:
        c.request("GET","/api/v1/models/"+transport.MODEL+"/endpoints",headers={"Cache-Control":"no-cache","User-Agent":"HuGR-Lean-engineering-clock/1"})
        resp=c.getresponse();b=time.time();dt=parsedate_to_datetime(resp.getheader("Date")).timestamp()
        if resp.status!=200 or dt-b < -1.5 or dt+1-a > 1.5:raise transport.Blocked("global_clock_not_verified")
    except (ValueError,TypeError,AttributeError,OSError,http.client.HTTPException):raise transport.Blocked("global_clock_not_verified") from None
    finally:c.close()
class PacedWire(transport.Wire):
    def generate(self,request,max_tokens=4096):
        p=plan();l=local();i=shard();beg=time.monotonic();period=len(p["shards"])*SPACING
        try:
            G(l["used"]<p["budgets"][i],"reservation exhausted")
            clock_check()
            while True:
                now=time.time();mono=time.monotonic();future=now+4
                target=int(future//period)*period+i*SPACING
                if target<future:target+=period
                time.sleep(max(0,target-now));actual=time.time()
                if abs((actual-now)-(time.monotonic()-mono))>.5:raise transport.Blocked("global_clock_jump")
                if 0<=actual-target<=WINDOW:break
            l=local();G(l["used"]<p["budgets"][i],"reservation exhausted");l["used"]+=1;write(STATE/"local.json",l)
            w=round((time.monotonic()-beg)*1000)
            packet=super().generate(request,max_tokens)
            rec=packet["receipt"];rec["pacing_ms"]=rec.get("pacing_ms",0)+w
            rec["engineering_lane"]={"shard":i,"width":len(p["shards"]),"window":target,"dispatch":actual,"spacing_seconds":SPACING}
            return packet
        except (transport.Blocked,ValueError,KeyError,TypeError,IndexError,RuntimeError,OSError,TimeoutError) as e:
            return {"error":str(e) if isinstance(e,transport.Blocked) else "paced_transport_"+type(e).__name__,"receipt":{"pacing_ms":round((time.monotonic()-beg)*1000)}}
def gate():
    p=plan();start=read(STATE/"start.json")
    log={"status":"blocked","authenticated":False,"slot":start["slot"]}
    try:
        G(p["request"]["mode"]!="fake","gate mode")
        w=transport.Wire();w.gate(20,log);clock_check();log["status"]="ok"
    except (transport.Blocked,ValueError,KeyError,TypeError,IndexError,RuntimeError,OSError) as e:
        log["reason"]=str(e) if isinstance(e,transport.Blocked) else "gate_"+type(e).__name__
    write(STATE/"gate.json",log)
    print("ENGINEERING GATE",log["status"],log.get("reason",""),"quota",log.get("quota"),flush=True)
    if log["status"]!="ok":raise SystemExit(3)
def mark(n):
    p=plan();l=local();v=read(STATE/"start.json")
    a,m=confirm_artifact(name("start",rid(),shard(),n),"start.json",rid(),"ENGINEERING_START")
    G(a==v==expected_start(p,shard(),n,l["starts"],l["outcomes"]),"sealed start mismatch")
    if p["request"]["mode"]!="fake":
        g,_=confirm_artifact(name("gate",rid(),shard(),n),"gate.json",rid(),"ENGINEERING_GATE")
        G(g==read(STATE/"gate.json") and g["status"]=="ok" and g["authenticated"] and g["slot"]==v["slot"],"missing gate readback")
    l["starts"].append(v);write(STATE/"local.json",l)
    print("ENGINEERING START VERIFIED",v["slot"],v["row"]["arm"],m["id"],flush=True)
def score():
    p=plan();l=local();s=read(STATE/"start.json")
    G(l["starts"][-1]==s and len(l["starts"])==len(l["outcomes"])+1,"unverified start")
    mode=p["request"]["mode"]
    if mode=="fake":
        patch=[];result={"assignment":s["row"],"status":"fake_complete","patch_sha256":digest(patch),"changed_files":0,"calls":[],"generations":0}
    else:
        wire=PacedWire() # pops secret before any child process.
        pool=resume_pool();G(pool.t["id"]==s["row"]["task"],"unexpected task")
        result,patch=driver.trial(pool,s["row"],wire.generate)
    o={"study":STUDY,"hashes":design.hashes(),"control":s["control"],"run":s["run"],"mode":mode,"slot":s["slot"],
       "start_digest":digest(s),"result":result,"patch":patch}
    check_outcome(o,s);write(STATE/"outcome.json",o)
    print("ENGINEERING SCORED",s["slot"],result["status"],result.get("termination"),result["generations"],flush=True)
def close(n):
    l=local();v=read(STATE/"outcome.json");a,m=confirm_artifact(name("outcome",rid(),shard(),n),"outcome.json",rid(),"ENGINEERING_OUTCOME")
    G(a==v and len(l["starts"])==n+1,"outcome readback mismatch");check_outcome(v,l["starts"][-1])
    x=v["result"];l["outcomes"].append(v)
    if x.get("termination") in ("provider_interrupted","adapter_fault","harness_fault") or x.get("fault"):l["blocked"]=True
    write(STATE/"local.json",l)
    tokens=[(c.get("usage") or {}).get("total_tokens") for c in x["calls"]];known=sum(t for t in tokens if type(t) is int)
    print("ENGINEERING OUTCOME VERIFIED",v["slot"],x["status"],x.get("termination","fake"),"generations",x["generations"],
          "tokens_known",known,"usage_unknown",sum(type(t) is not int for t in tokens),"artifact",m["id"],flush=True)
def aggregate():
    st,waves,_=history(os.environ["GITHUB_SHA"],True);out={}
    for mode in ("fake","pilot","scored"):
        z=st[mode];rows=[]
        for row in design.rows(mode):
            slot=row["slot"];v=z["outcomes"].get(slot);s=z["starts"].get(slot)
            x=v["result"] if v else None
            rows.append({**row,"start":s is not None,"outcome":v is not None,"run":s["run"] if s else None,
                "start_sha256":digest(s) if s else None,"outcome_sha256":digest(v) if v else None,
                "status":x["status"] if x else "interrupted" if s else "unstarted","result":x})
        out[mode]={"checkpoint":z["checkpoint"],"next":z["next"],"starts":len(z["starts"]),"outcomes":len(z["outcomes"]),"rows":rows}
        print("ENGINEERING TOTAL",mode,len(z["starts"]),len(z["outcomes"]),"NEXT",z["next"],z["checkpoint"],flush=True)
    report={"study":STUDY,"hashes":design.hashes(),"waves":waves,"states":out}
    write(STATE/"reports"/"report.json",report)
    import analyze
    analyze.analyze(report,STATE/"reports")
    # No candidate patch body copied into aggregates; only per-slot journal
    # outcome includes a source patch for independent verification/regrade.
    md=["# Real engineering collection",""]
    for mode in ("pilot","scored"):
        z=out[mode];md.append(f"{mode}: {z['starts']}/{len(z['rows'])} started, {z['outcomes']} outcomes, next {z['next']}.")
        md+=["","|Arm|Scheduled|Started|Outcomes|Solved|Generations|Known tokens|Unknown calls|Reported USD|","|---|---:|---:|---:|---:|---:|---:|---:|---:|"]
        for arm in design.ARMS:
            rows=[y for y in z["rows"] if y["arm"]==arm];rr=[y["result"] for y in rows if y["result"]]
            cs=[c for x in rr for c in x["calls"]];us=[c.get("usage") or {} for c in cs]
            md.append(f"|{arm}|{len(rows)}|{sum(y['start'] for y in rows)}|{len(rr)}|{sum(x['status']=='solved' for x in rr)}|{sum(x['generations'] for x in rr)}|{sum(u.get('total_tokens') or 0 for u in us)}|{sum(type(u.get('total_tokens')) is not int for u in us)}|{sum(u.get('cost') or 0 for u in us)}|")
    s="\n".join(md)+"\n";(STATE/"reports"/"report.md").write_text(s);print(s)
if __name__=="__main__":
    f=sys.argv[1]
    if f=="quota":quota()
    elif f=="setup":setup()
    elif f=="prepare":prepare(int(sys.argv[2]))
    elif f=="gate":gate()
    elif f=="mark":mark(int(sys.argv[2]))
    elif f=="score":score()
    elif f=="close":close(int(sys.argv[2]))
    elif f=="aggregate":aggregate()
    else:raise ValueError("unknown command")
