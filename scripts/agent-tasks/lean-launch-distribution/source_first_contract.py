#!/usr/bin/env python3
"""Fail-closed source-first release checks. No publication or credential writes.

Legal and owner approval digests are *bindings*, not proof that approval
occurred. The surrounding future workflow must be separately reviewed and
enabled by the repository owner. No approved record exists in this draft.
"""
import argparse, datetime, hashlib, json, os, pathlib, re, sys
from delivery_contract import VERSION, SHA, CANDIDATE, require
from release_readback import REPO, WEB, asset_url, parse_json
from source_delivery_stage import file_facts
P=pathlib.Path
PHASES={"prepare","github-draft","github-publish","npm-publish","post-readback"}
WORKFLOW=".github/workflows/release.yml"
def hash_bytes(b):return hashlib.sha256(b).hexdigest()
def strict_id(s):return isinstance(s,int) and not isinstance(s,bool) and s>0
def valid_sha(x):return isinstance(x,str) and SHA.fullmatch(x)
def verify_context(ctx,phase,tag,candidate):
    require(phase in PHASES and re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+",tag)
            and CANDIDATE.fullmatch(candidate),"Bad phase/tag/candidate")
    require(ctx["repository"]==REPO and ctx["repository_owner"]=="gustavomhss"
            and ctx["event"]=="workflow_dispatch","Require exact repository and manual dispatch")
    require(ctx["actor"]==ctx["repository_owner"]==ctx["triggering_actor"],
            "Only repository owner may dispatch this future release")
    require(ctx["ref"]=="refs/tags/"+tag and ctx["sha"]==candidate and ctx["run_attempt"]=="1",
            "Require exact approved tag ref and first attempt; reconcile uncertainty manually")
def verify_approval(record,approval_sha,raw,notice,readme,tag):
    require(valid_sha(approval_sha) and hash_bytes(raw)==approval_sha,"Approval record digest mismatch")
    require(record.get("schema")==1 and record.get("status")=="approved-final-terms"
            and record.get("version")==tag[1:] and VERSION.fullmatch(record["version"]),
            "Final legal terms/approval record missing")
    require(record.get("source_route")=="github-same-release-plus-npm-written-offer"
            and record.get("npm_publisher_mode")=="existing-direct-oidc"
            and record.get("owner_immutable_policy_confirmed") is True
            and record.get("free_digital_fulfillment") is True
            and type(record.get("retention_years")) is int and record["retention_years"]>=3,
            "No approved paired channel and retention plan")
    for k in ("legal_review_digest","owner_approval_digest","retention_plan_digest",
              "notice_sha256","readme_sha256"):
        require(valid_sha(record.get(k)),k+" missing")
    require(isinstance(record.get("distributor"),str) and len(record["distributor"].strip())>=2
            and "[" not in record["distributor"] and "]" not in record["distributor"],
            "Require reviewed responsible distributor")
    contact=record.get("public_fulfillment_contact")
    require(isinstance(contact,str) and re.fullmatch(r"[^@\s<>\[\]]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}",contact),
            "Require exact confirmed public fulfillment email")
    source=asset_url(record["version"],f"hugr-lean-{record['version']}-native-source-kit.tar.gz")
    require(hash_bytes(notice)==record["notice_sha256"] and hash_bytes(readme)==record["readme_sha256"],
            "Approved shipped NOTICE/README bytes differ")
    # The exact approved bytes (not regex legal interpretation) remain source of
    # truth. These presence checks catch stale version links or missing contact.
    require(contact.encode() in notice and record["distributor"].encode() in notice
            and source.encode() in notice and source.encode() in readme
            and (source+".sha256").encode() in notice
            and b"PUBLICATION HOLD" not in notice and b"[CONFIRMED" not in notice,
            "Final approved notice/link/contact not actually present")
    return {"version":record["version"],"approval_sha256":approval_sha,
            "notice_sha256":record["notice_sha256"],"readme_sha256":record["readme_sha256"]}
def prepare_names(candidate,attempt):
    require(CANDIDATE.fullmatch(candidate) and strict_id(attempt),"Invalid preparation identity")
    return {"archive":f"lean-release-{candidate}-{attempt}",
            "kit":f"native-launch-source-kit-{attempt}",
            "index":f"native-launch-source-index-{attempt}",
            "freeze":f"source-first-freeze-{candidate}-{attempt}"}
def verify_prepare_run(run,run_id,candidate,tag,attempt):
    require(run.get("id")==run_id and strict_id(run_id) and run.get("run_attempt")==attempt
            and strict_id(attempt) and run.get("event")=="workflow_dispatch"
            and run.get("status")=="completed" and run.get("conclusion")=="success",
            "Preparation run not the exact successful manual attempt")
    require(run.get("head_sha")==candidate and run.get("head_branch")==tag
            and run.get("path") in (WORKFLOW,WORKFLOW+"@refs/tags/"+tag)
            and run.get("repository",{}).get("full_name")==REPO
            and run.get("head_repository",{}).get("full_name")==REPO,
            "Preparation run source/workflow/ref differs")
def verify_artifacts(data,names,candidate):
    rows=data.get("artifacts")
    require(isinstance(rows,list) and data.get("total_count")==len(rows) and len(rows)<=100,
            "Incomplete/paginated artifact response; no guessed names")
    by_name={};ids=set()
    for a in rows:
        name=a.get("name");i=a.get("id")
        require(isinstance(name,str) and name not in by_name and strict_id(i) and i not in ids,
                "Ambiguous artifact name/id")
        by_name[name]=a;ids.add(i)
    selected={}
    for k,name in names.items():
        a=by_name[name];d=a.get("digest")
        require(a.get("expired") is False and strict_id(a.get("size_in_bytes"))
                and isinstance(d,str) and d.startswith("sha256:") and valid_sha(d[7:])
                and a.get("workflow_run",{}).get("head_sha")==candidate,
                "Preparation artifact expired or identity unavailable")
        selected[k]={x:a[x] for x in ("id","name","size_in_bytes","digest","expires_at")}
    return selected
def verify_frozen(frozen,raw,expected_sha,staging,stage_raw,candidate,version):
    require(valid_sha(expected_sha) and hash_bytes(raw)==expected_sha
            and frozen.get("schema")==1 and frozen.get("candidate")==candidate
            and frozen.get("version")==version and frozen.get("publication_blocked") is True,
            "Wrong prior frozen inventory")
    require(frozen["staging_receipt"]=={"bytes":len(stage_raw),"sha256":hash_bytes(stage_raw)}
            and staging.get("candidate")==candidate and staging.get("version")==version
            and staging.get("publication_blocked") is True and staging.get("public_access_verified") is False
            and staging.get("written_offer_approved") is False and staging.get("license_review_approved") is False,
            "Unbound staging or false approval/public state")
    archive=f"hugr-lean-{version}.tgz";kit=f"hugr-lean-{version}-native-source-kit.tar.gz"
    assets=frozen["asset_inventory"]
    require(set(assets)=={archive,archive+".sha256",kit,kit+".sha256","source-delivery.json"}
            and staging["staged_assets"]=={archive:assets[archive],kit:assets[kit]},
            "Wrong frozen asset set")
    require(all(strict_id(x["bytes"]) and valid_sha(x["sha256"]) for x in assets.values()),
            "Malformed frozen file facts")
    return assets
def verify_prepare_record(record,candidate,version,run_id,attempt,approval_sha,inventory_sha):
    expected={"schema":1,"candidate":candidate,"version":version,"tag":"v"+version,
              "prepare_run_id":run_id,"prepare_run_attempt":attempt,
              "approval_sha256":approval_sha,"frozen_inventory_sha256":inventory_sha,
              "publication_blocked":True}
    require(record==expected,"Preparation record not bound to approval/inventory/run")
def verify_release_notes(release,version,notes):
    require(isinstance(notes,bytes) and notes and release.get("name")==f"HuGR-Lean {version}"
            and isinstance(release.get("body"),str) and release["body"].encode("utf-8")==notes,
            "Exact tagged title/release notes differ from reviewed draft")
def verify_immutable_policy(live,external,external_raw,external_sha,candidate,version,
                            release_id,inventory_sha,approval_sha,now):
    # Only Administration-authorized GET 200 can establish live machine proof.
    # A 403/404 is unknown, not disabled/enabled; require fresh owner-controlled
    # external observation during the exact manual publish dispatch.
    require(type(now) is datetime.datetime and now.tzinfo is not None,"Missing UTC observation clock")
    if live.get("http_status")==200:
        require(live.get("enabled") is True,"Immutable policy not enabled by authoritative read")
        return {"basis":"live-authoritative-read","enabled":True,"machine_verified":True}
    require(live.get("http_status") in (403,404),"Unexpected policy response; stop")
    require(isinstance(external,dict) and isinstance(external_raw,bytes) and valid_sha(external_sha)
            and hash_bytes(external_raw)==external_sha,"Require exact owner external evidence receipt")
    require(external.get("schema")==1 and external.get("source")=="owner-authoritative-settings-read"
            and external.get("phase")=="github-publish" and external.get("repo")==REPO
            and external.get("owner")=="gustavomhss" and external.get("enabled") is True
            and external.get("candidate")==candidate and external.get("version")==version
            and external.get("tag")=="v"+version and strict_id(external.get("release_id")) and external.get("release_id")==release_id
            and external.get("inventory_sha256")==inventory_sha and external.get("approval_sha256")==approval_sha
            and valid_sha(external.get("private_observation_evidence_sha256")),
            "Owner immutable observation not bound to this reviewed draft/phase")
    try:checked=datetime.datetime.fromisoformat(external["checked_utc"].replace("Z","+00:00"))
    except (ValueError,TypeError,AttributeError,KeyError):raise ValueError("Invalid owner observation time")
    require(checked.tzinfo is not None and checked.utcoffset()==datetime.timedelta(0),
            "Owner immutable proof must use UTC")
    age=(now-checked).total_seconds()
    require(-30<=age<=900,"Owner immutable observation is stale or future-dated")
    return {"basis":"fresh-owner-external-read","enabled_reported":True,"machine_verified":False,
            "owner_receipt_sha256":external_sha,"private_observation_evidence_sha256":external["private_observation_evidence_sha256"],
            "checked_utc":external["checked_utc"],"age_seconds":age}
def verify_draft(release,release_id,version,assets,notes):
    require(release.get("id")==release_id and strict_id(release_id)
            and release.get("tag_name")=="v"+version and release.get("draft") is True
            and release.get("prerelease") is False and release.get("immutable") is not True
            and release.get("html_url") in (f"{WEB}/releases/tag/v{version}",f"{WEB}/releases/edit/v{version}"),
            "Not the exact unpublished draft")
    verify_release_notes(release,version,notes)
    rows=release.get("assets");require(isinstance(rows,list) and len(rows)==len(assets),"Draft asset set differs")
    names=set();ids=set()
    for r in rows:
        n=r.get("name");i=r.get("id")
        require(n in assets and n not in names and strict_id(i) and i not in ids,"Ambiguous draft asset")
        names.add(n);ids.add(i)
        require(r.get("state")=="uploaded" and r.get("size")==assets[n]["bytes"]
                and r.get("digest")=="sha256:"+assets[n]["sha256"]
                and r.get("browser_download_url")==asset_url(version,n),
                "Wrong/incomplete draft asset")
    require(names==set(assets),"Missing draft payload")
def verify_public_receipt(receipt,candidate,version,assets,inventory_facts,release_id):
    require(receipt.get("candidate")==candidate and receipt.get("version")==version
            and receipt.get("publication_blocked") is True
            and receipt.get("rehearsal") is False and receipt.get("synthetic_release_metadata") is False
            and receipt.get("public_access_verified") is True and receipt.get("release_attestation_verified") is True,
            "Require actual same-job immutable public readback (not rehearsal)")
    require(receipt.get("asset_inventory")==assets==receipt.get("public_assets")
            and receipt.get("inventory_receipt")==inventory_facts
            and strict_id(release_id) and strict_id(receipt.get("release_id")) and receipt.get("release_id")==release_id,"Public readback identity differs from approved draft")
    att=receipt.get("attestation",{})
    require(att.get("release_verified") is True and att.get("assets_verified")==5 and att.get("commands")==6,
            "Incomplete release/asset attestation evidence")
    # This binds output of a fresh real readback executed within the same job;
    # it is not a legal approval or an acceptable separately supplied receipt.
def main():
    p=argparse.ArgumentParser();p.add_argument("--phase",choices=sorted(PHASES),required=True)
    p.add_argument("--tag",required=True);p.add_argument("--candidate",required=True)
    p.add_argument("--approval",type=P,required=True);p.add_argument("--approval-sha",required=True)
    p.add_argument("--notice",type=P,default=P("NOTICE"));p.add_argument("--readme",type=P,default=P("README.md"))
    a=p.parse_args()
    ctx={k:os.environ.get(v) for k,v in {
      "repository":"GITHUB_REPOSITORY","repository_owner":"GITHUB_REPOSITORY_OWNER",
      "actor":"GITHUB_ACTOR","triggering_actor":"GITHUB_TRIGGERING_ACTOR","event":"GITHUB_EVENT_NAME",
      "ref":"GITHUB_REF","sha":"GITHUB_SHA","run_attempt":"GITHUB_RUN_ATTEMPT"}.items()}
    verify_context(ctx,a.phase,a.tag,a.candidate)
    raw=a.approval.read_bytes();result=verify_approval(parse_json(raw),a.approval_sha,raw,a.notice.read_bytes(),a.readme.read_bytes(),a.tag)
    print(json.dumps({"phase":a.phase,"candidate":a.candidate,"tag":a.tag,**result,
                      "technical_binding_only":True,"publication_blocked":True},separators=(",",":")))
if __name__=="__main__":main()
