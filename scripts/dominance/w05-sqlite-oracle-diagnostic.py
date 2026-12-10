#!/usr/bin/env python3
"""Diagnose the immutable failed capture, not rerun SQLite or change its oracle."""
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

PIN="3e82d54ca5e89d71e5f23e72143820f4db81f138"
BINARY="09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573"
COLUMNS=["addr","opcode","p1","p2","p3","p4","p5","comment"]
COHORTS=["lookup","range-sort","expression-index","session-join","payment-exists","window-balance","recursive-calendar","compound-report","json-rows","invalid-column"]

def sha(b):
    return hashlib.sha256(b).hexdigest()

def main():
    cap=Path(sys.argv[1]).resolve()
    out=Path(sys.argv[2]).resolve()
    out.mkdir(parents=True,exist_ok=True)
    source=Path(__file__).with_name("w05-sqlite-lexical-holdout-capture.py")
    spec=importlib.util.spec_from_file_location("frozen_capture",source)
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    m=json.loads((cap/"captures.json").read_text(encoding="utf-8"))
    oracle=json.loads((cap/"oracle.json").read_text(encoding="utf-8"))
    assert m["candidate"]==PIN
    assert m["schema"]=="hugr-lean/dominance/w05-sqlite-counter-holdout-captures/1"
    assert m["identity"]["binarySha"]==BINARY
    assert len(m["cases"])==20 and len(oracle)==9
    assert m["failures"]==[{"id":"bytecode-csv-json-rows","error":"AssertionError('JSON/CSV plan facts differ')"}]
    cases={c["id"]:c for c in m["cases"]}
    assert len(cases)==20
    facts={}
    receipts=[]
    for fmt in ("json","csv"):
        for cohort in COHORTS:
            ident="bytecode-"+fmt+"-"+cohort
            r=cases[ident]
            assert r["invocations"]==1 and r["eligible"]==(cohort not in ("lookup","invalid-column"))
            assert r["kind"]=="bytecode" and r["format"]==fmt and r["cohort"]==cohort
            assert r["stdout"]==ident+".stdout" and r["stderr"]==ident+".stderr"
            raw=(cap/r["stdout"]).read_bytes()
            err=(cap/r["stderr"]).read_bytes()
            assert len(raw)==r["stdoutBytes"] and len(err)==r["stderrBytes"]
            assert sha(raw)==r["stdoutSha"] and sha(err)==r["stderrSha"]
            if cohort=="invalid-column":
                assert r["exit"]>0 and err and not raw and r["state"]=="NATIVE_CONTROL"
                receipts.append({"id":ident,"state":"NATIVE_CONTROL","stdoutSha":sha(raw),"stderrSha":sha(err)})
                continue
            assert r["exit"]==0 and not err
            rows=module.parse(raw,fmt,"bytecode")
            digest=sha(json.dumps(rows,ensure_ascii=False,separators=(",",":")).encode("utf-8"))
            facts[ident]=rows
            if ident!="bytecode-csv-json-rows":
                assert r["state"]=="CAPTURED" and r["rows"]==len(rows) and r["columns"]==COLUMNS
                assert r["oracleSha"]==digest
                assert rows==oracle["bytecode-"+cohort]
            else:
                # The producer was captured successfully; the cross-format oracle
                # failed before the CAPTURED state could be assigned.
                assert "state" not in r and "oracleSha" not in r
            receipts.append({"id":ident,"state":"PARSED_DIAGNOSTIC","rows":len(rows),"oracleSha":digest,"stdoutSha":sha(raw),"stderrSha":sha(err)})
    differences=[]
    for cohort in COHORTS[:-1]:
        j,c=facts["bytecode-json-"+cohort],facts["bytecode-csv-"+cohort]
        assert len(j)==len(c),("row count differs",cohort,len(j),len(c))
        for i,(jr,cr) in enumerate(zip(j,c)):
            for col,(x,y) in enumerate(zip(jr,cr)):
                if x!=y:
                    differences.append({"cohort":cohort,"row":i,"opcodeJSON":jr[1],"opcodeCSV":cr[1],
                        "column":COLUMNS[col],"json":x,"csv":y,
                        "jsonCodepoints":None if x is None else [f"U+{ord(ch):04X}" for ch in x],
                        "csvCodepoints":None if y is None else [f"U+{ord(ch):04X}" for ch in y]})
    assert differences and all(d["cohort"]=="json-rows" for d in differences)
    report={"schema":"hugr-lean/dominance/w05-sqlite-counter-oracle-diagnostic/1","sourceCandidate":PIN,
        "sourceRun":48342232275,"status":"CROSS_FORMAT_PARITY_FAILED","receipts":receipts,
        "differences":differences,"originalFailure":m["failures"]}
    (out/"diagnostic.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    (out/"per-format-facts-diagnostic-only.json").write_text(json.dumps(facts,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"verifiedOriginalObservations":len(receipts),"differences":len(differences),
        "status":report["status"],"details":differences},ensure_ascii=True))
    print("Diagnostic complete. Original qualification is still failed; no reduction metrics or codec changes.")

if __name__=="__main__":
    main()
