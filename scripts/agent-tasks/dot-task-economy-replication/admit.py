"""Read-only admission of three independently qualified task fixtures, no inference."""
import os,sys,json,hashlib,io,zipfile,urllib.request,urllib.error,urllib.parse
from pathlib import Path
ROOT=Path(__file__).resolve().parent
PRIOR=Path(os.environ["GITHUB_WORKSPACE"])/"prior326"
sys.path.insert(0,str(PRIOR/"scripts/agent-tasks/dot-initial-context"))
import runtime as r
T=next(t for t in json.loads((ROOT/"tasks.json").read_text()) if t["id"]==os.environ["TASK_ID"])
A=next(a for a in json.loads((ROOT/"qualification-manifest.json").read_text()) if a["task_id"]==T["id"])
BASE=Path(os.environ["GITHUB_WORKSPACE"])/"source-base";FIX=Path(os.environ["GITHUB_WORKSPACE"])/"source-fix"
OUT=Path(os.environ["RUNNER_TEMP"])/"task-economy-repl"/"results";OUT.mkdir(parents=True,exist_ok=True)
def sha(b):return hashlib.sha256(b).hexdigest()
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):return None
def get_zip(a):
    req=urllib.request.Request(f"https://api.github.com/repos/gustavomhss/HuGR-Lean/actions/artifacts/{a['id']}/zip",
        headers={"Authorization":"Bearer "+os.environ["GH_TOKEN"],"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"})
    try:
        with urllib.request.build_opener(NoRedirect()).open(req,timeout=30) as f:b=f.read(1000000)
    except urllib.error.HTTPError as e:
        if e.code!=302:raise RuntimeError("artifact status "+str(e.code))
        loc=e.headers["Location"];p=urllib.parse.urlparse(loc);assert p.scheme=="https" and p.hostname and not p.username and not p.password
        with urllib.request.urlopen(urllib.request.Request(loc),timeout=30) as f:b=f.read(1000000)
    assert len(b)==a["size"] and "sha256:"+sha(b)==a["digest"]
    z=zipfile.ZipFile(io.BytesIO(b));out={}
    for n in z.namelist():
        if n.endswith("/"):continue
        assert n.endswith(".json") and "/" not in n and n not in out and z.getinfo(n).file_size<=2000000
        out[n]=json.loads(z.read(n))
    return out
def capcheck(c):
    raw=c["raw"].encode();assert sha(raw)==c["record"]["sha256"] and len(raw)==c["record"]["bytes"]
    assert set(c["views"])=={"raw","rtk","lean-cli","lean-mcp"}
    for a,v in c["views"].items():
        assert v["raw_sha256"]==sha(raw) and v["shown_sha256"]==sha(v["shown"].encode()) and len(v["shown"].encode())==v["shown_bytes"]
        if a.startswith("lean") and v["transformed"]:assert v["native_full_verified"] and v["native_full_sha256"]==sha(raw)
def summary(c):
    return {"record":c["record"],"views":{a:{k:v for k,v in s.items() if k not in ("shown","native_full_text")} for a,s in c["views"].items()}}
def main():
    assert r.command("git","-C",str(BASE),"rev-parse","HEAD")==T["base"] and r.command("git","-C",str(FIX),"rev-parse","HEAD")==T["fixed"]
    z=get_zip(A);q=z["qualification.json"]
    assert q["task_id"]==T["id"] and q["head"]==A["head"] and int(q["run"])==A["run"] and q["base"]==T["base"]
    root=Path(os.environ["RUNNER_TEMP"])/"admitted-source";assert r.archive(BASE,T["base"],root)==q["base_tree"]
    if T["language"]=="node":
        assert q["qualified"] and not q["baseline_public"]["success"] and not q["baseline_hidden"]["success"] and q["reference_public"]["success"] and q["reference_hidden"]["success"] and q["reference_typecheck"]["exit"]==0
        assert r.overlay(T["visible"],BASE,FIX,root)==q["public_fixture"]
        assert sha((root/T["sources"][0]).read_bytes())==q["source_sha256"]
        assert sha((FIX/T["sources"][0]).read_bytes())==q["reference_sources"][T["sources"][0]]
        pre=[z["preflight.json"]];repro=z["repro.json"]
        preread=["src","tests","scripts"]
        ext={".ts",".tsx",".mjs",".js",".md"}
    else:
        assert not q["qualified"] and any(not x["success"] for x in q["baseline_public"]) and all(x["success"] for x in q["reference_public"]+q["reference_hidden"])
        target=root/T["public_fixture"];assert not target.exists();target.write_bytes((ROOT/"fixtures"/T["snippet"]).read_bytes())
        assert sha(target.read_bytes())==q["public_fixture"][T["public_fixture"]]
        for s in T["sources"]:assert sha((root/s).read_bytes())==q["source_sha256"][s] and sha((FIX/s).read_bytes())==q["reference_sources"][s]
        pre=z["preflight.json"];repro=z["repro.json"]
        preread=["pkg/cmd/event","api","pkg/httpmock"]
        ext={".go",".md"}
    for c in pre+[repro]:capcheck(c)
    assert all(c["record"]["success"] for c in pre) and not repro["record"]["success"]
    # Only the pristine pre-fix source and explicitly visible fixture. Never package historical fix/hidden tests.
    sources={}
    for d in preread:
        for p in sorted((root/d).rglob("*")):
            if p.is_file() and not p.is_symlink() and p.suffix in ext and p.stat().st_size<=200000:
                rel=str(p.relative_to(root));sources[rel]=p.read_text(encoding="utf-8")
    assert set(T["sources"])<=set(sources)
    source_hashes={p:sha(s.encode()) for p,s in sources.items()}
    res={"task_id":T["id"],"admitted":True,"language":T["language"],"source_artifact":A,"source_files":len(sources),
         "source_hashes":source_hashes,"preflight":[summary(c) for c in pre],"repro":summary(repro),"qualification":q,
         "material_gate_required":False}
    r.write(OUT/"admission.json",res)
    r.write(OUT/"source-pack.json",sources)
    print("TASK REPL ADMISSION "+json.dumps({"task":T["id"],"admitted":True,"language":T["language"],"source_files":len(sources),"preflight_captures":len(pre),"repro_exit":repro["record"]["exit"],"original_artifact":A["id"],"source_pack_sha256":sha((OUT/"source-pack.json").read_bytes())},sort_keys=True),flush=True)
if __name__=="__main__":main()
