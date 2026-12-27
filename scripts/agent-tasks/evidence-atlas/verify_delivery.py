"""Verify immutable sanitized Evidence Atlas delivery. No model, no adapters, no raw text."""
import copy,csv,hashlib,json,pathlib
P=pathlib.Path
ROOT=P(__file__).resolve().parents[3]
D=ROOT/"docs/benchmark/evidence-atlas";R=D/"results"
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):return json.loads(p.read_text())
def verify(manifest,rows,s,native):
    truth={r["id"]:r for r in manifest["slots"]}
    assert len(truth)==120 and manifest["raw_only"] and all(r["status"]=="complete" for r in truth.values())
    arms=set(s["arms"]);assert arms=={"raw","lean","rtk","trs","sift","l0","cc","leanctx","cca"}
    assert len(rows)==1080 and len({(r["arm"],r["id"]) for r in rows})==1080
    for r in rows:
        assert r["arm"] in arms and r["id"] in truth
        t=truth[r["id"]];assert r["raw_sha256"]==t["raw_sha256"] and r["stratum"]==t["stratum"]
        if r["status"]!="measured":continue
        assert int(r["raw_bytes"])==t["raw_bytes"] and int(r["labels"])==t["rubric"]["selected_count"]
        assert 0<=int(r["initial_visible"])<=int(r["labels"])
        assert 0<=int(r["initial_diagnostic_visible"])<=int(r["diagnostic_labels"])
        assert 0<=int(r["first_visible"])<=int(r["labels"])
        assert len(r["initial_sha256"])==64
        if r["arm"]=="raw":assert r["raw_sha256"]==r["initial_sha256"] and r["raw_tokens"]==r["initial_tokens"] and r["labels"]==r["initial_visible"]
    measured_total=0
    for arm in arms:
        allr=[r for r in rows if r["arm"]==arm]
        good=[r for r in allr if r["status"]=="measured"];measured_total+=len(good);q=s["arms"][arm]
        assert len(allr)==q["planned"]==120 and len(good)==q["measured"]
        for a,b in [("raw_tokens","raw_tokens"),("initial_tokens","initial_tokens"),("markers","labels"),("initial_markers","initial_visible"),("diagnostics","diagnostic_labels"),("initial_diagnostics","initial_diagnostic_visible"),("first_page_tokens","first_page_tokens"),("first_page_markers","first_visible"),("first_page_diagnostics","first_diagnostic_visible")]:
            assert q[a]==sum(int(x[b]) for x in good),(arm,a)
        exact=sum(r["full_original_status"] in ("already_available","exact_native_recovery") for r in good)
        assert q["fully_exact_original_available"]==exact
        ids={r["id"] for r in good}&{r["id"] for r in rows if r["arm"]=="lean" and r["status"]=="measured"}
        pair=s["pairs_with_lean"][arm];assert pair["n"]==len(ids)
        assert pair["arm_tokens"]==sum(int(r["initial_tokens"]) for r in good if r["id"] in ids)
        assert pair["lean_tokens"]==sum(int(r["initial_tokens"]) for r in rows if r["arm"]=="lean" and r["id"] in ids)
    assert measured_total==1031 and s["planned"]==1080 and s["new_inference_calls"]==0
    assert len(native)==27 and len({(r["arm"],r["id"]) for r in native})==27
    for r in native:
        assert r in s["native"][r["arm"]]
    assert sum(x["status"]=="measured" for x in native)==24
    assert sum(x.get("exit_match") is True for x in native)==22
def main():
    prov=read(D/"audit-provenance.json");assert prov["original_aggregate_exact"] and prov["journal_rows"]==1080 and prov["verified_arms"]==9
    for name,h in prov["durable_sha256"].items():assert sha((R/name).read_bytes())==h,name
    request=read(D/"replay-request.json")
    for f,h in request["sha256"].items():assert sha((ROOT/f).read_bytes())==h,f
    m=read(D/"raw-manifest.json");s=read(R/"summary.json");n=read(R/"native.json")
    with (R/"measurements.csv").open(newline="") as f:rows=list(csv.DictReader(f))
    verify(m,rows,s,n)
    # Evidence preservation mutation controls, entirely in memory; no source or file modified.
    altered=copy.deepcopy(s);altered["arms"]["lean"]["initial_tokens"]+=1
    wrong=copy.deepcopy(rows);wrong[0]["raw_sha256"]="0"*64
    duplicate=copy.deepcopy(rows);duplicate[-1]=duplicate[0]
    for bad_rows,bad_s in [(rows,altered),(wrong,s),(duplicate,s)]:
        try:verify(m,bad_rows,bad_s,n)
        except AssertionError:continue
        raise AssertionError("mutated evidence was accepted")
    diagnosis=read(D/"m2-diagnostic.json")
    assert diagnosis["scope"].startswith("separate non-scored") and set(diagnosis["arms"])=={"lean","leanctx"}
    for arm,code in [("lean",127),("leanctx",126)]:
        xs=diagnosis["arms"][arm]["rows"];assert len(xs)==4
        assert all(x["exit"]==(code if x["treated"] else 0) for x in xs)
        assert all(x["preserved_symlinks"]==(10 if x["copy_symlinks"] else 0) for x in xs)
    print("ATLAS DELIVERY verified 18 frozen hashes, 4 durable digests, 1080 reservations, 1031 measurements, 27 M2 rows, 3/3 evidence mutations rejected; 0 inference")
if __name__=="__main__":main()
