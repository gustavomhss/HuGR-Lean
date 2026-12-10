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
    "lookup":"SELECT title FROM events WHERE id=7",
    "range-sort":"SELECT id,title FROM events WHERE starts BETWEEN 15 AND 80 ORDER BY starts,id LIMIT 25",
    "expression-index":"""SELECT id,title,price FROM events
WHERE lower(title) BETWEEN 'event-10' AND 'event-60' AND price>50 ORDER BY lower(title),id""",
    "session-join":"""SELECT v.region,e.kind,COUNT(t.id) AS sold,
SUM(CASE WHEN t.status='used' THEN 1 ELSE 0 END) AS attended,AVG(e.price)
FROM venues v JOIN events e ON e.venue_id=v.id
LEFT JOIN tickets t ON t.event_id=e.id
WHERE e.starts>=20 GROUP BY v.region,e.kind HAVING COUNT(t.id)>2
ORDER BY attended DESC,v.region,e.kind""",
    "payment-exists":"""SELECT e.id,e.title,
(SELECT SUM(p.amount) FROM tickets t JOIN payments p ON p.ticket_id=t.id
 WHERE t.event_id=e.id AND p.state='settled') AS settled
FROM events e WHERE EXISTS(SELECT 1 FROM tickets t
 WHERE t.event_id=e.id AND t.status='used')
AND NOT EXISTS(SELECT 1 FROM tickets t JOIN payments p ON p.ticket_id=t.id
 WHERE t.event_id=e.id AND p.state='refunded') ORDER BY settled DESC,e.id""",
    "window-balance":"""WITH daily AS (
SELECT e.venue_id,t.day,SUM(p.amount) AS net
FROM events e JOIN tickets t ON t.event_id=e.id
JOIN payments p ON p.ticket_id=t.id GROUP BY e.venue_id,t.day
) SELECT venue_id,day,net,
SUM(net) OVER(PARTITION BY venue_id ORDER BY day ROWS BETWEEN 3 PRECEDING AND CURRENT ROW),
NTILE(4) OVER(PARTITION BY venue_id ORDER BY net DESC,day)
FROM daily ORDER BY venue_id,day""",
    "recursive-calendar":"""WITH RECURSIVE dates(day) AS (
SELECT 1 UNION ALL SELECT day+1 FROM dates WHERE day<30
), totals AS MATERIALIZED (
SELECT day,COUNT(*) AS sold FROM tickets GROUP BY day
) SELECT dates.day,COALESCE(totals.sold,0),
SUM(COALESCE(totals.sold,0)) OVER(ORDER BY dates.day)
FROM dates LEFT JOIN totals ON totals.day=dates.day ORDER BY dates.day""",
    "compound-report":"""SELECT venue_id,kind,SUM(price) AS total FROM events
WHERE starts<40 GROUP BY venue_id,kind
UNION ALL SELECT venue_id,kind,SUM(price) FROM events WHERE starts>=40 AND starts<80 GROUP BY venue_id,kind
UNION ALL SELECT venue_id,kind,SUM(price) FROM events WHERE starts>=80 GROUP BY venue_id,kind
ORDER BY total DESC,venue_id,kind""",
    "json-rows":"""WITH counts AS (
SELECT t.event_id,COUNT(*) AS n,SUM(CASE WHEN t.status='used' THEN 1 ELSE 0 END) AS used
FROM tickets t GROUP BY t.event_id
), reports AS (
SELECT e.venue_id,json_group_array(json_object('event',e.title,'sold',c.n,'used',c.used)) AS info
FROM events e JOIN counts c ON c.event_id=e.id GROUP BY e.venue_id
) SELECT reports.venue_id,json_extract(j.value,'$.event'),
json_extract(j.value,'$.sold'), 'São Paulo, "VIP"'
FROM reports,json_each(reports.info) j WHERE json_extract(j.value,'$.used')>0
ORDER BY reports.venue_id,2""",
    "invalid-column":"SELECT absent_fixture_value FROM events"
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
    return b"""CREATE TABLE venues(id INTEGER PRIMARY KEY,region TEXT NOT NULL);
CREATE TABLE events(id INTEGER PRIMARY KEY,venue_id INTEGER NOT NULL,title TEXT NOT NULL,kind TEXT NOT NULL,starts INTEGER NOT NULL,price INTEGER NOT NULL);
CREATE TABLE tickets(id INTEGER PRIMARY KEY,event_id INTEGER NOT NULL,day INTEGER NOT NULL,status TEXT NOT NULL);
CREATE TABLE payments(id INTEGER PRIMARY KEY,ticket_id INTEGER NOT NULL,amount INTEGER NOT NULL,state TEXT NOT NULL);
CREATE INDEX events_start ON events(starts,id);
CREATE INDEX events_venue ON events(venue_id,kind);
CREATE INDEX events_title_fold ON events(lower(title));
CREATE INDEX tickets_event ON tickets(event_id,status,day);
CREATE INDEX payments_ticket ON payments(ticket_id,state);
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<19)
INSERT INTO venues SELECT i,'region-'||(i%5) FROM n;
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<197)
INSERT INTO events SELECT i,1+(i*3)%19,'Event-'||i,CASE i%4 WHEN 0 THEN 'music' WHEN 1 THEN 'talk' WHEN 2 THEN 'theatre' ELSE 'workshop' END,(i*7)%101,25+(i*17)%700 FROM n;
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<2400)
INSERT INTO tickets SELECT i,1+(i*11)%197,(i*13)%61,CASE i%5 WHEN 0 THEN 'cancelled' WHEN 1 THEN 'reserved' ELSE 'used' END FROM n;
WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<2200)
INSERT INTO payments SELECT i,1+(i*17)%2400,35+(i*23)%1000,CASE i%7 WHEN 0 THEN 'refunded' WHEN 1 THEN 'pending' ELSE 'settled' END FROM n;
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
    with tempfile.TemporaryDirectory(prefix="lean-sql-counter-holdout-") as tmp:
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
    write_json(out/"captures.json",{"schema":"hugr-lean/dominance/w05-sqlite-counter-holdout-captures/1",
        "candidate":os.environ.get("GITHUB_SHA"),"identity":identity,"cases":results,"failures":failures})
    print(json.dumps({"observations":len(results),"failures":failures,"identity":identity},ensure_ascii=False))
    return int(bool(failures) or len(results)!=20 or len(oracles)!=9)

if __name__=="__main__":
    raise SystemExit(main())
