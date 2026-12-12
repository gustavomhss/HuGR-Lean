"""Three fresh presentations on fixed operational tasks; free answers, no factual auto-grading."""
from collections import deque
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.request

MODEL = "meta/muse-ember-1.1:free"
ARMS = ("native", "current", "readable")
MAX_CALLS = 48
ARM_ORDERS = (("native", "current", "readable"), ("current", "readable", "native"),
              ("readable", "native", "current"), ("native", "readable", "current"),
              ("readable", "current", "native"), ("current", "native", "readable"),
              ("native", "current", "readable"), ("current", "readable", "native"),
              ("readable", "native", "current"))
ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"
ROUTE = {"only": ["meta"], "allow_fallbacks": False,
         "max_price": {"prompt": 0, "completion": 0, "request": 0}}
digest = lambda b: hashlib.sha256(b).hexdigest()

TASKS = json.loads(r'''[
    {"id": "job-exit-diagnosis", "snapshot": "a14", "scope": "local", "question": "For a failed-job investigation, what exit code and configured command does this snapshot show for lean-scale-22867-1796783607066844484-job-4?", "requiredNativeFields": ["NAMES", "STATUS", "COMMAND"], "targetNames": ["lean-scale-22867-1796783607066844484-job-4"], "expectedAnswer": {"exit_code": 4, "command": "sh -c 'exit 4'"}},
    {"id": "published-api-cache-endpoints", "snapshot": "new-2", "scope": "local", "question": "For api and cache, which host address and port are mapped to container port 8080/tcp in this snapshot?", "requiredNativeFields": ["NAMES", "PORTS"], "targetNames": ["api", "cache"], "expectedAnswer": {"api": "127.0.0.1:32769", "cache": "127.0.0.1:32770"}},
    {"id": "queue-db-triage", "snapshot": "holdout-2", "scope": "local", "question": "For triage, report the current operational condition of db and queue, including any pause or health annotation; elapsed time is not needed.", "requiredNativeFields": ["NAMES", "STATUS"], "targetNames": ["db", "queue"], "expectedAnswer": {"db": "Up (unhealthy)", "queue": "Up (Paused)"}},
    {"id": "task-launch-check", "snapshot": "holdout-3", "scope": "local", "question": "Before starting task-17, check its current operational state, configured image and configured command.", "requiredNativeFields": ["NAMES", "STATUS", "IMAGE", "COMMAND"], "targetNames": ["task-17"], "expectedAnswer": {"state": "Created", "image": "alpine:3.22", "command": "sleep 660"}},
    {"id": "api-runtime-comparison", "snapshot": "holdout-4", "scope": "local", "question": "Compare api-blue with api-west for incident triage: report whether each is Up or Exited, and the exit code for any exited container.", "requiredNativeFields": ["NAMES", "STATUS"], "targetNames": ["api-blue", "api-west"], "expectedAnswer": {"api-blue": {"state": "Exited", "exit_code": 3}, "api-west": {"state": "Up", "exit_code": null}}},
    {"id": "service-configuration-check", "snapshot": "holdout-5", "scope": "local", "question": "To check the configuration of service-40, which image and command are shown for it?", "requiredNativeFields": ["NAMES", "IMAGE", "COMMAND"], "targetNames": ["service-40"], "expectedAnswer": {"image": "busybox:1.37.0", "command": "sleep 630"}},
    {"id": "launch-recency-comparison", "snapshot": "holdout-5", "scope": "local", "question": "Which was created more recently, service-24 or service-25? Give the creation age in seconds shown for each; use creation age, not uptime.", "requiredNativeFields": ["NAMES", "CREATED"], "targetNames": ["service-24", "service-25"], "expectedAnswer": {"more_recently_created": "service-25", "created_seconds_ago": {"service-24": 10, "service-25": 9}}},
    {"id": "batch-outcome-summary", "snapshot": "a14", "scope": "global", "question": "Summarize this job batch for follow-up: how many containers exited successfully with code 0, how many exited with a nonzero code, and how many are still Created?", "requiredNativeFields": ["NAMES", "STATUS"], "targetNames": [], "expectedAnswer": {"exited_successfully": 2, "exited_nonzero": 6, "created": 8}},
    {"id": "running-image-inventory", "snapshot": "holdout-4", "scope": "global", "question": "For the image inventory of currently running containers, count how many use each image tag. Include only rows whose STATUS is Up; exclude Created and Exited.", "requiredNativeFields": ["NAMES", "STATUS", "IMAGE"], "targetNames": [], "expectedAnswer": {"busybox:1.37.0": 18, "alpine:3.22": 17}}
]''')
PROPOSAL_SHA256 = "7556890e4d8f05af5103adba746322e1eecab625eb8312630e40ade788cc6515"
GRADING_RUBRIC_SHA256 = "6ff8b372581d9ecc5014d9c37828730be356ac47c8c6473b2d8adb049a65932b"
INPUT_SET_SHA256 = 'cb06156ca71e78deef761775ed0216256cbd6ccd72ac325a0f9714318316e2e2'
READABLE_MANIFEST_SHA256 = "8a2f58378f05b56a40943b4c2f4f841147674ecbc9234ef5ae560222db6971ed"
RETAINED_RAW = {
    "a14": ("6f46d6f6d84672c40dc763bc14efdcf3", "f5485d060c315a5ef01bc4799241908ab2ac78954e120ccdd9017ec17d5ed4b6"),
    "holdout-5": ("d666a47048f5b324ab778f1ad56637d7", "c74855b887f419e84cf78109ad94bc96eb6e656008e9f07540adfd5efdb96275"),
}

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
    if attempts >= MAX_CALLS:
        raise RuntimeError(str(MAX_CALLS) + "-request campaign limit reached")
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
    usage = body.get("usage")
    rd["usage"] = usage
    if status != 200 or body.get("error"):
        rd["status"] = "HTTP_ERROR"
        checkpoint()
        raise RuntimeError("provider HTTP error " + str(status))
    if body.get("provider") != "Meta" or body.get("model") != MODEL:
        rd["status"] = "WRONG_ROUTE"
        checkpoint()
        raise RuntimeError("unexpected provider/model")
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

def parse_answer(content):
    content = content.strip()
    fence = re.fullmatch(r"\x60\x60\x60(?:json)?\s*(.*?)\s*\x60\x60\x60", content, re.S | re.I)
    try:
        return strict_json(fence.group(1) if fence else content)
    except (ValueError, TypeError):
        return None

def totals(rows):
    rounds = [rd for row in rows for rd in row["rounds"]]
    fields = ("prompt_tokens", "completion_tokens", "total_tokens")
    if not rounds or not all(rd["status"] == "COMPLETE" and isinstance(rd["usage"], dict)
        and all(type(rd["usage"].get(k)) is int and rd["usage"][k] >= 0 for k in fields)
        and rd["usage"]["total_tokens"] == rd["usage"]["prompt_tokens"] + rd["usage"]["completion_tokens"]
        for rd in rounds):
        return None
    result = {k: sum(rd["usage"][k] for rd in rounds) for k in fields}
    reasoning = [value if isinstance(value, dict) else {} for value in
                 (rd["usage"].get("completion_tokens_details") for rd in rounds)]
    result["reasoning_tokens_reported"] = sum(x.get("reasoning_tokens") or 0 for x in reasoning) if all(
        type(x.get("reasoning_tokens")) is int for x in reasoning) else None
    result["cost"] = sum(rd["usage"]["cost"] for rd in rounds) if all(
        isinstance(rd["usage"].get("cost"), (int, float)) for rd in rounds) else None
    return result

def prompt(question, view):
    return ('Using this captured Docker snapshot, answer the following task.\n\n' + question +
            '\n\nIf you need the complete original snapshot, reply with {"read_original":true}.' +
            '\n\nObservation:\n' + view)

def input_hashes():
    result = {}
    for label, folder in (("pack", prepared.parent / "pack"), ("prepared-views", prepared)):
        assert folder.is_dir() and not folder.is_symlink()
        for file in sorted(folder.rglob("*")):
            assert not file.is_symlink()
            if file.is_file():
                result[label + "/" + file.relative_to(folder).as_posix()] = digest(file.read_bytes())
    return result

def collect():
    queue = deque(ledger)
    failure = None
    while queue and attempts < MAX_CALLS:
        row = queue.popleft()
        try:
            row["status"] = "ACTIVE"
            answer = ask(row, messages[row["id"]])
            request = parse_answer(answer)
            if isinstance(request, dict) and set(request) == {"read_original"} and request["read_original"] is True:
                original = cases[row["snapshot"]]["recovered"]
                reply = "Complete original snapshot:\n" + original
                index = len(row["lookups"])
                receipt = {"index": index, "requestRound": len(row["rounds"]) - 1,
                           "requestAttempt": row["rounds"][-1]["attempt"],
                           "snapshot": row["snapshot"], "originalSHA256": digest(original.encode()),
                           "text": original, "replySHA256": digest(reply.encode())}
                save(row["id"] + "-lookup" + str(index) + ".json", receipt)
                row["lookups"].append({k: v for k, v in receipt.items() if k != "text"})
                messages[row["id"]].extend([{"role": "assistant", "content": answer},
                                             {"role": "user", "content": reply}])
                row["status"] = "PENDING_ORIGINAL_CONTINUATION"
                queue.append(row)
            else:
                row["finalAnswer"] = answer
                row["finalAnswerSHA256"] = digest(answer.encode())
                (out / (row["id"] + ".answer.txt")).write_bytes(answer.encode())
                row["status"] = "FINAL" if answer.strip() else "EMPTY_FINAL"
            checkpoint()
            print(json.dumps({"slot": row["id"], "status": row["status"],
                              "rounds": len(row["rounds"]), "attempts": attempts}), flush=True)
        except Exception as error:
            row["status"] = "ERROR"
            failure = {"slot": row["id"], "type": type(error).__name__}
            if isinstance(error, RuntimeError):
                failure["reason"] = str(error)
            checkpoint()
            break
    return failure, [row["id"] for row in queue]

def usage(rows):
    rounds = [rd for row in rows for rd in row["rounds"]]
    fields = ("prompt_tokens", "completion_tokens", "total_tokens")
    known = [rd for rd in rounds if isinstance(rd.get("usage"), dict)
             and all(type(rd["usage"].get(k)) is int and rd["usage"][k] >= 0 for k in fields)
             and rd["usage"]["total_tokens"] == rd["usage"]["prompt_tokens"] + rd["usage"]["completion_tokens"]]
    # Reuse the prior sums; a known received/error usage is still an actual cost.
    known_total = totals([{"rounds": [{**rd, "status": "COMPLETE"} for rd in known]}])
    return {"calls": len(rounds), "knownUsageCalls": len(known),
            "unknownUsageAttempts": [rd["attempt"] for rd in rounds if rd not in known],
            "knownUsage": known_total, "usage": known_total if len(known) == len(rounds) else None,
            "tokenUsageCompleteForRecordedCalls": len(known) == len(rounds)}

def group(rows):
    return {"slots": len(rows), "finalAnswers": sum(row["status"] == "FINAL" for row in rows),
            "protocolComplete": bool(rows) and all(row["status"] == "FINAL" for row in rows),
            "requestedOriginal": sum(len(row["lookups"]) for row in rows),
            "originalContinuationCalls": sum(max(0, len(row["rounds"]) - 1) for row in rows),
            **usage(rows)}

assert len(sys.argv) == 4, "Usage: structural-meta-state-counts.py prepared-dir readable-dir new-out-dir"
prepared, readable, out = (Path(value).resolve() for value in sys.argv[1:])
assert not out.exists()
for protected in (prepared, prepared.parent / "pack", readable):
    assert out != protected and protected not in out.parents
source_hashes = input_hashes()
assert len(source_hashes) == 28
assert sum(name.startswith("pack/") for name in source_hashes) == 3
assert sum(name.startswith("prepared-views/") for name in source_hashes) == 25
assert digest(json.dumps(sorted(source_hashes.items()), separators=(",", ":")).encode()) == INPUT_SET_SHA256
prep_bytes = (prepared / "views.json").read_bytes()
assert digest(prep_bytes) == "b146874edaf786ea3c6916efaf694e0b31eb4d2f45ca9aa28fe70d6e1a260481"
prep = json.loads(prep_bytes)
assert prep["complete"] is True and prep["exactRecoveries"] == 6
assert prep["reportedSource"] == {"commit": "8b477d76130a5133f2d2ac4048c51c448c237747", "run": "48834849118", "runAttempt": "1"}
assert prep["reportedPackageSHA256"] == source_hashes["pack/hugr-lean-0.8.0.tgz"] == "4339ed7324e764c9711e638fe16d0de723cb38deb77187643faa6c400c5d1201"
installed = Path(prep["installedDist"])
assert out != installed and installed not in out.parents
modules = {"cli/structural-hybrid-docker.js", "cli/structural-bound-docker.js", "raw/index.js",
    "profiles/structural/docker-bound-decode.js", "profiles/structural/docker-operational-read.js",
    "profiles/structural/docker-state-summary.js", "profiles/structural/docker-state-summary-read.js",
    "profiles/structural/docker-bound-admission.js", "profiles/structural/docker-operational-encode.js"}
assert set(prep["installedModuleSHA256"]) == modules
for name, sha in prep["installedModuleSHA256"].items():
    assert digest((installed / name).read_bytes()) == sha
assert prep["tokenizerSHA256"] == "e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff"
assert digest((installed / "cli/structural-tokenizer-assets/tokenizer.cjs").read_bytes()) == prep["tokenizerSHA256"]
package_bytes = (installed.parent / "package.json").read_bytes()
package = json.loads(package_bytes)
assert prep["installedPackage"] == {"name": package["name"], "version": package["version"], "manifestSHA256": digest(package_bytes)}
assert package["name"] == "hugr-lean" and package["version"] == "0.8.0"
cases = {}
for snapshot, record in prep["records"].items():
    directory = prepared / "cases" / snapshot
    native, compact, recovered = [(directory / name).read_bytes() for name in ("native.stdout", "compact.stdout", "recovered.stdout")]
    assert native == recovered and digest(native) == record["nativeHash"] == record["recoveredHash"]
    assert compact == record["view"].encode() and digest(compact) == record["viewHash"]
    assert record["selectedTokens"] * 10 <= record["originalTokens"] * 3 and len(compact) < len(native)
    cases[snapshot] = {"native": native.decode(), "current": compact.decode(), "recovered": recovered.decode()}
assert sum(record["originalTokens"] for record in prep["records"].values()) == 8610
assert sum(record["selectedTokens"] for record in prep["records"].values()) == 2263
retained_raw_hashes = {}
for snapshot, (raw_id, expected_hash) in RETAINED_RAW.items():
    name = "research-display/stores/" + snapshot + "/raw/" + raw_id + ".json"
    raw_bytes = (prepared.parent / name).read_bytes()
    assert digest(raw_bytes) == expected_hash
    raw = json.loads(raw_bytes)
    assert raw["format"] == "hugr-lean/raw/2" and raw["id"] == raw_id and raw["text"] == cases[snapshot]["native"]
    retained_raw_hashes[name] = expected_hash
assert len(TASKS) == len({task["id"] for task in TASKS}) == 9
assert {task["snapshot"] for task in TASKS} == set(cases) and len(cases) == 6
assert [task["scope"] for task in TASKS].count("local") == 7 and [task["scope"] for task in TASKS].count("global") == 2
readable_bytes = (readable / "views.json").read_bytes()
assert isinstance(READABLE_MANIFEST_SHA256, str) and re.fullmatch("[a-f0-9]{64}", READABLE_MANIFEST_SHA256), "readable manifest is not frozen"
assert digest(readable_bytes) == READABLE_MANIFEST_SHA256
readable_prep = json.loads(readable_bytes)
assert readable_prep["complete"] is True and set(readable_prep["records"]) == set(cases)
for filename, field in (("structural-readable-display.mjs", "preparerSHA256"), ("structural-readable-read.mjs", "independentReaderSHA256")):
    assert digest((Path(__file__).parent / filename).read_bytes()) == readable_prep[field]
readable_hashes = {"views.json": digest(readable_bytes)}
for snapshot, record in readable_prep["records"].items():
    directory = readable / "cases" / snapshot
    for name, expected in (("native.stdout", cases[snapshot]["native"]), ("recovered.stdout", cases[snapshot]["recovered"]), ("compact.stdout", record["view"])):
        value = (directory / name).read_bytes()
        assert value == expected.encode()
        readable_hashes["cases/" + snapshot + "/" + name] = digest(value)
    assert record["nativeHash"] == record["recoveredHash"] == prep["records"][snapshot]["nativeHash"]
    assert record["viewHash"] == readable_hashes["cases/" + snapshot + "/compact.stdout"]
    assert record["originalTokens"] == prep["records"][snapshot]["originalTokens"]
    assert record["selectedTokens"] * 10 <= record["originalTokens"] * 3
    assert len(record["view"].encode()) < len(cases[snapshot]["native"].encode())
    assert record["candidate"]["independentReaderVerified"] is True and record["productAdmission"] is False
    assert set(record["fieldAvailability"]) == {"NAMES", "IMAGE", "COMMAND", "CREATED", "STATUS_state", "STATUS_elapsed", "PORTS", "CONTAINER_ID"}
    assert set(record["fieldAvailability"].values()) <= {"literal", "encoded", "missing"}
    cases[snapshot]["readable"] = record["view"]
changed_snapshots = sorted(snapshot for snapshot, views in cases.items() if views["readable"] != views["current"])
changed_tasks = [task["id"] for task in TASKS if task["snapshot"] in changed_snapshots]
unchanged_tasks = [task["id"] for task in TASKS if task["snapshot"] not in changed_snapshots]
assert len(ARM_ORDERS) == len(TASKS) and all(set(order) == set(ARMS) for order in ARM_ORDERS)
assert all(sum(order[position] == arm for order in ARM_ORDERS) == 3 for arm in ARMS for position in range(3))
slots, messages = [], {}
for number, task in enumerate(TASKS):
    for arm in ARM_ORDERS[number]:
        sid = task["id"] + "-" + arm
        message = [{"role": "user", "content": prompt(task["question"], cases[task["snapshot"]][arm])}]
        request = {"model": MODEL, "messages": message, "provider": ROUTE}
        slots.append({"id": sid, "task": task["id"], "snapshot": task["snapshot"], "scope": task["scope"], "arm": arm,
                      "presentationChanged": task["snapshot"] in changed_snapshots,
                      "initialRequestSHA256": digest(json.dumps(request, ensure_ascii=False).encode())})
        messages[sid] = message
plan = {"scope": "Nine operational tasks with fresh native/current/readable presentations and free final answers",
        "sourceProposalSHA256": PROPOSAL_SHA256, "gradingRubricSHA256": GRADING_RUBRIC_SHA256,
        "tasks": TASKS, "slots": slots, "initialSlots": len(slots), "maxCalls": MAX_CALLS, "armOrders": ARM_ORDERS,
        "comparisons": ["readable versus current presentation policy", "readable versus native total usage"],
        "changedSnapshots": changed_snapshots, "changedTaskIds": changed_tasks, "unchangedTaskIds": unchanged_tasks,
        "scheduler": "round-robin; all initial slots precede continuations; each original request rejoins the queue",
        "perSlotLookupLimit": None, "originalRequest": {"read_original": True},
        "originalReplyPrefix": "Complete original snapshot:\n", "finalAnswerFormat": "free text; factual review is separate",
        "promptTemplate": prompt("{question}", "{view}"), "model": MODEL, "provider": ROUTE,
        "sourceInputSetSHA256": INPUT_SET_SHA256, "preparedManifestSHA256": digest(prep_bytes),
        "readableManifestSHA256": READABLE_MANIFEST_SHA256, "readableInputSHA256": readable_hashes,
        "retainedRawInputSHA256": retained_raw_hashes,
        "readableFieldAvailability": {snapshot: record["fieldAvailability"] for snapshot, record in readable_prep["records"].items()},
        "readablePolicy": readable_prep["policy"],
        "presentationLimit": "A change in visible fields measures presentation and availability together, not legibility alone; no task is removed or reweighted",
        "selectionLimit": "Tasks selected from native outputs on a reused synthetic corpus; prior conversation knowledge prevents a blinding or unseen-validation claim"}
plan_bytes = (json.dumps(plan, ensure_ascii=False, indent=2) + "\n").encode()
execution = {"commit": os.environ.get("GITHUB_SHA"), "run": os.environ.get("GITHUB_RUN_ID"), "runAttempt": os.environ.get("GITHUB_RUN_ATTEMPT")}
source = {"inputSHA256": source_hashes, "inputSetSHA256": INPUT_SET_SHA256,
          "transportSource": {"artifact": 16578977898, "run": "48891815835", "commit": "f3d2b3e9a9bcb2605d0840b5b092376eb58f1031",
                              "zipSHA256": "7f2deb26325d00eb7064e7af0f2390b8cc7aee63b05efd23abeb7cb8e71d9aa0"},
          "qualifiedArtifact": 16550873829, "preparation": {k: v for k, v in prep.items() if k != "records"},
          "preparedManifestSHA256": digest(prep_bytes), "planSHA256": digest(plan_bytes), "execution": execution,
          "readableManifestSHA256": READABLE_MANIFEST_SHA256, "readableInputSHA256": readable_hashes,
          "retainedRawInputSHA256": retained_raw_hashes,
          "observations": "Exact native and current qualified views plus the frozen reviewed readable candidate; no historical model response is reused",
          "recovery": "Same optional full-original resource for all three arms, replaying retained byte-exact recovery evidence; no new CLI recovery execution",
          "settings": "provider defaults; no retries; every attempted model call is retained"}
out.mkdir(mode=0o700)
(out / "plan.json").write_bytes(plan_bytes)
(out / "prepared-views.json").write_bytes(prep_bytes)
(out / "readable-views.json").write_bytes(readable_bytes)
save("source.json", source)
key = os.environ["LEAN_OPENROUTER_NATIVE_TEST_KEY"]
assert digest(key.encode()) == "f210970228157b54b4c900a37eda4d305f1c9715e57ece9cbbe850d707171936"

ledger = [{**slot, "rounds": [], "lookups": [], "status": "PENDING", "finalAnswer": None, "finalAnswerSHA256": None} for slot in slots]
attempts, last = 0, 0.0
opener = urllib.request.build_opener(NoRedirect())
checkpoint()
failure, queued = collect()
protocol_complete = failure is None and all(row["status"] == "FINAL" for row in ledger)
all_usage = usage(ledger)
all_calls = sorted([{"slot": row["id"], "task": row["task"], "arm": row["arm"], "scope": row["scope"], "round": number, **rd}
                    for row in ledger for number, rd in enumerate(row["rounds"])], key=lambda rd: rd["attempt"])
result = {"model": MODEL, "planSHA256": digest(plan_bytes), "execution": execution,
          "protocolComplete": protocol_complete, "semanticEvaluation": "Not performed by this collector; independent free-answer factual rubric is frozen in the plan",
          "attempts": attempts, "recordedCalls": len(all_calls), "plannedInitialSlots": len(slots), "failure": failure,
          "requestCapReached": attempts >= MAX_CALLS, "queuedSlots": queued,
          "unfinishedSlots": [row["id"] for row in ledger if row["status"] != "FINAL"],
          "notDispatchedSlots": [row["id"] for row in ledger if not row["rounds"]],
          "usageAccountingComplete": all_usage["tokenUsageCompleteForRecordedCalls"] and len(all_calls) == attempts,
          "allUsage": all_usage, "byArm": {arm: group([row for row in ledger if row["arm"] == arm]) for arm in ARMS},
          "byScope": {scope: {arm: group([row for row in ledger if row["scope"] == scope and row["arm"] == arm])
                              for arm in ARMS} for scope in ("local", "global")},
          "byTask": {task["id"]: {arm: group([row for row in ledger if row["task"] == task["id"] and row["arm"] == arm])
                                  for arm in ARMS} for task in TASKS},
          "byPresentationChange": {label: {arm: group([row for row in ledger if row["presentationChanged"] == changed and row["arm"] == arm])
                                            for arm in ARMS} for label, changed in (("changed", True), ("unchanged", False))},
          "slots": ledger, "calls": all_calls, "sourceInputFilesUnchanged": input_hashes() == source_hashes,
          "readableInputFilesUnchanged": all(digest((readable / name).read_bytes()) == sha for name, sha in readable_hashes.items()),
          "retainedRawInputFilesUnchanged": all(digest((prepared.parent / name).read_bytes()) == sha for name, sha in retained_raw_hashes.items()),
          "scope": "Neutral task/resource collection on fixed native/current/readable presentations. Protocol completion is not factual acceptance or product qualification."}
save("result.json", result)
print(json.dumps({"protocolComplete": protocol_complete, "attempts": attempts, "byArm": result["byArm"], "failure": failure}), flush=True)
raise SystemExit(0 if protocol_complete else 1)
