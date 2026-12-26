"""Frozen analysis: scheduled quality, all-attempt usage, and matched comparisons.
No raw content, new scoring, or missing-value imputation."""
import csv,json,statistics
from collections import Counter,defaultdict
from itertools import combinations
from pathlib import Path
import design
import runtime as r
def known_tot(v):return sum(x for x in v if type(x) in (int,float))
def ratio(a,b):return a/b if b else None
def delta(a,b):return a-b if a is not None and b is not None else None
def mean(v):
    x=[z for z in v if z is not None];return statistics.mean(x) if x else None
def slotrow(row):
    x=row.get("result") or {};calls=x.get("calls",[]);events=x.get("events",[]);commands=x.get("commands",[]);g=x.get("grade") or {};tests=(g.get("tests") or {}).get("counts") or {}
    usage=[c.get("usage") or {} for c in calls]
    totals=[u.get("total_tokens") for u in usage];unk=sum(type(v) is not int for v in totals)
    cost=[u.get("cost") for u in usage]
    full=row["outcome"] and unk==0
    native={"rtk_recall","lean_cli_recall","lean_recall"}
    generic={"read_output","find_output","page_output"}
    return {k:row[k] for k in ("slot","task","arm","repetition","position","block","start","outcome","run","start_sha256","outcome_sha256","status")} | {
        "solved":row["status"]=="solved","adjudicated":bool(x.get("grade") is not None and row["outcome"]),
        "termination":x.get("termination"),"fault":x.get("fault"),"patch_sha256":x.get("patch_sha256"),"changed_files":x.get("changed_files"),
        "grade_counts_ok":g.get("counts_ok"),"grade_typecheck":g.get("typed"),"grade_objections":len(g.get("objections",[])),
        "grade_test_count":tests.get("tests"),"grade_pass":tests.get("passed"),"grade_fail":tests.get("failed"),"grade_skip":tests.get("skipped"),
        "generations":x.get("generations"),"tool_calls":x.get("tool_calls"),"public_test_runs":x.get("public_test_runs"),
        "prompt_tokens_known":known_tot([u.get("prompt_tokens") for u in usage]),"completion_tokens_known":known_tot([u.get("completion_tokens") for u in usage]),
        "total_tokens_known":known_tot(totals),"unknown_usage_calls":unk,"usage_complete":bool(full),
        "unknown_slot_usage":row["start"] and not row["outcome"],"reported_cost":known_tot(cost),
        "unknown_cost_calls":sum(type(v) not in (int,float) for v in cost),
        "cached_tokens_known":known_tot([u.get("cached_tokens") for u in usage]),"reasoning_tokens_known":known_tot([u.get("reasoning_tokens") for u in usage]),
        "tool_errors":sum(bool(e.get("error")) for e in events),"native_recall_calls":sum(e["tool"] in native for e in events),
        "native_recall_errors":sum(e["tool"] in native and e["error"] for e in events),"generic_output_calls":sum(e["tool"] in generic for e in events),
        "public_commands":len(commands),"transformed_commands":sum(c.get("transformed") is True for c in commands),
        "native_receipts":sum(c.get("native_receipt") is True for c in commands),"native_verified":sum(c.get("native_full_verified") is True for c in commands),
        "native_verify_failed":sum(c.get("native_full_verified") is False for c in commands),
        "command_raw_bytes":known_tot([c.get("raw_bytes") for c in commands]),"command_shown_bytes":known_tot([c.get("shown_bytes") for c in commands]),
        "command_display_delta_known":sum(c["raw_bytes"]-c["shown_bytes"] for c in commands if type(c.get("raw_bytes")) is int and type(c.get("shown_bytes")) is int),
        "command_display_unknown":sum(type(c.get("raw_bytes")) is not int or type(c.get("shown_bytes")) is not int for c in commands),
        "command_truncated":sum(c.get("truncated") is True for c in commands),"command_timeout":sum(c.get("timeout") is True for c in commands),
        "message_bytes":known_tot([c.get("message_bytes") for c in calls]),"schema_bytes":known_tot([c.get("schema_bytes") for c in calls]),"tool_reply_bytes":known_tot([e.get("reply_bytes") for e in events]),
        "workspace_ms":x.get("workspace_ms"),"agent_ms":x.get("agent_ms"),"grade_ms":g.get("ms"),"wall_ms":x.get("elapsed_ms"),
        "provider_ms":known_tot([c.get("provider_ms") for c in calls]),"pacing_ms":known_tot([c.get("pacing_ms") for c in calls]),
        "test_ms":known_tot([c.get("test_ms") for c in commands]),"adapter_ms":known_tot([c.get("adapter_ms") for c in commands]),
        "receipt_verify_ms":x.get("receipt_verify_ms"),"tool_ms":known_tot([e.get("ms") for e in events])}
SUM_FIELDS=("generations","tool_calls","public_test_runs","prompt_tokens_known","completion_tokens_known","total_tokens_known","unknown_usage_calls","reported_cost","unknown_cost_calls","cached_tokens_known","reasoning_tokens_known","tool_errors","native_recall_calls","native_recall_errors","generic_output_calls","public_commands","transformed_commands","native_receipts","native_verified","native_verify_failed","command_raw_bytes","command_shown_bytes","command_display_delta_known","command_display_unknown","command_truncated","command_timeout","message_bytes","schema_bytes","tool_reply_bytes","workspace_ms","agent_ms","grade_ms","wall_ms","provider_ms","pacing_ms","test_ms","adapter_ms","receipt_verify_ms","tool_ms")
def summary(rows):
    count=len(rows);n=sum(x["start"] for x in rows);solved=sum(x["solved"] for x in rows)
    v={"scheduled":count,"starts":n,"outcomes":sum(x["outcome"] for x in rows),"adjudicated":sum(x["adjudicated"] for x in rows),"solved":solved,
       "unknown_slot_usage":sum(x["unknown_slot_usage"] for x in rows),"success_rate_scheduled":ratio(solved,count),"usage_complete_attempts":sum(x["usage_complete"] for x in rows)}
    for k in SUM_FIELDS:v[k]=known_tot([x.get(k) for x in rows])
    v.update(tokens_per_scheduled=ratio(v["total_tokens_known"],count),tokens_per_started=ratio(v["total_tokens_known"],n),
             tokens_per_solved_all_attempts=ratio(v["total_tokens_known"],solved),
             lower_bound=bool(v["unknown_usage_calls"] or v["unknown_slot_usage"] or n<count))
    for k in ("agent_ms","wall_ms","grade_ms"):
        vals=[x[k] for x in rows if type(x[k]) in (int,float)];v[k+"_median"]=statistics.median(vals) if vals else None
    return v
def csvfile(p,rows):
    if not rows:return
    with p.open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator="\n");w.writeheader();w.writerows(rows)
def analyze(report,dest):
    dest=Path(dest);dest.mkdir(parents=True,exist_ok=True)
    allrows={m:[slotrow(v) for v in report["states"][m]["rows"]] for m in ("pilot","scored")}
    groups=[]
    for m,rows in allrows.items():
        for t in ("all",*sorted({x["task"] for x in rows})):
            for a in design.ARMS:
                part=[x for x in rows if x["arm"]==a and (t=="all" or x["task"]==t)]
                groups.append({"mode":m,"task":t,"arm":a,**summary(part)})
    by=defaultdict(dict)
    for v in allrows["scored"]:by[(v["task"],v["repetition"])][v["arm"]]=v
    pairs=[]
    for (task,rep),v in by.items():
        r.G(set(v)==set(design.ARMS),"incomplete scheduled matched block")
        for low,high in combinations(design.ARMS,2):
            a,b=v[low],v[high];both_adj=a["adjudicated"] and b["adjudicated"];both_usage=a["usage_complete"] and b["usage_complete"]
            td=delta(b["total_tokens_known"],a["total_tokens_known"]) if both_usage else None
            pairs.append({"task":task,"repetition":rep,"comparison":high+" - "+low,
                "low_solved":a["solved"],"high_solved":b["solved"],"both_adjudicated":both_adj,
                "scheduled_success_delta":int(b["solved"])-int(a["solved"]),"known_success_delta":int(b["solved"])-int(a["solved"]) if both_adj else None,
                "low_tokens_known":a["total_tokens_known"],"high_tokens_known":b["total_tokens_known"],"both_usage_complete":both_usage,
                "token_delta_all_known_attempts":td,"token_delta_both_solved":td if a["solved"] and b["solved"] else None})
    pair_summary=[]
    for task in ("all",*sorted({x["task"] for x in pairs})):
        for c in sorted({x["comparison"] for x in pairs}):
            ps=[x for x in pairs if x["comparison"]==c and (task=="all" or x["task"]==task)]
            d=[x["known_success_delta"] for x in ps if x["known_success_delta"] is not None]
            a=[x["token_delta_all_known_attempts"] for x in ps];b=[x["token_delta_both_solved"] for x in ps]
            pair_summary.append({"task":task,"comparison":c,"scheduled_pairs":len(ps),"adjudicated_pairs":len(d),
                "scheduled_delta_success":mean([x["scheduled_success_delta"] for x in ps]),"known_delta_success":mean(d),
                "higher_only":sum(x==1 for x in d),"lower_only":sum(x==-1 for x in d),
                "all_usage_known_pairs":sum(x is not None for x in a),"mean_token_delta_all_known":mean(a),
                "both_solved_usage_pairs":sum(x is not None for x in b),"mean_token_delta_both_solved":mean(b)})
    csvfile(dest/"scored-slots.csv",allrows["scored"]);csvfile(dest/"pilot-slots.csv",allrows["pilot"]);csvfile(dest/"groups.csv",groups)
    csvfile(dest/"matched-pairs.csv",pairs);csvfile(dest/"matched-summary.csv",pair_summary)
    r.write(dest/"analysis.json",dict(study=design.STUDY,hashes=report["hashes"],groups=groups,matched=pair_summary,checkpoints={m:report["states"][m]["checkpoint"] for m in report["states"]}))
    def f(x):return "n/a" if x is None else f"{x:,.1f}"
    md=["# Real engineering benchmark — externally test-verified outcome","",
        "Primary: all scheduled attempts resolved by hidden behavioral/regression tests and static checks on a fresh candidate snapshot. Any incomplete/unadjudicated scheduled attempt is not a solved task. Cost numerator includes every attempted generation, including failures; known tokens are lower bounds when unknown or missing. Paired both-success cost is secondary, not the main claim.","",
        "|Arm|Scheduled|Started|Outcome|Adjudicated|Solved|Known tokens|Unknown calls|Known tokens/scheduled|Known tokens/solved (all attempt cost)|Actual transforms|Native recalls|",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for v in groups:
        if v["mode"]=="scored" and v["task"]=="all":
            md.append(f"|{v['arm']}|{v['scheduled']}|{v['starts']}|{v['outcomes']}|{v['adjudicated']}|{v['solved']}|{v['total_tokens_known']}|{v['unknown_usage_calls']}|{f(v['tokens_per_scheduled'])}|{f(v['tokens_per_solved_all_attempts'])}|{v['transformed_commands']}|{v['native_recall_calls']}|")
    md+=["","|Comparison (high − low)|Scheduled pairs|Adjudicated|Scheduled success delta pp|Known success delta pp|All known token pairs|Mean token delta|Both solved known pairs|Mean token delta (selected)|","|---|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for v in pair_summary:
        if v["task"]=="all":
            md.append(f"|{v['comparison']}|{v['scheduled_pairs']}|{v['adjudicated_pairs']}|{f(100*v['scheduled_delta_success'])}|{f(100*v['known_delta_success'] if v['known_delta_success'] is not None else None)}|{v['all_usage_known_pairs']}|{f(v['mean_token_delta_all_known'])}|{v['both_solved_usage_pairs']}|{f(v['mean_token_delta_both_solved'])}|")
    md+=["","Pilot separate; do not pool with scores. See per-task groups and slot telemetry for actual output transformations, native retrieval, tool/failures, token/cost coverage, separate workspace/agent/grade/provider/pacing/test/adapter timings. Lane width confounds raw elapsed. No statistical noninferiority or universal product claim: six scoped tasks, repeated model, same fixed controller. Real test execution is not a guarantee against every possible test-specific candidate; source patches and independent oracle verify the measured criteria. Unknown usage/cost is not zero."]
    (dest/"analysis.md").write_text("\n".join(md)+"\n")
    print("\n".join(md))
