import collections, concurrent.futures, hashlib, json, os, pathlib, subprocess, sys
from datetime import datetime, timezone
repo=os.environ["GITHUB_REPOSITORY"]
assert repo=="gustavomhss/HuGR-Lean"
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
base="6246fd95432c59e2afb1c11058702b5138a9e5b0"
archive="archive/branch-census-20261213"
archive_sha="83cec1b9d066f0e6b8519a4744614750f7c1ad00"
maintenance="codex/noise-campaign-source-20261213"
expected_plan="33e49e81e7d931852641b41c49343b65292dd1a4e06b0216fc9249c967aafc51"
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
assert before["delivery/github-ready"]==base and before[archive]==archive_sha
assert api("repos/"+repo)["default_branch"]=="delivery/github-ready"
rows=json.loads(g("show",archive_sha+":branches-reconciled.json"))
prs=json.loads(g("show",archive_sha+":pulls.json"))
assert len(rows)==379
byname={r["name"]:r for r in rows}
tips=sorted({r["sha"] for r in rows})
assert all(ancestor(c,archive_sha) for c in tips)
trees=dict(line.split() for line in g("log","--format=%H %T","--stdin",input=("\n".join(tips)+"\n").encode()).decode().splitlines())
base_anc=ancestors(base);bt=collections.defaultdict(list)
for c in base_anc:bt[trees[c]].append(c)
anchors={c:("main_tree",sorted(bt[t])[0]) for c,t in trees.items() if c not in base_anc and t in bt}
for p in prs:
    h=p["head_sha"]
    if p["merged_at"] and p["merge_commit_sha"] in base_anc and exists(h) and h not in base_anc:anchors[h]=("merged_pr",str(p["number"]))
known=set(base_anc)
for c in anchors:known.update(ancestors(c))
while True:
    kt=collections.defaultdict(list)
    for c in known:kt[trees[c]].append(c)
    more={c:("equivalent_integrated_tree",sorted(kt[t])[0]) for c,t in trees.items() if c not in known and t in kt}
    if not more:break
    anchors.update(more)
    for c in more:known.update(ancestors(c))
commits=g("rev-list","--no-merges","--stdin",input=("\n".join(tips)+"\n").encode()).decode().splitlines()
def ph(c):
    raw=g("show","--pretty=format:","--no-ext-diff","--full-index","--binary","--no-renames",c)
    return c,hashlib.sha256(raw).hexdigest() if raw else None
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as e:hh=dict(e.map(ph,commits))
kp={hh[c] for c in known if hh.get(c)}
ledger=g("show",base+":docs/NATIVE-COVERAGE-CAMPAIGN.md").decode()
assert "Supersedes old-main scaffold" in ledger and "fixture-only source imports" in ledger
assert any(p["number"]==129 and p["merged_at"] and p["merge_commit_sha"] in base_anc for p in prs)
plan=[];details=[];unresolved=[]
for r in rows:
    if r["cleanup"]!="KEEP_UNIQUE":continue
    n=r["name"];c=r["sha"]
    delta=g("rev-list",c,"--not",*sorted(set(anchors)|{base})).decode().splitlines()
    unmatched=[x for x in delta if x not in hh or (hh[x] is not None and hh[x] not in kp)]
    paths=sorted({p.decode("utf-8","surrogateescape") for x in delta for p in g("diff-tree","--no-commit-id","--name-only","-r","-z",x).split(b"\0") if p})
    prod=[p for p in paths if not p.startswith(("fixtures/","tests/","docs/","scripts/",".github/"))]
    reason=None
    if c in known:reason="EQUIVALENT_HISTORY"
    elif not unmatched:reason="EQUIVALENT_HISTORY_EXACT_PATCH"
    elif n=="campaign/native-coverage-plan":
        assert c.startswith("4d10e964") and "4d10e96" in ledger
        reason="ARCHIVE_SUPERSEDED_SCAFFOLD"
    elif r["family"]=="Native coverage and runners" and n.startswith(("campaign/","capture/")) and not prod:
        reason="ARCHIVE_NATIVE_CAPTURE_ONLY"
    row=dict(name=n,sha=c,unique_commits=delta,unique_changed_paths=paths,distinct_non_evidence_paths=prod,unmatched_exact_patch_commits=unmatched)
    if reason:
        plan.append(dict(name=n,sha=c,proof=reason));details.append(dict(**row,proof=reason))
    else:unresolved.append(row)
plan.sort(key=lambda x:x["name"]);pd=dict(base_sha=base,branches=plan)
(out/"phase2-plan.json").write_bytes(canonical(pd))
assert len(plan)==58 and hashlib.sha256(canonical(pd)).hexdigest()==expected_plan,"second plan differs from reviewed exact local plan"
save("phase2-reconciliation.json",dict(equivalent_history_anchors=anchors,removals=details,remaining_distinct=unresolved,
    distinction="Evidence-only native refs are consolidated into archive; not all historical captures were imported into product. Superseded scaffold is not a claim that its implementation shipped."))
# Original archive already anchors all tips. Append the exact plan before
# deleting refs, and never change any product file or target branch.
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
archive_plan=archive_commit(archive_sha,["phase2-plan.json","phase2-reconciliation.json"],"archive-only: reconcile squash histories and native capture-only branches")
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
    now=refs(); protected=holds();assert now["delivery/github-ready"]==base and now[archive]==archive_plan
    batch=[]
    for p in plan[i:i+20]:
        n=p["name"]
        if n in protected or now.get(n)!=p["sha"] or n.startswith(("release/","publish/","automation/","ops/")):
            receipts.append(dict(**p,status="SKIP",reason="active, protected or concurrently changed"))
        else:batch.append(p)
    if batch:receipts+=batch_delete(batch)
    save("phase2-receipts.json",receipts)
after=refs();assert after["delivery/github-ready"]==base and after[archive]==archive_plan
for r in receipts:
    if r["status"]=="DELETED" and r["name"] in after:r["status"]="RECREATED"
removed={r["name"] for r in receipts if r["status"]=="DELETED"}
save("phase2-receipts.json",receipts)
groups=collections.defaultdict(list)
for n in sorted(set(after)-{archive}):
    if n in byname:groups[byname[n]["family"]].append(byname[n])
lines=["# Consolidated residual register — after both cleanup passes","",f"Delivery base: {base}.","",
       "No experimental product code has been merged. Closed or superseded capture-only histories have been consolidated into this archival branch. Original commits and paths are recoverable; this is not a claim that every historic fixture shipped.",
       "",f"Original refs: 379. First pass removed 233. Second pass removed {len(removed)}. Remote refs now: {len(after)} (including this archive).",
       "", "| Family | Retained references | Distinct histories to reconcile | Open PR heads |","| --- | ---: | ---: | ---: |"]
for f,rs in sorted(groups.items()):
    lines.append(f"| {f} | {len(rs)} | {sum(r['cleanup']=='KEEP_UNIQUE' for r in rs)} | {sum(any(p['state']=='open' for p in r['prs']) for r in rs)} |")
lines+=["","## Active product and research PRs",""]
for p in sorted((p for p in prs if p["state"]=="open"),key=lambda x:x["number"]):
    lines.append(f"- [#{p['number']} — {p['title']}](https://github.com/{repo}/pull/{p['number']}) — {p['head']} @ {p['head_sha'][:12]}")
lines+=["","## Retained distinct histories","","These are candidates or evidence to reconcile, NOT a list of missing features. Native capture-only lanes are no longer separate working refs. Preserve explicit HOLD decisions, published product evidence and negative economic results.",""]
for f,rs in sorted(groups.items()):
    lines+=["",f"### {f}","","| Reference / original tip | Role | PRs |","| --- | --- | --- |"]
    for r in rs:
        n=r["name"];c=r["sha"];links=" ".join(f"[#{p['number']}](https://github.com/{repo}/pull/{p['number']}) ({p['state']})" for p in r["prs"]) or "—"
        role="retained provenance or active reference" if r["hold"] else "distinct history — reconcile"
        lines.append(f"| {n} / [{c[:12]}](https://github.com/{repo}/commit/{c}) | {role} | {links} |")
(out/"RESIDUAL.md").write_text("\n".join(lines)+"\n")
result=dict(base_sha=base,original_count=379,before_count=len(before),after_count=len(after),first_pass_deleted=233,second_pass_planned=len(plan),second_pass_deleted=len(removed),skipped=len(plan)-len(removed),
            deleted_by_proof=dict(collections.Counter(r["proof"] for r in receipts if r["status"]=="DELETED")),
            remaining_distinct=sum(byname[n]["cleanup"]=="KEEP_UNIQUE" for n in after if n in byname),archive_ref=archive,archive_plan_commit=archive_plan,completed=datetime.now(timezone.utc).isoformat(),remote_after=after)
save("phase2-result.json",result)
final=archive_commit(archive_plan,["RESIDUAL.md","phase2-receipts.json","phase2-result.json"],"archive-only: append second-pass consolidation receipts")
save("final-archive-ref.json",dict(branch=archive,sha=final))
assert refs()[archive]==final and refs()["delivery/github-ready"]==base
print(json.dumps({k:v for k,v in result.items() if k!="remote_after"}),flush=True)
