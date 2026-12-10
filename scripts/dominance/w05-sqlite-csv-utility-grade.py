#!/usr/bin/env python3
"""Strict unchanged answer contract plus prospective, separate numeric-value diagnostic."""
import argparse
import importlib.util
import json
import hashlib
from pathlib import Path
import re
import sys

spec=importlib.util.spec_from_file_location("frozen_grade",Path(__file__).with_name("w05-sqlite-utility-grade.py"))
strict=importlib.util.module_from_spec(spec);spec.loader.exec_module(strict)
TRIAL="w05-standard-csv-json-low-16384-v1"
PIN="702f95dff35dd798321597874a968281f27348de"
NUM={"addr","p1","p2","p3","p5"}
INTEGER=re.compile(r"(?:0|-?[1-9][0-9]{0,23})\Z")
def read(path):return strict.read(path)
def sha(b):return hashlib.sha256(b).hexdigest()
def exact_decimal(expected,actual):
    if strict.exact(expected,actual):return True
    return type(expected) is str and INTEGER.fullmatch(expected) is not None and type(actual) is int and str(actual)==expected
def factual(expected,actual):
    if type(actual) is not dict or expected.keys()!=actual.keys():return 0,False
    good=0
    for k,v in expected.items():
        got=actual[k]
        if k in ("instruction_a","instruction_b"):
            ok=type(got) is dict and got.keys()==v.keys() and all(
                exact_decimal(w,got[f]) if f in NUM else strict.exact(w,got[f]) for f,w in v.items())
        elif k=="opcode_addresses":
            ok=type(got) is list and len(got)==len(v) and all(exact_decimal(x,y) for x,y in zip(v,got))
        else:ok=strict.exact(v,got)
        good+=bool(ok)
    return good,good==len(expected)
def controls():
    e={"instruction_a":{"addr":"1","p1":"0","p2":"9007199254740993","p3":"-2","p4":"123","p5":"0","comment":None,"opcode":"Column"},
       "opcode_addresses":["1","2"],"instruction_count":2}
    a={"instruction_a":{**e["instruction_a"],"addr":1,"p1":0,"p2":9007199254740993,"p3":-2,"p5":0},
       "opcode_addresses":[1,2],"instruction_count":2}
    assert strict.grade(e,a)==(1,False) and factual(e,a)==(3,True)
    for f,bad in [("p4",123),("p2",9007199254740992),("p1",False),("p1",0.0),("comment",""),("addr","01")]:
        x={**a,"instruction_a":{**a["instruction_a"],f:bad}}
        assert factual(e,x)==(2,False),(f,bad)
    assert factual(e,{**a,"opcode_addresses":[2,1]})==(2,False)
    assert factual(e,{**a,"extra":1})==(0,False)
    assert factual(e,None)==(0,False)
    return 10
def main():
    if sys.argv[1:]==["--self-test"]:
        print(json.dumps({"diagnosticControls":controls(),"modelCalls":0}));return
    p=argparse.ArgumentParser()
    for k in ("packet","provider","out"):p.add_argument(k,type=Path)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);assert controls()==10
    manifest=read(a.packet/"manifest.json");key=read(a.packet/"answer-key.json")
    ev=read(a.provider/"evaluation.json");pre=read(a.provider/"preflight.json")
    assert manifest["schema"]==key["schema"]==strict.SCHEMA
    assert manifest["trial"]==key["trial"]==ev["trial"]==pre["trial"]==TRIAL
    assert key["sourceCandidate"]==PIN and key["disposition"]=="PREPARED_NOT_RUN"
    assert ev["manifestSha"]==pre["manifestSha"]==sha((a.packet/"manifest.json").read_bytes())
    assert ev["model"]=="nvidia/nemotron-3-ultra-550b-a55b:free" and ev["provider"]=="nvidia"
    assert ev["maxOutputTokens"]==16384 and ev["reasoningRequested"]=={"effort":"low","exclude":True}
    assert ev["dataCollection"]=="allow" and ev["operationalBudgetUsd"]==0 and ev["maxPricePerMillion"]=={"prompt":0,"completion":0}
    if ev["submitted"]:assert ev["quota"]["remaining"]>=72
    K={r["task_id"]:r for r in key["tasks"]};M={r["task_id"]:r for r in manifest["tasks"]}
    E={r["id"]:r for r in ev["records"]};P={r["id"]:r for r in pre["tasks"]}
    assert len(K)==len(M)==len(E)==len(P)==72 and K.keys()==M.keys()==E.keys()==P.keys()
    assert all(k["format"]=="json" for k in K.values())
    assert sum(k["eligible"] for k in K.values())==56
    pairs={};results=[]
    for tid,k in K.items():
        m=M[tid];r=E[tid];p=P[tid]
        assert m["file"]=="prompts/"+tid+".json"
        b=(a.packet/m["file"]).read_bytes()
        assert sha(b)==m["prompt_sha256"]==r["promptSha"]==p["promptSha"]
        assert r["bodySha"]==p["bodySha"]
        q=json.loads(b);assert q["task_id"]==tid and sha(q["stdout"].encode())==k["visible_sha256"]
        if k["arm"]=="original" or not k["eligible"]:assert k["visible_sha256"]==k["original_sha256"]
        pairs.setdefault(k["pair_id"],{})[k["arm"]]=tid
        ans=None;answer_state="MISSING"
        if "responseSha" in r:
            body=(a.provider/"provider"/(tid+".body")).read_bytes();assert sha(body)==r["responseSha"]
            if r["usage"] is not None:
                u=r["usage"];assert json.loads(body)["usage"]==u
                assert u["total_tokens"]==u["prompt_tokens"]+u["completion_tokens"] and u["cost"]>=0
        if r["state"]=="ANSWER_RECEIVED":
            assert r["usage"] is not None and r["reportedModel"]==ev["model"] and r["reportedProvider"].lower()==ev["provider"]
            raw=(a.provider/"responses"/(tid+".json")).read_bytes();assert sha(raw)==r["answerSha"]
            try:ans=json.loads(raw,object_pairs_hook=strict.unique);answer_state="JSON_PARSED"
            except (ValueError,UnicodeError):answer_state="INVALID_JSON"
        else:assert not (a.provider/"responses"/(tid+".json")).exists()
        sc,sp=strict.grade(k["answer"],ans);fc,fp=factual(k["answer"],ans)
        assert sc<=fc and (not sp or fp)
        results.append({"id":tid,"pair":k["pair_id"],"arm":k["arm"],"eligible":k["eligible"],
            "state":r["state"],"answerState":answer_state,"finishReason":r.get("finishReason"),
            "questions":len(k["answer"]),"strictCorrect":sc,"strictAll":sp,
            "factualCorrect":fc,"factualAll":fp,"usage":r["usage"]})
    assert len(pairs)==36 and all(set(a)=={"original","candidate"} for a in pairs.values())
    by={r["id"]:r for r in results}
    for pair,arms in pairs.items():
        n,c=(K[arms[x]] for x in ("original","candidate"))
        assert n["answer"]==c["answer"] and n["eligible"]==c["eligible"]
    submitted=sum(r["state"]!="NOT_SUBMITTED" for r in results)
    unknown=sum(r["state"]!="NOT_SUBMITTED" and r["usage"] is None for r in results)
    cost=sum(r["usage"]["cost"] for r in results if r["usage"] is not None)
    assert submitted==ev["submitted"] and unknown==ev["unknownCostRequests"] and abs(cost-ev["knownCostUsd"])<1e-8
    summaries=[]
    for scope in ("eligible","controls","all"):
        selected=[(by[a["original"]],by[a["candidate"]]) for a in pairs.values()
            if scope=="all" or by[a["original"]]["eligible"]==(scope=="eligible")]
        matched=[(n,c) for n,c in selected if n["state"]==c["state"]=="ANSWER_RECEIVED"]
        used=[(n,c) for n,c in selected if n["usage"] is not None and c["usage"] is not None]
        row={"scope":scope,"plannedPairs":len(selected),"bothTextAvailable":len(matched),"bothUsageAvailable":len(used)}
        for i,arm in enumerate(("original","candidate")):
            allrows=[p[i] for p in selected];match=[p[i] for p in matched];us=[p[i]["usage"] for p in used]
            row[arm]={"answers":sum(r["state"]=="ANSWER_RECEIVED" for r in allrows),
                "truncated":sum(r["finishReason"]=="length" for r in allrows),
                "strictCorrect":sum(r["strictCorrect"] for r in allrows),"strictAll":sum(r["strictAll"] for r in allrows),
                "factualCorrect":sum(r["factualCorrect"] for r in allrows),"factualAll":sum(r["factualAll"] for r in allrows),
                "questions":sum(r["questions"] for r in allrows),
                "matchedStrictCorrect":sum(r["strictCorrect"] for r in match),
                "matchedFactualCorrect":sum(r["factualCorrect"] for r in match),
                "matchedQuestions":sum(r["questions"] for r in match),
                "matchedPromptTokens":sum(u["prompt_tokens"] for u in us),
                "matchedCompletionTokens":sum(u["completion_tokens"] for u in us),
                "matchedTotalTokens":sum(u["total_tokens"] for u in us)}
        row["strictMatchedRegressions"]=sum(n["strictAll"] and not c["strictAll"] for n,c in matched)
        row["factualMatchedRegressions"]=sum(n["factualAll"] and not c["factualAll"] for n,c in matched)
        summaries.append(row)
        print("PAIR_SUMMARY "+json.dumps(row))
    eligible=summaries[0];allrow=summaries[-1]
    complete=submitted==72 and unknown==0 and cost==0 and ev["stopReason"] is None and all(r["answerState"]=="JSON_PARSED" and r["finishReason"]=="stop" for r in results)
    before=eligible["original"]["matchedTotalTokens"];after=eligible["candidate"]["matchedTotalTokens"]
    passed=complete and allrow["candidate"]["strictAll"]==36 and allrow["strictMatchedRegressions"]==0 and before>after
    status="FIRST_SCREEN_PASS_ONLY" if passed else "FIRST_SCREEN_HOLD" if complete else "INCOMPLETE"
    report={"trial":TRIAL,"candidate":ev["candidate"],"status":status,"planned":72,"submitted":submitted,
        "answers":sum(r["state"]=="ANSWER_RECEIVED" for r in results),"knownCostUsd":cost,
        "unknownCostRequests":unknown,"stopReason":ev["stopReason"],"nativeCsvHeld":28,
        "strictGateUnchanged":True,"numericValueMetric":"diagnostic only; no grade repair",
        "eligibleMatchedInputOutputReductionPct":100*(1-after/before) if before else None,
        "completeTaskNetSavings":None,"summary":summaries,"results":results}
    (a.out/"report.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    print("DISPOSITION "+json.dumps({k:v for k,v in report.items() if k not in ("summary","results")}))
    if not passed:raise SystemExit(1)
if __name__=="__main__":main()
