import collections, concurrent.futures, hashlib, json, os, pathlib, subprocess, sys
from datetime import datetime, timezone
repo=os.environ["GITHUB_REPOSITORY"]
assert repo=="gustavomhss/HuGR-Lean"
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
base="6246fd95432c59e2afb1c11058702b5138a9e5b0"
archive="archive/branch-census-20261213"
archive_sha="d70f9f3a525504416a25fcf8f135b26aa3ee5bcd"
maintenance="codex/noise-campaign-source-20261213"
expected_plan="ce34d36a119ab2514fa8455f7a7af1486e96d47b9bb622e2d57fb41d37dd6e95"
def g(*a,input=None,env=None):return subprocess.check_output(["git",*a],input=input,env=env)
def ancestors(c):return set(g("rev-list",c).decode().splitlines())
def ancestor(a,b):return subprocess.run(["git","merge-base","--is-ancestor",a,b],capture_output=True).returncode==0
def exists(c):return subprocess.run(["git","cat-file","-e",c+"^{commit}"],capture_output=True).returncode==0
def canonical(d):return (json.dumps(d,sort_keys=True,separators=(",",":"),ensure_ascii=False)+"\n").encode()
def save(n,d):(out/n).write_text(json.dumps(d,indent=2,ensure_ascii=False)+"\n")
def api(path,pages=False):
    args=["gh","api"]
    if pages:args+=["--paginate","--slurp"]
    r=json.loads(subprocess.check_output(args+[path]))
    return [v for page in r for v in page] if pages else r
def refs():return {b[11:]:a for a,b in (l.split("\t") for l in g("ls-remote","--heads","origin").decode().splitlines())}
def holds():
    result={"main","delivery/github-ready",maintenance,archive}
    result.update(r["name"] for r in api("repos/"+repo+"/branches?per_page=100",True) if r["protected"])
    for p in api("repos/"+repo+"/pulls?state=open&per_page=100",True):
        for side in ("head","base"):
            v=p[side]
            if (v.get("repo") or {}).get("full_name")==repo:result.add(v["ref"])
    for status in ("queued","in_progress","waiting","requested","pending"):
        for page in range(1,11):
            runs=api(f"repos/{repo}/actions/runs?status={status}&per_page=100&page={page}")["workflow_runs"]
            result.update(r["head_branch"] for r in runs if (r.get("head_repository") or {}).get("full_name")==repo)
            if len(runs)<100:break
        else:raise RuntimeError("active workflow inventory incomplete")
    return result
before=refs()
assert len(before)==89 and before["delivery/github-ready"]==base and before[archive]==archive_sha
assert api("repos/"+repo)["default_branch"]=="delivery/github-ready"
prev=json.loads(g("show",archive_sha+":phase2-result.json"))
assert prev["after_count"]==89 and prev["second_pass_deleted"]==58 and prev["skipped"]==0
expected=dict(prev["remote_after"]);expected[archive]=archive_sha;expected[maintenance]=os.environ["GITHUB_SHA"]
assert before==expected,"remote refs changed after second pass"
rows=json.loads(g("show",archive_sha+":branches-reconciled.json"))
assert len(rows)==379
byname={r["name"]:r for r in rows}
assert all(ancestor(r["sha"],archive_sha) for r in rows)
manifest=pathlib.Path("scripts/branch-census-phase3.tsv").read_bytes()
assert hashlib.sha256(manifest).hexdigest()==expected_plan
plan=[dict(zip(("name","sha","proof"),l.split("\t"))) for l in manifest.decode().splitlines()]
assert len(plan)==56 and len({p["name"] for p in plan})==56
protected=holds()
guards={"ci/kubectl-v2-k3-live-20261207","ci/kubectl-v2-k3-live-20261207-r2","ci/structural-readable-meta-20261211","ci/structural-v38-owner-delegated-20261210","codex/lean-guarded-matched-live-e02aa33-20261207","codex/shell-capture-mode","feat/automatic-selection"}
assert guards<=before.keys()
for p in plan:
    n=p["name"];c=p["sha"];r=byname[n]
    assert r["sha"]==c==before[n] and r["cleanup"]=="KEEP_UNIQUE"
    assert n not in protected and n not in guards and ancestor(c,archive_sha)
    assert not n.startswith(("release/","publish/","automation/","ops/"))
    if p["proof"]=="HISTORICAL_EVIDENCE_ONLY":assert r["runtime_unmatched_paths"]==0
assert not subprocess.run(["git","diff","--quiet",before["integration/structural-promotion-20261208"],before["audit/structural-v39-meta-catalog-20261210"],"--","src"],capture_output=True).returncode
assert not subprocess.run(["git","diff","--quiet",before["codex/lean-gh-codex-hook-product-20261208"],before["codex/lean-gh-codex-hook-delivery-20261208"],"--","src",":(exclude)src/cli/MANUAL.md"],capture_output=True).returncode
(out/"phase3-plan.tsv").write_bytes(manifest)
(out/"WORK-REGISTER.md").write_bytes(pathlib.Path("scripts/branch-census-work-register.md").read_bytes())
def archive_commit(old,files,msg):
    env=dict(os.environ,GIT_INDEX_FILE=str(out/"archive-index"))
    (out/"archive-index").unlink(missing_ok=True)
    g("read-tree",old,env=env)
    for n in sorted(files):
        blob=g("hash-object","-w",str(out/n)).decode().strip()
        g("update-index","--add","--cacheinfo","100644,"+blob+","+n,env=env)
    tree=g("write-tree",env=env).decode().strip()
    (out/"archive-index").unlink(missing_ok=True)
    new=g("commit-tree",tree,"-p",old,input=(msg+"\n").encode()).decode().strip()
    g("push","--porcelain","--force-with-lease=refs/heads/"+archive+":"+old,"origin",new+":refs/heads/"+archive)
    assert refs().get(archive)==new
    return new

archive_plan=archive_commit(archive_sha,["phase3-plan.tsv","WORK-REGISTER.md"],"archive-only: consolidate completed research and preserve active work register")
assert all(ancestor(p["sha"],archive_plan) for p in plan)
def batch_delete(batch):
    args=["git","push","--porcelain","--atomic"]+["--force-with-lease=refs/heads/"+p["name"]+":"+p["sha"] for p in batch]+["origin"]+[":refs/heads/"+p["name"] for p in batch]
    x=subprocess.run(args,capture_output=True,text=True)
    if x.returncode==0:return [dict(**p,status="DELETED") for p in batch]
    if len(batch)>1:
        m=len(batch)//2;return batch_delete(batch[:m])+batch_delete(batch[m:])
    return [dict(**batch[0],status="SKIP",reason="push rejected",detail=(x.stderr+"\n"+x.stdout)[-1500:])]

receipts=[]
for i in range(0,len(plan),20):
    now=refs(); protected=holds()
    assert now["delivery/github-ready"]==base and now[archive]==archive_plan
    batch=[]
    for p in plan[i:i+20]:
        n=p["name"]
        if n in protected or n in guards or now.get(n)!=p["sha"] or n.startswith(("release/","publish/","automation/","ops/")):
            receipts.append(dict(**p,status="SKIP",reason="active, protected or concurrently changed"))
        else:batch.append(p)
    if batch:receipts+=batch_delete(batch)
    save("phase3-receipts.json",receipts)
after=refs()
assert after["delivery/github-ready"]==base and after[archive]==archive_plan
for r in receipts:
    if r["status"]=="DELETED" and r["name"] in after:r["status"]="RECREATED"
removed={r["name"] for r in receipts if r["status"]=="DELETED"}
assert set(after)==set(before)-removed,"unexpected concurrent ref change"
save("phase3-receipts.json",receipts)
result=dict(base_sha=base,original_count=379,before_count=len(before),after_count=len(after),first_pass_deleted=233,second_pass_deleted=58,third_pass_planned=len(plan),third_pass_deleted=len(removed),skipped=len(plan)-len(removed),deleted_by_proof=dict(collections.Counter(r["proof"] for r in receipts if r["status"]=="DELETED")),archive_ref=archive,archive_plan_commit=archive_plan,completed=datetime.now(timezone.utc).isoformat(),remote_after=after)
save("phase3-result.json",result)
lines=["# Residual references after third consolidation pass","",f"Delivery base: {base}. Original 379; now {len(after)} (including archive).",f"Third pass: {len(removed)} deleted, {len(plan)-len(removed)} skipped. No experimental code merged.","","[Active work register](WORK-REGISTER.md)","","| Reference | Exact tip | Role |","| --- | --- | --- |"]
for n,c in sorted(after.items()):
    role="archival history" if n==archive else "one-shot guard or distinct candidate" if n in guards else "retained protected or active reference"
    lines.append(f"| {n} | [{c[:12]}](https://github.com/{repo}/commit/{c}) | {role} |")
(out/"RESIDUAL.md").write_text("\n".join(lines)+"\n")
with (out/"WORK-REGISTER.md").open("a") as f:f.write(f"\n## Confirmed third-pass result\n\n{len(removed)} references deleted, {len(plan)-len(removed)} skipped; {len(after)} total remote refs. All original tips remain reachable. See [receipts](phase3-receipts.json) and [remaining refs](RESIDUAL.md).\n")
final=archive_commit(archive_plan,["RESIDUAL.md","WORK-REGISTER.md","phase3-receipts.json","phase3-result.json"],"archive-only: append final consolidation receipts and work register")
save("final-archive-ref.json",dict(branch=archive,sha=final))
assert refs()[archive]==final and refs()["delivery/github-ready"]==base
print(json.dumps({k:v for k,v in result.items() if k!="remote_after"}),flush=True)
