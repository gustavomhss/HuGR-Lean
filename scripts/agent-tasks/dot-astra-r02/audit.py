"""Independent artifact ZIP audit and deterministic replay; no agent/inference."""
import hashlib,io,json,os,re,urllib.request,urllib.error,urllib.parse,zipfile
from pathlib import Path
import runtime as r
REPO="gustavomhss/HuGR-Lean"
MANIFEST=[{"id":17933444898,"name":"dot-astra-r02-offline-52004079092","digest":"sha256:b8406ccbfddb1f4da54f79a14e43d757bef9f3d8914a0087c104a1d64f2e29b5","size":1299,"expires_at":"2027-03-26T20:27:01Z","run":52004079092,"head":"ae56b3294889307510d1171916b888e24c40f5b4"},{"id":17933669845,"name":"dot-astra-r02-public-52004763765","digest":"sha256:8b76f2291ebe9c5d838bbd1437577451d6e5661f808c9e76d239f271852a64d0","size":1549,"expires_at":"2027-03-26T20:32:48Z","run":52004763765,"head":"aae133793763345c9138f681c7717746c207278b"},{"id":17933962353,"name":"dot-astra-r02-grade-52005295586","digest":"sha256:d0036df173983e6991b09f923a3e175db3c8aec781b84092afd084a8fc168316","size":1277,"expires_at":"2027-03-26T20:37:17Z","run":52005295586,"head":"4172e6f721fe0107559a878f898fb9556744bb6d"}]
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

def main():
    files={a["name"]:get_zip(a) for a in MANIFEST}
    records={}
    for a in MANIFEST:
        label=a["name"].split("-")[-2]
        key={"offline":"qualification","public":"public","grade":"grade"}[label]
        value=contains(files[a["name"]],key+".json")
        assert str(value["run"])==str(a["run"]) and value["head"]==a["head"],"artifact run/head mismatch"
        assert key not in records
        records[key]=value
    q,p,g=[records[x] for x in ("qualification","public","grade")]
    assert q["qualified"] and q["baseline_public"]["counts"]=={"tests":8,"passed":7,"failed":1,"skipped":0}
    assert q["baseline_hidden"]["counts"]=={"tests":8,"passed":6,"failed":2,"skipped":0}
    all_pass={"tests":8,"passed":8,"failed":0,"skipped":0}
    assert q["reference_public"]["counts"]==q["reference_hidden"]["counts"]==all_pass and q["reference_typecheck"]["exit"]==0
    assert p["public_passed"] and p["public"]["counts"]==all_pass and not p["solver_output_truncated"]
    assert p["public"]["sha256"]==r.sha(p["solver_output"].encode())
    assert p["candidate_sha256"]==g["candidate_sha256"] and p["patch_sha256"]==g["patch_sha256"]
    assert p["public_fixture"]==g["public_fixture"]==q["public_fixture"] and g["oracle"]==q["oracle"]
    assert p["source_sha256"]==g["source_sha256"]==q["source_sha256"]
    assert p["dependency"]["lock"]==g["dependency"]["lock"]==q["dependency"]["lock"]
    assert int(g["request"]["public_run"])==int(p["run"])
    t=r.task("orch-board-handoff")
    base=Path(os.environ["GITHUB_WORKSPACE"])/"source-base";fixed=Path(os.environ["GITHUB_WORKSPACE"])/"source-fix";root=Path(os.environ["RUNNER_TEMP"])/"dot-astra-r02-replay"
    assert r.archive(base,t["base"],root)==q["base_tree"] and r.command("git","-C",str(fixed),"rev-parse","HEAD")==t["fixed"]
    image=r.resolve_image(t);assert image==q["image"]
    dep=r.install(t,root,image);assert dep["lock"]==q["dependency"]["lock"]
    assert r.overlay(t["visible"],base,fixed,root)==q["public_fixture"]
    src=t["reference_sources"][0];assert r.sha((root/src).read_bytes())==q["source_sha256"]
    candidate=(Path(__file__).resolve().parent/"candidate.ts").read_bytes();assert r.sha(candidate)==g["candidate_sha256"]
    (root/src).write_bytes(candidate)
    pub,_=r.test(t,root,image,t["regression"],"independent-public",expect_pass=True)
    assert r.overlay(t["oracle"],base,fixed,root)==q["oracle"]
    hid,_=r.test(t,root,image,t["grade"],"independent-hidden",expect_pass=g["hidden"]["success"],min_tests=8)
    tc,_=r.run(t,root,image,["bun","run","typecheck"],timeout=300)
    assert pub["counts"]==g["public"]["counts"] and hid["counts"]==g["hidden"]["counts"]
    assert tc["exit"]==g["typecheck"]["exit"] and not tc["timeout"]
    success=pub["success"] and hid["success"] and tc["exit"]==0 and pub["counts"]==hid["counts"]==all_pass
    assert success==g["passed"]
    p={k:v for k,v in p.items() if k!="solver_output"}
    out={"verified":True,"manifest":MANIFEST,"qualification":q,"public":p,"grade":g,"replay":{"public":pub,"hidden":hid,"typecheck":tc,"passed":success,"dependency_locks":dep["lock"]},"native_agent":{"count":2,"solver_count":1,"reviewer_count":1,"model_requested":"gpt-6.2-astra","total_model_tokens":None},"scored":0}
    Path("audit-output").mkdir(exist_ok=True);Path("audit-output/audit.json").write_text(json.dumps(out,indent=2,sort_keys=True)+"\n")
    print("DOT ASTRA AUDIT",json.dumps(out,sort_keys=True),flush=True)
if __name__=="__main__":main()
