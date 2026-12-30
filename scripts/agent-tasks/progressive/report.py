"""Runner-generated report; no scripted trial contributes to measured model results."""
from collections import Counter,defaultdict
from pathlib import Path
from statistics import median
import os
from ledger import MANIFEST,MODEL,PROVIDER,ENDPOINT,PROVIDER_TAG,REASONING_EFFORT,read,write,slots,slot_id,reconstruct
from controller import frozen
STATE=Path(os.environ["RUNNER_TEMP"])/"progressive-state"
def known(values):
    values=list(values); valid=[v for v in values if type(v) in (int,float)]
    return {"known_sum":sum(valid) if valid else None,"known":len(valid),"unknown":len(values)-len(valid)}
def totals(rs):
    calls=[c for r in rs for c in r.get("calls",[])]
    events=[e for r in rs for e in r.get("events",[])]
    v={"observed_trials":len(rs),"generations":len(calls),"tool_calls":sum(r.get("tool_calls",0) for r in rs),
       "phase_verdicts":dict(Counter(p["verdict"] for r in rs for p in r.get("phases",[]))),
       "final_answers_submitted":sum(len(r.get("phases",[]))==r.get("phases_scheduled",-1) for r in rs),
       "status":dict(Counter(r["status"] for r in rs))}
    for key in ("prompt_tokens","completion_tokens","cached_tokens","reasoning_tokens","cost"):
        v[key]=known((c.get("usage") or {}).get(key) for c in calls)
    v["cumulative_tokens"]=known((u["prompt_tokens"]+u["completion_tokens"]) if
        all(type(u.get(k)) is int for k in ("prompt_tokens","completion_tokens")) else None
        for c in calls for u in [c.get("usage") or {}])
    for k in ("provider_ms","pacing_ms"):v[k]=known(c.get(k) for c in calls)
    v["tool_ms"]=known(e.get("elapsed_ms") for e in events)
    v["elapsed_ms"]=known(r.get("elapsed_ms") for r in rs)
    init=[e for e in events if e["route"]=="initial"]
    v["initial_raw_bytes"]=known(e["response"].get("original_bytes") for e in init)
    v["initial_view_bytes_pre_cap"]=known(e["response"].get("bytes") for e in init)
    v["initial_shown_text_bytes"]=known(e.get("shown_bytes") for e in init)
    v["routes"]=dict(Counter(e["route"] for e in events));v["failed_tools"]=sum("error" in e.get("response",{}) or e.get("response",{}).get("status",0)!=0 for e in events)
    v["retrieval"]=dict(Counter(("full" if not (set(e.get("request",{}))-{"id"}) and e["route"]!="rtk_recall" or e.get("request",{}).get("full") else
          "list" if e.get("request",{}).get("list") else "selective_or_native_delta") for e in events if e["route"] in ("lean_cli","lean_recall","rtk_recall")))
    return v

def describe(rsched,state):
    ids={slot_id(r) for r in rsched};rs=[v for sid,v in state["outcomes"].items() if sid in ids]
    s={r["slot"]:r["status"] for r in state["ledger"]};v=totals(rs)
    v["scheduled"]=len(ids);v["starts"]=len(ids&set(state["starts"]))
    v["all_statuses"]=dict(Counter(s[i] for i in ids))
    v["qualified_correct"]=v["all_statuses"].get("complete",0)
    v["accuracy_of_submitted"]=v["qualified_correct"]/v["final_answers_submitted"] if v["final_answers_submitted"] else None
    phases={t[0]:len(t[2]) for t in frozen.TASKS+[frozen.STRESS]}
    v["scheduled_phases"]=sum(phases[r["task"]] for r in rsched)
    return v
def pairs(rows,state):
    groups=defaultdict(list)
    for r in rows:groups[r["task"]+"-r"+str(r["repetition"])].append(r)
    blocks=[]; exclusions=[]; diffs=defaultdict(list)
    for key,rs in groups.items():
        vs={r["arm"]:state["outcomes"].get(slot_id(r)) for r in rs}
        if not all(x and x["status"]=="complete" and x.get("eligible_for_comparison") for x in vs.values()):
            statuses={r["arm"]:next(x["status"] for x in state["ledger"] if x["slot"]==slot_id(r)) for r in rs}
            exclusions.append({"block":key,"statuses":statuses});continue
        metrics={a:totals([v]) for a,v in vs.items()}
        blocks.append({"block":key,"slots":{a:v["slot"] for a,v in vs.items()},"metrics":metrics})
        for a,va in metrics.items():
            for b,vb in metrics.items():
                if a>=b:continue
                for k in ("cumulative_tokens","elapsed_ms","cost"):
                    x=va[k];y=vb[k]
                    if not x["unknown"] and not y["unknown"] and x["known"] and y["known"]:
                        diffs[a+" minus "+b+" "+k].append(x["known_sum"]-y["known_sum"])
    return {"matched_correct":blocks,"excluded_blocks":exclusions,"median_paired_difference":{
        k:{"n":len(v),"median":median(v)} for k,v in diffs.items()}}
def make():
    if not (STATE/"history.json").exists():return
    rows=slots(STATE/"fixed"/"pack");h=read(STATE/"history.json");plan=read(STATE/"plan.json")
    modes={}
    for mode in ("fake","scored"):
        old=h[mode];s=list(old["starts"].values());o=list(old["outcomes"].values())
        path=STATE/"start.json";out=STATE/"outcome.json"
        # Count only verified, durably uploaded starts; not the local intention file.
        if (STATE/"start-persisted").exists() and path.exists() and read(path)["mode"]==mode:
            s.append(read(path))
            if out.exists() and (STATE/"outcome-uploaded").exists():o.append(read(out))
        modes[mode]=reconstruct(rows,s,o,mode)
    live=modes["scored"]
    d=read(STATE/"diagnostic.json") if (STATE/"diagnostic.json").exists() else None
    report={"study":"progressive-four-arm-v1","driver":plan["driver"],"manifest":MANIFEST,
            "model_contract":{"model":MODEL,"provider":PROVIDER,"name":ENDPOINT,"tag":PROVIDER_TAG,"reasoning_effort":REASONING_EFFORT},
            "qualified_pack":{"run":plan["pack_run"],"artifact":plan["pack_artifact"]},"offline_run":plan["offline_run"],"candidate_proof":plan.get("candidate_proof"),
            "prior_batches":h["history"],"current_run":plan["run"],"unscored_diagnostic":d,
            "diagnostic_history":h["diagnostics"],"scored_ledger":live["ledger"],"next":{},
            "cohorts":{},"phase_curves":{}}
    for mode in modes:
        report["next"][mode]={k:modes[mode][k] for k in ("next","checkpoint")}
        print("NEXT",mode,report["next"][mode]["next"],report["next"][mode]["checkpoint"])
    for c in ("main","stress"):
        selection=[r for r in rows if r["cohort"]==c]
        report["cohorts"][c]={"all":describe(selection,live),
            "arms":{a:describe([r for r in selection if r["arm"]==a],live) for a in frozen.ARMS},
            "scenarios":{t:{a:describe([r for r in selection if r["task"]==t and r["arm"]==a],live)
                         for a in frozen.ARMS} for t in sorted({r["task"] for r in selection})},
            "paired":pairs(selection,live)}
    for sid,r in live["outcomes"].items():
        report["phase_curves"][sid]=[{"phase":p["phase"],"verdict":p["verdict"],"calls":p["generations"],
            "tokens":known((u.get("prompt_tokens")+u.get("completion_tokens")) if
                       all(type(u.get(k)) is int for k in ("prompt_tokens","completion_tokens")) else None
                       for call in r["calls"][:p["generations"]] for u in [call.get("usage") or {}])}
            for p in r["phases"]]
    dest=STATE/"reports";write(dest/"report.json",report)
    md=["# Progressive investigation benchmark: collection status","",
        "This is a replay on a frozen pack, not a demonstration of automatic activation in any host.",
        "The tables below exclude scripted runs and unscored diagnostics.","",
        f"Qualified input: run {plan['pack_run']}, artifact {plan['pack_artifact']}; manifest {MANIFEST}.",
        f"Driver: {plan['driver']}. Offline qualification: {plan['offline_run']}. Collection run: {plan['run']}.",
        f"Model contract: {MODEL}; {ENDPOINT}; {PROVIDER_TAG}; reasoning effort {REASONING_EFFORT}.",
        f"Unscored prior candidate proof: {plan.get('candidate_proof')}.",""]
    for c,data in report["cohorts"].items():
        md+=["## "+c,"","|Arm|Scheduled|Started|All phases submitted|Correct and grounded|Known cumulative tokens|Known cost|",
             "|---|---:|---:|---:|---:|---:|---:|"]
        for a,v in data["arms"].items():
            def val(k):
                x=v[k];return "N/A" if not x["known"] else str(x["known_sum"])+(" (partial)" if x["unknown"] else "")
            md+=[f"|{a}|{v['scheduled']}|{v['starts']}|{v['final_answers_submitted']}|{v['qualified_correct']}|{val('cumulative_tokens')}|{val('cost')}|"]
        md+=[f"\nMatched correct blocks: {len(data['paired']['matched_correct'])}; excluded blocks: {len(data['paired']['excluded_blocks'])}. See report.json for individual reasons, per-scenario/arm metrics, cumulative phase curves, recovery routes, timing, and sample sizes.",""]
    md+=["## Interpretation",""]
    if not live["outcomes"]:
        md+=["No scored outcome exists. N/A does not mean zero tokens or zero model cost. This evidence cannot establish:",
             "1. whether Lean reduces total tokens; 2. how savings vary by output type or size; 3. whether initial savings accumulate; "
             "4–6. when RTK, Lean or raw is preferable; 7. the measured cost of retrieval; 8. spontaneous discovery; "
             "9–10. incremental MCP benefit or schema payback; 11. accuracy differences; "
             "12–13. a product architecture change or priority based on competitive outcomes; or 14. a commercial superiority claim.",
             "Recommendation: keep the published functionality claims separate from competitive claims. Preserve this ledger and resume only on the same tested free route after successful authentication, quota and tool exchange."]
    else:
        md+=["Use full-schedule coverage and the JSON paired medians together. One run or an incomplete matched block is not evidence that an arm wins. Inspect cited observations in per-slot outcome artifacts before making product recommendations."]
    if d: md+=["","Unscored diagnostic: "+d["status"]+" ("+d.get("reason","tool exchange verified")+")."]
    (dest/"report.md").write_text("\n".join(md)+"\n")
    print("\n".join(md))
    if d:
        print("DIAGNOSTIC QUOTA",d.get("quota",{}),"calls",len(d.get("diagnostic_calls",[])))
        print("DIAGNOSTIC ROUTE",d.get("route",{}))
        print("DIAGNOSTIC RECEIPTS",d.get("diagnostic_calls",[]))
    if plan["request"]["slot"] in live["outcomes"]:
        r=live["outcomes"][plan["request"]["slot"]]
        print("SLOT RESULT",r["slot"],r["status"],r["reason"],"phase verdicts",[(p["phase"],p["verdict"]) for p in r["phases"]],"totals",totals([r]))
    print("SCORED STARTS",len(live["starts"]),"OUTCOMES",len(live["outcomes"]))
if __name__=="__main__":make()
