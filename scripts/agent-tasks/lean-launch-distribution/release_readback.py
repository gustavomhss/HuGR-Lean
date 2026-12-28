#!/usr/bin/env python3
"""Read-only release evidence verifier; no tag/release/package mutation.

The rehearsal uses actual staged bytes and explicitly synthetic API metadata.
A positive rehearsal is never public access, attestation or approval evidence.
The live mode is for a future *already published, separately authorized*
immutable release. Even live evidence does not grant publication authority.
"""
import argparse, copy, hashlib, json, pathlib, re, subprocess, tarfile
import urllib.request, urllib.parse
from source_delivery_stage import file_facts, verify_stage
from delivery_contract import require, verify_plan, VERSION, CANDIDATE, SHA

P=pathlib.Path
REPO="gustavomhss/HuGR-Lean"
API="https://api.github.com/repos/"+REPO
WEB="https://github.com/"+REPO
ASSET_HOSTS={"github.com","release-assets.githubusercontent.com",
             "objects.githubusercontent.com","github-releases.githubusercontent.com"}
def parse_json(b):
    def pairs(items):
        result={}
        for k,v in items:
            require(k not in result,"Duplicate JSON field")
            result[k]=v
        return result
    return json.loads(b,object_pairs_hook=pairs)
def exact_assets(stage,receipt):
    plan=receipt["source_delivery"];version=receipt["version"];candidate=receipt["candidate"]
    require(VERSION.fullmatch(version) and CANDIDATE.fullmatch(candidate),"Bad identity")
    require(receipt["stage_verified"] is True and receipt["publication_blocked"] is True
            and all(receipt[k] is False for k in ("public_access_verified","written_offer_approved","license_review_approved")),
            "Expected explicitly unpublished staging receipt")
    require(plan["candidate"]==candidate and plan["version"]==version and plan["publication_blocked"] is True,"Plan identity/state differs")
    asset=plan["source_asset"];archive=f"hugr-lean-{version}.tgz"
    expected_source=f"hugr-lean-{version}-native-source-kit.tar.gz"
    base=f"{WEB}/releases/download/v{version}/"
    require(asset["name"]==expected_source and asset["planned_url"]==base+expected_source and
            asset["planned_checksum_url"]==base+expected_source+".sha256","Source link must be exact public version")
    for n in (archive,expected_source):
        x=receipt["staged_assets"][n]
        require(type(x["bytes"]) is int and 0<x["bytes"]<=200*1024*1024 and SHA.fullmatch(x["sha256"]),"Unbounded asset")
    require(receipt["archive_sha256"]==receipt["staged_assets"][archive]["sha256"],"Archive identity differs")
    require(verify_stage(stage,plan,receipt["archive_sha256"],receipt["staged_assets"][archive]["bytes"])==receipt["staged_assets"],"Stage differs")
    # Bind the nested plan to the exact qualified archive, not merely the
    # top-level hold flag in a potentially self-asserted staging receipt.
    with tarfile.open(stage/archive,"r:gz") as t:
        idx=parse_json(t.extractfile("package/licenses/native-launch/source-index.json").read())
        embedded=parse_json(t.extractfile("package/licenses/native-launch/source-delivery.json").read())
    verify_plan(plan,version,candidate,idx)
    require(plan==embedded,"Packaged source delivery plan differs")
    def byte_facts(b):return {"bytes":len(b),"sha256":hashlib.sha256(b).hexdigest()}
    expected=copy.deepcopy(receipt["staged_assets"])
    for n,x in receipt["staged_assets"].items():
        expected[n+".sha256"]=byte_facts((x["sha256"]+"  "+n+"\n").encode("ascii"))
    expected["source-delivery.json"]=byte_facts((json.dumps(plan,indent=2,sort_keys=True)+"\n").encode("utf-8"))
    # All three sidecars are byte-bound to canonical serialization;
    # semantically equivalent alternate bytes are not accepted.
    require(len(expected)==5 and {p.name:file_facts(p) for p in stage.iterdir()}==expected,"Noncanonical staged asset bytes")
    return candidate,version,expected
def frozen_inventory(candidate,version,assets,receipt_path):
    return {"schema":1,"candidate":candidate,"version":version,"staging_receipt":file_facts(receipt_path),
            "asset_inventory":assets,"publication_blocked":True}
def bind_inventory(expected,actual):
    require(actual==expected,"Frozen five-asset inventory or staging receipt differs")
def asset_url(version,name):return f"{WEB}/releases/download/v{version}/{name}"
def verify_release(release,version,assets):
    require(release.get("tag_name")=="v"+version and release.get("draft") is False and
            release.get("prerelease") is False and release.get("immutable") is True,
            "Require final immutable exact-version release")
    require(type(release.get("id")) is int and release["id"]>0 and
            isinstance(release.get("published_at"),str) and release["published_at"],"Published release identity missing")
    require(release.get("html_url")==f"{WEB}/releases/tag/v{version}","Unexpected release URL")
    require(isinstance(release.get("assets"),list) and len(release["assets"])==len(assets),"Asset inventory differs")
    names=set();ids=set()
    for a in release["assets"]:
        n=a.get("name");i=a.get("id")
        require(n in assets and n not in names and type(i) is int and i>0 and i not in ids,"Duplicate or unknown release asset")
        names.add(n);ids.add(i)
        require(a.get("state")=="uploaded" and type(a.get("size")) is int and
                a["size"]==assets[n]["bytes"] and a.get("digest")=="sha256:"+assets[n]["sha256"] and
                a.get("browser_download_url")==asset_url(version,n),"Release asset identity differs: "+n)
    require(names==set(assets),"Missing expected release asset")
def verify_tag(get_json,version,candidate):
    obj=get_json(f"{API}/git/ref/tags/v{version}")
    require(obj.get("ref")==f"refs/tags/v{version}","Tag ref mismatch")
    obj=obj["object"];seen=set()
    for _ in range(5):
        sha=obj.get("sha");typ=obj.get("type")
        require(isinstance(sha,str) and CANDIDATE.fullmatch(sha) and sha not in seen,"Invalid/repeated Git tag object")
        seen.add(sha)
        if typ=="commit":
            require(sha==candidate,"Tag does not resolve to qualified commit")
            return sha
        require(typ=="tag","Tag did not resolve to a commit")
        row=get_json(f"{API}/git/tags/{sha}")
        require(row.get("sha")==sha,"Annotated tag identity mismatch")
        obj=row["object"]
    raise ValueError("Annotated tag chain exceeds bound")
def safe_url(url,hosts):
    u=urllib.parse.urlsplit(url)
    require(u.scheme=="https" and u.hostname in hosts and u.username is None and u.password is None and
            u.port in (None,443) and not u.fragment,"Unexpected public URL/redirect")
    return u
class Redirect(urllib.request.HTTPRedirectHandler):
    def __init__(self,hosts):self.hosts=hosts
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        safe_url(newurl,self.hosts)
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def anonymous_get(url,hosts,limit,decode=False):
    # No credentials or proxy env, default TLS verification, bounded HTTPS GET only.
    safe_url(url,hosts)
    op=urllib.request.build_opener(urllib.request.ProxyHandler({}),Redirect(hosts))
    req=urllib.request.Request(url,headers={"User-Agent":"HuGR-Lean-release-readback/1","Accept":"application/vnd.github+json" if decode else "application/octet-stream"},method="GET")
    with op.open(req,timeout=90) as f:
        safe_url(f.geturl(),hosts)
        require(f.status==200,"Public GET did not return 200")
        h=hashlib.sha256();n=0;data=[]
        for b in iter(lambda:f.read(1048576),b""):
            n+=len(b);require(n<=limit,"Public response exceeded expected bound")
            h.update(b)
            if decode:data.append(b)
    if decode:return parse_json(b"".join(data))
    return {"bytes":n,"sha256":h.hexdigest()}
def measure_assets(version,assets,measure):
    result={}
    for n,x in assets.items():
        got=measure(asset_url(version,n),n,x["bytes"])
        require(got==x,"Public asset byte mismatch: "+n)
        result[n]=got
    return result
def attestation_read_only(version,stage,assets):
    # These commands verify an existing immutable release and its assets.
    # A read-only GH_TOKEN can authenticate CLI API reads; the asset GET above
    # is independent anonymous proof. Never infer attestation from a JSON flag.
    checks=[["gh","release","verify","v"+version,"--repo",REPO]]
    checks.extend(["gh","release","verify-asset","v"+version,str(stage/n),"--repo",REPO] for n in sorted(assets))
    for cmd in checks:
        r=subprocess.run(cmd,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=120)
        require(r.returncode==0,"GitHub release attestation verification failed")
    return {"release_verified":True,"assets_verified":len(assets),"commands":len(checks)}
def synthetic_release(version,assets):
    return {"id":1,"tag_name":"v"+version,"draft":False,"prerelease":False,"immutable":True,
            "published_at":"synthetic-not-live","html_url":f"{WEB}/releases/tag/v{version}",
            "assets":[{"name":n,"id":i+1,"state":"uploaded","size":x["bytes"],"digest":"sha256:"+x["sha256"],
                        "browser_download_url":asset_url(version,n)} for i,(n,x) in enumerate(sorted(assets.items()))]}
def rehearsal(stage,candidate,version,assets,receipt,inventory):
    release=synthetic_release(version,assets)
    ref=f"{API}/git/ref/tags/v{version}";tagobj="f"*40
    tag=f"{API}/git/tags/{tagobj}"
    fixture={ref:{"ref":f"refs/tags/v{version}","object":{"sha":tagobj,"type":"tag"}},
             tag:{"sha":tagobj,"object":{"sha":candidate,"type":"commit"}}}
    verify_release(release,version,assets);verify_tag(fixture.__getitem__,version,candidate)
    verify_tag({ref:{"ref":f"refs/tags/v{version}","object":{"sha":candidate,"type":"commit"}}}.__getitem__,version,candidate)
    measure_assets(version,assets,lambda url,n,size:file_facts(stage/n))
    rejected=[]
    def reject(name,fn):
        try:fn()
        except (ValueError,KeyError,TypeError):rejected.append(name)
        else:raise AssertionError("Mutation accepted "+name)
    def alter(name,edit):
        r=copy.deepcopy(release);edit(r)
        reject(name,lambda:verify_release(r,version,assets))
    for name,edit in {
      "mutable":lambda r:r.update(immutable=False),"draft":lambda r:r.update(draft=True),
      "prerelease":lambda r:r.update(prerelease=True),"wrong-version":lambda r:r.update(tag_name="v0.0.0"),
      "other-release":lambda r:r.update(html_url=WEB+"/releases/latest"),"unpublished":lambda r:r.update(published_at=None),
      "missing-asset":lambda r:r["assets"].pop(),"extra-asset":lambda r:r["assets"].append(r["assets"][0]),
      "duplicate-name":lambda r:r["assets"][1].update(name=r["assets"][0]["name"]),
      "duplicate-id":lambda r:r["assets"][1].update(id=r["assets"][0]["id"]),
      "wrong-size":lambda r:r["assets"][0].update(size=0),"wrong-digest":lambda r:r["assets"][0].update(digest="sha256:"+"0"*64),
      "no-digest":lambda r:r["assets"][0].update(digest=None),"wrong-state":lambda r:r["assets"][0].update(state="starter"),
      "foreign-url":lambda r:r["assets"][0].update(browser_download_url="https://example.com/asset"),
      "moving-url":lambda r:r["assets"][0].update(browser_download_url=WEB+"/releases/latest")
    }.items():alter(name,edit)
    for name,obj in {"moved-tag":{"sha":"0"*40,"type":"commit"},"tag-tree":{"sha":candidate,"type":"tree"},
                     "tag-cycle":{"sha":tagobj,"type":"tag"}}.items():
        copied=copy.deepcopy(fixture);copied[tag]["object"]=obj
        reject(name,lambda c=copied:verify_tag(c.__getitem__,version,candidate))
    reject("wrong-byte-stream",lambda:measure_assets(version,assets,lambda u,n,s:{"bytes":s,"sha256":"0"*64}))
    reject("insecure-redirect",lambda:safe_url("http://release-assets.githubusercontent.com/a",ASSET_HOSTS))
    reject("foreign-redirect",lambda:safe_url("https://example.com/a",ASSET_HOSTS))
    reject("embedded-credentials",lambda:safe_url("https://user:pass@github.com/a",ASSET_HOSTS))
    reject("duplicate-json-field",lambda:parse_json(b'{"immutable":true,"immutable":false}'))
    # Actual sidecars: the old semantic checks alone admitted CRLF,
    # alternate whitespace, and duplicate keys. Restore after each control.
    manifest=stage/"source-delivery.json"
    checksum=stage/(receipt["source_delivery"]["source_asset"]["name"]+".sha256")
    for name,path,edit in (
      ("sha-sidecar-crlf",checksum,lambda b:b.replace(b"\n",b"\r\n")),
      ("delivery-json-whitespace",manifest,lambda b:b+b" "),
      ("delivery-json-duplicate-key",manifest,lambda b:b.replace(b'"publication_blocked": true',b'"publication_blocked": true, "publication_blocked": true',1)),
    ):
        original=path.read_bytes();mutated=edit(original);require(mutated!=original,"Mutation ineffective")
        try:
            path.write_bytes(mutated)
            reject(name,lambda:exact_assets(stage,receipt))
        finally:path.write_bytes(original)
    require(exact_assets(stage,receipt)==(candidate,version,assets),"Restored stage differs")
    for name,edit in {
      "inventory-missing-sidecar":lambda x:x["asset_inventory"].pop("source-delivery.json"),
      "inventory-wrong-sidecar-digest":lambda x:x["asset_inventory"]["source-delivery.json"].update(sha256="0"*64),
      "inventory-wrong-receipt-digest":lambda x:x["staging_receipt"].update(sha256="0"*64),
      "inventory-false-publish":lambda x:x.update(publication_blocked=False),
    }.items():
        mutated=copy.deepcopy(inventory);edit(mutated)
        reject(name,lambda:bind_inventory(inventory,mutated))
    changed=copy.deepcopy(receipt);changed["source_delivery"]["public_access_verified"]=True
    original=manifest.read_bytes()
    try:
        manifest.write_text(json.dumps(changed["source_delivery"],indent=2,sort_keys=True)+"\n")
        reject("nested-plan-false-public",lambda:exact_assets(stage,changed))
    finally:manifest.write_bytes(original)
    require(exact_assets(stage,receipt)==(candidate,version,assets),"Restored nested plan differs")
    return {"rehearsal":True,"synthetic_release_metadata":True,"actual_five_local_assets_verified":True,
            "mutations_rejected":rejected,"public_access_verified":False,"release_attestation_verified":False,
            "publication_blocked":True}
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--mode",choices=["freeze","rehearsal","public-readback"],required=True)
    p.add_argument("--stage",type=P,required=True);p.add_argument("--receipt",type=P,required=True);p.add_argument("--inventory",type=P);p.add_argument("--out",type=P,required=True)
    a=p.parse_args();receipt=parse_json(a.receipt.read_bytes())
    candidate,version,assets=exact_assets(a.stage,receipt)
    expected=frozen_inventory(candidate,version,assets,a.receipt)
    require(not a.out.exists(),"Refuse overwriting receipt")
    if a.mode=="freeze":
        require(a.inventory is None,"Freeze does not consume another inventory")
        a.out.write_text(json.dumps(expected,indent=2,sort_keys=True)+"\n")
        print("FROZEN FIVE ASSET INVENTORY "+json.dumps(expected,separators=(",",":")),flush=True)
        return
    require(a.inventory is not None,"A prior frozen asset inventory is required")
    inventory=parse_json(a.inventory.read_bytes());bind_inventory(expected,inventory)
    if a.mode=="rehearsal":result=rehearsal(a.stage,candidate,version,assets,receipt,inventory)
    else:
        get=lambda url:anonymous_get(url,{"api.github.com"},4*1024*1024,True)
        release=get(f"{API}/releases/tags/v{version}")
        verify_release(release,version,assets);verify_tag(get,version,candidate)
        got=measure_assets(version,assets,lambda u,n,s:anonymous_get(u,ASSET_HOSTS,s))
        att=attestation_read_only(version,a.stage,assets)
        # Re-read metadata/ref after all downloads and attestation checks.
        again=get(f"{API}/releases/tags/v{version}");verify_release(again,version,assets)
        require(again["id"]==release["id"],"Release identity changed during verification");verify_tag(get,version,candidate)
        result={"rehearsal":False,"synthetic_release_metadata":False,"release_id":release["id"],
                "public_access_verified":True,"public_assets":got,"release_attestation_verified":True,"attestation":att,
                "publication_blocked":True}
    result.update(candidate=candidate,version=version,asset_inventory=assets,inventory_receipt=file_facts(a.inventory),license_review_approved=False,written_offer_approved=False)
    require(not a.out.exists(),"Refuse overwriting receipt")
    a.out.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("RELEASE READBACK EVIDENCE "+json.dumps(result,separators=(",",":")),flush=True)
if __name__=="__main__":main()
