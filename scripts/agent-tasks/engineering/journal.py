"""Hosted real-engineering ledger. Adapted from audited #314 (MIT), independent IDs and checkpoint."""
import hashlib,io,json,os,re,subprocess,sys,time,zipfile
from pathlib import Path
from urllib.parse import quote
import runtime as r
import design
from workspace import permitted,MAX_PATCH
REPO="gustavomhss/HuGR-Lean";BRANCH="codex/lean-real-engineering";RID=1409168048;ACTOR="gustavomhss"
STUDY=design.STUDY;BASE="d0518999bdf4c6414a072c5cf52c20af04e8bb92";REFERENCE="9fa34a154b4771bcae4b0a8bbd0059212778d180"
REQ="scripts/agent-tasks/engineering/collect-request.json";WF=".github/workflows/lean-real-engineering-collect.yml";CTRLWF=".github/workflows/lean-real-engineering-controller.yml"
STATE=Path(os.environ["RUNNER_TEMP"])/"engineering-collection";SPACING=8;WINDOW=.20;MAX_WIDTH=20;MAX_SLOT=4;MAX_GENERATIONS=20
G=r.G;digest=r.digest
def write(path,v):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True);tmp=path.with_suffix(path.suffix+'.tmp');tmp.write_text(json.dumps(v,indent=2,sort_keys=True)+'\n');tmp.replace(path)
def read(p):return json.loads(Path(p).read_text())
def cmd(*argv):return subprocess.check_output(argv,timeout=120)
def git(*args):return cmd("git",*args).decode().strip()
def api(suffix):return json.loads(cmd("gh","api","repos/"+REPO+"/"+suffix))
def pages(suffix,key):
    sep="&" if "?" in suffix else "?";out=[]
    for n in range(1,101):
        p=api(suffix+sep+"per_page=100&page="+str(n))[key];out+=p
        if len(p)<100:return out
    raise ValueError("history pages")
def match_runs(sha,path):
    return [x for x in pages("actions/runs?event=push&head_sha="+sha,"workflow_runs") if x.get("path")==path and x["head_sha"]==sha
      and x["head_branch"]==BRANCH and x["repository"]["id"]==RID and x["head_repository"]["id"]==RID]
def rid():return int(os.environ["GITHUB_RUN_ID"])
def shard():return int(os.environ["ENGINEERING_SHARD"])
def name(kind,run,i=None,n=None):return f"engineering-{kind}-{run}"+(f"-{i}-{n}" if i is not None else "")
def checkpoint(mode,s,o):return digest({"study":STUDY,"hashes":design.hashes(),"mode":mode,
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


def control_proof():
    proof=read(r.ROOT/"controller-proof.json");G(proof["study"]==STUDY and proof["hashes"]==design.hashes(),"controller proof pack drift")
    G(set(proof["cases"])=={x["id"] for x in r.TASKS},"missing controller proof")
    paths=["runtime.py","workspace.py","context.py","driver.py","bridge.py","qualify_controller.py","verify_pack.py","design.py","pack.json","tasks.json","schedule.json"]
    for task,pin in proof["cases"].items():
        runs=match_runs(pin["head"],CTRLWF);G(len(runs)==1 and runs[0]["id"]==pin["run"] and runs[0]["status"]=="completed" and runs[0]["run_attempt"]==1,"controller run drift")
        jobs=pages(f"actions/runs/{pin['run']}/jobs","jobs")
        G(sum(j["name"]=="controller-"+task and j["conclusion"]=="success" for j in jobs)==1,"no successful scripted controller")
        # Controller qualification artifact is from this same branch and binds
        # observed tool/evaluator semantics, without any provider inference.
        m=stable_inventory(pin["run"])[f"engineering-controller-{task}-{pin['run']}"]
        G(m["id"]==pin["artifact"] and m["digest"]==pin["sha256"],"controller archive pin")
        q=archive(m,"controller.json")
        G(q["task"]==task and q["status"]=="qualified" and not q["no_change"]["success"] and
          set(q["arms"])==set(design.ARMS) and all(v["status"]=="solved" and v["fault"] is None and v["public_test_runs"]==2 and len(v["commands"])==2 for v in q["arms"].values()),"invalid controller proof")
        for n in paths:
            old=cmd("git","show",pin["head"]+":scripts/agent-tasks/engineering/"+n)
            G(old==(r.ROOT/n).read_bytes(),"controller differs from qualified source "+n)
    return proof
def check_request(q):
    G(set(q)=={"study","base","control","hashes","mode","previous","nonce","width","count"},"request fields")
    G(q["study"]==STUDY and q["base"]==BASE and q["hashes"]==design.hashes(),"wrong study identity")
    G(q["mode"] in ("fake","pilot","scored") and re.fullmatch("[a-f0-9]{40}",q["control"]) and re.fullmatch("[a-f0-9]{64}",q["previous"]) and re.fullmatch("[a-f0-9]{16,64}",q["nonce"]),"bad request")
    G(type(q["width"]) is int and 1<=q["width"]<=MAX_WIDTH and type(q["count"]) is int and 1<=q["count"]<=72,"bad wave bounds")
def distribute(mode,starts,width,count):
    rows=[x for x in design.rows(mode) if x["slot"] not in starts]
    by={}
    for x in rows:by.setdefault(x["slot"] if mode=="pilot" else x["block"],[]).append(x)
    selected=[];n=0
    for block in by.values():
        if n+len(block)>count or len(selected)>=width:break
        selected.append(block);n+=len(block)
    G(n>0 and n<=count and all(0<len(x)<=MAX_SLOT for x in selected),"empty or oversized allocation")
    return [[a["slot"] for a in x] for x in selected]
def expected_start(p,i,n,s,o):
    slot=p["shards"][i][n];row=next(x for x in design.rows(p["request"]["mode"]) if x["slot"]==slot)
    return {"study":STUDY,"hashes":design.hashes(),"control":p["request"]["control"],"mode":p["request"]["mode"],
        "row":row,"row_digest":digest(row),"slot":slot,"previous":local_checkpoint(p,i,s,o),
        "nonce":digest({"wave":p["request"]["nonce"],"slot":slot}),"run":p["run"],"attempt":1}
def check_plan(p,q,s,run):
    check_request(q)
    G(p["request"]==q and p["run"]==run and p["base"]==q["previous"] and p["shards"]==distribute(q["mode"],s,q["width"],q["count"]),"allocation drift")
    G(p["study"]==STUDY and p["spacing"]==SPACING and p["budgets"]==[MAX_GENERATIONS*len(x) for x in p["shards"]],"quota reservation drift")
    if q["mode"]!="fake":
        G(type(p["quota_remaining"]) is int and sum(p["budgets"])+12<=p["quota_remaining"],"unsafe quota plan")
def check_outcome(o,start):
    G(o["study"]==STUDY and o["hashes"]==design.hashes() and o["control"]==start["control"] and o["mode"]==start["mode"] and o["run"]==start["run"] and o["slot"]==start["slot"]
      and o["start_digest"]==digest(start) and o["result"]["assignment"]==start["row"],"outcome/start identity")
    result=o["result"];patch=o["patch"]
    G(result["patch_sha256"]==digest(patch) and result["changed_files"]==len(patch),"candidate patch digest")
    if start["mode"]=="fake":G(result["status"]=="fake_complete" and patch==[] and result["calls"]==[],"fake contamination");return
    G(result["status"] in ("solved","not_solved","unadjudicated") and result["generations"]==len(result["calls"])<=MAX_GENERATIONS and result["tool_calls"]<=40 and result["public_test_runs"]<=8,"outcome budget")
    t=r.task(start["row"]["task"])
    G(len({x["path"] for x in patch})==len(patch)<=24 and all(permitted(t,x["path"]) for x in patch) and sum(len(x["data"] or "") for x in patch)<=MAX_PATCH,"candidate scope")
    G((result["status"]=="solved")==bool((result["grade"] or {}).get("success")),"grade status drift")
    for c in result["calls"]:
        usage=c.get("usage") or {};G(usage.get("cost") in (None,0),"nonzero cost")
        if c.get("model"):G(c["model"]=="nvidia/nemotron-3.5-lightning:free" and c.get("provider")=="Nvidia","provider drift")
def state(mode,s,o):
    rows=design.rows(mode);G(set(o)<=set(s)<={x["slot"] for x in rows},"out-of-study slot")
    return {"starts":s,"outcomes":o,"checkpoint":checkpoint(mode,s,o),"next":next((x["slot"] for x in rows if x["slot"] not in s),None)}
def inspect(p,q,s,o,a,run):
    mode=q["mode"];G(p["base"]==checkpoint(mode,s,o),"global checkpoint mismatch");check_plan(p,q,s,run)
    ns=[];no=[];seen=set()
    for i,ss in enumerate(p["shards"]):
        ls=[];lo=[];closed=False
        for n,slot in enumerate(ss):
            sk=name("start",run,i,n);ok=name("outcome",run,i,n)
            if sk not in a:G(ok not in a,"outcome without start");closed=True;continue
            G(not closed and slot not in s and slot not in seen,"duplicate/out-of-order start")
            start=archive(a[sk],"start.json")
            G(start==expected_start(p,i,n,ls,lo),"start checkpoint")
            if mode!="fake":
                gk=name("gate",run,i,n);G(gk in a,"scored start missing gate")
                g=archive(a[gk],"gate.json");G(g["status"]=="ok" and g["authenticated"] and g["slot"]==slot and g["quota"]["remaining"]>=20,"bad live gate")
            ls.append(start);ns.append(start);seen.add(slot)
            if ok not in a:closed=True;continue
            out=archive(a[ok],"outcome.json");check_outcome(out,start);lo.append(out);no.append(out)
            if out["result"].get("termination") in ("provider_interrupted","adapter_fault","harness_fault") or out["result"].get("fault"):closed=True
    expected={name(k,run,i,n) for i,ss in enumerate(p["shards"]) for n in range(len(ss)) for k in ("start","outcome")}
    G(all(k in expected for k in a if k.startswith(("engineering-start-","engineering-outcome-"))),"unallocated record")
    for job in pages(f"actions/runs/{run}/jobs","jobs"):
        for step in job.get("steps",[]):
            if step["conclusion"]=="success" and (m:=re.fullmatch(r"Persist engineering (start|outcome) ([0-3])",step["name"])):
                i=int(job["name"].split("engineering-shard-")[-1]);G(name(m[1],run,i,int(m[2])) in a,"previous uploaded evidence missing")
    for x in ns:s[x["slot"]]=x
    for x in no:o[x["slot"]]=x
    return {"run":run,"mode":mode,"control":q["control"],"starts":len(ns),"outcomes":len(no),"orphans":len(ns)-len(no),"width":len(p["shards"]),
      "artifacts":[{"name":k,"id":v["id"],"digest":v["digest"],"expires_at":v["expires_at"]} for k,v in a.items() if k.startswith("engineering-")]}
def history(until,include_current=False):
    data={m:({}, {}) for m in ("fake","pilot","scored")};waves=[];nonces=set()
    for sha in git("log","--reverse","--first-parent","--format=%H",BASE+".."+until,"--",REQ).splitlines():
        q=json.loads(git("show",sha+":"+REQ));check_request(q);G(q["nonce"] not in nonces,"nonce replay");nonces.add(q["nonce"])
        runs=match_runs(sha,WF);G(len(runs)==1,"missing or duplicate request workflow")
        rr=runs[0];run=rr["id"];G(rr["actor"]["login"]==ACTOR and rr["run_attempt"]==1 and (rr["status"]=="completed" or include_current and run==rid()),"unfinished/repeated run")
        a=stable_inventory(run);pn=name("plan",run)
        if pn not in a:
            G(not any(k.startswith(("engineering-start-","engineering-outcome-")) for k in a),"plan absent after start")
            G(not any(x["conclusion"]=="success" and x["name"].startswith("Persist engineering start") for j in pages(f"actions/runs/{run}/jobs","jobs") for x in j.get("steps",[])),"plan absent after published start")
            continue
        p=archive(a[pn],"plan.json");s,o=data[q["mode"]];waves.append(inspect(p,q,s,o,a,run))
    st={m:state(m,*v) for m,v in data.items()}
    G(sum(x["result"]["generations"] for x in st["scored"]["outcomes"].values())<=1440,"scored campaign cap")
    return st,waves,nonces
def verify_invocation():
    G(os.environ["GITHUB_REPOSITORY"]==REPO and os.environ["GITHUB_REF"]=="refs/heads/"+BRANCH and os.environ["GITHUB_ACTOR"]==ACTOR and os.environ["GITHUB_EVENT_NAME"]=="push" and os.environ["GITHUB_RUN_ATTEMPT"]=="1","untrusted caller")
    e=read(os.environ["GITHUB_EVENT_PATH"]);sha=os.environ["GITHUB_SHA"];before=e["before"]
    G(e["repository"]["id"]==RID and e["sender"]["login"]==ACTOR and e["after"]==sha and not e.get("forced") and git("rev-parse","HEAD")==sha and git("show","-s","--format=%P",sha)==before and git("diff","--name-only",before,sha)==REQ,"single request CAS invariant")
    return sha,before
def plan():
    G(not os.getenv("OPENROUTER_API_KEY"),"planner secret")
    sha,before=verify_invocation();q=read(REQ);check_request(q)
    git("merge-base","--is-ancestor",q["control"],before)
    G(not git("diff","--name-only",q["control"],sha,"--",".",":(exclude)"+REQ),"control drift")
    G(git("-C","reference","rev-parse","HEAD")==REFERENCE,"transport reference drift")
    import verify_pack
    verify_pack.verify();control_proof();st,waves,nonces=history(before);G(q["nonce"] not in nonces,"nonce replay")
    cur=st[q["mode"]];G(q["previous"]==cur["checkpoint"],"wrong checkpoint")
    if q["mode"]!="fake":
        G(st["fake"]["next"] is None and len(st["fake"]["starts"])==8 and len(st["fake"]["outcomes"])==7,"fake cold-resume proof missing")
        G(sum(w["orphans"] for w in waves if w["mode"]=="fake")==1,"fake crash evidence")
    if q["mode"]=="pilot":G(not st["scored"]["starts"],"pilot after scoring")
    if q["mode"]=="scored":
        pilot=st["pilot"]
        G(pilot["next"] is None and len(pilot["outcomes"])==4 and all(x["result"]["fault"] is None and x["result"]["termination"] not in ("provider_interrupted","adapter_fault","harness_fault") and x["result"]["grade"] is not None for x in pilot["outcomes"].values()),"pilot integrity absent")
    ss=distribute(q["mode"],cur["starts"],q["width"],q["count"])
    p={"study":STUDY,"request":q,"run":rid(),"base":cur["checkpoint"],"shards":ss,"spacing":SPACING,"budgets":[20*len(x) for x in ss],
       "quota_remaining":None,"fake_interrupt":q["mode"]=="fake" and not cur["starts"]}
    write(STATE/"plan.json",p)
    by={x["slot"]:x for x in design.rows(q["mode"])}
    inc=[]
    for i,slots in enumerate(ss):
        t=r.task(by[slots[0]]["task"]);G(all(by[s]["task"]==t["id"] for s in slots),"shard task changed")
        inc.append({"shard":i,**{k:t[k] for k in ("id","repo","base","fixed","language")}})
    print("ENGINEERING PLAN",q["mode"],len(ss),"workers",sum(map(len,ss)),"slots",cur["checkpoint"],flush=True)
    print("ENGINEERING ALLOCATION",json.dumps(ss),flush=True)
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:
        print("matrix="+json.dumps({"include":inc},separators=(",",":")),file=f);print("mode="+q["mode"],file=f)
if __name__=="__main__":plan()
