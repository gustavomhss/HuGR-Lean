#!/usr/bin/env python3
"""Combine strictly graded first-screen responses with actual provider receipts."""
import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path

def read(p):return json.loads(p.read_bytes())
def sha(b):return hashlib.sha256(b).hexdigest()
def main():
    p=argparse.ArgumentParser()
    p.add_argument("packet",type=Path);p.add_argument("provider",type=Path);p.add_argument("out",type=Path)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    responses=a.provider/"responses";responses.mkdir(parents=True,exist_ok=True)
    grade=a.out/"grade.json"
    run=subprocess.run([sys.executable,str(Path(__file__).with_name("w05-sqlite-utility-grade.py")),
        str(a.packet),str(responses),str(grade)],check=False)
    assert grade.is_file(),"Strict grader did not produce a report"
    g=read(grade);key=read(a.packet/"answer-key.json");manifest=read(a.packet/"manifest.json")
    ev=read(a.provider/"evaluation.json")
    assert ev["schema"]=="hugr-lean/dominance/w05-sqlite-utility-provider/1"
    assert ev["model"]=="nvidia/nemotron-3-ultra-550b-a55b:free" and ev["provider"]=="nvidia"
    schedule=read(a.provider/"schedule.json")
    assert ev["scheduleSha"]==sha((a.provider/"schedule.json").read_bytes())
    assert ev["tranche"]==1 and ev["selected"]==schedule["batches"][0] and len(ev["selected"])==50
    selected=set(ev["selected"])
    assert ev["manifestSha"]==sha((a.packet/"manifest.json").read_bytes())
    tasks={r["task_id"]:r for r in key["tasks"]}
    records={r["id"]:r for r in ev["records"]}
    public={r["task_id"]:r for r in manifest["tasks"]}
    assert len(records)==len(tasks)==len(public)==144 and records.keys()==tasks.keys()==public.keys()
    for tid,r in records.items():
        assert r["promptSha"]==public[tid]["prompt_sha256"]
        if tid not in selected:assert r["state"]=="NOT_SUBMITTED"
        if "responseSha" in r:
            assert sha((a.provider/"provider"/(tid+".body")).read_bytes())==r["responseSha"]
        if r["state"]=="ANSWER_RECEIVED":
            assert sha((responses/(tid+".json")).read_bytes())==r["answerSha"]
            assert r["reportedModel"]==ev["model"] and r["reportedProvider"].lower()==ev["provider"]
            assert r["usage"] is not None
        else:assert not (responses/(tid+".json")).is_file()
    summary=[]
    tranche=[]
    graded={r["task_id"]:r for r in g["results"]}
    for arm in ("original","candidate"):
        for fmt in ("all","json","csv"):
            for scope in ("all","eligible","controls"):
                ids=[tid for tid,k in tasks.items() if k["arm"]==arm and (fmt=="all" or k["format"]==fmt)
                     and (scope=="all" or k["eligible"]==(scope=="eligible"))]
                if not ids:continue
                picked=[i for i in ids if i in selected]
                if picked:
                    tranche.append({"arm":arm,"format":fmt,"scope":scope,"planned":len(picked),
                        "all_correct":sum(graded[i]["all_correct"] for i in picked),
                        "correct_questions":sum(graded[i]["correct_questions"] for i in picked),
                        "questions":sum(graded[i]["questions"] for i in picked),
                        "answers":sum(records[i]["state"]=="ANSWER_RECEIVED" for i in picked)})
                rows=[records[i] for i in ids]
                usage=[r["usage"] for r in rows if r["usage"] is not None]
                grading=next(x for x in g["summary"] if x["arm"]==arm and x["format"]==fmt and x["scope"]==scope)
                summary.append({**grading,"submitted":sum(r["state"]!="NOT_SUBMITTED" for r in rows),
                    "usage_receipts":len(usage),"known_prompt_tokens":sum(u["prompt_tokens"] for u in usage),
                    "known_completion_tokens":sum(u["completion_tokens"] for u in usage),
                    "known_total_tokens":sum(u["total_tokens"] for u in usage),
                    "known_cost_usd":sum(u["cost"] for u in usage),
                    "truncated":sum(r.get("finishReason")=="length" for r in rows)})
    submitted=sum(r["state"]!="NOT_SUBMITTED" for r in records.values())
    unknown=sum(r["state"]!="NOT_SUBMITTED" and r["usage"] is None for r in records.values())
    assert submitted==ev["submitted"] and unknown==ev["unknownCostRequests"]
    total=sum(r["usage"]["cost"] for r in records.values() if r["usage"] is not None)
    assert abs(total-ev["knownCostUsd"])<1e-8
    complete=False
    tranche_complete=ev["stopReason"] is None and submitted==50 and unknown==0 and all(records[i]["state"]=="ANSWER_RECEIVED" for i in selected) and total==0
    n=next(r for r in summary if r["arm"]=="original" and r["format"]=="all" and r["scope"]=="eligible")
    c=next(r for r in summary if r["arm"]=="candidate" and r["format"]=="all" and r["scope"]=="eligible")
    regressions=sum(r["regression"] for r in g["pairs"])
    status="PARTIAL_TRANCHE_COMPLETE" if tranche_complete else "PARTIAL_TRANCHE_INTERRUPTED"
    saving=100*(1-c["known_total_tokens"]/n["known_total_tokens"]) if complete and n["known_total_tokens"] else None
    report={"schema":"hugr-lean/dominance/w05-sqlite-utility-accounting/1","model":ev["model"],"provider":ev["provider"],
        "sourceCandidate":ev["candidate"],"disposition":status,"stopReason":ev["stopReason"],"planned":144,
        "submitted":submitted,"unknownCostRequests":unknown,"knownCostUsd":total,
        "paired_regressions":regressions,"eligible_first_screen_total_token_reduction_pct":saving,
        "complete_task_net_savings":None,"summary":summary,"tranche":tranche,"tranchePlanned":50,"trancheComplete":tranche_complete}
    (a.out/"accounting.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    md=["# W05 Nemotron 3 Ultra — first-screen utility","",
        "Disposition: "+status+"; submitted: "+str(submitted)+"/144; known cost USD: "+format(total,".6f")+"; unknown-cost requests: "+str(unknown),
        "Stop reason: "+str(ev["stopReason"]),"",
        "| Arm | Format | Scope | Correct tasks | Correct questions | Usage receipts | Prompt tokens* | Completion tokens* | Known USD |",
        "|---|---|---|---:|---:|---:|---:|---:|---:|"]
    for r in summary:
        if r["scope"]=="eligible" or r["format"]=="all":
            md.append("| "+" | ".join(map(str,[r["arm"],r["format"],r["scope"],str(r["all_correct"])+"/"+str(r["tasks"]),
                str(r["correct_questions"])+"/"+str(r["questions"]),r["usage_receipts"],r["known_prompt_tokens"],r["known_completion_tokens"],
                format(r["known_cost_usd"],".6f")]))+" |")
    md+=["","Tranche 1 (not whole study): "+json.dumps([x for x in tranche if x["format"]=="all" and x["scope"]=="all"]), "*Known provider usage only; incomplete requests are not silently counted as zero.",
         "Paired regressions: "+str(regressions)+". Eligible first-screen total token reduction: "+str(saving)+".",
         "Complete-task savings and native-route qualification remain unmeasured."]
    print("\n".join(md))
    import os
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"],"a",encoding="utf-8") as f:f.write("\n".join(md)+"\n")
    if not tranche_complete:raise SystemExit(1)
if __name__=="__main__":main()
