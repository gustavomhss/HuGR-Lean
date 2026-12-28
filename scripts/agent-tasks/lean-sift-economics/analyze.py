"""Preregistered secondary paired analysis, pure arithmetic on existing sanitized metadata."""
import argparse,base64,csv,hashlib,io,json,math,os,pathlib,statistics,urllib.request,urllib.error,zipfile
from collections import Counter
P=pathlib.Path
D=P(os.environ["GITHUB_WORKSPACE"])/"docs/benchmark/lean-sift-economics"
ARMS=("lean","sift")
THRESHOLDS=(50,75,90,95,100)
MODES={"initial_only":(),"receipt_only":("default","full"),"receipt_plus_visible":("default","full","visible_query"),"receipt_plus_privileged":("default","full","privileged_query")}
OPLIST=("default","full","visible_query","privileged_query")
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):return json.loads(p.read_text())
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None
def acquire(source):
    a=source["aggregate"];url="https://api.github.com/repos/gustavomhss/HuGR-Lean/actions/artifacts/"+str(a["id"])+"/zip"
    op=urllib.request.build_opener(NoRedirect)
    try:
        with op.open(urllib.request.Request(url,headers={"Authorization":"Bearer "+os.environ["ATLAS_ARTIFACT_TOKEN"],"Accept":"application/vnd.github+json","User-Agent":"lean-sift-paired-analysis"}),timeout=90) as r:b=r.read(a["size"]+1)
    except urllib.error.HTTPError as ex:
        assert ex.code in (301,302,303,307,308)
        loc=ex.headers["Location"];assert loc.startswith("https://")
        with urllib.request.urlopen(urllib.request.Request(loc,headers={"User-Agent":"lean-sift-paired-analysis"}),timeout=90) as r:b=r.read(a["size"]+1)
    assert len(b)==a["size"] and "sha256:"+sha(b)==a["digest"]
    with zipfile.ZipFile(io.BytesIO(b)) as z:
        names=[n for n in z.namelist() if not n.endswith("/")]
        assert set(names)=={"SHA256SUMS","measurement.json","measurements.csv","native.json","summary.json"} and len(names)==5
        assert all(z.getinfo(n).file_size<10*1024*1024 for n in names)
        f={n:z.read(n) for n in names}
    checks=dict((line.split()[1],line.split()[0]) for line in f["SHA256SUMS"].decode().splitlines())
    assert set(checks)==set(f)-{"SHA256SUMS"} and all(sha(f[n])==h for n,h in checks.items())
    with urllib.request.urlopen(source["raw_manifest_url"],timeout=60) as r:m=r.read(4*1024*1024)
    assert sha(m)==source["raw_manifest_sha"]
    return json.loads(f["measurement.json"])["rows"],json.loads(f["summary.json"]),json.loads(m),checks
def quantile(xs,p):
    if not xs:return None
    z=sorted(xs);i=(len(z)-1)*p;j=int(i);return z[j]+(z[min(j+1,len(z)-1)]-z[j])*(i-j)
def rate(a,b):return a/b if b else None
def full_add(r):
    if r["body_exact_raw"]:return 0
    o=r["recovery"]["full"];assert o["status"]=="returned" and o["response_exact_raw"]
    return o["additional_tokens"]
def validate(rows,summary,manifest):
    assert len(rows)==1080 and len({(r["arm"],r["id"]) for r in rows})==1080 and summary["planned"]==1080 and summary["new_inference_calls"]==0
    assert manifest["raw_only"] and len(manifest["slots"])==120
    truth={r["id"]:r for r in manifest["slots"]}
    assert len(truth)==120 and all(r["status"]=="complete" for r in truth.values())
    by={a:{x["id"]:x for x in rows if x["arm"]==a} for a in ("raw",*ARMS)}
    for a,v in by.items():
        assert set(v)==set(truth) and len(v)==120
        assert all(x["status"]=="measured" for x in v.values())
    pairs=[]
    for i,t in sorted(truth.items()):
        raw=by["raw"][i];p={a:by[a][i] for a in ARMS}
        assert raw["raw_sha256"]==t["raw_sha256"]==raw["raw"]["sha256"] and raw["raw"]["bytes"]==t["raw_bytes"]
        assert raw["initial"]==raw["raw"] and raw["labels"]==t["rubric"]["selected_count"] and raw["rubric_digest"]==t["rubric"]["digest"]
        for a,r in p.items():
            assert r["raw"]==raw["raw"] and r["raw_sha256"]==t["raw_sha256"] and r["stratum"]==t["stratum"] and r["rubric_digest"]==raw["rubric_digest"]
            assert r["labels"]==raw["labels"] and r["diagnostic_labels"]==raw["diagnostic_labels"]
            assert 0<=r["initial_visible"]<=r["labels"] and 0<=r["initial_diagnostic_visible"]<=r["diagnostic_labels"]
            assert r["full_original_status"] in ("already_available","exact_native_recovery")
            if r["body_exact_raw"]:assert r["full_original_status"]=="already_available" and r["initial_visible"]==r["labels"] and r["initial_diagnostic_visible"]==r["diagnostic_labels"]
            else:assert r["full_original_status"]=="exact_native_recovery";full_add(r)
            for k,o in r.get("recovery",{}).items():
                if o.get("status") not in ("returned","retrieval_error"):continue
                add=o["request"]["tokens"]+o["response"]["tokens"]
                if o["discovery"]:add+=o["discovery"]["request"]["tokens"]+o["discovery"]["response"]["tokens"]
                assert o["additional_tokens"]==add and o["conditional_total_tokens"]==r["initial"]["tokens"]+add
                assert r["initial_visible"]<=o["visible_union"]<=r["labels"] and r["initial_diagnostic_visible"]<=o["diagnostic_union"]<=r["diagnostic_labels"]
        pairs.append(p)
    for a in ARMS:
        rs=[p[a] for p in pairs]
        for key,func in [("raw_tokens",lambda r:r["raw"]["tokens"]),("initial_tokens",lambda r:r["initial"]["tokens"]),("markers",lambda r:r["labels"]),("diagnostics",lambda r:r["diagnostic_labels"]),("initial_markers",lambda r:r["initial_visible"]),("initial_diagnostics",lambda r:r["initial_diagnostic_visible"]),("fully_exact_original_available",lambda r:1)]:
            assert summary["arms"][a][key]==sum(func(r) for r in rs),(a,key)
        assert summary["arms"][a]["conditional_curves"]["full"]["additional_tokens"]==sum(full_add(r) for r in rs)
    return pairs
def compare(pairs,f):
    x=[f(p["lean"])-f(p["sift"]) for p in pairs]
    return {"n":len(x),"lean_lower":sum(v<0 for v in x),"equal":sum(v==0 for v in x),"sift_lower":sum(v>0 for v in x),"lean_minus_sift_sum":sum(x),"median":quantile(x,.5),"q25":quantile(x,.25),"q75":quantile(x,.75)}
def pareto(pairs,den,vis):
    out=Counter()
    for p in pairs:
        l,s=p["lean"],p["sift"];assert l[den]==s[den]
        if not l[den]:out["n_a"]+=1;continue
        a,b=l["initial"]["tokens"],s["initial"]["tokens"];x,y=l[vis],s[vis]
        if a==b and x==y:k="tie"
        elif a<=b and x>=y:k="lean_dominates"
        elif b<=a and y>=x:k="sift_dominates"
        else:k="tradeoff"
        out[k]+=1
    return {k:out[k] for k in ("n_a","tie","lean_dominates","sift_dominates","tradeoff")}
def initial_metrics(rs):
    z=lambda f:sum(f(r) for r in rs)
    return {"n":len(rs),"raw_tokens":z(lambda r:r["raw"]["tokens"]),"initial_tokens":z(lambda r:r["initial"]["tokens"]),"first_page_tokens":z(lambda r:r["first_page"]["tokens"]),
      "stderr_tokens_separately_nonadditive":z(lambda r:r["stderr"]["tokens"]),"markers":z(lambda r:r["labels"]),"initial_markers":z(lambda r:r["initial_visible"]),
      "diagnostics":z(lambda r:r["diagnostic_labels"]),"initial_diagnostics":z(lambda r:r["initial_diagnostic_visible"]),
      "first_page_markers":z(lambda r:r["first_visible"]),"first_page_diagnostics":z(lambda r:r["first_diagnostic_visible"]),
      "changed":sum(not r["body_exact_raw"] for r in rs),"original_exact_available":len(rs),
      "discovery_probes":sum("discovery_probe" in r for r in rs),"discovery_probe_tokens":z(lambda r:r.get("discovery_probe",{}).get("tokens",0)),
      "full_additional_tokens":z(full_add),"all_changed_full_total":z(lambda r:r["initial"]["tokens"]+full_add(r))}
def choose(r,den,vis,union,target,mode):
    initial=r["initial"]["tokens"];n=r[den]
    if n==0:return {"status":"n_a","path":"initial","total":initial,"add":0}
    candidates=[]
    if r[vis]*100>=target*n:candidates.append((initial,0,"initial"))
    for order,k in enumerate(MODES[mode],1):
        o=r.get("recovery",{}).get(k,{})
        if o.get("status")=="returned" and o[union]*100>=target*n:
            candidates.append((o["conditional_total_tokens"],order,k))
    if not candidates:return {"status":"unmet","path":"initial","total":initial,"add":0}
    total,_,path=min(candidates)
    return {"status":"met","path":path,"total":total,"add":total-initial}
def threshold(rs,den,vis,union,target,mode):
    cs=[choose(r,den,vis,union,target,mode) for r in rs]
    out={"met":sum(x["status"]=="met" for x in cs),"unmet":sum(x["status"]=="unmet" for x in cs),"n_a":sum(x["status"]=="n_a" for x in cs),
         "initial_tokens":sum(r["initial"]["tokens"] for r in rs),"additional_tokens":sum(x["add"] for x in cs),"total_tokens":sum(x["total"] for x in cs),
         "positive_cost":sum(x["total"] for x in cs if x["status"]!="n_a"),"met_positive_only_cost":sum(x["total"] for x in cs if x["status"]=="met"),
         "selected_paths":dict(Counter(x["path"] for x in cs if x["status"]=="met"))}
    assert out["total_tokens"]==out["initial_tokens"]+out["additional_tokens"]
    return out
def query(pairs,k):
    def rs_for(a,ps):return [p[a] for p in ps if p[a].get("recovery",{}).get(k,{}).get("status")=="returned"]
    def score(rs):
        z=lambda f:sum(f(r,r["recovery"][k]) for r in rs)
        return {"n":len(rs),"initial_tokens":z(lambda r,o:r["initial"]["tokens"]),"additional_tokens":z(lambda r,o:o["additional_tokens"]),
                "diagnostics":z(lambda r,o:r["diagnostic_labels"]),"initial_diagnostics":z(lambda r,o:r["initial_diagnostic_visible"]),"union_diagnostics":z(lambda r,o:o["diagnostic_union"]),
                "markers":z(lambda r,o:r["labels"]),"initial_markers":z(lambda r,o:r["initial_visible"]),"union_markers":z(lambda r,o:o["visible_union"])}
    common=[p for p in pairs if all(p[a].get("recovery",{}).get(k,{}).get("status")=="returned" for a in ARMS)]
    return {"own_cohort":{a:score(rs_for(a,pairs)) for a in ARMS},"both_offered_n":len(common),"both_offered":{a:score(rs_for(a,common)) for a in ARMS}}
def group(pairs):
    rs={a:[p[a] for p in pairs] for a in ARMS}
    init={a:initial_metrics(rs[a]) for a in ARMS}
    L,S=init["lean"],init["sift"];dl=S["initial_tokens"]-L["initial_tokens"];da=S["full_additional_tokens"]-L["full_additional_tokens"]
    cross=-dl/da if da else None
    gp={"n":len(pairs),"initial":init,"pair_token_differences":compare(pairs,lambda r:r["initial"]["tokens"]),
        "diagnostic_visibility_differences":compare([p for p in pairs if p["lean"]["diagnostic_labels"]],lambda r:r["initial_diagnostic_visible"]),
        "literal_visibility_differences":compare([p for p in pairs if p["lean"]["labels"]],lambda r:r["initial_visible"]),
        "pareto_diagnostic":pareto(pairs,"diagnostic_labels","initial_diagnostic_visible"),"pareto_literal":pareto(pairs,"labels","initial_visible"),
        "policies":{},"query":{k:query(pairs,k) for k in ("visible_query","privileged_query")},
        "full_sensitivity":{"sift_minus_lean_initial":dl,"sift_minus_lean_full_extra":da,"common_p_crossing":cross if cross is not None and 0<=cross<=1 else None,
            "p_grid":[{"p":n/100,"lean":L["initial_tokens"]+n*L["full_additional_tokens"]/100,"sift":S["initial_tokens"]+n*S["full_additional_tokens"]/100,"sift_minus_lean":dl+n*da/100} for n in (0,10,25,50,100)]}}
    for criterion,den,vis,union,targets in [
       ("diag","diagnostic_labels","initial_diagnostic_visible","diagnostic_union",THRESHOLDS),
       ("literal","labels","initial_visible","visible_union",(100,))]:
        gp["policies"][criterion]={}
        for target in targets:
            out={mode:{a:threshold(rs[a],den,vis,union,target,mode) for a in ARMS} for mode in MODES}
            for a in ARMS:
                assert out["receipt_only"][a]["unmet"]==0 # exact full retrieval or unchanged body
                assert out["receipt_only"][a]["total_tokens"]<=out["receipt_only"][a]["initial_tokens"]+init[a]["full_additional_tokens"]
                for mode in ("receipt_plus_visible","receipt_plus_privileged"):
                    assert out[mode][a]["total_tokens"]<=out["receipt_only"][a]["total_tokens"]
            gp["policies"][criterion][str(target)]=out
    return gp
def csv_pairs(pairs,path):
    fields=["id","stratum","raw_sha256","raw_tokens","markers","diagnostics"]
    for a in ARMS:
        fields += [a+"_"+k for k in ("initial_tokens","initial_markers","initial_diagnostics","first_page_tokens","changed","full_original_status","receipt_discoverability","discovery_tokens","stderr_tokens","full_additional")]
        for k in OPLIST:
            fields += [a+"_"+k+"_"+v for v in ("status","additional_tokens","conditional_total_tokens","visible_union","diagnostic_union","response_exact_raw")]
    with path.open("w",newline="") as f:
        w=csv.DictWriter(f,fieldnames=fields);w.writeheader()
        for p in pairs:
            l=p["lean"];x={"id":l["id"],"stratum":l["stratum"],"raw_sha256":l["raw_sha256"],"raw_tokens":l["raw"]["tokens"],"markers":l["labels"],"diagnostics":l["diagnostic_labels"]}
            for a,r in p.items():
                q={"initial_tokens":r["initial"]["tokens"],"initial_markers":r["initial_visible"],"initial_diagnostics":r["initial_diagnostic_visible"],
                   "first_page_tokens":r["first_page"]["tokens"],"changed":not r["body_exact_raw"],"full_original_status":r["full_original_status"],
                   "receipt_discoverability":r["receipt_discoverability"],"discovery_tokens":r.get("discovery_probe",{}).get("tokens",0),"stderr_tokens":r["stderr"]["tokens"],"full_additional":full_add(r)}
                for k in OPLIST:
                    for v in ("status","additional_tokens","conditional_total_tokens","visible_union","diagnostic_union","response_exact_raw"):
                        q[k+"_"+v]=r.get("recovery",{}).get(k,{}).get(v)
                x.update({a+"_"+k:v for k,v in q.items()})
            w.writerow(x)
def main():
    p=argparse.ArgumentParser();p.add_argument("--out",required=True);a=p.parse_args()
    source=read(D/"source.json");rows,prev,m,checks=acquire(source);pairs=validate(rows,prev,m)
    gs={"all":pairs,"nonarchived":[p for p in pairs if p["lean"]["stratum"]!="failure"]}
    assert len(gs["nonarchived"])==100
    for s in sorted({p["lean"]["stratum"] for p in pairs}):
        gs[s]=[p for p in pairs if p["lean"]["stratum"]==s];assert len(gs[s])==20
    out=P(a.out);out.mkdir();obj={"schema":"lean-sift-recovery-economics-v1","source":source,"verified_inner_checksums":checks,"groups":{k:group(v) for k,v in gs.items()},"new_inference_calls":0,"new_adapter_executions":0}
    (out/"summary.json").write_text(json.dumps(obj,sort_keys=True,separators=(",",":"),ensure_ascii=True)+"\n")
    csv_pairs(pairs,out/"pairs.csv")
    (out/"SHA256SUMS").write_text("".join(sha(p.read_bytes())+"  "+p.name+"\n" for p in sorted(out.iterdir()) if p.is_file()))
    for p in sorted(out.iterdir()):
        b=p.read_bytes();enc=base64.b64encode(b).decode()
        for i in range(0,len(enc),12000):print("PAIR DURABLE "+p.name+" "+str(i//12000)+" "+enc[i:i+12000],flush=True)
        print("PAIR SHA "+p.name+" "+sha(b),flush=True)
    print("PAIR VERIFIED: 120 pairs, 8 groups, 5 diagnostic targets and 1 literal target, zero adapter/model executions",flush=True)
if __name__=="__main__":main()
