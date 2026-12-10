#!/usr/bin/env python3
"""Offline strict paired grader. Missing/invalid responses are counted, never omitted."""
import argparse
import hashlib
import json
from pathlib import Path

SCHEMA="hugr-lean/dominance/w05-sqlite-utility-packet/1"

def read(path):
    return json.loads(path.read_bytes(),object_pairs_hook=unique)
def unique(pairs):
    d={}
    for k,v in pairs:
        if k in d:
            raise ValueError("duplicate JSON key")
        d[k]=v
    return d
def exact(a,b):
    if type(a) is not type(b):
        return False
    if isinstance(a,dict):
        return a.keys()==b.keys() and all(exact(a[k],b[k]) for k in a)
    if isinstance(a,list):
        return len(a)==len(b) and all(exact(x,y) for x,y in zip(a,b))
    return a==b

def grade(expected,actual):
    if type(actual) is not dict or expected.keys()!=actual.keys():
        return 0,False
    good=sum(exact(v,actual[k]) for k,v in expected.items())
    return good,good==len(expected)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("packet",type=Path);p.add_argument("responses",type=Path)
    p.add_argument("report",type=Path);p.add_argument("--self-test",action="store_true")
    a=p.parse_args()
    manifest=read(a.packet/"manifest.json");key=read(a.packet/"answer-key.json")
    assert manifest["schema"]==key["schema"]==SCHEMA
    assert key["disposition"]=="PREPARED_NOT_RUN" and len(key["tasks"])==144
    expected={r["task_id"]:r for r in key["tasks"]};public={r["task_id"]:r for r in manifest["tasks"]}
    assert len(expected)==len(public)==144 and set(expected)==set(public)
    pairs={}
    for r in expected.values():
        pairs.setdefault(r["pair_id"],[]).append(r)
    assert len(pairs)==72 and all(sorted(x["arm"] for x in rows)==["candidate","original"] for rows in pairs.values())
    for tid,r in public.items():
        assert r["file"]=="prompts/"+tid+".json"
        raw=(a.packet/r["file"]).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==r["prompt_sha256"]
        assert read(a.packet/r["file"])["task_id"]==tid
    if a.self_test:
        # Synthetic grading controls only; never reported as model evidence.
        sample={"instruction_count":1,"opcode_addresses":["0"]}
        assert grade(sample,sample)==(2,True)
        assert grade(sample,{"instruction_count":True,"opcode_addresses":["0"]})==(1,False)
        assert grade(sample,{"instruction_count":1,"opcode_addresses":[0]})==(1,False)
        assert grade(sample,{"instruction_count":1,"opcode_addresses":["0"],"extra":1})==(0,False)
        assert grade(sample,None)==(0,False)
        try: json.loads('{"x":1,"x":2}',object_pairs_hook=unique)
        except ValueError: pass
        else: raise AssertionError("duplicate key accepted")
        a.report.write_text(json.dumps({"disposition":"GRADER_SELF_TEST_ONLY","pairs":72,"controls":6,"modelCalls":0},indent=2)+"\n")
        print("Grader self-test: 6 controls; 72 verified pairs; no model calls.")
        return
    rows=[]
    for tid in sorted(expected):
        r=expected[tid];path=a.responses/(tid+".json")
        state="ANSWERED";actual=None
        if not path.is_file():state="MISSING"
        else:
            try:actual=read(path)
            except (ValueError,UnicodeError,OSError):state="INVALID_JSON"
        n,passed=grade(r["answer"],actual) if state=="ANSWERED" else (0,False)
        rows.append({k:r[k] for k in ("task_id","pair_id","arm","dataset","format","cohort","eligible","state")}|
            {"response_state":state,"correct_questions":n,"questions":len(r["answer"]),"all_correct":passed})
    unknown=sorted(p.name for p in a.responses.glob("*.json") if p.stem not in expected)
    summary=[]
    for arm in ("original","candidate"):
        for fmt in ("all","json","csv"):
            for scope in ("all","eligible","controls"):
                group=[r for r in rows if r["arm"]==arm and (fmt=="all" or r["format"]==fmt)
                       and (scope=="all" or r["eligible"]==(scope=="eligible"))]
                if not group:continue
                summary.append({"arm":arm,"format":fmt,"scope":scope,"tasks":len(group),
                    "all_correct":sum(r["all_correct"] for r in group),
                    "correct_questions":sum(r["correct_questions"] for r in group),
                    "questions":sum(r["questions"] for r in group),
                    "missing_or_invalid":sum(r["response_state"]!="ANSWERED" for r in group)})
    byid={r["task_id"]:r for r in rows}
    paired=[]
    for pair,entries in sorted(pairs.items()):
        n=next(byid[x["task_id"]] for x in entries if x["arm"]=="original")
        c=next(byid[x["task_id"]] for x in entries if x["arm"]=="candidate")
        paired.append({"pair_id":pair,"eligible":n["eligible"],"native_correct":n["all_correct"],
                       "candidate_correct":c["all_correct"],"regression":n["all_correct"] and not c["all_correct"]})
    # No synthetic provider token/latency claim. An authorized evaluation must
    # independently supply model identity, raw response/usage/recall receipts.
    incomplete=bool(unknown) or any(r["response_state"]!="ANSWERED" for r in rows)
    report={"schema":SCHEMA,"disposition":"INCOMPLETE" if incomplete else "SCORED_NOT_QUALIFIED",
        "unknown_response_files":unknown,"provider_usage":None,"complete_task_net_savings":None,
        "summary":summary,"pairs":paired,"results":rows}
    a.report.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"disposition":report["disposition"],"tasks":len(rows),
        "pair_regressions":sum(p["regression"] for p in paired)}))
    if incomplete:raise SystemExit(1)

if __name__=="__main__":main()
