#!/usr/bin/env python3
"""Read-only audit of completed integrated canonical release evidence."""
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
def qualify_native(root, candidate, digest, run_id, all_jobs):
    native=root/"native"
    # Bind all eight native lane receipts to the single Q4 archive. Only
    # the original failed GH caller uses its separately qualified replay.
    def base(lane):
        return native/("native-closed-"+lane+"-"+str(run_id)+"-1")
    def job(suffix):
        rows=[j for j in all_jobs if j["name"]=="native / "+suffix]
        require(len(rows)==1,"Native job identity mismatch "+suffix)
        return rows[0]
    rows=[]
    def record(suffix,proof):
        j=job(suffix);require(j["conclusion"]=="success","Unqualified original native lane "+suffix)
        rows.append({"lane":suffix,"job_id":j["id"],"original_conclusion":j["conclusion"],"archive_sha256":digest,"receipt":proof})
    def package(p):
        d=jsonfile(p/"package-provenance.json")
        require(d["source"]==candidate and d["sha256"]==digest and d["externalModelRequests"]==0,"Native package provenance differs")
        return {k:d[k] for k in ("source","sha256","bytes","externalModelRequests")}
    d=base("terminal-none-bash")
    prov=package(d);curl=jsonfile(d/"curl-receipt.json")
    require(curl["normal_status"]==0 and curl["native_error_status"]==22 and curl["killed_collector_status"]==137 and
            set(curl["exact"])=={"kill-during-transfer","kill-after-curl-exit","pipe","redirect"},"Terminal curl proof differs")
    docker=jsonfile(d/"docker-receipt.json")
    record("terminal / none / bash",{"package":prov,"curl":curl,"docker_receipt":facts(read(d/"docker-receipt.json"))})
    for version in ("v1.32.2","v1.37.0"):
        for shell in ("bash","zsh"):
            d=base("kubectl-"+version+"-"+shell);prov=package(d)
            q=jsonfile(d/"kube-qualification.json")
            # The actual immutable proof records an absolute native shell path.
            checks={"status":q["status"]=="passed","candidate":q["candidateSha"]==candidate,
                    "client":q["clientVersion"]==version,"native_shell":q["shell"]=="/bin/"+shell,
                    "no_model":q["externalModelRequests"]==0,"archive":q["package"]["sha256"]==digest,
                    "frozen_sources":q["freeze"]["allFrozenNonManifestAndNonEntrySourceHashesMatch"] is True}
            require(all(checks.values()),"Kubectl receipt fields differ: "+str([k for k,v in checks.items() if not v]))
            record("kubectl / "+version+" / "+shell,{"package":prov,"status":q["status"],"client":version,
                   "shell":shell,"phases":list(q["phases"]),"frozen_codec_hashes_match":True})
    d=base("readable-noise")
    dr=jsonfile(d/"docker"/"result.json");dc=jsonfile(d/"docker"/"cancellation.json");t=jsonfile(d/"turbo"/"result.json")
    require(dr["status"]==dc["status"]==t["status"]=="PASS" and dr["candidate"]==t["candidate"]==dc["source"]==candidate and
            dr["packageSha256"]==t["packageSha256"]==dc["packageSHA256"]==digest,"Readable-noise archive/receipt differs")
    record("Exact archive / Docker replica and grouped Turbo replay",{"docker_cases":len(dr["results"]),
           "cancellation_cases":len(dc["results"]),"turbo_cases":len(t["results"])})
    rr=jsonfile(base("readable-reports")/"report.json")
    require(rr["status"]=="PASS" and rr["candidate"]==candidate and rr["packageSha256"]==digest and
            rr["archiveMode"]=="supplied-archive" and rr["runtimeOverlays"]==0,"Readable reports archive/receipt differs")
    record("Retained reports / exact archive / bash",{k:rr[k] for k in ("archivedCases","archiveCounts","verifiedRecalls","invocations","runtimeOverlays")})
    old=job("gh-generic / v2.79.0 / bash")
    require(old["id"]==161334506742 and old["conclusion"]=="failure","Original GH failure not preserved")
    old_prov=package(base("gh-generic-v2.79.0-bash"))
    diag_run=jsonfile(root/"gh-run.json");dr=diag_run
    require(dr["id"]==52174095477 and dr["status"]=="completed" and dr["conclusion"]=="success" and
            dr["head_sha"]=="b9a37d250003a3b97a154555bc8c9b282bfc0f11","GH corrected proof run differs")
    diag_jobs=jsonfile(root/"gh-jobs.json")
    require(diag_jobs["total_count"]==len(diag_jobs["jobs"])==1 and
            diag_jobs["jobs"][0]["id"]==161335837041 and diag_jobs["jobs"][0]["conclusion"]=="success","GH replay job differs")
    diag_artifacts=artifact_metadata(jsonfile(root/"gh-artifacts.json"))
    require(len(diag_artifacts)==1 and diag_artifacts[0]["id"]==18000699594 and
            diag_artifacts[0]["digest"]=="sha256:1eee319892ae934c16512ff3f6d9d18abe053c112e7398d16d4b5c994275d35d","GH corrected ZIP identity differs")
    d=root/"gh-corrected";p=jsonfile(d/"package-provenance.json")
    require(p=={"candidate":candidate,"archive_sha256":digest,"original_run":run_id,"original_job":old["id"],"repacked":False},"GH same-package provenance differs")
    q=jsonfile(d/"generic-capture-proof.json")
    require(q["candidate"]==candidate and q["originalBytes"]==5823771 and len(q["tests"])==49 and
            len({r["name"] for r in q["tests"]})==49,"GH fixture inventory differs")
    by={r["name"]:r for r in q["tests"]};positive=by["process-launch-generic-shell"];negative=by["global-on-extra-descriptor"]
    require(not positive["native"] and positive["originalSha256"]==positive["recoveredSha256"]==q["originalSha256"] and
            0<positive["viewBytes"]<16384 and positive["status"]==0 and negative["native"] and
            negative["bytes"]==q["originalBytes"] and negative["sha256"]==q["originalSha256"] and negative["status"]==0,
            "GH ordinary/extra-FD contrast differs")
    mutations=jsonfile(d/"generic-capture-mutations.json")
    require(mutations["candidate"]==candidate and mutations["restoredGreen"] is True and
            {r["name"] for r in mutations["checks"]}=={"outer-fifo-must-stay-native","late-descendant-eof-must-remain-native"} and
            all(r["redExit"]==1 and r["mutationKilled"] is True and r["installedUnchanged"] is True and
                r["sourceSha256"]==r["restoredSha256"] for r in mutations["checks"]),"GH mutation proof differs")
    public=[]
    for file,route in (("generic-public-proof.json","explicit-generic-shell"),("generic-global-public-proof.json","global-on-configured-shell")):
        p=jsonfile(d/file)
        require(p["candidate"]==candidate and p["route"]==route and p["status"]=="passed" and
                p["source"]["repository"]=="jqlang/jq" and p["source"]["runId"]=="46908238911" and
                p["baseline"]["bytes"]==5079086 and p["baseline"]["sha256"]==p["source"]["expectedNativeSha256"]=="fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9" and
                p["recovery"]["byteExact"] is True and p["recovery"]["sha256"]==p["baseline"]["sha256"] and
                p["nativeExecutions"]==1 and p["tokens"]["reductionPercent"]>=40,"Public GH proof identity/evidence differs")
        public.append({k:p[k] for k in ("route","status","source","baseline","compact","recovery","nativeExecutions","tokens")})
    rows.append({"lane":"gh-generic / v2.79.0 / bash","job_id":old["id"],"original_conclusion":"failure",
                 "original_package":old_prov,"qualified_separately":True,"corrected_run":dr["id"],
                 "corrected_job":161335837041,"corrected_artifact":diag_artifacts[0],"archive_sha256":digest,
                 "synthetic_cases":49,"positive":positive,"explicit_fd142":negative,"mutations":mutations,"public":public})
    require(len(rows)==8,"Incomplete native lane inventory")
    return rows

def general_counts(root):
    rows={}
    for lane in ("linux","mac","windows","retained"):
        text=(root/"logs"/(lane+".txt")).read_text(encoding="utf-8-sig",errors="replace")
        counts={}
        for name in ("tests","pass","fail","skipped","cancelled"):
            m=re.findall(r"(?:#|ℹ) "+name+r" (\d+)\s*(?:\r?\n|$)",text)
            require(m,"Missing general total "+lane+" "+name)
            counts[name]=int(m[-1])
        require(counts["fail"]==counts["cancelled"]==0 and counts["tests"]==counts["pass"]+counts["skipped"],"False or inconsistent general totals "+lane)
        rows[lane]=counts
    return rows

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
        ("linux-x64","canonical / native-consumers / linux (x64, ubuntu-24.04)","active","linux","x64"),
        ("linux-arm64","canonical / native-consumers / linux (arm64, ubuntu-24.04-arm)","active","linux","arm64"),
        ("macos-intel","canonical / native-consumers / other (macos-intel, macos-15-intel, x64, active)","active","darwin","x64"),
        ("macos-arm64","canonical / native-consumers / other (macos-arm64, macos-15, arm64, active)","active","darwin","arm64"),
        ("windows-x64","canonical / native-consumers / other (windows-x64, windows-2025, x64, standalone)","standalone","win32","x64"),
        ("alpine-x64","canonical / native-consumers / alpine","fallback","linux","x64")]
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
    all_jobs=[{"id":j["id"],"name":j["name"],"status":j["status"],"conclusion":j["conclusion"]} for j in jobs["jobs"]]
    # Keep all job outcomes, including failures or non-allocation. This audit
    # never promotes an artifact's technical success into an all-green run.
    require(len({j["name"] for j in all_jobs})==len(all_jobs),"Ambiguous canonical job identities")
    require(len(all_jobs)==30 and sum(j["conclusion"]=="success" for j in all_jobs)==29 and
            [j["id"] for j in all_jobs if j["conclusion"]!="success"]==[161334506742],"Unexpected Q4 outcome")
    native_lanes=qualify_native(root,candidate,digest,int(args.run),all_jobs)
    counts=general_counts(root)
    # Secrets are not in the public source package/toolchain metadata or
    # synthetic consumer data. Retain only these bounded evidence records.
    result={"schema":1,"candidate":candidate,"rehearsal":int(args.run),"conclusion":run["conclusion"],
            "archive":{"sha256":digest,"compressed_bytes":archive_facts["bytes"],"unpacked_bytes":pack["unpackedSize"],"files":len(pack["files"]),"helpers":archive_info["helpers"],"native_notice_files":archive_info["native_notice_files"]},
            "source_index":index,"source_kit_audit":kit,"builder_provenance":provenance,"lanes":lanes,"artifacts":artifact,
            "all_six_qualified":all(x["conclusion"]=="success" for x in lanes),
            "durable_delivery_verified":False,"new_model_calls":0,"all_jobs":all_jobs,
            "canonical_all_green":run["conclusion"]=="success" and all(j["conclusion"]=="success" for j in all_jobs),
            "native_lanes":native_lanes,"general_counts":counts,"same_artifact_combined_qualified":True,
            "combined_qualifies_30_required_jobs":True,"release_publication_blocked":True}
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
