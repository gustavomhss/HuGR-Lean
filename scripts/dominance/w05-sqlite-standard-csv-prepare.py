#!/usr/bin/env python3
"""Analyze retained sparse trial; test a conventional CSV projection for native JSON."""
import argparse
import csv
import importlib.util
import io
import json
from pathlib import Path
import re

def module(name,file):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).with_name(file))
    mod=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

oracle=module("frozen_oracle","w05-sqlite-utility-packet.py")
grader=module("frozen_grader","w05-sqlite-utility-grade.py")
PIN="0ebe46dd59334c802f921c787b71abfab3b1fe36"
PACKET="923119563ddae4a94506cc17325f5e4d834fba0b"
COLS=oracle.COLUMNS
NULL="__NULL__"
sha=oracle.sha
read=oracle.read
dump=oracle.dump

def project(rows):
    # The original benchmark convention reserves __NULL__ for null. Refuse a
    # literal collision instead of silently conflating it with the original null.
    if any(v==NULL for row in rows for v in row):return None
    stream=io.StringIO(newline="")
    w=csv.writer(stream,dialect="excel",lineterminator="\r\n",quoting=csv.QUOTE_MINIMAL)
    w.writerow(COLS)
    for row in rows:w.writerow([NULL if v is None else v for v in row])
    return stream.getvalue().encode("utf-8")

def verify_projection(raw,expected):
    assert oracle.parse(raw,"csv")==expected
    # An independent standard-library CSV scan witnesses the actual lexical
    # boundary and original sequence, including embedded newline and quotes.
    r=list(csv.reader(io.StringIO(raw.decode("utf-8"),newline=""),strict=True))
    assert r[0]==COLS and r[1:]==[[NULL if v is None else v for v in row] for row in expected]

def controls():
    rows=[["0","Init","0","9","0",None,"0",None],
          ["1","String8","-7","9007199254740993","0",'São Paulo, "VIP"\nnext\rline',"0",""],
          ["2","VOpen","1","0","0","vtab:ABCDEF","0","null"],
          ["3","Halt","0","0","0",None,"0",None]]
    b=project(rows);assert b is not None;verify_projection(b,rows)
    passed=["explicit columns, null, empty, quotes, CR/LF, Unicode, pointer, large exact integer"]
    bad=[r.copy() for r in rows];bad[1][7]=NULL
    assert project(bad) is None;passed.append("literal sentinel collision refused")
    for name,changed in [
        ("operand",b.replace(b"vtab:ABCDEF",b"vtab:000000")),
        ("precision",b.replace(b"9007199254740993",b"9007199254740992")),
        ("order",b.replace(b"1,String8",b"9,String8")),
        ("column",b.replace(b"p4,p5",b"p5,p4")),
        ("truncation",b[:b.rfind(b"3,Halt")])]:
        assert changed!=b
        try:verify_projection(changed,rows)
        except (AssertionError,ValueError,IndexError,csv.Error):passed.append(name+" mutation detected")
        else:raise AssertionError("mutation accepted: "+name)
    return passed

def classify(expected,answer):
    # Diagnostic only, no answer repair and no changes to the frozen grade.
    if type(answer) is not dict:return ["NON_OBJECT"]
    if answer.keys()!=expected.keys():return ["ANSWER_KEYS"]
    categories=[]
    for key,value in expected.items():
        actual=answer[key]
        if grader.exact(value,actual):categories.append(key+":EXACT");continue
        if key in ("instruction_a","instruction_b"):
            if type(actual) is not dict or actual.keys()!=value.keys():
                categories.append(key+":ROW_KEYS");continue
            for field,want in value.items():
                got=actual[field]
                if grader.exact(want,got):continue
                if type(want) is str and type(got) is int and str(got)==want:
                    kind="INTEGER_INSTEAD_OF_STRING"
                elif want is None and got in ("","null","__NULL__"):
                    kind="NULL_ENCODING"
                elif type(got) is not type(want):kind="TYPE"
                else:kind="VALUE"
                categories.append(key+"."+field+":"+kind)
        elif key=="opcode_addresses" and isinstance(actual,list):
            if len(actual)==len(value) and all(type(x) is int and str(x)==y for x,y in zip(actual,value)):
                kind="INTEGER_INSTEAD_OF_STRING"
            elif len(actual)!=len(value):kind="CARDINALITY"
            elif any(type(x) is not str for x in actual):kind="TYPE"
            elif sorted(actual)==sorted(value):kind="ORDER"
            else:kind="VALUE"
            categories.append(key+":"+kind)
        elif key=="instruction_count" and type(actual) is str and actual==str(value):
            categories.append(key+":STRING_INSTEAD_OF_INTEGER")
        else:
            categories.append(key+":"+("TYPE" if type(actual) is not type(value) else "VALUE"))
    return categories

def main():
    p=argparse.ArgumentParser()
    for k in ("packet","combined","grade","out"):p.add_argument(k,type=Path)
    a=p.parse_args();out=a.out;out.mkdir(parents=True,exist_ok=True);(out/"cases").mkdir(exist_ok=True)
    m=read(a.packet/"manifest.json");key=read(a.packet/"answer-key.json")
    ev=read(a.combined/"evaluation.json");g=read(a.grade/"grade.json")
    acct=read(a.grade/"continuation-accounting.json")
    assert m["schema"]==key["schema"]==oracle.SCHEMA
    assert key["sourceCandidate"]==PACKET
    assert ev["candidate"]==PIN and ev["manifestSha"]==sha((a.packet/"manifest.json").read_bytes())
    assert ev["model"]=="nvidia/nemotron-3-ultra-550b-a55b:free" and ev["provider"]=="nvidia"
    assert ev["trial"]=="w05-sparse-csv-low-16384-v1" and ev["maxOutputTokens"]==16384
    assert ev["reasoningRequested"]=={"effort":"low","exclude":True}
    assert ev["submitted"]==74 and ev["unknownCostRequests"]==3 and ev["knownCostUsd"]==0
    assert acct["disposition"]=="INCOMPLETE_RETAINED_UNKNOWN_REQUEST"
    assert acct["totalSubmitted"]==74 and acct["answers"]==71 and acct["unknownCostRequests"]==3
    K={r["task_id"]:r for r in key["tasks"]};M={r["task_id"]:r for r in m["tasks"]}
    E={r["id"]:r for r in ev["records"]};G={r["task_id"]:r for r in g["results"]}
    assert len(K)==len(M)==len(E)==len(G)==144 and K.keys()==M.keys()==E.keys()==G.keys()
    pairs={};prompts={};diagnostics=[]
    from collections import Counter
    for tid,k in K.items():
        e=E[tid];gr=G[tid];mi=M[tid]
        assert mi["file"]=="prompts/"+tid+".json"
        b=(a.packet/mi["file"]).read_bytes()
        assert sha(b)==e["promptSha"]==mi["prompt_sha256"]
        q=json.loads(b);assert q["task_id"]==tid
        assert sha(q["stdout"].encode())==k["visible_sha256"]
        prompts[tid]=q;pairs.setdefault(k["pair_id"],[]).append(k)
        assert gr["arm"]==k["arm"] and gr["pair_id"]==k["pair_id"] and gr["eligible"]==k["eligible"]
        state=e["state"];categories=[];actual=None
        if "responseSha" in e:
            body=(a.combined/"provider"/(tid+".body")).read_bytes();assert sha(body)==e["responseSha"]
            if e["usage"] is not None:assert json.loads(body)["usage"]==e["usage"]
        if state=="ANSWER_RECEIVED":
            response=(a.combined/"responses"/(tid+".json")).read_bytes();assert sha(response)==e["answerSha"]
            assert e["usage"]["cost"]==0 and e["reportedModel"]==ev["model"] and e["reportedProvider"].lower()==ev["provider"]
            assert e["finishReason"]=="stop"
            try:actual=json.loads(response,object_pairs_hook=grader.unique)
            except (ValueError,UnicodeError):
                categories=["INVALID_JSON"]
                assert gr["response_state"]=="INVALID_JSON"
                if response.lstrip().startswith(b"\x60\x60\x60"):categories.append("MARKDOWN_FENCE")
                assert gr["correct_questions"]==0 and not gr["all_correct"]
            else:
                assert gr["response_state"]=="ANSWERED"
                n,good=grader.grade(k["answer"],actual)
                assert n==gr["correct_questions"] and good==gr["all_correct"]
                categories=classify(k["answer"],actual)
        else:
            assert state in ("NOT_SUBMITTED","TRANSPORT_ERROR") and e["usage"] is None
            assert not (a.combined/"responses"/(tid+".json")).exists()
            assert gr["response_state"]=="MISSING"
            categories=[state]
        diagnostics.append({"taskId":tid,"arm":k["arm"],"format":k["format"],"eligible":k["eligible"],
          "state":state,"categories":categories,"allCorrect":gr["all_correct"],"correctQuestions":gr["correct_questions"],
          "questions":gr["questions"],"usage":e["usage"]})
    assert len(pairs)==72 and sum(d["state"]=="ANSWER_RECEIVED" for d in diagnostics)==71
    assert sum(d["state"]=="TRANSPORT_ERROR" for d in diagnostics)==3
    assert sum(d["state"]=="NOT_SUBMITTED" for d in diagnostics)==70
    summaries=[]
    for arm in ("original","candidate"):
        for fmt in ("json","csv"):
            for eligible in (True,False):
                rs=[r for r in diagnostics if r["arm"]==arm and r["format"]==fmt and r["eligible"]==eligible]
                answered=[r for r in rs if r["state"]=="ANSWER_RECEIVED"]
                counts=Counter(c for r in answered for c in r["categories"] if not c.endswith(":EXACT"))
                row={"arm":arm,"format":fmt,"eligible":eligible,"planned":len(rs),"answered":len(answered),
                     "wholeCorrect":sum(r["allCorrect"] for r in answered),"errorCategories":dict(sorted(counts.items()))}
                summaries.append(row)
                if eligible:print("ERROR_TAXONOMY "+json.dumps(row))
    dump(out/"diagnostic.json",{"sourceCandidate":PIN,"sourceRun":48468385597,
        "status":"INCOMPLETE_RETAINED","responses":diagnostics,"summary":summaries,
        "matchedPairEvidence":acct["summary"],"noLenientRegrading":True})
    cases=[];facts={}
    for pair,ks in sorted(pairs.items()):
        assert sorted(k["arm"] for k in ks)==["candidate","original"]
        n=next(k for k in ks if k["arm"]=="original");c=next(k for k in ks if k["arm"]=="candidate")
        q0=prompts[n["task_id"]];q1=prompts[c["task_id"]]
        assert all(q0[k]==q1[k] for k in ("instruction","questions","stderr","exit_code"))
        assert n["answer"]==c["answer"]
        raw=q0["stdout"].encode();err=q0["stderr"].encode()
        assert sha(raw)==n["original_sha256"]==c["original_sha256"]==n["visible_sha256"]
        ident=pair.replace("/","-");assert re.fullmatch("[a-z0-9-]+",ident)
        path=out/"cases"/ident;path.mkdir()
        (path/"native.stdout").write_bytes(raw);(path/"native.stderr").write_bytes(err)
        rec={"id":ident,"dataset":n["dataset"],"format":n["format"],"cohort":n["cohort"],"eligible":n["eligible"],
             "sourceSha":sha(raw),"stderrSha":sha(err),"nativeTokens":n["source_tokens"],
             "sparseTokens":c["source_tokens"],"stderrTokens":n["stderr_tokens"],"state":"NATIVE_CONTROL"}
        if n["cohort"]=="invalid-column":
            assert q0["exit_code"]>0 and not raw and err
            assert oracle.diagnostic(err,q0["exit_code"])==(q0["questions"],n["answer"])
        else:
            assert q0["exit_code"]==0 and not err
            rows=oracle.parse(raw,n["format"]);assert oracle.queries(rows)==(q0["questions"],n["answer"])
            rec["rows"]=len(rows);rec["factsSha"]=sha(oracle.canonical(rows))
            facts[n["dataset"],n["cohort"],n["format"]]=rows
            if n["eligible"]:
                if n["format"]=="json":
                    b=project(rows)
                    if b is None:rec["state"]="NATIVE_SENTINEL_COLLISION"
                    else:
                        verify_projection(b,rows)
                        (path/"projection.csv").write_bytes(b)
                        rec.update({"state":"PROJECTED","projectionSha":sha(b),"projectionBytes":len(b)})
                else:rec["state"]="NATIVE_CSV_HOLD"
        cases.append(rec)
    # Compare the two native formats, never overwrite the process-local value.
    # The sole archived native divergence has already been documented at VOpen.p4.
    differences=[]
    for (dataset,cohort,fmt),rows in facts.items():
        if fmt!="json":continue
        other=facts[dataset,cohort,"csv"]
        assert len(rows)==len(other)
        for i,(x,y) in enumerate(zip(rows,other)):
            for j,(a0,a1) in enumerate(zip(x,y)):
                if a0==a1:continue
                assert dataset=="fourth" and cohort=="json-rows" and i==94 and j==5
                assert x[1]==y[1]=="VOpen"
                assert re.fullmatch(r"vtab:[0-9A-F]{1,16}",a0) and re.fullmatch(r"vtab:[0-9A-F]{1,16}",a1)
                differences.append({"dataset":dataset,"cohort":cohort,"address":i,"field":COLS[j]})
    assert len(differences)==1
    tests=controls();assert len(tests)==7
    assert len(cases)==72 and sum(r["eligible"] for r in cases)==56
    assert sum(r["state"]=="NATIVE_CSV_HOLD" for r in cases)==28
    dump(out/"prepared.json",{"schema":"hugr-lean/dominance/w05-sqlite-standard-csv-preparation/1",
        "sourceCandidate":PIN,"cases":cases,"controls":tests,"nativeCrossFormatDifferences":differences,
        "modelCalls":0})
    print(json.dumps({"observations":72,"eligibleJson":28,"eligibleCsvHeld":28,
        "projected":sum(r["state"]=="PROJECTED" for r in cases),"controls":7,"modelCalls":0}))

if __name__=="__main__":main()
