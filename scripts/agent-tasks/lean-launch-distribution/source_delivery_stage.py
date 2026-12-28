#!/usr/bin/env python3
"""Stage the exact future versioned source asset privately; never upload/publish."""
import argparse, hashlib, json, pathlib, shutil, tarfile
from native_archive import verify_archive, validate_source_index, read, facts, require, ARCHES
from delivery_contract import verify_plan
P=pathlib.Path
def stream(file):
    h=hashlib.sha256();n=0
    for b in iter(lambda:file.read(1048576),b""):h.update(b);n+=len(b)
    return {"bytes":n,"sha256":h.hexdigest()}
def file_facts(p):
    require(p.is_file() and not p.is_symlink(),"Expected regular file")
    with p.open("rb") as f:return stream(f)
def audit_kit(kit,index,archive):
    require(file_facts(kit)=={"bytes":index["kit_bytes"],"sha256":index["kit_sha256"]},"Source kit identity mismatch")
    expected={}
    for src in index["sources"]:
        for f in src["file_inventory"]:
            expected["sources/blobs/"+f["sha256"]]={"sha256":f["sha256"],"bytes":f["bytes"]}
    require(len(expected)==index["unique_source_files"] and sum(x["bytes"] for x in expected.values())==index["source_unique_bytes"],"Source blob inventory differs")
    source_only=index.get("kit_format")=="source-only-v1"
    package_index=None;proofs=[]
    with tarfile.open(archive,"r:gz") as t:
        for arch in ARCHES:
            name=f"package/licenses/native-launch/{arch}/build-provenance.json"
            p=t.extractfile(name).read();proof=json.loads(p);proofs.append(proof);base=f"builders/{arch}/"
            expected[base+"build-provenance.json"]=facts(p)
            for filename,meta in proof["bridge_files"].items():
                if not (source_only and filename=="bridge"):expected[base+"relink/"+filename]=meta
            for row in proof["notices"]:
                expected[base+"notices/"+row["file"]]={"bytes":row["bytes"],"sha256":row["sha256"]}
        package_index=json.loads(t.extractfile("package/licenses/native-launch/source-index.json").read())
        if source_only:
            for n,key in (("NOTICE","notice_sha256"),("LICENSE","license_sha256")):
                body=t.extractfile("package/"+n).read();require(facts(body)["sha256"]==index[key],"Source-only terms differ from archive");expected[n]=facts(body)
    require(package_index==index,"Packaged source index differs")
    validate_source_index(index,proofs,index["candidate"])
    seen=set();instructions={}
    with tarfile.open(kit,"r|gz") as t:
        for member in t:
            name=member.name
            require(member.isfile() and name not in seen and all(x and x not in (".","..") for x in name.split("/")),"Unsafe source kit member")
            seen.add(name);body=t.extractfile(member)
            if name=="sources.json":
                require(json.loads(body.read())=={"candidate":index["candidate"],"sources":index["sources"]},"Source kit records differ")
            elif name in ("README.md","materialize_sources.py","relink-helper.py"):
                instructions[name]=stream(body)
            else:require(name in expected and stream(body)==expected[name],"Source/relink kit member differs "+name)
    names=set(expected)|{"sources.json","README.md","materialize_sources.py","relink-helper.py"}
    require(seen==names,"Missing/extra kit members")
    if source_only:
        require(instructions["materialize_sources.py"]["sha256"]==index["materialize_sha256"],"Source materializer differs")
    if index.get("schema")==2:
        require(instructions["README.md"]["sha256"]==index["kit_readme_sha256"],"Versioned source-kit README differs")
    require(instructions["relink-helper.py"]["sha256"]==index["relink_helper_sha256"] and
            file_facts(P(__file__).with_name("user_relink.py"))==instructions["relink-helper.py"],"Bundled user relink recipe differs")
    return {"verified_members":len(seen),"source_blobs":index["unique_source_files"],"instructions":instructions}
def verify_stage(stage,plan,archive_sha,archive_bytes):
    asset=plan["source_asset"];binary=f"hugr-lean-{plan['version']}.tgz"
    expected={asset["name"]:{"bytes":asset["bytes"],"sha256":asset["sha256"]},
              binary:{"bytes":archive_bytes,"sha256":archive_sha}}
    for name,meta in expected.items():
        require(file_facts(stage/name)==meta,"Staged release asset differs: "+name)
        checksum=meta["sha256"]+"  "+name+"\n"
        require((stage/(name+".sha256")).read_text()==checksum,"Staged checksum differs: "+name)
    require(json.loads((stage/"source-delivery.json").read_bytes())==plan,"Staged source delivery plan differs")
    require(set(x.name for x in stage.iterdir())=={*(n for n in expected),*(n+".sha256" for n in expected),"source-delivery.json"},"Unexpected asset staging")
    return expected
def stage_mutations(stage,plan,archive_sha,archive_bytes):
    asset=plan["source_asset"];checksum=stage/(asset["name"]+".sha256");original=checksum.read_bytes()
    bad=0
    try:
        checksum.write_text("0"*64+"  "+asset["name"]+"\n")
        try:verify_stage(stage,plan,archive_sha,archive_bytes)
        except ValueError:bad+=1
        else:raise AssertionError("Bad staged checksum accepted")
    finally:checksum.write_bytes(original)
    payload=stage/asset["name"];moved=stage/"held-source-asset"
    try:
        payload.rename(moved)
        try:verify_stage(stage,plan,archive_sha,archive_bytes)
        except ValueError:bad+=1
        else:raise AssertionError("Missing staged asset accepted")
    finally:moved.rename(payload)
    p=stage/"source-delivery.json";original=p.read_bytes()
    try:
        false=json.loads(original);false["publication_blocked"]=False
        p.write_text(json.dumps(false))
        try:verify_stage(stage,plan,archive_sha,archive_bytes)
        except ValueError:bad+=1
        else:raise AssertionError("False staged publication state accepted")
    finally:p.write_bytes(original)
    verify_stage(stage,plan,archive_sha,archive_bytes)
    return bad
def main():
    p=argparse.ArgumentParser()
    for n in ("archive","kit","index","candidate","version","archive-sha","stage","out"):p.add_argument("--"+n,required=True)
    a=p.parse_args();archive=P(a.archive);kit=P(a.kit);index=json.loads(read(P(a.index)));stage=P(a.stage)
    archive_facts=file_facts(archive)
    require(archive_facts["sha256"]==a.archive_sha,"Canonical archive SHA mismatch")
    proof=verify_archive(archive,a.candidate);plan=proof["source_delivery"];verify_plan(plan,a.version,a.candidate,index)
    audit=audit_kit(kit,index,archive)
    require(not stage.exists(),"Refuse overwriting delivery staging")
    stage.mkdir()
    asset=plan["source_asset"];binary=f"hugr-lean-{a.version}.tgz"
    # The future immutable release must carry source and binary together.
    # Stage privately here, rather than create a GitHub Release or tag.
    for src,name,sha in ((kit,asset["name"],asset["sha256"]),(archive,binary,a.archive_sha)):
        shutil.copyfile(src,stage/name)
        (stage/(name+".sha256")).write_text(sha+"  "+name+"\n")
    (stage/"source-delivery.json").write_text(json.dumps(plan,indent=2,sort_keys=True)+"\n")
    staged=verify_stage(stage,plan,a.archive_sha,archive_facts["bytes"])
    verify_plan(json.loads((stage/"source-delivery.json").read_bytes()),a.version,a.candidate,index)
    mutations=stage_mutations(stage,plan,a.archive_sha,archive_facts["bytes"])
    require(mutations==3,"Staged source/binary asset mutation proof incomplete")
    result={"candidate":a.candidate,"version":a.version,"archive_sha256":a.archive_sha,
            "stage_verified":True,"staged_assets":staged,"stage_mutations_rejected":mutations,
            "source_delivery":plan,"kit_audit":audit,
            "public_access_verified":False,"written_offer_approved":False,
            "license_review_approved":False,"publication_blocked":True}
    P(a.out).write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("SOURCE DELIVERY STAGED "+json.dumps(result,separators=(",",":")),flush=True)
if __name__=="__main__":main()
