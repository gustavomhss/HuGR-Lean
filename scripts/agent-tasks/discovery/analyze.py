"""Read-only discovery analysis: no guesses about free text or tool intent."""
import csv,json,statistics
from collections import Counter,defaultdict
from pathlib import Path
import os
import infra as i
import study
NATIVE=set(study.NATIVE)
SELECTORS={"test","find","errors","lines","slowest","around"}
DETAIL={"search","read_lines","page"}|NATIVE
OUT=i.STATE/"reports"
def kn(values):
    xs=list(values);v=[x for x in xs if type(x) in (int,float)]
    return {"sum":sum(v) if v else None,"known":len(v),"unknown":len(xs)-len(v)}
def rsum(r,k):return r[k]["sum"] if r[k]["unknown"]==0 else None
def slot(row,s,wave_width):
    id=i.sid(row);r=s["outcomes"].get(id);start=s["starts"].get(id);status=next(x["status"] for x in s["ledger"] if x["slot"]==id)
    events=(r or {}).get("events",[]);calls=(r or {}).get("calls",[]);bundles=(r or {}).get("bundles",[])
    native=[e for e in events if e["route"] in NATIVE];select=[e for e in native if set(e.get("request") or {})&SELECTORS]
    full=[e for e in native if set(e.get("request") or {})=={"id"}]
    success=lambda e:e.get("response",{}).get("status")==0 and "error" not in e.get("response",{})
    aligned=[]
    for e in select:
        a=e.get("request") or {};query=str(a.get("find",""))+" "+str(a.get("test",""))
        if row["task"]=="coverage" and "crlf" in query.lower() or row["task"]=="large" and "legacy bookmarks" in query.lower() or row["task"]=="slowest" and type(a.get("slowest")) is int and a["slowest"]>=5:aligned.append(e)
    opts=[x for b in bundles for x in b["tools"] if x["tool"] in NATIVE]
    first=next((sorted(set(x["tool"] for x in b["tools"] if x["tool"] not in ("answer","open_job","rerun"))) for b in bundles if any(x["tool"] not in ("answer","open_job","rerun") for x in b["tools"])),[])
    # Primary is executed native attempts; a rejected bundle is a separate selection signal.
    known_use=1 if native else 0 if r and r["status"] not in ("provider_interrupted","harness_fault") and any(b["received"] for b in bundles) else None
    phases={p["phase"]:p for p in (r or {}).get("phases",[])};pvals=[]
    for n in (1,2):
        p=phases.get(n);c=[c for c in calls if c["phase"]==n]
        pvals.append({"phase":n,"recorded":p is not None,"evidence":p["grounded"] if p else None,"submitted":p["answer"] is not None if p else None,
          "exact":p["exact"] if p else None,"correct_grounded":bool(p and p["verdict"]=="correct"),"verdict":p["verdict"] if p else "unobserved",
          "finish_reason":calls[p["generations"]-1].get("stop_reason") if p else c[-1].get("stop_reason") if c else None,
          "input":kn((x.get("usage") or {}).get("prompt_tokens") for x in c),"output":kn((x.get("usage") or {}).get("completion_tokens") for x in c)})
    usage=lambda k:kn((c.get("usage") or {}).get(k) for c in calls)
    evsig=[i.digest({"route":e["route"],"request":e.get("request")}) for e in events if e["route"] in DETAIL and e.get("request") is not None]
    return {"slot":id,"row":row,"status":status,"start":bool(start),"outcome":bool(r),"run":start["run"] if start else None,"wave_width":wave_width.get(start["run"]) if start else None,
      "native_use":known_use,"native_events":len(native) if r else None,"cli":sum(e["route"]=="lean_cli" for e in native) if r else None,"mcp":sum(e["route"]=="lean_recall" for e in native) if r else None,
      "native_selected":len(opts) if r else None,"invalid_receipt_references":sum(x.get("visible_receipt_id") is False for x in opts) if r else None,
      "selective":len(select) if r else None,"selective_ok":sum(success(e) for e in select) if r else None,"full":len(full) if r else None,"full_ok":sum(success(e) for e in full) if r else None,
      "task_aligned_selector":len(aligned) if r else None,"task_aligned_ok":sum(success(e) for e in aligned) if r else None,"slowest":sum("slowest" in (e.get("request") or {}) for e in native) if r else None,
      "first_detail_bundle":first if r else None,"first_native":int(any(x in NATIVE for x in first)) if r and first else None,"first_generic":int(any(x in {"search","read_lines","page"} for x in first)) if r and first else None,
      "routes":dict(Counter(e["route"] for e in events)) if r else None,"generic":sum(e["route"] in {"search","read_lines","page"} for e in events) if r else None,
      "failed_tools":sum("error" in e.get("response",{}) or e.get("response",{}).get("status",0)!=0 for e in events) if r else None,
      "repeated_exact_route_request":len(evsig)-len(set(evsig)) if r else None,
      "phases":pvals,"complete_correct":status=="complete","all_structured":bool(r and all(x["submitted"] for x in pvals)),"reason":r.get("reason") if r else "no durable outcome",
      "generations":len(calls) if r else None,"tool_calls":r.get("tool_calls") if r else None,
      "prompt_tokens":usage("prompt_tokens"),"completion_tokens":usage("completion_tokens"),"cached_tokens":usage("cached_tokens"),"reasoning_tokens":usage("reasoning_tokens"),"cost":usage("cost"),
      "tokens":kn((u["prompt_tokens"]+u["completion_tokens"]) if type(u.get("prompt_tokens")) is int and type(u.get("completion_tokens")) is int else None for u in [c.get("usage") or {} for c in calls]),
      "schema_bytes":kn(c.get("schema_bytes") for c in calls),"before_schema_bytes":kn((c.get("before_presentation") or {}).get("schema_bytes") for c in calls),
      "message_bytes":kn(c.get("message_bytes") for c in calls),"before_message_bytes":kn((c.get("before_presentation") or {}).get("message_bytes") for c in calls),
      "shown_bytes":kn(e.get("shown_bytes") for e in events),"backing_bytes":kn(e.get("backing_bytes") for e in events),
      "provider_ms":kn(c.get("provider_ms") for c in calls),"pacing_ms":kn(c.get("pacing_ms") for c in calls),"tool_ms":kn(e.get("elapsed_ms") for e in events),
      "elapsed_ms":r.get("elapsed_ms") if r else None,"initial_schema_bytes":(r.get("mcp_session") or {}).get("schema_bytes") if r else None}
def summary(rr):
    observed=[r for r in rr if r["outcome"]];known=[r for r in rr if r["native_use"] is not None]
    v={"scheduled":len(rr),"starts":sum(r["start"] for r in rr),"outcomes":len(observed),"known_use":len(known),"unknown_use":len(rr)-len(known),
       "native_trials":sum(r["native_use"]==1 for r in known),"non_native_known":sum(r["native_use"]==0 for r in known),
       "status":dict(Counter(r["status"] for r in rr)),"complete":sum(r["complete_correct"] for r in rr),"all_structured":sum(r["all_structured"] for r in rr),
       "first_bundles":dict(Counter("+".join(r["first_detail_bundle"] or ["none"]) for r in observed))}
    for k in ("native_events","cli","mcp","native_selected","invalid_receipt_references","selective","selective_ok","full","full_ok","task_aligned_selector","task_aligned_ok","slowest","generic","failed_tools","repeated_exact_route_request","generations","tool_calls"):
        v[k]=kn(r[k] for r in observed)
    for k in ("tokens","prompt_tokens","completion_tokens","cached_tokens","reasoning_tokens","cost","schema_bytes","before_schema_bytes","message_bytes","before_message_bytes","shown_bytes","backing_bytes","provider_ms","pacing_ms","tool_ms"):
        vals=[x[k] for x in observed];v[k]={"sum":sum(x["sum"] or 0 for x in vals) if any(x["known"] for x in vals) else None,"known":sum(x["known"] for x in vals),"unknown":sum(x["unknown"] for x in vals)}
    phases=[p for r in rr for p in r["phases"]]
    v["phase_counts"]={"scheduled":len(phases),"recorded":sum(p["recorded"] for p in phases),"structured":sum(p["submitted"] is True for p in phases),"evidence":sum(p["evidence"] is True for p in phases),"exact":sum(p["exact"] is True for p in phases),"correct":sum(p["correct_grounded"] for p in phases),"evidence_without_submission":sum(p["evidence"] is True and p["submitted"] is False for p in phases),"verdicts":dict(Counter(p["verdict"] for p in phases))}
    return v
def contrasts(rr,metric):
    blocks=defaultdict(dict)
    for r in rr:row=r["row"];blocks[(row["task"],row["arm"],row["repetition"])][row["group"]]=r
    obs=[];missing=[]
    for k,b in blocks.items():
        v={g:metric(b[g]) for g in "ABCD" if g in b}
        if len(v)!=4 or any(x is None for x in v.values()):missing.append({"block":k,"values":v});continue
        a,c,b1,d=v["A"],v["C"],v["B"],v["D"]
        obs.append({"block":k,"values":v,"B-A":b1-a,"C-A":c-a,"D-B":d-b1,"D-C":d-c,"D-A":d-a,"interaction":(d-c)-(b1-a)})
    return {"matched":obs,"missing":missing,"n":len(obs),"means":{k:statistics.mean(x[k] for x in obs) if obs else None for k in ("B-A","C-A","D-B","D-C","D-A","interaction")}}
def run():
    st,waves,_=i.history(os.environ["GITHUB_SHA"],True);s=st["scored"];f=st["fake"];width={w["run"]:w["width"] for w in waves}
    rr=[slot(r,s,width) for r in i.rows()]
    groups={};factor={};paired=[]
    for task in ("all","coverage","slowest","large"):
        for arm in ("all","lean-cli","lean-mcp"):
            part=[r for r in rr if (task=="all" or r["row"]["task"]==task) and (arm=="all" or r["row"]["arm"]==arm)]
            if not part:continue
            key=task+"/"+arm
            groups[key]={g:summary([r for r in part if r["row"]["group"]==g]) for g in "ABCD"}
            factor[key]={k:contrasts(part,fn) for k,fn in {"native_use":lambda r:r["native_use"],"strict_success":lambda r:int(r["complete_correct"]) if r["outcome"] else None,"selective":lambda r:r["selective"],"tokens":lambda r:rsum(r,"tokens")}.items()}
    orders={f"{a}/{g}/{x}":summary([r for r in rr if r["row"]["arm"]==a and r["row"]["group"]==g and r["row"]["native_first"]==x]) for a in ("lean-cli","lean-mcp") for g in "ABCD" for x in (False,True)}
    ds=defaultdict(list)
    for x in rr:row=x["row"];ds[(row["task"],row["arm"],row["repetition"])].append(x)
    for k,v in ds.items():
        if len(v)==4 and all(x["complete_correct"] for x in v):paired.append({"block":k,"groups":{x["row"]["group"]:{"slot":x["slot"],"tokens":rsum(x,"tokens"),"native_use":x["native_use"],"elapsed_ms":x["elapsed_ms"],"wave":x["run"]} for x in v}})
    OUT.mkdir(parents=True,exist_ok=True)
    result={"study":i.STUDY,"prep":i.PREP,"reference":i.REFERENCE,"schedule":i.SCHEDULE,"manifest":i.MANIFEST,"checkpoint":s["checkpoint"],"next":s["next"],"fake_checkpoint":f["checkpoint"],"fake_next":f["next"],"ledger":s["ledger"],"waves":waves,"slots":rr,"groups":groups,"factorial":factor,"order_strata":orders,"matched_correct":paired}
    i.write(OUT/"report.json",result)
    md=["# Recall discovery — observed collection","",f"Starts {len(s['starts'])}/96; outcomes {len(s['outcomes'])}; untouched {96-len(s['starts'])}. Fake excluded.",
        "Primary = native recall attempted as a recorded tool event; unknown outcomes separate from verified non-use. Proposals, receipt-reference errors, first simultaneous detail bundles, selector success, evidence and structured submission are distinct. Large stress separated. All results exploratory; no superiority claim.",
        "", "|Scenario/interface|Group|Scheduled|Outcomes|Native trials (known)|Native events CLI/MCP|Selective OK / attempts|Full|Correct grounded|Evidence w/o submission|Known tokens (unknown calls)|",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for key,gs in groups.items():
        if key.startswith("all/") or key.endswith("/all") and key!="all/all":continue
        for g,v in gs.items():
            md.append(f"|{key}|{g}|{v['scheduled']}|{v['outcomes']}|{v['native_trials']} ({v['known_use']})|{v['cli']['sum']}/{v['mcp']['sum']}|{v['selective_ok']['sum']}/{v['selective']['sum']}|{v['full']['sum']}|{v['complete']}|{v['phase_counts']['evidence_without_submission']}|{v['tokens']['sum']} ({v['tokens']['unknown']})|")
    md+=["","## Matched factorial contrasts on primary endpoint", "", "|Scenario/interface|Matched blocks|B-A|C-A|D-B|D-C|D-A|Interaction|","|---|---:|---:|---:|---:|---:|---:|---:|"]
    for key,x in factor.items():
        v=x["native_use"];md.append("|"+key+"|"+str(v["n"])+"|"+"|".join(str(v["means"][k]) for k in ("B-A","C-A","D-B","D-C","D-A","interaction"))+"|")
    md+=["",f"All four cells correct within same block: {len(paired)}/24. Detailed blocks, missing denominators, scenario/interface, order strata, phases, usage, timing, schema and context sizes in report.json.",
      "Tool presentation order is balanced but coupled with repetition; not separately causal. Shard lanes and different widths affect latency. Evidence acquisition ≠ answer submission. Missing cost/tokens remain unknown.",f"Scored checkpoint {s['checkpoint']}; next untouched {s['next']}. Fake checkpoint {f['checkpoint']}; next fake {f['next']}."]
    (OUT/"report.md").write_text("\n".join(md)+"\n")
    print("\n".join(md));print("DISCOVERY TOTAL",len(s["starts"]),len(s["outcomes"]));print("DISCOVERY NEXT",s["next"],s["checkpoint"],"FAKE",f["next"],f["checkpoint"])
if __name__=="__main__":run()
