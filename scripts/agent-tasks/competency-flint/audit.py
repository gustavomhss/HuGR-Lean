"""Secretless audit of immutable competency artifacts. No model transport or credentials."""
import hashlib,io,json,os,urllib.request,urllib.error,urllib.parse,zipfile
from pathlib import Path

REPO="gustavomhss/HuGR-Lean";RUN=51988983187;HEAD="3aab43e323dc33563e27a0f8a6361436d309491e"
MANIFEST=[{"id":17928341341,"name":"flint-competency-raw-start-51988983187","digest":"sha256:4ff101bdb03feb9f4e37251edd0f40bb6f9adcc9acf1a8dd715fd1eb49da4602","size":777,"expires_at":"2027-03-26T18:20:47Z"},{"id":17928201660,"name":"flint-competency-final-51988983187","digest":"sha256:4bb01f208eda6bafee6cd6637d7847f266832f6cc155d1c839a9ea2e203fc07d","size":4687,"expires_at":"2027-03-26T18:20:47Z"},{"id":17927779650,"name":"flint-competency-qualification-51988983187","digest":"sha256:bb4f7ab71a45367e695f32034828fcae2b83030dcb8c2822b8fb119cfc6553af","size":2464,"expires_at":"2027-03-26T18:20:47Z"},{"id":17926929933,"name":"flint-competency-raw-outcome-51988983187","digest":"sha256:cfe5f9ea4a751ebf3c3068c3839999596e93fde23dbfb081f0b90550ab2bd531","size":1490,"expires_at":"2027-03-26T18:20:47Z"}]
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
    all_=files[f"flint-competency-final-{RUN}"];s=contains(all_,"raw-start.json");r=contains(all_,"raw-outcome.json");q=contains(all_,"qualification.json")
    assert s==contains(files[f"flint-competency-raw-start-{RUN}"],"raw-start.json")
    assert r==contains(files[f"flint-competency-raw-outcome-{RUN}"],"raw-outcome.json")
    assert q==contains(files[f"flint-competency-qualification-{RUN}"],"qualification.json")
    assert not any("lean-start" in k or "lean-outcome" in k and "mock-lean" not in k for k in all_)
    assert s["head"]==HEAD and s["run"]==str(RUN) and s["gate"]["status"]=="ready"
    assert s["gate"]["quota"]["remaining"]==98 and s["gate"]["route"]["tag"]=="recursive/bf16"
    assert q["passed"] and q["reference"]["passed"] and not q["baseline"]["passed"]
    assert q["reference"]["public"]["pass"]==13 and q["reference"]["hidden"]["pass"]==12
    controls={}
    for arm in ("raw","lean"):
        v=contains(all_,f"mock-{arm}-outcome.json");assert v["passed"] and v["tool_counts"]["edit"]["completed"]==1 and v["tool_counts"]["bash"]["completed"]==1
        h=v["hook_receipts"][0];hashes={x["sha256"] for y in v["gateway"] for x in y.get("tool_messages",[])}
        assert h["shown_sha256"] in hashes
        if arm=="lean":assert h["recovered"] and h["raw_sha256"]==h["recall_sha256"] and h["after"]<h["before"]
        else:assert h["before"]==h["after"] and h["raw_sha256"]==h["shown_sha256"]
        controls[arm]={"bytes_before":h["before"],"bytes_after":h["after"],"recovery_verified":h["recovered"],"model_bound_hash":h["shown_sha256"],"tool_counts":v["tool_counts"]}
    assert not r["passed"] and not r["edit_observed"] and r["changed_paths_count"]==0 and r["usage"]["actual_outbound"]==4 and r["usage"]["unknown_usage"]==1 and r["usage"]["known_tokens"]==19381 and r["tool_counts"]["read"]["completed"]==3 and r["tool_counts"]["bash"]["completed"]==3
    starts=[x for x in r["gateway"] if x["type"]=="outbound_start"];calls=[x for x in r["gateway"] if x["type"]=="call"];assert len(starts)==len(calls)==4 and [x["number"] for x in starts]==[1,2,3,4] and [x["number"] for x in calls]==[1,2,3,4]
    verified=[x for x in calls if type((x.get("usage") or {}).get("total_tokens")) is int];assert len(verified)==3 and sum(x["usage"]["total_tokens"] for x in verified)==19381
    assert all(x["model"]=="recursive/flint-v1.1:free" and x["provider"]=="Recursive" and x["usage"]["cost"]==0 for x in verified)
    result={"run":RUN,"head":HEAD,"manifest":MANIFEST,"qualification":{"baseline":q["baseline"],"reference":q["reference"],"controls":controls},"raw":{"gate":s["gate"],"attempts":calls,"actual_outbound":4,"usage":r["usage"],"edit_observed":False,"tool_counts":r["tool_counts"],"public_success_reaches_model":False,"scope_valid":False,"seconds":r["seconds"],"passed":False,"local_refusals":sum(x["type"]=="local_refusal" for x in r["gateway"])},"lean":{"started":False},"scored":0,"verified":True}
    Path("audit-output").mkdir(exist_ok=True);Path("audit-output/audit.json").write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("FLINT COMPETENCY AUDIT",json.dumps(result,sort_keys=True),flush=True)
if __name__=="__main__":main()
