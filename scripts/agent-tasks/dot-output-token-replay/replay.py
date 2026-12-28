"""Audit immutable original captures and compare exact published adapters on identical raw input.

No agent inference, no private transcripts, no raw text persisted or printed.
Only sanitized counts/digests are returned. A uniform reconstructed envelope is
reported separately from actual adapter body text.
"""
import hashlib, io, json, os, re, subprocess, sys, urllib.error, urllib.parse, urllib.request, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent
PRIOR=Path(os.environ["GITHUB_WORKSPACE"])/"prior326"
PIN="3d54afe06f101d6a9d34025d79c89d50856373c3"
MANIFEST_SHA="ba1561ba526a1359b102cacaa4556a49044cf41e63ecaaec4ddc1d60c1a1000f"
sys.path.insert(0,str(PRIOR/"scripts/agent-tasks/dot-initial-context"))
import runtime as r
from adapter import render, ARMS
REPO="gustavomhss/HuGR-Lean"
PAGE=6000
def sha(buf):return hashlib.sha256(buf).hexdigest()
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):return None
def get_zip(a):
    req=urllib.request.Request(f"https://api.github.com/repos/{REPO}/actions/artifacts/{a['id']}/zip",
        headers={"Authorization":"Bearer "+os.environ["GH_TOKEN"],"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"})
    try:
        with urllib.request.build_opener(NoRedirect()).open(req,timeout=30) as f:b=f.read(1000000)
    except urllib.error.HTTPError as e:
        if e.code!=302:raise RuntimeError("artifact status "+str(e.code))
        loc=e.headers["Location"];p=urllib.parse.urlparse(loc)
        if p.scheme!="https" or not p.hostname or p.username or p.password:raise RuntimeError("unsafe redirect")
        with urllib.request.urlopen(urllib.request.Request(loc),timeout=30) as f:b=f.read(1000000)
    assert len(b)==a["size"] and "sha256:"+sha(b)==a["digest"]
    z=zipfile.ZipFile(io.BytesIO(b));out={}
    for n in z.namelist():
        if n.endswith("/"):continue
        assert n.endswith(".json") and "/" not in n and n not in out
        assert z.getinfo(n).file_size<=2000000
        out[n]=json.loads(z.read(n))
    return out
def page(s):
    b=s.encode();cut=b[:PAGE]
    while True:
        try:return cut.decode()
        except UnicodeDecodeError as e:
            assert e.end==len(cut)
            cut=cut[:e.start]
def envelope(job,record,view,full=False):
    body=view["shown"] if full else page(view["shown"])
    n=len(body.encode());total=view["shown_bytes"];c=record["counts"]
    head=f"{job} shown output | exit {record['exit']} | {c['passed']} pass, {c['failed']} fail, {c['skipped']} skip | bytes 0–{n} of {total} | next_offset {n if n<total else 'none'} | raw_bytes {view['raw_bytes']} | receipt {view['receipt'] or 'none'}\n"
    return head+body
def identity(cap):
    raw=cap["raw"].encode();record=cap["record"]
    assert record["valid"] and record["bytes"]==len(raw) and record["sha256"]==sha(raw)
    for arm,v in cap["views"].items():
        assert arm==v["arm"] and v["raw_sha256"]==sha(raw) and v["raw_bytes"]==len(raw)
        assert v["shown_sha256"]==sha(v["shown"].encode()) and v["shown_bytes"]==len(v["shown"].encode())
        assert (v["shown"].encode()!=raw)==v["transformed"]
        if v["native_full_verified"]:
            assert v["native_full_sha256"]==sha(raw) and v["native_full_bytes"]==len(raw)
    return raw,record
def normalized(v):
    return v["shown"].replace(v["receipt"],"<actual-record-id>") if v.get("receipt") else v["shown"]
def add_counts(messages,rows,capid,job,task_id,cohort,record,original_arm,view,kind,artifact_id):
    row={"capture_id":capid,"task_id":task_id,"cohort":cohort,"job":job,"original_arm":original_arm,
        "arm":view["arm"],"kind":kind,"artifact_id":artifact_id,"raw_sha256":view["raw_sha256"],
        "shown_sha256":view["shown_sha256"],"exit":record["exit"],"tests":record["counts"]["tests"],
        "passes":record["counts"]["passed"],"failures":record["counts"]["failed"],
        "transformed":view["transformed"],"native_receipt":bool(view["receipt"]),
        "native_recovery_verified":view["native_full_verified"],"native_recovery_bytes":view["native_full_bytes"]}
    rows.append(row);idx=len(rows)-1
    for name,body in {"raw_body":RAW_BY_ID[capid],"shown_body_full":view["shown"],
        "shown_body_first":page(view["shown"]),"framed_full":envelope(job,record,view,True),
        "framed_first":envelope(job,record,view,False)}.items():
        messages.append({"id":f"{idx}:{name}","text":body})
RAW_BY_ID={}
def main():
    assert r.command("git","-C",str(PRIOR),"rev-parse","HEAD")==PIN
    manifest=(PRIOR/"docs/benchmark/dot-initial-context/results/artifact-manifest.json").read_bytes()
    assert sha(manifest)==MANIFEST_SHA
    entries=json.loads(manifest);assert len(entries)==19 and len({a["id"] for a in entries})==19
    data=[a for a in entries if a["mode"] in ("offline","public")]
    assert len(data)==11
    rows=[];messages=[];capture_ids=set();observed_validations=0
    for a in data:
        docs=get_zip(a);task=r.task(a["task_id"])
        if a["mode"]=="offline":
            q=docs["qualification.json"]
            assert q["qualified"] and q["task_id"]==a["task_id"] and q["head"]==a["head"] and int(q["run"])==a["run"]
            caps=[(j,docs[j+".json"],task[j],"initial","all") for j in ("preflight","repro")]
        else:
            p=docs["public.json"]
            assert p["task_id"]==a["task_id"] and p["head"]==a["head"] and int(p["run"])==a["run"] and p["arm"]==a["arm"]
            assert p["request"]["slots"][a["arm"]]["ordinal"]==a["ordinal"]
            caps=[("test"+str(a["ordinal"]),p["capture"],task["regression"],"public",a["arm"])]
        for job,cap,argv,cohort,oa in caps:
            capid=f"{a['task_id']}/{cohort}/{oa}/{job}"
            assert capid not in capture_ids;capture_ids.add(capid)
            raw,record=identity(cap);RAW_BY_ID[capid]=cap["raw"]
            assert set(cap["views"])==(set(ARMS) if cohort=="initial" else {oa})
            for arm in ARMS:
                v=render(raw,record,argv,arm)
                assert v["raw_bytes"]==len(raw) and v["raw_sha256"]==sha(raw)
                assert v["shown_bytes"]==len(v["shown"].encode()) and v["shown_sha256"]==sha(v["shown"].encode())
                if arm.startswith("lean") and v["transformed"]:
                    assert v["receipt"] and v["native_full_verified"] and v["native_full_bytes"]==len(raw)
                if arm=="rtk" and v["receipt"]:
                    assert v["native_full_verified"] is True
                if arm in cap["views"]:
                    old=cap["views"][arm]
                    assert normalized(v)==normalized(old),f"observed display mismatch: {capid}/{arm}"
                    assert bool(v["receipt"])==bool(old["receipt"]) and v["native_full_verified"]==old["native_full_verified"]
                    observed_validations+=1
                    add_counts(messages,rows,capid,job,a["task_id"],cohort,record,oa,old,"observed",a["id"])
                add_counts(messages,rows,capid,job,a["task_id"],cohort,record,oa,v,"matched_replay",a["id"])
            print("CAPTURE VERIFIED "+capid,flush=True)
    assert len(capture_ids)==13 and observed_validations==25
    assert len(rows)==77
    p=subprocess.run(["node",str(ROOT/"tokenize.cjs")],input=json.dumps(messages,ensure_ascii=False).encode(),capture_output=True,check=True,timeout=120)
    counts=json.loads(p.stdout);assert len(counts)==len(messages)
    for x in counts:
        i,name=x["id"].split(":");row=rows[int(i)]
        row[name+"_tokens"]=x["tokens"];row[name+"_bytes"]=x["bytes"]
        if name=="raw_body":assert x["sha256"]==row["raw_sha256"]
        if name=="shown_body_full":assert x["sha256"]==row["shown_sha256"]
    # Every replay capture is a complete four-way block on its identical raw bytes.
    replay=[x for x in rows if x["kind"]=="matched_replay"]
    for id in capture_ids:
        rr=[x for x in replay if x["capture_id"]==id]
        assert len(rr)==4 and {x["arm"] for x in rr}==set(ARMS)
        assert len({(x["raw_body_tokens"],x["raw_sha256"]) for x in rr})==1
    result={"schema":"output-token-proxy-v1","source_head":PIN,"manifest_sha256":MANIFEST_SHA,"source_artifacts":11,
        "capture_count":13,"initial_captures":4,"public_captures":9,"observed_views_verified":25,"matched_views":52,
        "tokenizer":{"name":"@dqbd/tiktoken","version":"1.0.22","encoding":"o200k_base","sha256":"67ae64fbbe889ff19b74d4e95a16da403b24aee6a506b74a9b84908a5d6f15a1","node":"22.17.1"},
        "native_model_total_tokens":None,"native_model_billing":None,"external_inference_calls":0,"rows":rows}
    out=Path("token-replay-output");out.mkdir(exist_ok=True)
    r.write(out/"results.json",result)
    print("TOKEN REPLAY RESULT "+json.dumps(result,separators=(",",":"),sort_keys=True),flush=True)
if __name__=="__main__":main()
