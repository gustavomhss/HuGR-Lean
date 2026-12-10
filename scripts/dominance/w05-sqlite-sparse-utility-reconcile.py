#!/usr/bin/env python3
"""Reconcile both run receipts, then report matched-pair quality and observed usage."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

def read(p):return json.loads(p.read_bytes())
def sha(b):return hashlib.sha256(b).hexdigest()
def main():
    p=argparse.ArgumentParser()
    for k in ("packet","prior","combined","out"):p.add_argument(k,type=Path)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    prior_raw=(a.prior/"evaluation.json").read_bytes()
    assert (a.combined/"previous-evaluation.json").read_bytes()==prior_raw
    old=json.loads(prior_raw);new=read(a.combined/"evaluation.json")
    assert old["candidate"]=="e362e333bef5a8ffce6a5aeb111bc4d7de9de2fd"
    assert old["submitted"]==39 and old["unknownCostRequests"]==1 and old["stopReason"]=="TRANSPORT_ERROR"
    c=new["continuation"]
    assert c["previousSha"]==sha(prior_raw) and c["previousCandidate"]==old["candidate"]
    assert c["previousSubmitted"]==39 and c["previousRun"]==48465776773 and c["plannedNew"]==105
    assert c["previousUnknownCostRequests"]==1 and c["previousStop"]=="TRANSPORT_ERROR"
    for k in ("schema","model","provider","manifestSha","maxOutputTokens","maxPricePerMillion","operationalBudgetUsd","dataCollection","reasoningRequested","trial","quota"):
        assert new[k]==old[k],k
    assert len(new["records"])==len(old["records"])==144
    old_by={r["id"]:r for r in old["records"]};new_by={r["id"]:r for r in new["records"]}
    assert len(old_by)==len(new_by)==144 and old_by.keys()==new_by.keys()
    retained=0;new_sent=0
    for tid,r in old_by.items():
        n=new_by[tid]
        for k in ("id","promptSha","bodySha"):assert n[k]==r[k]
        if r["state"]!="NOT_SUBMITTED":
            assert n==r,"previously submitted slot changed: "+tid
            retained+=1
            for kind,suffix,digest in (("provider",".body","responseSha"),("responses",".json","answerSha")):
                if digest in r:
                    raw=(a.prior/kind/(tid+suffix)).read_bytes()
                    assert sha(raw)==r[digest]
                    assert (a.combined/kind/(tid+suffix)).read_bytes()==raw
        elif n["state"]!="NOT_SUBMITTED":new_sent+=1
    assert retained==39 and new_sent==new["submitted"]-39==c["newSubmitted"]
    assert 0<=new_sent<=105 and new["unknownCostRequests"]>=1
    if new_sent:assert new["continuationQuota"]["remaining"]>=105
    # Preserve the original strict grading criteria and whole-study denominator.
    result=subprocess.run([sys.executable,str(Path(__file__).with_name("w05-sqlite-sparse-utility-accounting.py")),
        str(a.packet),str(a.combined),str(a.out)],check=False)
    assert (a.out/"grade.json").is_file() and (a.out/"accounting.json").is_file()
    grade=read(a.out/"grade.json");accounting=read(a.out/"accounting.json")
    assert accounting["disposition"]=="INCOMPLETE"
    key=read(a.packet/"answer-key.json")
    labels={r["task_id"]:r for r in key["tasks"]}
    graded={r["task_id"]:r for r in grade["results"]}
    assert labels.keys()==new_by.keys()==graded.keys()
    pairs={}
    for tid,k in labels.items():pairs.setdefault(k["pair_id"],{})[k["arm"]]=tid
    assert len(pairs)==72
    summary=[]
    for fmt in ("all","json","csv"):
        for scope in ("eligible","global"):
            selected=[]
            for pair,arms in pairs.items():
                n,cand=arms["original"],arms["candidate"]
                k=labels[n]
                if (fmt!="all" and k["format"]!=fmt) or (scope=="eligible" and not k["eligible"]):continue
                selected.append((n,cand))
            # A missing response is not evidence of a semantic regression.
            # Whole-cohort scores remain in the original grader; matched pair
            # diagnostics use only both-text-available pairs and label that subset.
            matched=[(n,c) for n,c in selected if all(new_by[t]["state"]=="ANSWER_RECEIVED" for t in (n,c))]
            usage_matched=[(n,c) for n,c in selected if all(new_by[t]["usage"] is not None for t in (n,c))]
            row={"format":fmt,"scope":scope,"plannedPairs":len(selected),"bothTextAvailable":len(matched),
                 "bothUsageAvailable":len(usage_matched),"missingTextPairs":len(selected)-len(matched)}
            for arm,i in (("original",0),("candidate",1)):
                gs=[graded[p[i]] for p in matched]
                us=[new_by[p[i]]["usage"] for p in usage_matched]
                row[arm]={"matchedCorrectQuestions":sum(g["correct_questions"] for g in gs),
                     "matchedQuestions":sum(g["questions"] for g in gs),"matchedFullyCorrect":sum(g["all_correct"] for g in gs),
                     "matchedPromptTokens":sum(u["prompt_tokens"] for u in us),
                     "matchedCompletionTokens":sum(u["completion_tokens"] for u in us)}
            row["observedMatchedRegressions"]=sum(graded[n]["all_correct"] and not graded[c]["all_correct"] for n,c in matched)
            row["observedMatchedImprovements"]=sum(not graded[n]["all_correct"] and graded[c]["all_correct"] for n,c in matched)
            summary.append(row)
    report={"disposition":"INCOMPLETE_RETAINED_UNKNOWN_REQUEST","previousRun":48465776773,
        "previousSubmitted":39,"newSubmitted":new_sent,"totalSubmitted":new["submitted"],
        "answers":sum(r["state"]=="ANSWER_RECEIVED" for r in new_by.values()),"unknownCostRequests":new["unknownCostRequests"],
        "knownCostUsd":new["knownCostUsd"],"continuationStop":new["stopReason"],"summary":summary,
        "qualification":None,"completeTaskNetSavings":None}
    (a.out/"continuation-accounting.json").write_text(json.dumps(report,indent=2)+"\n")
    print("CONTINUATION "+json.dumps({k:v for k,v in report.items() if k!="summary"}))
    for row in summary:
        print("MATCHED_PAIRS "+json.dumps(row))
    # An archived unknown-usage slot necessarily keeps the experiment incomplete.
    raise SystemExit(1)
if __name__=="__main__":main()
