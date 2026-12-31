"""Read-only analysis for 256 conversations / 384 scheduled phases.
No raw content, no model access, no rescoring or missing-value imputation.
"""
import os,csv,json,statistics
from collections import Counter,defaultdict
from pathlib import Path
import infra as i
import campaign
import math
OUT=i.STATE/"reports"
METRICS=("submitted","strict","any_json","fact_match","fact_grounded","grounded")
def known(values):
    vals=list(values);v=[x for x in vals if type(x) in (int,float)]
    return {"sum":sum(v) if v else None,"known":len(v),"unknown":len(vals)-len(v)}
def usage(calls,k):return known((c.get("usage") or {}).get(k) for c in calls)
def flat(v):return {k+"_"+a:b for k,v1 in v.items() for a,b in v1.items()}
def phase_rows(row,out):
    phases=(out or {}).get("phases",[]);calls=(out or {}).get("calls",[]);ms=(out or {}).get("measures",[])
    ev=(out or {}).get("events",[]);res=[]
    for pos,key in enumerate(row["order"],1):
        p=phases[pos-1] if len(phases)>=pos else None
        cc=[c for c in calls if c["phase"]==pos];mm=[m for m in ms if m["phase"]==pos]
        last=mm[-1] if mm else {}
        first=next((sorted(set(t["tool"] for t in m["bundle"] if t["tool"] not in ("answer","open_job","rerun"))) for m in mm if any(t["tool"] not in ("answer","open_job","rerun") for t in m["bundle"])),[])
        selected=[t for m in mm for t in m["bundle"]];routes=[t["tool"] for t in selected]
        if mm:
            lo=mm[0]["event_count"];hi=next((m["event_count"] for m in ms if m["phase"]>pos),len(ev));ee=ev[lo:hi]
        else:ee=[]
        item={**row,"phase":pos,"question":key,"placement":"isolated" if len(row["order"])==1 else "first" if pos==1 else "second",
           "recorded":p is not None,"channel":p["channel"] if p else "unobserved","submitted":p["submitted"] if p else None,"shape":p["shape"] if p else None,
           "exact":p["exact"] if p else None,"fact_match":p["fact_match"] if p else None,"fact_grounded":p["fact_grounded"] if p else None,
           "grounded":p["grounded"] if p else None,"strict":p["strict"] if p else None,"any_json":p["any_json"] if p else None,
           "text_present":p["text_present"] if p else None,"text_json_valid":last.get("text_json_valid") if p else None,
           "text_json_object":last.get("text_json_object") if p else None,"public_text_classified":last.get("public_text_classified") if p else None,
           "mixed":p["mixed"] if p else None,"finish":p["finish"] if p else (cc[-1].get("stop_reason") if cc else None),
           "last_request_evidence":last.get("evidence_before"),"available_tools":last.get("available"),"first_detail_bundle":first,
           "selected_routes":dict(Counter(routes)),"native_attempts":sum(e["route"]=="lean_cli" for e in ee),"generic_attempts":sum(e["route"] in ("search","read_lines","page") for e in ee),
           "tool_errors":sum(e["failed"] for e in ee)+sum(not t["valid_arguments"] for t in selected if t["tool"]!="answer"),
           "invalid_envelopes":sum(t["tool"]=="answer" and not t["valid_answer_envelope"] for t in selected),
           "generations":len(cc),"tool_calls_selected":len(selected),"transport_error":next((m.get("transport_error") for m in mm if m.get("transport_error")),None),
           "reason":(out or {}).get("reason","unstarted"),"run":(out or {}).get("run"),"status":(out or {}).get("status","unobserved"),
           **flat({k:usage(cc,k) for k in ("prompt_tokens","completion_tokens","total_tokens","cached_tokens","reasoning_tokens","cost")}),
           **flat({k:known(m[k] for m in mm) for k in ("schema_bytes","message_bytes")}),
           **flat({k:known(c.get(k) for c in cc) for k in ("provider_ms","pacing_ms")})}
        res.append(item)
    return res
def metric(p,k):return p.get(k)
def summary(pp):
    v={"scheduled":len(pp),"recorded":sum(x["recorded"] for x in pp),"channels":dict(Counter(x["channel"] for x in pp)),
       "finish":dict(Counter(x["finish"] or "unobserved" for x in pp)),
       "evidence_without_submission":sum(x["grounded"] is True and x["submitted"] is False for x in pp),
       "grounded_json_wrong_channel":sum(x["any_json"] is True and x["strict"] is False for x in pp),
       "grounded_fact_wrong_channel":sum(x["fact_grounded"] is True and x["strict"] is False for x in pp),
       "text_object_correct":sum(x["channel"]=="text_object" and x["any_json"] is True for x in pp),
       "factual_wrong":sum(x["fact_match"] is False for x in pp),"unclassified_text":sum(x["channel"]=="other_text" and x["fact_match"] is None for x in pp),
       "empty":sum(x["channel"]=="empty" for x in pp),"tool_errors":sum(x["tool_errors"] for x in pp),"generations":sum(x["generations"] for x in pp)}
    for m in METRICS:
        v[m+"_yes"]=sum(x[m] is True for x in pp);v[m+"_known"]=sum(type(x[m]) is bool for x in pp)
    for k in ("total_tokens","prompt_tokens","completion_tokens","cached_tokens","reasoning_tokens","cost","schema_bytes","message_bytes","provider_ms","pacing_ms"):
        v[k+"_sum"]=sum(x[k+"_sum"] or 0 for x in pp) if any(x[k+"_known"] for x in pp) else None
        v[k+"_known"]=sum(x[k+"_known"] for x in pp);v[k+"_unknown"]=sum(x[k+"_unknown"] for x in pp)
    return v
def csvfile(path,rr):
    rr=list(rr)
    with path.open("w",newline="",encoding="utf-8") as f:
        if not rr:return
        w=csv.DictWriter(f,fieldnames=list(rr[0]),lineterminator="\n");w.writeheader()
        w.writerows({k:json.dumps(v,sort_keys=True) if type(v) in (list,dict) else v for k,v in r.items()} for r in rr)
FACTOR_TERMS=("R","E","F","RE","RF","EF","REF")
BITS={"R":0,"E":1,"F":2}
PAIRS=("B-A","C-A","D-A","E-B","E-C","E-A","F-B","G-C","H-E","H-F","H-G","H-D")
ARM8=tuple(campaign.ARMS)
def factorial_values(v):
    if any(x is None for x in v.values()) or set(v)!=set(ARM8):return {k:None for k in FACTOR_TERMS}
    def term(k):
        return sum(math.prod(1 if campaign.ARMS[a][BITS[t]] else -1 for t in k)*v[a] for a in ARM8)/(2**(3-len(k)))
    return {k:term(k) for k in FACTOR_TERMS}
def vs_all(pp,metric):
    vals=[p[metric] for p in pp]
    return all(vals) if vals and all(type(v) is bool for v in vals) else None
def difference_value(high,low):
    return high-low if high is not None and low is not None else None
def full_tokens(ph):
    if sum(p["total_tokens_known"] for p in ph)==0 or any(p["total_tokens_unknown"] for p in ph):return None
    return sum(p["total_tokens_sum"] or 0 for p in ph)
def compute_factorial(rr,pp):
    by_slot=defaultdict(list)
    for p in pp:by_slot[p["slot"]].append(p)
    conv=defaultdict(dict);phase=defaultdict(dict)
    for r in rr:
        p=by_slot[r["slot"]];known=all(x["recorded"] for x in p)
        strict=vs_all(p,"strict");neutral=vs_all(p,"any_json");fact=vs_all(p,"fact_grounded");sub=vs_all(p,"submitted")
        tok=full_tokens(p) if r["outcome"] else None
        v={"strict":strict,"any_json":neutral,"fact_grounded":fact,"submitted_all":sub,
           "channel_gap":neutral and not strict if type(neutral)==type(strict)==bool else None,
           "tokens":tok,"tokens_success":tok if neutral is True else None,
           "generations":r["generations"],"elapsed_ms":r["elapsed_ms"]}
        # Scheduled success is a separate count, no imputation in matched effects.
        r.update(primary_known=type(neutral) is bool,strict_known=type(strict) is bool,fully_observed=known,
                 matched_any_json=neutral,matched_strict=strict,matched_fact_grounded=fact,known_tokens=tok)
        conv[(r["task"],r["order"],r["repetition"])][r["arm"]]=v
    for p in pp:
        tok=full_tokens([p]);v={k:p[k] for k in ("strict","any_json","fact_grounded","submitted","grounded")}
        v.update(channel_gap=p["any_json"] and not p["strict"] if type(p["any_json"])==type(p["strict"])==bool else None,
                 tokens=tok,tokens_success=tok if p["any_json"] is True else None)
        phase[(p["task"],p["order"],p["repetition"],p["question"],p["placement"],p["phase"])][p["arm"]]=v
    raw=[];summary_rows=[];direct=[]
    for level,blocks in (("conversation",conv),("phase",phase)):
        for k,b in blocks.items():
            i.G(set(b)==set(ARM8),"factorial scheduled block incomplete")
            task,order,rep=k[:3];q,place,pos=k[3:] if len(k)>3 else ("all","all",None)
            for metric in b["A"]:
                vals={arm:(int(v[metric]) if type(v[metric]) is bool else v[metric]) for arm,v in b.items()}
                effects=factorial_values(vals)
                raw.append({"level":level,"task":task,"order":order,"repetition":rep,"question":q,"placement":place,"phase":pos,"metric":metric,
                            "known_cells":sum(x is not None for x in vals.values()),**{a:vals[a] for a in ARM8},**effects,
                            **{pair:difference_value(vals[pair[0]],vals[pair[-1]]) for pair in PAIRS}})
        for task in ("all","coverage","large"):
            strata=[("all","all")]
            if level=="conversation":strata+= [("order",x) for x in ("XY","YX","X","Y")]
            else:strata += [("placement",x) for x in ("first","second","isolated")]+[("question",x) for x in "XY"]
            for kind,key in strata:
                for metric in [x for x in next(iter(blocks.values()))["A"]]:
                    part=[r for r in raw if r["level"]==level and r["metric"]==metric and (task=="all" or r["task"]==task) and (kind=="all" or r[kind]==key)]
                    full=[r for r in part if r["known_cells"]==8]
                    summary_rows.append({"level":level,"task":task,"stratum":kind,"value":key,"metric":metric,"scheduled_blocks":len(part),"matched_blocks":len(full),
                       **{term:statistics.mean(r[term] for r in full) if full else None for term in FACTOR_TERMS}})
                    for pair in PAIRS:
                        p=[r[pair] for r in part if r[pair] is not None]
                        direct.append({"level":level,"task":task,"stratum":kind,"value":key,"metric":metric,"comparison":pair,"scheduled_blocks":len(part),"matched_pairs":len(p),
                                       "mean_delta":statistics.mean(p) if p else None,"positive":sum(x>0 for x in p),"negative":sum(x<0 for x in p),"equal":sum(x==0 for x in p)})
    return raw,summary_rows,direct
def run(export=False):
    st,waves,_=i.history(os.environ["GITHUB_SHA"],True);s=st["scored"];f=st["fake"];pp=[];rr=[]
    for row in i.rows():
        sid=i.sid(row);o=s["outcomes"].get(sid);start=s["starts"].get(sid);status=o["status"] if o else "interrupted" if start else "unstarted"
        phases=phase_rows(row,o);pp.extend(phases)
        rr.append({**row,"status":status,"start":bool(start),"outcome":bool(o),"run":start["run"] if start else None,
           "strict_complete":status=="complete","any_json_complete":bool(o and len(o["phases"])==len(row["order"]) and all(p["any_json"] for p in o["phases"])),
           "fact_grounded_complete":bool(o and len(o["phases"])==len(row["order"]) and all(p["fact_grounded"] is True for p in o["phases"])),
           "reason":o["reason"] if o else status,"elapsed_ms":o["elapsed_ms"] if o else None,"generations":len(o["calls"]) if o else None,
           "tool_calls":o["tool_calls"] if o else None,"start_sha256":i.digest(start) if start else None,"outcome_sha256":i.digest(o) if o else None})
    G=i.G;G(len(rr)==256 and len(pp)==384,"scheduled accounting")
    cells=[]
    for task in ("all","coverage","large"):
        for arm in "ABCDEFGH":
            for question in ("all","X","Y"):
                for placement in ("all","first","second","isolated"):
                    part=[p for p in pp if p["arm"]==arm and (task=="all" or p["task"]==task) and (question=="all" or p["question"]==question) and (placement=="all" or p["placement"]==placement)]
                    cells.append({"task":task,"arm":arm,"question":question,"placement":placement,**summary(part)})
    groups=defaultdict(dict)
    for p in pp:
        key=(p["task"],p["arm"],p["question"],p["repetition"]);G(p["placement"] not in groups[key],"duplicate matched placement");groups[key][p["placement"]]=p
    matches=[]
    for (task,arm,q,rep),v in groups.items():
        G(set(v)=={"first","second","isolated"},"missing scheduled placement")
        for m in METRICS:
            a,b,c=[v[k][m] for k in ("first","second","isolated")]
            diff=lambda x,y:int(x)-int(y) if type(x) is bool and type(y) is bool else None
            matches.append({"task":task,"arm":arm,"question":q,"repetition":rep,"metric":m,"first":a,"second":b,"isolated":c,
                  "second_minus_first":diff(b,a),"second_minus_isolated":diff(b,c),"first_minus_isolated":diff(a,c),"fully_matched":all(type(x) is bool for x in (a,b,c))})
    contrast=[]
    for task in ("all","coverage","large"):
        for q in ("all","X","Y"):
            for m in METRICS:
                for arm in "ABCDEFGH":
                    part=[x for x in matches if (task=="all" or x["task"]==task) and (q=="all" or x["question"]==q) and x["arm"]==arm and x["metric"]==m]
                    v={"task":task,"question":q,"metric":m,"arm":arm,"scheduled":len(part),"fully_matched":sum(x["fully_matched"] for x in part)}
                    for k in ("second_minus_first","second_minus_isolated","first_minus_isolated"):
                        vals=[x[k] for x in part if x[k] is not None]
                        v[k+"_n"]=len(vals);v[k+"_mean"]=statistics.mean(vals) if vals else None
                    contrast.append(v)
    comparisons=[]
    # Compare each arm's within-question position gap to A on matched task/question/rep.
    for task in ("all","coverage","large"):
        for q in ("all","X","Y"):
            for m in METRICS:
                part=[x for x in matches if (task=="all" or x["task"]==task) and (q=="all" or x["question"]==q) and x["metric"]==m]
                by=defaultdict(dict)
                for x in part:by[(x["task"],x["question"],x["repetition"])][x["arm"]]=x
                for arm in "BCDEFGH":
                    v={"task":task,"question":q,"metric":m,"arm":arm,"scheduled":len(by)}
                    for gap in ("second_minus_first","second_minus_isolated","first_minus_isolated"):
                        vals=[z[arm][gap]-z["A"][gap] for z in by.values() if z[arm][gap] is not None and z["A"][gap] is not None]
                        v[gap+"_n"]=len(vals);v[gap+"_mean"]=statistics.mean(vals) if vals else None
                    comparisons.append(v)
    transitions=[]
    for task in ("coverage","large"):
        for arm in "ABCDEFGH":
            for order in ("XY","YX"):
                part=[v for v in rr if v["task"]==task and v["arm"]==arm and v["order"]==order]
                for v in part:
                    p=[x for x in pp if x["slot"]==v["slot"]]
                    transitions.append({"task":task,"arm":arm,"order":order,"repetition":v["repetition"],"first_channel":p[0]["channel"],"second_channel":p[1]["channel"],"first_submitted":p[0]["submitted"],"second_submitted":p[1]["submitted"],"first_strict":p[0]["strict"],"second_strict":p[1]["strict"],"first_grounded":p[0]["grounded"],"second_grounded":p[1]["grounded"],"first_any_json":p[0]["any_json"],"second_any_json":p[1]["any_json"],"first_fact_grounded":p[0]["fact_grounded"],"second_fact_grounded":p[1]["fact_grounded"]})
    factor_raw,factor_summary,direct=compute_factorial(rr,pp)
    result={"study":i.STUDY,"prep":i.PREP,"reference":i.REFERENCE,"schedule":i.SCHEDULE,"manifest":i.MANIFEST,"checkpoint":s["checkpoint"],"next":s["next"],"fake_checkpoint":f["checkpoint"],"fake_next":f["next"],"waves":waves,"ledger":rr,"phases":pp,"groups":cells,"matched":matches,"contrasts":contrast,"relative_to_A":comparisons,"transitions":transitions,"factorial_blocks":factor_raw,"factorial_summary":factor_summary,"direct_pairs":direct}
    OUT.mkdir(parents=True,exist_ok=True);i.write(OUT/"report.json",result)
    md=["# Hybrid controller — observed collection","",f"Starts {len(s['starts'])}/256; outcomes {len(s['outcomes'])}; scheduled phases 384; recorded {sum(p['recorded'] for p in pp)}; untouched {256-len(s['starts'])}. Fake and probe excluded.",
       "Primary is all planned phases exact and grounded JSON (either channel) per scheduled conversation; phase strict and valid answer tool submission separate. Fact_match may be unclassified, never forced false. Unknown/unobserved explicit.","",
       "|Arm|Placement|Scheduled|Recorded|Submitted|Evidence|Strict|Any JSON|Grounded factual|Grounded JSON wrong channel|Evidence w/o answer|Known tokens (unknown calls)|",
       "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for v in cells:
        if v["task"]=="all" and v["question"]=="all":
            md.append(f"|{v['arm']}|{v['placement']}|{v['scheduled']}|{v['recorded']}|{v['submitted_yes']}|{v['grounded_yes']}|{v['strict_yes']}|{v['any_json_yes']}|{v['fact_grounded_yes']}|{v['grounded_json_wrong_channel']}|{v['evidence_without_submission']}|{v['total_tokens_sum']} ({v['total_tokens_unknown']})|")
    md+=["","## Matched position effects (valid tool submission)","","Second minus first/isolated. Count of paired known, then mean difference in percentage points. Same question, arm, task, repetition; history/evidence accumulation inseparable from position.","",
         "|Task|Question|Arm|Scheduled sets|Second−first n|pp|Second−isolated n|pp|","|---|---|---|---:|---:|---:|---:|---:|"]
    for v in contrast:
        if v["metric"]=="submitted" and v["task"]!="all":
            fmt=lambda x:"n/a" if x is None else f"{100*x:+.1f}"
            md.append(f"|{v['task']}|{v['question']}|{v['arm']}|{v['scheduled']}|{v['second_minus_first_n']}|{fmt(v['second_minus_first_mean'])}|{v['second_minus_isolated_n']}|{fmt(v['second_minus_isolated_mean'])}|")
    md+=["","## Primary conversation success by arm","","|Arm|Scheduled|Started|Outcome|Strict complete|Grounded JSON complete|Primary known|Fact grounded complete|", "|---|---:|---:|---:|---:|---:|---:|---:|"]
    for g in ARM8:
        v=[x for x in rr if x["arm"]==g]
        md.append(f"|{g}|{len(v)}|{sum(x['start'] for x in v)}|{sum(x['outcome'] for x in v)}|{sum(x['strict_complete'] for x in v)}|{sum(x['any_json_complete'] for x in v)}|{sum(x['primary_known'] for x in v)}|{sum(x['fact_grounded_complete'] for x in v)}|")
    md+=["","## Matched full factorial — known complete 8-cell blocks","", "Binary effects are percentage points; interactions difference-of-differences, not probability. Costs in tokens, not double-counted.", "", "|Level|Scenario|Metric|Matched / scheduled|R|E|F|RE|RF|EF|REF|","|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for v in factor_summary:
        if v["stratum"]=="all" and v["metric"] in ("strict","any_json","channel_gap","submitted","submitted_all","tokens","tokens_success"):
            def fmt(term):
                n=v[term];return "n/a" if n is None else f"{n:+.1f}" if v["metric"].startswith("tokens") else f"{100*n:+.1f}"
            md.append(f"|{v['level']}|{v['task']}|{v['metric']}|{v['matched_blocks']}/{v['scheduled_blocks']}|"+"|".join(fmt(k) for k in FACTOR_TERMS)+"|")
    md+=["","Targeted paired hybrid and permission contrasts, raw block values and all scenario/order/position contrasts in report.json.", "", "Conversation status counts: "+str(dict(Counter(x["status"] for x in rr)))+". Recorded phase channels, evidence, invalid envelopes, tools, stops, usage, timing, comparative gaps and matched transitions in report.json. Coverage and large stress remain separate.",
         f"Scored checkpoint {s['checkpoint']}; next untouched {s['next']}. Fake checkpoint {f['checkpoint']}; next fake {f['next']}."]
    (OUT/"report.md").write_text("\n".join(md)+"\n")
    if export:
        for name,v in [("slots",rr),("phases",pp),("groups",cells),("matched",matches),("contrasts",contrast),("relative-to-A",comparisons),("transitions",transitions),("factorial-blocks",factor_raw),("factorial-summary",factor_summary),("direct-pairs",direct)]:csvfile(OUT/(name+".csv"),v)
    print("\n".join(md));print("HYBRID TOTAL",len(s["starts"]),len(s["outcomes"]),"PHASES",sum(p["recorded"] for p in pp))
    print("HYBRID NEXT",s["next"],s["checkpoint"],"FAKE",f["next"],f["checkpoint"])
if __name__=="__main__":run()
