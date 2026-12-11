"""Matched research display replay; the direct-table prompt stays unchanged."""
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

archive, prepared, display, out = map(Path, sys.argv[1:])
assert digest(archive.read_bytes()) == "6d3e12acb44d1ea79717833f95caafc7ef65c7eb648cfae610259d161a7828c1"
prep_bytes = (prepared / "views.json").read_bytes()
prep = json.loads(prep_bytes)
assert prep["complete"] is True and type(prep["exactRecoveries"]) is int and prep["exactRecoveries"] == 6
expected = {"a14", "new-2", "holdout-2", "holdout-3", "holdout-4", "holdout-5"}
assert set(prep["records"]) == expected
modules = {"cli/structural-hybrid-docker.js", "cli/structural-bound-docker.js", "raw/index.js",
    "profiles/structural/docker-bound-decode.js", "profiles/structural/docker-operational-read.js",
    "profiles/structural/docker-state-summary.js", "profiles/structural/docker-state-summary-read.js",
    "profiles/structural/docker-bound-admission.js", "profiles/structural/docker-operational-encode.js"}
assert set(prep["installedModuleSHA256"]) == modules
installed = Path(prep["installedDist"])
for name, sha in prep["installedModuleSHA256"].items():
    assert re.fullmatch(r"[a-f0-9]{64}", sha) and digest((installed / name).read_bytes()) == sha
assert prep["tokenizerSHA256"] == "e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff"
assert digest((installed / "cli/structural-tokenizer-assets/tokenizer.cjs").read_bytes()) == prep["tokenizerSHA256"]
manifest = (installed.parent / "package.json").read_bytes()
package = json.loads(manifest)
assert prep["installedPackage"] == {"name": "hugr-lean", "version": package["version"], "manifestSHA256": digest(manifest)}
assert package["name"] == "hugr-lean"
assert set(prep["reportedSource"]) == {"commit", "run", "runAttempt"}
for field, pattern in (("commit", r"[a-f0-9]{40}"), ("run", r"[0-9]+"), ("runAttempt", r"[1-9][0-9]*")):
    value = prep["reportedSource"][field]
    assert value is None or isinstance(value, str) and re.fullmatch(pattern, value)
if "reportedPackageSHA256" in prep:
    assert re.fullmatch(r"[a-f0-9]{64}", prep["reportedPackageSHA256"])
with zipfile.ZipFile(archive) as z:
    raw_plan = z.read("plan/plan.json")
    assert digest(raw_plan) == prep["planSHA256"] == "062eb2906ce387befc42f80f51f91483ad8d012c2ccff967f02e78075c4b46be"
    plan = json.loads(raw_plan)
    assert len(plan["records"]) == 6 and {r["key"] for r in plan["records"]} == expected
    cases = {}
    for record in plan["records"]:
        k = record["key"]
        raw = z.read(f"plan/cases/{k}/native.stdout")
        assert digest(raw) == record["rawHash"]
        assert digest(z.read(f"plan/cases/{k}/compact.stdout")) == record["viewHash"]
        r = prep["records"][k]
        native = (prepared / "cases" / k / "native.stdout").read_bytes()
        compact = (prepared / "cases" / k / "compact.stdout").read_bytes()
        recovered = (prepared / "cases" / k / "recovered.stdout").read_bytes()
        assert native == recovered == raw
        assert digest(native) == r["nativeHash"] == r["recoveredHash"] == digest(recovered)
        assert digest(compact) == r["viewHash"] and compact == r["view"].encode()
        assert type(r["originalTokens"]) is int and r["originalTokens"] == record["nativeTokens"] > 0
        assert type(r["selectedTokens"]) is int and 0 < r["selectedTokens"] * 10 <= r["originalTokens"] * 3
        assert len(compact) < len(native) and r["kind"] in ("strict", "operations", "roster")
        assert r["statePresentation"] == presentation(r["view"])
        assert r["summaryIncluded"] is (r["statePresentation"] != "none")
        assert r["command"] in ("docker ps", "docker ps -a", "docker ps --all")
        assert (r["bindRequests"], r["rawPublications"]) == ((1, 0) if r["kind"] == "strict" else (0, 1))
        cases[k] = {"native": raw.decode(), "compact": r["view"], "recovered": recovered.decode()}
assert prep["summarySnapshots"] == sum(r["summaryIncluded"] for r in prep["records"].values())
assert prep["localNativeTokens"] == sum(r["originalTokens"] for r in prep["records"].values())
assert prep["localCompactTokens"] == sum(r["selectedTokens"] for r in prep["records"].values())
display_bytes = (display / "views.json").read_bytes()
shown = json.loads(display_bytes)
assert shown["sourcePreparedManifestSHA256"] == digest(prep_bytes)
assert shown["tokenizerSHA256"] == prep["tokenizerSHA256"]
assert set(shown["records"]) == expected
for k, r in shown["records"].items():
    source = prep["records"][k]
    view = (display / "cases" / k / "compact.stdout").read_bytes()
    assert view == r["view"].encode() and digest(view) == r["viewHash"]
    assert r["sourceViewHash"] == source["viewHash"]
    assert r["nativeHash"] == source["nativeHash"] and r["kind"] == source["kind"]
    assert r["originalTokens"] == source["originalTokens"]
    assert type(r["selectedTokens"]) is int and 0 < r["selectedTokens"] * 10 <= r["originalTokens"] * 3
    assert len(view) < len(cases[k]["native"].encode())
    assert r["changed"] is (r["viewHash"] != r["sourceViewHash"])
    if source["kind"] != "operations":
        assert not r["changed"] and r["view"] == source["view"]
    else:
        assert r["view"].splitlines()[0] == source["view"].splitlines()[0]
        assert r["view"].splitlines()[-1] == source["view"].splitlines()[-1]
    cases[k]["compact"] = r["view"]
assert shown["localNativeTokens"] == prep["localNativeTokens"]
assert shown["localCompactTokens"] == sum(r["selectedTokens"] for r in shown["records"].values())
pairs = {p["id"]: p for p in plan["pairs"]}
assert len(pairs) == 8 and len(plan["slots"]) == 16
provenance = {k: v for k, v in prep.items() if k != "records"}
provenance["preparedManifestSHA256"] = digest(prep_bytes)
execution = {"commit": os.environ.get("GITHUB_SHA"), "run": os.environ.get("GITHUB_RUN_ID"),
             "runAttempt": os.environ.get("GITHUB_RUN_ATTEMPT")}
out.mkdir(mode=0o700)
(out / "prepared-views.json").write_bytes(prep_bytes)
(out / "display-views.json").write_bytes(display_bytes)
(out / "source.json").write_text(json.dumps({
    "archiveSHA256": digest(archive.read_bytes()), "planSHA256": digest(raw_plan),
    "preparation": provenance, "execution": execution,
    "researchDisplay": {"manifestSHA256": digest(display_bytes), "scope": shown["scope"],
                        "sourcePreparedManifestSHA256": shown["sourcePreparedManifestSHA256"]},
    "initialSlots": 16, "maxCalls": 32, "maxLookupsPerSlot": 1,
    "protocolVariant": "direct-table-or-immediate-row-lookup",
    "observations": "unchanged frozen native; research operations sections; other four qualified views unchanged",
    "displayVariant": "operations-explicit-row-sections",
    "selection": "exact model-provided names only; no oracle or question parsing",
    "retrieval": "prepared installed-function recovery bytes; exact-name selection is research-only, not product CLI filtering",
    "settings": "provider defaults; same lookup option for both arms",
    "comparison": "new campaign; previous runs retained separately"}, indent=2) + "\n")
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

for slot in plan["slots"]:
    p = pairs[slot["pair"]]
    row = {"id": slot["id"], "pair": p["id"], "arm": slot["arm"], "rounds": [],
           "correct": None, "askedForRows": False, "fullOriginal": False}
    ledger.append(row)
    checkpoint()
    try:
        text = cases[slot["key"]][slot["arm"]]
        prompt = p["question"] + (
            '\n\nReturn the final answer as JSON; for an absent name use "missing": null. '
            'Use any printed state counts directly. '
            'If the observation is a complete seven-column Docker table, '
            'answer directly without requesting rows. '
            'If the question asks for complete rows whose fields are missing or encoded, '
            'request only those names immediately with {"read_rows":["exact-name"]}; '
            'do not decode those fields first. Use {"read_rows":[]} only when the entire '
            'original is necessary. One lookup is available; after it, answer the question.'
            '\n\nObservation:\n') + text
        messages = [{"role": "user", "content": prompt}]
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
            "native": nt, "compact": ct, "nativeLookup": a["askedForRows"],
            "compactLookup": b["askedForRows"], "compactFullOriginal": b["fullOriginal"],
            "tokenReductionPercent": 100*(1-ct["total_tokens"]/nt["total_tokens"]) if
            nt and ct and nt["total_tokens"] else None})
complete = len(ledger) == 16 and all(r["correct"] is not None for r in ledger) and failure is None
result = {"model": MODEL, "attempts": attempts, "complete": complete, "failure": failure,
          "correctNative": sum(r["correct"] is True and r["arm"] == "native" for r in ledger),
          "correctCompact": sum(r["correct"] is True and r["arm"] == "compact" for r in ledger),
          "lookups": {arm: sum(r["askedForRows"] for r in ledger if r["arm"] == arm)
                      for arm in ("native", "compact")},
          "fullOriginalLookups": sum(r["fullOriginal"] for r in ledger), "pairs": comparisons,
          "native": totals([r for r in ledger if r["arm"] == "native"]) if complete else None,
          "compact": totals([r for r in ledger if r["arm"] == "compact"]) if complete else None,
          "semanticAcceptance": complete and all(r["correct"] is True for r in ledger),
          "scope": "research display over qualified recovery bytes; new operations syntax is not admitted by the product; exact-name lookup remains research-only",
          "preparation": provenance, "execution": execution,
          "researchDisplayManifestSHA256": digest(display_bytes),
          "localSnapshots": [{"key": k, "kind": r["kind"], "nativeHash": r["nativeHash"],
                              "viewHash": r["viewHash"], "sourceViewHash": r["sourceViewHash"],
                              "recoveredHash": prep["records"][k]["recoveredHash"],
                              "nativeTokens": r["originalTokens"], "compactTokens": r["selectedTokens"],
                              "changed": r["changed"],
                              "reductionPercent": 100*(1-r["selectedTokens"]/r["originalTokens"])}
                             for k, r in shown["records"].items()]}
save("result.json", result)
print(json.dumps(result), flush=True)
raise SystemExit(0 if complete else 1)

