"""Full ten-task research comparison with literal ports and unchanged model protocol."""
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
roster_bytes = (prepared.parent / "research-display/views.json").read_bytes()
assert digest(roster_bytes) == "0a65860a8cadf229f1639a426d9d010f7c564057b13e41137cc44fbb05403cb4"
roster = json.loads(roster_bytes)
previous_bytes = (prepared.parent.parent / "explicit-display/views.json").read_bytes()
assert digest(previous_bytes) == "c7e08935f479012d88b534fb7af1c8648fa6a819401df266eea74a5f08f50d24"
previous = json.loads(previous_bytes)
assert previous["complete"] is True and previous["sourcePreparedManifestSHA256"] == digest(prep_bytes)
assert previous["sourceDisplayManifestSHA256"] == digest(roster_bytes)
display_bytes = (display / "views.json").read_bytes()
shown = json.loads(display_bytes)
assert shown["complete"] is True and shown["sourceInputFilesUnchanged"] is True
assert shown["productAdmission"] is False
assert shown["sourcePreparedManifestSHA256"] == digest(prep_bytes)
assert shown["sourceDisplayManifestSHA256"] == digest(previous_bytes)
input_hashes = shown["sourceInputSHA256"]
assert len(input_hashes) == 92
assert digest(json.dumps(sorted(input_hashes.items()), separators=(",", ":")).encode()) == shown["sourceInputSetSHA256"] == "74a317761d76e1a371da808bc1aaf334f8025aa50807dd3e5a8612e6a30959f1"
for name, sha in input_hashes.items():
    assert digest((prepared.parent.parent / name).read_bytes()) == sha
assert shown["tokenizerSHA256"] == prep["tokenizerSHA256"]
assert shown["installedModuleSHA256"] == prep["installedModuleSHA256"]
assert shown["counters"]["candidates"] == shown["counters"]["researchLiteralVerifiedCandidates"] == 6
assert shown["counters"]["installedReaderRejectedCandidates"] == 6
assert shown["counters"]["installedReaderAcceptedCandidates"] == 0
assert shown["counters"]["reusedRecoveryByteComparisons"] == 6
assert shown["counters"]["newRawPublications"] == shown["counters"]["recoveryFunctionsInvoked"] == shown["counters"]["inferenceCalls"] == 0
assert set(shown["records"]) == set(previous["records"]) == expected
for k, r in shown["records"].items():
    source = prep["records"][k]
    prior = previous["records"][k]
    earlier = roster["records"][k]
    assert earlier["sourceViewHash"] == source["viewHash"] and earlier["sourceKind"] == source["kind"]
    assert prior["sourceViewHash"] == earlier["viewHash"] and prior["sourceKind"] == earlier["kind"]
    view = (display / "cases" / k / "compact.stdout").read_bytes()
    assert view == r["view"].encode() and digest(view) == r["viewHash"]
    assert r["sourceViewHash"] == prior["viewHash"] and r["sourceKind"] == prior["kind"]
    assert r["nativeHash"] == prior["nativeHash"] == source["nativeHash"]
    assert r["reusedRecoveryBytesVerified"] is True
    recovered = (display / "cases" / k / "recovered.stdout").read_bytes()
    assert digest(recovered) == r["recoveredHash"] == source["nativeHash"]
    assert recovered == cases[k]["native"].encode()
    assert (display / "cases" / k / "native.stdout").read_bytes() == recovered
    assert r["originalTokens"] == source["originalTokens"]
    assert r["sourceTokens"] == prior["selectedTokens"]
    assert type(r["selectedTokens"]) is int and 0 < r["selectedTokens"] * 10 <= r["originalTokens"] * 3
    assert len(view) < len(cases[k]["native"].encode())
    assert r["changed"] is (r["viewHash"] != r["sourceViewHash"])
    candidate = r["candidate"]
    candidate_bytes = (display / "candidates" / k / "state-ports.stdout").read_bytes()
    assert candidate_bytes == candidate["view"].encode() and digest(candidate_bytes) == candidate["viewHash"]
    assert candidate["installedReaderAccepted"] is candidate["installedReaderVerified"] is candidate["productAdmission"] is False
    assert candidate["researchLiteralVerification"]["passed"] is True
    assert candidate["selectedForResearch"] is r["changed"] is (k in {"holdout-4", "holdout-5"})
    if r["changed"]:
        assert view == candidate_bytes
        assert r["kind"] == "roster" and re.fullmatch(r"[a-f0-9]{32}", r["rawId"])
        assert r["view"].endswith("[full output: hugr-lean recall " + r["rawId"] + "]\n")
    else:
        assert r["view"] == prior["view"] and r["kind"] == prior["kind"]
    assert r["candidateRawId"] == prior["candidateRawId"] and r["rawId"] == prior["rawId"]
    cases[k]["compact"] = r["view"]
    cases[k]["recovered"] = recovered.decode()
assert shown["localNativeTokens"] == prep["localNativeTokens"]
assert shown["localCompactTokens"] == sum(r["selectedTokens"] for r in shown["records"].values()) == 2230
pairs = {p["id"]: p for p in plan["pairs"]}
assert len(pairs) == 8 and len(plan["slots"]) == 16
original_pair_ids = list(pairs)
slots = list(plan["slots"])

# The renderer never sees these questions. Keep the original 16 slots intact
# and append two predicates that require discovering names from omitted fields.
additional_pairs = []
for k, pid, criterion, predicate in (
    ("holdout-4", "holdout-4-discover-ports", "whose PORTS field is nonempty",
     lambda row: row[5] != ""),
    ("holdout-5", "holdout-5-discover-image-created",
     'whose IMAGE is exactly "alpine:3.22" and STATUS is exactly "Created"',
     lambda row: row[1] == "alpine:3.22" and row[4] == "Created"),
):
    lines = cases[k]["native"].splitlines()
    labels = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"]
    starts = [lines[0].index(label) for label in labels]
    assert starts == sorted(set(starts)) and starts[0] == 0
    records = [[line[start:starts[i + 1] if i < 6 else None].rstrip(" ")
                for i, start in enumerate(starts)] for line in lines[1:]]
    assert len(records) == prep["records"][k].get("rows", shown["records"][k]["rows"])
    assert len({row[6] for row in records}) == len(records)
    assert "lean-absent-never-created" not in {row[6] for row in records}
    question = ("Find every listed container " + criterion + ". Return names, the complete "
                "ordered list of their exact container names in native output order. "
                "Look up the separate name lean-absent-never-created; missing must be null "
                "if it is absent. Return only a JSON object with exactly names, an array of "
                "exact container-name strings, and missing. If no rows match, names must be an empty array.")
    pair = {"id": pid, "key": k, "question": question,
            "truth": {"names": [row[6] for row in records if predicate(row)], "missing": None}}
    assert pid not in pairs
    pairs[pid] = pair
    additional_pairs.append(pair)
    arms = ("native", "compact") if len(additional_pairs) == 1 else ("compact", "native")
    slots.extend({"id": pid + "-" + arm, "pair": pid, "key": k, "arm": arm} for arm in arms)
assert len(pairs) == 10 and len(slots) == 20 and slots[:16] == plan["slots"]
additional_plan = {"scope": "Two added discovery questions on reused native snapshots; original eight pairs unchanged",
                   "sourcePlanSHA256": digest(raw_plan), "pairs": additional_pairs, "slots": slots[16:]}
additional_plan_bytes = (json.dumps(additional_plan, ensure_ascii=False, indent=2) + "\n").encode()
provenance = {k: v for k, v in prep.items() if k != "records"}
provenance["preparedManifestSHA256"] = digest(prep_bytes)
execution = {"commit": os.environ.get("GITHUB_SHA"), "run": os.environ.get("GITHUB_RUN_ID"),
             "runAttempt": os.environ.get("GITHUB_RUN_ATTEMPT")}
out.mkdir(mode=0o700)
(out / "prepared-views.json").write_bytes(prep_bytes)
(out / "display-views.json").write_bytes(display_bytes)
(out / "additional-plan.json").write_bytes(additional_plan_bytes)
(out / "source.json").write_text(json.dumps({
    "archiveSHA256": digest(archive.read_bytes()), "planSHA256": digest(raw_plan),
    "preparation": provenance, "execution": execution,
    "researchDisplay": {"manifestSHA256": digest(display_bytes), "scope": shown["scope"],
                        "sourcePreparedManifestSHA256": shown["sourcePreparedManifestSHA256"],
                        "sourceDisplayManifestSHA256": digest(previous_bytes),
                        "sourceArtifact": 16574453986,
                        "sourceCommit": "45d13c72a8a61bf8dbb50815d72c9d7f12c7c15d",
                        "sourceRun": "48885772557", "generatedInThisExecution": True,
                        "productAdmission": False, "installedReaderRejectedCandidates": 6},
    "initialSlots": len(slots), "originalInitialSlots": 16,
    "additionalPlanSHA256": digest(additional_plan_bytes),
    "maxCalls": 32, "maxLookupsPerSlot": 1,
    "protocolVariant": "direct-table-or-immediate-required-fields",
    "observations": "unchanged frozen native; research-only literal ports on H4/H5; four byte-identical explicit-state selections",
    "displayVariant": "research-literal-ports-selections",
    "selection": "exact model-provided names only; no oracle or question parsing",
    "retrieval": "reused byte-exact recovery evidence retained in artifact 16574453986; exact-name selection is research-only, not product CLI filtering",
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

for slot in slots:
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
            'If any field needed to answer is missing or encoded, request rows immediately '
            'with {"read_rows":["exact-name"]} instead of inferring or decoding it. '
            'Use visible information to narrow the needed names; use {"read_rows":[]} '
            'if every row must be checked. One lookup is available; after it, answer the question.'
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
complete = len(ledger) == len(slots) and all(r["correct"] is not None for r in ledger) and failure is None
groups = {}
for name, ids in (("original-eight", original_pair_ids),
                  ("additional-discovery", [p["id"] for p in additional_pairs])):
    group_rows = [r for r in ledger if r["pair"] in ids]
    group_complete = len(group_rows) == 2 * len(ids) and all(r["correct"] is not None for r in group_rows)
    groups[name] = {"pairIds": ids, "complete": group_complete,
                   "native": totals([r for r in group_rows if r["arm"] == "native"]) if group_complete else None,
                   "compact": totals([r for r in group_rows if r["arm"] == "compact"]) if group_complete else None}
result = {"model": MODEL, "attempts": attempts, "complete": complete, "failure": failure,
          "plannedInitialSlots": len(slots),
          "notDispatchedSlots": [s["id"] for s in slots if not any(r["id"] == s["id"] and r["rounds"] for r in ledger)],
          "correctNative": sum(r["correct"] is True and r["arm"] == "native" for r in ledger),
          "correctCompact": sum(r["correct"] is True and r["arm"] == "compact" for r in ledger),
          "lookups": {arm: sum(r["askedForRows"] for r in ledger if r["arm"] == arm)
                      for arm in ("native", "compact")},
          "fullOriginalLookups": sum(r["fullOriginal"] for r in ledger), "pairs": comparisons,
          "native": totals([r for r in ledger if r["arm"] == "native"]) if complete else None,
          "compact": totals([r for r in ledger if r["arm"] == "compact"]) if complete else None,
          "semanticAcceptance": complete and all(r["correct"] is True for r in ledger),
          "scope": "research-only literal ports grammar rejected by the installed reader; reused exact recovery bytes; no native policy change; exact-name lookup remains research-only",
          "pairGroups": groups, "additionalPlanSHA256": digest(additional_plan_bytes),
          "preparation": provenance, "execution": execution,
          "researchDisplayManifestSHA256": digest(display_bytes),
          "localSnapshots": [{"key": k, "kind": r["kind"], "sourceKind": r["sourceKind"], "nativeHash": r["nativeHash"],
                              "viewHash": r["viewHash"], "sourceViewHash": r["sourceViewHash"],
                              "recoveredHash": r["recoveredHash"],
                              "nativeTokens": r["originalTokens"], "compactTokens": r["selectedTokens"],
                              "changed": r["changed"],
                              "reductionPercent": 100*(1-r["selectedTokens"]/r["originalTokens"])}
                             for k, r in shown["records"].items()]}
save("result.json", result)
print(json.dumps(result), flush=True)
raise SystemExit(0 if complete else 1)

