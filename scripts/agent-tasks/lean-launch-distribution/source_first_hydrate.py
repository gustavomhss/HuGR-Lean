#!/usr/bin/env python3
"""Future read-only artifact hydration and transition guards.

This program cannot create a tag, release, registry entry or approval.
Real write commands are confined to the inactive workflow template.
"""
import argparse, json, os, pathlib, subprocess, urllib.error
from delivery_contract import require, SHA
from release_readback import REPO, API, anonymous_get, parse_json
from source_delivery_stage import file_facts
from source_first_contract import (prepare_names,verify_prepare_run,verify_artifacts,
    verify_frozen,verify_prepare_record,verify_draft,verify_public_receipt,strict_id,hash_bytes)
P=pathlib.Path
D=P(__file__).resolve().parent
def run(cmd,label,timeout=180):
    r=subprocess.run([str(x) for x in cmd],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout)
    require(r.returncode==0,label+" failed; inspect read-only evidence, do not retry a write")
    return r.stdout
def gh_json(path,slurp=False):
    require(path.startswith("repos/"+REPO+"/"),"Unexpected GitHub API path")
    cmd=["gh","api","--method","GET"]
    if slurp:cmd+=["--paginate","--slurp"]
    return parse_json(run(cmd+[path],"GitHub read-only metadata"))
def only_files(root,names):
    require(root.is_dir() and set(x.name for x in root.iterdir())==set(names),"Unexpected artifact inventory")
    for x in root.iterdir():require(x.is_file() and not x.is_symlink(),"Expected regular file")
def npm_absent(version):
    try:anonymous_get("https://registry.npmjs.org/hugr-lean/"+version,{"registry.npmjs.org"},8*1024*1024,True)
    except urllib.error.HTTPError as e:
        require(e.code==404,"Registry read not authoritative")
        return
    raise ValueError("npm version already exists: no republish")
def record(a):
    f=a.root/"frozen-inventory.json";stage=a.root/"staging.json"
    raw=f.read_bytes();sr=stage.read_bytes();sha=hash_bytes(raw)
    verify_frozen(parse_json(raw),raw,sha,parse_json(sr),sr,a.candidate,a.version)
    result={"schema":1,"candidate":a.candidate,"version":a.version,"tag":"v"+a.version,
            "prepare_run_id":a.run_id,"prepare_run_attempt":a.attempt,
            "approval_sha256":a.approval_sha,"frozen_inventory_sha256":sha,"publication_blocked":True}
    require(a.run_id==int(os.environ["GITHUB_RUN_ID"]) and a.attempt==int(os.environ["GITHUB_RUN_ATTEMPT"])
            and SHA.fullmatch(a.approval_sha),"Preparation run or approval identity mismatch")
    out=a.root/"prepare.json";require(not out.exists(),"Refuse replacing preparation receipt")
    out.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("FROZEN PREPARATION "+json.dumps(result,separators=(",",":")))
def restore(a):
    tmp=P(os.environ["RUNNER_TEMP"]).resolve(strict=True);root=a.root.absolute()
    require(root.is_relative_to(tmp) and root!=tmp and not root.exists(),"Restoration must be new private runner directory")
    names=prepare_names(a.candidate,a.attempt);tag="v"+a.version
    api="repos/"+REPO+"/actions/runs/"+str(a.run_id)
    verify_prepare_run(gh_json(api),a.run_id,a.candidate,tag,a.attempt)
    selected=verify_artifacts(gh_json(api+"/artifacts?per_page=100"),names,a.candidate)
    root.mkdir()
    for k,n in names.items():
        dest=root/k;dest.mkdir()
        run(["gh","run","download",str(a.run_id),"--repo",REPO,"--name",n,"--dir",dest],"Exact artifact "+k,300)
    only_files(root/"freeze",["staging.json","frozen-inventory.json","prepare.json"])
    only_files(root/"archive",[f"hugr-lean-{a.version}.tgz",f"hugr-lean-{a.version}.tgz.sha256","pack.json","source-commit.txt"])
    only_files(root/"kit",["native-source-kit.tar.gz"]);only_files(root/"index",["source-index.json"])
    frozen=root/"freeze/frozen-inventory.json";sr=root/"freeze/staging.json"
    fb=frozen.read_bytes();sb=sr.read_bytes();recorded=parse_json(fb);receipt=parse_json(sb)
    verify_prepare_record(parse_json((root/"freeze/prepare.json").read_bytes()),a.candidate,a.version,a.run_id,a.attempt,a.approval_sha,a.inventory_sha)
    assets=verify_frozen(recorded,fb,a.inventory_sha,receipt,sb,a.candidate,a.version)
    binary=f"hugr-lean-{a.version}.tgz";archive_sha=assets[binary]["sha256"]
    require(file_facts(root/"archive"/binary)==assets[binary],"Canonical archive differs")
    require(file_facts(root/"kit/native-source-kit.tar.gz")==assets[f"hugr-lean-{a.version}-native-source-kit.tar.gz"],"Source kit differs")
    run(["python3","scripts/verify-release-archive.py",root/"archive",a.candidate,a.version,archive_sha],"Existing archive verifier")
    stage=root/"stage";restaged=root/"restaged.json";recomputed=root/"recomputed-inventory.json"
    run(["python3","-B",D/"source_delivery_stage.py","--archive",root/"archive"/binary,"--kit",root/"kit/native-source-kit.tar.gz",
         "--index",root/"index/source-index.json","--candidate",a.candidate,"--version",a.version,
         "--archive-sha",archive_sha,"--stage",stage,"--out",restaged],"Recreate exact local stage",300)
    require(restaged.read_bytes()==sb,"Restaged receipt not byte-identical to frozen preparation")
    run(["python3","-B",D/"release_readback.py","--mode","freeze","--stage",stage,"--receipt",restaged,"--out",recomputed],"Recheck prior inventory")
    require(recomputed.read_bytes()==fb,"Recreated five-asset inventory differs from independent frozen SHA")
    result={"candidate":a.candidate,"version":a.version,"prepare_run":a.run_id,"prepare_attempt":a.attempt,
            "frozen_inventory_sha256":a.inventory_sha,"artifact_metadata":selected,"assets":assets,
            "read_only":True,"publication_blocked":True}
    (root/"restore.json").write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("RESTORED PREPARATION "+json.dumps(result,separators=(",",":")))
def state_check(a):
    root=a.root
    f=root/"freeze/frozen-inventory.json";sr=root/"freeze/staging.json"
    fb=f.read_bytes();sb=sr.read_bytes()
    assets=verify_frozen(parse_json(fb),fb,a.inventory_sha,parse_json(sb),sb,a.candidate,a.version)
    if a.phase=="no-release":
        pages=gh_json("repos/"+REPO+"/releases?per_page=100",True)
        require(isinstance(pages,list) and all(isinstance(x,list) for x in pages),"Incomplete release listing")
        require(not any(r.get("tag_name")=="v"+a.version for page in pages for r in page),
                "A release/draft for this tag already exists; reconcile instead of creating")
        npm_absent(a.version)
    elif a.phase=="draft":
        require(strict_id(a.release_id),"Expected exact release ID from prior owner-reviewed draft")
        release=gh_json("repos/"+REPO+"/releases/"+str(a.release_id))
        verify_draft(release,a.release_id,a.version,assets);npm_absent(a.version)
    elif a.phase=="public":
        # Actual fresh receipt is created in this running job, not downloaded
        # from a prior rehearsal or supplied manually.
        out=root/"actual-public-readback.json";require(not out.exists(),"Refuse reusing public receipt")
        run(["python3","-B",D/"release_readback.py","--mode","public-readback","--stage",root/"stage",
             "--receipt",sr,"--inventory",f,"--out",out],"Fresh public source-first proof",600)
        verify_public_receipt(parse_json(out.read_bytes()),a.candidate,a.version,assets,file_facts(f))
        if a.before_npm:npm_absent(a.version)
    else:raise ValueError("Unknown transition guard")
    print("READ-ONLY TRANSITION CHECK "+json.dumps({"phase":a.phase,"candidate":a.candidate,"version":a.version,
         "publication_blocked":True},separators=(",",":")))
def main():
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest="cmd",required=True)
    for mode in ("record","restore"):
        x=sub.add_parser(mode)
        for key in ("candidate","version","approval-sha"):x.add_argument("--"+key,required=True)
        x.add_argument("--root",type=P,required=True);x.add_argument("--run-id",type=int,required=True);x.add_argument("--attempt",type=int,required=True)
        if mode=="restore":x.add_argument("--inventory-sha",required=True)
    q=sub.add_parser("state-check")
    for key in ("candidate","version","inventory-sha"):q.add_argument("--"+key,required=True)
    q.add_argument("--root",type=P,required=True);q.add_argument("--phase",choices=["no-release","draft","public"],required=True)
    q.add_argument("--release-id",type=int);q.add_argument("--before-npm",action="store_true")
    a=p.parse_args()
    if a.cmd=="record":record(a)
    elif a.cmd=="restore":restore(a)
    else:state_check(a)
if __name__=="__main__":main()
