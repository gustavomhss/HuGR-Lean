"""Qualify a single deliberate request commit and reconstruct durable cross-run history.
This process reads GitHub only. It never has the inference credential.
"""
from pathlib import Path
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import zipfile
from ledger import (STUDY,SOURCE,MANIFEST,PACK_RUN,PACK_ARTIFACT,REQUEST,slots,read,write,
                    request,reconstruct,start,slot_id,digest,MODEL,PROVIDER,ENDPOINT,PROVIDER_TAG,REASONING_EFFORT)
REPO="gustavomhss/HuGR-Lean"; BRANCH="codex/lean-dot-four-arm"; RID=1409168048
WF=".github/workflows/lean-progressive-collect.yml"
OFFLINE=".github/workflows/lean-progressive.yml"
STATE=Path(os.environ["RUNNER_TEMP"])/"progressive-state" if "RUNNER_TEMP" in os.environ else Path(".")
PACK=STATE/"fixed"/"pack"
def must(ok,msg):
    if not ok: raise ValueError(msg)
def cmd(*argv):
    return subprocess.check_output(argv,timeout=120)
def git(*args): return cmd("git",*args).decode().strip()
def api(suffix):
    return json.loads(cmd("gh","api","repos/"+REPO+"/"+suffix))
def pages(suffix,key):
    sep="&" if "?" in suffix else "?"
    out=[]
    for n in range(1,101):
        page=api(suffix+sep+"per_page=100&page="+str(n))[key];out+=page
        if len(page)<100:return out
    raise ValueError("history page limit")
def archive(meta,filename):
    must(not meta["expired"] and re.fullmatch("sha256:[a-f0-9]{64}",meta.get("digest","")),"expired or unverifiable artifact")
    blob=cmd("gh","api",f"repos/{REPO}/actions/artifacts/{int(meta['id'])}/zip")
    must("sha256:"+hashlib.sha256(blob).hexdigest()==meta["digest"],"artifact digest mismatch")
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        infos=z.infolist()
        must(len(infos)==1 and infos[0].filename==filename and infos[0].file_size<24*1024*1024,"invalid checkpoint layout")
        return json.loads(z.read(infos[0]))
def match_runs(sha,path):
    return [r for r in pages("actions/runs?event=push&head_sha="+sha,"workflow_runs")
            if r.get("path")==path and r["head_sha"]==sha and r["head_branch"]==BRANCH
            and r["repository"]["id"]==RID and r["head_repository"]["id"]==RID]
def artifacts(runid):
    out={}
    for m in pages(f"actions/runs/{runid}/artifacts","artifacts"):
        must(m["name"] not in out,"duplicate artifact name")
        out[m["name"]]=m
    return out
def previous(rows,shas,current):
    good_fake=set();ss=[];oo=[];fake_s=[];fake_o=[];diags=[];prior=[]
    for sha in shas:
        req=json.loads(git("show",sha+":"+REQUEST));mode=req["mode"]
        request(req,rows,mode)
        must(mode in ("fake","diagnostic","scored"),"unexpected historical mode")
        runs=match_runs(sha,WF);must(len(runs)==1,"missing or duplicate request run")
        run=runs[0];rid=run["id"]
        must(run["run_attempt"]==1 and run["status"]=="completed","unfinished or rerun prior batch")
        art=artifacts(rid); pn="progressive-plan-"+str(rid)
        if pn not in art:
            # A rejected request can be carried forward only when GitHub shows
            # its immutable-start upload and both model stages never ran.
            steps=[s for j in pages(f"actions/runs/{rid}/jobs","jobs") for s in j["steps"]]
            wanted={"Persist immutable start","Unscored transport preflight","Run scored assignment"}
            found=[s for s in steps if s["name"] in wanted]
            must({s["name"] for s in found}==wanted and all(s["conclusion"]=="skipped" for s in found),
                 "missing prior plan without proof of no start")
            must(not any(n.startswith(("progressive-start-","progressive-outcome-")) for n in art),"history missing plan")
            continue
        plan=archive(art[pn],"plan.json")
        must(plan.get("request")==req and plan["run"]==rid and plan["schedule_digest"]==digest(rows)
             and plan["pack_artifact"]==PACK_ARTIFACT,"historical plan mismatch")
        sn,on="progressive-start-"+str(rid),"progressive-outcome-"+str(rid)
        startrec=archive(art[sn],"start.json") if sn in art else None
        outcome=archive(art[on],"outcome.json") if on in art else None
        if startrec is None or outcome is None:
            steps=[s for j in pages(f"actions/runs/{rid}/jobs","jobs") for s in j["steps"]]
            for name,val in [("Persist immutable start",startrec),("Persist outcome",outcome)]:
                if val is None: must(not any(s["name"]==name and s["conclusion"]=="success" for s in steps),"previously persisted artifact missing")
        if outcome:must(startrec is not None and outcome["start_digest"]==digest(startrec),"outcome without matching start")
        if startrec:
            must(startrec==dict(req,run=rid,attempt=1) and mode!="diagnostic","start request mismatch")
            if mode=="scored":
                must(req["driver"]==current["driver"],"scored study driver changed")
                ss.append(startrec)
                if outcome:oo.append(outcome)
            elif req["driver"]==current["driver"]:
                fake_s.append(startrec)
                if outcome:fake_o.append(outcome)
        dn="progressive-diagnostic-"+str(rid)
        if dn in art:
            d=archive(art[dn],"diagnostic.json")
            diags.append({"run":rid,"driver":req["driver"],"status":d.get("status"),"reason":d.get("reason")})
        prior.append({"run":rid,"mode":mode,"commit":sha,"artifacts":{n:m["id"] for n,m in art.items() if n.startswith("progressive-")}})
    f=reconstruct(rows,fake_s,fake_o,"fake");live=reconstruct(rows,ss,oo,"scored")
    proved=(len(fake_s)>=2 and f["ledger"][0]["status"]=="interrupted" and f["ledger"][1]["status"]=="complete"
            and fake_s[0]["run"]!=fake_s[1]["run"])
    return f,live,proved,prior,diags
def candidate_proof():
    runid=51674300181
    run=api("actions/runs/"+str(runid))
    must(run["status"]=="completed" and run["conclusion"]=="success" and run["run_attempt"]==1
         and run["head_sha"]=="5d31c842be7fc53ce6015af8b0abacba07776cb9" and run["head_branch"]==BRANCH
         and run["repository"]["id"]==RID,"candidate proof run mismatch")
    art=artifacts(runid)["candidate-diagnostic-"+str(runid)]
    must(art["id"]==17804223230 and art["digest"]=="sha256:025d773bcbc8e2c6dea2e0c5f3dbe3e82c630eaacfca7b6ec74880a210d7e590","candidate proof artifact mismatch")
    d=archive(art,"probe.json");c=d["contract"]
    must(d["status"]=="ok" and d["tool_exchange_verified"] and d["authenticated"] and d["scored_starts"]==0
         and (c["model"],c["provider"],c["endpoint"],c["tag"],c["reasoning_effort"])==(MODEL,PROVIDER,ENDPOINT,PROVIDER_TAG,REASONING_EFFORT)
         and len(d["diagnostic_calls"])==2,"candidate proof contract mismatch")
    for call in d["diagnostic_calls"]:
        must(call["model"]==MODEL and call["provider"]==PROVIDER and call["usage"]["cost"]==0
             and type(call["usage"]["prompt_tokens"]) is int and call["usage"]["prompt_tokens"]>0
             and type(call["usage"]["completion_tokens"]) is int and call["usage"]["completion_tokens"]>0,
             "candidate proof receipt mismatch")
    return {"run":runid,"artifact":art["id"],"digest":art["digest"]}
def qualify():
    must(os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")=="refs/heads/"+BRANCH and
         os.environ.get("GITHUB_EVENT_NAME")=="push" and os.environ.get("GITHUB_RUN_ATTEMPT")=="1","untrusted invocation")
    event=read(os.environ["GITHUB_EVENT_PATH"]);sha=os.environ["GITHUB_SHA"];before=event["before"]
    must(event["repository"]["id"]==RID and event["after"]==sha and not event.get("forced") and
         re.fullmatch("[0-9a-f]{40}",before) and git("rev-parse","HEAD")==sha and
         git("show","-s","--format=%P",sha)==before,"not a single non-merge request")
    must(git("diff","--name-only",before,sha)==REQUEST,"request commit must change only batch request")
    rows=slots(PACK); req=read(REQUEST); mode=req["mode"];request(req,rows,mode)
    must(mode in ("fake","diagnostic","scored"),"unsupported mode")
    driver=req["driver"];git("merge-base","--is-ancestor",driver,before)
    must(not git("diff","--name-only",driver,sha,"--",".",":(exclude)"+REQUEST),"driver/workflow differs from tested revision")
    offline=[r for r in match_runs(driver,OFFLINE) if r["conclusion"]=="success"]
    must(len(offline)==1,"exact driver requires green offline qualification")
    tests=artifacts(offline[0]["id"]);must("offline-qualification" in tests and not tests["offline-qualification"]["expired"],"qualification proof unavailable")
    shas=git("log","--reverse","--first-parent","--format=%H",SOURCE+".."+before,"--",REQUEST).splitlines()
    fake,live,proved,hist,diags=previous(rows,shas,req)
    if mode!="fake":must(proved,"no cross-run secretless proof for this driver")
    candidate=candidate_proof()
    state=fake if mode=="fake" else live
    must(req["previous"]==state["checkpoint"] and req["slot"]==state["next"],"not the next verified untouched slot")
    rid=int(os.environ["GITHUB_RUN_ID"]);STATE.mkdir(exist_ok=True)
    plan={"request":req,"run":rid,"driver":driver,"schedule_digest":digest(rows),"assignments":rows,
          "pack_run":PACK_RUN,"pack_artifact":PACK_ARTIFACT,"offline_run":offline[0]["id"],"manifest":MANIFEST,
          "cross_run_proved":proved,"candidate_proof":candidate}
    write(STATE/"plan.json",plan);write(STATE/"history.json",{"scored":live,"fake":fake,"history":hist,"diagnostics":diags})
    if mode!="diagnostic":write(STATE/"start.json",start(rows,state,req,rid,1,mode))
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:
        print("mode="+mode,file=f);print("driver="+driver,file=f)
        print("crash="+("yes" if mode=="fake" and len(fake["starts"])==0 else "no"),file=f)
    print("Verified",mode,"request",req["slot"],"previous",req["previous"],"driver",driver)
def confirm():
    rid=int(os.environ["GITHUB_RUN_ID"]);a=artifacts(rid)
    must(archive(a["progressive-plan-"+str(rid)],"plan.json")==read(STATE/"plan.json"),"plan upload unverifiable")
    must(archive(a["progressive-start-"+str(rid)],"start.json")==read(STATE/"start.json"),"start upload unverifiable")
    print("Immutable start verified before first scored generation.")
if __name__=="__main__":
    if sys.argv[1:]==["qualify"]:qualify()
    elif sys.argv[1:]==["confirm"]:confirm()
    else:raise ValueError("invalid mode")
