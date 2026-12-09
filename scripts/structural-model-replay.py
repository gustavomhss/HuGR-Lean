"""Replay the exact frozen matched plan. Fixture mode has no provider I/O.

Live execution requires independently reviewed, owner-authorized admission
for this exact digest, route and twelve requests. No live workflow is installed.
"""
import argparse
import hashlib
import importlib.util
import json
import math
import os
import pathlib
import signal
import time
import urllib.error
import urllib.request

HERE = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("plan_contract", HERE / "structural-model-plan.py")
contract = importlib.util.module_from_spec(spec)
spec.loader.exec_module(contract)
PLAN_SHA = "b35932cb95fe1528852b2eaf98ad708f7d83f5ba431080cedc3b6501e6f98745"
ARTIFACT_SHA = "48bae86a811608bd347e1b72af80b908510b7ddd628e63a423b5d74e2ff77caa"
MODEL = contract.MODEL
ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"
ROUTE = "nvidia-only-free-no-fallback"
MAX_ATTEMPTS = 12
LIMIT = 4 * 1024 * 1024
DEADLINE = 90
sha = contract.sha
strict_json = contract.strict_json
encode = contract.encode

def require(condition, message):
    if not condition:
        raise ValueError(message)

def load_plan(root):
    data = (root / "plan.json").read_bytes()
    require(sha(data) == PLAN_SHA, "unapproved plan digest")
    plan = strict_json(data)
    require(plan["schema"] == "hugr-lean/structural-matched-plan/1", "schema")
    require(plan["model"] == MODEL and plan["route"] == ROUTE, "model route")
    require(plan["authorization"] == "REQUIRED_BEFORE_EXTERNAL_DISPATCH", "authorization")
    require(plan["maxAttempts"] == MAX_ATTEMPTS and len(plan["slots"]) == MAX_ATTEMPTS, "request bound")
    slots, bodies = plan["slots"], {}
    for slot in slots:
        sid = slot["id"]
        require(sid not in bodies and slot["request"] == sid + ".json", "duplicate or invalid slot")
        require(sid == slot["case"] + "-" + slot["arm"] and slot["arm"] in ("native", "compact"), "arm")
        raw = (root / slot["request"]).read_bytes()
        require(sha(raw) == slot["requestSha256"] and len(raw) == slot["requestBytes"], "request identity")
        body = strict_json(raw)
        require(set(body) == {"model","stream","temperature","max_tokens","reasoning","provider","messages"}, "request envelope")
        require(body["model"] == MODEL and body["stream"] is False and body["temperature"] == 0 and body["max_tokens"] == 2048, "request settings")
        require(body["reasoning"] == {"enabled":False,"effort":"none"}, "reasoning")
        require(body["provider"] == {"only":["nvidia"],"order":["nvidia"],"allow_fallbacks":False,
                                     "max_price":{"prompt":0,"completion":0,"request":0}}, "provider")
        require(len(body["messages"]) == 2 and body["messages"][0] == {"role":"system","content":contract.SYSTEM}, "system")
        user = body["messages"][1]
        require(set(user) == {"role","content"} and user["role"] == "user", "user envelope")
        begin, end = "\n\nBEGIN OBSERVATION\n", "\nEND OBSERVATION"
        require(user["content"].count(begin) == 1 and user["content"].endswith(end), "observation boundary")
        question, observation = user["content"][:-len(end)].split(begin)
        require(sha(question.encode()) == slot["questionSha256"] and sha(observation.encode()) == slot["observationSha256"], "question/observation identity")
        require(contract.grade(encode(slot["truth"]), slot["truth"]), "oracle")
        bodies[sid] = raw
    for i in range(0, MAX_ATTEMPTS, 2):
        a,b = slots[i:i+2]
        require(a["case"] == b["case"] and {a["arm"],b["arm"]} == {"native","compact"}, "unmatched pair")
        require(a["questionSha256"] == b["questionSha256"] and a["truth"] == b["truth"], "matched truth")
        require(a["arm"] == ("native" if i//2%2 == 0 else "compact"), "balanced order")
    require(len({s["case"] for s in slots}) == 6, "coverage")
    return plan,bodies

def validate_admission(path):
    require(path is not None, "live admission required before credential access")
    a = strict_json(path.read_bytes())
    require(a["schema"] == "hugr-lean/structural-live-admission/1" and
            a["planSHA256"] == PLAN_SHA and a["artifactSHA256"] == ARTIFACT_SHA and
            a["route"] == ROUTE and a["maxAttempts"] == MAX_ATTEMPTS, "admission identity")
    require(a["ownerAuthorization"] == "APPROVED" and a["independentReview"] == "PASS", "missing approval/review")
    for k in ("ownerEvidence","independentReviewEvidence"):
        require(isinstance(a[k],str) and bool(a[k].strip()), "missing admission evidence")
    require(a["ownerEvidence"] != a["independentReviewEvidence"], "review independence")
    # Receipt binding is not authentication of reviewer identity. The operator
    # must verify the referenced owner and independent review evidence.

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def alarm(*args):
    raise TimeoutError("fixed provider deadline")

def read_response(request):
    signal.signal(signal.SIGALRM, alarm)
    signal.setitimer(signal.ITIMER_REAL, DEADLINE)
    try:
        try:
            response = urllib.request.build_opener(NoRedirect).open(request, timeout=DEADLINE)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            raw = response.read(LIMIT+1)
            require(len(raw) <= LIMIT, "response too large")
            return response.status, raw
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)

def provider_preflight():
    url = "https://openrouter.ai/api/v1/models/" + MODEL + "/endpoints"
    status, raw = read_response(urllib.request.Request(url, headers={"Accept":"application/json"}))
    require(status == 200, "provider catalog unavailable")
    endpoints = strict_json(raw)["data"]["endpoints"]
    matches = [e for e in endpoints if e.get("provider_name") == "Nvidia" and e.get("tag") == "nvidia"]
    require(len(matches)==1, "provider endpoint not unique")
    pricing = matches[0]["pricing"]
    for k in ("prompt","completion","request"):
        require(k in pricing or k == "request", "missing price")
        if k in pricing:
            price = pricing[k]
            require(type(price) in (int,float,str) and str(price).strip() and math.isfinite(float(price)) and float(price)==0, "nonzero/unknown price")

def validate_response(raw, status, ids):
    require(status == 200, "provider rejected request")
    data = strict_json(raw)
    require(isinstance(data,dict) and not data.get("error"), "provider error")
    require(data.get("model") == MODEL and data.get("provider") == "Nvidia", "provider identity")
    require(data.get("object") == "chat.completion", "response object")
    rid = data.get("id")
    require(isinstance(rid,str) and rid and rid not in ids, "missing/duplicate generation ID")
    choices=data.get("choices")
    require(isinstance(choices,list) and len(choices)==1, "choice count")
    choice=choices[0]
    require(type(choice.get("index")) is int and choice["index"]==0 and choice.get("finish_reason")=="stop", "incomplete generation")
    msg=choice.get("message",{})
    require(msg.get("role")=="assistant" and isinstance(msg.get("content"),str) and bool(msg["content"]), "answer missing")
    require(not any(msg.get(k) for k in ("tool_calls","function_call","refusal","reasoning","reasoning_details")), "unexpected tool/refusal/reasoning")
    usage=data.get("usage",{})
    for k in ("prompt_tokens","completion_tokens","total_tokens"):
        require(type(usage.get(k)) is int and usage[k]>0, "usage missing or invalid")
    require(usage["total_tokens"] == usage["prompt_tokens"]+usage["completion_tokens"], "usage total")
    require(type(usage.get("cost")) in (int,float) and math.isfinite(usage["cost"]) and usage["cost"]==0, "nonzero/unknown cost")
    details=usage.get("completion_tokens_details",{})
    require(type(details.get("reasoning_tokens")) is int and details["reasoning_tokens"]==0, "reasoning usage")
    ids.add(rid)
    return rid,msg["content"],usage

def fixture_response(slot, index, fault):
    content=encode(slot["truth"]).decode()
    p=slot["localObservationTokens"]+200
    data={"id":"fixture-"+slot["id"],"model":MODEL,"provider":"Nvidia","object":"chat.completion",
          "choices":[{"index":0,"finish_reason":"stop","message":{"role":"assistant","content":content}}],
          "usage":{"prompt_tokens":p,"completion_tokens":200,"total_tokens":p+200,"cost":0,
                   "completion_tokens_details":{"reasoning_tokens":0}}}
    if index == 1:
        if fault=="wrong-provider": data["provider"]="Other"
        if fault=="duplicate-id": data["id"]="fixture-"+contract.DOCKER[0]+"-native"
        if fault=="missing-usage": del data["usage"]
        if fault=="nonzero-cost": data["usage"]["cost"]=1
        if fault=="wrong-answer": data["choices"][0]["message"]["content"]='{"total":true}'
    return 200,encode(data)

def exit_success(result):
    """A completed live campaign is not necessarily an accepted campaign."""
    if result["mode"] == "live":
        return result["complete"] is True and result["acceptance"] is True
    return result["mode"] == "fixture" and result["complete"] is True

def check_exit_contract():
    # Offline mutation controls: no provider access or synthetic live receipt.
    for complete in (True, False):
        for acceptance in (True, False, None):
            assert exit_success({"mode":"live","complete":complete,"acceptance":acceptance}) == (
                complete and acceptance is True)
            assert exit_success({"mode":"fixture","complete":complete,"acceptance":acceptance}) == complete
    assert not exit_success({"mode":"unknown","complete":True,"acceptance":True})

def replay(mode, root, dest, admission, fault):
    plan,bodies=load_plan(root)
    live=mode=="live"
    key=None
    if live:
        require(fault is None,"fixture fault in live mode")
        validate_admission(admission)
        provider_preflight()
        key=os.environ.get("LEAN_OPENROUTER_NATIVE_TEST_KEY")
        require(bool(key),"existing authorized key unavailable")
        require(all(key.encode() not in b for b in bodies.values()),"credential appears in request")
    else:
        require(admission is None,"fixture admission not allowed")
        check_exit_contract()
    dest.mkdir(parents=True,exist_ok=False)
    rows=[{"id":s["id"],"case":s["case"],"arm":s["arm"],"requestSha256":s["requestSha256"],
           "status":"NOT_ATTEMPTED","usage":None,"correct":None} for s in plan["slots"]]
    def save():
        (dest/"ledger.json").write_bytes(encode({"planSHA256":PLAN_SHA,"mode":mode,"rows":rows}))
    save()
    ids=set()
    for index,(slot,row) in enumerate(zip(plan["slots"],rows)):
        row["status"]="DISPATCHED";save()
        started=time.monotonic()
        try:
            body=bodies[slot["id"]]
            if live:
                req=urllib.request.Request(ENDPOINT,data=body,method="POST",
                    headers={"Authorization":"Bearer "+key,"Content-Type":"application/json","Accept":"application/json"})
                status,raw=read_response(req)
                require(key.encode() not in raw,"credential appears in response")
            else:
                status,raw=fixture_response(slot,index,fault)
            row["httpStatus"]=status;row["responseSha256"]=sha(raw)
            (dest/(slot["id"]+".response.json")).write_bytes(raw)
            rid,answer,usage=validate_response(raw,status,ids)
            row.update({"status":"COMPLETE","generationId":rid,"usage":usage,"correct":contract.grade(answer,slot["truth"])})
            (dest/(slot["id"]+".answer.txt")).write_text(answer,encoding="utf-8")
        except (OSError,ValueError,KeyError,TypeError,OverflowError,TimeoutError,UnicodeError,RecursionError) as err:
            # Never serialize exception strings from external transport.
            row.update({"status":"STOP","errorType":type(err).__name__,"usage":None,"correct":None})
        finally:
            row["elapsedMs"]=(time.monotonic()-started)*1000
            save()
        if row["status"]=="STOP":
            break
        if live and index+1<MAX_ATTEMPTS:
            time.sleep(3.1)
    completed=[r for r in rows if r["status"]=="COMPLETE"]
    complete=len(completed)==MAX_ATTEMPTS
    sums={arm:sum(r["usage"]["total_tokens"] for r in completed if r["arm"]==arm) for arm in ("native","compact")}
    reduction=100*(1-sums["compact"]/sums["native"]) if complete else None
    both=complete and all(r["correct"] for r in completed)
    result={"schema":"hugr-lean/structural-model-result/1","mode":mode,"planSHA256":PLAN_SHA,
        "complete":complete,"attempts":sum(r["status"]!="NOT_ATTEMPTED" for r in rows),
        "externalRequests":sum(r["status"]!="NOT_ATTEMPTED" for r in rows) if live else 0,
        "semanticAcceptance":both if live and complete else None,
        "providerCompleteTokenReductionPercent":reduction if live and complete else None,
        "acceptance":bool(both and reduction>=40) if live and complete else None,
        "fixtureCountersNotProviderUsage":not live,"completedSubtotals":sums,
        "correctCompleted":sum(r["correct"] for r in completed),
        "unknownUsage":not complete,"productionActivation":False}
    (dest/"result.json").write_bytes(encode(result))
    print(json.dumps(result))
    return exit_success(result)

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("mode",choices=("fixture","live"))
    p.add_argument("plan",type=pathlib.Path)
    p.add_argument("destination",type=pathlib.Path)
    p.add_argument("--admission",type=pathlib.Path)
    p.add_argument("--fault",choices=("wrong-provider","duplicate-id","missing-usage","nonzero-cost","wrong-answer"))
    a=p.parse_args()
    raise SystemExit(0 if replay(a.mode,a.plan,a.destination,a.admission,a.fault) else 1)
