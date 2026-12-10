#!/usr/bin/env python3
"""W05 isolated SQLite plan observations: local disposable DB, literal read-only CLI."""
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

PIN="09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573"
NULL="__NULL__"
COLUMNS={
    "bytecode":["addr","opcode","p1","p2","p3","p4","p5","comment"],
    "tree":["id","parent","notused","detail"]
}
QUERIES={
    "lookup":"SELECT label FROM sites WHERE id=7",
    "index-or":"""SELECT s.label, r.id, r.value FROM readings r
JOIN sites s ON s.id=r.site_id WHERE (r.site_id=4 AND r.tick BETWEEN 30 AND 90)
OR (r.value>900 AND r.kind='peak') ORDER BY r.tick,r.id""",
    "anti-join":"""SELECT s.id,s.label, COUNT(DISTINCT r.kind), AVG(r.value)
FROM sites s LEFT JOIN readings r ON r.site_id=s.id AND r.tick>=50
WHERE NOT EXISTS(SELECT 1 FROM maintenance m WHERE m.site_id=s.id AND m.closed=0)
GROUP BY s.id,s.label HAVING COUNT(r.id)>1 ORDER BY AVG(r.value) DESC,s.id""",
    "rank-analytics":"""WITH ranked AS (
SELECT r.*, DENSE_RANK() OVER(PARTITION BY site_id,kind ORDER BY value DESC) AS rank,
LAG(value,2,0) OVER(PARTITION BY site_id ORDER BY tick,id) AS previous FROM readings r
) SELECT s.label, ranked.kind, ranked.value, ranked.previous FROM ranked
JOIN sites s ON s.id=ranked.site_id WHERE rank<=3 ORDER BY s.label,ranked.kind,ranked.value DESC""",
    "compound-set":"""SELECT site_id,kind FROM readings WHERE tick<20
INTERSECT SELECT site_id,kind FROM readings WHERE value>500
EXCEPT SELECT site_id,kind FROM maintenance WHERE closed=0 ORDER BY site_id,kind""",
    "cte-pivot":"""WITH metrics AS MATERIALIZED (
SELECT site_id, COUNT(*) FILTER(WHERE kind='peak') AS peaks,
SUM(CASE WHEN kind='base' THEN value ELSE 0 END) AS baseline,
MIN(value) AS low,MAX(value) AS high FROM readings GROUP BY site_id
), notes AS (SELECT site_id,COUNT(*) AS n FROM maintenance GROUP BY site_id)
SELECT s.label, metrics.*,COALESCE(notes.n,0) FROM sites s
JOIN metrics ON metrics.site_id=s.id LEFT JOIN notes ON notes.site_id=s.id
WHERE high-low>50 ORDER BY peaks DESC, baseline DESC,s.id""",
    "case-subqueries":"""SELECT s.id,s.label,
CASE WHEN EXISTS(SELECT 1 FROM maintenance m WHERE m.site_id=s.id AND m.closed=0)
THEN 'pending' ELSE 'ready' END AS state,
(SELECT r.value FROM readings r WHERE r.site_id=s.id ORDER BY tick DESC,id DESC LIMIT 1) AS latest,
(SELECT COUNT(*) FROM readings r WHERE r.site_id=s.id AND r.kind='peak') AS peaks
FROM sites s ORDER BY state, latest DESC,s.id LIMIT 30""",
    "invalid-column":"SELECT absent_fixture_column FROM readings"
}
ELIGIBLE=set(QUERIES)-{"lookup","invalid-column"}

def sha(b):
    return hashlib.sha256(b).hexdigest()

def write_json(p,v):
    p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

def unique_object(pairs):
    result={}
    for k,v in pairs:
        assert k not in result
        result[k]=v
    return result

def run(binary,argv,env,cwd,stdin=None):
    start=time.monotonic_ns()
    r=subprocess.run([str(binary),*argv],cwd=cwd,env=env,input=stdin,
        stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=90,check=False)
    return r,(time.monotonic_ns()-start)/1e6

def setup():
    return b"""CREATE TABLE sites(id INTEGER PRIMARY KEY,label TEXT NOT NULL,region TEXT NOT NULL);
CREATE TABLE readings(id INTEGER PRIMARY KEY,site_id INTEGER NOT NULL,tick INTEGER NOT NULL,
 kind TEXT NOT NULL,value INTEGER NOT NULL);
CREATE TABLE maintenance(id INTEGER PRIMARY KEY,site_id INTEGER NOT NULL,kind TEXT NOT NULL,closed INTEGER NOT NULL);
CREATE INDEX readings_site_tick ON readings(site_id,tick,id);
CREATE INDEX readings_kind_value ON readings(kind,value);
CREATE INDEX maintenance_site_closed ON maintenance(site_id,closed);
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<37)
INSERT INTO sites SELECT i,'station-'||i,'region-'||(i%5) FROM n;
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<1600)
INSERT INTO readings SELECT i,1+(i%37),i%127,
CASE i%4 WHEN 0 THEN 'peak' WHEN 1 THEN 'base' WHEN 2 THEN 'idle' ELSE 'test' END, (i*29)%1103 FROM n;
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<93)
INSERT INTO maintenance SELECT i,1+(i%37),CASE i%2 WHEN 0 THEN 'base' ELSE 'peak' END,i%3!=0 FROM n;
ANALYZE;
"""

def parse(raw,fmt,kind):
    cols=COLUMNS[kind]
    s=raw.decode("utf-8",errors="strict")
    if fmt=="json":
        values=json.loads(s,object_pairs_hook=unique_object)
        assert isinstance(values,list) and values
        assert all(list(r)==cols for r in values), (kind,list(values[0]))
        rows=[[None if r[c] is None else str(r[c]) for c in cols] for r in values]
    else:
        data=list(csv.reader(io.StringIO(s,newline=""),strict=True))
        assert data and data[0]==cols,(kind,data[:1])
        assert all(len(r)==len(cols) for r in data[1:])
        rows=[[None if v==NULL else v for v in r] for r in data[1:]]
    assert rows
    if kind=="bytecode":
        assert [int(r[0]) for r in rows]==list(range(len(rows)))
        assert rows[0][1]=="Init"
        assert any(r[1]=="Halt" for r in rows)
        assert all(r[1] and all(r[i] is not None and str(int(r[i]))==r[i] for i in (0,2,3,4,6)) for r in rows)
    else:
        ids={int(r[0]) for r in rows}
        assert len(ids)==len(rows) and 0 not in ids
        parents={int(r[0]):int(r[1]) for r in rows}
        assert all(r[3] and int(r[2])>=0 for r in rows)
        for node in ids:
            seen=set()
            while node:
                assert node in parents and node not in seen
                seen.add(node)
                node=parents[node]
    return rows

def main():
    out=Path(sys.argv[1]).resolve()
    out.mkdir(parents=True,exist_ok=True)
    path=shutil.which("sqlite3")
    assert path
    binary=Path(path).resolve()
    assert sha(binary.read_bytes())==PIN,"SQLite binary drift"
    results,failures,oracles=[],[],{}
    with tempfile.TemporaryDirectory(prefix="lean-sql-holdout-") as tmp:
        root=Path(tmp)
        home=root/"home"
        home.mkdir()
        env={"HOME":str(home),"PATH":os.environ.get("PATH","/usr/bin:/bin"),
             "LANG":"C.UTF-8","LC_ALL":"C.UTF-8","TZ":"UTC"}
        db=root/"fixture.db"
        version,_=run(binary,["-version"],env,root,b"")
        assert version.returncode==0 and version.stdout.startswith(b"3.45.1")
        initial,setup_ms=run(binary,["-batch","-init","/dev/null",str(db)],env,root,setup())
        assert initial.returncode==0 and not initial.stderr,(initial.returncode,initial.stderr)
        db_sha=sha(db.read_bytes())
        for kind,prefix in (("bytecode","EXPLAIN "),("tree","EXPLAIN QUERY PLAN ")):
            for fmt in ("json","csv"):
                for cohort,query in QUERIES.items():
                    ident=kind+"-"+fmt+"-"+cohort
                    command=prefix+query+";"
                    flags=["-json"] if fmt=="json" else ["-csv","-header","-nullvalue",NULL]
                    argv=["-batch","-readonly","-init","/dev/null","-cmd",".explain off",*flags,str(db),command]
                    try:
                        r,ms=run(binary,argv,env,root,b"")
                        stdout,stderr=ident+".stdout",ident+".stderr"
                        (out/stdout).write_bytes(r.stdout)
                        (out/stderr).write_bytes(r.stderr)
                        receipt={"id":ident,"kind":kind,"format":fmt,"cohort":cohort,"eligible":cohort in ELIGIBLE,
                            "argv":["sqlite3",*argv[:-2],"fixture.db",command],"invocations":1,
                            "exit":r.returncode,"stdout":stdout,"stderr":stderr,
                            "stdoutBytes":len(r.stdout),"stderrBytes":len(r.stderr),
                            "stdoutSha":sha(r.stdout),"stderrSha":sha(r.stderr),"elapsedMs":ms}
                        results.append(receipt)
                        assert sha(db.read_bytes())==db_sha,"readonly plan mutated DB"
                        if cohort=="invalid-column":
                            assert r.returncode>0 and r.stderr and not r.stdout
                            receipt["state"]="NATIVE_CONTROL"
                        else:
                            assert r.returncode==0 and not r.stderr,(r.returncode,r.stderr[:300])
                            rows=parse(r.stdout,fmt,kind)
                            key=kind+"-"+cohort
                            if key in oracles:
                                assert oracles[key]==rows,"JSON/CSV plan facts differ"
                            else:
                                oracles[key]=rows
                            receipt.update(state="CAPTURED",rows=len(rows),
                                columns=COLUMNS[kind],oracleSha=sha(json.dumps(rows,ensure_ascii=False,separators=(",",":")).encode()))
                    except Exception as e:
                        failures.append({"id":ident,"error":repr(e)})
        identity={"version":version.stdout.decode().strip(),"binarySha":PIN,"databaseSha":db_sha,"setupMs":setup_ms}
    write_json(out/"oracle.json",oracles)
    write_json(out/"captures.json",{"schema":"hugr-lean/dominance/w05-sqlite-plans-holdout-captures/1",
        "candidate":os.environ.get("GITHUB_SHA"),"identity":identity,"cases":results,"failures":failures})
    print(json.dumps({"observations":len(results),"failures":failures,"identity":identity},ensure_ascii=False))
    return int(bool(failures) or len(results)!=32 or len(oracles)!=14)

if __name__=="__main__":
    raise SystemExit(main())
