"""Independent artifact ZIP audit and deterministic replay; no agent/inference."""
import hashlib,io,json,os,re,urllib.request,urllib.error,urllib.parse,zipfile
from pathlib import Path
import runtime as r
REPO="gustavomhss/HuGR-Lean"
MANIFEST=[{"id":17935116187,"name":"dot-native-matched-offline-offline-52006398857","digest":"sha256:6f9f91964ab84f6bb73c28b40bf2a42aeb6f5349ac2b93012b114868c55308e0","size":4185,"expires_at":"2027-03-26T20:46:51Z","run":52006398857,"head":"d43f4f2c1ecf5c947a1e9987232e535d661666f3","mode":"offline","arm":"offline","ordinal":0},{"id":17934996695,"name":"dot-native-matched-public-rtk-52007567664","digest":"sha256:969c2b54769e84480239879ef0ba03dd3fb486ad0cf7d2c3684c13457c5f99df","size":2115,"expires_at":"2027-03-26T20:57:04Z","run":52007567664,"head":"1b4bd50fcdff90d40e9886aedd9db109bbd02026","mode":"public","arm":"rtk","ordinal":1},{"id":17935385777,"name":"dot-native-matched-public-lean-cli-52007539632","digest":"sha256:177772f6cf49930f232a6a685cdfc09d57f117a427c007d6719ae400f1d6b9e7","size":2100,"expires_at":"2027-03-26T20:56:48Z","run":52007539632,"head":"dd93a7f2bea76c61bc1c9c3f7b2bcd448ab279a8","mode":"public","arm":"lean-cli","ordinal":1},{"id":17934759979,"name":"dot-native-matched-public-lean-mcp-52007500055","digest":"sha256:d1e2dc26f17dc340be1d7a58727f9b68e2a2253d94c873c0b94ec639f5896a73","size":2148,"expires_at":"2027-03-26T20:56:26Z","run":52007500055,"head":"8c7083b3c326b502e0eb6751176453bd4388b0d6","mode":"public","arm":"lean-mcp","ordinal":1},{"id":17936680263,"name":"dot-native-matched-grade-raw-52010058723","digest":"sha256:9d3583bba36768e1575e8a6b29f951d44e27df8cca671122b6de54ec1f15ecc0","size":1589,"expires_at":"2027-03-26T21:18:12Z","run":52010058723,"head":"61f447056bb427c9e556da12166c7cf18df9a905","mode":"grade","arm":"raw","ordinal":0},{"id":17936133037,"name":"dot-native-matched-grade-lean-mcp-52010058723","digest":"sha256:1c8b140f7a737c9cc246a361e5cd53a8d3fe825e71ec597f190632fa8476edc2","size":1577,"expires_at":"2027-03-26T21:18:12Z","run":52010058723,"head":"61f447056bb427c9e556da12166c7cf18df9a905","mode":"grade","arm":"lean-mcp","ordinal":0},{"id":17935837229,"name":"dot-native-matched-grade-lean-cli-52010058723","digest":"sha256:5a1aceb7f3b90a68d36ba127f83d9d9d58ea8873d4e72787188ec3c287ee9bd6","size":1569,"expires_at":"2027-03-26T21:18:12Z","run":52010058723,"head":"61f447056bb427c9e556da12166c7cf18df9a905","mode":"grade","arm":"lean-cli","ordinal":0},{"id":17935803501,"name":"dot-native-matched-grade-rtk-52010058723","digest":"sha256:361e529133c621c73e3472c254adfba70269c6616c2bdbc6556333d41cb2a284","size":1577,"expires_at":"2027-03-26T21:18:12Z","run":52010058723,"head":"61f447056bb427c9e556da12166c7cf18df9a905","mode":"grade","arm":"rtk","ordinal":0}]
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
def main():
    files={a["name"]:get_zip(a) for a in MANIFEST}
    q=None;baseline=None;public={};grades={}
    for a in MANIFEST:
        parts=files[a["name"]];mode=a["mode"];arm=a["arm"]
        if mode=="offline":
            assert q is None
            q=contains(parts,"qualification.json")
            baseline=capture_identity(contains(parts,"baseline.json"))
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
        assert str(value["run"])==str(a["run"]) and value["head"]==a["head"],"artifact run/head mismatch"
    arms=("raw","rtk","lean-cli","lean-mcp")
    assert q and q["qualified"] and set(grades)==set(arms)
    assert q["baseline_public"]["counts"]=={"failed":1,"passed":10,"skipped":0,"tests":11}
    assert q["baseline_hidden"]["counts"]=={"failed":4,"passed":19,"skipped":1,"tests":24}
    assert q["reference_public"]["counts"]=={"failed":0,"passed":11,"skipped":0,"tests":11}
    assert q["reference_hidden"]["counts"]=={"failed":0,"passed":23,"skipped":1,"tests":24}
    assert baseline["views"]==q["baseline_views"]
    for arm,ps in public.items():
        assert arm in arms and len(ps)<=2
        assert sorted(p["request"]["slots"][arm]["ordinal"] for p in ps)==list(range(1,len(ps)+1))
        for p in ps:
            assert p["source_sha256"]==q["source_sha256"] and p["public_fixture"]==q["public_fixture"]
            assert p["dependency"]["lock"]==q["dependency"]["lock"]
    t=r.task("lean-json-reference")
    base=Path(os.environ["GITHUB_WORKSPACE"])/"source-base";fixed=Path(os.environ["GITHUB_WORKSPACE"])/"source-fix";root=Path(os.environ["RUNNER_TEMP"])/"dot-native-matched-replay"
    assert r.archive(base,t["base"],root)==q["base_tree"] and r.command("git","-C",str(fixed),"rev-parse","HEAD")==t["fixed"]
    image=r.resolve_image(t);assert image==q["image"]
    dep=r.install(t,root,image);assert dep["lock"]==q["dependency"]["lock"]
    assert r.overlay(t["visible"],base,fixed,root)==q["public_fixture"]
    src=t["reference_sources"][0];original=(root/src).read_bytes();assert r.sha(original)==q["source_sha256"]
    assert r.overlay(t["oracle"],base,fixed,root)==q["oracle"]
    replay={}
    for arm in arms:
        g=grades[arm]
        assert g["source_sha256"]==q["source_sha256"] and g["oracle"]==q["oracle"] and g["public_fixture"]==q["public_fixture"]
        assert g["dependency"]["lock"]==q["dependency"]["lock"]
        candidate=(Path(__file__).resolve().parent/"candidates"/(arm+".ts")).read_bytes()
        assert r.sha(candidate)==g["candidate_sha256"]
        slot=g["request"]["slots"][arm]
        assert candidate!=original if g["changed"] else candidate==original
        assert slot["candidate_sha256"]==g["candidate_sha256"]
        (root/src).write_bytes(candidate)
        pub,_=r.test(t,root,image,t["regression"],"replay-public-"+arm,expect_pass=g["public"]["success"])
        hid,_=r.test(t,root,image,t["grade"],"replay-hidden-"+arm,expect_pass=g["hidden"]["success"],min_tests=t["qualification_min_tests"])
        tc,_=r.run(t,root,image,["npm","run","typecheck"],timeout=300)
        assert pub["counts"]==g["public"]["counts"] and hid["counts"]==g["hidden"]["counts"]
        assert tc["exit"]==g["typecheck"]["exit"] and not tc["timeout"]
        success=candidate!=original and pub["success"] and hid["success"] and tc["exit"]==0 and pub["counts"]==q["reference_public"]["counts"] and hid["counts"]==q["reference_hidden"]["counts"]
        assert success==g["passed"]
        replay[arm]={"public":pub,"hidden":hid,"typecheck":tc,"passed":success}
    out={"verified":True,"manifest":MANIFEST,"qualification":q,"baseline_capture_identity":baseline,"public":public,"grades":grades,"replay":replay,"native_model_requested":"gpt-6.2-astra","total_model_tokens":None,"scored_slots":4}
    Path("audit-output").mkdir(exist_ok=True);Path("audit-output/audit.json").write_text(json.dumps(out,indent=2,sort_keys=True)+"\n")
    print("DOT BLOCK AUDIT",json.dumps(out,sort_keys=True),flush=True)
if __name__=="__main__":main()
