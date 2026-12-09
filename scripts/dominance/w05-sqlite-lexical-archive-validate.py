#!/usr/bin/env python3
"""Revalidate archived observations; only one proven process-local pointer may differ."""
import hashlib
import json
from pathlib import Path
import re
import sys

PIN="3e82d54ca5e89d71e5f23e72143820f4db81f138"
FAILURE=[{"id":"bytecode-csv-json-rows","error":"AssertionError('JSON/CSV plan facts differ')"}]
COLUMNS=["addr","opcode","p1","p2","p3","p4","p5","comment"]
COHORTS=["lookup","range-sort","expression-index","session-join","payment-exists","window-balance","recursive-calendar","compound-report","json-rows"]
POINTER=re.compile(r"vtab:[0-9A-F]{1,16}\Z")

def sha(b):
    return hashlib.sha256(b).hexdigest()

def digest(rows):
    return sha(json.dumps(rows,ensure_ascii=False,separators=(",",":")).encode("utf-8"))

def compare(facts):
    expected={"bytecode-"+fmt+"-"+cohort for fmt in ("json","csv") for cohort in COHORTS}
    assert set(facts)==expected
    mismatches=[]
    for cohort in COHORTS:
        j,c=facts["bytecode-json-"+cohort],facts["bytecode-csv-"+cohort]
        assert len(j)==len(c)
        for i,(jr,cr) in enumerate(zip(j,c)):
            assert len(jr)==len(cr)==len(COLUMNS)
            assert jr[0]==cr[0]==str(i)
            for col,(x,y) in enumerate(zip(jr,cr)):
                if x==y:
                    continue
                # Narrow, archive-specific exception: not a general pointer
                # normalizer. Neither value is modified or omitted.
                assert cohort=="json-rows" and i==94 and col==5
                assert jr[1]==cr[1]=="VOpen"
                assert isinstance(x,str) and isinstance(y,str)
                assert POINTER.fullmatch(x) and POINTER.fullmatch(y)
                assert int(x[5:],16)!=0 and int(y[5:],16)!=0
                mismatches.append({"cohort":cohort,"row":i,"column":"p4",
                    "opcode":"VOpen","reason":"process-local sqlite3_vtab pointer",
                    "json":x,"csv":y})
    assert len(mismatches)==1
    return mismatches

def main():
    cap=Path(sys.argv[1]).resolve()
    diagnostic=Path(sys.argv[2]).resolve()
    out=Path(sys.argv[3]).resolve()
    out.mkdir(parents=True,exist_ok=True)
    raw_manifest=(cap/"captures.json").read_bytes()
    m=json.loads(raw_manifest)
    d=json.loads((diagnostic/"diagnostic.json").read_bytes())
    facts=json.loads((diagnostic/"per-format-facts-diagnostic-only.json").read_bytes())
    assert m["candidate"]==d["sourceCandidate"]==PIN
    assert m["failures"]==d["originalFailure"]==FAILURE
    assert d["sourceRun"]==48342232275
    assert d["status"]=="CROSS_FORMAT_PARITY_FAILED"
    assert len(m["cases"])==len(d["receipts"])==20
    mismatches=compare(facts)
    observed=d["differences"]
    assert len(observed)==1
    v=mismatches[0]
    assert {k:observed[0][k] for k in ("cohort","row","column","json","csv")}=={k:v[k] for k in ("cohort","row","column","json","csv")}
    assert observed[0]["opcodeJSON"]==observed[0]["opcodeCSV"]==v["opcode"]
    controls=[]
    # Mutation controls demonstrate that stable cells, other opcodes, malformed
    # pointer values, missing mismatch and additional mismatches remain rejected.
    import copy
    def reject(name,mutate):
        bad=copy.deepcopy(facts)
        mutate(bad)
        try:
            compare(bad)
        except AssertionError:
            controls.append(name)
            return
        raise AssertionError("mutation accepted: "+name)
    reject("stable operand change",lambda f:f["bytecode-csv-json-rows"][94].__setitem__(2,"999999"))
    reject("other opcode",lambda f:f["bytecode-csv-json-rows"][94].__setitem__(1,"OpenRead"))
    reject("malformed pointer",lambda f:f["bytecode-csv-json-rows"][94].__setitem__(5,"vtab:INVALID"))
    reject("zero pointer",lambda f:f["bytecode-csv-json-rows"][94].__setitem__(5,"vtab:0"))
    reject("missing mismatch",lambda f:f["bytecode-csv-json-rows"][94].__setitem__(5,f["bytecode-json-json-rows"][94][5]))
    reject("additional mismatch",lambda f:f["bytecode-csv-range-sort"][0].__setitem__(5,"vtab:ABCD"))
    receipts=[]
    for r in m["cases"]:
        ident=r["id"]
        ds=[x for x in d["receipts"] if x["id"]==ident]
        assert len(ds)==1
        dr=ds[0]
        assert dr["stdoutSha"]==r["stdoutSha"] and dr["stderrSha"]==r["stderrSha"]
        raw=(cap/r["stdout"]).read_bytes()
        err=(cap/r["stderr"]).read_bytes()
        assert sha(raw)==r["stdoutSha"] and sha(err)==r["stderrSha"]
        assert len(raw)==r["stdoutBytes"] and len(err)==r["stderrBytes"]
        if r["cohort"]=="invalid-column":
            assert dr["state"]=="NATIVE_CONTROL" and r["exit"]>0 and err and not raw
            receipts.append({"id":ident,"state":"NATIVE_CONTROL","stdoutSha":sha(raw),"stderrSha":sha(err)})
            continue
        rows=facts[ident]
        assert r["exit"]==0 and not err
        assert dr["state"]=="PARSED_DIAGNOSTIC" and len(rows)==dr["rows"]
        assert digest(rows)==dr["oracleSha"]
        if ident!="bytecode-csv-json-rows":
            assert r["state"]=="CAPTURED" and r["rows"]==len(rows) and r["oracleSha"]==digest(rows)
        else:
            assert "state" not in r and "oracleSha" not in r
        receipts.append({"id":ident,"state":"VALIDATED_NATIVE","rows":len(rows),"columns":COLUMNS,
            "oracleSha":digest(rows),"stdoutSha":sha(raw),"stderrSha":sha(err)})
    result={"schema":"hugr-lean/dominance/w05-sqlite-lexical-archived-validation/1",
        "sourceCandidate":PIN,"sourceRun":48342232275,"originalManifestSha":sha(raw_manifest),
        "originalFailure":FAILURE,"disposition":"VALIDATED_WITH_ONE_PROCESS_LOCAL_POINTER_DIFFERENCE",
        "mismatches":mismatches,"controls":controls,"receipts":receipts,"facts":facts}
    (out/"validation.json").write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"observations":len(receipts),"stableCells":"exact","processLocalPointerDifferences":len(mismatches),
        "controls":controls,"originalFailureRetained":True,"rawSourceUnchanged":True}))

if __name__=="__main__":
    main()
