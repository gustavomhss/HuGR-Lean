"""Independent sanitized aggregation. Recheck every reserved row against the frozen raw manifest."""
import argparse,csv,json,pathlib,hashlib,statistics
from collections import Counter
P=pathlib.Path
ARMS=["raw","lean","rtk","trs","sift","l0","cc","leanctx","cca"]
STRATA=["tests","build","structured","search","small","ci_failure"]
POLICIES=["default","visible_query","privileged_query","full"]
def write(p,o):p.write_text(json.dumps(o,sort_keys=True,indent=2,ensure_ascii=False)+"\n")
def read(p):return json.loads(p.read_text())
def digest(b):return hashlib.sha256(b).hexdigest()
def ratio(a,b):return a/b if b else None
def stats(rows):
    m=[r for r in rows if r["status"]=="measured"]
    sm=lambda f:sum(f(r) for r in m)
    n=sm(lambda r:r["labels"]);d=sm(lambda r:r["diagnostic_labels"]);rt=sm(lambda r:r["raw"]["tokens"]);it=sm(lambda r:r["initial"]["tokens"])
    x={"planned":len(rows),"measured":len(m),"statuses":dict(Counter(r["status"] for r in rows)),
       "reasons":dict(Counter(r.get("reason","unspecified") for r in rows if r["status"]!="measured")),
       "modes":dict(Counter(r["mode"] for r in m)),"raw_tokens":rt,"initial_tokens":it,"initial_to_raw_ratio":ratio(it,rt),
       "raw_bytes":sm(lambda r:r["raw"]["bytes"]),"initial_bytes":sm(lambda r:r["initial"]["bytes"]),"median_ratio_nonempty":statistics.median([r["initial"]["tokens"]/r["raw"]["tokens"] for r in m if r["raw"]["tokens"]]) if any(r["raw"]["tokens"] for r in m) else None,
       "markers":n,"initial_markers":sm(lambda r:r["initial_visible"]),"marker_coverage":ratio(sm(lambda r:r["initial_visible"]),n),
       "diagnostics":d,"initial_diagnostics":sm(lambda r:r["initial_diagnostic_visible"]),"diagnostic_coverage":ratio(sm(lambda r:r["initial_diagnostic_visible"]),d),
       "first_page_tokens":sm(lambda r:r["first_page"]["tokens"]),"first_page_markers":sm(lambda r:r["first_visible"]),"first_page_diagnostics":sm(lambda r:r["first_diagnostic_visible"]),
       "zero_marker_observations":sum(r["labels"]==0 for r in m),"zero_diagnostic_observations":sum(r["diagnostic_labels"]==0 for r in m),
       "fully_exact_original_available":sum(r["full_original_status"] in ("already_available","exact_native_recovery") for r in m),
       "availability":dict(Counter(r["full_original_status"] for r in m)),"receipt_discovery":dict(Counter(r["receipt_discoverability"] for r in m)),
       "discovery_probes":sum("discovery_probe" in r for r in m),"discovery_probe_tokens":sm(lambda r:r.get("discovery_probe",{}).get("tokens",0)),
       "unsuccessful_discovery_probes":sum("discovery_probe" in r and not r["discovery_probe"]["receipt_found"] for r in m),"unsuccessful_discovery_probe_tokens":sm(lambda r:r.get("discovery_probe",{}).get("tokens",0) if not r.get("receipt_available") else 0),
       "body_exact":sum(r["body_exact_raw"] for r in m),"presentation_exact":sum(r["presentation_exact_raw"] for r in m),
       "initial_all_markers":sum(r["labels"]>0 and r["labels"]==r["initial_visible"] for r in m),
       "initial_all_diagnostics":sum(r["diagnostic_labels"]>0 and r["diagnostic_labels"]==r["initial_diagnostic_visible"] for r in m)}
    kinds={}
    for r in m:
        for k,c in r["selected_by_kind"].items():
            v=kinds.setdefault(k,{"total":0,"visible":0});v["total"]+=c;v["visible"]+=r["initial_visible_by_kind"].get(k,0)
    x["kind_coverage"]=kinds
    curves={}
    for p in POLICIES:
        allop=[(r,r.get("recovery",{}).get(p,{})) for r in m]
        ok=[(r,o) for r,o in allop if o.get("status")=="returned"]
        curves[p]={"attempted":sum(bool(o) for r,o in allop),"returned":len(ok),"status_counts":dict(Counter(o.get("status","no_operation") for r,o in allop)),
                   "initial_tokens":sum(r["initial"]["tokens"] for r,o in ok),"additional_tokens":sum(o["additional_tokens"] for r,o in ok),
                   "conditional_total_tokens":sum(o["conditional_total_tokens"] for r,o in ok),
                   "raw_tokens_same_cohort":sum(r["raw"]["tokens"] for r,o in ok),
                   "markers":sum(r["labels"] for r,o in ok),"initial_markers":sum(r["initial_visible"] for r,o in ok),"union_markers":sum(o["visible_union"] for r,o in ok),
                   "diagnostics":sum(r["diagnostic_labels"] for r,o in ok),"initial_diagnostics":sum(r["initial_diagnostic_visible"] for r,o in ok),"union_diagnostics":sum(o["diagnostic_union"] for r,o in ok),
                   "exact_response":sum(o["response_exact_raw"] for r,o in ok),"exact_archive_payload":sum(o["archive_payload_exact"] is True for r,o in ok)}
    x["conditional_curves"]=curves
    return x
def validate(m,records):
    truth={r["id"]:r for r in m["slots"]};assert len(truth)==120 and m["raw_only"]
    assert len(records)==9*120 and len({(r["arm"],r["id"]) for r in records})==len(records)
    for r in records:
        y=truth[r["id"]];assert r["arm"] in ARMS and r["stratum"]==y["stratum"] and r["raw_sha256"]==y["raw_sha256"]
        if r["status"]!="measured":continue
        assert y["status"]=="complete" and r["raw"]["sha256"]==y["raw_sha256"] and r["raw"]["bytes"]==y["raw_bytes"]
        assert r["rubric_digest"]==y["rubric"]["digest"] and r["labels"]==y["rubric"]["selected_count"] and r["selected_by_kind"]==y["rubric"]["selected_by_kind"]
        assert 0<=r["initial_visible"]<=r["labels"] and 0<=r["initial_diagnostic_visible"]<=r["diagnostic_labels"]
        assert r["initial"]["bytes"]==r["stdout"]["bytes"]+r["stderr"]["bytes"]
        assert r["literal_coverage"]==ratio(r["initial_visible"],r["labels"])
        assert r["diagnostic_coverage"]==ratio(r["initial_diagnostic_visible"],r["diagnostic_labels"])
        assert r["original_exit"]==y["exit"]
        if r["arm"]=="raw":
            assert r["initial"]==r["raw"] and r["body_exact_raw"] and r["initial_visible"]==r["labels"]
        for o in r.get("recovery",{}).values():
            if o.get("status") not in ("returned","retrieval_error"):continue
            add=o["response"]["tokens"]+o["request"]["tokens"]
            if o["discovery"]:add+=o["discovery"]["response"]["tokens"]+o["discovery"]["request"]["tokens"]
            assert o["additional_tokens"]==add and o["conditional_total_tokens"]==r["initial"]["tokens"]+add
            assert r["initial_visible"]<=o["visible_union"]<=r["labels"]
            assert r["initial_diagnostic_visible"]<=o["diagnostic_union"]<=r["diagnostic_labels"]
    assert sum(r["arm"]=="raw" and r["status"]=="measured" for r in records)==120
def summary(m,records,native):
    validate(m,records)
    byarm={a:[r for r in records if r["arm"]==a] for a in ARMS}
    result={"schema":"atlas-mechanical-summary-v1","planned":len(records),"raw_reserved":120,"new_inference_calls":0,
            "raw_total_selected_markers":sum(r["rubric"]["selected_count"] for r in m["slots"]),
            "raw_overlong_unadjudicated":sum(r["rubric"]["overlong_unadjudicated"] for r in m["slots"]),
            "raw_without_markers":sum(r["rubric"]["selected_count"]==0 for r in m["slots"]),
            "arms":{a:stats(byarm[a]) for a in ARMS},
            "strata":{a:{s:stats([r for r in byarm[a] if r["stratum"]==s]) for s in sorted({r["stratum"] for r in records})} for a in ARMS}}
    common={}
    for a in ARMS:
        ids={r["id"] for r in byarm[a] if r["status"]=="measured"}&{r["id"] for r in byarm["lean"] if r["status"]=="measured"}
        rr=[r for r in byarm[a] if r["id"] in ids];ll=[r for r in byarm["lean"] if r["id"] in ids]
        ss=stats(rr);ls=stats(ll)
        common[a]={"n":len(ids),"id_sha256":digest(("\n".join(sorted(ids))+"\n").encode()),"arm_tokens":ss["initial_tokens"],"lean_tokens":ls["initial_tokens"],
                   "arm_markers":ss["initial_markers"],"lean_markers":ls["initial_markers"],"denominator_markers":ls["markers"],
                   "arm_diagnostics":ss["initial_diagnostics"],"lean_diagnostics":ls["initial_diagnostics"],"denominator_diagnostics":ls["diagnostics"]}
    result["pairs_with_lean"]=common
    ids=set.intersection(*[{r["id"] for r in byarm[a] if r["status"]=="measured"} for a in ARMS])
    result["all_nine_common"]={"n":len(ids),"id_sha256":digest(("\n".join(sorted(ids))+"\n").encode()),"arms":{a:stats([r for r in byarm[a] if r["id"] in ids]) for a in ARMS}}
    assert len(native)==9*3 and len({(r["arm"],r["id"]) for r in native})==27
    result["native"]={a:[r for r in native if r["arm"]==a] for a in ARMS}
    return result
def main():
    a=argparse.ArgumentParser();a.add_argument("--manifest",required=True);a.add_argument("--in",dest="inp",required=True);a.add_argument("--out",required=True);args=a.parse_args()
    m=read(P(args.manifest));src=P(args.inp);out=P(args.out);out.mkdir()
    files=[read(p) for p in src.rglob("result.json")];assert len(files)==9 and len({x["arm"] for x in files})==9
    for r in files:assert r["mode"]=="real" and r.get("new_inference_calls",0)==0
    rows=sorted([r for f in files for r in f["rows"]],key=lambda r:(r["arm"],r["id"]))
    nfiles=[read(p) for p in src.rglob("native.json")];assert len(nfiles)==9
    native=sorted([r for f in nfiles for r in f["rows"]],key=lambda r:(r["arm"],r["id"]))
    result=summary(m,rows,native)
    write(out/"summary.json",result);write(out/"native.json",native);write(out/"measurement.json",{"rows":rows})
    with (out/"measurements.csv").open("w",newline="") as f:
        fields=["id","arm","stratum","status","reason","mode","raw_sha256","raw_bytes","raw_tokens","initial_bytes","initial_tokens","initial_sha256","labels","diagnostic_labels","initial_visible","initial_diagnostic_visible","first_page_tokens","first_visible","first_diagnostic_visible","body_exact_raw","full_original_status","receipt_discoverability","adapter_exit","original_exit"]
        w=csv.DictWriter(f,fieldnames=fields);w.writeheader()
        for r in rows:
            x={k:r.get(k) for k in fields};x.update({"raw_bytes":r.get("raw",{}).get("bytes"),"raw_tokens":r.get("raw",{}).get("tokens"),"initial_bytes":r.get("initial",{}).get("bytes"),"initial_tokens":r.get("initial",{}).get("tokens"),"initial_sha256":r.get("initial",{}).get("sha256"),"first_page_tokens":r.get("first_page",{}).get("tokens")});w.writerow(x)
    (out/"SHA256SUMS").write_text("".join(digest(p.read_bytes())+"  "+p.name+"\n" for p in sorted(out.iterdir()) if p.is_file()))
    brief={"planned":result["planned"],"raw_total_selected_markers":result["raw_total_selected_markers"],"arms":{a:{k:v for k,v in x.items() if k not in ("kind_coverage","conditional_curves")} for a,x in result["arms"].items()},"pairs_with_lean":result["pairs_with_lean"],"common_n":result["all_nine_common"]["n"],"native":{a:[{k:r.get(k) for k in ("id","status","reason","exit_match","both_clean","exact_stdout","exact_stderr")} for r in rs] for a,rs in result["native"].items()}}
    print("ATLAS AGGREGATE "+json.dumps(brief,sort_keys=True,separators=(",",":")),flush=True)
    for a,x in result["arms"].items():print("ATLAS CURVE "+a+" "+json.dumps(x["conditional_curves"],sort_keys=True,separators=(",",":")),flush=True)
    for a,ss in result["strata"].items():print("ATLAS STRATA "+a+" "+json.dumps({s:{k:v for k,v in x.items() if k in ("planned","measured","raw_tokens","initial_tokens","markers","initial_markers","diagnostics","initial_diagnostics","availability","reasons")} for s,x in ss.items()},sort_keys=True,separators=(",",":")),flush=True)
if __name__=="__main__":main()
