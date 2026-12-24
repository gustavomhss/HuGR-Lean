"""Isolated pre-score candidate screening. Never reads study content into a prompt."""
import hashlib
import http.client
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from decimal import Decimal
import guard
import transport
from ledger import SOURCE,REQUEST,MANIFEST,read,write,digest,slots

PROBE="scripts/agent-tasks/progressive/probe-request.json"
PROBE_STATE=Path(os.environ["RUNNER_TEMP"])/"progressive-probe"
# A candidate is selected before seeing any scored observations. Provider name,
# dated endpoint, and allowed tag family are fixed, and a unique exact tag is
# observed and sealed on a secretless runner step before credentials are exposed.
CANDIDATES={
  "intellect4":{"model":"prime-intellect/intellect-4:free",
    "provider":"Prime Intellect","endpoint":"Prime Intellect | prime-intellect/intellect-4-20261218:free",
    "tag_pattern":r"prime-intellect(?:/[a-z0-9-]+)*","reasoning_effort":"low"},
  "lightning":{"model":"nvidia/nemotron-3.5-lightning:free",
    "provider":"Nvidia","endpoint":"Nvidia | nvidia/nemotron-3.5-lightning-20260807:free",
    "tag_pattern":r"nvidia/nvfp4","reasoning_effort":"low"}
}
PROVED_DRIVER="af4457d1038ea4630945cad4933924a3ade85af2"
def public_catalog(model):
    c=http.client.HTTPSConnection("openrouter.ai",timeout=30)
    try:
        c.request("GET","/api/v1/models/"+model+"/endpoints",headers={"User-Agent":"HuGR-Lean-progressive-probe/1"})
        r=c.getresponse()
        if r.status!=200:raise transport.Blocked("catalog_http_"+str(r.status))
        raw=r.read(1024*1024+1)
        if len(raw)>1024*1024:raise transport.Blocked("catalog_too_large")
        return json.loads(raw),hashlib.sha256(raw).hexdigest()
    finally:c.close()
def select(c,data):
    d=data.get("data",{})
    if d.get("id")!=c["model"]:raise transport.Blocked("catalog_model_drift")
    e=[e for e in d.get("endpoints",[]) if e.get("provider_name")==c["provider"] and e.get("model_id")==c["model"]]
    if len(e)!=1:raise transport.Blocked("provider_missing_or_ambiguous")
    e=e[0];price=e.get("pricing",{})
    if e.get("name")!=c["endpoint"] or not re.fullmatch(c["tag_pattern"],e.get("tag","")):raise transport.Blocked("endpoint_version_drift")
    if not {"prompt","completion"}<=set(price) or any(Decimal(str(v))!=0 for k,v in price.items() if k!="discount"):raise transport.Blocked("nonzero_or_unconfirmed_pricing")
    if not {"tools","tool_choice","reasoning","temperature","max_tokens"}<=set(e.get("supported_parameters",[])):raise transport.Blocked("unsupported_parameters")
    if type(e.get("context_length")) is not int or e["context_length"]<1000000 or type(e.get("max_completion_tokens")) is not int or e["max_completion_tokens"]<4096:raise transport.Blocked("unsupported_context")
    if e.get("status")!=0 or not all(type(e.get(k)) in (int,float) for k in ("uptime_last_5m","uptime_last_30m")) or (e["uptime_last_5m"]==0 and e["uptime_last_30m"]==0):raise transport.Blocked("route_health_not_verified")
    return {**c,"tag":e["tag"],"context_length":e["context_length"],"public_route":{k:e.get(k) for k in ("tag","name","provider_name","model_id","pricing","context_length","max_completion_tokens","status","uptime_last_5m","uptime_last_30m","supported_parameters")}}
def preflight():
    if os.environ.get("OPENROUTER_API_KEY"):raise ValueError("credential in secretless gate")
    guard.must(os.environ.get("GITHUB_REPOSITORY")==guard.REPO and os.environ.get("GITHUB_REF")=="refs/heads/"+guard.BRANCH and os.environ.get("GITHUB_EVENT_NAME")=="push" and os.environ.get("GITHUB_RUN_ATTEMPT")=="1","untrusted invocation")
    event=read(os.environ["GITHUB_EVENT_PATH"]);sha=os.environ["GITHUB_SHA"];before=event["before"]
    guard.must(event["repository"]["id"]==guard.RID and event["after"]==sha and not event.get("forced") and guard.git("rev-parse","HEAD")==sha and guard.git("show","-s","--format=%P",sha)==before,"not a single non-merge request")
    guard.must(guard.git("diff","--name-only",before,sha)==PROBE,"request-only proof required")
    req=read(PROBE)
    guard.must(set(req)=={"candidate","nonce"} and req["candidate"] in CANDIDATES and re.fullmatch("[a-f0-9]{16,64}",req["nonce"]),"invalid probe request")
    prior=guard.git("log","--reverse","--first-parent","--format=%H",SOURCE+".."+before,"--",PROBE).splitlines()
    for old in prior:
        r=json.loads(guard.git("show",old+":"+PROBE))
        guard.must(r["nonce"]!=req["nonce"] and r["candidate"]!=req["candidate"],"duplicate candidate or nonce")
    # Reconstruct prior collection history, including all starts/artifacts, and
    # require earlier proof of the unchanged interruption/recovery mechanism.
    rows=slots(guard.PACK)
    shas=guard.git("log","--reverse","--first-parent","--format=%H",SOURCE+".."+before,"--",REQUEST).splitlines()
    fake,live,proved,hist,diags=guard.previous(rows,shas,{"driver":PROVED_DRIVER})
    guard.must(proved and not live["starts"],"candidate screening requires pre-score ledger and two-run proof")
    log={"kind":"candidate-probe","request":req,"run":int(os.environ["GITHUB_RUN_ID"]),"sha":sha,"scored_starts":0,"checkpoint":live["checkpoint"],"status":"blocked","authenticated":False,"diagnostic_calls":[]}
    PROBE_STATE.mkdir(parents=True,exist_ok=True)
    c=CANDIDATES[req["candidate"]]
    try:
        data,h=public_catalog(c["model"]);contract=select(c,data)
        log.update(status="catalog-qualified",catalog_hash=h,contract=contract)
        write(PROBE_STATE/"probe.json",log)
        print("PROBE CONTRACT",json.dumps(contract,sort_keys=True))
    except (transport.Blocked,ValueError,TypeError,KeyError,OSError,ArithmeticError) as e:
        log["reason"]=str(e) if isinstance(e,transport.Blocked) else "catalog_"+type(e).__name__
        write(PROBE_STATE/"probe.json",log)
        print("PROBE BLOCKED",log["reason"])
        raise SystemExit(2)
def diagnostic():
    log=read(PROBE_STATE/"probe.json");req=read(PROBE);c=log["contract"]
    if log["status"]!="catalog-qualified" or log["request"]!=req or log["sha"]!=os.environ["GITHUB_SHA"] or log["run"]!=int(os.environ["GITHUB_RUN_ID"]) or req["candidate"] not in CANDIDATES or c!=select(CANDIDATES[req["candidate"]],{"data":{"id":c["model"],"endpoints":[c["public_route"]]}}):
        raise ValueError("candidate contract mismatch")
    # Reuse the already qualified transport. Only its route constants change.
    # No provider response may select another host, model, provider, or command.
    transport.MODEL=c["model"];transport.PROVIDER=c["provider"];transport.ENDPOINT=c["endpoint"]
    transport.PROVIDER_TAG=c["tag"];transport.REASONING_EFFORT=c["reasoning_effort"]
    log["status"]="blocked"
    try:
        w=transport.Wire()
        w.gate(12,log);w.diagnostic(log);log["status"]="ok"
    except transport.Blocked as e:log["reason"]=str(e)
    except (ValueError,KeyError,TypeError,IndexError,ArithmeticError) as e:log["reason"]="invalid_metadata_"+type(e).__name__
    write(PROBE_STATE/"probe.json",log)
    print("CANDIDATE PROBE",log["status"],log.get("reason",""),"quota",log.get("quota"),"calls",len(log["diagnostic_calls"]))
    print("CANDIDATE RECEIPTS",json.dumps(log["diagnostic_calls"],sort_keys=True))
    print("SCORED STARTS 0")
    raise SystemExit(0 if log["status"]=="ok" else 2)
if __name__=="__main__":
    if sys.argv[1:]==["preflight"]:preflight()
    elif sys.argv[1:]==["diagnostic"]:diagnostic()
    else:raise ValueError("unknown probe mode")
