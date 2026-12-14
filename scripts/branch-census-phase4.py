"""Owner-authorized phase 4: delete only ten exact closed noise-campaign refs.
No product, archive, release, inference or unrelated ref modifications.
"""
import json, os, pathlib, subprocess, sys
repo=os.environ["GITHUB_REPOSITORY"]
assert repo=="gustavomhss/HuGR-Lean"
assert os.environ["GITHUB_REF"]=="refs/heads/codex/noise-campaign-source-20261213"
base="f84a0bcaca0ffcd0456f2b332a58b3648b4a1421"
archive="5121a705f6509b37e3f091946dc3faed17b1a3b2"
delivery_ref="delivery/github-ready"
archive_ref="archive/branch-census-20261213"
plan=[
  [
    "codex/noise-jest-json",
    "3b2b7bc27d17c6b28a57bc39b4cfd337b8219caa",
    "delivery"
  ],
  [
    "codex/noise-turbo",
    "4ab2c085d2ea94cdf95269585df01148bafcbed7",
    "delivery"
  ],
  [
    "codex/noise-docker",
    "65b1bc260b3ea3aa8ec55df37e9531ec16348be5",
    "delivery"
  ],
  [
    "codex/noise-integrated-20261213",
    "a5316987cb3662ad8fd7f305641b41c3cbec2a38",
    "delivery"
  ],
  [
    "benchmark/performance-ledger-v080",
    "d8b190f0af1943fd0d430ed4d17cacaf7bdbf73d",
    "archive"
  ],
  [
    "integration/structural-promotion-20261208",
    "135093ade072602c264e7ca158bd61971240653d",
    "archive"
  ],
  [
    "integration/native-hybrid-20261210",
    "c16f45c9811b98c407b2e490f2dd16412f5960d5",
    "archive"
  ],
  [
    "integration/structural-native-hybrid-20261210",
    "61c9aff1a2d5b361f7930fe179283941f92dde14",
    "archive"
  ],
  [
    "research/structural-state-counts-20261211",
    "e01727f82776ab1fc4db75929d6e5d7a1535d171",
    "archive"
  ],
  [
    "research/noise-editor-node-tap-pilot",
    "7805cb654b937edf431b49720e9f5cce295f1179",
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
assert len(plan)==10 and len({n for n,_,_ in plan})==10
before=refs();save("before.json",before)
assert before[delivery_ref]==base and before[archive_ref]==archive
assert before["codex/noise-campaign-source-20261213"]==os.environ["GITHUB_SHA"]
# All ten PRs were individually reconciled; check their actual closed states.
expected_prs=[236,237,244,246,247,253,273,274,275,276]
for number in expected_prs:
    p=get(f"repos/{repo}/pulls/{number}")
    assert p["state"]=="closed", (number,p["state"])
    matching=[x for x in plan if x[0]==p["head"]["ref"]]
    assert len(matching)==1 and matching[0][1]==p["head"]["sha"],number
    assert p["merged"]==(number>=273),number
protected=holds()
save("plan.json",{"delivery":base,"archive":archive,"exact_refs":plan,"held":sorted(protected)})
for name,sha,target in plan:
    assert name not in protected and before.get(name)==sha,name
    assert not name.startswith(("release/","publish/","automation/","ops/","ci/","archive/")),name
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
receipt={"before_count":len(before),"after_count":len(after),"deleted":[{"branch":n,"sha":s,"retained_in":target} for n,s,target in plan],"delivery_unchanged":True,"archive_unchanged":True}
save("phase4-result.json",receipt)
print(json.dumps(receipt),flush=True)
