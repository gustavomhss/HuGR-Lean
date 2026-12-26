"""Independent artifact ZIP audit and deterministic replay; no agent/inference."""
import hashlib,io,json,os,re,urllib.request,urllib.error,urllib.parse,zipfile
from pathlib import Path
import runtime as r
REPO="gustavomhss/HuGR-Lean"
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):return None
def get_zip(a):
    path=f"https://api.github.com/repos/{REPO}/actions/artifacts/{a['id']}/zip"
    req=urllib.request.Request(path,headers={"Authorization":"Bearer "+os.environ["GH_TOKEN"],"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"})
    try:
        with urllib.request.build_opener(NoRedirect()).open(req,timeout=30) as r:b=r.read(1000000)
    except urllib.error.HTTPError as e:
        if e.code!=302:raise RuntimeError("GitHub artifact response "+str(e.code))
        loc=e.headers["Location"];u=urllib.parse.urlparse(loc)
        if u.scheme!="https" or not u.hostname or u.username or u.password:raise RuntimeError("invalid artifact redirect")
        # Strip authorization entirely before following GitHub's signed artifact URL.
        with urllib.request.urlopen(urllib.request.Request(loc),timeout=30) as r:b=r.read(1000000)
    assert len(b)==a["size"] and "sha256:"+hashlib.sha256(b).hexdigest()==a["digest"],"artifact identity"
    z=zipfile.ZipFile(io.BytesIO(b));files={}
    for n in z.namelist():
        if n.endswith("/"):continue
        assert n.endswith(".json") and "/" not in n.strip("/"),"unexpected file"
        assert n not in files
        files[n]=json.loads(z.read(n))
    return files
def contains(files,n):
    in_files=[v for k,v in files.items() if k.rsplit("/",1)[-1]==n]
    assert len(in_files)==1,n
    return in_files[0]

def capture_identity(cap):
    raw=cap["raw"].encode()
    assert len(raw)==cap["record"]["bytes"] and r.sha(raw)==cap["record"]["sha256"]
    out={}
    for arm,v in cap["views"].items():
        assert arm==v["arm"] and v["raw_bytes"]==len(raw) and v["raw_sha256"]==r.sha(raw)
        shown=v["shown"].encode()
        assert len(shown)==v["shown_bytes"] and r.sha(shown)==v["shown_sha256"]
        assert v["transformed"]==(shown!=raw)
        if v["native_full_verified"]:
            assert v["native_full_sha256"]==r.sha(raw) and v["native_full_bytes"]==len(raw)
        if v.get("native_full_text") is not None:
            actual=v["native_full_text"].encode()
            assert r.sha(actual)==v["native_full_sha256"] and len(actual)==v["native_full_bytes"]
        if arm.startswith("lean") and v["transformed"]:
            assert v["receipt"] and v["native_full_verified"]
        if arm=="lean-mcp":assert v["mcp_server"]=="0.16.2" and v["mcp_tools_sha256"]
        out[arm]={k:x for k,x in v.items() if k not in ("shown","native_full_text")}
    return {"record":cap["record"],"views":out}
MANIFEST=json.loads((Path(__file__).resolve().parent.parent.parent.parent/"docs/benchmark/dot-initial-context/results/artifact-manifest.json").read_text())
TASK=os.environ["TASK_ID"]
ARMS=("raw","rtk","lean-cli","lean-mcp")
EXPECTED={"lean-tap-admission":(20,21,70,78),"lean-event-occurrence":(32,33,36,40)}
def main():
    rows=[x for x in MANIFEST if x["task_id"]==TASK]
    assert len(rows)==len({x["id"] for x in rows})==len({x["name"] for x in rows})
    files={a["name"]:get_zip(a) for a in rows}
    q=None;initial={};public={};grades={}
    for a in rows:
        parts=files[a["name"]];mode=a["mode"];arm=a["arm"]
        if mode=="offline":
            assert q is None
            q=contains(parts,"qualification.json")
            for job in ("preflight","repro"):
                initial[job]=capture_identity(contains(parts,job+".json"))
            value=q
        elif mode=="public":
            value=contains(parts,"public.json")
            assert value["arm"]==arm and value["request"]["slots"][arm]["ordinal"]==a["ordinal"]
            value=dict(value);cap=capture_identity(value.pop("capture"));value["capture_identity"]=cap
            public.setdefault(arm,[]).append(value)
        elif mode=="grade":
            value=contains(parts,"grade.json")
            assert value["arm"]==arm and arm not in grades
            grades[arm]=value
        else:raise AssertionError(mode)
        assert value["task_id"]==TASK and str(value["run"])==str(a["run"]) and value["head"]==a["head"],"artifact task/run/head mismatch"
    assert q and q["qualified"] and set(grades)==set(ARMS) and set(public)==set(ARMS)
    bp,rp,bh,rh=EXPECTED[TASK]
    def counts(n,k):return {"failed":n-k,"passed":k,"skipped":0,"tests":n}
    assert q["baseline_public"]["counts"]==counts(rp,bp)
    assert q["baseline_hidden"]["counts"]==counts(rh,bh)
    assert q["reference_public"]["counts"]==counts(rp,rp)
    assert q["reference_hidden"]["counts"]==counts(rh,rh)
    for job,v in initial.items():
        assert v["views"]==q["initial_views"][job]
        assert len({a["raw_sha256"] for a in v["views"].values()})==1
        if job=="preflight":
            for arm in ("lean-cli","lean-mcp"):
                a=v["views"][arm]
                assert a["raw_bytes"]-a["shown_bytes"]>=1024 and a["shown_bytes"]*100<=a["raw_bytes"]*80
                assert a["native_full_verified"]
    for arm,ps in public.items():
        assert len(ps)<=2
        assert sorted(p["request"]["slots"][arm]["ordinal"] for p in ps)==list(range(1,len(ps)+1))
        for p in ps:
            assert p["source_sha256"]==q["source_sha256"] and p["public_fixture"]==q["public_fixture"]
            assert p["dependency"]["lock"]==q["dependency"]["lock"]
            assert p["capture_identity"]["record"]["counts"]==p["public"]["counts"]
    t=r.task(TASK)
    base=Path(os.environ["GITHUB_WORKSPACE"])/"source-base";fixed=Path(os.environ["GITHUB_WORKSPACE"])/"source-fix";root=Path(os.environ["RUNNER_TEMP"])/"dot-initial-context-replay"
    assert r.archive(base,t["base"],root)==q["base_tree"] and r.command("git","-C",str(fixed),"rev-parse","HEAD")==t["fixed"]
    image=r.resolve_image(t);assert image==q["image"]
    dep=r.install(t,root,image);assert dep["lock"]==q["dependency"]["lock"]
    assert r.overlay(t["visible"],base,fixed,root)==q["public_fixture"]
    src=t["reference_sources"][0];original=(root/src).read_bytes();assert r.sha(original)==q["source_sha256"]
    assert r.overlay(t["oracle"],base,fixed,root)==q["oracle"]
    replay={}
    for arm in ARMS:
        g=grades[arm]
        assert g["source_sha256"]==q["source_sha256"] and g["oracle"]==q["oracle"] and g["public_fixture"]==q["public_fixture"]
        assert g["dependency"]["lock"]==q["dependency"]["lock"]
        candidate=(Path(__file__).resolve().parent/"candidates"/TASK/(arm+".ts")).read_bytes()
        assert r.sha(candidate)==g["candidate_sha256"]
        slot=g["request"]["slots"][arm]
        assert candidate!=original if g["changed"] else candidate==original
        assert slot["candidate_sha256"]==g["candidate_sha256"]
        assert set(slot["public_runs"])=={int(p["run"]) for p in public[arm]}
        latest=max(public[arm],key=lambda p:p["request"]["slots"][arm]["ordinal"])
        assert latest["candidate_sha256"]==g["candidate_sha256"]
        (root/src).write_bytes(candidate)
        pub,_=r.test(t,root,image,t["regression"],"replay-public-"+arm,expect_pass=g["public"]["success"])
        hid,_=r.test(t,root,image,t["grade"],"replay-hidden-"+arm,expect_pass=g["hidden"]["success"],min_tests=t["qualification_min_tests"])
        tc,_=r.run(t,root,image,["npm","run","typecheck"],timeout=300)
        assert pub["counts"]==g["public"]["counts"] and hid["counts"]==g["hidden"]["counts"]
        assert tc["exit"]==g["typecheck"]["exit"] and not tc["timeout"]
        success=candidate!=original and pub["success"] and hid["success"] and tc["exit"]==0 and pub["counts"]==q["reference_public"]["counts"] and hid["counts"]==q["reference_hidden"]["counts"]
        assert success==g["passed"]
        replay[arm]={"public":pub,"hidden":hid,"typecheck":tc,"passed":success}
    out={"verified":True,"task_id":TASK,"artifact_count":len(rows),"scored_slots":4,"grades":{arm:{"candidate_sha256":grades[arm]["candidate_sha256"],"public":replay[arm]["public"]["counts"],"hidden":replay[arm]["hidden"]["counts"],"typecheck_exit":replay[arm]["typecheck"]["exit"],"passed":replay[arm]["passed"]} for arm in ARMS},"initial_native_recall_verified":sum(v["native_full_verified"] is True for i in initial.values() for a,v in i["views"].items() if a.startswith("lean")),"public_test_attempts":sum(map(len,public.values())),"native_model_requested":"gpt-6.2-astra","total_model_tokens":None}
    summary=Path(__file__).resolve().parent.parent.parent.parent/"docs/benchmark/dot-initial-context/results"/(TASK+"-audit-summary.json")
    if summary.exists():assert json.loads(summary.read_text())==out
    metrics=summary.parent/"metrics.csv"
    if metrics.exists():
        import csv
        with metrics.open() as f: data=[v for v in csv.DictReader(f) if v["task_id"]==TASK]
        assert len(data)==4 and {v["arm"] for v in data}==set(ARMS)
        for v in data:
            arm=v["arm"]
            get=lambda k:int(v[k])
            assert v["candidate_sha256"]==out["grades"][arm]["candidate_sha256"]
            assert (v["external_pass"]=="true")==out["grades"][arm]["passed"]
            assert get("solver_reads")<=8 and get("reviewer_reads")+get("reviewer_extra_outputs")+get("reviewer_recalls")<=4
            assert 1<=get("solver_tests")<=2 and get("edited")<=4
            assert get("solver_extra_outputs")+get("solver_recalls")<=4 and get("elapsed_s")<=1800
            assert get("measured_input_bytes")==get("solver_prompt_bytes")+get("review_prompt_bytes")+get("broker_response_bytes")
            assert get("measured_input_bytes")==get("body_bytes_exposed_total")+get("solver_source_read_bytes")+get("reviewer_source_read_bytes")+get("total_nonbody_nonread_bytes")
            assert get("body_bytes_exposed_total")==get("initial_body_first_page_bytes")+get("test_body_first_page_bytes")+get("review_test_body_first_page_bytes")
            assert get("solver_tests")==len(public[arm])
    Path("audit-output").mkdir(exist_ok=True);Path("audit-output/audit.json").write_text(json.dumps(out,indent=2,sort_keys=True)+"\n")
    print("DOT BLOCK AUDIT",json.dumps(out,sort_keys=True),flush=True)
if __name__=="__main__":main()
