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
    "lookup":"SELECT name FROM customers WHERE id=17",
    "join-report":"""SELECT c.region, p.category, COUNT(*), SUM(o.amount)
FROM orders o JOIN customers c ON c.id=o.customer_id JOIN products p ON p.id=o.product_id
WHERE o.day >= 40 AND o.status='paid' GROUP BY c.region,p.category ORDER BY SUM(o.amount) DESC""",
    "window-report":"""SELECT c.region,o.id,o.amount,
SUM(o.amount) OVER(PARTITION BY c.region ORDER BY o.day,o.id ROWS BETWEEN 4 PRECEDING AND CURRENT ROW),
ROW_NUMBER() OVER(PARTITION BY c.region ORDER BY o.amount DESC,o.id)
FROM orders o JOIN customers c ON c.id=o.customer_id WHERE o.day>20 ORDER BY c.region,o.id""",
    "recursive-report":"""WITH RECURSIVE periods(day) AS (
SELECT 1 UNION ALL SELECT day+1 FROM periods WHERE day<12
) SELECT periods.day,COUNT(o.id),COALESCE(SUM(o.amount),0)
FROM periods LEFT JOIN orders o ON o.day=periods.day GROUP BY periods.day ORDER BY periods.day""",
    "union-report":" UNION ALL ".join(
        "SELECT "+str(i)+" AS bucket, customer_id, SUM(amount) AS total FROM orders WHERE day BETWEEN "+
        str(i*10)+" AND "+str(i*10+9)+" GROUP BY customer_id" for i in range(6)
    )+" ORDER BY bucket,customer_id",
    "correlated-report":"""SELECT c.id,c.name,
(SELECT SUM(o.amount) FROM orders o WHERE o.customer_id=c.id AND o.status='paid') AS paid,
(SELECT COUNT(DISTINCT o.product_id) FROM orders o WHERE o.customer_id=c.id) AS products
FROM customers c WHERE EXISTS(SELECT 1 FROM orders o WHERE o.customer_id=c.id AND o.day>=80)
ORDER BY paid DESC,c.id""",
    "distinct-report":"""WITH totals AS MATERIALIZED (
SELECT customer_id,product_id,SUM(amount) AS total FROM orders GROUP BY customer_id,product_id
) SELECT DISTINCT c.region,p.category FROM totals t JOIN customers c ON c.id=t.customer_id
JOIN products p ON p.id=t.product_id WHERE t.total>100 ORDER BY c.region,p.category""",
    "invalid-column":"SELECT missing_fixture_column FROM orders"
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
    return b"""CREATE TABLE customers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, region TEXT NOT NULL);
CREATE TABLE products(id INTEGER PRIMARY KEY, category TEXT NOT NULL);
CREATE TABLE orders(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, product_id INTEGER NOT NULL,
 day INTEGER NOT NULL, amount INTEGER NOT NULL, status TEXT NOT NULL);
CREATE INDEX orders_customer ON orders(customer_id,status);
CREATE INDEX orders_day ON orders(day);
CREATE INDEX orders_product ON orders(product_id);
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<48)
INSERT INTO customers SELECT i,'customer-'||i,'region-'||(i%6) FROM n;
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<24)
INSERT INTO products SELECT i,'category-'||(i%5) FROM n;
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<1200)
INSERT INTO orders SELECT i,1+(i%48),1+(i%24),i%100,13*i%15000,
CASE i%3 WHEN 0 THEN 'paid' WHEN 1 THEN 'open' ELSE 'review' END FROM n;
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
    with tempfile.TemporaryDirectory(prefix="lean-sql-plan-") as tmp:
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
    write_json(out/"captures.json",{"schema":"hugr-lean/dominance/w05-sqlite-plans-captures/1",
        "candidate":os.environ.get("GITHUB_SHA"),"identity":identity,"cases":results,"failures":failures})
    print(json.dumps({"observations":len(results),"failures":failures,"identity":identity},ensure_ascii=False))
    return int(bool(failures) or len(results)!=32 or len(oracles)!=14)

if __name__=="__main__":
    raise SystemExit(main())
