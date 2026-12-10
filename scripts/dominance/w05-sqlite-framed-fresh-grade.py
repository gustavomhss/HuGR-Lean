#!/usr/bin/env python3
"""Verify the frozen fresh-domain packet and grade without model-assisted repair."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import re

PIN="9f2b115776a11c5402fb9daa90121bc5c30ae501"
TRIAL="w05-framed-fresh-debug-v1"
SCHEMA="hugr-lean/dominance/w05-framed-fresh-debug/1"
MODEL="nvidia/nemotron-3-ultra-550b-a55b:free"
def load(name,file):
    s=importlib.util.spec_from_file_location(name,Path(__file__).with_name(file))
    m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
framed=load("framed","w05-sqlite-framed-csv-prepare.py")
strict=load("strict","w05-sqlite-utility-grade.py")
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):return strict.read(p)
def dump(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
def controls():
    e={"read_ops":[{"addr":0,"opcode":"OpenRead","p1":2,"p2":9007199254740993,"p3":0,"p4":"3","p5":0,"comment":None}],
       "sorter_ops":[{"addr":1,"opcode":"Sort"},{"addr":2,"opcode":"SorterNext"}]}
    assert strict.grade(e,e)==(2,True)
    row=e["read_ops"][0]
    for field,value in [("p5",None),("addr","0"),("p3",False),("p2",9007199254740992),("p4",3)]:
        assert strict.grade(e,{**e,"read_ops":[{**row,field:value}]})==(1,False)
    assert strict.grade(e,{**e,"sorter_ops":list(reversed(e["sorter_ops"]))})==(1,False)
    assert strict.grade(e,{**e,"sorter_ops":e["sorter_ops"][:1]})==(1,False)
    return 8
def packet(p,k):
    manifest=read(p/"manifest.json");key=read(k/"answer-key.json")
    assert manifest["schema"]==key["schema"]==SCHEMA
    assert manifest["trial"]==key["trial"]==TRIAL and key["disposition"]=="PREPARED_NOT_RUN"
    M={r["task_id"]:r for r in manifest["tasks"]};K={r["task_id"]:r for r in key["tasks"]}
    assert len(M)==len(K)==len(manifest["tasks"])==len(key["tasks"])==20 and M.keys()==K.keys()
    prompts={};pairs={}
    for tid,r in M.items():
        assert re.fullmatch("[a-f0-9]{24}",tid) and r["file"]=="prompts/"+tid+".json"
        b=(p/r["file"]).read_bytes();assert sha(b)==r["prompt_sha256"]
        q=json.loads(b,object_pairs_hook=strict.unique)
        assert set(q)=={"task_id","instruction","questions","stdout","stderr","exit_code"}
        assert q["task_id"]==tid and sha(q["stdout"].encode())==K[tid]["visibleSha"]
        assert K[tid]["arm"] in ("original","candidate")
        prompts[tid]=q;pairs.setdefault(K[tid]["pair"],{})[K[tid]["arm"]]=tid
    assert len(pairs)==10 and all(set(a)=={"original","candidate"} for a in pairs.values())
    assert sum(r["eligible"] for r in K.values())==16
    for a in pairs.values():
        n,c=(K[a[x]] for x in ("original","candidate"));q0,q1=(prompts[a[x]] for x in ("original","candidate"))
        assert n["answer"]==c["answer"] and n["sourceSha"]==c["sourceSha"] and n["eligible"]==c["eligible"]
        assert all(q0[x]==q1[x] for x in ("instruction","questions","stderr","exit_code"))
        assert n["visibleSha"]==n["sourceSha"]
        if not n["eligible"]:assert n["visibleSha"]==c["visibleSha"]
    return manifest,M,K,pairs,prompts
def verify(a):
    _,M,K,pairs,prompts=packet(a.packet,a.key)
    evidence=a.evidence;prep=evidence/"prepared";scored=evidence/"results";fresh=evidence/"fresh"
    report=read(scored/"report.json");m=read(prep/"prepared.json");truth=read(prep/"fresh-task-truth.json")
    assert report["candidate"]==PIN and report["status"]=="JSON_FRAMED_DEVELOPMENT_AND_FRESH_FLOOR_CANDIDATE"
    assert len(report["results"])==len(m["cases"])==92 and report["errors"]==[] and report["modelCalls"]==0
    f=read(fresh/"captures.json");facts=read(fresh/"oracle.json")
    assert f["candidate"]==PIN and f["failures"]==[] and len(f["cases"])==20
    assert f["identity"]["binarySha"]=="09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573"
    assert f["identity"]["databaseSha"]=="ed1757ac7830459f38da97491cc0c65465fad703c024a92c761f5b1051f31ab9"
    cases={r["id"]:r for r in m["cases"]};results={r["id"]:r for r in report["results"]}
    assert len(cases)==len(results)==92
    rows_truth={r["id"]:r for r in truth["tasks"]};assert len(rows_truth)==10 and rows_truth.keys()==pairs.keys()
    native={ "shipping-"+r["id"]:r for r in f["cases"] if r["format"]=="json"}
    assert native.keys()==pairs.keys()
    for ident,arms in pairs.items():
        r=native[ident];t=rows_truth[ident];z=results[ident];c=cases[ident]
        assert r["invocations"]==1 and r["eligible"]==z["eligible"]==t["eligible"]==c["eligible"]
        raw=(fresh/r["stdout"]).read_bytes();err=(fresh/r["stderr"]).read_bytes()
        assert len(raw)==r["stdoutBytes"] and len(err)==r["stderrBytes"]
        assert sha(raw)==r["stdoutSha"]==z["sourceSha"]==c["sourceSha"]
        assert sha(err)==r["stderrSha"]==c["stderrSha"]
        if r["cohort"]=="invalid-column":
            assert r["exit"]>0 and not raw and err
            qs,answer=framed.oracle.diagnostic(err,r["exit"])
        else:
            assert r["exit"]==0 and not err
            rows=framed.oracle.parse(raw,"json")
            assert rows==facts["bytecode-"+r["cohort"]]
            assert sha(framed.oracle.canonical(rows))==r["oracleSha"]==c["factsSha"]
            qs,answer=framed.task(rows)
        assert (qs,answer)==(t["questions"],t["answer"])
        for arm,tid in arms.items():
            k=K[tid];q=prompts[tid]
            assert k["sourceSha"]==sha(raw) and k["answer"]==answer and q["questions"]==qs and q["exit_code"]==r["exit"]
            assert q["stderr"].encode()==err and k["state"]==z["state"]
            if arm=="original" or not r["eligible"]:
                assert q["stdout"].encode()==raw
            else:
                assert z["state"]=="REDUCED" and z["recoveredSha"]==sha(raw) and z["effectiveTokens"]<z["nativeTokens"]
                body=(prep/"cases"/ident/"framed.body").read_bytes();view=(scored/"views"/(ident+".view")).read_bytes()
                assert sha(body)==c["bodySha"] and sha(view)==z["viewSha"] and view.startswith(body)
                assert framed.inverse(body)==rows and q["stdout"].encode()==view
                tail=view[len(body):].decode("ascii")
                expected="# original "+str(len(raw))+" bytes SHA-256 "+sha(raw)+"\n"
                assert tail.startswith(expected) and re.fullmatch(r"\[full output: hugr-lean recall sqlite-bytecode:[a-f0-9]{32}\]\n",tail[len(expected):])
    print(json.dumps({"verifiedPairs":10,"eligiblePairs":8,"preservationControls":2,"strictGraderControls":controls(),"modelCalls":0}))
def grade(a):
    a.out.mkdir(parents=True,exist_ok=True)
    _,M,K,pairs,prompts=packet(a.packet,a.key)
    ev=read(a.provider/"evaluation.json");pf=read(a.provider/"preflight.json")
    assert ev["trial"]==pf["trial"]==TRIAL
    assert ev["manifestSha"]==pf["manifestSha"]==sha((a.packet/"manifest.json").read_bytes())
    assert ev["model"]==MODEL and ev["provider"]=="nvidia" and ev["dataCollection"]=="allow"
    assert ev["maxOutputTokens"]==16384 and ev["reasoningRequested"]=={"effort":"low","exclude":True}
    assert ev["operationalBudgetUsd"]==0 and ev["maxPricePerMillion"]=={"prompt":0,"completion":0}
    if ev["submitted"]:assert ev["quota"]["remaining"]>=20
    R={r["id"]:r for r in ev["records"]};P={r["id"]:r for r in pf["tasks"]}
    assert len(R)==len(P)==20 and R.keys()==P.keys()==K.keys()
    results={}
    for tid,k in K.items():
        r=R[tid];p=P[tid];m=M[tid]
        assert r["promptSha"]==p["promptSha"]==m["prompt_sha256"] and r["bodySha"]==p["bodySha"]
        u=r["usage"];answer=None;parsed=False
        if "responseSha" in r:
            raw=(a.provider/"provider"/(tid+".body")).read_bytes();assert sha(raw)==r["responseSha"]
            body=json.loads(raw)
            if u is not None:
                assert body["usage"]==u and u["total_tokens"]==u["prompt_tokens"]+u["completion_tokens"]
        if r["state"]=="ANSWER_RECEIVED":
            assert r["reportedModel"]==MODEL and r["reportedProvider"].lower()=="nvidia" and u is not None
            raw_answer=(a.provider/"responses"/(tid+".json")).read_bytes();assert sha(raw_answer)==r["answerSha"]
            assert body["choices"][0]["message"]["content"].encode()==raw_answer
            try:answer=json.loads(raw_answer,object_pairs_hook=strict.unique);parsed=True
            except (ValueError,UnicodeError):pass
        else:assert not (a.provider/"responses"/(tid+".json")).exists()
        correct,all_correct=strict.grade(k["answer"],answer)
        wrong=[] if all_correct else [f for f,v in k["answer"].items() if type(answer) is not dict or f not in answer or not strict.exact(v,answer[f])]
        results[tid]={"id":tid,"pair":k["pair"],"arm":k["arm"],"eligible":k["eligible"],"state":r["state"],
            "parsed":parsed,"finishReason":r.get("finishReason"),"correct":correct,"questions":len(k["answer"]),
            "allCorrect":all_correct,"wrongKeys":wrong,"usage":u}
    vals=list(results.values())
    submitted=sum(r["state"]!="NOT_SUBMITTED" for r in vals)
    answered=sum(r["state"]=="ANSWER_RECEIVED" for r in vals)
    unknown=sum(r["state"]!="NOT_SUBMITTED" and r["usage"] is None for r in vals)
    cost=sum(r["usage"]["cost"] for r in vals if r["usage"] is not None)
    assert submitted==ev["submitted"] and unknown==ev["unknownCostRequests"] and abs(cost-ev["knownCostUsd"])<1e-8
    summaries=[]
    for scope in ("eligible","controls","all"):
        selected=[(results[a["original"]],results[a["candidate"]]) for a in pairs.values() if scope=="all" or results[a["original"]]["eligible"]==(scope=="eligible")]
        matched=[(n,c) for n,c in selected if n["state"]==c["state"]=="ANSWER_RECEIVED"]
        used=[(n,c) for n,c in selected if n["usage"] is not None and c["usage"] is not None]
        s={"scope":scope,"plannedPairs":len(selected),"bothTextAvailable":len(matched),"bothUsageAvailable":len(used)}
        for i,arm in enumerate(("original","candidate")):
            rr=[p[i] for p in selected];mm=[p[i] for p in matched];us=[p[i]["usage"] for p in used]
            s[arm]={"answers":sum(r["state"]=="ANSWER_RECEIVED" for r in rr),"correct":sum(r["correct"] for r in rr),
                "questions":sum(r["questions"] for r in rr),"allCorrect":sum(r["allCorrect"] for r in rr),
                "matchedCorrect":sum(r["correct"] for r in mm),"matchedQuestions":sum(r["questions"] for r in mm),
                "promptTokens":sum(u["prompt_tokens"] for u in us),"completionTokens":sum(u["completion_tokens"] for u in us),
                "totalTokens":sum(u["total_tokens"] for u in us)}
        s["matchedRegressions"]=sum(n["allCorrect"] and not c["allCorrect"] for n,c in matched)
        summaries.append(s);print("PAIR_SUMMARY "+json.dumps(s))
    e=summaries[0];full=summaries[-1];before=e["original"]["totalTokens"];after=e["candidate"]["totalTokens"]
    complete=submitted==answered==20 and unknown==0 and cost==0 and ev["stopReason"] is None and all(r["parsed"] and r["finishReason"]=="stop" for r in vals)
    passed=complete and full["candidate"]["allCorrect"]==10 and full["matchedRegressions"]==0 and before>after
    status="FRESH_FIRST_SCREEN_PASS_ONLY" if passed else "FRESH_FIRST_SCREEN_HOLD" if complete else "INCOMPLETE"
    report={"trial":TRIAL,"sourceCandidate":PIN,"candidate":ev["candidate"],"status":status,"submitted":submitted,"answers":answered,
        "knownCostUsd":cost,"unknownCostRequests":unknown,"stopReason":ev["stopReason"],"nativeCsvStillHeld":36,
        "eligibleMatchedTotalTokenReductionPct":100*(1-after/before) if before else None,"completeTaskNetSavings":None,"summary":summaries,"results":vals}
    for r in vals:
        if r["eligible"] and r["wrongKeys"]:print("MISSES "+json.dumps({k:r[k] for k in ("pair","arm","state","wrongKeys")}))
    dump(a.out/"report.json",report)
    print("DISPOSITION "+json.dumps({k:v for k,v in report.items() if k not in ("summary","results")}))
    if not passed:raise SystemExit(1)
if __name__=="__main__":
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest="mode",required=True)
    v=sub.add_parser("verify");q=sub.add_parser("grade")
    for parser in (v,q):
        for name in ("packet","key"):parser.add_argument(name,type=Path)
    v.add_argument("evidence",type=Path);q.add_argument("provider",type=Path);q.add_argument("out",type=Path)
    a=p.parse_args();verify(a) if a.mode=="verify" else grade(a)
