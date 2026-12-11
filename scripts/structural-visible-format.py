"""Repeated local format study: two visible-field tasks, three arms, four repetitions."""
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

MODEL = "meta/muse-ember-1.1:free"
ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"
ROUTE = {"only": ["meta"], "allow_fallbacks": False,
         "max_price": {"prompt": 0, "completion": 0, "request": 0}}
digest = lambda b: hashlib.sha256(b).hexdigest()

WRAPPER = '\n\nReturn the final answer as JSON; for an absent name use "missing": null. Use any printed state counts directly. If the observation is a complete seven-column Docker table, answer directly without requesting rows. If any field needed to answer is missing or encoded, request rows immediately with {"read_rows":["exact-name"]} instead of inferring or decoding it. Use visible information to narrow the needed names; use {"read_rows":[]} if every row must be checked. One lookup is available; after it, answer the question.\n\nObservation:\n'

def presentation(view):
    first = view.split("\n")[0]
    if first.startswith("State counts: "):
        return "prefix"
    if re.fullmatch(r"docker ps(?: -a| --all)? partial roster \([1-9]\d{0,2} rows, native name order; raw line=position\+1\)", first):
        return "blocks"
    if (re.match(r"^(?:Docker9[RG]|Docker running) \([1-9]\d{0,2} rows; ", first)
        or re.match(r"^(?:CRLF )?Docker scoped \([1-9]\d{0,2} rows, ID order; ", first)
        or re.match(r"^docker ps(?: -a| --all)? partial (?:operations|roster) \([1-9]\d{0,2} rows, raw line=row\+1; ", first)):
        return "header"
    return "none"

def save(name, value):
    path = out / name
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")

def checkpoint():
    save("ledger.json", {"attempts": attempts, "rows": ledger})

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def ask(row, messages):
    global attempts, last
    if attempts >= 32:
        raise RuntimeError("32-request campaign limit reached")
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

def strict_json(text):
    def unique(pairs):
        result = {}
        for name, value in pairs:
            if name in result:
                raise ValueError("duplicate JSON key")
            result[name] = value
        return result
    def invalid(value):
        raise ValueError("invalid JSON constant")
    return json.loads(text, object_pairs_hook=unique, parse_constant=invalid)

def select_rows(native, names):
    """Select only from model-provided names; preserve complete original lines."""
    if not isinstance(names, list) or any(type(n) is not str for n in names):
        raise ValueError("read_rows must be an array of exact names")
    lines = native.splitlines(keepends=True)
    start = lines[0].index("NAMES")
    records = [(line[start:].rstrip("\r\n"), line) for line in lines[1:]]
    if len({name for name, _ in records}) != len(records):
        raise ValueError("duplicate snapshot names")
    wanted = set(names)
    found = [(name, line) for name, line in records if not names or name in wanted]
    absent = [name for name in dict.fromkeys(names) if name not in {n for n, _ in records}]
    selected = lines[0] + "".join(line for _, line in found)
    return {"names": names, "returnedNames": [name for name, _ in found],
            "absentNames": absent, "fullOriginal": not names,
            "text": selected, "sha256": digest(selected.encode())}

def parse_answer(content):
    content = content.strip()
    fence = re.fullmatch(r"\x60\x60\x60(?:json)?\s*(.*?)\s*\x60\x60\x60", content, re.S | re.I)
    try:
        return strict_json(fence.group(1) if fence else content)
    except (ValueError, TypeError):
        return None

def exact(answer, truth):
    return json.dumps(answer, sort_keys=True) == json.dumps(truth, sort_keys=True)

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

assert len(sys.argv) == 5, "Args: observations.zip frozen-source explicit-display new-output"
archive, frozen, explicit, out = (Path(p).resolve() for p in sys.argv[1:])
assert out != frozen and frozen not in out.parents and out != explicit and explicit not in out.parents
archive_hash = digest(archive.read_bytes())
assert archive_hash == "6d3e12acb44d1ea79717833f95caafc7ef65c7eb648cfae610259d161a7828c1"
with zipfile.ZipFile(archive) as z:
    raw_plan = z.read("plan/plan.json")
    assert digest(raw_plan) == "062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be"
    original = json.loads(raw_plan)
    frozen_native = {r["key"]: z.read("plan/cases/" + r["key"] + "/native.stdout") for r in original["records"]}
prep_bytes = (frozen / "prepared-views/views.json").read_bytes()
current_bytes = (frozen / "research-display/views.json").read_bytes()
explicit_bytes = (explicit / "views.json").read_bytes()
assert digest(prep_bytes) == "b146874edaf786ea3c6916efaf694e0b31eb4d2f45ca9aa28fe70d6e1a260481"
assert digest(current_bytes) == "0a65860a8cadf229f1639a426d9d010f7c564057b13e41137cc44fbb05403cb4"
prep, current, shown = map(json.loads, (prep_bytes, current_bytes, explicit_bytes))
assert all(v["complete"] is True for v in (prep, current, shown))
assert shown["sourceDisplayManifestSHA256"] == digest(current_bytes)
assert shown["sourcePreparedManifestSHA256"] == digest(prep_bytes)
assert shown["installedModuleSHA256"] == prep["installedModuleSHA256"]
assert shown["tokenizerSHA256"] == prep["tokenizerSHA256"]
assert shown["counters"]["candidates"] == shown["counters"]["installedReaderAccepted"] == 6
assert shown["counters"]["newRawPublications"] == shown["counters"]["recoveryFunctionsInvoked"] == shown["counters"]["inferenceCalls"] == 0
assert shown["counters"]["eligibleCandidates"] == shown["counters"]["changedSelections"] == 4
assert (current["localNativeTokens"], current["localCompactTokens"], shown["localCompactTokens"]) == (8610, 1618, 1837)
assert digest((frozen / "pack/hugr-lean-0.8.0.tgz").read_bytes()) == prep["reportedPackageSHA256"] == "4339ed7324e764c9711e638fe16d0de723cb38deb77187643faa6c400c5d1201"
input_hashes = {}
for folder in ("pack", "prepared-views", "research-display"):
    for file in sorted((frozen / folder).rglob("*")):
        assert not file.is_symlink()
        if file.is_file():
            input_hashes[file.relative_to(frozen).as_posix()] = digest(file.read_bytes())
assert len(input_hashes) == 67 and input_hashes == shown["sourceInputSHA256"]
expected_views = {
    "a14": "ee371e5656f5335ea01368e8b9ad3916cb4a2b31289fd8e9b9367cac06c32ddf",
    "new-2": "801ef9541650d61b8c738fde26505086e3df46a746d108ce0004df0865c3437c",
    "holdout-2": "dcbf855357c9cae1d273fc6305b326cf18d4c5bf7f777dfbf9b492864a7a299c",
    "holdout-3": "0d1b472c3ba354a68f09ff68c4c08a924854c4d9f2e0515a1dc63c0f50db3ce6",
    "holdout-4": "03fe9dff1fd2ae1c69bc2c0ea5210adc54e80dcbfe5b40c2981fb2feb44e02f7",
    "holdout-5": "2ac13b71b95e8f6e1b5aa4ab4cf919b33328a8b2e7b99c58cc7ddb1bc8a7ff47"}
expected_candidates = {**expected_views,
    "a14": "bfb9270022096013e92ca147cee66768a5168fa8dcd9cd689a948b39c9d21852",
    "new-2": "d0f46a46f2a0bd736891f6891d2dd5e3ea4087dc7889eb3cc66c64d523c1cd53"}
assert set(shown["records"]) == set(current["records"]) == set(frozen_native) == set(expected_views)
cases = {}
for name, r in shown["records"].items():
    source = current["records"][name]
    native = (frozen / "research-display/cases" / name / "native.stdout").read_bytes()
    recovered = (frozen / "research-display/cases" / name / "recovered.stdout").read_bytes()
    old_view = (frozen / "research-display/cases" / name / "compact.stdout").read_bytes()
    new_view = (explicit / "cases" / name / "compact.stdout").read_bytes()
    assert native == recovered == frozen_native[name]
    assert native == (explicit / "cases" / name / "native.stdout").read_bytes() == (explicit / "cases" / name / "recovered.stdout").read_bytes()
    assert digest(native) == r["nativeHash"] == r["recoveredHash"] == source["nativeHash"]
    assert digest(old_view) == r["sourceViewHash"] == source["viewHash"] and old_view == source["view"].encode()
    assert digest(new_view) == r["viewHash"] == expected_views[name] and new_view == r["view"].encode()
    assert r["candidateRawId"] == source["candidateRawId"] and r["reusedRecoveryBytesVerified"] is True
    candidate = (explicit / "candidates" / name / "explicit-state.stdout").read_bytes()
    assert candidate == r["candidate"]["view"].encode() and digest(candidate) == r["candidate"]["viewHash"] == expected_candidates[name]
    assert r["candidate"]["installedReaderAccepted"] is True and r["candidate"]["allStatesExplicit"] is True
    assert candidate.endswith(("[full output: hugr-lean recall " + source["candidateRawId"] + "]\n").encode())
    assert r["currentTokens"] == source["selectedTokens"] and r["originalTokens"] == source["originalTokens"]
    assert type(r["selectedTokens"]) is int and 0 < r["selectedTokens"] * 10 <= r["originalTokens"] * 3
    assert len(new_view) < len(native)
    cases[name] = {"native": native.decode(), "current": old_view.decode(), "explicit": new_view.decode(), "recovered": recovered.decode()}
assert digest(WRAPPER.encode()) == "6475f2ae44062cacaaa720c09483c8b662e6550e2f4c8e86f52673bca86d0c0d"
pair_ids = ("holdout-2-visible", "holdout-3-visible")
pairs = {p["id"]: p for p in original["pairs"] if p["id"] in pair_ids}
assert set(pairs) == set(pair_ids)
for p in pairs.values():
    assert p["mode"] == "visible" and digest(p["question"].encode()) == p["questionHash"]
ARMS = ("native", "current", "explicit")
schedule = (
    (1, "holdout-2", ("native", "current", "explicit")),
    (1, "holdout-3", ("explicit", "current", "native")),
    (2, "holdout-3", ("native", "explicit", "current")),
    (2, "holdout-2", ("current", "explicit", "native")),
    (3, "holdout-2", ("explicit", "native", "current")),
    (3, "holdout-3", ("current", "native", "explicit")),
    (4, "holdout-3", ("current", "native", "explicit")),
    (4, "holdout-2", ("explicit", "current", "native")))
slots, triplet_plan = [], []
for repeat, name, order in schedule:
    pid = name + "-visible"
    triplet_plan.append({"repeat": repeat, "pair": pid, "key": name, "armOrder": list(order)})
    for arm in order:
        content = pairs[pid]["question"] + WRAPPER + cases[name][arm]
        payload = {"model": MODEL, "messages": [{"role": "user", "content": content}], "provider": ROUTE}
        slots.append({"id": "repeat" + str(repeat) + "-" + pid + "-" + arm,
                      "repeat": repeat, "pair": pid, "key": name, "arm": arm,
                      "observationSHA256": digest(cases[name][arm].encode()),
                      "requestSHA256": digest(json.dumps(payload, ensure_ascii=False).encode())})
assert len(slots) == len({s["id"] for s in slots}) == 24 and len(triplet_plan) == 8
study = {"scope": "Local format study on two reused visible-field tasks; not a replacement for the ten-task campaign",
         "sourcePlanSHA256": digest(raw_plan), "pairs": list(pairs.values()), "triplets": triplet_plan,
         "slots": slots, "wrapper": WRAPPER, "wrapperSHA256": digest(WRAPPER.encode()),
         "repetitions": 4, "arms": list(ARMS), "maxCalls": 32, "maxLookupsPerSlot": 1}
study_bytes = (json.dumps(study, ensure_ascii=False, indent=2) + "\n").encode()
execution = {"commit": os.environ.get("GITHUB_SHA"), "run": os.environ.get("GITHUB_RUN_ID"),
             "runAttempt": os.environ.get("GITHUB_RUN_ATTEMPT")}
out.mkdir(mode=0o700)
(out / "plan.json").write_bytes(study_bytes)
(out / "original-plan.json").write_bytes(raw_plan)
(out / "current-views.json").write_bytes(current_bytes)
(out / "explicit-views.json").write_bytes(explicit_bytes)
save("source.json", {"execution": execution, "model": MODEL, "protocolVariant": "direct-table-or-immediate-required-fields",
    "archiveSHA256": archive_hash, "originalPlanSHA256": digest(raw_plan), "studyPlanSHA256": digest(study_bytes),
    "wrapperSHA256": digest(WRAPPER.encode()), "qualifiedSource": prep["reportedSource"],
    "preparedManifestSHA256": digest(prep_bytes), "currentDisplayManifestSHA256": digest(current_bytes),
    "explicitDisplayManifestSHA256": digest(explicit_bytes), "frozenInputSHA256": input_hashes,
    "sourceScopes": {"current": "67 reused package/prepared/roster files, identical across artifacts16561896981 and16569045550",
        "explicit": "One explicit-state candidate per each of six source snapshots, four selected; no new raw IDs; installed reader verification is in its manifest",
        "recovery": "Reused original and recovered bytes; no recovery function is invoked by this driver",
        "inference": "Fresh independent requests for every slot; prior model responses are not loaded"},
    "selection": "Unchanged research-only exact-name lookup; no oracle or question parsing",
    "settings": "Provider defaults; request contains only model, messages and provider",
    "accounting": "Every attempted call counts; reasoning is within completion; unknown usage is explicit",
    "scope": study["scope"], "plannedInitialSlots": 24, "maxCalls": 32, "maxLookupsPerSlot": 1})
key = os.environ["LEAN_OPENROUTER_NATIVE_TEST_KEY"]
assert digest(key.encode()) == "f210970228157b54b4c900a37eda4d305f1c9715e57ece9cbbe850d707171936"
ledger = []
attempts = 0
last = 0.0
failure = None
opener = urllib.request.build_opener(NoRedirect())
checkpoint()
for slot in slots:
    p = pairs[slot["pair"]]
    row = {"id": slot["id"], "repeat": slot["repeat"], "pair": p["id"], "key": slot["key"], "arm": slot["arm"], "rounds": [],
           "correct": None, "askedForRows": False, "fullOriginal": False, "effectiveFullOriginal": False, "returnedRowCount": 0}
    ledger.append(row)
    checkpoint()
    try:
        messages = [{"role": "user", "content": p["question"] + WRAPPER + cases[slot["key"]][slot["arm"]]}]
        answer = ask(row, messages)
        request = parse_answer(answer)
        if isinstance(request, dict) and set(request) == {"read_rows"}:
            try:
                selected = select_rows(cases[slot["key"]]["recovered"], request["read_rows"])
            except ValueError as e:
                row["lookupError"] = str(e)
            else:
                row["askedForRows"] = True
                row["fullOriginal"] = selected["fullOriginal"]
                row["requestedNames"] = selected["names"]
                row["effectiveFullOriginal"] = selected["text"] == cases[slot["key"]]["recovered"]
                row["returnedRowCount"] = len(selected["returnedNames"])
                save(row["id"] + ".lookup.json", selected)
                label = "Full original observation" if selected["fullOriginal"] else (
                    "Requested rows from the same snapshot. Other containers are not shown; "
                    "retain whole-snapshot counts from the first observation")
                answer = ask(row, messages + [
                    {"role": "assistant", "content": answer},
                    {"role": "user", "content": label + ":\n" + selected["text"] +
                        "\nRequested names confirmed absent from the entire snapshot: " +
                        json.dumps(selected["absentNames"]) +
                        "\nAnswer the original question in JSON."}])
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

def summarize(rows, planned):
    known, unknown = [], []
    for row in rows:
        for rd in row["rounds"]:
            if totals([{"rounds": [rd]}]) is None:
                unknown.append(rd["attempt"])
            else:
                known.append({"rounds": [rd]})
    return {"plannedSlots": planned, "startedSlots": sum(bool(r["rounds"]) for r in rows),
        "complete": len(rows) == planned and all(r["correct"] is not None for r in rows),
        "correct": sum(r["correct"] is True for r in rows), "incorrect": sum(r["correct"] is False for r in rows),
        "calls": sum(len(r["rounds"]) for r in rows), "usage": totals(rows),
        "knownUsage": totals(known), "unknownUsageAttempts": unknown,
        "lookups": sum(r["askedForRows"] for r in rows),
        "lookupContinuationsDispatched": sum(len(r["rounds"]) > 1 for r in rows),
        "fullOriginalLookups": sum(r["fullOriginal"] for r in rows),
        "effectiveFullOriginalLookups": sum(r["effectiveFullOriginal"] for r in rows),
        "effectiveFullOriginalsDelivered": sum(r["effectiveFullOriginal"] and len(r["rounds"]) > 1 for r in rows),
        "returnedRowsPrepared": sum(r["returnedRowCount"] for r in rows)}

slot_results = []
for slot in slots:
    row = next((r for r in ledger if r["id"] == slot["id"]), None)
    slot_results.append({**slot, "status": "COMPLETE" if row and row["correct"] is not None else
        "INCOMPLETE" if row and row["rounds"] else "NOT_DISPATCHED", "correct": row["correct"] if row else None,
        "evidence": row, "usage": totals([row]) if row else None})
triplets = []
for t in triplet_plan:
    rows = [r for r in ledger if r["repeat"] == t["repeat"] and r["pair"] == t["pair"]]
    arms = {arm: summarize([r for r in rows if r["arm"] == arm], 1) for arm in ARMS}
    comparisons = {}
    for reference in ("native", "current"):
        a, b = arms[reference], arms["explicit"]
        comparable = a["complete"] and b["complete"] and a["usage"] is not None and b["usage"] is not None
        n, c = (a["usage"]["total_tokens"], b["usage"]["total_tokens"]) if comparable else (None, None)
        comparisons["explicitVs" + reference.title()] = {"bothCorrect": a["correct"] == b["correct"] == 1,
            "tokenDelta": c - n if comparable else None,
            "tokenReductionPercent": 100 * (1 - c / n) if comparable and n else None}
    triplets.append({**t, "complete": all(v["complete"] for v in arms.values()), "arms": arms, "comparisons": comparisons})
complete = len(ledger) == len(slots) and all(r["correct"] is not None for r in ledger) and failure is None
result = {"model": MODEL, "execution": execution, "scope": study["scope"], "attempts": attempts,
    "complete": complete, "failure": failure, "plannedInitialSlots": len(slots),
    "notDispatchedSlots": [s["id"] for s in slot_results if s["status"] == "NOT_DISPATCHED"],
    "semanticAcceptance": complete and all(r["correct"] is True for r in ledger),
    "studyPlanSHA256": digest(study_bytes), "wrapperSHA256": digest(WRAPPER.encode()),
    "currentDisplayManifestSHA256": digest(current_bytes), "explicitDisplayManifestSHA256": digest(explicit_bytes),
    "slots": slot_results, "triplets": triplets,
    "byCase": {pid: {arm: summarize([r for r in ledger if r["pair"] == pid and r["arm"] == arm], 4)
                     for arm in ARMS} for pid in pair_ids},
    "byArm": {arm: summarize([r for r in ledger if r["arm"] == arm], 8) for arm in ARMS},
    "allUsage": summarize(ledger, 24),
    "nativeRedundantLookups": [r["id"] for r in ledger if r["arm"] == "native" and r["askedForRows"]],
    "reasoningAccounting": "Reasoning is included in completion; never added to total again"}
save("result.json", result)
print(json.dumps(result), flush=True)
raise SystemExit(0 if complete else 1)
