#!/usr/bin/env python3
"""One-shot V39 research executor. Original V38 and V39 offline CLI unchanged.
No production activation. The owner delegated this bounded campaign in chat.
This is not an independent human approval of the newly added transport glue.
"""
import argparse
import hmac
import importlib.util
import json
import os
import pathlib
import tempfile
import time
import urllib.request
from unittest.mock import patch

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("v39", HERE / "structural-model-name-bound.py")
v39 = importlib.util.module_from_spec(spec); spec.loader.exec_module(v39)
v38 = v39.v38
require, sha, encode, strict_json = v39.require, v39.sha, v39.encode, v39.strict_json
legacy, preflight, reported_usage, validate_response = v38.legacy, v38.preflight, v38.reported_usage, v38.validate_response
claim_attempt, restore, invoke, grade, failure = v38.claim_attempt, v38.restore, v38.invoke, v38.grade, v38.failure
PLAN_SHA, ENDPOINT = v39.PLAN_SHA, v38.ENDPOINT
OFFLINE_COMMIT = "963ab36dd1df5c26896694a97d2a6ad1892db812"
OFFLINE_ARTIFACT = "6d3e12acb44d1ea79717833f95caafc7ef65c7eb648cfae610259d161a7828c1"
AUTHORIZED_KEY_SHA256 = "f210970228157b54b4c900a37eda4d305f1c9715e57ece9cbbe850d707171936"
OWNER_EVIDENCE = "Owner authorized the new V39 bounded zero-price NVIDIA campaign in ChatGPT after offline PASS; delegated technical review, not independent human attestation."
OFFLINE_EVIDENCE = "https://github.com/gustavomhss/HuGR-Lean/actions/runs/48680352613/artifacts/16470968527"

def load_plan(root, qualified):
    plan, records, pairs, requests = v39.derive(root)
    v39.verify_plan(qualified/"plan",plan,records,requests)
    return plan, records, pairs, requests

def source_identity(package, dist, qualified):
    identity = v39.source_identity(package,dist)
    receipt = strict_json(v38.read(qualified/"result.json",65536))
    prior = strict_json(v38.read(qualified/"provenance.json",65536))
    require(receipt["provenance"]==prior and prior["executorCommit"]==OFFLINE_COMMIT,"offline provenance")
    require({k:v for k,v in identity.items() if k!="executorCommit"} ==
            {k:v for k,v in prior.items() if k!="executorCommit"},"qualified source changed")
    require(receipt["planSHA256"]==PLAN_SHA and receipt["externalRequests"]==0 and
            receipt["providerTotals"] is None and receipt["semanticAcceptance"] is None and
            receipt["correctFixtureSlots"]==16 and receipt["fixtureRounds"]==22 and
            receipt["fixtureRecoveryRounds"]==6 and receipt["controlCount"]==29 and
            all(receipt["controls"].values()) and
            (receipt["exactRows"],receipt["exactAbsences"],receipt["exactFullRecoveries"])==(18,6,6),
            "offline qualification absent")
    require(identity["executorCommit"]!=OFFLINE_COMMIT,"live successor missing")
    hashes={}
    for name in ("scripts/structural-model-name-bound-live.py",".github/workflows/structural-v39-name-bound-live.yml"):
        b=(HERE.parent/name).read_bytes()
        require(b==v38.provenance.git("show","HEAD:"+name),"live source differs from HEAD")
        hashes[name]=sha(b)
    return {**identity,"qualifiedOfflineCommit":OFFLINE_COMMIT,"qualifiedOfflineArtifactSHA256":OFFLINE_ARTIFACT,
            "offlineResultSHA256":sha((qualified/"result.json").read_bytes()),"liveSources":hashes}

def receipt_for(identity):
    return {"schema":"hugr-lean/name-bound-owner-delegated-live/1","planSHA256":PLAN_SHA,
            "previousV38StopArtifactSHA256":v39.FAILED_ARTIFACT,"qualifiedOfflineArtifactSHA256":OFFLINE_ARTIFACT,
            "route":v38.ROUTE,"maxExternalRequests":v38.MAX_ATTEMPTS,
            "ownerAuthorization":"APPROVED","ownerEvidence":OWNER_EVIDENCE,
            "qualificationEvidence":OFFLINE_EVIDENCE,"operatorVerification":"OWNER_DELEGATED_TECHNICAL_QUALIFICATION",
            "executionProvenance":identity,"executionProvenanceSHA256":sha(v38.provenance.canonical(identity))}

def validate_admission(path, identity):
    require(path is not None,"owner-delegated admission missing")
    a=strict_json(v38.read(path,65536))
    require(a==receipt_for(identity),"live admission mismatch")
    return {"admissionSHA256":sha(path.read_bytes()),"executionProvenanceSHA256":a["executionProvenanceSHA256"],
            "ownerEvidence":a["ownerEvidence"],"qualificationEvidence":a["qualificationEvidence"],
            "verification":"owner-delegated-technical-qualification-not-human-attestation"}

def run(mode, root, qualified, cli, dest, admission, package):
    live = mode == "live"
    dest.mkdir(parents=True, exist_ok=False, mode=0o700)
    ledger, comparisons = [], []
    attempts, seen, last = 0, set(), 0.0
    key = None; catalog = None; identity = None; admitted = None
    test_results = {}; failed = None; stage = "plan"
    plan = None

    def save():
        target = dest / "ledger.json"; temporary = target.with_suffix(".tmp")
        temporary.write_bytes(encode({"planSHA256": PLAN_SHA, "mode": mode, "attempts": attempts,
                                      "stage": stage, "failure": failed, "rows": ledger}))
        temporary.replace(target)

    save()
    try:
        plan, records, pairs, requests = load_plan(root, qualified)
        ledger = [{"id": s["id"], "pair": s["pair"], "arm": s["arm"], "status": "NOT_ATTEMPTED",
                   "rounds": [], "correct": None} for s in plan["slots"]]
        stage = "provenance"; save()
        identity = source_identity(package, cli.parent.parent, qualified)
        (dest / "provenance.json").write_bytes(encode(identity))
        stage = "admission"; save()
        if live:
            admitted = validate_admission(admission, identity)
            (dest / "admission-verified.json").write_bytes(encode(admitted))
        else:
            require(admission is None, "fixture admission not allowed")
            require(not os.environ.get("LEAN_OPENROUTER_NATIVE_TEST_KEY"), "credential in offline fixture")
        stage = "setup"; save()
        with tempfile.TemporaryDirectory(prefix="lean-hybrid-matched-") as temp:
            homes = {}
            for k, r in records.items():
                home = pathlib.Path(temp) / k
                home.mkdir(mode=0o700); restore(r, home); homes[k] = home
                if r["kind"] == "strict":
                    invoke(cli, home, ["recover", "structural"], r["raw"], r["view"])
                else:
                    invoke(cli, home, ["recall", r["id"]], r["raw"])
            if not live:
                test_results = v39.controls(plan, records, pairs, requests, cli, homes, pathlib.Path(temp))
            if live:
                stage = "preflight"; save()
                catalog = preflight()
                (dest / "catalog.json").write_bytes(encode(catalog))
                stage = "credential"; save()
                key = os.environ.get("LEAN_OPENROUTER_NATIVE_TEST_KEY")
                require(isinstance(key, str) and key and "\n" not in key and "\r" not in key, "authorized key unavailable")
                require(hmac.compare_digest(sha(key.encode()), AUTHORIZED_KEY_SHA256), "authorized credential mismatch")
                require(all(key.encode() not in v for v in requests.values()), "credential in payload")
            stage = "campaign"; save()
            for s, row in zip(plan["slots"], ledger):
                r = records[s["key"]]; pair = pairs[s["pair"]]
                payload = requests[s["id"]]
                try:
                    for round_index in range(2):
                        claim_attempt(attempts)
                        if live:
                            require(key.encode() not in payload, "credential in payload")
                            time.sleep(max(0, 3.2 - (time.monotonic() - last)))
                        stem = s["id"] + "-round" + str(round_index)
                        (dest / (stem + ".request.json")).write_bytes(payload)
                        entry = {"round": round_index, "requestSHA256": sha(payload), "status": "DISPATCHED",
                                 "usage": None, "reportedUsage": None, "usageStatus": "UNKNOWN"}
                        row["rounds"].append(entry); row["status"] = "DISPATCHED"; attempts += 1; save()
                        started = time.monotonic(); last = started
                        try:
                            if live:
                                req = urllib.request.Request(ENDPOINT, data=payload, method="POST",
                                    headers={"Authorization": "Bearer " + key, "Content-Type": "application/json",
                                             "Accept": "application/json"})
                                status, response = legacy.read_response(req)
                                require(key.encode() not in response, "credential in response")
                            else:
                                status, response = 200, v39.fixture(s, pair, round_index == 1)
                            entry["httpStatus"] = status; entry["responseSHA256"] = sha(response)
                            (dest / (stem + ".response.json")).write_bytes(response)
                            reported = reported_usage(response)
                            entry["reportedUsage"] = reported
                            if reported is not None:
                                entry["usageStatus"] = "REPORTED_UNVERIFIED"
                            parsed = validate_response(response, status, seen, round_index == 1)
                            entry.update(status="COMPLETE", generationId=parsed["generationId"],
                                         usage=parsed["usage"], model=parsed["model"], usageStatus="VERIFIED")
                            if "answer" in parsed:
                                row["correct"] = grade(parsed["answer"], pair["truth"])
                                row["status"] = "COMPLETE"
                                break
                            reply = v39.retrieve(r, pair, s["arm"], parsed["args"], cli, homes[s["key"]], round_index != 0)
                            (dest / (s["id"] + ".tool-result.json")).write_bytes(encode(reply))
                            b = strict_json(payload)
                            b["messages"] += [parsed["assistant"], {"role": "tool", "tool_call_id": parsed["tool"]["id"],
                                              "content": encode(reply).decode()}]
                            b["tool_choice"] = "none"; payload = encode(b)
                            if live:
                                require(key.encode() not in payload, "credential in continuation")
                            (dest / (s["id"] + ".continuation.json")).write_bytes(payload)
                        except Exception as e:
                            entry["status"] = "STOP"; entry["failure"] = failure("round", e)
                            raise
                        finally:
                            entry["elapsedMs"] = round((time.monotonic() - started) * 1000, 2); save()
                    require(row["status"] == "COMPLETE", "no final answer")
                except Exception as e:
                    row["status"] = "STOP"; row["failure"] = failure("slot", e); failed = row["failure"]
                    save(); break
    except Exception as e:
        failed = failure(stage, e)
    complete = len(ledger) == 16 and all(r["status"] == "COMPLETE" for r in ledger)
    all_rounds = [rd for row in ledger for rd in row["rounds"]]
    unknown = any(rd["usageStatus"] != "VERIFIED" for rd in all_rounds)

    def totals(rows):
        return {k: sum(rd["usage"][k] for row in rows for rd in row["rounds"] if rd["usage"] is not None)
                for k in ("prompt_tokens", "completion_tokens", "total_tokens", "cost")}

    for pair in (plan["pairs"] if plan is not None else []):
        matched = [r for r in ledger if r["pair"] == pair["id"]]
        done = len(matched) == 2 and all(r["status"] == "COMPLETE" for r in matched)
        comparison = {"pair": pair["id"], "complete": done, "correctBoth": done and all(r["correct"] for r in matched),
                      "recoveryRounds": sum(max(0, len(r["rounds"]) - 1) for r in matched)}
        if done:
            a = totals([r for r in matched if r["arm"] == "native"])
            b = totals([r for r in matched if r["arm"] == "compact"])
            comparison["usage" if live else "fixtureCounters"] = {"native": a, "compact": b}
            comparison["providerTotalReductionPercent"] = 100 * (1 - b["total_tokens"] / a["total_tokens"]) if live else None
        comparisons.append(comparison)
    accepted = complete and failed is None and not unknown and all(r["correct"] for r in ledger)
    stage = "finished" if complete and failed is None else "stopped"; save()
    result = {"schema": "hugr-lean/typed-hybrid-name-bound-matched-execution/1", "mode": mode, "planSHA256": PLAN_SHA,
              "attempts": attempts, "externalRequests": attempts if live else 0, "complete": complete,
              "correctSlots": sum(r["correct"] is True for r in ledger), "controls": test_results,
              "providerCatalog": catalog, "pairs": comparisons, "unknownUsage": unknown,
              "verifiedRounds": sum(rd["usageStatus"] == "VERIFIED" for rd in all_rounds),
              "unverifiedRounds": sum(rd["usageStatus"] != "VERIFIED" for rd in all_rounds),
              "failure": failed, "provenance": identity, "admission": admitted,
              "semanticAcceptance": accepted if live and complete else None,
              "productionActivation": False}
    if live and complete and not unknown and failed is None:
        a = totals([r for r in ledger if r["arm"] == "native"]); b = totals([r for r in ledger if r["arm"] == "compact"])
        result.update(providerTotals={"native": a, "compact": b},
                      providerTotalReductionPercent=100 * (1 - b["total_tokens"] / a["total_tokens"]))
    else:
        result.update(providerTotals=None, providerTotalReductionPercent=None)
    (dest / "result.json").write_bytes(encode(result))
    print(json.dumps({k: v for k, v in result.items() if k not in ("pairs", "provenance", "admission")}))
    return accepted


def prepare(root,qualified,dist,package,dest):
    dest.mkdir(parents=True,exist_ok=False)
    load_plan(root,qualified)
    identity=source_identity(package,dist,qualified)
    a=receipt_for(identity)
    admission=dest/"admission.json";admission.write_bytes(encode(a))
    validate_admission(admission,identity)
    results={}
    for field,value in (("planSHA256","0"*64),("qualifiedOfflineArtifactSHA256","0"*64),
                        ("maxExternalRequests",25),("operatorVerification","VERIFIED_GENUINE_REFERENCES"),
                        ("ownerAuthorization","PENDING"),("executionProvenanceSHA256","0"*64)):
        invalid=dest/"invalid.json";invalid.write_bytes(encode({**a,field:value}))
        try:validate_admission(invalid,identity)
        except v38.Refused:results[field]=True
        else:raise AssertionError("admission accepted mutation")
        invalid.unlink()
    cli=dist/"cli/index.js"
    # Exercise the actual same executor's zero-attempt refusal. No network.
    with patch.object(legacy,"read_response",side_effect=AssertionError("unexpected external transport")), \
         patch.object(__import__(__name__) if __name__ != "__main__" else __import__("__main__"),"preflight",
                      side_effect=AssertionError("unexpected preflight")):
        target=dest/"no-admission"
        assert not run("live",root,qualified,cli,target,None,package)
    stopped=strict_json((target/"result.json").read_bytes())
    require(stopped["attempts"]==0 and stopped["failure"]["stage"]=="admission","zero-attempt refusal")
    results["noAdmissionZeroAttempts"]=True
    (dest/"admission-controls.json").write_bytes(encode({"controls":results,"externalRequests":0}))
    print("Seven admission controls; no external transport.")

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("mode",choices=("prepare","fixture","live"))
    ap.add_argument("previous_plan",type=pathlib.Path)
    ap.add_argument("qualified",type=pathlib.Path)
    ap.add_argument("dist",type=pathlib.Path)
    ap.add_argument("destination",type=pathlib.Path)
    ap.add_argument("--package",type=pathlib.Path,required=True)
    ap.add_argument("--admission",type=pathlib.Path)
    a=ap.parse_args()
    if a.mode=="prepare":
        require(a.admission is None and not os.environ.get("LEAN_OPENROUTER_NATIVE_TEST_KEY"),"credential during prepare")
        prepare(a.previous_plan,a.qualified,a.dist.absolute(),a.package.absolute(),a.destination)
    else:
        raise SystemExit(0 if run(a.mode,a.previous_plan,a.qualified,a.dist.absolute()/"cli/index.js",
                                  a.destination,a.admission,a.package.absolute()) else 1)
