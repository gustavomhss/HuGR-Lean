#!/usr/bin/env python3
"""Offline forensic audit of the completed conventional CSV trial; no regrading or model calls."""
import argparse
from collections import Counter
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

PIN="11492936a37e57ec2ceed92a68e1340573012be2"
TRIAL="w05-standard-csv-json-low-16384-v1"
def load(name,file):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).with_name(file))
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    return mod
g=load("trial_grader","w05-sqlite-csv-utility-grade.py")
oracle=load("native_oracle","w05-sqlite-utility-packet.py")
def read(p):return g.read(p)
def sha(b):return hashlib.sha256(b).hexdigest()
def differences(expected,actual,field=""):
    if g.strict.exact(expected,actual):return []
    if type(expected) is dict and type(actual) is dict:
        if expected.keys()!=actual.keys():
            return [{"field":field,"expectedKeys":sorted(expected),"actualKeys":sorted(actual)}]
        return [d for k,v in expected.items() for d in differences(v,actual[k],field+"."+k if field else k)]
    if type(expected) is list and type(actual) is list:
        if len(expected)==len(actual):
            return [d for i,(x,y) in enumerate(zip(expected,actual)) for d in differences(x,y,field+"["+str(i)+"]")]
        return [{"field":field,"expected":expected,"actual":actual,"expectedLength":len(expected),"actualLength":len(actual)}]
    return [{"field":field,"expected":expected,"actual":actual,"expectedType":type(expected).__name__,"actualType":type(actual).__name__}]
def equivalent_field(path,expected,actual):
    return (path.startswith("opcode_addresses[") or
            (path.startswith(("instruction_a.","instruction_b.")) and path.rsplit(".",1)[-1] in g.NUM)) and g.exact_decimal(expected,actual)
def main():
    p=argparse.ArgumentParser()
    for k in ("packet","provider","graded","out"):p.add_argument(k,type=Path)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    manifest=read(a.packet/"manifest.json");key=read(a.packet/"answer-key.json")
    ev=read(a.provider/"evaluation.json");pre=read(a.provider/"preflight.json");report=read(a.graded/"report.json")
    assert report["candidate"]==ev["candidate"]==PIN and report["trial"]==ev["trial"]==TRIAL
    assert report["status"]=="FIRST_SCREEN_HOLD" and report["strictGateUnchanged"] is True
    assert report["submitted"]==report["answers"]==ev["submitted"]==72
    assert report["unknownCostRequests"]==ev["unknownCostRequests"]==0 and report["knownCostUsd"]==ev["knownCostUsd"]==0
    assert ev["stopReason"] is None
    assert ev["manifestSha"]==pre["manifestSha"]==sha((a.packet/"manifest.json").read_bytes())
    assert ev["model"]=="nvidia/nemotron-3-ultra-550b-a55b:free" and ev["provider"]=="nvidia"
    assert ev["reasoningRequested"]=={"effort":"low","exclude":True} and ev["maxOutputTokens"]==16384
    K={r["task_id"]:r for r in key["tasks"]};M={r["task_id"]:r for r in manifest["tasks"]}
    E={r["id"]:r for r in ev["records"]};P={r["id"]:r for r in pre["tasks"]};R={r["id"]:r for r in report["results"]}
    assert len(K)==len(M)==len(E)==len(P)==len(R)==72 and K.keys()==M.keys()==E.keys()==P.keys()==R.keys()
    pairs={};rows=[]
    for tid,k in K.items():
        e=E[tid];r=R[tid];m=M[tid];pf=P[tid]
        assert k["format"]=="json" and m["file"]=="prompts/"+tid+".json"
        b=(a.packet/m["file"]).read_bytes();assert sha(b)==m["prompt_sha256"]==e["promptSha"]==pf["promptSha"]
        assert e["bodySha"]==pf["bodySha"]
        q=json.loads(b);assert q["task_id"]==tid and sha(q["stdout"].encode())==k["visible_sha256"]
        if k["arm"]=="original":
            raw=q["stdout"].encode();assert sha(raw)==k["original_sha256"]
            err=q["stderr"].encode()
            truth=oracle.diagnostic(err,q["exit_code"]) if q["exit_code"] else oracle.queries(oracle.parse(raw,"json"))
            assert truth==(q["questions"],k["answer"])
        assert e["state"]=="ANSWER_RECEIVED" and e["finishReason"]=="stop"
        body=(a.provider/"provider"/(tid+".body")).read_bytes()
        raw_answer=(a.provider/"responses"/(tid+".json")).read_bytes()
        assert sha(body)==e["responseSha"] and sha(raw_answer)==e["answerSha"]
        provider=json.loads(body);assert provider["usage"]==e["usage"]==r["usage"]
        assert e["usage"]["cost"]==0
        assert e["reportedModel"]==ev["model"] and e["reportedProvider"].lower()==ev["provider"]
        answer=json.loads(raw_answer,object_pairs_hook=g.strict.unique)
        sc,sp=g.strict.grade(k["answer"],answer);fc,fp=g.factual(k["answer"],answer)
        assert (sc,sp,fc,fp)==(r["strictCorrect"],r["strictAll"],r["factualCorrect"],r["factualAll"])
        assert r["arm"]==k["arm"] and r["pair"]==k["pair_id"] and r["eligible"]==k["eligible"]
        ds=differences(k["answer"],answer)
        for d in ds:
            d["kind"]="EXACT_NUMERIC_SERIALIZATION" if "expected" in d and equivalent_field(d["field"],d["expected"],d["actual"]) else "FACTUAL_OR_STRUCTURE"
        item={"id":tid,"pair":k["pair_id"],"arm":k["arm"],"dataset":k["dataset"],"cohort":k["cohort"],"eligible":k["eligible"],
              "strictCorrect":sc,"strictAll":sp,"factualCorrect":fc,"factualAll":fp,"questions":len(k["answer"]),
              "usage":e["usage"],"differences":ds}
        pairs.setdefault(k["pair_id"],{})[k["arm"]]=item;rows.append(item)
    assert len(pairs)==36 and all(set(x)=={"original","candidate"} for x in pairs.values())
    summaries=[]
    for scope in ("eligible","controls","all"):
        selected=[x for x in pairs.values() if scope=="all" or x["original"]["eligible"]==(scope=="eligible")]
        row={"scope":scope,"pairs":len(selected),"arms":{}}
        for arm in ("original","candidate"):
            rs=[x[arm] for x in selected]
            row["arms"][arm]={"strictCorrect":sum(r["strictCorrect"] for r in rs),"strictAll":sum(r["strictAll"] for r in rs),
                "factualCorrect":sum(r["factualCorrect"] for r in rs),"factualAll":sum(r["factualAll"] for r in rs),
                "questions":sum(r["questions"] for r in rs),"totalTokens":sum(r["usage"]["total_tokens"] for r in rs),
                "mismatchKinds":dict(Counter(d["kind"] for r in rs for d in r["differences"]))}
        row["factualRegressions"]=sum(x["original"]["factualAll"] and not x["candidate"]["factualAll"] for x in selected)
        summaries.append(row)
        print("FORENSIC_SUMMARY "+json.dumps(row))
    eligible=summaries[0];n=eligible["arms"]["original"];c=eligible["arms"]["candidate"]
    assert (eligible["pairs"],n["strictCorrect"],c["strictCorrect"],n["factualCorrect"],c["factualCorrect"])==(28,80,135,136,135)
    assert (n["totalTokens"],c["totalTokens"],eligible["factualRegressions"])==(264949,191486,1)
    for pair,arms in sorted(pairs.items()):
        n,c=arms["original"],arms["candidate"]
        if n["eligible"] and (not n["factualAll"] or not c["factualAll"]):
            for r in (n,c):
                ds=[d for d in r["differences"] if d["kind"]!="EXACT_NUMERIC_SERIALIZATION"]
                if ds:
                    print("FACTUAL_MISS "+json.dumps({"pair":pair,"arm":r["arm"],"differences":ds},ensure_ascii=True))
    out={"schema":"hugr-lean/dominance/w05-standard-csv-forensics/1","sourceCandidate":PIN,"sourceRun":48474490766,
         "status":"FIRST_SCREEN_HOLD_RETAINED","summary":summaries,"responses":rows,"modelCalls":0}
    (a.out/"forensics.json").write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Validated all 72 receipts and original strict/factual scores. No new model calls; HOLD unchanged.")
if __name__=="__main__":main()
