import collections, concurrent.futures, hashlib, io, json, os, pathlib, subprocess, sys, zipfile
from datetime import datetime, timezone

repo=os.environ["GITHUB_REPOSITORY"]
assert repo=="gustavomhss/HuGR-Lean"
out=pathlib.Path(sys.argv[1]); out.mkdir(parents=True,exist_ok=True)
archive="archive/branch-census-20261213"
maintenance="codex/noise-campaign-source-20261213"
expected_base="6246fd95432c59e2afb1c11058702b5138a9e5b0"
expected_plan="dddecedc397cd0347d545308d5da6ca100c65a91a7a4a8326ae23ce92fdf471c"
def git(*args,input=None,env=None):
    return subprocess.check_output(["git",*args],input=input,env=env)
def api(path,pages=False):
    args=["gh","api"]
    if pages: args+=["--paginate","--slurp"]
    r=json.loads(subprocess.check_output(args+[path]))
    return [row for page in r for row in page] if pages else r
def ancestor(a,b):
    p=subprocess.run(["git","merge-base","--is-ancestor",a,b],capture_output=True)
    if p.returncode not in (0,1):raise RuntimeError(p.stderr.decode())
    return p.returncode==0
def exists(c):return subprocess.run(["git","cat-file","-e",c+"^{commit}"],capture_output=True).returncode==0
def canonical(d):return (json.dumps(d,sort_keys=True,separators=(",",":"),ensure_ascii=False)+"\n").encode()
def pretty(d):return (json.dumps(d,ensure_ascii=False,indent=2)+"\n").encode()
def save(n,d): (out/n).write_bytes(pretty(d))
def remote_refs():
    return {r[1][11:]:r[0] for r in (l.split("\t") for l in git("ls-remote","--heads","origin").decode().splitlines())}
def live_holds():
    names={"main","delivery/github-ready",maintenance,archive}
    remote=api("repos/"+repo+"/branches?per_page=100",True)
    names.update(r["name"] for r in remote if r["protected"])
    for p in api("repos/"+repo+"/pulls?state=open&per_page=100",True):
        for side in ("head","base"):
            v=p[side]
            if (v.get("repo") or {}).get("full_name")==repo:names.add(v["ref"])
    for status in ("queued","in_progress","waiting","requested","pending"):
        for page in range(1,11):
            runs=api(f"repos/{repo}/actions/runs?status={status}&per_page=100&page={page}")["workflow_runs"]
            names.update(r["head_branch"] for r in runs if (r.get("head_repository") or {}).get("full_name")==repo)
            if len(runs)<100:break
        else:raise RuntimeError("Cannot fully enumerate active workflow runs")
    return names
def tree_map(sha):
    result={}
    for record in git("ls-tree","-r","-z",sha).split(b"\0"):
        if record:
            meta,path=record.split(b"\t",1);result[path]=meta
    return result
z=subprocess.check_output(["gh","api","repos/"+repo+"/actions/artifacts/16700751372/zip"])
assert hashlib.sha256(z).hexdigest()=="e912f8b0f972cc529cf267a0ee2dbaa011045bbaa35b74ee51f63fb4a3b2b5e0","census archive digest changed"
with zipfile.ZipFile(io.BytesIO(z)) as f:
    rows=json.loads(f.read("branches.json")); prs=json.loads(f.read("pulls.json")); summary=json.loads(f.read("summary.json"))
base=summary["base_sha"];base_name=summary["base_name"]
assert base==expected_base and base_name=="delivery/github-ready" and len(rows)==379
assert api("repos/"+repo)["default_branch"]==base_name
before=remote_refs();assert before[base_name]==base,"delivery branch changed; no deletion"
assert archive not in before,"archive already exists; do not overwrite"
byname={r["name"]:r for r in rows};bysha=collections.defaultdict(list)
for r in rows:
    assert exists(r["sha"]),r["name"]
    bysha[r["sha"]].append(r)
base_anc=set(git("rev-list",base).decode().splitlines())
integrated=[]
for p in prs:
    if p["merged_at"] and p["merge_commit_sha"] in base_anc and exists(p["head_sha"]):
        integrated.append((p,set(git("rev-list",p["head_sha"]).decode().splitlines())))
commits=git("rev-list","--no-merges","--stdin",input=("\n".join(bysha)+"\n").encode()).decode().splitlines()
def patch_hash(c):
    raw=git("show","--pretty=format:","--no-ext-diff","--full-index","--binary","--no-renames",c)
    return c,hashlib.sha256(raw).hexdigest() if raw else None
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as e: hashes=dict(e.map(patch_hash,commits))
base_patches={hashes[c] for c in base_anc if hashes.get(c)}
bt=tree_map(base)
for r in rows:
    sha=r["sha"]
    assert r["exact_ancestor"]==(sha in base_anc)
    r["covered_by_integrated_prs"]=[p["number"] for p,anc in integrated if sha in anc]
    delta=git("rev-list",sha,"--not",base).decode().splitlines()
    r["exact_patch_unmatched"]=[c for c in delta if c not in hashes or (hashes[c] is not None and hashes[c] not in base_patches)]
    if r["hold"]:r["cleanup"]="KEEP_PROTECTED"
    elif r["decision"]=="DELETE_ANCESTOR":
        assert sha in base_anc;r["cleanup"]="DELETE_ANCESTOR"
    elif r["decision"]=="DELETE_MERGED_PR":
        assert all(any(p["number"]==n and p["head"]==r["name"] and p["head_sha"]==sha for p,_ in integrated) for n in r["merged_pr_exact"])
        r["cleanup"]="DELETE_MERGED_PR"
    elif r["covered_by_integrated_prs"]:r["cleanup"]="ARCHIVE_MERGED_PRECURSOR"
    elif r["decision"]=="REVIEW_TREE_EQUIVALENT":
        mb=git("merge-base",base,sha).decode().strip(); t=tree_map(sha)
        changed=[p for p in git("diff","--name-only","-z",mb,sha).split(b"\0") if p]
        assert changed and all(t.get(p)==bt.get(p) for p in changed),r["name"]
        r["cleanup"]="ARCHIVE_TREE_EQUIVALENT"
    elif not r["exact_patch_unmatched"]:r["cleanup"]="ARCHIVE_PATCH_EQUIVALENT"
    else:r["cleanup"]="KEEP_UNIQUE"
survivors={r["name"] for r in rows if r["cleanup"] in ("KEEP_PROTECTED","KEEP_UNIQUE")}
for r in rows:
    if r["cleanup"]!="KEEP_UNIQUE":continue
    covers=[byname[n] for n in r["covered_by"] if n in survivors and n!=r["name"] and byname[n]["sha"]!=r["sha"]]
    if covers:r["cleanup"]="ARCHIVE_COVERED";survivors.remove(r["name"])
for r in rows:
    if r["cleanup"]!="ARCHIVE_COVERED":continue
    c=[byname[n] for n in r["covered_by"] if n in survivors]
    if not c:r["cleanup"]="KEEP_UNIQUE";survivors.add(r["name"]);continue
    c.sort(key=lambda x:(not bool(x["hold"]),-x["ahead"],x["name"]))
    r["canonical_ref"]=c[0]["name"];r["canonical_sha"]=c[0]["sha"]
    assert ancestor(r["sha"],r["canonical_sha"])
for sha,rs in bysha.items():
    left=[r for r in rs if r["name"] in survivors]
    if len(left)<2:continue
    left.sort(key=lambda x:(not bool(x["hold"]),x["name"]));keep=left[0]
    for r in left[1:]:
        if r["hold"]:continue
        r["cleanup"]="ARCHIVE_ALIAS";r["canonical_ref"]=keep["name"];r["canonical_sha"]=keep["sha"];survivors.remove(r["name"])
plan=[]
for r in rows:
    if r["cleanup"] in ("KEEP_PROTECTED","KEEP_UNIQUE"):continue
    p=dict(name=r["name"],sha=r["sha"],proof=r["cleanup"])
    if r["cleanup"]=="DELETE_MERGED_PR":p["merged_prs"]=r["merged_pr_exact"]
    if r["cleanup"] in ("ARCHIVE_COVERED","ARCHIVE_ALIAS"):p.update(canonical_ref=r["canonical_ref"],canonical_sha=r["canonical_sha"])
    plan.append(p)
plan_data=dict(base_name=base_name,base_sha=base,branches=plan)
(out/"cleanup-plan.json").write_bytes(canonical(plan_data))
assert hashlib.sha256(canonical(plan_data)).hexdigest()==expected_plan,"recomputed deletion plan differs from reviewed plan"
assert len(plan)==233 and len(survivors)==146
# Consolidate by work family, not merely branch names. The table is a triage
# index of distinct histories, NOT a claim that every row is pending code.
def family(r):
    n=r["name"];s=n.lower()
    if n.startswith(("automation/","release/","publish/","ops/")) or "release" in s or "npm-credential" in s or "npm-oidc" in s or "github-delivery" in s or ("identity" in s and s.startswith("docs/")):return "Release and distribution"
    if any(x in s for x in ("structural","hybrid","turbo","docker","compact-row","heterogeneous-compression","token-floor")):return "Docker / Turborepo / structural"
    if any(x in s for x in ("tap","noise-editor","noise-jest","w03-test","w04-iac","readable-report")):return "Test reports / TAP / IaC"
    if s.startswith("dominance/w04-resource") or "kubectl" in s or "kube-" in s:return "Kubernetes"
    if any(x in s for x in ("graphql","sql-result","http-json","json-pack")):return "JSON / GraphQL / SQL"
    if s.startswith(("automatic/","feat/automatic","lean-profile-selection","feat/host","feature/plug","structured/","feature/structured")):return "Automatic selection and structured tools"
    if ("codex" in s and any(x in s for x in ("gh-","matrix-","named-step","fresh-named"))) or s.startswith("ci/gh-") or "mcp-trace" in s or "github-final" in s:return "GitHub Actions and harness"
    if s.startswith(("campaign/","capture/")) or any(x in s for x in ("windows-cargo","typescript-campaign","bun-terminal","corpus")):return "Native coverage and runners"
    if s.startswith(("utility/","perf/utility","fix/utility","test/utility")) or any(x in s for x in ("utility","musember","lean-observed")):return "Model utility and provenance"
    if "git-" in s or "guarded" in s:return "Git and context"
    if n in ("main",base_name,maintenance):return "Maintenance"
    if s.startswith(("audit/","benchmark/","bench/","ci/","docs/")):return "Research and documentary audit"
    return "Other research and infrastructure"
for r in rows:r["family"]=family(r)
save("branches-reconciled.json",rows);save("pulls.json",prs)
counts=dict(collections.Counter(p["proof"] for p in plan))
def residual_md(names):
    groups=collections.defaultdict(list)
    for n in sorted(names):
        if n in byname:groups[byname[n]["family"]].append(byname[n])
    lines=["# Consolidated residual branch register","",f"Delivery base: [{base[:12]}](https://github.com/{repo}/commit/{base}).","", "This index separates live PRs, retained release/provenance references and distinct unintegrated histories. A distinct history is not necessarily an outstanding feature. No experimental code has been merged. Review original PR dispositions and current product equivalence before starting new work.","","| Family | Retained references | Distinct unintegrated | Open-PR refs |","| --- | ---: | ---: | ---: |"]
    for f,rs in sorted(groups.items()):
        lines.append(f"| {f} | {len(rs)} | {sum(r['cleanup']=='KEEP_UNIQUE' for r in rs)} | {sum(any(p['state']=='open' for p in r['prs']) for r in rs)} |")
    for f,rs in sorted(groups.items()):
        lines+=["",f"## {f}","", "| Branch / original tip | Classification | PRs | Unmatched runtime paths |","| --- | --- | --- | ---: |"]
        for r in rs:
            links=" ".join(f"[#{p['number']}](https://github.com/{repo}/pull/{p['number']}) ({p['state']})" for p in r["prs"]) or "—"
            n=r["name"];sha=r["sha"];status="protected" if r["hold"] else "distinct history — reconcile"
            lines.append(f"| {n} / [{sha[:12]}](https://github.com/{repo}/commit/{sha}) | {status} | {links} | {r['runtime_unmatched_paths']} |")
    return "\n".join(lines)+"\n"
(out/"RESIDUAL.md").write_text(residual_md(survivors))
# Archive *all* original branch-tip commits permanently under one non-product
# reference. Synthetic parents exist only to keep objects reachable, not to
# assert integration. Its tree contains just audit data, no executable code
# or workflows, and must never be merged into the delivery branch.
readme=("# Lean branch census — archival reference only\n\n"
    "DO NOT MERGE THIS BRANCH INTO PRODUCT. Synthetic parent edges are retention anchors, not integration evidence.\n\n"
    f"Frozen delivery base: {base}. Original branch names: {len(rows)}; unique tips: {len(bysha)}.\n"
    f"Reviewed removal plan: {len(plan)} redundant references. Plan SHA-256: {expected_plan}.\n\n"
    "Original tip SHAs and pull-request records are in branches-reconciled.json and pulls.json. "
    "cleanup-plan.json contains exact expected old SHAs and proofs. RESIDUAL.md consolidates distinct remaining work by family. "
    "The original full Git bundle and manifests were verified from CI run 49172317540 before deletion. "
    "This archival branch permanently retains every original commit even when the downloadable artifact expires.\n\n"
    "To restore a former branch use its exact original SHA in the inventory, only if that branch name is currently unused.\n")
(out/"README.md").write_text(readme)
def archive_tree(files):
    env=dict(os.environ,GIT_INDEX_FILE=str(out/"archive-index"))
    (out/"archive-index").unlink(missing_ok=True)
    git("read-tree","--empty",env=env)
    for n in sorted(files):
        blob=git("hash-object","-w",str(out/n)).decode().strip()
        git("update-index","--add","--cacheinfo","100644,"+blob+","+n,env=env)
    result=git("write-tree",env=env).decode().strip()
    (out/"archive-index").unlink(missing_ok=True)
    return result
files=["README.md","RESIDUAL.md","branches-reconciled.json","pulls.json","cleanup-plan.json"]
tree=archive_tree(files)
def make_commit(tree,parents,msg):
    args=["commit-tree",tree]
    for p in parents:args+=["-p",p]
    return git(*args,input=(msg+"\n").encode()).decode().strip()
# Bounded fan-in avoids platform limits on octopus merge parent count.
tips=sorted(bysha)
while len(tips)>16:
    tips=[make_commit(tree,tips[i:i+16],"archive-only: retain original branch tips") for i in range(0,len(tips),16)]
archive_sha=make_commit(tree,tips,"archive-only: verified branch census and residual register")
assert all(ancestor(sha,archive_sha) for sha in bysha),"archive misses original commit"
git("push","--porcelain","--force-with-lease=refs/heads/"+archive+":","origin",archive_sha+":refs/heads/"+archive)
assert remote_refs().get(archive)==archive_sha,"archive push not verified"
save("archive-proof.json",dict(branch=archive,sha=archive_sha,all_original_tips_reachable=True,original_refs=len(rows),plan_sha256=expected_plan))
print("Permanent archival ref verified:",archive_sha,flush=True)
# All unique objects are now durably retained remotely. Revalidate live
# eligibility and exact old SHA before every deletion; no force overwrite.
results=[];eligible=[]
live=remote_refs();holds=live_holds()
assert live[base_name]==base
for p in plan:
    n=p["name"];sha=p["sha"]
    reason=None
    if n in holds:reason="active or protected ref"
    elif n.startswith(("release/","publish/","automation/","ops/")):reason="release provenance"
    elif live.get(n)!=sha:reason="missing or concurrently moved"
    elif p.get("canonical_ref") and live.get(p["canonical_ref"])!=p["canonical_sha"]:reason="canonical ref moved"
    if reason:results.append(dict(**p,status="SKIP",reason=reason))
    else:eligible.append(p)
def delete_batch(batch):
    args=["git","push","--porcelain","--atomic"]
    args+=["--force-with-lease=refs/heads/"+p["name"]+":"+p["sha"] for p in batch]
    args+=["origin"]+[":refs/heads/"+p["name"] for p in batch]
    proc=subprocess.run(args,capture_output=True,text=True)
    if proc.returncode==0:
        return [dict(**p,status="DELETED") for p in batch]
    if len(batch)>1:
        middle=len(batch)//2;return delete_batch(batch[:middle])+delete_batch(batch[middle:])
    return [dict(**batch[0],status="SKIP",reason="push rejected",detail=(proc.stderr+"\n"+proc.stdout)[-1500:])]
for i in range(0,len(eligible),25):
    assert remote_refs()[base_name]==base,"delivery branch changed; stop"
    live_batch=live_holds();batch=[]
    for p in eligible[i:i+25]:
        if p["name"] in live_batch:results.append(dict(**p,status="SKIP",reason="became active/protected"))
        else:batch.append(p)
    if batch:results+=delete_batch(batch)
    save("deletion-receipts.json",results)
after=remote_refs()
assert after.get(base_name)==base and after.get(archive)==archive_sha
# A server-confirmed deletion is not counted if another process recreated it.
for r in results:
    if r["status"]=="DELETED" and r["name"] in after:r["status"]="RECREATED"
remaining=set(after)-{archive}
(out/"RESIDUAL.md").write_text(residual_md(remaining))
result=dict(snapshot=summary["snapshot"],completed=datetime.now(timezone.utc).isoformat(),base_name=base_name,base_sha=base,
    original_count=len(rows),before_count=len(before),after_count=len(after),archive_ref=archive,archive_commit=archive_sha,
    planned=len(plan),deleted=sum(r["status"]=="DELETED" for r in results),skipped=sum(r["status"]!="DELETED" for r in results),
    deleted_by_proof=dict(collections.Counter(r["proof"] for r in results if r["status"]=="DELETED")),
    remaining_distinct=sum(byname[n]["cleanup"]=="KEEP_UNIQUE" for n in remaining if n in byname),
    remaining_protected=sum(byname[n]["cleanup"]=="KEEP_PROTECTED" for n in remaining if n in byname),remote_after=after)
save("deletion-receipts.json",results);save("result.json",result)
# Append final receipt to the archival reference. No updates to product or
# other remaining refs. This tree has no workflows.
final_tree=archive_tree(files+["archive-proof.json","deletion-receipts.json","result.json"])
final_sha=make_commit(final_tree,[archive_sha],"archive-only: append verified deletion receipts")
git("push","--porcelain","--force-with-lease=refs/heads/"+archive+":"+archive_sha,"origin",final_sha+":refs/heads/"+archive)
assert remote_refs().get(archive)==final_sha
save("final-archive-ref.json",dict(branch=archive,sha=final_sha))
print(json.dumps({k:v for k,v in result.items() if k!="remote_after"}),flush=True)
