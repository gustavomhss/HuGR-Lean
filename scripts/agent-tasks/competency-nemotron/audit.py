"""Secretless audit of immutable competency artifacts. No model transport or credentials."""
import hashlib,io,json,os,urllib.request,urllib.error,urllib.parse,zipfile
from pathlib import Path

REPO="gustavomhss/HuGR-Lean";RUN=51972586812;HEAD="0c53505867ef8b77b02d80043edcd9092896ae47"
MANIFEST=[{"id":17922191495,"name":"nemotron-competency-final-51972586812","digest":"sha256:9dacbc69c810ddef583666b10685d69451cf4589f23fa287d38a7c2b25d63b9e","size":4608,"expires_at":"2027-03-26T16:05:24Z"},{"id":17922056082,"name":"nemotron-competency-raw-start-51972586812","digest":"sha256:5e3c07c985d5e5f513a1820f8dc8e7ebe6e65dc12f9f7e1b824ad02c18723fbd","size":702,"expires_at":"2027-03-26T16:05:24Z"},{"id":17922051196,"name":"nemotron-competency-qualification-51972586812","digest":"sha256:0ace6bbb405b5ef89bfcb3fbcfd550c3d0a0488dfa245997824bea538c449192","size":2470,"expires_at":"2027-03-26T16:05:24Z"},{"id":17921249449,"name":"nemotron-competency-raw-outcome-51972586812","digest":"sha256:42370e8df0d5d0954f380504f6dfd4d3284eeff23880cd6a135b3c34c6f0861f","size":1480,"expires_at":"2027-03-26T16:05:24Z"}]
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
    all_=files[f"nemotron-competency-final-{RUN}"];s=contains(all_,"raw-start.json");r=contains(all_,"raw-outcome.json");q=contains(all_,"qualification.json")
    assert s==contains(files[f"nemotron-competency-raw-start-{RUN}"],"raw-start.json")
    assert r==contains(files[f"nemotron-competency-raw-outcome-{RUN}"],"raw-outcome.json")
    assert q==contains(files[f"nemotron-competency-qualification-{RUN}"],"qualification.json")
    assert not any("lean-start" in k or "lean-outcome" in k and "mock-lean" not in k for k in all_)
    assert s["head"]==HEAD and s["run"]==str(RUN) and s["gate"]["status"]=="ready"
    assert s["gate"]["quota"]["remaining"]==102 and s["gate"]["route"]["tag"]=="nvidia/nvfp4"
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
    assert not r["passed"] and not r["edit_observed"] and r["changed_paths_count"]==0 and r["usage"]["actual_outbound"]==4 and r["usage"]["unknown_usage"]==1 and r["usage"]["known_tokens"]==21005 and r["tool_counts"]["read"]["completed"]==7
    starts=[x for x in r["gateway"] if x["type"]=="outbound_start"];calls=[x for x in r["gateway"] if x["type"]=="call"];assert len(starts)==len(calls)==4 and [x["number"] for x in starts]==[1,2,3,4] and [x["number"] for x in calls]==[1,2,3,4]
    verified=[x for x in calls if type((x.get("usage") or {}).get("total_tokens")) is int];assert len(verified)==3 and sum(x["usage"]["total_tokens"] for x in verified)==21005
    assert all(x["model"]=="nvidia/nemotron-3.5-lightning:free" and x["provider"]=="Nvidia" and x["usage"]["cost"]==0 for x in verified)
    result={"run":RUN,"head":HEAD,"manifest":MANIFEST,"qualification":{"baseline":q["baseline"],"reference":q["reference"],"controls":controls},"raw":{"gate":s["gate"],"attempts":calls,"actual_outbound":4,"usage":r["usage"],"edit_observed":False,"tool_counts":r["tool_counts"],"public_success_reaches_model":False,"scope_valid":False,"seconds":r["seconds"],"passed":False,"local_refusals":sum(x["type"]=="local_refusal" for x in r["gateway"])},"lean":{"started":False},"scored":0,"verified":True}
    Path("audit-output").mkdir(exist_ok=True);Path("audit-output/audit.json").write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("NEMOTRON COMPETENCY AUDIT",json.dumps(result,sort_keys=True),flush=True)
if __name__=="__main__":main()
