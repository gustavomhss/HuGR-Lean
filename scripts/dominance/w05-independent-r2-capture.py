#!/usr/bin/env python3
"""Real read-only CLI captures of synthetic local inventory query results."""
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

COLUMNS = ["meter_id","sector","condition","currency","tariff","reading","charge_minor",
           "remark","serial","reference","service_day","active","document","endpoint","unit","cycle"]
NUMERIC = {"meter_id","reading","charge_minor","serial","active","cycle"}
SCENARIOS = {"batches":320,"mixed-links":231,"independent":144,"tiny":3,"empty":0,
             "over-row-limit":513,"invalid-column":0}
ELIGIBLE = {"batches","mixed-links","independent"}
ALIASES = {"sector":"sector name","charge_minor":"charge, minor","remark":"observação de leitura",
           "document":'document "ref"',"condition":"service status"}
PINS = {"sqlite3":"09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573",
        "duckdb":"0edfa6da2e39bb26610ec1d1932b66f13dbff9752d0f2af355b0b80379c844c0"}
NULL = "__NULL__"

def digest(b):
    return hashlib.sha256(b).hexdigest()

def write_json(p,v):
    p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

def columns(scenario):
    if scenario=="batches": return COLUMNS
    if scenario=="mixed-links":
        return ["document","sector","meter_id","reference","serial","remark","charge_minor",
                "tariff","condition","endpoint","service_day","cycle"]
    return ["document","serial","reference","charge_minor","remark","meter_id","endpoint"]

def alias(c):
    return ALIASES.get(c,c)

def identifier(c):
    return '"'+c.replace('"','""')+'"'

def independent_value(scenario,i,field):
    return digest(("W05-R2-new-metering/v1/"+scenario+"/"+field+"/"+str(i)).encode("utf-8"))

def rows(scenario,count,offset):
    result=[]
    for i in range(count):
        h=independent_value(scenario,i,"document")
        serial_hash=independent_value(scenario,i,"serial")
        charge_hash=independent_value(scenario,i,"charge")
        rank_hash=independent_value(scenario,i,"rank")
        q=int(serial_hash[:14],16)
        charge=int(charge_hash[:13],16)
        grouped=scenario=="batches"
        mixed=scenario=="mixed-links"
        dense=scenario=="independent"
        group=i//40 if grouped else int(rank_hash[:8],16)%23
        note=[None,"",'recheck "meter", please',"Curitiba 雪","record A\nrecord B","phase 1\r\nphase 2"][i%6]
        if dense:
            note=independent_value(scenario,i,"remark")
        elif mixed and i%5==0:
            note="reading/"+h[12:42]+"/"+str(i%17)
        reference=("ref/"+independent_value(scenario,i,"reference")) if dense else (
            "source/"+h+"/"+str(i%9) if mixed and i%4!=0 else
            "route/"+independent_value(scenario,i,"reference")[:25] if mixed else "metering/batch/"+str(group))
        endpoint=("endpoint/"+independent_value(scenario,i,"endpoint")) if dense else (
            "station/"+h[8:40] if mixed and i%3!=0 else "station/"+str(group))
        document=h if dense or mixed else "statement/2026/quarter-2/"+str(group)
        sign=-1 if i%3==0 else 1
        meter=(offset+3*i if not dense else int(independent_value(scenario,i,"meter")[:14],16)+offset)
        serial=sign*(9007199254743001+q) if dense or mixed else 9007199254743001+(i%40)*17+group*1000
        result.append(dict(zip(COLUMNS,[
            meter,["zona leste","海岸","Porto","recife central","Oulu","Δ depot","Maputo","Oslo"][group%8],
            ["open","verified","review","adjusted","settled"][group%5],
            ["BRL","EUR","JPY","USD"][group%4],"RATE-CLASS-"+str(61+group),
            (q%201)-70 if mixed or dense else 18+group*2,
            sign*charge if dense else charge%900000 if mixed else 2000+group*85,
            note,serial,reference,"2026-04-"+str(1+group).zfill(2),
            0 if group%4==0 else 1,document,endpoint,
            ["kWh","litre","units"][group%3],q%81 if mixed or dense else 40+group
        ])))
    # Use actual declared order; never assume sequential row IDs.
    if scenario=="batches":
        result.sort(key=lambda r:(r["sector"],-r["meter_id"]))
    else:
        result.sort(key=lambda r:digest(("W05-R2-rank/"+scenario+"/"+str(r["meter_id"])).encode()))
    assert len({r["meter_id"] for r in result})==len(result)
    return result

def sql_value(v):
    if v is None:
        return "NULL"
    if isinstance(v, int):
        return str(v)
    assert isinstance(v, str)
    return "'" + v.replace("'", "''") + "'"

def setup_value(v, engine):
    # CLI input is line-oriented; emit control characters as SQL scalar
    # expressions so the database contains the exact fixture value.
    if not isinstance(v, str) or ("\r" not in v and "\n" not in v):
        return sql_value(v)
    function = "char" if engine == "sqlite3" else "chr"
    parts = []
    from re import split
    for part in split(r"([\r\n])", v):
        parts.append(function + "(" + str(ord(part)) + ")" if part in ("\r","\n") else sql_value(part))
    return "(" + " || ".join(parts) + ")"

def setup_sql(truth, engine):
    cols = ", ".join(c + (" BIGINT" if c in NUMERIC else " TEXT") for c in COLUMNS)
    out = ["CREATE TABLE inventory (cohort TEXT NOT NULL, ordinal BIGINT NOT NULL, " + cols + ");"]
    for scenario, values in truth.items():
        for ordinal,row in enumerate(values):
            out.append("INSERT INTO inventory VALUES (" + ",".join(
                [sql_value(scenario),str(ordinal)] + [setup_value(row[c],engine) for c in COLUMNS]) + ");")
    return "\n".join(out) + "\n"

def verify(raw, fmt, expected, projected):
    names=[alias(c) for c in projected]
    wanted_rows=[{alias(c):r[c] for c in projected} for r in expected]
    text = raw.decode("utf-8", errors="strict")
    if fmt == "json":
        if not expected and not text.strip():
            return {"rows": 0, "columns": [], "emptyOutput": True}
        parsed = json.loads(text, object_pairs_hook=unique_object)
        assert isinstance(parsed, list)
        assert len(parsed) == len(expected)
        for row, wanted in zip(parsed, wanted_rows):
            assert list(row) == names
            assert row == wanted, (row, wanted)
            assert all(type(row[alias(c)]) is int for c in projected if c in NUMERIC)
    else:
        parsed = list(csv.reader(io.StringIO(text, newline=""), strict=True))
        if not expected and not parsed:
            return {"rows": 0, "columns": [], "emptyOutput": True}
        assert parsed and parsed[0] == names
        assert len(parsed) == len(expected) + 1
        for row, wanted in zip(parsed[1:], expected):
            assert row == [NULL if wanted[c] is None else str(wanted[c]) for c in projected], (row, wanted)
    return {"rows": len(expected), "columns": names, "emptyOutput": False}

def unique_object(pairs):
    result = {}
    for k, v in pairs:
        assert k not in result
        result[k] = v
    return result

def run(binary, argv, env, cwd, stdin=None):
    start = time.monotonic_ns()
    result = subprocess.run([str(binary), *argv], cwd=cwd, env=env, input=stdin,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90, check=False)
    return result, (time.monotonic_ns()-start)/1e6

def main():
    out, duck = [Path(x).resolve() for x in sys.argv[1:]]
    out.mkdir(parents=True, exist_ok=True)
    sqlite = shutil.which("sqlite3")
    assert sqlite, "runner sqlite3 CLI missing"
    engines = {"sqlite3": Path(sqlite).resolve(), "duckdb": duck}
    truth = {s: rows(s, n, (i+1)*100000) for i,(s,n) in enumerate(SCENARIOS.items()) if s != "invalid-column"}
    write_json(out/"truth.json", truth)
    captures, recipes, failures = [], [], []
    for engine, binary in engines.items():
        assert digest(binary.read_bytes())==PINS[engine], (engine,"binary drift",digest(binary.read_bytes()))
        with tempfile.TemporaryDirectory(prefix="lean-local-r2-") as tmp:
            root = Path(tmp)
            home = root/"home"
            home.mkdir()
            env = {"HOME":str(home), "PATH":os.environ.get("PATH","/usr/bin:/bin"),
                   "LANG":"C.UTF-8","LC_ALL":"C.UTF-8","TZ":"UTC"}
            db = root/"inventory.db"
            version, _ = run(binary, ["-version"], env, root, b"")
            assert version.returncode == 0, version.stderr
            identity = version.stdout.decode("utf-8").strip()
            if engine == "duckdb":
                assert identity.startswith("v1.3.2") or identity.startswith("1.3.2"), identity
            setup, setup_ms = run(binary, ["-batch","-init","/dev/null",str(db)],env,root,setup_sql(truth,engine).encode("utf-8"))
            if setup.returncode or setup.stderr:
                (out/(engine+"-setup.stdout")).write_bytes(setup.stdout)
                (out/(engine+"-setup.stderr")).write_bytes(setup.stderr)
                raise RuntimeError(f"{engine} setup failed: {setup.returncode} {setup.stderr[:400]!r}")
            db_sha = digest(db.read_bytes())
            recipes.append({"engine":engine,"version":identity,"binarySha":digest(binary.read_bytes()),
                            "databaseSha":db_sha,"setupMs":setup_ms})
            for fmt in ("json","csv"):
                for scenario in SCENARIOS:
                    ident = engine+"-"+fmt+"-"+scenario
                    eligible = scenario in ELIGIBLE
                    projected=columns(scenario)
                    query = ("SELECT missing_fixture_column FROM inventory;" if scenario=="invalid-column" else
                             "SELECT "+", ".join(identifier(c)+" AS "+identifier(alias(c)) for c in projected)+" FROM inventory WHERE cohort = "+sql_value(scenario)+" ORDER BY ordinal;")
                    flags = ["-json"] if fmt=="json" else ["-csv","-header","-nullvalue",NULL]
                    argv = ["-batch","-readonly","-init","/dev/null",*flags,str(db),query]
                    try:
                        result, ms = run(binary,argv,env,root,b"")
                        stdout, stderr = ident+".stdout", ident+".stderr"
                        (out/stdout).write_bytes(result.stdout); (out/stderr).write_bytes(result.stderr)
                        receipt = {"id":ident,"engine":engine,"format":fmt,"scenario":scenario,"eligible":eligible,
                                   "argv":[engine,*argv[:-2],"inventory.db",query],"invocations":1,"exit":result.returncode,
                                   "stdout":stdout,"stderr":stderr,"stdoutBytes":len(result.stdout),"stderrBytes":len(result.stderr),
                                   "stdoutSha":digest(result.stdout),"stderrSha":digest(result.stderr),"elapsedMs":ms}
                        captures.append(receipt)
                        assert digest(db.read_bytes())==db_sha,"readonly query mutated database"
                        if scenario=="invalid-column":
                            assert result.returncode>0 and result.stderr
                            receipt["state"]="NATIVE_CONTROL"
                        else:
                            assert result.returncode==0 and not result.stderr,(result.returncode,result.stderr[:500])
                            receipt["oracle"]=verify(result.stdout,fmt,truth[scenario],projected)
                            receipt["state"]="CAPTURED"
                    except Exception as e:
                        failures.append({"id":ident,"error":repr(e)})
    write_json(out/"captures.json",{"schema":"hugr-lean/dominance/w05-sql-r2-holdout-captures/1",
        "candidate":os.environ.get("GITHUB_SHA"),"scope":"independent controlled local metering rows",
        "cases":captures,"recipes":recipes,"failures":failures})
    print(json.dumps({"captures":len(captures),"failures":failures,"recipes":recipes},ensure_ascii=False))
    return int(bool(failures) or len(captures)!=28)

if __name__=="__main__":
    raise SystemExit(main())
