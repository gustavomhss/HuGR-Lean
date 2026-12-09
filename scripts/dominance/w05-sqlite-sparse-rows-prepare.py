#!/usr/bin/env python3
"""Address-ordered local operands; no producer, provider or runtime mutation."""
import argparse
import importlib.util
import json
from pathlib import Path
import re

spec=importlib.util.spec_from_file_location("direct",Path(__file__).with_name("w05-sqlite-direct-rows-prepare.py"))
direct=importlib.util.module_from_spec(spec)
spec.loader.exec_module(direct)
oracle=direct.oracle
ARMS=["sparse_csv","trimmed_space"]
HEADERS={
 "sparse_csv":"# SQLite EXPLAIN: addr opcode [p1,p2,p3,p4,p5,comment]. Operands are comma-separated; empty or absent trailing numeric fields = 0, text fields = null. Text is JSON-quoted.\n",
 "trimmed_space":"# SQLite EXPLAIN: addr opcode p1 p2 p3 p4 p5 comment. Space-separated fields; omitted trailing numeric fields = 0, text fields = null. Text is JSON-quoted.\n"
}
DEFAULTS=direct.DEFAULTS
INT=direct.INT
DECODER=direct.DECODER
NUMERIC=direct.NUMERIC
def sha(b):return oracle.sha(b)
def j(v):return direct.j(v)
def cell(v,k):return v if k in NUMERIC else j(v)
def render(rows,arm):
    assert 0<len(rows)<=512
    lines=[]
    for i,r in enumerate(rows):
        direct.checked(r,i)
        end=8
        while end>2 and r[end-1]==DEFAULTS[end-1]:end-=1
        prefix=r[0]+" "+r[1]
        if end==2:lines.append(prefix);continue
        if arm=="sparse_csv":
            fields=["" if r[k]==DEFAULTS[k] else cell(r[k],k) for k in range(2,end)]
            lines.append(prefix+" "+",".join(fields))
        else:
            assert arm=="trimmed_space"
            lines.append(prefix+" "+" ".join(cell(r[k],k) for k in range(2,end)))
    return HEADERS[arm]+"\n".join(lines)+"\n"

def operand(s,pos,k):
    assert pos<len(s)
    if k in NUMERIC:
        m=re.match(r"(?:0|-?[1-9][0-9]{0,23})",s[pos:])
        assert m
        return m.group(0),pos+m.end()
    v,end=DECODER.raw_decode(s,pos)
    assert v is None or isinstance(v,str) and s[pos]=='"'
    assert s[pos:end]==j(v)
    return v,end

def parse_view(view,arm):
    h=HEADERS[arm];assert view.startswith(h) and view.endswith("\n")
    lines=view[len(h):-1].split("\n")
    assert 0<len(lines)<=512
    rows=[]
    sep="," if arm=="sparse_csv" else " "
    for i,line in enumerate(lines):
        m=re.match(r"([0-9]+) ([A-Za-z][A-Za-z0-9_]{0,63})(?= |$)",line)
        assert m
        row=DEFAULTS.copy();row[:2]=m.groups()
        pos=m.end();k=2
        if pos<len(line):
            assert line[pos]==" "
            pos+=1;assert pos<len(line)
            while True:
                assert k<8 and pos<len(line)
                if arm=="sparse_csv" and line[pos]==",":
                    v=DEFAULTS[k]
                else:
                    v,pos=operand(line,pos,k)
                row[k]=v;k+=1
                if pos==len(line):break
                assert line[pos]==sep
                pos+=1
                assert pos<len(line)
            assert row[k-1]!=DEFAULTS[k-1],"noncanonical trailing default"
        rows.append(direct.checked(row,i))
    assert render(rows,arm)==view
    return rows

def controls():
    rows=[["0","Init","0","9","0",None,"0",None],
          ["1","String8","-7","9007199254740993","0",'São Paulo, "VIP"\nnext',"0",""],
          ["2","VOpen","1","0","0","vtab:ABCDEF","0","null"],
          ["3","Halt","0","0","0",None,"0",None],
          ["4","Column","0","0","0",None,"5",None],
          ["5","ResultRow","0","2","0","", "0",None]]
    passed=[]
    for arm in ARMS:
        v=render(rows,arm);assert parse_view(v,arm)==rows
        passed.append(arm+" all semantic values")
        for name,bad in [("address",v.replace("1 String8","9 String8")),("truncated",v[:-1]),
                         ("pointer",v.replace("vtab:ABCDEF","vtab:000000")),
                         ("trailing",v.replace("3 Halt\n","3 Halt 0\n")),
                         ("extra operand",v.replace("2 VOpen ","2 VOpen 999999 ")),
                         ("precision",v.replace("9007199254740993","9007199254740992"))]:
            assert bad!=v
            try:ok=parse_view(bad,arm)==rows
            except (AssertionError,ValueError,TypeError,IndexError):ok=False
            assert not ok,(arm,name)
            passed.append(arm+" "+name+" mutation rejected")
    return passed

def main():
    p=argparse.ArgumentParser()
    for k in ["previous","out"]:p.add_argument(k,type=Path)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);(a.out/"cases").mkdir(exist_ok=True)
    old=a.previous/"direct-prepared";measured=a.previous/"direct-results"
    m=oracle.read(old/"prepared.json");report=oracle.read(measured/"report.json")
    assert m["schema"]=="hugr-lean/dominance/w05-sqlite-direct-rows-preparation/1"
    assert report["schema"]=="hugr-lean/dominance/w05-sqlite-direct-rows-study/1"
    assert report["candidate"]=="ca42d87f9de6266350a5fabb25dd2af456c54fde"
    assert m["sourceCandidate"]==report["sourceCandidate"]=="c35432296b7c0cfe92aab40507432f4e6188b62f"
    assert report["errors"]==[] and len(report["results"])==144 and len(m["cases"])==72
    assert report["controls"]==m["controls"] and len(m["controls"])==9
    cases=[]
    for r in m["cases"]:
        ident=r["id"];assert re.fullmatch("[a-z0-9-]+",ident)
        root=old/"cases"/ident;dest=a.out/"cases"/ident;dest.mkdir()
        raw=(root/"native.stdout").read_bytes();err=(root/"native.stderr").read_bytes();dense=(root/"old.view").read_bytes()
        assert sha(raw)==r["sourceSha"] and sha(err)==r["stderrSha"] and sha(dense)==r["oldSha"]
        for name,b in [("native.stdout",raw),("native.stderr",err),("old.view",dense)]:
            (dest/name).write_bytes(b)
        prior=[x for x in report["results"] if x["id"]==ident]
        assert sorted(x["arm"] for x in prior)==["explicit","named"]
        assert all(x["sourceSha"]==r["sourceSha"] and x["nativeTokens"]==r["nativeTokens"] and x["oldTokens"]==r["oldTokens"] for x in prior)
        rec={**r,"views":{},"previousDirectTokens":{x["arm"]:x["effectiveTokens"] for x in prior}}
        if r["eligible"]:
            assert r["state"]=="ELIGIBLE" and not err
            rows=oracle.parse(raw,r["format"])
            assert len(rows)==r["rows"] and sha(oracle.canonical(rows))==r["factsSha"]
            # Reconcile both old direct arms, even those that remained native.
            for arm in direct.ARMS:
                body=(root/(arm+".body")).read_bytes()
                assert sha(body)==r["views"][arm]["sha"]
                assert direct.parse_view(body.decode("utf-8"),arm)==rows
                scored=next(x for x in prior if x["arm"]==arm)
                if scored["state"]=="REDUCED":
                    full=(measured/"views"/(arm+"-"+ident+".view")).read_bytes()
                    assert sha(full)==scored["viewSha"] and full.startswith(body)
                    assert scored["recoveredSha"]==r["sourceSha"]
                else:assert scored["state"]=="NATIVE" and scored["effectiveTokens"]==r["nativeTokens"]
            for arm in ARMS:
                v=render(rows,arm);assert parse_view(v,arm)==rows
                b=v.encode();(dest/(arm+".body")).write_bytes(b)
                rec["views"][arm]={"sha":sha(b),"bytes":len(b)}
        else:
            assert r["state"]=="NATIVE_CONTROL"
            assert all(x["state"]=="NATIVE_CONTROL" for x in prior)
        cases.append(rec)
    tests=controls();assert len(tests)==14
    assert len(cases)==72 and sum(r["eligible"] for r in cases)==56
    oracle.dump(a.out/"prepared.json",{"schema":"hugr-lean/dominance/w05-sqlite-sparse-rows-preparation/1",
       "sourceCandidate":report["candidate"],"cases":cases,"arms":ARMS,"controls":tests})
    print(j({"observations":72,"eligible":56,"verifiedViews":112,"controls":14,"modelCalls":0}))

if __name__=="__main__":main()
