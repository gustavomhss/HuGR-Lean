"""Conversation-only hosted journal. Operational scaffold adapted from HuGR-Lean 85f84d2b37ac727b5ae1c227aff041800da0fd27 scripts/agent-tasks/discovery/infra.py (MIT); separate namespace, schedule, probe, proof, quotas and outcome classification."""
import hashlib,io,json,os,re,subprocess,sys,time,zipfile
from pathlib import Path
from urllib.parse import quote
import campaign
REPO="gustavomhss/HuGR-Lean";BRANCH="codex/lean-conversation-qualification";RID=1409168048
ACTOR="gustavomhss"
STUDY="conversation-v1";PREP="9fbcd37c4e896a7a7bbb3dc8b76a9b0a87ae4a72"
REFERENCE="9fa34a154b4771bcae4b0a8bbd0059212778d180"
MANIFEST="ec252fc8c085369e278678b5dad2df79c7da4b0f280340d34be3cf00694ec471"
SCHEDULE="c7b76e5b8c66cc32ae1c1215c314403b2f9c1c84e55be6168cee0109cba989f6"
QUAL_RUN=51735303181;QUAL_ART=17828457331
QUAL_SHA="sha256:3af2934a954e51fd057e3913a113d807e1b258856cace12d4722c05b0cb88e36"
REQ="scripts/agent-tasks/conversation/collect-request.json"
WF=".github/workflows/lean-conversation-qualification-collect.yml";OFFLINE=".github/workflows/lean-conversation-qualification.yml"
STATE=Path(os.environ["RUNNER_TEMP"])/"conversation-qualification-state";PACK=STATE/"fixed"/"pack"
SPACING=8;WINDOW=.20;MAX_WIDTH=20;MAX_SLOTS=8
def G(ok,msg):
    if not ok:raise ValueError(msg)
def digest(v):return hashlib.sha256(json.dumps(v,sort_keys=True,separators=(",",":"),ensure_ascii=False).encode()).hexdigest()
def read(p):return json.loads(Path(p).read_text())
def write(p,v):
    p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
    tmp=p.with_suffix(p.suffix+".tmp");tmp.write_text(json.dumps(v,ensure_ascii=False,indent=2,sort_keys=True)+"\n");tmp.replace(p)
def cmd(*argv):return subprocess.check_output(argv,timeout=120)
def git(*args):return cmd("git",*args).decode().strip()
def api(suffix):return json.loads(cmd("gh","api","repos/"+REPO+"/"+suffix))
def pages(suffix,key):
    sep="&" if "?" in suffix else "?";out=[]
    for n in range(1,101):
        page=api(suffix+sep+"per_page=100&page="+str(n))[key];out+=page
        if len(page)<100:return out
    raise ValueError("history page limit")
def match_runs(sha,path):
    return [r for r in pages("actions/runs?event=push&head_sha="+sha,"workflow_runs")
            if r.get("path")==path and r["head_sha"]==sha and r["head_branch"]==BRANCH
            and r["repository"]["id"]==RID and r["head_repository"]["id"]==RID]
def rid():return int(os.environ["GITHUB_RUN_ID"])
def shard():return int(os.environ["CONVERSATION_SHARD"])
def name(kind,run,i=None,n=None):return f"conversation-{kind}-{run}"+(f"-{i}-{n}" if i is not None else "")
def sid(row):return row["slot"]
def rows():
    r=list(campaign.schedule());raw=(json.dumps(r,indent=2)+"\n").encode()
    G(len(r)==len({sid(x) for x in r})==128 and sum(len(x['order']) for x in r)==192 and hashlib.sha256(raw).hexdigest()==SCHEDULE,"frozen schedule mismatch")
    return r
def checkpoint(s,o):return digest({"study":STUDY,"schedule":SCHEDULE,
    "starts":sorted((k,digest(v)) for k,v in s.items()),"outcomes":sorted((k,digest(v)) for k,v in o.items())})
def local_checkpoint(p,i,s,o):return digest({"study":STUDY,"base":p["base"],"shard":i,"starts":[digest(x) for x in s],"outcomes":[digest(x) for x in o]})
class ArtifactPending(Exception):
    """Only a 404 or not-yet-indexed exact name can enter bounded readback wait."""
def gh_read(path,deadline):
    left=deadline-time.monotonic()
    G(left>0,"artifact readback deadline")
    r=subprocess.run(["gh","api","repos/"+REPO+"/"+path],capture_output=True,timeout=min(30,left),check=False)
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
      and v.get("repository_id")==RID and v.get("head_repository_id")==RID
      and v.get("head_branch")==BRANCH,"invalid/expired artifact identity")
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
        v=api(f"actions/runs/{runid}/artifacts?per_page=100&page={page}")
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
def archive(meta,filename):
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

def initial_qualification():
    r=api("actions/runs/"+str(QUAL_RUN))
    G(r["head_sha"]==PREP and r["conclusion"]=="success" and r["head_branch"]==BRANCH and r["repository"]["id"]==RID,"initial qualification run mismatch")
    meta=stable_inventory(QUAL_RUN)["conversation-offline"]
    G(meta["id"]==QUAL_ART and meta["digest"]==QUAL_SHA,"initial qualification archive mismatch")
    blob=wait_read(lambda end:gh_read(f"actions/artifacts/{QUAL_ART}/zip",end))
    G("sha256:"+hashlib.sha256(blob).hexdigest()==QUAL_SHA,"initial qualification ZIP digest")
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        G("schedule.json" in z.namelist() and z.getinfo("schedule.json").file_size<100000,"missing schedule")
        raw=z.read("schedule.json")
        G(hashlib.sha256(raw).hexdigest()==SCHEDULE and json.loads(raw)==rows(),"schedule qualification drift")
def check_request(req):
    G(set(req)=={"study","prep","reference","manifest","schedule","control","mode","previous","nonce","width","count"},"invalid request fields")
    G((req["study"],req["prep"],req["reference"],req["manifest"],req["schedule"])==(STUDY,PREP,REFERENCE,MANIFEST,SCHEDULE),"wrong experiment")
    G(req["mode"] in ("fake","scored","diagnostic") and re.fullmatch("[a-f0-9]{40}",req["control"]) and re.fullmatch("[a-f0-9]{64}",req["previous"]) and re.fullmatch("[a-f0-9]{16,64}",req["nonce"]),"bad revision, mode, checkpoint or nonce")
    G(type(req["width"]) is int and 1<=req["width"]<=MAX_WIDTH and type(req["count"]) is int and 1<=req["count"]<=128,"bad width/count")
def distribute(r,starts,width,count):
    by={}
    for row in r:
        if sid(row) not in starts:by.setdefault((row["task"],row["order"],row["repetition"]),[]).append(sid(row))
    selected=[];total=0
    for block in by.values():
        if total+len(block)>count:break
        selected.append(block);total+=len(block)
    G(total>0,"no untouched allocation")
    shards=[[] for _ in range(min(width,len(selected)))]
    for i,x in enumerate(selected):shards[i%len(shards)].extend(x)
    G(all(len(x)<=MAX_SLOTS for x in shards) and len({x for ss in shards for x in ss})==total,"bad allocation")
    return shards
def expected_start(p,i,n,s,o):
    row=next(r for r in rows() if sid(r)==p["shards"][i][n])
    return {"study":STUDY,"prep":PREP,"reference":REFERENCE,"manifest":MANIFEST,"schedule":SCHEDULE,
        "control":p["request"]["control"],"row":row,"row_digest":digest(row),"slot":sid(row),"mode":p["request"]["mode"],
        "previous":local_checkpoint(p,i,s,o),"nonce":digest({"wave":p["request"]["nonce"],"slot":sid(row)}),"run":p["run"],"attempt":1}
def check_plan(p,req,s,run):
    check_request(req)
    expected=[] if req["mode"]=="diagnostic" else distribute(rows(),s,req["width"],req["count"])
    G(p["request"]==req and p["run"]==run and p["base"]==req["previous"] and p["shards"]==expected,"plan allocation mismatch")
    G(p["spacing"]==SPACING and p["study"]==STUDY and len(p["budgets"])==len(p["shards"]),"plan route or policy drift")
    if req["mode"]=="scored":
        G(type(p["quota_remaining"]) is int and all(type(b) is int and b>=12 for b in p["budgets"]) and sum(p["budgets"])<=p["quota_remaining"]-12,"unsafe quota budget")
def state(s,o):
    ids=[sid(x) for x in rows()]
    G(set(s)<=set(ids) and set(o)<=set(s),"out-of-study record")
    return {"starts":s,"outcomes":o,"checkpoint":checkpoint(s,o),"next":next((x for x in ids if x not in s),None),
        "ledger":[{"slot":x,"status":o[x]["status"] if x in o else "interrupted" if x in s else "unstarted"} for x in ids]}
def inspect(p,req,s,o,art,run):
    G(p["base"]==checkpoint(s,o),"prior checkpoint mismatch");check_plan(p,req,s,run)
    ns=[];no=[];seen=set()
    for i,assigned in enumerate(p["shards"]):
        ls=[];lo=[];closed=False
        for n,x in enumerate(assigned):
            sn=name("start",run,i,n);on=name("outcome",run,i,n)
            if sn not in art:
                G(on not in art,"outcome without start");closed=True;continue
            G(not closed and x not in s and x not in seen,"duplicate or out-of-order start")
            rec=archive(art[sn],"start.json");G(rec==expected_start(p,i,n,ls,lo),"start record mismatch")
            if req["mode"]=="scored":
                dn=name("diagnostic",run,i,n);G(dn in art,"missing scored gate")
                q=archive(art[dn],"diagnostic.json");G(q["status"]=="ok" and q["authenticated"] and q["probe_digest"]==p["probe_digest"],"scored gate proof mismatch")
            ls.append(rec);ns.append(rec);seen.add(x)
            if on not in art:closed=True;continue
            y=archive(art[on],"outcome.json")
            G(y["slot"]==x and y["study"]==STUDY and y["schedule"]==SCHEDULE and y["control"]==req["control"] and y["start_digest"]==digest(rec)
              and y["assignment"]==rec["row"] and y["mode"]==req["mode"] and y["run"]==run and y["status"] in ("complete","strict_failed","provider_interrupted","incomplete","harness_fault"),"outcome record mismatch")
            G(len(y["calls"])<=10 and y["tool_calls"]<=12 and len(y["phases"])<=len(rec["row"]["order"]) and all(v["key"]==rec["row"]["order"][j] for j,v in enumerate(y["phases"])),"budget/phase evidence mismatch")
            lo.append(y);no.append(y)
            if y["status"] in ("provider_interrupted","harness_fault"):closed=True
    known={name(k,run,i,n) for i,x in enumerate(p["shards"]) for n in range(len(x)) for k in ("start","outcome")}
    G(all(n in known for n in art if n.startswith(("conversation-start-","conversation-outcome-"))),"unexpected artifact")
    for j in pages(f"actions/runs/{run}/jobs","jobs"):
        for st in j.get("steps",[]):
            if st["conclusion"]=="success" and (m:=re.fullmatch(r"Persist conversation (start|outcome) ([0-7])",st["name"])):
                i=int(j["name"].split("conversation-shard-")[-1]);G(name(m[1],run,i,int(m[2])) in art,"previously uploaded artifact missing")
    for v in ns:s[v["slot"]]=v
    for v in no:o[v["slot"]]=v
    return {"run":run,"mode":req["mode"],"control":req["control"],"width":len(p["shards"]),"starts":len(ns),"outcomes":len(no),"interruptions":len(ns)-len(no),
      "artifacts":[{"name":k,"id":v["id"],"digest":v["digest"],"expires_at":v["expires_at"]} for k,v in art.items() if k.startswith("conversation-")]}
def history(until,include_current=False):
    states={"fake":({},{}),"scored":({},{})};waves=[];nonces=set()
    shas=git("log","--reverse","--first-parent","--format=%H",PREP+".."+until,"--",REQ).splitlines()
    for sha in shas:
        req=json.loads(git("show",sha+":"+REQ));check_request(req)
        G(req["nonce"] not in nonces,"replayed wave nonce");nonces.add(req["nonce"])
        runs=match_runs(sha,WF);G(len(runs)==1,"missing or duplicate request run");r=runs[0];run=r["id"]
        G(r["actor"]["login"]==ACTOR and r["run_attempt"]==1 and (r["status"]=="completed" or (include_current and run==rid())),"unexpected actor, unfinished or rerun wave")
        a=stable_inventory(run);pn=name("plan",run)
        if pn not in a:
            G(not any(k.startswith(("conversation-start-","conversation-outcome-","conversation-probe-start-","conversation-probe-result-")) for k in a),"missing plan after start")
            G(not any(x["conclusion"]=="success" and x["name"].startswith("Persist conversation start") for j in pages(f"actions/runs/{run}/jobs","jobs") for x in j.get("steps",[])),"missing plan with published start")
            continue
        p=archive(a[pn],"wave-plan.json")
        if req["mode"]=="diagnostic":
            s,o=states["scored"];check_plan(p,req,s,run);G(p["base"]==checkpoint(s,o),"diagnostic checkpoint")
            dn=name("probe-start",run);on=name("probe-result",run)
            G(not any(k.startswith(("conversation-start-","conversation-outcome-")) for k in a),"diagnostic contaminated scored history")
            started=dn in a;done=on in a;G(not done or started,"probe outcome without start")
            d=archive(a[dn],"probe-start.json") if started else None
            if d:G(d["study"]==STUDY and d["request"]==req and d["run"]==run,"probe start identity")
            v=archive(a[on],"probe-result.json") if done else None
            if v:G(v["study"]==STUDY and v["run"]==run and v["start_digest"]==digest(d) and len(v["calls"])<=10 and v["status"] in ("ok","blocked"),"probe result identity")
            waves.append({"run":run,"mode":"diagnostic","control":req["control"],"width":0,"starts":int(started),"outcomes":int(done),"interruptions":int(started and not done),"probe":v,
               "artifacts":[{"name":k,"id":v["id"],"digest":v["digest"],"expires_at":v["expires_at"]} for k,v in a.items() if k.startswith("conversation-")]})
            continue
        s,o=states[req["mode"]];waves.append(inspect(p,req,s,o,a,run))
    result={k:state(*v) for k,v in states.items()}
    G(sum(len(x["calls"]) for x in result["scored"]["outcomes"].values())<=1280,"campaign request cap exceeded")
    return result,waves,nonces
def verify_invocation():
    G(os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")=="refs/heads/"+BRANCH and os.environ.get("GITHUB_ACTOR")==ACTOR and os.environ.get("GITHUB_EVENT_NAME")=="push" and os.environ.get("GITHUB_RUN_ATTEMPT")=="1","untrusted invocation")
    ev=read(os.environ["GITHUB_EVENT_PATH"]);sha=os.environ["GITHUB_SHA"];before=ev["before"]
    G(ev["repository"]["id"]==RID and ev["sender"]["login"]==ACTOR and ev["after"]==sha and not ev.get("forced") and git("rev-parse","HEAD")==sha and git("show","-s","--format=%P",sha)==before,"not an owner-authorized single request commit")
    G(git("diff","--name-only",before,sha)==REQ,"request must be the sole change")
    return sha,before
def audit_history():
    st,waves,_=history(git("rev-parse","HEAD"))
    for k,v in st.items():print("CONVERSATION VERIFIED CHECKPOINT",k,v["next"],v["checkpoint"],"starts",len(v["starts"]),"outcomes",len(v["outcomes"]))

def plan():
    G(not os.environ.get("OPENROUTER_API_KEY"),"secret in planner")
    sha,before=verify_invocation();req=read(REQ);check_request(req);control=req["control"]
    git("merge-base","--is-ancestor",control,before)
    G(not git("diff","--name-only",control,sha,"--",".",":(exclude)"+REQ),"control drift from tested revision")
    G(not git("diff","--name-only",PREP,sha,"--","scripts/agent-tasks/conversation/campaign.py","scripts/agent-tasks/conversation/check.py"),"frozen study/controller drift")
    G(all(x.startswith(("docs/benchmark/conversation/","scripts/agent-tasks/conversation/",".github/workflows/lean-conversation-qualification")) for x in git("diff","--name-only",PREP,sha).splitlines()),"out of scope change")
    G(git("-C","reference","rev-parse","HEAD")==REFERENCE,"reference controller drift")
    initial_qualification();campaign.ref.frozen.verify(PACK)
    off=[r for r in match_runs(control,OFFLINE) if r["conclusion"]=="success"]
    G(len(off)==1 and "conversation-offline" in stable_inventory(off[0]["id"]),"exact control lacks offline qualification")
    st,waves,nonces=history(before);G(req["nonce"] not in nonces,"replay nonce")
    x=st["scored" if req["mode"]=="diagnostic" else req["mode"]];G(req["previous"]==x["checkpoint"],"wrong prior checkpoint")
    fake=[w for w in waves if w["mode"]=="fake"]
    if req["mode"]!="fake":
        G(len(fake)>=2 and fake[0]["interruptions"]==1 and fake[0]["outcomes"]>=4
          and fake[-1]["control"]==control and fake[-1]["outcomes"]>=4 and fake[-1]["interruptions"]==0,"missing cold fake recovery proof")
    probes=[w for w in waves if w["mode"]=="diagnostic" and w["starts"]]
    if req["mode"]=="diagnostic":
        G(req["count"]==req["width"]==1 and not probes and not x["starts"],"duplicate or invalid diagnostic")
    if req["mode"]=="scored":
        G(len(probes)==1 and probes[0]["control"]==control and probes[0]["probe"] and probes[0]["probe"]["status"]=="ok","qualified unforced multistep diagnostic absent")
    shards=[] if req["mode"]=="diagnostic" else distribute(rows(),x["starts"],req["width"],req["count"])
    p={"study":STUDY,"run":rid(),"request":req,"base":x["checkpoint"],"shards":shards,"spacing":SPACING,
       "quota_remaining":None,"budgets":[1000]*len(shards),"fake_interrupt":req["mode"]=="fake" and not fake,"offline_run":off[0]["id"],
       "probe_digest":digest(probes[0]["probe"]) if req["mode"]=="scored" else None}
    write(STATE/"wave-plan.json",p)
    print("CONVERSATION PLAN",req["mode"],"workers",len(shards),"slots",sum(map(len,shards)),"checkpoint",x["checkpoint"])
    print("CONVERSATION ALLOCATION",json.dumps(shards));print("CONVERSATION STATE",json.dumps({k:{"next":v["next"],"checkpoint":v["checkpoint"],"starts":len(v["starts"]),"outcomes":len(v["outcomes"])} for k,v in st.items()}))
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:
        print("matrix="+json.dumps({"shard":list(range(len(shards))) or [0]}),file=f);print("mode="+req["mode"],file=f)
if __name__=="__main__":
    if sys.argv[1:]==["plan"]:plan()
    elif sys.argv[1:]==["audit-history"]:audit_history()
    elif sys.argv[1:]==["verify-pack"]:
        campaign.ref.frozen.verify(PACK);rows();print("CONVERSATION FIXED PACK AND SCHEDULE VERIFIED")
    else:raise ValueError("unknown infra command")
