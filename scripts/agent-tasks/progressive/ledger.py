"""Progressive study identifiers and immutable start/result ledger (controller only)."""
import hashlib
import json
import re
from pathlib import Path

STUDY = "progressive-four-arm-v1"
SOURCE = "15ddf6902977f17af616e0771efe8302eb81b218"
MANIFEST = "ec252fc8c085369e278678b5dad2df79c7da4b0f280340d34be3cf00694ec471"
PACK_RUN = 51665289906
PACK_ARTIFACT = 17800352292
MODEL = "nvidia/nemotron-3.5-lightning:free"
PROVIDER = "Nvidia"
ENDPOINT = "Nvidia | nvidia/nemotron-3.5-lightning-20260807:free"
PROVIDER_TAG = "nvidia/nvfp4"
REASONING_EFFORT = "low"
REQUEST = "scripts/agent-tasks/progressive/batch-request.json"

def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":"),
                                    ensure_ascii=False).encode()).hexdigest()

def read(path):
    return json.loads(Path(path).read_text())

def write(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True)+"\n")

def slots(pack):
    items = []
    for cohort, filename in (("main", "schedule.json"), ("stress", "stress.json")):
        for row in read(Path(pack)/filename):
            items.append(dict(cohort=cohort, **row))
    if len(items) != 144 or len({slot_id(row) for row in items}) != 144:
        raise ValueError("invalid frozen schedule")
    return items

def slot_id(row):
    return f"{row['cohort']}-{row['task']}-{row['repetition']}-{row['position']}-{row['arm']}"

def request(value, schedule, mode):
    if set(value) != {"study", "manifest", "driver", "mode", "slot", "previous", "nonce"}:
        raise ValueError("invalid request fields")
    if value["study"] != STUDY or value["manifest"] != MANIFEST or value["mode"] != mode:
        raise ValueError("wrong study or collection mode")
    if not re.fullmatch(r"[0-9a-f]{40}", value["driver"]):
        raise ValueError("invalid driver")
    if not re.fullmatch(r"[0-9a-f]{64}", value["previous"]):
        raise ValueError("invalid previous checkpoint")
    if not re.fullmatch(r"[0-9a-f]{16,64}", value["nonce"]):
        raise ValueError("invalid nonce")
    if value["slot"] not in {slot_id(x) for x in schedule}:
        raise ValueError("invalid slot")
    return value

def checkpoint(starts, outcomes):
    return digest({"starts": sorted((k, digest(v)) for k,v in starts.items()),
                   "outcomes": sorted((k, digest(v)) for k,v in outcomes.items())})

def reconstruct(schedule, starts, outcomes, mode):
    order = [slot_id(x) for x in schedule]
    starts, outcomes = list(starts), list(outcomes)
    s, o = {}, {}
    nonces = set()
    for rec in starts:
        required = {"study","manifest","driver","mode","slot","previous","nonce","run","attempt"}
        if set(rec) != required:
            raise ValueError("malformed start")
        req = request({k:v for k,v in rec.items() if k not in ("run","attempt")}, schedule, mode)
        sid = req["slot"]
        if sid in s or req["nonce"] in nonces or not isinstance(rec["run"], int) or rec["attempt"] != 1:
            raise ValueError("duplicate or invalid start")
        nonces.add(req["nonce"]); s[sid] = rec
    if len({r["driver"] for r in s.values()})>1: raise ValueError("driver drift within chain")
    for rec in outcomes:
        sid = rec.get("slot")
        if sid not in s or sid in o or rec.get("start_digest") != digest(s[sid]):
            raise ValueError("orphan or duplicate outcome")
        if rec.get("status") not in ("complete","incorrect","unfounded","provider_interrupted",
                                     "incomplete","harness_fault"):
            raise ValueError("unknown outcome")
        o[sid] = rec
    # A later start must commit to the prior chain, including orphan starts. A result
    # can only precede the next start if it is part of that start's checkpoint.
    ss, oo = {}, {}
    for sid in order:
        if sid not in s:
            if any(x in s for x in order[order.index(sid)+1:]):
                raise ValueError("out-of-order start")
            break
        if s[sid]["previous"] != checkpoint(ss, oo):
            raise ValueError("missing or conflicting history")
        ss[sid] = s[sid]
        if sid in o:
            oo[sid] = o[sid]
    return {"checkpoint": checkpoint(s,o), "starts":s,"outcomes":o,
            "next":next((sid for sid in order if sid not in s),None),
            "ledger":[{"slot":sid,"status":o[sid]["status"] if sid in o else
                       "interrupted" if sid in s else "unstarted"} for sid in order]}

def start(schedule, history, value, run, attempt, mode):
    req = request(value,schedule,mode)
    if req["previous"] != history["checkpoint"] or req["slot"] != history["next"]:
        raise ValueError("not next untouched assignment")
    if any(x["nonce"] == req["nonce"] for x in history["starts"].values()) or attempt != 1:
        raise ValueError("duplicate request or rerun")
    return dict(req,run=run,attempt=attempt)
