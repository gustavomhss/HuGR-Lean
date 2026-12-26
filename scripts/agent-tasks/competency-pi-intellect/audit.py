"""Read-only independent ZIP-byte audit; no provider credentials or inference."""
import hashlib,io,json,os,urllib.request,urllib.error,urllib.parse,zipfile
from pathlib import Path
REPO="gustavomhss/HuGR-Lean";RUN=52000161053;HEAD="79a7ff88ac09ec006110aa7c4e94e77458280ca0"
MANIFEST=[{"id":17932667178,"name":"pi-intellect-qualification-52000161053","digest":"sha256:a9231ec61112e0b42005fa155090325158807fb8c5df273f8aceacb7bb7c07d6","size":1803,"expires_at":"2027-03-26T19:54:05Z"},{"id":17932587455,"name":"pi-intellect-raw-outcome-52000161053","digest":"sha256:a03533f70c1fdbdab8492182dfe9cacb41e1a8bb2c94a3bfd9a50bc655f9c062","size":2037,"expires_at":"2027-03-26T19:54:05Z"},{"id":17932581764,"name":"pi-intellect-final-52000161053","digest":"sha256:40677d4c9fd36c7203d5d42d1c4ea2af062a4cce28e74778d75110caf35d1239","size":7846,"expires_at":"2027-03-26T19:54:05Z"},{"id":17931993445,"name":"pi-intellect-raw-start-52000161053","digest":"sha256:efe9e1f018675dd0b30297fe8a7ffc8de9e4e0a4311f6da7998037d48091e2a1","size":729,"expires_at":"2027-03-26T19:54:05Z"}]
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
    all_=files[f"pi-intellect-final-{RUN}"];s=contains(all_,"raw-start.json");r=contains(all_,"raw-outcome.json");q=contains(all_,"qualification.json")
    assert s==contains(files[f"pi-intellect-raw-start-{RUN}"],"raw-start.json")
    assert r==contains(files[f"pi-intellect-raw-outcome-{RUN}"],"raw-outcome.json")
    assert q==contains(files[f"pi-intellect-qualification-{RUN}"],"qualification.json")
    assert not any(k in all_ for k in ("lean-start.json","lean-outcome.json"))
    assert s["head"]==HEAD and s["run"]==str(RUN) and s["gate"]["status"]=="ready"
    assert s["gate"]["route"]["tag"]=="primeintellect/mxfp8" and s["gate"]["route"]["provider_name"]=="PrimeIntellect"
    assert q["passed"] and q["reference"]["passed"] and not q["baseline"]["passed"]
    assert q["baseline"]["public"]["counts"]["passed"]==18 and q["baseline"]["hidden"]["counts"]["passed"]==18
    assert q["reference"]["public"]["counts"]["passed"]==19 and q["reference"]["hidden"]["counts"]["passed"]==21
    assert q["mock-deny"]["passed"] and q["mock-raw"]["passed"] and q["mock-lean"]["passed"]
    controls={}
    for arm in ("raw","lean"):
        v=contains(all_,f"mock-{arm}-outcome.json")
        assert v["passed"] and v["tool_counts"]["edit"]["completed"]==1 and v["tool_counts"]["bash"]["completed"]==2
        assert v["base_unchanged"] and v["manifest_reaches_model"] and v["public_success_reaches_model"]
        h=next(x for x in v["hook_receipts"] if x["command"]=="workspace_manifest")
        hashes={x["sha256"] for y in v["gateway"] for x in y.get("tool_messages",[])}
        assert h["shown_sha256"] in hashes and h["before"]==6647
        if arm=="lean":assert h["after"]==5549 and h["recovered"] and h["raw_sha256"]==h["recall_sha256"]
        else:assert h["after"]==h["before"] and h["raw_sha256"]==h["shown_sha256"]
        controls[arm]=h
    assert not r["passed"] and r["base_unchanged"] and not r["edit_observed"] and not r["scope_valid"] and r["manifest_reaches_model"] and not r["public_success_reaches_model"]
    starts=[x for x in r["gateway"] if x["type"]=="outbound_start"];calls=[x for x in r["gateway"] if x["type"]=="call"]
    assert len(starts)==len(calls)==4 and [x["number"] for x in starts]==list(range(1,5)) and [x["number"] for x in calls]==list(range(1,5))
    known=[x for x in calls if type((x.get("usage") or {}).get("total_tokens")) is int]
    assert len(known)==3 and sum(x["usage"]["total_tokens"] for x in known)==14143 and all(x["stream_trace"]["terminal_done"] and x["usage"]["cost"]==0 for x in known)
    assert r["usage"]["actual_outbound"]==4 and r["usage"]["unknown_usage"]==1 and r["usage"]["known_tokens"]==14143 and r["usage"]["known_cost"]==0
    result={"run":RUN,"head":HEAD,"manifest":MANIFEST,"qualification":q,"control_manifest":controls,"raw_start":s,"raw":r,"lean":{"started":False},"scored":0,"verified":True}
    Path("audit-output").mkdir(exist_ok=True);Path("audit-output/audit.json").write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("PI INTELLECT AUDIT",json.dumps(result,sort_keys=True),flush=True)
if __name__=="__main__":main()
