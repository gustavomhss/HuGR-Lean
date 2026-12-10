#!/usr/bin/env python3
"""Replay the exact V37 plan. Fixture mode never performs provider I/O.

Live mode is deliberately manual: verify owner and independent reviewer
evidence for the exact plan before invocation. There is no live CI trigger.
"""
import argparse
import hashlib
import importlib.util
import json
import math
import os
import pathlib
import re
import subprocess
import tempfile
import time
import urllib.request

HERE = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("legacy_transport", HERE / "structural-model-replay.py")
legacy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(legacy)
provenance_spec = importlib.util.spec_from_file_location("hybrid_provenance", HERE / "structural-model-hybrid-provenance.py")
provenance = importlib.util.module_from_spec(provenance_spec)
provenance_spec.loader.exec_module(provenance)

PLAN_SHA = "24be6bc305dce23ae2c6831c185bcf70514a1b8a96b42e837c1e8d443bb96317"
ARTIFACT_SHA = "e1cdd2e938156dd4c6f710e524b0ec22001ca298c428c808cd1ea587bfc5cfee"
SOURCE = "7375296e8fa97ef79f4c6715066f13f6dd8b120f"
MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free"
VERSIONED = "nvidia/nemotron-3-ultra-550b-a55b-20260604:free"
ROUTE = "nvidia-only-free-no-fallback"
ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"
MAX_ATTEMPTS = 24
MAX_BYTES = 131072
strict_json = legacy.strict_json
grade = legacy.contract.grade


class Refused(ValueError):
    """Fixed program-authored refusal message, safe to retain without secrets."""


def require(condition, message):
    if not condition:
        raise Refused(message)


def failure(stage, error):
    return {"stage": stage, "errorType": type(error).__name__,
            "reason": str(error) if isinstance(error, Refused) else "invalid-or-unavailable-evidence"}


def claim_attempt(attempts):
    require(type(attempts) is int and 0 <= attempts < MAX_ATTEMPTS, "attempt cap")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(obj):
    return (json.dumps(obj, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"), allow_nan=False) + "\n").encode()


def read(path, limit):
    require(path.is_file() and path.stat().st_size <= limit, "file missing or oversized")
    return path.read_bytes()


def load_plan(root):
    data = read(root / "plan.json", 65536)
    require(sha(data) == PLAN_SHA, "unapproved plan digest")
    plan = strict_json(data)
    require(plan["source"] == SOURCE and plan["proposedModel"] == MODEL
            and plan["proposedRoute"] == ROUTE and plan["maxExternalRequests"] == MAX_ATTEMPTS
            and plan["initialRequests"] == 16 and plan["maxRecoveryRoundsPerCompactArm"] == 1
            and plan["noRetries"] is True, "plan identity")
    require(len(plan["records"]) == 6 and len(plan["pairs"]) == 8 and len(plan["slots"]) == 16, "plan size")
    records, pairs, requests = {}, {}, {}
    for r in plan["records"]:
        k = r["key"]
        require(re.fullmatch(r"(?:a[0-9]{2}|new-[0-9]+|holdout-[0-9]+)", k) and k not in records, "case identity")
        raw = read(root / "cases" / k / "native.stdout", MAX_BYTES)
        view = read(root / "cases" / k / "compact.stdout", MAX_BYTES)
        require(sha(raw) == r["rawHash"] and sha(view) == r["viewHash"], "observation digest")
        require(r["viewTokens"] * 10 <= r["nativeTokens"] * 3 and len(view) < len(raw), "frozen floor")
        raw.decode("utf-8", errors="strict"); view.decode("utf-8", errors="strict")
        require(raw.endswith(b"\n") and len(raw.splitlines()) == r["rowCount"] + 1, "native line count")
        require(r["kind"] in ("strict", "operations", "roster"), "tier")
        if r["kind"] == "strict":
            require(r["id"] is None and view.endswith(b"hugr-lean recover structural<v\n"), "strict view")
        else:
            require(re.fullmatch(r"[a-f0-9]{32}", r["id"]) and
                    view.endswith(("[full output: hugr-lean recall " + r["id"] + "]\n").encode()), "locator")
        records[k] = {**r, "raw": raw, "view": view}
    for i, pair in enumerate(plan["pairs"]):
        pid = pair["id"]
        require(pid == pair["key"] + "-" + pair["mode"] and pid not in pairs and pair["key"] in records, "pair")
        require(pair["mode"] in ("visible", "details") and sha(pair["question"].encode()) == pair["questionHash"], "question")
        pairs[pid] = pair
        slots = plan["slots"][i * 2:i * 2 + 2]
        require([s["arm"] for s in slots] == (["native", "compact"] if i % 2 == 0 else ["compact", "native"]), "pair order")
        common = []
        for s in slots:
            sid = s["id"]
            require(sid == pid + "-" + s["arm"] and s["pair"] == pid and s["key"] == pair["key"]
                    and sid not in requests, "slot identity")
            r = records[s["key"]]
            obs = r["raw"] if s["arm"] == "native" else r["view"]
            request = read(root / "requests" / (sid + ".json"), 2 * MAX_BYTES)
            require(sha(request) == s["requestSHA256"] and sha(obs) == s["observationSHA256"], "request identity")
            b = strict_json(request)
            require(b["model"] == MODEL and b["stream"] is False and b["temperature"] == 0
                    and b["max_tokens"] == 2048 and b["reasoning"] == {"enabled": False, "effort": "none"}, "request settings")
            require(b["provider"] == {"only": ["nvidia"], "order": ["nvidia"], "allow_fallbacks": False,
                                      "max_price": {"prompt": 0, "completion": 0, "request": 0}}, "routing")
            require(b["tool_choice"] == "auto" and len(b["tools"]) == 1
                    and b["tools"][0]["function"]["name"] == "read_original", "tool schema")
            expected = pair["question"] + "\n\nBEGIN OBSERVATION\n" + obs.decode() + "\nEND OBSERVATION"
            require(len(b["messages"]) == 2 and b["messages"][1] == {"role": "user", "content": expected}, "payload observation")
            common.append({**b, "messages": b["messages"][:1]})
            requests[sid] = request
        require(common[0] == common[1], "unmatched request settings")
    return plan, records, pairs, requests


def validate_admission(path, identity):
    require(path is not None, "independent review and owner approval required")
    a = strict_json(read(path, 65536))
    require(isinstance(a, dict) and a["schema"] in ("hugr-lean/typed-hybrid-live-admission/2", "hugr-lean/typed-hybrid-owner-delegated-admission/1")
            and a["planSHA256"] == PLAN_SHA and a["artifactSHA256"] == ARTIFACT_SHA
            and a["source"] == SOURCE and a["route"] == ROUTE and a["maxExternalRequests"] == MAX_ATTEMPTS,
            "admission identity")
    require(a["executionProvenance"] == identity and
            a["executionProvenanceSHA256"] == sha(provenance.canonical(identity)), "execution provenance mismatch")
    if a["schema"] == "hugr-lean/typed-hybrid-live-admission/2":
        require(a["ownerAuthorization"] == "APPROVED" and a["independentReview"] == "PASS"
                and a["operatorVerification"] == "VERIFIED_GENUINE_REFERENCES", "approval absent")
        verification = "manual-operator-attestation"
    else:
        # Narrow research-only owner-delegated route on the isolated campaign.
        # It does not claim the owner personally verified references or that
        # two distinct human accounts approved this executor amendment.
        require(a["ownerAuthorization"] == "APPROVED" and a["independentReview"] == "PASS"
                and a["operatorVerification"] == "OWNER_DELEGATED_TECHNICAL_REVIEW"
                and a["reviewedExecutorCommit"] == "135093ade072602c264e7ca158bd61971240653d"
                and a["independentReviewEvidence"] == "https://github.com/gustavomhss/HuGR-Lean/pull/237#pullrequestreview-6287083472"
                and a["ownerEvidence"] == "Owner authorized this bounded free NVIDIA campaign and delegated technical review in ChatGPT on 2026-12-10"
                and identity["packageSHA256"] == "172e5160c98c3bd764bf67aba4fc35394ac7362bbf20be4f9d3eb5a94c9c86b1"
                and identity["installedManifestSHA256"] == "b3ab1c1244aafe96a7af657fcff6af4dff943f356102fe6c059fa9948ca9d709",
                "delegated approval identity")
        verification = "owner-delegated-technical-review-not-human-attestation"
    for k in ("ownerEvidence", "independentReviewEvidence", "operatorIdentity"):
        require(isinstance(a[k], str) and 0 < len(a[k].strip()) <= 2048, "missing review reference")
    require(a["ownerEvidence"] != a["independentReviewEvidence"], "review independence")
    # This is an explicit manual trust boundary, not GitHub identity
    # authentication. Operator verifies both genuine decisions, including
    # exact executor/package provenance, before constructing the receipt.
    # No fixture, CI workflow or tool automatically issues a live approval.
    return {"admissionSHA256": sha(read(path, 65536)),
            "executionProvenanceSHA256": a["executionProvenanceSHA256"],
            "ownerEvidence": a["ownerEvidence"], "independentReviewEvidence": a["independentReviewEvidence"],
            "operatorIdentity": a["operatorIdentity"], "verification": verification}

def preflight():
    req = urllib.request.Request("https://openrouter.ai/api/v1/models/" + MODEL + "/endpoints",
                                 headers={"Accept": "application/json"})
    status, raw = legacy.read_response(req)
    require(status == 200, "endpoint catalog unavailable")
    data = strict_json(raw)["data"]
    require(data["id"] == MODEL, "catalog model")
    endpoints = [x for x in data["endpoints"] if x.get("tag") == "nvidia" and x.get("provider_name") == "Nvidia"]
    require(len(endpoints) == 1, "endpoint not unique")
    ep = endpoints[0]
    require(ep["model_id"] == MODEL and set(("reasoning", "temperature", "max_tokens", "tools", "tool_choice"))
            <= set(ep["supported_parameters"]) and ep["supports_tool_choice"]["auto"] is True
            and ep["supports_tool_choice"]["none"] is True, "unsupported request")
    prices = ep["pricing"]
    for k in ("prompt", "completion", "request"):
        if k == "request" and k not in prices:
            continue
        require(type(prices[k]) in (int, float, str) and math.isfinite(float(prices[k]))
                and float(prices[k]) == 0, "nonzero or unknown price")
    return {"model": MODEL, "provider": "Nvidia", "catalogSHA256": sha(raw), "price": "zero",
            "tools": True, "toolChoiceAuto": True, "toolChoiceNone": True}


def reported_usage(raw):
    # Preserve coherent reported counters even when the protocol subsequently
    # refuses. They are NOT verified provider usage until the route and full
    # response contract pass. Raw responses remain retained separately.
    try:
        u = strict_json(raw)["usage"]
        names = ("prompt_tokens", "completion_tokens", "total_tokens")
        if not all(type(u[k]) is int and u[k] > 0 for k in names):
            return None
        if u["total_tokens"] != u["prompt_tokens"] + u["completion_tokens"]:
            return None
        if type(u["cost"]) not in (int, float) or not math.isfinite(u["cost"]):
            return None
        return {k: u[k] for k in (*names, "cost")}
    except (ValueError, KeyError, TypeError, OverflowError, RecursionError, UnicodeError):
        return None


def validate_response(raw, status, seen, continuation):
    require(status == 200, "provider request failed")
    data = strict_json(raw)
    require(isinstance(data, dict) and not data.get("error") and data["object"] == "chat.completion", "response envelope")
    require(data["provider"] == "Nvidia" and data["model"] in (MODEL, VERSIONED), "wrong route")
    generation = data["id"]
    require(isinstance(generation, str) and generation and generation not in seen, "duplicate generation")
    choices = data["choices"]
    require(isinstance(choices, list) and len(choices) == 1, "choice count")
    c = choices[0]; m = c["message"]; usage = data["usage"]
    require(type(c["index"]) is int and c["index"] == 0 and m["role"] == "assistant", "assistant envelope")
    require(not any(m.get(k) for k in ("function_call", "refusal", "reasoning", "reasoning_details")), "unexpected response field")
    for k in ("prompt_tokens", "completion_tokens", "total_tokens"):
        require(type(usage[k]) is int and usage[k] > 0, "unknown usage")
    require(usage["total_tokens"] == usage["prompt_tokens"] + usage["completion_tokens"], "usage total")
    require(type(usage["cost"]) in (int, float) and math.isfinite(usage["cost"]) and usage["cost"] == 0, "nonzero/unknown cost")
    details = usage.get("completion_tokens_details") or {}
    require("reasoning_tokens" not in details or
            (type(details["reasoning_tokens"]) is int and details["reasoning_tokens"] == 0), "unexpected reasoning usage")
    seen.add(generation)
    result = {"generationId": generation, "model": data["model"], "usage": usage}
    calls = m.get("tool_calls")
    if c["finish_reason"] == "stop":
        require(not calls and isinstance(m["content"], str) and m["content"], "missing final answer")
        return {**result, "answer": m["content"]}
    require(c["finish_reason"] == "tool_calls" and not continuation, "incomplete or repeated tool round")
    require(isinstance(calls, list) and len(calls) == 1, "tool count")
    t = calls[0]
    require(t["type"] == "function" and isinstance(t["id"], str) and 0 < len(t["id"]) <= 256
            and t["function"]["name"] == "read_original", "unapproved tool")
    content = m.get("content")
    require(content is None or (isinstance(content, str) and len(content) <= 8192), "tool message content")
    args = strict_json(t["function"]["arguments"])
    return {**result, "tool": t, "args": args, "assistant": {"role": "assistant", "content": content, "tool_calls": [t]}}


def restore(record, home, expired=False):
    # Controlled snapshots only, each under a new private temporary HOME.
    # This is fixture restoration, not an import command or extension of
    # any real user's record lifetime.
    raw, view = record["raw"].decode(), record["view"].decode()
    bound = record["kind"] == "strict"
    id_ = sha(record["view"]) if bound else record["id"]
    directory = home / ".cache" / "hugr-lean" / ("structural-docker" if bound else "raw")
    if bound:
        directory /= "view-bound-v1"
    directory.mkdir(parents=True, mode=0o700)
    now = int(time.time() * 1000)
    created = now - 2000 if expired else now
    text = encode({"format": "hugr-lean/raw-view-envelope/1", "viewHash": id_,
                   "rawHash": sha(record["raw"]), "view": view, "raw": raw}).decode().rstrip("\n") if bound else raw
    payload = {"format": "hugr-lean/raw-view/1" if bound else "hugr-lean/raw/2",
               "id": id_, "createdAt": created, "expiresAt": created + (1000 if expired else 3600000), "text": text}
    with os.fdopen(os.open(directory / (id_ + ".json"), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as f:
        f.write(encode(payload))


def invoke(cli, home, args, expected, stdin=None):
    env = {"PATH": os.environ["PATH"], "HOME": str(home), "USERPROFILE": str(home), "LC_ALL": "C", "TZ": "UTC"}
    p = subprocess.run(["node", str(cli), *args], input=stdin, capture_output=True, env=env, timeout=15, check=False)
    require(p.returncode == 0 and p.stderr == b"" and p.stdout == expected, "installed recovery mismatch")
    return p.stdout.decode("utf-8", errors="strict")


def retrieve(record, pair, arm, args, cli, home):
    require(arm == "compact" and pair["mode"] == "details", "unnecessary recovery")
    require(isinstance(args, dict) and set(args) == {"operation", "id", "lines", "view"}, "tool arguments")
    lines = args["lines"]
    require(isinstance(lines, list) and len(lines) <= 4
            and all(type(n) is int and 1 <= n <= record["rowCount"] + 1 for n in lines)
            and len(set(lines)) == len(lines), "line scope")
    if record["kind"] == "strict":
        require(args["operation"] == "structural" and args["id"] == "" and lines == []
                and args["view"] == record["view"].decode(), "structural identity")
        return {"raw": invoke(cli, home, ["recover", "structural"], record["raw"], record["view"])}
    require(args["operation"] == "recall" and args["id"] == record["id"] and args["view"] == "", "locator scope")
    command = ["recall", record["id"]]
    if not lines:
        return {"raw": invoke(cli, home, command, record["raw"])}
    original = record["raw"].split(b"\n")
    return {"lines": [{"line": n, "text": invoke(cli, home, command + ["--lines", str(n)], original[n-1])} for n in lines]}


def fixture(slot, pair, record, continuation):
    use = slot["arm"] == "compact" and pair["mode"] == "details" and not continuation and (
        record["kind"] != "strict" or record["key"] == "holdout-5")
    m = {"role": "assistant", "content": encode(pair["truth"]).decode()}
    if use:
        args = ({"operation": "structural", "id": "", "lines": [], "view": record["view"].decode()}
                if record["kind"] == "strict" else
                {"operation": "recall", "id": record["id"], "lines": pair["fixtureLines"], "view": ""})
        m = {"role": "assistant", "content": None, "tool_calls": [{"id": "fixture-tool-" + slot["id"],
             "type": "function", "function": {"name": "read_original", "arguments": encode(args).decode()}}]}
    return encode({"id": "fixture-" + slot["id"] + ("-continued" if continuation else ""),
                   "model": MODEL, "provider": "Nvidia", "object": "chat.completion",
                   "choices": [{"index": 0, "finish_reason": "tool_calls" if use else "stop", "message": m}],
                   "usage": {"prompt_tokens": 100, "completion_tokens": 20, "total_tokens": 120, "cost": 0,
                             "completion_tokens_details": {"reasoning_tokens": 0}}})


def controls(plan, records, pairs):
    s = plan["slots"][0]; p = pairs[s["pair"]]; r = records[s["key"]]
    good = fixture(s, p, r, False)
    assert "answer" in validate_response(good, 200, set(), False)
    tests = {}
    def rejects(name, data, status=200, continuation=False, ids=None):
        try:
            validate_response(data, status, ids if ids is not None else set(), continuation)
        except (ValueError, KeyError, TypeError, AssertionError):
            tests[name] = True
        else:
            raise AssertionError("response control accepted: " + name)
    for name, change in (
        ("wrongProvider", lambda v: v.update(provider="Other")),
        ("paidModel", lambda v: v.update(model=MODEL.removesuffix(":free"))),
        ("missingUsage", lambda v: v.pop("usage")),
        ("nonzeroCost", lambda v: v["usage"].update(cost=1)),
        ("invalidTotal", lambda v: v["usage"].update(total_tokens=121)),
        ("incompleteAnswer", lambda v: v["choices"][0].update(finish_reason="length")),
        ("refusal", lambda v: v["choices"][0]["message"].update(refusal="no"))):
        v = strict_json(good); change(v); rejects(name, encode(v))
    rejects("duplicateJSONKey", good.replace(b'"provider":"Nvidia"', b'"provider":"Nvidia","provider":"Nvidia"'))
    rejects("duplicateGeneration", good, ids={strict_json(good)["id"]})
    rejects("httpError", good, status=429)
    cs = next(x for x in plan["slots"] if x["arm"] == "compact" and records[x["key"]]["kind"] == "roster"
              and pairs[x["pair"]]["mode"] == "details")
    tool = fixture(cs, pairs[cs["pair"]], records[cs["key"]], False)
    rejects("secondToolRound", tool, continuation=True)
    v = strict_json(tool); v["choices"][0]["message"]["tool_calls"][0]["function"]["arguments"] = '{"id":"a","id":"b"}'
    rejects("duplicateToolArgument", encode(v))
    assert not grade('{"total":true}', p["truth"])
    assert not grade('{"total":1,"total":1}', {"total": 1})
    tests["strictGrade"] = True
    return tests


def run(mode, root, cli, dest, admission, package):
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
        plan, records, pairs, requests = load_plan(root)
        ledger = [{"id": s["id"], "pair": s["pair"], "arm": s["arm"], "status": "NOT_ATTEMPTED",
                   "rounds": [], "correct": None} for s in plan["slots"]]
        stage = "provenance"; save()
        identity = provenance.measure(package, cli.parent.parent)
        (dest / "provenance.json").write_bytes(encode(identity))
        stage = "admission"; save()
        if live:
            admitted = validate_admission(admission, identity)
            (dest / "admission-verified.json").write_bytes(encode(admitted))
        else:
            require(admission is None, "fixture admission not allowed")
            test_results = controls(plan, records, pairs)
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
            if live:
                stage = "preflight"; save()
                catalog = preflight()
                (dest / "catalog.json").write_bytes(encode(catalog))
                stage = "credential"; save()
                key = os.environ.get("LEAN_OPENROUTER_NATIVE_TEST_KEY")
                require(isinstance(key, str) and key and "\n" not in key and "\r" not in key, "authorized key unavailable")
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
                                status, response = 200, fixture(s, pair, r, round_index == 1)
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
                            reply = retrieve(r, pair, s["arm"], parsed["args"], cli, homes[s["key"]])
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
    result = {"schema": "hugr-lean/typed-hybrid-matched-execution/2", "mode": mode, "planSHA256": PLAN_SHA,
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


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=("fixture", "live"))
    ap.add_argument("plan", type=pathlib.Path)
    ap.add_argument("dist", type=pathlib.Path)
    ap.add_argument("destination", type=pathlib.Path)
    ap.add_argument("--package", type=pathlib.Path, required=True)
    ap.add_argument("--admission", type=pathlib.Path)
    a = ap.parse_args()
    raise SystemExit(0 if run(a.mode, a.plan, a.dist.absolute() / "cli/index.js",
                             a.destination, a.admission, a.package) else 1)
