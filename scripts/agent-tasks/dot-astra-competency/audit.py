"""Independent artifact ZIP audit and deterministic replay; no agent/inference."""
import hashlib,io,json,os,re,urllib.request,urllib.error,urllib.parse,zipfile
from pathlib import Path
import runtime as r
REPO="gustavomhss/HuGR-Lean"
MANIFEST=[{"id":17932374115,"name":"dot-astra-offline-52001813026","digest":"sha256:489a364fd473e155298735ad0467c1d8d5f18593cf49d2973264c4af9d5068a6","size":1017,"expires_at":"2027-03-26T20:08:07Z","run":52001813026,"head":"2a2e0739fba99d9a571a251b2447a25443a1cd2e"},{"id":17933069091,"name":"dot-astra-public-52002696072","digest":"sha256:ba71353d0ebf0ec2b46773875c25f610c0e45cc674c8906490f0abffaf58eeea","size":1177,"expires_at":"2027-03-26T20:15:25Z","run":52002696072,"head":"564a4f78974a9a91244b0856dcadb29f62d2209f"},{"id":17933346917,"name":"dot-astra-grade-52002899394","digest":"sha256:6357eaa4f615eb826eaf70cdfa8bca8b86be2da2f1ad5f73380c84156a1d8c33","size":1026,"expires_at":"2027-03-26T20:17:07Z","run":52002899394,"head":"e39b794a30f78cd1918a3b2012d834b8110222af"}]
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
    q=contains(files["dot-astra-offline-52001813026"],"qualification.json")
    p=contains(files["dot-astra-public-52002696072"],"public.json")
    g=contains(files["dot-astra-grade-52002899394"],"grade.json")
    assert q["qualified"] and q["baseline_public"]["counts"]["passed"]==8 and q["baseline_hidden"]["counts"]["passed"]==8
    assert q["reference_public"]["counts"]["passed"]==9 and q["reference_hidden"]["counts"]["passed"]==17
    assert p["public_passed"] and p["public"]["counts"]==q["reference_public"]["counts"] and p["public"]["sha256"]==r.sha(p["solver_output"].encode())
    assert g["public_passed"] and not g["passed"] and g["hidden"]["counts"]=={"tests":17,"passed":15,"failed":2,"skipped":0}
    assert p["candidate_sha256"]==g["candidate_sha256"] and p["patch_sha256"]==g["patch_sha256"]
    t=r.task("orch-genesis-deletion")
    base=Path(os.environ["GITHUB_WORKSPACE"])/"source-base";fixed=Path(os.environ["GITHUB_WORKSPACE"])/"source-fix";root=Path(os.environ["RUNNER_TEMP"])/"dot-astra-replay"
    assert r.archive(base,t["base"],root)==q["base_tree"] and r.command("git","-C",str(fixed),"rev-parse","HEAD")==t["fixed"]
    image=r.resolve_image(t);assert image==q["image"]
    assert r.overlay(t["visible"],base,fixed,root)==q["public_fixture"]
    src=t["reference_sources"][0];assert r.sha((root/src).read_bytes())==q["source_sha256"]
    candidate=(Path(__file__).resolve().parent/"candidate.py").read_bytes();assert r.sha(candidate)==g["candidate_sha256"]
    (root/src).write_bytes(candidate)
    pub,_=r.test(t,root,image,t["regression"],"independent-public",expect_pass=True)
    assert r.overlay(t["oracle"],base,fixed,root)==q["oracle"]
    hid,buf=r.test(t,root,image,t["grade"],"independent-hidden",expect_pass=False,min_tests=17)
    assert pub["counts"]==g["public"]["counts"] and hid["counts"]==g["hidden"]["counts"]
    raw=buf.decode("utf-8",errors="replace")
    failures=[{"classification":kind,"test":name} for kind,name in re.findall(r"(?m)^(FAIL|ERROR): ([^\n]+)",raw)]
    exceptions=[{"type":typ,"message":msg[:300]} for typ,msg in re.findall(r"(?m)^([A-Za-z_][A-Za-z_0-9]*(?:Error|Exception)):\s*([^\n]+)",raw)]
    assert len(failures)==2
    # Strictly sanitized replay categories; no hidden test bodies, tracebacks or raw solver transcript.
    p={k:v for k,v in p.items() if k!="solver_output"}
    out={"verified":True,"manifest":MANIFEST,"qualification":q,"public":p,"grade":g,"replay":{"public":pub,"hidden":hid,"failure_labels":failures,"exceptions":exceptions},"native_agent":{"count":1,"model_requested":"gpt-6.2-astra","total_model_tokens":None},"scored":0}
    Path("audit-output").mkdir(exist_ok=True);Path("audit-output/audit.json").write_text(json.dumps(out,indent=2,sort_keys=True)+"\n")
    print("DOT ASTRA AUDIT",json.dumps(out,sort_keys=True),flush=True)
if __name__=="__main__":main()
