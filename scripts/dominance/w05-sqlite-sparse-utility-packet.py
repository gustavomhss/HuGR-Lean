#!/usr/bin/env python3
"""Freeze the prospective sparse-row utility packet from immutable synthetic archives."""
import argparse
import importlib.util
import json
from pathlib import Path
import re

PIN="923119563ddae4a94506cc17325f5e4d834fba0b"
OLD="9de99cd8439b6922db8e9e6840cfee4279ee1b41"
TRIAL="w05-sparse-csv-low-16384-v1"
spec=importlib.util.spec_from_file_location("sparse",Path(__file__).with_name("w05-sqlite-sparse-rows-prepare.py"))
sparse=importlib.util.module_from_spec(spec)
spec.loader.exec_module(sparse)
oracle=sparse.oracle
sha=oracle.sha
read=oracle.read
canonical=oracle.canonical
dump=oracle.dump

def main():
    p=argparse.ArgumentParser()
    for name in ["old","sparse","out"]:p.add_argument(name,type=Path)
    a=p.parse_args()
    prep=a.sparse/"sparse-prepared"; scored=a.sparse/"sparse-results"
    m=read(prep/"prepared.json"); report=read(scored/"report.json")
    assert m["schema"]=="hugr-lean/dominance/w05-sqlite-sparse-rows-preparation/1"
    assert report["schema"]=="hugr-lean/dominance/w05-sqlite-sparse-rows-study/1"
    assert report["candidate"]==PIN and report["errors"]==[] and report["modelCalls"]==0
    assert len(m["cases"])==72 and len(report["results"])==144 and len(report["controls"])==14
    results={r["id"]:r for r in report["results"] if r["arm"]=="sparse_csv"}
    cases={r["id"]:r for r in m["cases"]}
    assert len(results)==len(cases)==72 and results.keys()==cases.keys()
    gates=[s for s in report["summary"] if s["arm"]=="sparse_csv" and s["dataset"]!="all" and s["format"]!="all" and s["scope"]=="eligible"]
    assert len(gates)==8 and all(s["reduction"]>=40 and s["reduced"]==s["cases"] for s in gates)
    old_manifest=read(a.old/"manifest.json"); old_key=read(a.old/"answer-key.json")
    assert old_manifest["schema"]==old_key["schema"]==oracle.SCHEMA
    assert old_key["disposition"]=="PREPARED_NOT_RUN"
    assert len(old_manifest["tasks"])==len(old_key["tasks"])==144
    index={r["task_id"]:r for r in old_manifest["tasks"]}
    assert len(index)==144
    pairs={}
    for k in old_key["tasks"]:
        pairs.setdefault(k["pair_id"],[]).append(k)
    assert len(pairs)==72
    out=a.out;out.mkdir(parents=True,exist_ok=True);prompts=out/"prompts";prompts.mkdir(exist_ok=True)
    manifest=[];key=[];receipts=[]
    for pair,ks in sorted(pairs.items()):
        assert sorted(k["arm"] for k in ks)==["candidate","original"]
        ident=pair.replace("/","-")
        assert re.fullmatch("[a-z0-9-]+",ident)
        r=cases[ident];s=results[ident];root=prep/"cases"/ident
        raw=(root/"native.stdout").read_bytes();err=(root/"native.stderr").read_bytes()
        assert sha(raw)==r["sourceSha"]==s["sourceSha"] and sha(err)==r["stderrSha"]
        assert s["nativeTokens"]==r["nativeTokens"] and s["stderrTokens"]==r["stderrTokens"]
        assert s["eligible"]==r["eligible"] and s["format"]==r["format"]
        if r["eligible"]:
            assert s["state"]=="REDUCED" and s["recoveredSha"]==r["sourceSha"]
            assert s["factsSha"]==r["factsSha"] and s["effectiveTokens"]<s["nativeTokens"]
            body=(root/"sparse_csv.body").read_bytes()
            assert sha(body)==r["views"]["sparse_csv"]["sha"] and len(body)==r["views"]["sparse_csv"]["bytes"]
            view=(scored/"views"/("sparse_csv-"+ident+".view")).read_bytes()
            assert sha(view)==s["viewSha"] and view.startswith(body) and len(view)<len(raw)
            footer=view[len(body):].decode("ascii")
            expected="# original "+str(len(raw))+" bytes SHA-256 "+sha(raw)+"\n"
            assert footer.startswith(expected)
            assert re.fullmatch(r"\[full output: hugr-lean recall sqlite-bytecode:[a-f0-9]{32}\]\n",footer[len(expected):])
            rows=oracle.parse(raw,r["format"])
            assert sparse.parse_view(body.decode("utf-8"),"sparse_csv")==rows
            assert sha(canonical(rows))==r["factsSha"] and len(rows)==r["rows"]
        else:
            assert s["state"]=="NATIVE_CONTROL" and s["effectiveTokens"]==s["nativeTokens"]
            view=raw
        n=next(k for k in ks if k["arm"]=="original")
        c=next(k for k in ks if k["arm"]=="candidate")
        old_prompts={}
        for k in ks:
            tid=k["task_id"];entry=index[tid]
            assert entry["file"]=="prompts/"+tid+".json"
            b=(a.old/entry["file"]).read_bytes();assert sha(b)==entry["prompt_sha256"]
            q=json.loads(b);assert q["task_id"]==tid
            assert sha(q["stdout"].encode())==k["visible_sha256"]
            assert q["stderr"].encode()==err
            assert k["original_sha256"]==sha(raw) and k["eligible"]==r["eligible"]
            assert k["dataset"]==r["dataset"] and k["format"]==r["format"] and k["cohort"]==r["cohort"]
            old_prompts[k["arm"]]=q
        q0=old_prompts["original"];q1=old_prompts["candidate"]
        assert q0["stdout"].encode()==raw
        assert all(q0[k]==q1[k] for k in ("instruction","questions","stderr","exit_code"))
        assert n["answer"]==c["answer"]
        if r["cohort"]=="invalid-column":
            assert oracle.diagnostic(err,q0["exit_code"])==(q0["questions"],n["answer"])
        else:
            assert oracle.queries(oracle.parse(raw,r["format"]))==(q0["questions"],n["answer"])
        for k in ks:
            arm=k["arm"];visible=raw if arm=="original" else view
            tid=sha(canonical([TRIAL,pair,arm]))[:24]
            q={**q0,"task_id":tid,"stdout":visible.decode("utf-8","strict")}
            b=canonical(q)+b"\n";path=prompts/(tid+".json")
            assert not path.exists();path.write_bytes(b)
            manifest.append({"task_id":tid,"file":"prompts/"+path.name,"prompt_sha256":sha(b)})
            key.append({**k,"task_id":tid,"state":s["state"],"visible_sha256":sha(visible),
                        "source_tokens":s["nativeTokens"] if arm=="original" else s["effectiveTokens"]})
            receipts.append({"task_id":tid,"previous_task_id":k["task_id"],"original_sha256":sha(raw),
                "visible_sha256":sha(visible),"prompt_sha256":sha(b)})
    assert len(manifest)==len(key)==144 and len({k["task_id"] for k in key})==144
    assert sum(k["eligible"] for k in key)==112 and sum(k["arm"]=="candidate" and k["state"]=="REDUCED" for k in key)==56
    dump(out/"manifest.json",{"schema":oracle.SCHEMA,"tasks":sorted(manifest,key=lambda x:x["task_id"])})
    dump(out/"answer-key.json",{"schema":oracle.SCHEMA,"sourceCandidate":PIN,
        "disposition":"PREPARED_NOT_RUN","tasks":sorted(key,key=lambda x:x["task_id"])})
    dump(out/"provenance.json",{"schema":"hugr-lean/dominance/w05-sqlite-sparse-utility-provenance/1",
        "sourceCandidate":PIN,"previousPacket":OLD,"trial":TRIAL,"gates":gates,"receipts":receipts})
    print(json.dumps({"pairs":72,"prompts":144,"eligiblePairs":56,"reducedPairs":56,"nativeControls":16,
        "prior_questions_and_answers":"unchanged","representation":"sparse_csv","modelCalls":0}))

if __name__=="__main__":main()
