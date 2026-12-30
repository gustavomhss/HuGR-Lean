"""Operational matrix epoch. Scientific controller, tools, judge and route stay pinned."""
import hashlib
import json
import os
import re
import sys
import time
import http.client
import io
import subprocess
import zipfile
from urllib.parse import quote
from pathlib import Path
from email.utils import parsedate_to_datetime
from collections import defaultdict,Counter
from ledger import STUDY,SOURCE,MANIFEST,MODEL,PROVIDER,ENDPOINT,PROVIDER_TAG,REQUEST,slots,slot_id,digest,read,write,checkpoint
import guard
import transport
import batch
import report

DRIVER="8eed8d034eea1cdfb49954cbc762b82892a8fa13"
LEGACY_HEAD="236b085837a55b4015f79e309e84cab4b3e847cc"
LEGACY_CHECKPOINT="3af67ae7e2521dd05868cba294cd4051ce2f6e9b8eb1fd7745318df30dabf760"
REQ="scripts/agent-tasks/progressive/matrix-request.json"
WF=".github/workflows/lean-progressive-matrix.yml"
ROOT=Path(os.environ.get("RUNNER_TEMP","."))/"matrix-state"
STATE=guard.STATE
G=guard.must
SPACING=8 # absolute UTC dispatch lanes; aggregate max 7.5 attempts/minute before jitter.
WINDOW=.20
MAX_WIDTH=20
MAX_SLOTS=8
# Audited carry-forward: the immediately prior correction had a deliberate fake
# interruption and two verified fake outcomes; aggregate recovered the transient
# filtered index failure. Only exact-name index semantics are now tightened.
READBACK_V1_CONTROL="4871d5a0c33ea8b87241ee621754bc4d4c8733a9"
READBACK_V1_PROOF=51696479924
def rid():return int(os.environ["GITHUB_RUN_ID"])
def shard():return int(os.environ["MATRIX_SHARD"])
def a_name(kind,r,i=None,n=None):
    return f"matrix-{kind}-{r}"+(f"-{i}-{n}" if i is not None else "")
def checkpoint_local(p,i,s,o):
    return digest({"base":p["base"],"shard":i,"starts":[digest(x) for x in s],"outcomes":[digest(x) for x in o]})
def check_request(req,rows):
    G(set(req)=={"study","manifest","driver","control","mode","previous","nonce","width","count"},"invalid matrix request fields")
    G(req["study"]==STUDY and req["manifest"]==MANIFEST and req["driver"]==DRIVER and req["mode"] in ("fake","scored"),"wrong experiment")
    G(re.fullmatch("[a-f0-9]{40}",req["control"]) and re.fullmatch("[a-f0-9]{64}",req["previous"]) and re.fullmatch("[a-f0-9]{16,64}",req["nonce"]),"bad revision, checkpoint or nonce")
    G(type(req["width"]) is int and 1<=req["width"]<=MAX_WIDTH and type(req["count"]) is int and 1<=req["count"]<=144,"bad width/count")
def distribute(rows,starts,width,count):
    # Complete blocks stay on a single shard. Within each block keep frozen arm order.
    groups={}
    for r in rows:
        if slot_id(r) not in starts:
            groups.setdefault((r["cohort"],r["task"],r["repetition"]),[]).append(slot_id(r))
    selected=[];total=0
    for group in groups.values():
        if total+len(group)>count:break
        selected.append(group);total+=len(group)
    G(total>0,"no untouched assignment")
    shards=[[] for _ in range(min(width,len(selected)))]
    for i,group in enumerate(selected):shards[i%len(shards)].extend(group)
    G(all(len(x)<=MAX_SLOTS for x in shards),"request too large for shard capacity")
    G(len({x for ss in shards for x in ss})==total,"duplicate allocation")
    return shards
def expected_start(p,i,n,s,o):
    slot=p["shards"][i][n]
    return dict(study=STUDY,manifest=MANIFEST,driver=DRIVER,mode=p["request"]["mode"],slot=slot,
       previous=checkpoint_local(p,i,s,o),nonce=digest({"wave":p["request"]["nonce"],"slot":slot}),run=p["run"],attempt=1)
def state_from(rows,s,o):
    ids=[slot_id(r) for r in rows]
    G(set(s)<=set(ids) and set(o)<=set(s),"out-of-study record")
    return {"starts":s,"outcomes":o,"checkpoint":checkpoint(s,o),"next":next((x for x in ids if x not in s),None),
        "ledger":[{"slot":x,"status":o[x]["status"] if x in o else "interrupted" if x in s else "unstarted"} for x in ids]}
def legacy(rows):
    shas=guard.git("log","--reverse","--first-parent","--format=%H",SOURCE+".."+LEGACY_HEAD,"--",REQUEST).splitlines()
    f,l,proved,hist,diags=guard.previous(rows,shas,{"driver":DRIVER})
    G(proved and l["checkpoint"]==LEGACY_CHECKPOINT and len(l["starts"])==12 and len(l["outcomes"])==11,"legacy history does not match migration")
    # Material audit: distinguish plain text / truncation from exact-value judgment.
    for sid,r in l["outcomes"].items():
        if r["assignment"]["task"]=="coverage":
            phases=[]
            prev_calls=0
            for p in r["phases"]:
                c=r["calls"][p["generations"]-1]
                phases.append({"phase":p["phase"],"verdict":p["verdict"],"answer_present":p["answer"] is not None,
                    "exact":p["exact"],"grounded":p["grounded"],"stop_reason":c.get("stop_reason"),
                    "tool_calls_since_previous_phase":p["tool_calls_total"]-prev_calls,"final_call_usage":c.get("usage")})
                prev_calls=p["tool_calls_total"]
            print("COVERAGE AUDIT",sid,json.dumps(phases,sort_keys=True))
    return l,hist,diags
def check_plan(p,req,rows,s,r):
    check_request(req,rows)
    G(p["base"]==req["previous"] and p["request"]==req and p["run"]==r and p["shards"]==distribute(rows,s,req["width"],req["count"]),"plan/assignment mismatch")
    G(p["spacing"]==SPACING and p["manifest"]==MANIFEST and p["driver"]==DRIVER and len(p["budgets"])==len(p["shards"]),"plan route/protocol mismatch")
    if req["mode"]=="scored":
        G(type(p["quota_remaining"]) is int and all(type(b) is int and b>=12 for b in p["budgets"]) and sum(p["budgets"])<=p["quota_remaining"]-12,"unsafe reserve")
class ArtifactPending(Exception):
    """Only a 404 or not-yet-indexed exact name can enter bounded readback wait."""
def gh_read(path,deadline):
    left=deadline-time.monotonic()
    G(left>0,"artifact readback deadline")
    r=subprocess.run(["gh","api","repos/"+guard.REPO+"/"+path],capture_output=True,timeout=min(30,left),check=False)
    if r.returncode:
        if re.search(rb"HTTP 404\b",r.stderr):raise ArtifactPending("artifact HTTP 404")
        # Do not retry quota denial, 403, auth, timeout or an arbitrary failure.
        raise ValueError("artifact API read failed: "+str(r.returncode))
    return r.stdout
def wait_read(fn,seconds=90):
    deadline=time.monotonic()+seconds;attempt=0
    while True:
        try:return fn(deadline)
        except ArtifactPending as e:
            attempt+=1
            if time.monotonic()+3>deadline:raise ValueError("artifact readback not available by deadline: "+str(e)) from None
            print("ARTIFACT READBACK PENDING",str(e),"attempt",attempt,flush=True)
            time.sleep(3)
def artifact_identity(m):
    v=m.get("workflow_run") or {}
    G(type(m["id"]) is int and m["id"]>0 and type(m["name"]) is str
      and re.fullmatch("sha256:[a-f0-9]{64}",m.get("digest","")) and not m.get("expired",True)
      and v.get("repository_id")==guard.RID and v.get("head_repository_id")==guard.RID
      and v.get("head_branch")==guard.BRANCH,"invalid/expired artifact identity")
    return (m["id"],m["name"],m["digest"],m["size_in_bytes"],m["expires_at"],v.get("id"),v.get("head_sha"))
def artifact_core(m):
    k=artifact_identity(m)
    return (k[0],k[1],k[2],k[-2],k[-1])
def verify_named_index(v,key):
    rows=v["artifacts"];count=v["total_count"]
    if not rows and count==0:raise ArtifactPending("exact-name artifact not yet indexed")
    G(all(artifact_core(x)==key for x in rows),"conflicting exact artifact name or immutable identity")
    if count!=1 or len(rows)!=1:
        raise ArtifactPending("exact-name index count not yet singular (same immutable identity)")
    return rows[0]
def normalize_sha(s):
    if re.fullmatch("[a-f0-9]{64}",s):return "sha256:"+s
    G(bool(re.fullmatch("sha256:[a-f0-9]{64}",s)),"missing upload digest")
    return s
def merge_rows(items,runid):
    # Exact repetition of an ID/name/digest is pagination overlap, not an extra artifact.
    # Conflicting immutable identity is never merged or retried.
    out={};by_id={}
    for m in items:
        key=artifact_identity(m)
        G(key[-2]==runid,"artifact belongs to other run")
        if m["name"] in out:G(artifact_identity(out[m["name"]])==key,"conflicting artifact name")
        if m["id"] in by_id:G(by_id[m["id"]]==key,"conflicting artifact ID")
        out[m["name"]]=m;by_id[m["id"]]=key
    return out
def inventory_once(runid):
    totals=set();items=[]
    for page in range(1,101):
        v=guard.api(f"actions/runs/{runid}/artifacts?per_page=100&page={page}")
        totals.add(v["total_count"]);items+=v["artifacts"]
        if len(v["artifacts"])<100:break
    else:raise ValueError("artifact pagination limit")
    merged=merge_rows(items,runid)
    if len(totals)!=1 or len(merged)!=next(iter(totals)):return None
    return merged
def stable_inventory(runid):
    # Historical/aggregate use only, when workers have stopped writing. Count and
    # identity must match in two complete independent passes. No mutable snapshot
    # is trusted merely because duplicate exact rows were removed.
    prior=None
    for _ in range(4):
        data=inventory_once(runid)
        if data is not None:
            identity={k:artifact_identity(v) for k,v in data.items()}
            if identity==prior:return data
            prior=identity
        else:prior=None
        time.sleep(2)
    raise ValueError("artifact inventory not stable and complete")
def verify_zip(meta,filename,blob):
    G("sha256:"+hashlib.sha256(blob).hexdigest()==meta["digest"],"artifact digest mismatch")
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        infos=z.infolist()
        G(len(infos)==1 and infos[0].filename==filename and infos[0].file_size<24*1024*1024,"invalid checkpoint layout")
        return json.loads(z.read(infos[0]))
def matrix_archive(meta,filename):
    artifact_identity(meta)
    return wait_read(lambda end:verify_zip(meta,filename,gh_read(f"actions/artifacts/{meta['id']}/zip",end)))
def confirm_artifact(name,filename,r,prefix):
    # Use the exact upload-action output ID and SHA, never a full mutable paginated
    # inventory on a live wave. Check named index with an exact name filter, so a
    # truly conflicting same-name artifact cannot be silently accepted.
    aid_s=os.environ.get(prefix+"_ID","");sha=normalize_sha(os.environ.get(prefix+"_SHA",""))
    G(bool(re.fullmatch("[1-9][0-9]*",aid_s)),"missing upload artifact ID");aid=int(aid_s)
    def check(end):
        m=json.loads(gh_read(f"actions/artifacts/{aid}",end));key=artifact_core(m)
        G(key==(aid,name,sha,r,os.environ["GITHUB_SHA"]),"upload artifact metadata conflicts with expected ID/name/digest/run")
        v=json.loads(gh_read(f"actions/runs/{r}/artifacts?name={quote(name,safe='')}&per_page=100",end))
        verify_named_index(v,key)
        content=verify_zip(m,filename,gh_read(f"actions/artifacts/{aid}/zip",end))
        print("ARTIFACT ID READBACK VERIFIED",name,aid,sha,flush=True)
        return content,m
    return wait_read(check)
def inspect_wave(p,req,rows,ss,oo,art,runid):
    G(p["base"]==checkpoint(ss,oo),"matrix prior checkpoint mismatch")
    check_plan(p,req,rows,ss,runid)
    seen=set();new_s=[];new_o=[]
    for i,assigned in enumerate(p["shards"]):
        ls=[];lo=[];closed=False
        for n,sid in enumerate(assigned):
            sn=a_name("start",runid,i,n);on=a_name("outcome",runid,i,n)
            if sn not in art:
                G(on not in art,"outcome without start");closed=True;continue
            G(not closed and sid not in ss and sid not in seen,"out of order/duplicate matrix start")
            rec=matrix_archive(art[sn],"start.json")
            G(rec==expected_start(p,i,n,ls,lo),"matrix start record mismatch")
            ls.append(rec);seen.add(sid);new_s.append(rec)
            if on in art:
                v=matrix_archive(art[on],"outcome.json")
                G(v["slot"]==sid and v["start_digest"]==digest(rec) and v["driver"]==DRIVER
                    and v["status"] in ("complete","incorrect","unfounded","provider_interrupted","incomplete","harness_fault"),"matrix outcome mismatch")
                lo.append(v);new_o.append(v)
                if v["status"] in ("provider_interrupted","harness_fault"):closed=True
            else:closed=True
    known={a_name("start",runid,i,n) for i,x in enumerate(p["shards"]) for n in range(len(x))}
    known|={a_name("outcome",runid,i,n) for i,x in enumerate(p["shards"]) for n in range(len(x))}
    G(all(n in known for n in art if n.startswith(("matrix-start-","matrix-outcome-"))),"unexpected matrix record")
    # Compare successful upload steps against the artifact inventory, detecting vanished evidence.
    jobs=guard.pages(f"actions/runs/{runid}/jobs","jobs")
    for j in jobs:
        for st in j.get("steps",[]):
            if st["conclusion"]=="success" and (m:=re.fullmatch(r"Persist matrix (start|outcome) ([0-7])",st["name"])):
                i=int(j["name"].split("shard-")[-1].split(")")[0])
                G(a_name(m[1],runid,i,int(m[2])) in art,"persisted matrix artifact missing")
    for x in new_s:ss[x["slot"]]=x
    for x in new_o:oo[x["slot"]]=x
    return {"run":runid,"mode":req["mode"],"control":req["control"],"starts":len(new_s),"outcomes":len(new_o),"interruptions":len(new_s)-len(new_o),
        "artifacts":[{"name":n,"id":v["id"],"digest":v.get("digest"),"expires_at":v.get("expires_at")} for n,v in art.items() if n.startswith("matrix-")]}
def history(rows,until,include_current=False):
    old,h,d=legacy(rows);states={"scored":(dict(old["starts"]),dict(old["outcomes"])),"fake":({}, {})};waves=[];nonces=set()
    shas=guard.git("log","--reverse","--first-parent","--format=%H",LEGACY_HEAD+".."+until,"--",REQ).splitlines()
    for sha in shas:
        req=json.loads(guard.git("show",sha+":"+REQ));check_request(req,rows)
        G(req["nonce"] not in nonces,"replayed wave nonce");nonces.add(req["nonce"])
        rs=guard.match_runs(sha,WF);G(len(rs)==1,"missing/duplicate wave run")
        r=rs[0];runid=r["id"];G(r["run_attempt"]==1 and (r["status"]=="completed" or (include_current and runid==rid())),"unfinished/re-run wave")
        art=stable_inventory(runid);pn=a_name("plan",runid)
        if pn not in art:
            G(not any(x.startswith(("matrix-start-","matrix-outcome-")) for x in art),"missing wave plan")
            js=guard.pages(f"actions/runs/{runid}/jobs","jobs")
            G(not any(st["conclusion"]=="success" and st["name"].startswith("Persist matrix start") for j in js for st in j.get("steps",[])),"missing prior plan after start")
            continue
        p=matrix_archive(art[pn],"plan.json");s,o=states[req["mode"]]
        wave=inspect_wave(p,req,rows,s,o,art,runid);waves.append(wave)
    return {k:state_from(rows,*v) for k,v in states.items()},waves,h,d,nonces
def verify_invocation():
    G(os.environ.get("GITHUB_REPOSITORY")==guard.REPO and os.environ.get("GITHUB_REF")=="refs/heads/"+guard.BRANCH and os.environ.get("GITHUB_EVENT_NAME")=="push" and os.environ.get("GITHUB_RUN_ATTEMPT")=="1","untrusted invocation")
    ev=read(os.environ["GITHUB_EVENT_PATH"]);sha=os.environ["GITHUB_SHA"];before=ev["before"]
    G(ev["repository"]["id"]==guard.RID and ev["after"]==sha and not ev.get("forced") and guard.git("rev-parse","HEAD")==sha and guard.git("show","-s","--format=%P",sha)==before,"not one request commit")
    G(guard.git("diff","--name-only",before,sha)==REQ,"matrix request must be sole change")
    G(not guard.git("diff","--name-only",LEGACY_HEAD,sha,"--",REQUEST),"legacy request changed")
    return sha,before
def plan():
    sha,before=verify_invocation();rows=slots(guard.PACK);req=read(REQ);check_request(req,rows)
    control=req["control"];guard.git("merge-base","--is-ancestor",control,before)
    G(not guard.git("diff","--name-only",control,sha,"--",".",":(exclude)"+REQ),"control differs from qualified revision")
    # Only operational files may differ from the pinned scientific/transport driver.
    allowed={REQ,REQUEST,WF,"scripts/agent-tasks/progressive/matrix.py",".github/workflows/lean-progressive.yml","docs/benchmark/progressive/matrix.md"}
    G(set(guard.git("diff","--name-only",DRIVER,sha).splitlines())<=allowed,"scientific driver drift")
    off=[r for r in guard.match_runs(control,guard.OFFLINE) if r["conclusion"]=="success"]
    G(len(off)==1 and "offline-qualification" in guard.artifacts(off[0]["id"]),"control qualification absent")
    guard.candidate_proof()
    states,waves,h,d,nonces=history(rows,before)
    G(req["nonce"] not in nonces,"replayed wave nonce")
    state=states[req["mode"]];G(req["previous"]==state["checkpoint"],"wrong matrix checkpoint")
    prior_proof=[w for w in waves if w["mode"]=="fake" and w["control"]==READBACK_V1_CONTROL and w["run"]==READBACK_V1_PROOF]
    G(len(prior_proof)==1 and prior_proof[0]["interruptions"]==1 and prior_proof[0]["outcomes"]==2,"missing audited first readback proof")
    f=[w for w in waves if w["mode"]=="fake" and w["control"]==control]
    if req["mode"]=="scored":
        G(len(f)>=1 and f[-1]["outcomes"]>=4 and f[-1]["interruptions"]==0,"matrix cross-run readback resume proof absent for this control")
    shards=distribute(rows,state["starts"],req["width"],req["count"])
    ROOT.mkdir(parents=True,exist_ok=True)
    p={"run":rid(),"request":req,"driver":DRIVER,"manifest":MANIFEST,"base":state["checkpoint"],"shards":shards,
       "spacing":SPACING,"quota_remaining":None,"budgets":[1000]*len(shards),"fake_interrupt":False,
       "legacy_checkpoint":LEGACY_CHECKPOINT,"control_offline":off[0]["id"]}
    write(ROOT/"plan.json",p)
    print("MATRIX PLAN",req["mode"],"shards",len(shards),"slots",sum(map(len,shards)),"base",state["checkpoint"])
    print("MATRIX ALLOCATION",json.dumps(shards))
    print("MATRIX STATE",json.dumps({k:{n:v[n] for n in ("next","checkpoint")} for k,v in states.items()}))
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:
        print("matrix="+json.dumps({"shard":list(range(len(shards)))}),file=f)
        print("mode="+req["mode"],file=f)
def quota():
    p=read(ROOT/"plan.json");G(p["request"]["mode"]=="scored","wrong quota mode")
    log={};w=transport.Wire();w.gate(12*len(p["shards"])+12,log)
    rem=log["quota"]["remaining"];usable=rem-12
    counts=[len(x) for x in p["shards"]];total=sum(counts)
    p["budgets"]=[min(12*n,12+int((usable-12*len(counts))*n/total)) for n in counts];p["quota_remaining"]=rem
    G(sum(p["budgets"])<=usable,"unsafe quota split")
    write(ROOT/"plan.json",p)
    print("MATRIX QUOTA",rem,"reserved",sum(p["budgets"]),"workers",len(counts),"budgets",p["budgets"])
def setup():
    p,a=confirm_artifact(a_name("plan",rid()),"plan.json",rid(),"MATRIX_PLAN")
    G(p["request"]==read(REQ) and p["run"]==rid() and 0<=shard()<len(p["shards"]),"wrong sealed plan")
    ROOT.mkdir(parents=True,exist_ok=True)
    write(ROOT/"plan.json",p);write(ROOT/"local.json",{"starts":[],"outcomes":[],"used":0})
    print("SHARD PLAN",shard(),p["shards"][shard()],"budget",p["budgets"][shard()],"artifact",a["id"])
def prepare(n):
    p=read(ROOT/"plan.json");l=read(ROOT/"local.json");i=shard();ss=p["shards"][i]
    for name in ("plan.json","start.json","outcome.json","diagnostic.json"):
        (STATE/name).unlink(missing_ok=True)
    active=(n<len(ss) and len(l["starts"])==n and len(l["outcomes"])==n and l["used"]+12<=p["budgets"][i])
    if active:
        rec=expected_start(p,i,n,l["starts"],l["outcomes"])
        write(STATE/"start.json",rec)
        write(STATE/"plan.json",{"request":{k:v for k,v in rec.items() if k not in ("run","attempt")},"run":rid(),"driver":DRIVER,"pack_run":51665289906,"pack_artifact":17800352292})
    print("MATRIX SLOT",i,n,ss[n] if n<len(ss) else "-", "active",active,"used",l["used"])
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:
        print("active="+("yes" if active else "no"),file=f)
        print("crash="+("yes" if active and p["fake_interrupt"] and i==0 and n==0 else "no"),file=f)
def mark(n):
    p=read(ROOT/"plan.json");l=read(ROOT/"local.json");rec=read(STATE/"start.json")
    a,m=confirm_artifact(a_name("start",rid(),shard(),n),"start.json",rid(),"MATRIX_START")
    G(a==rec and a==expected_start(p,shard(),n,l["starts"],l["outcomes"]),"unverified matrix start")
    if p["request"]["mode"]=="scored":
        diag,_=confirm_artifact(a_name("diagnostic",rid(),shard(),n),"diagnostic.json",rid(),"MATRIX_DIAG")
        G(diag==read(STATE/"diagnostic.json") and diag["status"]=="ok" and diag["tool_exchange_verified"],"unverified matrix diagnostic")
    l["starts"].append(rec);write(ROOT/"local.json",l)
    print("MATRIX IMMUTABLE START VERIFIED",rec["slot"],m["id"])
def close(n):
    l=read(ROOT/"local.json");v=read(STATE/"outcome.json");a,m=confirm_artifact(a_name("outcome",rid(),shard(),n),"outcome.json",rid(),"MATRIX_OUTCOME")
    G(v==a and len(l["starts"])==n+1 and v["start_digest"]==digest(l["starts"][-1]),"unverified matrix outcome")
    l["outcomes"].append(v);write(ROOT/"local.json",l)
    print("MATRIX OUTCOME VERIFIED",v["slot"],v["status"],"generations",len(v["calls"]),"tokens",report.totals([v])["cumulative_tokens"],"cost",report.totals([v])["cost"],"artifact",m["id"])
def clock_check():
    c=http.client.HTTPSConnection("openrouter.ai",timeout=15)
    a=time.time()
    try:
        c.request("GET","/api/v1/models/"+MODEL+"/endpoints",headers={"Cache-Control":"no-cache","User-Agent":"HuGR-Lean-matrix-clock/1"})
        r=c.getresponse();b=time.time();dt=parsedate_to_datetime(r.getheader("Date")).timestamp()
        if r.status!=200 or dt-b < -1.5 or dt+1-a > 1.5:raise transport.Blocked("global_clock_not_verified")
        return b-a
    except (ValueError,TypeError,AttributeError,OSError,http.client.HTTPException):raise transport.Blocked("global_clock_not_verified") from None
    finally:c.close()
class PacedWire(transport.Wire):
    def generate(self,request,max_tokens=4096):
        p=read(ROOT/"plan.json");l=read(ROOT/"local.json");i=shard()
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
            l=read(ROOT/"local.json")
            if l["used"]>=p["budgets"][i]:raise transport.Blocked("matrix_quota_reservation_exhausted")
            l["used"]+=1;write(ROOT/"local.json",l)
            # Original four-second pacing remains a minimum. Record additional lane wait.
            w=round((time.monotonic()-start)*1000);result=super().generate(request,max_tokens)
            receipt=result["receipt"];receipt["pacing_ms"]=receipt.get("pacing_ms",0)+w
            receipt["matrix_lane"]={"shard":i,"width":len(p["shards"]),"window":target,"dispatch":actual,"spacing_seconds":SPACING}
            return result
        except transport.Blocked as e:return {"error":str(e),"receipt":{"pacing_ms":round((time.monotonic()-start)*1000)}}
def diagnose():
    p=read(ROOT/"plan.json");old=ROOT/"shard-diagnostic.json";transport.Wire=PacedWire
    if not old.exists():
        if not batch.diagnostics():raise SystemExit(2)
        write(old,read(STATE/"diagnostic.json"));return
    log={"kind":"unscored-matrix-route-recheck","status":"blocked","authenticated":False,"diagnostic_calls":[]}
    try:
        prior=read(old);G(prior["status"]=="ok" and prior["tool_exchange_verified"],"missing shard tool proof")
        w=PacedWire();w.gate(12,log);clock_check()
        log.update(status="ok",tool_exchange_verified=True,shard_probe_digest=digest(prior))
    except (transport.Blocked,ValueError) as e:log["reason"]=str(e)
    write(STATE/"diagnostic.json",log)
    print("MATRIX ROUTE RECHECK",log["status"],log.get("quota"),log.get("reason",""))
    if log["status"]!="ok":raise SystemExit(2)
def score():
    transport.Wire=PacedWire
    raise SystemExit(0 if batch.scored() else 2)
def aggregate():
    rows=slots(guard.PACK);states,waves,h,d,nonces=history(rows,os.environ["GITHUB_SHA"],True)
    s=states["scored"];fake=states["fake"]
    results={"study":STUDY,"manifest":MANIFEST,"driver":DRIVER,"legacy_checkpoint":LEGACY_CHECKPOINT,"waves":waves,
      "legacy_runs":h,"diagnostics":d,"scored_ledger":s["ledger"],"scored_checkpoint":s["checkpoint"],"fake_checkpoint":fake["checkpoint"],
      "next":{"scored":s["next"],"fake":fake["next"]},"untouched_slots":[x["slot"] for x in s["ledger"] if x["status"]=="unstarted"],"epochs":{},"outcomes":{}}
    for sid,r in s["outcomes"].items():
        results["outcomes"][sid]={"run":r["run"],"status":r["status"],"reason":r["reason"],"phases":r["phases"],"totals":report.totals([r])}
    legacy_rows=rows[:12];matrix_rows=rows[12:]
    for label,rr in (("all",rows),("serial_legacy",legacy_rows),("matrix",matrix_rows)):
        cohorts={}
        for c in ("main","stress"):
            selected=[r for r in rr if r["cohort"]==c]
            cohorts[c]={"all":report.describe(selected,s),"arms":{a:report.describe([r for r in selected if r["arm"]==a],s) for a in report.frozen.ARMS},
              "scenarios":{t:{a:report.describe([r for r in selected if r["task"]==t and r["arm"]==a],s) for a in report.frozen.ARMS} for t in sorted({r["task"] for r in selected})},
              "paired":report.pairs(selected,s)}
        results["epochs"][label]=cohorts
    # No pooled latency inference across serial and matrix epochs.
    ROOT.mkdir(parents=True,exist_ok=True);write(ROOT/"report.json",results)
    md=["# Progressive study: matrix epoch","",f"Scored starts {len(s['starts'])}/144; durable outcomes {len(s['outcomes'])}; fake outputs excluded.",
      "Serial legacy and paced matrix are different operational epochs; compare timing/cache only within epoch. Paired inference requires complete correct/grounded blocks.",
      f"Scored checkpoint {s['checkpoint']} NEXT {s['next']}.",
      f"Fake checkpoint {fake['checkpoint']} NEXT {fake['next']}.",""]
    for label,coh in results["epochs"].items():
        md.append("## "+label)
        for c,data in coh.items():
            md.append(c+" statuses "+str(data["all"]["all_statuses"])+"; paired correct blocks "+str(len(data["paired"]["matched_correct"])))
            for a,v in data["arms"].items():md.append(f"{a}: scheduled {v['scheduled']}, started {v['starts']}, correct {v['qualified_correct']}, tokens {v['cumulative_tokens']}, cost {v['cost']}")
    md.append("Artifacts are immutable and retention-limited; report.json lists artifact IDs, digests and expiration dates. Preserve before expiration.")
    (ROOT/"report.md").write_text("\n".join(md)+"\n")
    print("\n".join(md));print("MATRIX UNTOUCHED",json.dumps(results["untouched_slots"]));print("MATRIX NEXT",s["next"],s["checkpoint"],"FAKE",fake["next"],fake["checkpoint"])
def readback_selftest():
    from unittest.mock import patch
    base={"id":1,"name":"a","digest":"sha256:"+"1"*64,"expired":False,"size_in_bytes":100,
      "expires_at":"2027-03-24T00:00:00Z","workflow_run":{"id":7,"repository_id":guard.RID,
      "head_repository_id":guard.RID,"head_branch":guard.BRANCH,"head_sha":"a"*40}}
    def rejects(fn):
        try:fn()
        except ValueError:return
        raise AssertionError("integrity error was accepted")
    assert len(merge_rows([base,dict(base)],7))==1
    key=artifact_core(base)
    # Ancillary metadata may not be synchronized; same ID/name/digest/run/head
    # and independently verified archive bytes constitute the immutable identity.
    assert artifact_core(dict(base,size_in_bytes=101,expires_at="2027-03-25T00:00:00Z"))==key
    assert verify_named_index({"artifacts":[base],"total_count":1},key)==base
    for result in ({"artifacts":[base,dict(base)],"total_count":2},{"artifacts":[base],"total_count":2},{"artifacts":[],"total_count":0}):
        try:verify_named_index(result,key)
        except ArtifactPending:pass
        else:raise AssertionError("unstable exact-name index accepted")
    rejects(lambda:verify_named_index({"artifacts":[base,dict(base,id=2)],"total_count":2},key))
    rejects(lambda:verify_named_index({"artifacts":[dict(base,digest="sha256:"+"2"*64)],"total_count":1},key))
    rejects(lambda:merge_rows([base,dict(base,id=2)],7))
    rejects(lambda:merge_rows([base,dict(base,name="b")],7))
    rejects(lambda:merge_rows([base,dict(base,digest="sha256:"+"2"*64)],7))
    rejects(lambda:merge_rows([dict(base,expired=True)],7))
    metas=[dict(base,id=i,name=str(i)) for i in range(1,102)]
    def pages(path):
        page=int(path.rsplit("=",1)[1]);return {"total_count":101,"artifacts":metas[:100] if page==1 else metas[99:]}
    with patch.object(guard,"api",side_effect=pages),patch.object(time,"sleep"):
        assert len(stable_inventory(7))==101
    def changing(path):
        page=int(path.rsplit("=",1)[1]);return {"total_count":101,"artifacts":metas[:100] if page==1 else metas[99:100]}
    with patch.object(guard,"api",side_effect=changing),patch.object(time,"sleep"):
        rejects(lambda:stable_inventory(7))
    with patch.object(subprocess,"run",side_effect=[subprocess.CompletedProcess([],1,b"",b"gh: Not Found (HTTP 404)"),subprocess.CompletedProcess([],0,b"ok",b"")]),patch.object(time,"sleep"):
        assert wait_read(lambda t:gh_read("actions/artifacts/1/zip",t))==b"ok"
    with patch.object(subprocess,"run",return_value=subprocess.CompletedProcess([],1,b"",b"gh: Forbidden (HTTP 403)")) as spy:
        rejects(lambda:wait_read(lambda t:gh_read("actions/artifacts/1/zip",t)))
        assert spy.call_count==1
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,"w") as z:z.writestr("start.json",'{"ok":true}')
    raw=buf.getvalue();m=dict(base,digest="sha256:"+hashlib.sha256(raw).hexdigest())
    assert verify_zip(m,"start.json",raw)=={"ok":True}
    rejects(lambda:verify_zip(base,"start.json",raw))
    rejects(lambda:verify_zip(m,"different.json",raw))
    print("MATRIX READBACK SECRETLESS: overlap accepted only for exact identity and full stable count, filtered same-identity count drift waits, ancillary metadata is not identity, conflicts/expiry/digest/403 rejected, bounded 404 recovery passed")
def selftest():
    readback_selftest()
    rows=slots(Path(sys.argv[2]));m={slot_id(r):(r["cohort"],r["task"],r["repetition"]) for r in rows};x=distribute(rows,{},20,144);G(sum(map(len,x))==144 and len(x)==20 and all(len(z)<=8 for z in x),"bad matrix distribution")
    for ids in x:
        for i in range(0,len(ids),4):G(len({m[s] for s in ids[i:i+4]})==1,"split block")
    print("MATRIX SECRETLESS DISTRIBUTION 144 unique slots / 20 shards / frozen blocks")
if __name__=="__main__":
    cmd=sys.argv[1];f={"plan":plan,"quota":quota,"setup":setup,"diagnose":diagnose,"score":score,"aggregate":aggregate,"selftest":selftest,"clock":clock_check,"fake":lambda:sys.exit(0 if batch.fake() else 2)}
    if cmd in ("prepare","mark","close"):globals()[cmd](int(sys.argv[2]))
    else:f[cmd]()
