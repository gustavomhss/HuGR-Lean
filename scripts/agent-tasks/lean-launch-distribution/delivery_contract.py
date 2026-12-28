#!/usr/bin/env python3
"""Exact-version source delivery metadata. Qualification is not public delivery."""
import re
from urllib.parse import urlsplit
VERSION=re.compile(r"[0-9]+\.[0-9]+\.[0-9]+\Z")
SHA=re.compile(r"[0-9a-f]{64}\Z")
CANDIDATE=re.compile(r"[0-9a-f]{40}\Z")
def require(ok,message):
    if not ok:raise ValueError(message)
def make_plan(version,candidate,index):
    require(VERSION.fullmatch(version) and CANDIDATE.fullmatch(candidate),"Invalid release identity")
    require(index["candidate"]==candidate and SHA.fullmatch(index["kit_sha256"]) and
            type(index["kit_bytes"]) is int and 0<index["kit_bytes"]<=200*1024*1024,
            "Invalid corresponding source identity")
    asset=f"hugr-lean-{version}-native-source-kit.tar.gz"
    base=f"https://github.com/gustavomhss/HuGR-Lean/releases/download/v{version}/"
    plan = {"schema":1,"candidate":candidate,"version":version,
            "source_asset":{"name":asset,"sha256":index["kit_sha256"],"bytes":index["kit_bytes"],
                            "planned_url":base+asset,
                            "planned_checksum_url":base+asset+".sha256"},
            "delivery_status":"staged-rehearsal-only",
            "public_access_verified":False,"written_offer_approved":False,
            "license_review_approved":False,"publication_blocked":True,
            "scope":"technical source/relink preparation; no legal conclusion, offer, tag or publication"}
    if index.get("schema")==2:
        plan.update(schema=2, delivery_status="versioned-source-materials",
                    state_as_of="package assembly before publication",
                    scope="immutable package-assembly record; public access and actual offer authorization are verified separately; see NOTICE for release terms")
    else:require(index.get("schema")==1,"Unknown source index schema")
    return plan
def verify_plan(plan,version,candidate,index):
    require(plan==make_plan(version,candidate,index),"Source delivery plan differs or falsely claims readiness")
def mutation_test(plan,version,candidate,index):
    import copy
    changes={
        "wrong-version":lambda x:x.update(version="0.0.0"),
        "wrong-digest":lambda x:x["source_asset"].update(sha256="0"*64),
        "moving-latest":lambda x:x["source_asset"].update(planned_url="https://github.com/gustavomhss/HuGR-Lean/releases/latest"),
        "unverified-public":lambda x:x.update(public_access_verified=True),
        "unapproved-offer":lambda x:x.update(written_offer_approved=True),
        "unapproved-license":lambda x:x.update(license_review_approved=True),
        "relaxed-publication":lambda x:x.update(publication_blocked=False),
    }
    for name,edit in changes.items():
        altered=copy.deepcopy(plan);edit(altered)
        try:verify_plan(altered,version,candidate,index)
        except ValueError:continue
        raise AssertionError("Delivery plan mutation accepted: "+name)
    print("SOURCE DELIVERY PLAN MUTATIONS rejected "+str(len(changes)),flush=True)
