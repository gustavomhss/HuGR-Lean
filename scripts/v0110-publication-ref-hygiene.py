"""Owner-authorized v0.11.0 closeout: remove three exact redundant branch refs.
No product, archive, tag, package, release asset, inference or unrelated ref modifications.
"""
import json, os, pathlib, subprocess, sys
repo=os.environ["GITHUB_REPOSITORY"]
assert repo=="gustavomhss/HuGR-Lean"
assert os.environ["GITHUB_REF"]=="refs/heads/codex/noise-campaign-source-20261213"
base="74a58cfb9ffc93a8e83f9c90c4cfed3492a41c57"
archive="6e310c8251c4c8518941e33304a2e490b53eae10"
delivery_ref="delivery/github-ready"
archive_ref="archive/branch-census-20261213"
plan=[
  [
    "release/v0.11.0-noise-closeout-20261213",
    "aab6b3b74237aa1db47afe2dbb6b58ab65837328",
    "delivery"
  ],
  [
    "publish/readable-noise-v0110",
    "9c1a3f1311f81ff54c8a3c5231805c55e60285c0",
    "archive"
  ],
  [
    "automation/lean-v0110-readback-recovery-20261214",
    "c6f7d670db93f44f59c65ac89f46ba57ea3e618d",
    "archive"
  ]
]
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
def git(*args):
    return subprocess.check_output(["git",*args],text=True).strip()
def get(path,pages=False):
    args=["gh","api"]+(["--paginate","--slurp"] if pages else [])+[path]
    data=json.loads(subprocess.check_output(args))
    return [item for page in data for item in page] if pages else data
def refs():
    return {name.removeprefix("refs/heads/"):sha for sha,name in (line.split("\t") for line in git("ls-remote","--heads","origin").splitlines())}
def ancestor(a,b):
    return subprocess.run(["git","merge-base","--is-ancestor",a,b],capture_output=True).returncode==0
def holds():
    protected={delivery_ref,archive_ref,"main","codex/noise-campaign-source-20261213"}
    protected.update(b["name"] for b in get("repos/"+repo+"/branches?per_page=100",True) if b["protected"])
    for p in get("repos/"+repo+"/pulls?state=open&per_page=100",True):
        for side in ("base","head"):
            v=p[side]
            if (v.get("repo") or {}).get("full_name")==repo:protected.add(v["ref"])
    for status in ("queued","in_progress","waiting","requested","pending"):
        for page in range(1,11):
            runs=get(f"repos/{repo}/actions/runs?status={status}&per_page=100&page={page}")["workflow_runs"]
            protected.update(v["head_branch"] for v in runs if (v.get("head_repository") or {}).get("full_name")==repo)
            if len(runs)<100:break
        else:raise RuntimeError("Incomplete active-run inventory")
    return protected
def save(name,value):
    (out/name).write_text(json.dumps(value,indent=2,sort_keys=True)+"\n")
assert git("rev-parse","HEAD")==os.environ["GITHUB_SHA"]
assert get("repos/"+repo)["default_branch"]==delivery_ref
assert len(plan)==3 and len({n for n,_,_ in plan})==3
before=refs();save("before.json",before)
assert before[delivery_ref]==base and before[archive_ref]==archive
assert before["codex/noise-campaign-source-20261213"]==os.environ["GITHUB_SHA"]
# Check the integrated release PR and completed helper runs before deleting refs.
p=get(f"repos/{repo}/pulls/277")
assert p["state"]=="closed" and p["merged"] and p["merge_commit_sha"]==base
assert p["head"]["ref"]==plan[0][0] and p["head"]["sha"]==plan[0][1]
for run_id,sha in [(49301775186,plan[1][1]),(49315285582,plan[2][1])]:
    run=get(f"repos/{repo}/actions/runs/{run_id}")
    assert run["status"]=="completed" and run["conclusion"]=="success" and run["head_sha"]==sha
tag=get(f"repos/{repo}/git/ref/tags/v0.11.0")
assert tag["object"]["sha"]==base and tag["object"]["type"]=="commit"
rel=get(f"repos/{repo}/releases/tags/v0.11.0")
assert rel["id"]==481817108 and not rel["draft"] and not rel["prerelease"]
assert any(a["name"]=="hugr-lean-0.11.0.tgz" and a["size"]==446779 and a["digest"]=="sha256:7c13a0d66642acf8a4306c72a6470d76d6f844b329b925127c7d86035430071a" for a in rel["assets"])
protected=holds()
save("plan.json",{"delivery":base,"archive":archive,"exact_refs":plan,"held":sorted(protected)})
for name,sha,target in plan:
    assert name not in protected and before.get(name)==sha,name
    assert name in {n for n,_,_ in plan},name
    assert ancestor(sha,base if target=="delivery" else archive),name
now=refs()
assert now[delivery_ref]==base and now[archive_ref]==archive
assert all(now.get(n)==s for n,s,_ in plan)
assert not (holds() & {n for n,_,_ in plan}),"Ref became active/protected"
args=["git","push","--porcelain","--atomic"]+["--force-with-lease=refs/heads/"+name+":"+sha for name,sha,_ in plan]+["origin"]+[":refs/heads/"+name for name,_,_ in plan]
result=subprocess.run(args,capture_output=True,text=True)
save("push.json",{"returncode":result.returncode,"stdout":result.stdout,"stderr":result.stderr})
assert result.returncode==0,"Atomic deletion rejected"
after=refs();save("after.json",after)
assert after[delivery_ref]==base and after[archive_ref]==archive
assert all(name not in after for name,_,_ in plan)
assert get(f"repos/{repo}/git/ref/tags/v0.11.0")==tag
assert get(f"repos/{repo}/releases/tags/v0.11.0")["id"]==rel["id"]
receipt={"before_count":len(before),"after_count":len(after),"deleted":[{"branch":n,"sha":s,"retained_in":target} for n,s,target in plan],"delivery_unchanged":True,"archive_unchanged":True}
save("v0110-ref-cleanup-result.json",receipt)
print(json.dumps(receipt),flush=True)
