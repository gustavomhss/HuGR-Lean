#!/usr/bin/env python3
"""Read-only audit of one completed native-distribution rehearsal's exact artifacts."""
import argparse, hashlib, json, pathlib, re, tarfile
from native_archive import ARCHES, require, read, facts, validate_builder, validate_source_index, verify_archive
P=pathlib.Path
def jsonfile(p):return json.loads(read(p))
def stream_facts(file):
    h=hashlib.sha256();n=0
    for b in iter(lambda:file.read(1048576),b""):h.update(b);n+=len(b)
    return {"sha256":h.hexdigest(),"bytes":n}
def kit_audit(path,index,builders,proofs):
    with path.open("rb") as f:actual=stream_facts(f)
    require(actual=={"sha256":index["kit_sha256"],"bytes":index["kit_bytes"]},"Source kit digest differs")
    expected={}
    for r in index["sources"]:
        for f in r["file_inventory"]:
            expected["sources/blobs/"+f["sha256"]]={"sha256":f["sha256"],"bytes":f["bytes"]}
    require(len(expected)==index["unique_source_files"] and sum(x["bytes"] for x in expected.values())==index["source_unique_bytes"],"Source blob inventory differs")
    for arch,p in zip(ARCHES,proofs):
        base=f"builders/{arch}/"
        for name,meta in p["bridge_files"].items():expected[base+"relink/"+name]=meta
        for row in p["notices"]:expected[base+"notices/"+row["file"]]={"sha256":row["sha256"],"bytes":row["bytes"]}
        expected[base+"build-provenance.json"]=facts(read(builders/("native-launch-helper-"+arch)/"build-provenance.json"))
    seen=set();instructions={}
    with tarfile.open(path,"r|gz") as tar:
        for member in tar:
            name=member.name
            require(member.isfile() and name not in seen and all(x and x not in {".",".."} for x in name.split("/")),"Unsafe/duplicate kit member")
            seen.add(name);body=tar.extractfile(member)
            if name=="sources.json":
                obj=json.loads(body.read());require(obj=={"candidate":index["candidate"],"sources":index["sources"]},"Source kit index mismatch")
            elif name in ("README.md","materialize_sources.py"):
                instructions[name]=stream_facts(body)
            else:
                require(name in expected and stream_facts(body)==expected[name],"Source/relink kit member differs: "+name)
    require(seen==set(expected)|{"sources.json","README.md","materialize_sources.py"},"Missing/extra source kit contents")
    return {"sha256":actual["sha256"],"bytes":actual["bytes"],"verified_members":len(seen),"source_blobs":index["unique_source_files"],"instructions":instructions}
def artifact_metadata(data):
    rows=data["artifacts"];require(len(rows)==data["total_count"]<=100,"Artifact pagination incomplete")
    names=set();out=[]
    for r in rows:
        require(r["name"] not in names and r.get("digest") and not r["expired"],"Duplicate/expired/unhashed artifact")
        names.add(r["name"]);out.append({k:r[k] for k in ("id","name","digest","size_in_bytes","expires_at")})
    return sorted(out,key=lambda x:x["name"])
def main():
    a=argparse.ArgumentParser()
    for n in ("root","candidate","digest","run","out"):a.add_argument("--"+n,required=True)
    args=a.parse_args();root=P(args.root);candidate=args.candidate;digest=args.digest
    run=jsonfile(root/"run.json");require(str(run["id"])==args.run and run["head_sha"]==candidate and run["status"]=="completed" and run["event"]=="push","Wrong/incomplete source run")
    jobs=jsonfile(root/"jobs.json");require(jobs["total_count"]==len(jobs["jobs"])<=100,"Job pagination incomplete")
    provenance=[];builders=root/"builders"
    for arch in ARCHES:provenance.append(validate_builder(builders/("native-launch-helper-"+arch),arch,candidate))
    index=jsonfile(root/"source-index"/"source-index.json");validate_source_index(index,provenance,candidate)
    kit=kit_audit(root/"source-kit"/"native-source-kit.tar.gz",index,builders,provenance)
    stage=root/"release-package";pack=jsonfile(stage/"pack.json")[0];archive=stage/pack["filename"]
    with archive.open("rb") as f:archive_facts=stream_facts(f)
    require(archive_facts["sha256"]==digest,"Same archive digest mismatch")
    archive_info=verify_archive(archive,candidate)
    with tarfile.open(archive,"r:gz") as tar:
        require(tar.extractfile("package/licenses/native-launch/source-index.json").read()==read(root/"source-index"/"source-index.json"),"Packaged source index differs")
        for arch in ARCHES:
            require(tar.extractfile(f"package/licenses/native-launch/{arch}/build-provenance.json").read()==read(builders/("native-launch-helper-"+arch)/"build-provenance.json"),"Packaged build provenance differs")
    specs=[
        ("linux-x64","consumers / linux (x64, ubuntu-24.04)","active","linux","x64"),
        ("linux-arm64","consumers / linux (arm64, ubuntu-24.04-arm)","active","linux","arm64"),
        ("macos-intel","consumers / other (macos-intel, macos-15-intel, x64, active)","active","darwin","x64"),
        ("macos-arm64","consumers / other (macos-arm64, macos-15, arm64, active)","active","darwin","arm64"),
        ("windows-x64","consumers / other (windows-x64, windows-2025, x64, standalone)","standalone","win32","x64"),
        ("alpine-x64","consumers / alpine","fallback","linux","x64")]
    lanes=[]
    for lane,jobname,expect,platform,arch in specs:
        matches=[j for j in jobs["jobs"] if j["name"]==jobname];require(len(matches)==1,"Missing/duplicate lane job")
        j=matches[0];base=root/"consumers"/("native-consumer-"+lane+"-1")
        summary={"lane":lane,"job_id":j["id"],"conclusion":j["conclusion"],"status":j["status"],"expected":expect}
        if (base/"consumer.json").exists():
            c=jsonfile(base/"consumer.json")
            require(c["candidate"]==candidate and c["archiveSha256"]==digest and c["platform"]==platform and c["arch"]==arch and c["expected"]==expect and c["smoke"] and c["launch"]["verified"],"Consumer identity/proof mismatch")
            for a2,m in archive_info["helpers"].items():require(c["checks"]["helpers"][a2]=={"sha256":m["sha256"],"bytes":m["bytes"]},"Installed helper digest differs")
            summary["consumer"]=c
        if lane.startswith("linux-"):
            for name in ("bats","review"):
                if (base/(name+".json")).exists():summary[name]=jsonfile(base/(name+".json"))
        if j["conclusion"]=="success":
            require("consumer" in summary,"Successful lane lacks installed evidence")
            if lane.startswith("linux-"):
                b=summary.get("bats",{});r=summary.get("review",{})
                require(b.get("exact_streams_exit") and b.get("activation_verified") and b.get("no_receipt_for_native_passthrough") and b.get("manifest_restored") and b.get("source_unchanged") and b.get("positive_capture",{}).get("exact_recall") and b.get("cross_arch") and all(b["cross_arch"].values()),"Incomplete Bats/multiarch proof")
                require(len(b["fallback_controls"])==7 and all(x["same_native"] and x["no_new_activation"] and x["receipt_count_unchanged"] and x["foreign_owned_dirs_restored"] for x in b["fallback_controls"]),"Incomplete fallback proof")
                require(r.get("pass_count")==r.get("total")==25 and all(x["pass"] for x in r["cases"]),"Incomplete native review controls")
        else:summary["not_qualified"]=True
        lanes.append(summary)
    artifact=artifact_metadata(jsonfile(root/"artifacts.json"))
    # Secrets are not in the public source package/toolchain metadata or
    # synthetic consumer data. Retain only these bounded evidence records.
    result={"schema":1,"candidate":candidate,"rehearsal":int(args.run),"conclusion":run["conclusion"],
            "archive":{"sha256":digest,"compressed_bytes":archive_facts["bytes"],"unpacked_bytes":pack["unpackedSize"],"files":len(pack["files"]),"helpers":archive_info["helpers"],"native_notice_files":archive_info["native_notice_files"]},
            "source_index":index,"source_kit_audit":kit,"builder_provenance":provenance,"lanes":lanes,"artifacts":artifact,
            "all_six_qualified":all(x["conclusion"]=="success" for x in lanes),
            "durable_delivery_verified":False,"new_model_calls":0}
    # Full lane evidence is already in their artifacts; retain summary counts
    # with detailed source/build records, not sprawling per-case raw hashes.
    for l in result["lanes"]:
        if "bats" in l:
            b=l["bats"];l["bats"]={k:b.get(k) for k in ("raw","launch","exact_streams_exit","activation_verified","function_contract","positive_capture","cross_arch","fallback_controls","manifest_restored","source_unchanged","no_receipt_for_native_passthrough")}
        if "review" in l:
            r=l["review"];l["review"]={"pass":r["pass_count"],"total":r["total"],"libc":r["libc"],"failed":[x["case"] for x in r["cases"] if not x["pass"]]}
    P(args.out).write_text(json.dumps(result,sort_keys=True,indent=2)+"\n")
    print("DISTRIBUTION AUDIT "+json.dumps(result,separators=(",",":")),flush=True)
if __name__=="__main__":main()
