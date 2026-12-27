"""Independent post-run audit of sanitized metadata only; never invokes any adapter."""
import argparse,base64,csv,hashlib,io,json,os,pathlib,subprocess,sys,urllib.request,urllib.error,zipfile
from collections import Counter
from aggregate import ARMS,summary
P=pathlib.Path
W=P(os.environ["GITHUB_WORKSPACE"]);D=W/"docs/benchmark/evidence-atlas"
def sha(b):return hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_text())
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kw):return None
def download(a):
    url="https://api.github.com/repos/gustavomhss/HuGR-Lean/actions/artifacts/"+str(a["id"])+"/zip"
    op=urllib.request.build_opener(NoRedirect)
    try:
        with op.open(urllib.request.Request(url,headers={"Authorization":"Bearer "+os.environ["ATLAS_ARTIFACT_TOKEN"],"Accept":"application/vnd.github+json","User-Agent":"evidence-atlas-audit"}),timeout=90) as r:b=r.read(a["size"]+1)
    except urllib.error.HTTPError as ex:
        assert ex.code in (301,302,303,307,308)
        loc=ex.headers["Location"];assert loc.startswith("https://")
        with urllib.request.urlopen(urllib.request.Request(loc,headers={"User-Agent":"evidence-atlas-audit"}),timeout=90) as r:b=r.read(a["size"]+1)
    assert len(b)==a["size"] and "sha256:"+sha(b)==a["digest"],a["id"]
    return b
def unpack(a,required):
    with zipfile.ZipFile(io.BytesIO(download(a))) as z:
        files=[n for n in z.namelist() if not n.endswith("/")]
        assert len(files)==len(set(files)) and len(files)==len(required)
        by={P(n).name:n for n in files}
        assert len(by)==len(files) and set(by)==set(required)
        for n in files:
            assert not n.startswith("/") and ".." not in P(n).parts and z.getinfo(n).file_size<=10*1024*1024
        return {k:z.read(n) for k,n in by.items()}
def main():
    a=argparse.ArgumentParser();a.add_argument("--out",required=True);args=a.parse_args()
    meta=load(D/"measurement-artifacts.json");manifest=load(D/"raw-manifest.json");lock=load(D/"tools-lock.json")
    assert meta["run"]==52140830711 and meta["collection_head"]=="eaa857b29ddc3a9f75b42ee69f1cc9ccd92a092d"
    assert len(meta["arms"])==9 and len({v["id"] for v in meta["arms"].values()})==9
    out=P(args.out);out.mkdir();src=out/"source";src.mkdir()
    rows=[];native=[]
    for arm in ARMS:
        ob=meta["arms"][arm];f=unpack(ob,["result.json","native.json","install.json","journal.jsonl"])
        r=json.loads(f["result.json"]);n=json.loads(f["native.json"]);l=json.loads(f["install.json"])
        # Independently verify that the exact same frozen dependency locks and binaries were used.
        expected=lock["arms"][arm]
        for k in ("status","network_isolated","tarballs","npm_lock","npm_lock_digest","binary_sha","asset_sha","source_commit","version"):
            assert l.get(k)==expected.get(k), (arm,k)
        assert l["status"]=="installed" and l["network_isolated"]
        assert r["arm"]==n["arm"]==arm and r["new_inference_calls"]==n["new_inference_calls"]==0 and r["offline_namespace_verified"]
        j=[json.loads(x) for x in f["journal.jsonl"].splitlines()]
        assert j==r["rows"] and len(j)==len({x["id"] for x in j})==120
        assert len(n["rows"])==3 and {x["id"] for x in n["rows"]}=={"git-short","git-log","bats-tap"}
        for x in j:
            k=x.get("discovery_probe")
            if k:assert k["tokens"]==k["request"]["tokens"]+k["response"]["tokens"] and k["receipt_found"]==x["receipt_available"]
        rows+=j;native+=n["rows"]
        d=src/arm;d.mkdir()
        for name in ("result.json","native.json"):(d/name).write_bytes(f[name])
        print("ATLAS AUDIT ARM "+arm+" "+json.dumps({"artifact_id":ob["id"],"journal":len(j),"statuses":dict(Counter(x["status"] for x in j)),"native":len(n["rows"])},sort_keys=True),flush=True)
    # Re-run aggregation of already-measured sanitized rows only; this cannot replay any tool.
    dest=out/"report";subprocess.run([sys.executable,"-B",str(P(__file__).with_name("aggregate.py")),"--manifest",str(D/"raw-manifest.json"),"--in",str(src),"--out",str(dest)],check=True)
    agg=load(dest/"summary.json")
    # Independent straightforward arithmetic, with explicit pair membership.
    for arm in ARMS:
        allr=[r for r in rows if r["arm"]==arm];good=[r for r in allr if r["status"]=="measured"];q=agg["arms"][arm]
        assert len(allr)==120 and len(good)==q["measured"]
        for k,f in [("raw_tokens",lambda x:x["raw"]["tokens"]),("initial_tokens",lambda x:x["initial"]["tokens"]),("markers",lambda x:x["labels"]),("initial_markers",lambda x:x["initial_visible"]),("diagnostics",lambda x:x["diagnostic_labels"]),("initial_diagnostics",lambda x:x["initial_diagnostic_visible"])]:
            assert q[k]==sum(f(x) for x in good),(arm,k)
        ids={x["id"] for x in good}&{x["id"] for x in rows if x["arm"]=="lean" and x["status"]=="measured"}
        pq=agg["pairs_with_lean"][arm];assert pq["n"]==len(ids)
        assert pq["arm_tokens"]==sum(x["initial"]["tokens"] for x in good if x["id"] in ids)
        assert pq["lean_tokens"]==sum(x["initial"]["tokens"] for x in rows if x["arm"]=="lean" and x["id"] in ids)
    if meta.get("aggregate"):
        prev=unpack(meta["aggregate"],["SHA256SUMS","measurement.json","measurements.csv","native.json","summary.json"])
        for name,b in prev.items():assert (dest/name).read_bytes()==b,name
        print("ATLAS AUDIT AGGREGATE exact 5-file match",flush=True)
    # Durable versioned small sanitized evidence. JSON compacted only as an equivalent representation.
    durable=out/"durable";durable.mkdir()
    for name in ("summary.json","native.json"):
        (durable/name).write_text(json.dumps(load(dest/name),sort_keys=True,separators=(",",":"),ensure_ascii=True)+"\n")
    (durable/"measurements.csv").write_bytes((dest/"measurements.csv").read_bytes())
    (durable/"SHA256SUMS").write_text("".join(sha(p.read_bytes())+"  "+p.name+"\n" for p in sorted(durable.iterdir()) if p.is_file()))
    # Public durable data contain no output snippets, receipt IDs, reasoning, prompts or raw source lines.
    for p in sorted(durable.iterdir()):
        b=p.read_bytes();enc=base64.b64encode(b).decode()
        for i in range(0,len(enc),12000):print("ATLAS DURABLE "+p.name+" "+str(i//12000)+" "+enc[i:i+12000],flush=True)
        print("ATLAS DURABLE SHA "+p.name+" "+sha(b),flush=True)
    print("ATLAS AUDIT FINAL "+json.dumps({"verified_arms":9,"journal_rows":len(rows),"native_rows":len(native),"aggregate_exact":bool(meta.get("aggregate")),"new_inference_calls":0},sort_keys=True),flush=True)
if __name__=="__main__":main()
