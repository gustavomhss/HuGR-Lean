#!/usr/bin/env python3
"""Freeze a prospective JSON-input-only trial; native CSV remains HOLD."""
import argparse
import importlib.util
import json
import re
from pathlib import Path

PIN="702f95dff35dd798321597874a968281f27348de"
TRIAL="w05-standard-csv-json-low-16384-v1"
spec=importlib.util.spec_from_file_location("projection",Path(__file__).with_name("w05-sqlite-standard-csv-prepare.py"))
projection=importlib.util.module_from_spec(spec);spec.loader.exec_module(projection)
oracle=projection.oracle
sha=oracle.sha
read=oracle.read
dump=oracle.dump
canonical=oracle.canonical

def main():
    p=argparse.ArgumentParser()
    for k in ("packet","projection","out"):p.add_argument(k,type=Path)
    a=p.parse_args()
    prep=a.projection/"projection-prepared";scored=a.projection/"projection-results"
    source=read(prep/"prepared.json");report=read(scored/"report.json")
    assert source["schema"]=="hugr-lean/dominance/w05-sqlite-standard-csv-preparation/1"
    assert report["schema"]=="hugr-lean/dominance/w05-sqlite-standard-csv-study/1"
    assert report["candidate"]==PIN and report["disposition"]=="JSON_DEVELOPMENT_CANDIDATE_CSV_HOLD"
    assert report["errors"]==[] and report["modelCalls"]==0
    assert len(source["cases"])==len(report["results"])==72 and len(report["controls"])==7
    assert sum(r["state"]=="REDUCED" for r in report["results"])==28
    assert sum(r["state"]=="NATIVE_CSV_HOLD" for r in report["results"])==28
    gates=[r for r in report["summary"] if r["dataset"]!="all" and r["format"]=="json" and r["scope"]=="eligible"]
    assert len(gates)==4 and all(r["reduction"]>=40 and r["reduced"]==r["cases"] for r in gates)
    cases={r["id"]:r for r in source["cases"]};results={r["id"]:r for r in report["results"]}
    assert len(cases)==len(results)==72 and cases.keys()==results.keys()
    old=read(a.packet/"manifest.json");key=read(a.packet/"answer-key.json")
    assert old["schema"]==key["schema"]==oracle.SCHEMA and len(old["tasks"])==len(key["tasks"])==144
    assert key["sourceCandidate"]=="923119563ddae4a94506cc17325f5e4d834fba0b"
    index={t["task_id"]:t for t in old["tasks"]};pairs={}
    assert len(index)==144
    for k in key["tasks"]:pairs.setdefault(k["pair_id"],[]).append(k)
    assert len(pairs)==72
    out=a.out;out.mkdir(parents=True,exist_ok=True);prompts=out/"prompts";prompts.mkdir(exist_ok=True)
    tasks=[];private=[];pair_groups=[];receipts=[]
    for pair,ks in sorted(pairs.items()):
        assert sorted(k["arm"] for k in ks)==["candidate","original"]
        n=next(k for k in ks if k["arm"]=="original");c=next(k for k in ks if k["arm"]=="candidate")
        ident=pair.replace("/","-");assert re.fullmatch("[a-z0-9-]+",ident)
        r=cases[ident];s=results[ident];root=prep/"cases"/ident
        raw=(root/"native.stdout").read_bytes();err=(root/"native.stderr").read_bytes()
        assert sha(raw)==r["sourceSha"]==s["sourceSha"]==n["original_sha256"]==c["original_sha256"]==n["visible_sha256"]
        assert sha(err)==r["stderrSha"] and s["nativeTokens"]==r["nativeTokens"]==n["source_tokens"]
        assert s["stderrTokens"]==r["stderrTokens"]==n["stderr_tokens"]
        assert r["format"]==n["format"]==c["format"] and r["eligible"]==n["eligible"]==c["eligible"]
        qs={}
        for k in ks:
            tid=k["task_id"];entry=index[tid];assert entry["file"]=="prompts/"+tid+".json"
            b=(a.packet/entry["file"]).read_bytes();assert sha(b)==entry["prompt_sha256"]
            q=json.loads(b);assert q["task_id"]==tid and sha(q["stdout"].encode())==k["visible_sha256"]
            assert q["stderr"].encode()==err;qs[k["arm"]]=q
        q0=qs["original"];q1=qs["candidate"]
        assert q0["stdout"].encode()==raw
        assert all(q0[k]==q1[k] for k in ("instruction","questions","stderr","exit_code"))
        assert n["answer"]==c["answer"]
        if r["cohort"]=="invalid-column":
            assert q0["exit_code"]>0 and not raw and err
            assert oracle.diagnostic(err,q0["exit_code"])==(q0["questions"],n["answer"])
        else:
            assert q0["exit_code"]==0 and not err
            rows=oracle.parse(raw,r["format"])
            assert sha(canonical(rows))==r["factsSha"] and len(rows)==r["rows"]
            assert oracle.queries(rows)==(q0["questions"],n["answer"])
        if n["format"]=="csv":
            assert s["state"]==("NATIVE_CSV_HOLD" if r["eligible"] else "NATIVE_CONTROL")
            assert s["effectiveTokens"]==s["nativeTokens"];continue
        if n["eligible"]:
            assert s["state"]=="REDUCED" and s["recoveredSha"]==sha(raw) and s["factsSha"]==r["factsSha"]
            body=(root/"projection.csv").read_bytes();assert sha(body)==r["projectionSha"]==s["projectionSha"]
            projection.verify_projection(body,rows)
            view=(scored/"views"/(ident+".view")).read_bytes()
            assert sha(view)==s["viewSha"] and view.startswith(body) and len(view)<len(raw)
            footer="# CSV null sentinel: __NULL__; empty strings are empty fields.\n# original "+str(len(raw))+" bytes SHA-256 "+sha(raw)+"\n"
            tail=view[len(body):].decode("ascii")
            assert tail.startswith(footer)
            assert re.fullmatch(r"\[full output: hugr-lean recall sqlite-bytecode:[a-f0-9]{32}\]\n",tail[len(footer):])
        else:
            assert s["state"]=="NATIVE_CONTROL" and s["effectiveTokens"]==s["nativeTokens"]
            view=raw
        group=[]
        for k in ks:
            arm=k["arm"];visible=raw if arm=="original" else view
            tid=sha(canonical([TRIAL,pair,arm]))[:24]
            q={**q0,"task_id":tid,"stdout":visible.decode("utf-8","strict")}
            b=canonical(q)+b"\n";path=prompts/(tid+".json");assert not path.exists();path.write_bytes(b)
            entry={"task_id":tid,"file":"prompts/"+path.name,"prompt_sha256":sha(b)}
            group.append(entry)
            private.append({**k,"task_id":tid,"state":s["state"],"visible_sha256":sha(visible),
                "source_tokens":s["nativeTokens"] if arm=="original" else s["effectiveTokens"]})
            receipts.append({"task_id":tid,"previous_task_id":k["task_id"],"original_sha256":sha(raw),
                "visible_sha256":sha(visible),"prompt_sha256":sha(b)})
        # Deterministically shuffle pairs and arm ordering before any response is seen.
        pair_groups.append((sha(canonical([TRIAL,pair])),sorted(group,key=lambda x:x["task_id"])))
    for _,group in sorted(pair_groups):tasks.extend(group)
    assert len(tasks)==len(private)==72 and len({r["task_id"] for r in tasks})==72
    assert sum(r["eligible"] for r in private)==56
    assert sum(r["arm"]=="candidate" and r["state"]=="REDUCED" for r in private)==28
    dump(out/"manifest.json",{"schema":oracle.SCHEMA,"trial":TRIAL,"tasks":tasks})
    dump(out/"answer-key.json",{"schema":oracle.SCHEMA,"sourceCandidate":PIN,"trial":TRIAL,
        "disposition":"PREPARED_NOT_RUN","tasks":sorted(private,key=lambda x:x["task_id"])})
    dump(out/"provenance.json",{"trial":TRIAL,"sourceCandidate":PIN,"receipts":receipts,
        "gates":gates,"nativeCsvHeld":28,"originalCorpusObservations":72})
    print(json.dumps({"pairs":36,"requests":72,"eligiblePairs":28,"nativeControls":8,
        "nativeCsvHeld":28,"questionsAndAnswers":"unchanged","modelCalls":0}))
if __name__=="__main__":main()
