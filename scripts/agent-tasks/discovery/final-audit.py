"""Final read-only audit of completed recall-discovery-v1; no provider transport."""
import base64,csv,hashlib,io,json,os,statistics,zipfile
from collections import Counter
from pathlib import Path
import infra as i
import analyze as a

FINAL_HEAD="bcf999032180997d8d048e25bf0e1b86bd13dec3"
CHECKPOINT="026d4acb2f6e897eb7594d7fbf4abf729768c6feeab6dcfb6e7543697a8b26d6"
REPORTS={51713453929:(17825742104,"sha256:1980afb19760f45b00c0a4b9f3b95562ca148909311d25f961bacb87e4c7df50"),51728697715:(17826439678,"sha256:f6df26938f358eace0935f261f6f2e06e49444bca9f7d91efbbf1eb290225f39")}
DEST=Path(os.environ["RUNNER_TEMP"])/"recall-discovery-final"
G=i.G
NATIVE=a.NATIVE
MEASURES=("native_use","strict_success","selective","tokens")
CONTRASTS=("B-A","C-A","D-B","D-C","D-A","interaction")
USAGE=("tokens","prompt_tokens","completion_tokens","cached_tokens","reasoning_tokens","cost","schema_bytes","before_schema_bytes","message_bytes","before_message_bytes","shown_bytes","backing_bytes","provider_ms","pacing_ms","tool_ms")
COUNTS=("native_events","cli","mcp","native_selected","invalid_receipt_references","selective","selective_ok","full","full_ok","task_aligned_selector","task_aligned_ok","slowest","generic","failed_tools","repeated_exact_route_request","generations","tool_calls")
def csvfile(name,rows):
    rows=list(rows);G(bool(rows),"empty "+name)
    with (DEST/name).open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator="\n");w.writeheader();w.writerows(rows)
def sha(b):return hashlib.sha256(b).hexdigest()
def read_report(run):
    meta=i.stable_inventory(run)[i.name("report",run)]
    G((meta["id"],meta["digest"])==REPORTS[run],"pinned aggregate mismatch")
    raw=i.wait_read(lambda end:i.gh_read(f"actions/artifacts/{meta['id']}/zip",end))
    G("sha256:"+sha(raw)==meta["digest"],"aggregate zip hash mismatch")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        G(sorted(z.namelist())==["report.json","report.md"] and z.getinfo("report.json").file_size<24*1024*1024,"aggregate contents")
        return json.loads(z.read("report.json"))
def flatten(d,keys):
    return {k+("_"+v if v else ""):d[k][v] if v else d[k] for k in keys for v in ("sum","known","unknown")}
def group_summary(rr):
    v=a.summary(rr);known=[r for r in rr if r["native_use"] is not None];obs=[r for r in rr if r["outcome"]]
    ev=v["phase_counts"];f=v["first_bundles"]
    complete=[r for r in obs if a.rsum(r,"tokens") is not None]
    return {"scheduled":len(rr),"starts":v["starts"],"outcomes":v["outcomes"],"recall_attempted_trials":v["native_trials"],"recall_known_trials":len(known),"recall_unknown_trials":v["unknown_use"],"native_proposed_trials":sum((r["native_selected"] or 0)>0 for r in obs),
      "valid_receipt_proposal_trials":sum((r["native_selected"] or 0)>(r["invalid_receipt_references"] or 0) for r in obs),
      "first_native_only":sum(r["first_native"]==1 and r["first_generic"]==0 for r in obs),"first_generic_only":sum(r["first_native"]==0 and r["first_generic"]==1 for r in obs),
      "first_both":sum(r["first_native"]==1 and r["first_generic"]==1 for r in obs),"first_other_or_none":sum(not (r["first_native"]==1 or r["first_generic"]==1) for r in obs),
      "generic_trials":sum((r["generic"] or 0)>0 for r in obs),"slowest_trials":sum((r["slowest"] or 0)>0 for r in obs),
      "complete_both_phases":v["complete"],"structured_both_phases":v["all_structured"],"status_counts":json.dumps(v["status"],sort_keys=True),"first_bundles":json.dumps(f,sort_keys=True),
      **{k:v[k]["sum"] for k in COUNTS},**flatten(v,USAGE),
      **{ "phases_"+k:value if type(value) is not dict else json.dumps(value,sort_keys=True) for k,value in ev.items()},
      "fully_observed_token_slots":len(complete),"median_known_slot_tokens":statistics.median([a.rsum(r,"tokens") for r in complete]) if complete else None,
      "median_slot_elapsed_ms":statistics.median(r["elapsed_ms"] for r in obs) if obs else None}
def pct(n,d):return "n/a" if not d else f"{100*n/d:.1f}%"
def pp(x):return "n/a" if x is None else f"{x*100:+.1f}"
def num(n):return "n/a" if n is None else f"{n:,.0f}"
def as_label(r):return (r["row"]["task"],r["row"]["arm"],r["row"]["group"])
def main():
    G(not os.environ.get("OPENROUTER_API_KEY"),"audit must not have inference secret")
    G(os.environ["GITHUB_REPOSITORY"]==i.REPO and os.environ["GITHUB_REF"]=="refs/heads/"+i.BRANCH and os.environ["GITHUB_ACTOR"]==i.ACTOR and os.environ["GITHUB_RUN_ATTEMPT"]=="1","audit caller")
    G(i.git("merge-base","--is-ancestor",FINAL_HEAD,"HEAD")=="" and not i.git("diff","--name-only",FINAL_HEAD,"HEAD","--",i.REQ,i.WF,"scripts/agent-tasks/discovery/infra.py","scripts/agent-tasks/discovery/analyze.py","scripts/agent-tasks/discovery/collect.py","scripts/agent-tasks/discovery/study.py","scripts/agent-tasks/discovery/check.py"),"collection drift")
    i.initial_qualification();i.study.v1.frozen.verify(i.PACK)
    for run in REPORTS:
        z=i.api("actions/runs/"+str(run));G(z["status"]=="completed" and z["run_attempt"]==1,"wave not final")
    first=read_report(51713453929);final=read_report(51728697715)
    G(first["checkpoint"]=="1d160eb463e8508844f4e5d0045959171cb1214b8e95236dc368272d9b5bebd0" and sum(r["start"] for r in first["slots"])==81,"wave1 checkpoint")
    st,waves,_=i.history(FINAL_HEAD);s=st["scored"];f=st["fake"]
    G(s["checkpoint"]==final["checkpoint"]==CHECKPOINT and final["next"] is None and s["next"] is None and len(s["starts"])==len(s["outcomes"])==96,"incomplete or wrong final ledger")
    G(len(f["starts"])==12 and len(f["outcomes"])==11,"fake history drift")
    width={w["run"]:w["width"] for w in waves}
    rr=[a.slot(row,s,width) for row in i.rows()]
    G(rr==final["slots"] and s["ledger"]==final["ledger"],"recomputed per-slot metrics differ from aggregate")
    G(all(r["status"]==s["outcomes"][r["slot"]]["status"] for r in rr),"outcome mismatch")
    G(all(w["starts"]==w["outcomes"] for w in waves if w["mode"]=="scored"),"missing scored outcomes")
    DEST.mkdir(parents=True,exist_ok=True)
    rows=[];ph=[]
    for r in rr:
        ident={"slot":r["slot"],**r["row"],"run":r["run"],"wave_width":r["wave_width"]}
        o=s["outcomes"][r["slot"]]
        rows.append({**ident,"status":r["status"],"reason":r["reason"],"native_use":r["native_use"],"complete_correct":r["complete_correct"],"all_structured":r["all_structured"],
          "first_detail_bundle":"+".join(r["first_detail_bundle"] or []),"first_native":r["first_native"],"first_generic":r["first_generic"],
          "initial_schema_bytes":r["initial_schema_bytes"],"elapsed_ms":r["elapsed_ms"],**{k:r[k] for k in COUNTS},**flatten(r,USAGE),
          "start_sha256":i.digest(s["starts"][r["slot"]]),"outcome_sha256":i.digest(o)})
        for p in r["phases"]:
            ph.append({**ident,**{k:v for k,v in p.items() if k not in ("input","output")},**flatten(p,("input","output"))})
    csvfile("slots.csv",rows);csvfile("phases.csv",ph)
    group_rows=[];group_lookup={}
    for task in ("all","coverage","slowest","large"):
        for arm in ("all","lean-cli","lean-mcp"):
            part=[r for r in rr if (task=="all" or r["row"]["task"]==task) and (arm=="all" or r["row"]["arm"]==arm)]
            for g in "ABCD":
                sub=[r for r in part if r["row"]["group"]==g]
                v=group_summary(sub);group_lookup[(task,arm,g)]=v
                group_rows.append({"stratum":"task-interface","task":task,"arm":arm,"group":g,"native_first":"","position":"","wave":"",**v})
    for arm in ("lean-cli","lean-mcp"):
        for g in "ABCD":
            for native_first in (True,False):
                sub=[r for r in rr if r["row"]["arm"]==arm and r["row"]["group"]==g and r["row"]["native_first"]==native_first]
                group_rows.append({"stratum":"tool-order","task":"all","arm":arm,"group":g,"native_first":native_first,"position":"","wave":"",**group_summary(sub)})
    for position in range(1,5):
        for g in "ABCD":
            sub=[r for r in rr if r["row"]["position"]==position and r["row"]["group"]==g]
            group_rows.append({"stratum":"execution-position","task":"all","arm":"all","group":g,"native_first":"","position":position,"wave":"",**group_summary(sub)})
    for wave in REPORTS:
        for g in "ABCD":
            sub=[r for r in rr if r["run"]==wave and r["row"]["group"]==g]
            group_rows.append({"stratum":"wave","task":"all","arm":"all","group":g,"native_first":"","position":"","wave":wave,**group_summary(sub)})
    csvfile("groups.csv",group_rows)
    contrast_rows=[];block_rows=[]
    for k,factor in final["factorial"].items():
        for metric in MEASURES:
            v=factor[metric];contrast_rows.append({"stratum":k,"metric":metric,"matched":v["n"],"missing":len(v["missing"]),**v["means"]})
            if k=="all/all":
                for item in v["matched"]+v["missing"]:
                    t,arm,rep=item["block"];block_rows.append({"task":t,"arm":arm,"repetition":rep,"metric":metric,"matched":all(x is not None for x in item["values"].values()),**{g:item["values"].get(g) for g in "ABCD"},**{c:item.get(c) for c in CONTRASTS}})
    csvfile("contrasts.csv",contrast_rows);csvfile("matched-blocks.csv",block_rows)
    artifacts=[]
    for w in waves:
        for x in w["artifacts"]:artifacts.append({"scope":w["mode"],"run":w["run"],"name":x["name"],"artifact_id":x["id"],"digest":x["digest"],"expires_at":x["expires_at"]})
    q=i.stable_inventory(i.QUAL_RUN)["discovery-offline"];artifacts.append({"scope":"qualification","run":i.QUAL_RUN,"name":q["name"],"artifact_id":q["id"],"digest":q["digest"],"expires_at":q["expires_at"]})
    # Include qualification evidence for exact collection control and source pack, but never access #311 collection journals.
    control="023a89e5a6cfea46ede58f91bf3af45fd67a174f"
    for r in i.match_runs(control,i.OFFLINE):
        if r["conclusion"]=="success":
            q=i.stable_inventory(r["id"])["discovery-offline"];artifacts.append({"scope":"qualification","run":r["id"],"name":q["name"],"artifact_id":q["id"],"digest":q["digest"],"expires_at":q["expires_at"]})
    pack=i.api("actions/artifacts/17800352292")
    G(pack["digest"]=="sha256:84d5cda6a9491408fc25880263b5abb8d45d09939c376602c4a041911a946a8e","pack pin")
    artifacts.append({"scope":"frozen-input","run":51665289906,"name":pack["name"],"artifact_id":pack["id"],"digest":pack["digest"],"expires_at":pack["expires_at"]})
    csvfile("artifact-manifest.csv",sorted(artifacts,key=lambda r:(r["scope"],r["run"],r["name"])))
    group=[group_lookup[("all","all",g)] for g in "ABCD"]
    md=["# Recall discovery: final audited results","","**96/96 starts, 96/96 outcomes, zero orphan scored starts, zero untouched slots. No further inference.**",
        f"Checkpoint `{CHECKPOINT}`. Frozen inputs, schedule, controller and aggregate verified in a new Ubuntu runner. Fake controls excluded: 12 starts, 11 outcomes, one deliberate interruption. Only two scored waves, widths 20 and 6.",
        "", "A string/original description; B object/original; C string/capability description; D object/capability. Primary rate per all 24 scheduled per group; unknown separately. Actual executed native events, not tool proposals or receipt presence.",
        "", "|Group|Native trials / 24|Known denom|Proposed trials|Invalid ID references|CLI/MCP events|Selective OK / attempts|Full OK / reads|Task-aligned OK / attempts|Slowest use trials|Strict correct /24|",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for g,v in zip("ABCD",group):
        md.append(f"|{g}|{v['recall_attempted_trials']}/24 ({pct(v['recall_attempted_trials'],24)})|{v['recall_known_trials']}|{v['native_proposed_trials']}|{v['invalid_receipt_references']}|{v['cli']}/{v['mcp']}|{v['selective_ok']}/{v['selective']}|{v['full_ok']}/{v['full']}|{v['task_aligned_ok']}/{v['task_aligned_selector']}|{v['slowest_trials']}|{v['complete_both_phases']}/24|")
    md+=["","## First investigation bundle, generic use and faults","","|Group|Native only|Generic only|Both (simultaneous)|Other/none|Generic trials /24|Generic calls|Repeated route/args|Tool errors|Generations|Tool calls|","|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for g,v in zip("ABCD",group):
        md.append(f"|{g}|{v['first_native_only']}|{v['first_generic_only']}|{v['first_both']}|{v['first_other_or_none']}|{v['generic_trials']}|{v['generic']}|{v['repeated_exact_route_request']}|{v['failed_tools']}|{v['generations']}|{v['tool_calls']}|")
    md+=["","## Evidence and answer submission (48 phases per group)","","|Group|Recorded|Evidence before answer|Structured submission|Exact|Correct+grounded|Evidence without submission|Both structured|Strict both correct|","|---|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for g,v in zip("ABCD",group):
        md.append(f"|{g}|{v['phases_recorded']}|{v['phases_evidence']}|{v['phases_structured']}|{v['phases_exact']}|{v['phases_correct']}|{v['phases_evidence_without_submission']}|{v['structured_both_phases']}|{v['complete_both_phases']}|")
    md+=["","## Cumulative work including failed trials","","|Group|Input tokens|Output tokens|Total known|Calls missing token usage|Reported cost USD (unknown calls)|Schema bytes before → after|Message bytes before → after|Median elapsed seconds|Provider seconds|Pacing seconds|Tool seconds|","|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for g,v in zip("ABCD",group):
        md.append(f"|{g}|{num(v['prompt_tokens_sum'])}|{num(v['completion_tokens_sum'])}|{num(v['tokens_sum'])}|{v['tokens_unknown']}|{v['cost_sum']} ({v['cost_unknown']})|{num(v['before_schema_bytes_sum'])} → {num(v['schema_bytes_sum'])}|{num(v['before_message_bytes_sum'])} → {num(v['message_bytes_sum'])}|{v['median_slot_elapsed_ms']/1000:.1f}|{(v['provider_ms_sum'] or 0)/1000:.1f}|{(v['pacing_ms_sum'] or 0)/1000:.1f}|{(v['tool_ms_sum'] or 0)/1000:.1f}|")
    md+=["","Cached and reasoning tokens are subsets, not extra tokens. Known totals exclude unknown calls; no imputation. Schema/message sizes are UTF-8 bytes, not tokens. Pacing and wave width confound latency; do not construe as product latency. Median elapsed includes interrupted trials. All-four-correct paired blocks: "+str(len(final["matched_correct"]))+"/24; no matched-success-only cost superiority conclusion if zero.","","## Scenario/interface strata (four per group; Large is separate stress)","","|Scenario/interface|Group|Native /4 (known)|First native/generic/both|Selective/full|Slowest|Evidence /8|Structured /8|Exact /8|Strict /4|Known tokens (missing calls)|","|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for task in ("coverage","slowest","large"):
        for arm in ("lean-cli","lean-mcp"):
            for g in "ABCD":
                v=group_lookup[(task,arm,g)];md.append(f"|{task}/{arm}|{g}|{v['recall_attempted_trials']} ({v['recall_known_trials']})|{v['first_native_only']}/{v['first_generic_only']}/{v['first_both']}|{v['selective']}/{v['full']}|{v['slowest']}|{v['phases_evidence']}|{v['phases_structured']}|{v['phases_exact']}|{v['complete_both_phases']}|{num(v['tokens_sum'])} ({v['tokens_unknown']})|")
    md+=["","## Matched factorial contrasts: primary recall attempt","", "Percentage points, equal weight over full blocks with known metric in all four cells. Unknown blocks excluded explicitly, not counted as non-use.","","|Stratum|Matched|Missing|B−A|C−A|D−B|D−C|D−A|Interaction|","|---|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for key,metrics in final["factorial"].items():
        x=metrics["native_use"];md.append(f"|{key}|{x['n']}|{len(x['missing'])}|"+ "|".join(pp(x["means"][c]) for c in CONTRASTS)+"|")
    md+=["","Secondary matched contrasts (strict correctness, selective counts and known tokens) and their actual matched/missing denominators are in contrasts.csv; all 24 blocks and raw A/B/C/D values in matched-blocks.csv. For primary, compare the 24 scheduled rates above with the complete-case block means. No statistical significance claim.","","## Tool order and execution position","","|Interface|Group|Native first? |Native / scheduled (known)|","|---|---|---|---:|"]
    for v in group_rows:
        if v["stratum"]=="tool-order":md.append(f"|{v['arm']}|{v['group']}|{v['native_first']}|{v['recall_attempted_trials']}/{v['scheduled']} ({v['recall_known_trials']})|")
    md+=["","|Execution position|Group|Native / scheduled (known)|","|---:|---|---:|"]
    for v in group_rows:
        if v["stratum"]=="execution-position":md.append(f"|{v['position']}|{v['group']}|{v['recall_attempted_trials']}/{v['scheduled']} ({v['recall_known_trials']})|")
    md+=["","Native tool placement balanced, but coupled to repetition; not an independently randomized factor. Different wave widths, pacing/cache and timing are operational confounds.","","## Interruptions and reason codes","","|Slot|Group|Status|Reason|Generations|Native attempts|","|---|---|---|---|---:|---:|"]
    for r in rr:
        if r["status"] in ("provider_interrupted","harness_fault","incomplete"):md.append(f"|{r['slot']}|{r['row']['group']}|{r['status']}|{r['reason']}|{r['generations']}|{r['native_events']}|")
    md+=["","Scored status totals: "+str(dict(Counter(r["status"] for r in rr)))+". Wave 1 shard 1 blocked before its next start on global_clock_not_verified (authenticated remaining 591); that slot was intact and resumed in wave 2. Two other wave 1 shards and one wave 2 shard stopped after provider_interrupted outcomes. All starts/outcomes verified, no scored retries.",
         "", "Source waves: [wave 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51713453929), [wave 2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51728697715). Artifact paths and SHA-256 in artifact-manifest.csv. Raw answers and model text are not exported; phase booleans, exact selector counts, sanitized codes and hashes only. Original artifact expiry is recorded. CSVs are durable metrics, not raw re-execution evidence.",""]
    (DEST/"final-report.md").write_text("\n".join(md),encoding="utf-8")
    files=sorted(p for p in DEST.iterdir() if p.is_file())
    (DEST/"SHA256SUMS").write_text("".join(f"{sha(p.read_bytes())}  {p.name}\n" for p in files))
    print("\n".join(md));print("FINAL DISCOVERY AUDIT",len(rr),s["checkpoint"],"NEXT",s["next"],"FILES",len(files))
    # Transport only the metric-only outputs through chunked logs for a durable exact-byte commit.
    for p in files+[DEST/"SHA256SUMS"]:
        raw=p.read_bytes();enc=base64.b64encode(raw).decode()
        chunks=[enc[k:k+3000] for k in range(0,len(enc),3000)]
        for n,x in enumerate(chunks):print("EXPORT",p.name,sha(raw),n+1,len(chunks),x)
if __name__=="__main__":main()
