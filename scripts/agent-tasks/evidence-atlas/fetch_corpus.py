"""Read the exact frozen same-repo raw artifact; never expose raw content in logs."""
import json,hashlib,os,pathlib,urllib.request,urllib.error,zipfile,io
P=pathlib.Path;W=P(os.environ["GITHUB_WORKSPACE"]);D=W/"docs/benchmark/evidence-atlas"
def hash_(b):return hashlib.sha256(b).hexdigest()
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kw):return None
def main():
    a=json.loads((D/"raw-artifact.json").read_text())
    url="https://api.github.com/repos/gustavomhss/HuGR-Lean/actions/artifacts/"+str(a["id"])+"/zip"
    op=urllib.request.build_opener(NoRedirect)
    req=urllib.request.Request(url,headers={"Authorization":"Bearer "+os.environ["ATLAS_ARTIFACT_TOKEN"],"Accept":"application/vnd.github+json","User-Agent":"evidence-atlas"})
    try:
        with op.open(req,timeout=60) as r:data=r.read(a["size"]+1)
    except urllib.error.HTTPError as ex:
        assert ex.code in (301,302,303,307,308)
        loc=ex.headers["Location"];assert loc.startswith("https://")
        # No authorization header on the redirected request.
        with urllib.request.urlopen(urllib.request.Request(loc,headers={"User-Agent":"evidence-atlas"}),timeout=60) as r:data=r.read(a["size"]+1)
    assert len(data)==a["size"] and "sha256:"+hash_(data)==a["digest"],"artifact identity mismatch"
    manifest=json.loads((D/"raw-manifest.json").read_text())
    out=P(os.environ["ATLAS_RAW_DIR"]);out.mkdir()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        ns=[n for n in z.namelist() if not n.endswith("/")]
        assert len(ns)==len(set(ns))
        expected={"manifest.json","sample.json"}|{"raw/"+r["id"]+".bin" for r in manifest["slots"] if r["status"]=="complete"}
        assert set(ns)==expected,(len(ns),len(expected))
        assert json.loads(z.read("manifest.json"))==manifest
        for row in manifest["slots"]:
            if row["status"]!="complete":continue
            n="raw/"+row["id"]+".bin";info=z.getinfo(n)
            assert info.file_size==row["raw_bytes"] and info.file_size<=2*1024*1024
            b=z.read(n);assert hash_(b)==row["raw_sha256"]
            assert "/" not in row["id"] and ".." not in row["id"]
            (out/(row["id"]+".bin")).write_bytes(b)
    print("ATLAS RAW ARTIFACT verified "+str(a["id"])+"; captures "+str(len(list(out.glob("*.bin")))))
if __name__=="__main__":main()
