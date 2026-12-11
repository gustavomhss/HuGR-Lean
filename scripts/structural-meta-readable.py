"""Readable full-row comparison on the same V39 snapshots, plain prompts only."""
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.request
import zipfile
import structural_readable_view as readable

MODEL = "meta/muse-ember-1.1:free"
ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"
ROUTE = {"only": ["meta"], "allow_fallbacks": False,
         "max_price": {"prompt": 0, "completion": 0, "request": 0}}
digest = lambda b: hashlib.sha256(b).hexdigest()
archive, out, prepared = map(Path, sys.argv[1:])
assert digest(archive.read_bytes()) == "6d3e12acb44d1ea79717833f95caafc7ef65c7eb648cfae610259d161a7828c1"
with zipfile.ZipFile(archive) as z:
    raw_plan = z.read("plan/plan.json")
    assert digest(raw_plan) == "062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be"
    plan = json.loads(raw_plan)
    cases = {}
    for record in plan["records"]:
        k = record["key"]
        raw = z.read(f"plan/cases/{k}/native.stdout")
        compact = z.read(f"plan/cases/{k}/compact.stdout")
        assert digest(raw) == record["rawHash"] and digest(compact) == record["viewHash"]
        cases[k] = {"native": raw.decode(), "compact": compact.decode()}
prep = json.loads(prepared.read_text())
assert prep["exactRecoveries"] == len(cases) == 6
for k, c in cases.items():
    r = prep["records"][k]
    assert readable.decode(r["view"], r["widths"]) == c["native"].encode()
    # The same generic summary is supplied in both arms.
    c["native"] = r["summary"] + c["native"]
    c["compact"] = r["summary"] + r["view"]
pairs = {p["id"]: p for p in plan["pairs"]}
assert len(pairs) == 8 and len(plan["slots"]) == 16
out.mkdir(mode=0o700)
(out / "readable-views.json").write_bytes(prepared.read_bytes())
key = os.environ["LEAN_OPENROUTER_NATIVE_TEST_KEY"]
assert digest(key.encode()) == "f210970228157b54b4c900a37eda4d305f1c9715e57ece9cbbe850d707171936"
ledger = []
attempts = 0
last = 0.0
failure = None

def save(name, value):
    path = out / name
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")

def checkpoint():
    save("ledger.json", {"attempts": attempts, "rows": ledger})

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

opener = urllib.request.build_opener(NoRedirect())

def ask(row, messages):
    global attempts, last
    assert attempts < 24
    payload = {"model": MODEL, "messages": messages, "provider": ROUTE}
    data = json.dumps(payload, ensure_ascii=False).encode()
    assert key.encode() not in data
    time.sleep(max(0, 3.2 - (time.monotonic() - last)))
    attempts += 1
    last = time.monotonic()
    stem = row["id"] + "-round" + str(len(row["rounds"]))
    (out / (stem + ".request.json")).write_bytes(data)
    rd = {"attempt": attempts, "status": "DISPATCHED", "usage": None}
    row["rounds"].append(rd)
    checkpoint()
    req = urllib.request.Request(ENDPOINT, data=data,
        headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    try:
        with opener.open(req, timeout=90) as response:
            status, raw = response.status, response.read(2097153)
    except urllib.error.HTTPError as e:
        status, raw = e.code, e.read(2097153)
    assert len(raw) <= 2097152 and key.encode() not in raw
    (out / (stem + ".response.json")).write_bytes(raw)
    rd["httpStatus"] = status
    rd["status"] = "RECEIVED"
    body = json.loads(raw)
    if status != 200 or body.get("error"):
        rd["status"] = "HTTP_ERROR"
        checkpoint()
        raise RuntimeError("provider HTTP error " + str(status))
    if body.get("provider") != "Meta" or body.get("model") != MODEL:
        rd["status"] = "WRONG_ROUTE"
        checkpoint()
        raise RuntimeError("unexpected provider/model")
    usage = body.get("usage")
    rd["usage"] = usage
    if isinstance(usage, dict) and isinstance(usage.get("cost"), (int, float)) and usage["cost"] != 0:
        checkpoint()
        raise RuntimeError("nonzero reported cost")
    content = body["choices"][0]["message"].get("content")
    rd["status"] = "COMPLETE"
    checkpoint()
    return content if isinstance(content, str) else ""

def parse_answer(content):
    content = content.strip()
    fence = re.fullmatch(r"\x60\x60\x60(?:json)?\s*(.*?)\s*\x60\x60\x60", content, re.S | re.I)
    try:
        return json.loads(fence.group(1) if fence else content)
    except (ValueError, TypeError):
        return None

def exact(answer, truth):
    return json.dumps(answer, sort_keys=True) == json.dumps(truth, sort_keys=True)

for slot in plan["slots"]:
    p = pairs[slot["pair"]]
    row = {"id": slot["id"], "pair": p["id"], "arm": slot["arm"], "rounds": [],
           "correct": None, "askedForOriginal": False}
    ledger.append(row)
    checkpoint()
    try:
        text = cases[slot["key"]][slot["arm"]]
        prompt = p["question"] + "\n\nReturn JSON. If the observation lacks necessary information, reply NEED_ORIGINAL.\n\nObservation:\n" + text
        messages = [{"role": "user", "content": prompt}]
        answer = ask(row, messages)
        if answer.strip() == "NEED_ORIGINAL" and slot["arm"] == "compact":
            row["askedForOriginal"] = True
            answer = ask(row, messages + [
                {"role": "assistant", "content": answer},
                {"role": "user", "content": "Here is the full original observation. Answer the question in JSON:\n" + cases[slot["key"]]["native"]}])
        row["correct"] = exact(parse_answer(answer), p["truth"])
        checkpoint()
        print(json.dumps({"slot": row["id"], "correct": row["correct"],
                          "rounds": len(row["rounds"]), "attempts": attempts}), flush=True)
    except Exception as e:
        failure = {"slot": row["id"], "type": type(e).__name__}
        if isinstance(e, RuntimeError):
            failure["reason"] = str(e)
        checkpoint()
        break

def totals(rows):
    rounds = [rd for row in rows for rd in row["rounds"]]
    fields = ("prompt_tokens", "completion_tokens", "total_tokens")
    if not rounds or not all(rd["status"] == "COMPLETE" and isinstance(rd["usage"], dict)
        and all(type(rd["usage"].get(k)) is int and rd["usage"][k] >= 0 for k in fields)
        and rd["usage"]["total_tokens"] == rd["usage"]["prompt_tokens"] + rd["usage"]["completion_tokens"]
        for rd in rounds):
        return None
    result = {k: sum(rd["usage"][k] for rd in rounds) for k in fields}
    reasoning = [rd["usage"].get("completion_tokens_details", {}) or {} for rd in rounds]
    result["reasoning_tokens_reported"] = sum(x.get("reasoning_tokens") or 0 for x in reasoning) if all(
        type(x.get("reasoning_tokens")) is int for x in reasoning) else None
    result["cost"] = sum(rd["usage"]["cost"] for rd in rounds) if all(
        isinstance(rd["usage"].get("cost"), (int, float)) for rd in rounds) else None
    return result

comparisons = []
for pid in pairs:
    rows = [r for r in ledger if r["pair"] == pid]
    a = next((r for r in rows if r["arm"] == "native"), None)
    b = next((r for r in rows if r["arm"] == "compact"), None)
    if a and b and a["correct"] is not None and b["correct"] is not None:
        nt, ct = totals([a]), totals([b])
        comparisons.append({"pair": pid, "nativeCorrect": a["correct"], "compactCorrect": b["correct"],
            "native": nt, "compact": ct, "askedForOriginal": b["askedForOriginal"],
            "tokenReductionPercent": 100*(1-ct["total_tokens"]/nt["total_tokens"]) if
            nt and ct and nt["total_tokens"] else None})
complete = len(ledger) == 16 and all(r["correct"] is not None for r in ledger) and failure is None
result = {"model": MODEL, "attempts": attempts, "complete": complete, "failure": failure,
          "correctNative": sum(r["correct"] is True and r["arm"] == "native" for r in ledger),
          "correctCompact": sum(r["correct"] is True and r["arm"] == "compact" for r in ledger),
          "recoveries": sum(r["askedForOriginal"] for r in ledger), "pairs": comparisons,
          "native": totals([r for r in ledger if r["arm"] == "native"]) if complete else None,
          "compact": totals([r for r in ledger if r["arm"] == "compact"]) if complete else None,
          "semanticAcceptance": complete and all(r["correct"] is True for r in ledger),
          "scope": "readable full-row diagnostic, same generic summary both arms; original text supplied only on request; not production qualification",
          "localUniqueSnapshots": {"native": prep["localNativeTokens"], "readable": prep["localReadableTokens"],
                                   "exact": prep["exactRecoveries"]}}
save("result.json", result)
print(json.dumps(result), flush=True)
raise SystemExit(0 if complete else 1)
