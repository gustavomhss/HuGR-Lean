"""Independent audit from versioned pair rows. No artifact input or tool/model invocation."""
import copy,csv,hashlib,json,pathlib
from collections import Counter
P=pathlib.Path;ROOT=P(__file__).resolve().parents[3];D=ROOT/"docs/benchmark/lean-sift-economics";R=D/"results"
ARMS=("lean","sift")
MODES={"initial_only":(),"receipt_only":("default","full"),"receipt_plus_visible":("default","full","visible_query"),"receipt_plus_privileged":("default","full","privileged_query")}
def digest(b):return hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_text())
def cost(x,a,target,kind,mode):
    den=int(x["diagnostics" if kind=="diag" else "markers"]);initial=int(x[a+"_initial_tokens"])
    if not den:return "n_a",initial,"initial"
    iv=int(x[a+("_initial_diagnostics" if kind=="diag" else "_initial_markers")])
    options=[(initial,0,"initial")] if 100*iv>=target*den else []
    for i,k in enumerate(MODES[mode],1):
        prefix=a+"_"+k+"_"
        if x[prefix+"status"]=="returned":
            v=int(x[prefix+("diagnostic_union" if kind=="diag" else "visible_union")])
            if 100*v>=target*den:options.append((int(x[prefix+"conditional_total_tokens"]),i,k))
    if not options:return "unmet",initial,"initial"
    v,_,p=min(options);return "met",v,p
def verify(rows,s):
    assert len(rows)==120 and len({x["id"] for x in rows})==120 and s["new_inference_calls"]==s["new_adapter_executions"]==0
    assert s["source"]==load(D/"source.json")
    gs={"all":rows,"nonarchived":[r for r in rows if r["stratum"]!="failure"]}
    for k in ("build","failure","search","small","structured","tests"):gs[k]=[r for r in rows if r["stratum"]==k];assert len(gs[k])==20
    assert len(gs["nonarchived"])==100
    pair_counts={}
    for g,rs in gs.items():
        q=s["groups"][g];assert len(rs)==q["n"]
        for a in ARMS:
            z=q["initial"][a];assert z["n"]==z["original_exact_available"]==len(rs)
            for name,key in [("raw_tokens","raw_tokens"),("markers","markers"),("diagnostics","diagnostics"),("initial_tokens",a+"_initial_tokens"),("initial_markers",a+"_initial_markers"),("initial_diagnostics",a+"_initial_diagnostics"),("full_additional_tokens",a+"_full_additional"),("discovery_probe_tokens",a+"_discovery_tokens")]:
                assert z[name]==sum(int(r[key]) for r in rs),(g,a,name)
            assert z["all_changed_full_total"]==z["initial_tokens"]+z["full_additional_tokens"]
            for x in rs:
                assert x[a+"_full_original_status"] in ("already_available","exact_native_recovery")
                assert int(x[a+"_initial_diagnostics"])<=int(x["diagnostics"])
        for kind,targets in [("diag",(50,75,90,95,100)),("literal",(100,))]:
            for t in targets:
                for mode in MODES:
                    for a in ARMS:
                        y=q["policies"][kind][str(t)][mode][a]
                        vals=[cost(x,a,t,kind,mode) for x in rs]
                        count=Counter(z[0] for z in vals)
                        assert [y["met"],y["unmet"],y["n_a"]]==[count["met"],count["unmet"],count["n_a"]]
                        assert y["total_tokens"]==sum(z[1] for z in vals)
                        assert y["additional_tokens"]==y["total_tokens"]-sum(int(x[a+"_initial_tokens"]) for x in rs)
                        assert y["positive_cost"]==sum(z[1] for z in vals if z[0]!="n_a")
                        assert y["met_positive_only_cost"]==sum(z[1] for z in vals if z[0]=="met")
                        assert y["selected_paths"]==dict(Counter(z[2] for z in vals if z[0]=="met"))
        p=Counter()
        for x in rs:
            if int(x["diagnostics"])==0:continue
            l=cost(x,"lean",100,"diag","receipt_only");t=cost(x,"sift",100,"diag","receipt_only")
            assert l[0]==t[0]=="met"
            p["lean" if l[1]<t[1] else "sift" if t[1]<l[1] else "tie"]+=1
        pair_counts[g]={k:p[k] for k in ("lean","sift","tie")}
    assert pair_counts["all"]=={"lean":25,"sift":24,"tie":7} and pair_counts["nonarchived"]=={"lean":25,"sift":4,"tie":7}
    assert pair_counts["tests"]=={"lean":11,"sift":4,"tie":4}
    return pair_counts
def main():
    source=load(D/"result-provenance.json")
    for name,h in source["checksums"].items():assert digest((R/name).read_bytes())==h
    with (R/"pairs.csv").open(newline="") as f:rows=list(csv.DictReader(f))
    summary=load(R/"summary.json");counts=verify(rows,summary)
    for k in ("token","full","duplicate"):
        b=copy.deepcopy(rows)
        if k=="token":b[0]["lean_initial_tokens"]=str(int(b[0]["lean_initial_tokens"])+1)
        elif k=="full":b[0]["sift_full_additional"]=str(int(b[0]["sift_full_additional"])+1)
        else:b[-1]=b[0]
        try:verify(b,summary)
        except AssertionError:continue
        raise AssertionError("undetected evidence mutation "+k)
    print("PAIRED DELIVERY VERIFIED: 120 pairs, 8 groups, 6 targets × 4 policies × 2 arms, 3/3 mutations rejected; no model/adapter")
    print("PAIRED WINS DIAGNOSTIC100 RECEIPT "+json.dumps(counts,sort_keys=True))
if __name__=="__main__":main()
