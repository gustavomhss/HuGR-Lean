import collections, csv, json, os, pathlib, re, subprocess, sys
from datetime import datetime, timezone

out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
repo = os.environ["GITHUB_REPOSITORY"]
def git(*args):
    return subprocess.check_output(["git", *args])
def api(path, pages=False):
    args = ["gh","api"]
    if pages: args += ["--paginate","--slurp"]
    result = json.loads(subprocess.check_output(args + [path]))
    return [row for page in result for row in page] if pages else result
def ancestor(a,b):
    p = subprocess.run(["git","merge-base","--is-ancestor",a,b],capture_output=True)
    if p.returncode not in (0,1): raise RuntimeError(p.stderr.decode())
    return p.returncode == 0
def dump(name, data):
    (out/name).write_text(json.dumps(data, ensure_ascii=False, indent=2)+"\n")
def path_list(*args):
    return [s.decode("utf-8","surrogateescape") for s in git(*args).split(b"\0") if s]

remote = api("repos/"+repo+"/branches?per_page=100",True)
refs = {r["name"]:r["commit"]["sha"] for r in remote}
protected = {r["name"] for r in remote if r["protected"]}
fetched = {}
for line in git("for-each-ref","--format=%(refname:strip=3) %(objectname)","refs/remotes/origin").decode().splitlines():
    name, sha = line.rsplit(" ",1)
    if name != "HEAD": fetched[name]=sha
assert refs == fetched, "Remote tips changed during snapshot; retry inventory, never delete on this result"
base_name = api("repos/"+repo)["default_branch"]
assert base_name == "delivery/github-ready"
base = refs[base_name]
pulls = api("repos/"+repo+"/pulls?state=all&per_page=100",True)
pr_records=[]; active=set(); by_head=collections.defaultdict(list)
for p in pulls:
    h,b=p["head"],p["base"]
    same_head=(h.get("repo") or {}).get("full_name")==repo
    same_base=(b.get("repo") or {}).get("full_name")==repo
    row=dict(number=p["number"],title=p["title"],state=p["state"],draft=p.get("draft"),merged_at=p["merged_at"],head=h["ref"],head_sha=h["sha"],base=b["ref"],base_sha=b["sha"],merge_commit_sha=p["merge_commit_sha"],url=p["html_url"],same_head=same_head,same_base=same_base)
    pr_records.append(row)
    if same_head: by_head[h["ref"]].append(row)
    if p["state"]=="open":
        if same_head: active.add(h["ref"])
        if same_base: active.add(b["ref"])
ci_active=set()
for status in ("queued","in_progress","waiting","requested","pending"):
    for page in range(1,11):
        response=api(f"repos/{repo}/actions/runs?status={status}&per_page=100&page={page}")
        runs=response["workflow_runs"]
        ci_active.update(r["head_branch"] for r in runs if (r.get("head_repository") or {}).get("full_name")==repo)
        if len(runs)<100: break
    else: raise RuntimeError("Too many active runs to enumerate safely")
# Preserve any branch linked by name in current documentation, not merely
# historical commit URLs. Exact release and publication lanes remain intact.
docs=git("ls-tree","-r","--name-only",base).decode().splitlines()
link_text=""
for f in docs:
    if f.endswith(".md"):
        link_text += git("show",base+":"+f).decode("utf-8","replace")+"\n"
cited=set()
for n in refs:
    for prefix in ("/blob/","/tree/","/raw/","/commits/"):
        if prefix+n+"/" in link_text or prefix+n+")" in link_text or prefix+n+"#" in link_text:
            cited.add(n)
# Propagate tip bitsets through the exact DAG; this deduplicates stacked lanes
# without treating separate research decisions as equivalent.
names=sorted(refs)
masks=collections.defaultdict(int)
for i,n in enumerate(names): masks[refs[n]] |= 1<<i
dag=git("rev-list","--topo-order","--parents","--remotes=origin").decode().splitlines()
for line in dag:
    sha,*parents=line.split()
    for p in parents: masks[p]|=masks[sha]
base_tree={}
def tree_map(sha):
    result={}
    for record in git("ls-tree","-r","-z",sha).split(b"\0"):
        if not record: continue
        meta, path=record.split(b"\t",1)
        result[path]=meta
    return result
base_tree=tree_map(base)
rows=[]
for n in names:
    sha=refs[n]
    exact=ancestor(sha,base)
    is_ref=(n in ("main",base_name,"codex/noise-campaign-source-20261213"))
    release_ref=n.startswith(("release/","publish/","automation/","ops/"))
    hold=[]
    if is_ref:hold.append("default/main/maintenance")
    if n in protected:hold.append("protected")
    if n in active:hold.append("open PR head/base")
    if n in ci_active:hold.append("active CI")
    if n in cited:hold.append("named documentation link")
    if release_ref:hold.append("release/publication provenance")
    matches=[]
    for p in by_head[n]:
        m=p["merge_commit_sha"]
        if p["merged_at"] and p["head_sha"]==sha and m:
            exists=subprocess.run(["git","cat-file","-e",m+"^{commit}"],capture_output=True).returncode==0
            if exists and ancestor(m,base):matches.append(p["number"])
    mergebase=git("merge-base",base,sha).decode().strip()
    ahead,behind=map(int,git("rev-list","--left-right","--count",sha+"..."+base).decode().split())
    changed=path_list("diff","--name-only","-z",mergebase,sha) if ahead else []
    current=tree_map(sha) if changed else {}
    unmatched=[p for p in changed if current.get(p.encode("utf-8","surrogateescape"))!=base_tree.get(p.encode("utf-8","surrogateescape"))]
    runtime=[p for p in unmatched if p.startswith("src/") and not p.endswith(".md")]
    candidates=[names[i] for i in range(len(names)) if masks[sha] & (1<<i) and names[i]!=n]
    row=dict(name=n,sha=sha,ahead=ahead,behind=behind,exact_ancestor=exact,merged_pr_exact=matches,hold=hold,
        changed_paths=len(changed),net_unmatched_paths=len(unmatched),runtime_unmatched_paths=len(runtime),
        runtime_paths=runtime,unmatched_paths=unmatched,covered_by=candidates,prs=[dict(number=p["number"],title=p["title"],state=p["state"],merged_at=p["merged_at"],base=p["base"],head_sha=p["head_sha"]) for p in by_head[n]],
        subject=git("log","-1","--format=%s",sha).decode("utf-8","replace").strip(),
        date=git("log","-1","--format=%cI",sha).decode().strip())
    if hold: row["decision"]="KEEP_PROTECTED"
    elif exact: row["decision"]="DELETE_ANCESTOR"
    elif matches: row["decision"]="DELETE_MERGED_PR"
    elif not unmatched and changed: row["decision"]="REVIEW_TREE_EQUIVALENT"
    else: row["decision"]="RETAIN_UNINTEGRATED"
    rows.append(row)
delete=[dict(name=r["name"],sha=r["sha"],proof=r["decision"],merged_pr_exact=r["merged_pr_exact"]) for r in rows if r["decision"].startswith("DELETE_")]
retained={r["name"] for r in rows if not r["decision"].startswith("DELETE_")}
divergent={r["name"] for r in rows if not r["exact_ancestor"] and not r["merged_pr_exact"]}
distinct_tips={refs[n] for n in divergent}
maximal=[]
for r in rows:
    if r["name"] not in divergent:continue
    if not any(n in divergent and refs[n]!=r["sha"] for n in r["covered_by"]):
        maximal.append(r["name"])
summary=dict(snapshot=datetime.now(timezone.utc).isoformat(),base_name=base_name,base_sha=base,total=len(rows),
    unique_tips=len(set(refs.values())),open_pr_count=sum(p["state"]=="open" for p in pr_records),
    pr_count=len(pr_records),pr_merged=sum(bool(p["merged_at"]) for p in pr_records),
    decisions=dict(collections.Counter(r["decision"] for r in rows)),
    exact_ancestors=sum(r["exact_ancestor"] for r in rows),
    exact_merged_pr_heads_not_ancestors=sum(bool(r["merged_pr_exact"]) and not r["exact_ancestor"] for r in rows),
    divergent=len(divergent),maximal_divergent=len(maximal),maximal_divergent_unique_tips=len({refs[n] for n in maximal}),maximal_names=maximal,
    protected_names=sorted(n for n in refs if n in protected),active_pr_names=sorted(active),active_ci_names=sorted(ci_active),cited_names=sorted(cited))
dump("summary.json",summary);dump("branches.json",rows);dump("pulls.json",pr_records);dump("safe-delete.json",dict(base_name=base_name,base_sha=base,branches=delete))
with (out/"branches.csv").open("w",newline="") as f:
    w=csv.writer(f); w.writerow(["branch","sha","decision","ahead","behind","exact_ancestor","merged_pr_exact","hold","net_unmatched","runtime_unmatched","subject","date"])
    for r in rows:w.writerow([r["name"],r["sha"],r["decision"],r["ahead"],r["behind"],r["exact_ancestor"],";".join(map(str,r["merged_pr_exact"])),";".join(r["hold"]),r["net_unmatched_paths"],r["runtime_unmatched_paths"],r["subject"],r["date"]])
print(json.dumps(summary,ensure_ascii=False))
