#!/usr/bin/env python3
"""Direct row display research. No new producer or model calls."""
import argparse
import json
from pathlib import Path
import re
import importlib.util
from pathlib import Path
spec=importlib.util.spec_from_file_location("w05_frozen_native_oracle",Path(__file__).with_name("w05-sqlite-utility-packet.py"))
oracle=importlib.util.module_from_spec(spec)
spec.loader.exec_module(oracle)


COLS=oracle.COLUMNS
NUMERIC={0,2,3,4,6}
DEFAULTS=["0",None,"0","0","0",None,"0",None]
EXPLICIT="# SQLite EXPLAIN. Columns: addr,opcode,p1,p2,p3,p4,p5,comment. One JSON array per instruction in address order.\n"
NAMED="# SQLite EXPLAIN. Each line: addr opcode followed by named operands. Omitted p1,p2,p3,p5 = 0; omitted p4,comment = null. Text values are JSON strings.\n"
ARMS=["explicit","named"]
INT=re.compile(r"(?:0|-?[1-9][0-9]{0,23})\Z")
OP=re.compile(r"[A-Za-z][A-Za-z0-9_]{0,63}\Z")
DECODER=json.JSONDecoder(parse_int=str,parse_float=str)

def sha(b):return oracle.sha(b)
def read(p):return oracle.read(p)
def dump(p,o):oracle.dump(p,o)
def j(x):return json.dumps(x,ensure_ascii=False,separators=(",",":"))

def checked(row,i):
    assert len(row)==8 and row[0]==str(i) and OP.fullmatch(row[1])
    for k,v in enumerate(row):
        if k in NUMERIC:assert isinstance(v,str) and INT.fullmatch(v)
        else:assert isinstance(v,str) or v is None
    return row

def cell(v,i):
    if i in NUMERIC:return v
    return j(v)

def render(rows,arm):
    assert 0<len(rows)<=512
    lines=[]
    for i,r in enumerate(rows):
        checked(r,i)
        if arm=="explicit":
            lines.append("["+",".join(cell(v,k) for k,v in enumerate(r))+"]")
        else:
            assert arm=="named"
            parts=[r[0],r[1]]
            for k in range(2,8):
                if r[k]!=DEFAULTS[k]:
                    parts.append(COLS[k]+"="+cell(r[k],k))
            lines.append(" ".join(parts))
    return (EXPLICIT if arm=="explicit" else NAMED)+"\n".join(lines)+"\n"

def parse_view(view,arm):
    header=EXPLICIT if arm=="explicit" else NAMED
    assert view.startswith(header) and view.endswith("\n")
    lines=view[len(header):-1].split("\n")
    rows=[]
    for i,line in enumerate(lines):
        if arm=="explicit":
            r=json.loads(line,parse_int=str,parse_float=str)
            assert isinstance(r,list)
        else:
            m=re.match(r"([0-9]+) ([A-Za-z][A-Za-z0-9_]{0,63})(?= |$)",line)
            assert m
            r=DEFAULTS.copy();r[:2]=m.groups()
            pos=m.end();last=1
            while pos<len(line):
                m=re.match(r" (p[1-5]|comment)=",line[pos:])
                assert m
                k=COLS.index(m.group(1));assert k>last
                pos+=m.end()
                value,end=DECODER.raw_decode(line,pos)
                if k in NUMERIC:
                    assert INT.fullmatch(line[pos:end]) and value==line[pos:end]
                else:
                    assert value is None or isinstance(value,str) and line[pos]=='"'
                r[k]=value;last=k;pos=end
                assert value!=DEFAULTS[k]
        rows.append(checked(r,i))
    return rows

def controls():
    rows=[["0","Init","0","9","0",None,"0",None],
          ["1","String8","-7","9007199254740993","0",'São Paulo, "VIP"\nnext',"0",""],
          ["2","VOpen","1","0","0","vtab:ABCDEF","0","literal null"],
          ["3","Halt","0","0","0",None,"0",None]]
    passed=[]
    for arm in ARMS:
        view=render(rows,arm);assert parse_view(view,arm)==rows
        passed.append(arm+" exact semantic rows including Unicode, pointers, large integers, empty and null")
        for name,bad in [
          ("address",view.replace('[1,"String8"' if arm=="explicit" else "1 String8",
                                  '[9,"String8"' if arm=="explicit" else "9 String8")),
          ("value",view.replace("vtab:ABCDEF","vtab:000000")),
          ("truncation",view[:-1])]:
            try:
                accepted=parse_view(bad,arm)==rows
            except (AssertionError,ValueError,TypeError):
                accepted=False
            assert not accepted,(arm,name)
            passed.append(arm+" rejects "+name+" mutation")
    bad=render(rows,"named").replace("0 Init p2=9","0 Init p2=9 p2=9")
    try:parse_view(bad,"named")
    except AssertionError:passed.append("named duplicate key rejected")
    else:raise AssertionError("duplicate operand accepted")
    return passed

def main():
    p=argparse.ArgumentParser()
    for k in ["packet","provider","grade","out"]:p.add_argument(k,type=Path)
    a=p.parse_args()
    out=a.out;out.mkdir(parents=True,exist_ok=True);(out/"cases").mkdir(exist_ok=True)
    manifest=read(a.packet/"manifest.json");key=read(a.packet/"answer-key.json")
    ev=read(a.provider/"evaluation.json");graded=read(a.grade/"grade.json");acct=read(a.grade/"accounting.json")
    assert manifest["schema"]==key["schema"]==oracle.SCHEMA
    assert key["disposition"]=="PREPARED_NOT_RUN"
    assert ev["candidate"]=="c35432296b7c0cfe92aab40507432f4e6188b62f"
    assert ev["submitted"]==144 and ev["knownCostUsd"]==0 and ev["unknownCostRequests"]==0
    assert ev["model"]=="nvidia/nemotron-3-ultra-550b-a55b:free" and ev["provider"]=="nvidia"
    assert ev["manifestSha"]==sha((a.packet/"manifest.json").read_bytes())
    assert acct["disposition"]=="INCOMPLETE" and acct["submitted"]==144 and acct["paired_regressions"]==14
    assert acct["sourceCandidate"]==ev["candidate"]
    assert sum(r["state"]=="ANSWER_RECEIVED" for r in ev["records"])==82
    K={x["task_id"]:x for x in key["tasks"]}
    M={x["task_id"]:x for x in manifest["tasks"]}
    E={x["id"]:x for x in ev["records"]}
    G={x["task_id"]:x for x in graded["results"]}
    assert len(K)==len(M)==len(E)==len(G)==144 and K.keys()==M.keys()==E.keys()==G.keys()
    pairs={}
    prompts={}
    receipts=[]
    for tid,k in K.items():
        m=M[tid];e=E[tid];g=G[tid]
        assert m["file"]=="prompts/"+tid+".json"
        raw=(a.packet/m["file"]).read_bytes()
        assert sha(raw)==m["prompt_sha256"]==e["promptSha"]
        q=json.loads(raw);assert q["task_id"]==tid
        assert sha(q["stdout"].encode())==k["visible_sha256"]
        body=(a.provider/"provider"/(tid+".body")).read_bytes()
        assert sha(body)==e["responseSha"]
        assert e["reportedModel"]==ev["model"] and e["reportedProvider"].lower()==ev["provider"]
        usage=e["usage"];assert usage is not None and usage["cost"]==0
        if e["state"]=="ANSWER_RECEIVED":
            assert sha((a.provider/"responses"/(tid+".json")).read_bytes())==e["answerSha"]
        else:assert e["state"]=="NO_TEXT_ANSWER" and not (a.provider/"responses"/(tid+".json")).exists()
        assert g["arm"]==k["arm"] and g["pair_id"]==k["pair_id"] and g["eligible"]==k["eligible"]
        pairs.setdefault(k["pair_id"],[]).append(k)
        prompts[tid]=q
        receipts.append({"arm":k["arm"],"format":k["format"],"eligible":k["eligible"],"state":e["state"],
            "finishReason":e.get("finishReason"),"promptTokens":usage["prompt_tokens"],"completionTokens":usage["completion_tokens"],
            "correctQuestions":g["correct_questions"],"questions":g["questions"],"allCorrect":g["all_correct"]})
    assert len(pairs)==72
    diag=[]
    for arm in ["original","candidate"]:
        for fmt in ["all","json","csv"]:
            for scope in ["all","eligible","controls"]:
                rs=[r for r in receipts if r["arm"]==arm and (fmt=="all" or r["format"]==fmt)
                    and (scope=="all" or r["eligible"]==(scope=="eligible"))]
                if not rs:continue
                diag.append({"arm":arm,"format":fmt,"scope":scope,"cases":len(rs),
                    "answers":sum(r["state"]=="ANSWER_RECEIVED" for r in rs),
                    "noText":sum(r["state"]=="NO_TEXT_ANSWER" for r in rs),
                    "length":sum(r["finishReason"]=="length" for r in rs),
                    "promptTokens":sum(r["promptTokens"] for r in rs),"completionTokens":sum(r["completionTokens"] for r in rs),
                    "correctQuestions":sum(r["correctQuestions"] for r in rs),"questions":sum(r["questions"] for r in rs),
                    "allCorrect":sum(r["allCorrect"] for r in rs)})
    for d in diag:
        if d["scope"]=="eligible" and d["format"]=="all":
            print("FAILED_TRIAL "+j(d))
    dump(out/"prior-diagnostic.json",{"sourceCandidate":ev["candidate"],"sourceRun":48398452314,
        "disposition":"UTILITY_FAILED_RETAINED","unknownCostRequests":0,"knownCostUsd":0,"pairedRegressions":14,
        "summary":diag})
    cases=[]
    for pair,ks in sorted(pairs.items()):
        assert sorted(k["arm"] for k in ks)==["candidate","original"]
        n=next(k for k in ks if k["arm"]=="original")
        c=next(k for k in ks if k["arm"]=="candidate")
        a0,a1=prompts[n["task_id"]],prompts[c["task_id"]]
        assert all(a0[k]==a1[k] for k in ("instruction","questions","stderr","exit_code"))
        assert n["answer"]==c["answer"]
        assert n["original_sha256"]==c["original_sha256"]==n["visible_sha256"]
        raw=a0["stdout"].encode();err=a0["stderr"].encode()
        ident=n["pair_id"].replace("/","-");assert re.fullmatch("[a-z0-9-]+",ident)
        path=out/"cases"/ident;path.mkdir()
        (path/"native.stdout").write_bytes(raw);(path/"native.stderr").write_bytes(err)
        (path/"old.view").write_bytes(a1["stdout"].encode())
        rec={"id":ident,"dataset":n["dataset"],"format":n["format"],"cohort":n["cohort"],
            "eligible":n["eligible"],"sourceSha":sha(raw),"stderrSha":sha(err),"oldSha":c["visible_sha256"],
            "nativeTokens":n["source_tokens"],"oldTokens":c["source_tokens"],"stderrTokens":n["stderr_tokens"],
            "state":"NATIVE_CONTROL","views":{}}
        if n["cohort"]=="invalid-column":
            assert a0["exit_code"]>0 and not raw and err
            assert oracle.diagnostic(err,a0["exit_code"])==(a0["questions"],n["answer"])
        else:
            assert a0["exit_code"]==0 and not err
            rows=oracle.parse(raw,n["format"])
            assert oracle.queries(rows)==(a0["questions"],n["answer"])
            rec["rows"]=len(rows);rec["factsSha"]=sha(oracle.canonical(rows))
            if n["eligible"]:
                rec["state"]="ELIGIBLE"
                for arm in ARMS:
                    view=render(rows,arm)
                    assert parse_view(view,arm)==rows
                    b=view.encode()
                    (path/(arm+".body")).write_bytes(b)
                    rec["views"][arm]={"sha":sha(b),"bytes":len(b)}
        cases.append(rec)
    assert len(cases)==72 and sum(r["eligible"] for r in cases)==56
    tests=controls();assert len(tests)==9
    dump(out/"prepared.json",{"schema":"hugr-lean/dominance/w05-sqlite-direct-rows-preparation/1",
        "sourceCandidate":ev["candidate"],"cases":cases,"arms":ARMS,"controls":tests})
    print(j({"observations":len(cases),"eligible":56,"verifiedViews":112,"controls":len(tests),"modelCalls":0}))

if __name__=="__main__":main()
