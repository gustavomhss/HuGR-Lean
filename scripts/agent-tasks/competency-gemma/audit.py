"""Secretless audit of immutable competency artifacts. No model transport or credentials."""
import hashlib,io,json,os,urllib.request,urllib.error,urllib.parse,zipfile
from pathlib import Path

REPO="gustavomhss/HuGR-Lean";RUN=51990063403;HEAD="9db2807997fee25ecba8aac4b58d60422f844dcd"
MANIFEST=[{"id":17929020459,"name":"gemma-competency-qualification-51990063403","digest":"sha256:22ba405fa58fa33a18c0734a9f66af0751d982a1f5746d920b5b0693549ec9e0","size":2462,"expires_at":"2027-03-26T18:29:45Z"},{"id":17928712487,"name":"gemma-competency-raw-outcome-51990063403","digest":"sha256:a964086bb1aef0da3a228160a1301f7b95ebc2d6e3c3f95875647e578ac87ef5","size":876,"expires_at":"2027-03-26T18:29:45Z"},{"id":17928667536,"name":"gemma-competency-final-51990063403","digest":"sha256:5c9f63973e79bf8ba32da796f46ba4d67b3dee38f1434a4d63ec874d4352ed37","size":4064,"expires_at":"2027-03-26T18:29:45Z"},{"id":17928517167,"name":"gemma-competency-raw-start-51990063403","digest":"sha256:12f04e95fcb38e1d47feb005db17e3bb4586913b4ca314d54337d1f956719e45","size":770,"expires_at":"2027-03-26T18:29:45Z"}]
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
    all_=files[f"gemma-competency-final-{RUN}"];s=contains(all_,"raw-start.json");r=contains(all_,"raw-outcome.json");q=contains(all_,"qualification.json")
    assert s==contains(files[f"gemma-competency-raw-start-{RUN}"],"raw-start.json")
    assert r==contains(files[f"gemma-competency-raw-outcome-{RUN}"],"raw-outcome.json")
    assert q==contains(files[f"gemma-competency-qualification-{RUN}"],"qualification.json")
    assert not any("lean-start" in k or "lean-outcome" in k and "mock-lean" not in k for k in all_)
    assert s["head"]==HEAD and s["run"]==str(RUN) and s["gate"]["status"]=="ready"
    assert s["gate"]["quota"]["remaining"]==94 and s["gate"]["route"]["tag"]=="google-ai-studio"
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
    assert not r["passed"] and not r["edit_observed"] and r["changed_paths_count"]==0 and r["usage"]["actual_outbound"]==1 and r["usage"]["unknown_usage"]==1 and r["usage"]["known_tokens"]==0 and not r["tool_counts"]
    starts=[x for x in r["gateway"] if x["type"]=="outbound_start"];calls=[x for x in r["gateway"] if x["type"]=="call"];assert len(starts)==len(calls)==1 and starts[0]["number"]==calls[0]["number"]==1
    result={"run":RUN,"head":HEAD,"manifest":MANIFEST,"qualification":{"baseline":q["baseline"],"reference":q["reference"],"controls":controls},"raw":{"gate":s["gate"],"attempts":calls,"actual_outbound":1,"usage":r["usage"],"edit_observed":False,"tool_counts":r["tool_counts"],"public_success_reaches_model":False,"scope_valid":False,"seconds":r["seconds"],"passed":False,"local_refusals":sum(x["type"]=="local_refusal" for x in r["gateway"])},"lean":{"started":False},"scored":0,"verified":True}
    Path("audit-output").mkdir(exist_ok=True);Path("audit-output/audit.json").write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("GEMMA COMPETENCY AUDIT",json.dumps(result,sort_keys=True),flush=True)
if __name__=="__main__":main()
