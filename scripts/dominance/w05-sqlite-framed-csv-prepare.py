#!/usr/bin/env python3
"""Framed conventional CSV: new presentation, same independent native facts."""
import argparse
import importlib.util
import json
from pathlib import Path
import re
spec=importlib.util.spec_from_file_location("projection",Path(__file__).with_name("w05-sqlite-standard-csv-prepare.py"))
projection=importlib.util.module_from_spec(spec);spec.loader.exec_module(projection)
oracle=projection.oracle
sha=oracle.sha
read=oracle.read
dump=oracle.dump
HEAD="# SQLite EXPLAIN: complete CSV table. addr,p1,p2,p3,p5 are integers (0 is zero, never null). opcode,p4,comment are text. __NULL__ denotes null; empty text is empty. All eight fields explicit.\n# BEGIN SQLITE ROWS\n"
END="# END SQLITE ROWS; records="
COLS=oracle.COLUMNS
NUM={"addr","p1","p2","p3","p5"}
def frame(rows):
    b=projection.project(rows)
    return None if b is None else HEAD.encode()+b+(END+str(len(rows))+"\n").encode()
def inverse(b):
    assert b.startswith(HEAD.encode()) and b.endswith(b"\n")
    at=b.rfind(b"\n"+END.encode());assert at>=len(HEAD.encode())
    body=b[len(HEAD.encode()):at+1]
    m=re.fullmatch(re.escape(END)+r"([1-9][0-9]*)\n",b[at+1:].decode("ascii"));assert m
    rows=oracle.parse(body,"csv");assert len(rows)==int(m.group(1))
    projection.verify_projection(body,rows)
    return rows
def controls():
    rows=[["0","Init","0","9","0",None,"0",None],
        ["1","String8","-7","9007199254740993","0",'São Paulo, "VIP"\n# END SQLITE ROWS; records=999\nnext',"0",""],
        ["2","VOpen","1","0","0","vtab:ABCDEF","0","literal null"],["3","Halt","0","0","0",None,"0",None]]
    b=frame(rows);assert b and inverse(b)==rows
    passed=["exact rows, embedded marker, quotes, Unicode, zero, null and empty text"]
    bad=[r.copy() for r in rows];bad[1][7]="__NULL__"
    assert frame(bad) is None;passed.append("literal sentinel refused")
    for label,mut in [("count",b.replace(b"records=4\n",b"records=5\n")),("missing end",b[:b.rfind(END.encode())]),
        ("missing begin",b.replace(b"# BEGIN SQLITE ROWS\n",b"",1)),
        ("zero to null",b.replace(b"0,__NULL__,0,__NULL__",b"0,__NULL__,__NULL__,__NULL__",1)),
        ("operand",b.replace(b"vtab:ABCDEF",b"vtab:000000")),
        ("precision",b.replace(b"9007199254740993",b"9007199254740992"))]:
        assert mut!=b,label
        try:ok=inverse(mut)==rows
        except (AssertionError,ValueError,IndexError):ok=False
        assert not ok,label;passed.append(label+" mutation detected")
    return passed
def typed(row):
    return {k:int(v) if k in NUM else v for k,v in zip(COLS,row)}
def task(rows):
    # New debugging tasks, no count or final-opcode question. Numeric types
    # are prospectively natural integers on BOTH arms, not repaired old grades.
    reads=[typed(r) for r in rows if r[1] in ("OpenRead","ReopenIdx","OpenAutoindex")]
    sorters=[{"addr":int(r[0]),"opcode":r[1]} for r in rows if r[1] in ("SorterOpen","SorterInsert","SorterSort","SorterNext","OpenEphemeral","Sort")]
    jumps=[{"addr":int(r[0]),"opcode":r[1],"p1":int(r[2]),"p2":int(r[3]),"p3":int(r[4])} for r in rows if r[1] in ("Init","Goto","Gosub","Jump","Return")]
    literals=[{"addr":int(r[0]),"opcode":r[1],"p4":r[5],"p5":int(r[6])} for r in rows if r[1] in ("String8","Integer","Int64","Real","Null")][:4]
    qs=["Return every OpenRead, ReopenIdx and OpenAutoindex instruction in address order, with all eight fields. Key: read_ops.",
        "Return addr and opcode of every SorterOpen, SorterInsert, SorterSort, SorterNext, OpenEphemeral and Sort instruction, in address order. Key: sorter_ops.",
        "Return addr,opcode,p1,p2,p3 of every Init,Goto,Gosub,Jump,Return instruction, in address order. Key: control_flow.",
        "Return addr,opcode,p4,p5 for up to the first four String8,Integer,Int64,Real,Null instructions in address order. Key: literal_ops."]
    return qs,{"read_ops":reads,"sorter_ops":sorters,"control_flow":jumps,"literal_ops":literals}
def main():
    p=argparse.ArgumentParser()
    for k in ("archive","fresh","forensics","out"):p.add_argument(k,type=Path)
    a=p.parse_args();out=a.out;out.mkdir(parents=True,exist_ok=True);(out/"cases").mkdir(exist_ok=True)
    old=a.archive/"projection-prepared";scored=a.archive/"projection-results"
    m=read(old/"prepared.json");report=read(scored/"report.json");f=read(a.forensics/"forensics.json")
    assert report["candidate"]=="702f95dff35dd798321597874a968281f27348de" and report["errors"]==[]
    assert len(m["cases"])==len(report["results"])==72
    assert f["status"]=="FIRST_SCREEN_HOLD_RETAINED" and f["sourceCandidate"]=="11492936a37e57ec2ceed92a68e1340573012be2"
    assert len(f["responses"])==72 and f["summary"][0]["factualRegressions"]==1
    cases=[];truth=[];previous={r["id"]:r for r in report["results"]}
    def add(r,raw,err,domain,rows,prior_tokens=None):
        assert sha(raw)==r["sourceSha"] and sha(err)==r["stderrSha"]
        ident=r["id"];assert re.fullmatch("[a-z0-9-]+",ident)
        root=out/"cases"/ident;root.mkdir()
        (root/"native.stdout").write_bytes(raw);(root/"native.stderr").write_bytes(err)
        rec={"id":ident,"dataset":domain,"format":r["format"],"cohort":r["cohort"],"eligible":r["eligible"],
            "sourceSha":sha(raw),"stderrSha":sha(err),"priorTokens":prior_tokens,"state":"NATIVE_CONTROL"}
        if rows is not None:
            rec["factsSha"]=sha(oracle.canonical(rows));rec["rows"]=len(rows)
            assert rec["factsSha"]==r["factsSha"] and rec["rows"]==r["rows"]
        if r["eligible"]:
            if r["format"]=="csv":rec["state"]="NATIVE_CSV_HOLD"
            else:
                b=frame(rows)
                if b is None:rec["state"]="NATIVE_SENTINEL_COLLISION"
                else:
                    assert inverse(b)==rows
                    (root/"framed.body").write_bytes(b)
                    rec.update(state="FRAMED",bodySha=sha(b),bodyBytes=len(b))
        if domain=="shipping" and r["format"]=="json":
            qs,key=oracle.diagnostic(err,r["exit"]) if rows is None else task(rows)
            truth.append({"id":ident,"questions":qs,"answer":key,"exit":r["exit"],"eligible":r["eligible"]})
        cases.append(rec)
    for r in m["cases"]:
        root=old/"cases"/r["id"];raw=(root/"native.stdout").read_bytes();err=(root/"native.stderr").read_bytes()
        q=previous[r["id"]];assert q["sourceSha"]==r["sourceSha"] and q["nativeTokens"]==r["nativeTokens"]
        rows=None if r["cohort"]=="invalid-column" else oracle.parse(raw,r["format"])
        if q["state"]=="REDUCED":
            b=(root/"projection.csv").read_bytes();v=(scored/"views"/(r["id"]+".view")).read_bytes()
            assert sha(b)==r["projectionSha"]==q["projectionSha"] and v.startswith(b) and sha(v)==q["viewSha"]
            assert q["recoveredSha"]==sha(raw)
            projection.verify_projection(b,rows)
        add(r,raw,err,r["dataset"],rows,q["effectiveTokens"])
    fm=read(a.fresh/"captures.json");facts=read(a.fresh/"oracle.json")
    assert fm["schema"]=="hugr-lean/dominance/w05-sqlite-counter-holdout-captures/1" and fm["failures"]==[]
    assert len(fm["cases"])==20 and len(facts)==9
    assert fm["identity"]["binarySha"]=="09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573"
    for r in fm["cases"]:
        assert r["invocations"]==1
        raw=(a.fresh/r["stdout"]).read_bytes();err=(a.fresh/r["stderr"]).read_bytes()
        assert len(raw)==r["stdoutBytes"] and len(err)==r["stderrBytes"]
        rows=None
        if r["cohort"]=="invalid-column":assert r["exit"]>0 and not raw and err
        else:
            assert r["exit"]==0 and not err
            rows=oracle.parse(raw,r["format"]);assert rows==facts["bytecode-"+r["cohort"]]
        add({**r,"id":"shipping-"+r["id"],"sourceSha":r["stdoutSha"],"factsSha":r.get("oracleSha")},raw,err,"shipping",rows)
    tests=controls();assert len(tests)==8
    assert len(cases)==92 and sum(r["eligible"] for r in cases)==72
    assert len(truth)==10 and sum(r["eligible"] for r in truth)==8
    dump(out/"prepared.json",{"schema":"hugr-lean/dominance/w05-framed-csv-preparation/1","cases":cases,"controls":tests,
        "previousProjection":report["candidate"],"freshIdentity":fm["identity"],"modelCalls":0})
    dump(out/"fresh-task-truth.json",{"schema":"hugr-lean/dominance/w05-framed-csv-debug-truth/1","tasks":truth})
    print(json.dumps({"observations":92,"fresh":20,"eligible":72,"semanticControls":8,"freshDebugTaskPairs":10,"modelCalls":0}))
if __name__=="__main__":main()
