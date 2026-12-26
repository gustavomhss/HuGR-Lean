"""Secretless audit of immutable competency artifacts. No model transport or credentials."""
import hashlib,io,json,os,urllib.request,urllib.error,urllib.parse,zipfile
from pathlib import Path

REPO="gustavomhss/HuGR-Lean";RUN=51995462823;HEAD="e3162d668a5017bbad79f2b9a45f316acbbb2864"
MANIFEST=[{"id":17931090907,"name":"directed-competency-raw-outcome-51995462823","digest":"sha256:eef2efd1599b4b5295bc890f499cb5cdbc92b1a70ba5ecb7d4195b67ff137bf6","size":3739,"expires_at":"2027-03-26T19:14:30Z"},{"id":17930937152,"name":"directed-competency-final-51995462823","digest":"sha256:9e5e714bb04f169a10d4983ca57fe0b0c67d02deb2ffae1bf0210e0693f91319","size":8325,"expires_at":"2027-03-26T19:14:30Z"},{"id":17930886961,"name":"directed-competency-raw-start-51995462823","digest":"sha256:10beac8a2f3b2ac37601f8e92bb21a36305095e7024745df51cf297c09e0758f","size":800,"expires_at":"2027-03-26T19:14:30Z"},{"id":17930856162,"name":"directed-competency-qualification-51995462823","digest":"sha256:dc8687366c296c594ee25e7a37b3318e069b6473268966176162757590eba640","size":3830,"expires_at":"2027-03-26T19:14:30Z"}]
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
    all_=files[f"directed-competency-final-{RUN}"];s=contains(all_,"raw-start.json");r=contains(all_,"raw-outcome.json");q=contains(all_,"qualification.json")
    assert s==contains(files[f"directed-competency-raw-start-{RUN}"],"raw-start.json")
    assert r==contains(files[f"directed-competency-raw-outcome-{RUN}"],"raw-outcome.json")
    assert q==contains(files[f"directed-competency-qualification-{RUN}"],"qualification.json")
    assert not any("lean-start" in k or "lean-outcome" in k and "mock-lean" not in k for k in all_)
    assert s["head"]==HEAD and s["run"]==str(RUN) and s["gate"]["status"]=="ready"
    assert s["gate"]["quota"]["remaining"]==82 and s["gate"]["route"]["tag"]=="recursive/bf16"
    assert q["passed"] and q["reference"]["passed"] and not q["baseline"]["passed"]
    assert q["reference"]["public"]["pass"]==21 and q["reference"]["hidden"]["pass"]==78 and q["shell_denial"]["passed"]
    deny=contains(all_,"mock-deny-outcome.json");assert deny["passed"] and deny["denial_observed"] and deny["changed_paths_count"]==0 and deny["tool_counts"]["bash"]["completed"]==0
    controls={}
    for arm in ("raw","lean"):
        v=contains(all_,f"mock-{arm}-outcome.json");assert v["passed"] and v["tool_counts"]["edit"]["completed"]==1 and v["tool_counts"]["bash"]["completed"]==1 and sum(x["type"]=="mock_stream" and x["trace"].get("terminal_done") for x in v["gateway"])==3
        h=v["hook_receipts"][0];hashes={x["sha256"] for y in v["gateway"] for x in y.get("tool_messages",[])}
        assert h["shown_sha256"] in hashes
        if arm=="lean":assert h["recovered"] and h["raw_sha256"]==h["recall_sha256"] and h["after"]<h["before"]
        else:assert h["before"]==h["after"] and h["raw_sha256"]==h["shown_sha256"]
        controls[arm]={"bytes_before":h["before"],"bytes_after":h["after"],"recovery_verified":h["recovered"],"model_bound_hash":h["shown_sha256"],"tool_counts":v["tool_counts"]}
    assert not r["passed"] and not r["edit_observed"] and r["changed_paths_count"]==0 and r["usage"]["actual_outbound"]==12 and r["usage"]["unknown_usage"]==0 and r["usage"]["known_tokens"]==203638 and r["tool_counts"]["read"]["completed"]==6 and r["tool_counts"]["glob"]["completed"]==4 and r["tool_counts"]["grep"]["completed"]==3 and r["tool_counts"]["bash"]["completed"]==0 and r["tool_counts"]["bash"]["other"]==1
    starts=[x for x in r["gateway"] if x["type"]=="outbound_start"];calls=[x for x in r["gateway"] if x["type"]=="call"];assert len(starts)==len(calls)==12 and [x["number"] for x in starts]==list(range(1,13)) and [x["number"] for x in calls]==list(range(1,13))
    verified=[x for x in calls if type((x.get("usage") or {}).get("total_tokens")) is int];assert len(verified)==12 and sum(x["usage"]["total_tokens"] for x in verified)==203638 and all(x["stream_trace"].get("terminal_done") is True and x["usage"]["completion_tokens"]<=4096 for x in verified)
    refusals=[x for x in r["gateway"] if x["type"]=="local_refusal"];assert refusals and all(x["used"]==12 for x in refusals)
    assert all(x["model"]=="recursive/flint-v1.1:free" and x["provider"]=="Recursive" and x["usage"]["cost"]==0 for x in verified)
    result={"run":RUN,"head":HEAD,"manifest":MANIFEST,"qualification":{"baseline":q["baseline"],"reference":q["reference"],"controls":controls,"shell_denial":q["shell_denial"]},"raw":{"gate":s["gate"],"attempts":calls,"actual_outbound":12,"usage":r["usage"],"edit_observed":False,"tool_counts":r["tool_counts"],"public_success_reaches_model":False,"scope_valid":False,"seconds":r["seconds"],"passed":False,"local_refusals":refusals},"lean":{"started":False},"scored":0,"verified":True}
    Path("audit-output").mkdir(exist_ok=True);Path("audit-output/audit.json").write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("DIRECTED COMPETENCY AUDIT",json.dumps(result,sort_keys=True),flush=True)
if __name__=="__main__":main()
