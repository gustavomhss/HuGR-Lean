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
    "lookup":"SELECT title FROM books WHERE id=11",
    "range":"SELECT id,title FROM books WHERE year BETWEEN 1990 AND 2005 ORDER BY year,id LIMIT 20",
    "loan-join":"""SELECT m.name,b.title,l.borrowed,l.returned
FROM loans l JOIN books b ON b.id=l.book_id JOIN members m ON m.id=l.member_id
WHERE l.returned IS NULL AND m.active=1 ORDER BY l.borrowed,l.id""",
    "rollup":"""SELECT b.genre,m.region,COUNT(*) AS n,COUNT(DISTINCT l.member_id) AS members,
SUM(CASE WHEN l.returned IS NULL THEN 1 ELSE 0 END) AS outstanding
FROM loans l JOIN books b ON b.id=l.book_id JOIN members m ON m.id=l.member_id
GROUP BY b.genre,m.region HAVING n>3 ORDER BY outstanding DESC,b.genre,m.region""",
    "membership":"""SELECT b.id,b.title FROM books b
WHERE b.id IN (SELECT book_id FROM loans WHERE borrowed>=70 AND returned IS NULL)
AND b.id NOT IN (SELECT book_id FROM loans WHERE returned<20) ORDER BY b.title,b.id""",
    "window-history":"""SELECT l.member_id,l.id,l.borrowed,
FIRST_VALUE(l.borrowed) OVER w AS first_loan,
LEAD(l.borrowed,1,0) OVER w AS next_loan,
COUNT(*) OVER (PARTITION BY l.member_id,l.book_id) AS repeats
FROM loans l WINDOW w AS (PARTITION BY l.member_id ORDER BY l.borrowed,l.id)
ORDER BY l.member_id,l.borrowed,l.id""",
    "recursive-catalog":"""WITH RECURSIVE chain(id,depth) AS (
SELECT id,0 FROM shelves WHERE parent_id IS NULL
UNION ALL SELECT s.id,c.depth+1 FROM shelves s JOIN chain c ON s.parent_id=c.id WHERE c.depth<5
) SELECT chain.id,chain.depth,COUNT(b.id) FROM chain
LEFT JOIN books b ON b.shelf_id=chain.id GROUP BY chain.id,chain.depth ORDER BY chain.depth,chain.id""",
    "set-difference":"""SELECT book_id,member_id FROM loans WHERE borrowed<35
UNION SELECT book_id,member_id FROM loans WHERE returned IS NULL
EXCEPT SELECT book_id,member_id FROM loans WHERE returned>=90 ORDER BY book_id,member_id""",
    "json-aggregate":"""WITH counts AS (
SELECT book_id,COUNT(*) AS n,MAX(borrowed) AS latest FROM loans GROUP BY book_id
) SELECT b.genre,json_group_array(json_object('title',b.title,'loans',c.n,'latest',c.latest))
FROM books b JOIN counts c ON c.book_id=b.id GROUP BY b.genre ORDER BY b.genre""",
    "invalid-column":"SELECT missing_fixture_field FROM books"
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
    return b"""CREATE TABLE shelves(id INTEGER PRIMARY KEY,parent_id INTEGER);
CREATE TABLE books(id INTEGER PRIMARY KEY,title TEXT NOT NULL,genre TEXT NOT NULL,year INTEGER NOT NULL,shelf_id INTEGER NOT NULL);
CREATE TABLE members(id INTEGER PRIMARY KEY,name TEXT NOT NULL,region TEXT NOT NULL,active INTEGER NOT NULL);
CREATE TABLE loans(id INTEGER PRIMARY KEY,book_id INTEGER NOT NULL,member_id INTEGER NOT NULL,
 borrowed INTEGER NOT NULL,returned INTEGER);
CREATE INDEX shelves_parent ON shelves(parent_id);
CREATE INDEX books_year ON books(year,id);
CREATE INDEX books_shelf ON books(shelf_id);
CREATE INDEX loans_book ON loans(book_id,borrowed,returned);
CREATE INDEX loans_member ON loans(member_id,borrowed,id);
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<31)
INSERT INTO shelves SELECT i,CASE WHEN i=1 THEN NULL ELSE i/2 END FROM n;
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<153)
INSERT INTO books SELECT i,'volume-'||i,'genre-'||(i%7),1970+(i*13)%56,1+i%31 FROM n;
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<73)
INSERT INTO members SELECT i,'reader-'||i,'region-'||(i%6),i%9!=0 FROM n;
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<1800)
INSERT INTO loans SELECT i,1+(i*7)%153,1+(i*17)%73,(i*11)%101,
CASE WHEN i%5=0 THEN NULL ELSE (i*11)%101+1+i%18 END FROM n;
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
    with tempfile.TemporaryDirectory(prefix="lean-sql-b3-holdout-") as tmp:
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
        for kind,prefix in (("bytecode","EXPLAIN "),):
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
    write_json(out/"captures.json",{"schema":"hugr-lean/dominance/w05-sqlite-b3-holdout-captures/1",
        "candidate":os.environ.get("GITHUB_SHA"),"identity":identity,"cases":results,"failures":failures})
    print(json.dumps({"observations":len(results),"failures":failures,"identity":identity},ensure_ascii=False))
    return int(bool(failures) or len(results)!=20 or len(oracles)!=9)

if __name__=="__main__":
    raise SystemExit(main())
