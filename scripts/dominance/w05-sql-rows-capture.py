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

COLUMNS = ["record_id", "warehouse", "status", "currency", "sku", "quantity",
           "amount_cents", "note", "serial", "tag", "event_day", "enabled"]
NUMERIC = {"record_id", "quantity", "amount_cents", "serial", "enabled"}
SCENARIOS = {"tiny": 3, "repeated": 300, "varied": 180, "empty": 0, "invalid-column": 0}
NULL = "__NULL__"

def digest(b):
    return hashlib.sha256(b).hexdigest()

def write_json(p, v):
    p.write_text(json.dumps(v, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def rows(scenario, count, offset):
    result = []
    varied = scenario == "varied"
    for i in range(count):
        bucket = (i * 17 + i // 7) % 11 if varied else i % 4
        note = [None, "", 'check "label", please', "café 雪", "two\nlines", "ready", "received"][i % 7]
        if varied and i % 9 == 0:
            note = "manual inspection " + str(310 + i * 23)
        result.append(dict(zip(COLUMNS, [
            offset + i,
            ["Santos", "São Paulo", "Rotterdam", "東京", "Cape Town"][bucket % 5],
            ["ready", "reserved", "received", "returned", "pending"][bucket % 5],
            ["BRL", "USD", "EUR"][bucket % 3],
            "INVENTORY-CARTON-" + str(1000 + (bucket % 11 if varied else bucket)),
            (i * 13 % 91) - 7 if varied else 12 + bucket,
            1739 + i * 31 if varied else 1200 + 250 * bucket,
            note,
            (-(9007199254741001 + i * 37) if i % 2 else 9007199254741001 + i * 37)
                if varied else 9007199254741001 + i,
            "warehouse/inventory/receipt/" + ("batch-" + str(701 + i * 19) if varied else "cycle-" + str(bucket)),
            "2026-01-" + str(1 + bucket).zfill(2),
            1 if i % 7 else 0,
        ])))
    return result

def sql_value(v):
    if v is None:
        return "NULL"
    if isinstance(v, int):
        return str(v)
    assert isinstance(v, str)
    return "'" + v.replace("'", "''") + "'"

def setup_sql(truth):
    cols = ", ".join(c + (" BIGINT" if c in NUMERIC else " TEXT") for c in COLUMNS)
    out = ["CREATE TABLE inventory (cohort TEXT NOT NULL, " + cols + ");"]
    for scenario, values in truth.items():
        for row in values:
            out.append("INSERT INTO inventory VALUES (" + ",".join(
                [sql_value(scenario)] + [sql_value(row[c]) for c in COLUMNS]) + ");")
    return "\n".join(out) + "\n"

def verify(raw, fmt, expected):
    text = raw.decode("utf-8", errors="strict")
    if fmt == "json":
        if not expected and not text.strip():
            return {"rows": 0, "columns": [], "emptyOutput": True}
        parsed = json.loads(text, object_pairs_hook=unique_object)
        assert isinstance(parsed, list)
        assert len(parsed) == len(expected)
        for row, wanted in zip(parsed, expected):
            assert list(row) == COLUMNS
            assert row == wanted, (row, wanted)
            assert all(type(row[c]) is int for c in NUMERIC)
    else:
        parsed = list(csv.reader(io.StringIO(text, newline=""), strict=True))
        if not expected and not parsed:
            return {"rows": 0, "columns": [], "emptyOutput": True}
        assert parsed and parsed[0] == COLUMNS
        assert len(parsed) == len(expected) + 1
        for row, wanted in zip(parsed[1:], expected):
            assert row == [NULL if wanted[c] is None else str(wanted[c]) for c in COLUMNS], (row, wanted)
    return {"rows": len(expected), "columns": COLUMNS, "emptyOutput": False}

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
        with tempfile.TemporaryDirectory(prefix="lean-local-sql-") as tmp:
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
            setup, setup_ms = run(binary, ["-batch","-init","/dev/null",str(db)],env,root,setup_sql(truth).encode("utf-8"))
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
                    eligible = scenario in ("repeated","varied")
                    query = ("SELECT missing_fixture_column FROM inventory;" if scenario=="invalid-column" else
                             "SELECT "+", ".join(COLUMNS)+" FROM inventory WHERE cohort = "+sql_value(scenario)+" ORDER BY record_id;")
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
                            receipt["oracle"]=verify(result.stdout,fmt,truth[scenario])
                            receipt["state"]="CAPTURED"
                    except Exception as e:
                        failures.append({"id":ident,"error":repr(e)})
    write_json(out/"captures.json",{"schema":"hugr-lean/dominance/w05-sql-rows-captures/1",
        "candidate":os.environ.get("GITHUB_SHA"),"scope":"disposable local read-only scalar queries",
        "cases":captures,"recipes":recipes,"failures":failures})
    print(json.dumps({"captures":len(captures),"failures":failures,"recipes":recipes},ensure_ascii=False))
    return int(bool(failures) or len(captures)!=20)

if __name__=="__main__":
    raise SystemExit(main())
