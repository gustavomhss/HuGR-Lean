#!/usr/bin/env python3
"""Independent offline accounting and review packets for the frozen guarded replay.

Never calls a provider or reads credentials. Ground truth is derived from the
original Git logs, not from the runner's grade. Fixture reports cannot qualify
real provider usage. Keep the private mapping out of the reviewer packets.
"""
import hashlib
import json
import pathlib
import re
import secrets
import sys
import zipfile

PLAN = "e02aa33eb63a2c1fe866acf6ca059b1af678106ffa7bb53bc348477c0733a387"
ARTIFACT = "6b716903cf999d821214a363692f5ab742ff5e234b0aa82774025dceb9cdb2bb"
MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free"
ORDER = (3, 9, 1, 2, 4, 5, 6, 7, 8)
FIELDS = ("id", "first", "last", "job0120")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def unique_object(items):
    result = {}
    for key, value in items:
        require(key not in result, "duplicate JSON object key")
        result[key] = value
    return result


def strict_json(raw):
    def invalid_constant(_):
        raise ValueError("nonstandard JSON constant")
    return json.loads(raw, object_pairs_hook=unique_object, parse_constant=invalid_constant)


def truth_from_original(raw):
    result = []
    for msg in strict_json(raw)["messages"]:
        if msg["role"] != "tool":
            continue
        lines = []
        for line in msg["content"].rstrip("\n").split("\n"):
            m = re.fullmatch(r"([0-9a-f]{40})\t(.+)", line)
            require(m is not None, "invalid original Git row")
            lines.append(m.groups())
        require(lines, "empty original Git result")
        matches = [h for h, subject in lines if re.search(r"\bjob-0120\b", subject)]
        require(len(matches) <= 1, "ambiguous original truth")
        result.append(dict(id=msg["tool_call_id"], first=lines[0][0],
                           last=lines[-1][0], job0120=matches[0] if matches else None))
    return result


def load_plan(archive):
    require(sha(archive.read_bytes()) == ARTIFACT, "unapproved source archive")
    with zipfile.ZipFile(archive) as z:
        require(z.testzip() is None and len(z.namelist()) == len(set(z.namelist())),
                "invalid or duplicate archive entry")
        raw = z.read("matched-plan/plan.json")
        require(sha(raw) == PLAN, "unapproved plan")
        plan = strict_json(raw)
        require(plan["model"] == MODEL and plan["maxAttempts"] == 18, "plan identity")
        expected_order = [(n, arm) for i, n in enumerate(ORDER)
                          for arm in (("pack", "native") if i % 2 == 0 else ("native", "pack"))]
        require([(x["n"], x["arm"]) for x in plan["slots"]] == expected_order, "slot order")
        truths = {}
        for n in ORDER:
            raw = z.read(f"guarded-git/{n}-original.json")
            captured = plan["captures"][n-1]
            require(captured["n"] == n and captured["originalSHA256"] == sha(raw),
                    "original capture identity")
            truths[n] = truth_from_original(raw)
            require(len(truths[n]) == n-1, "original truth count")
        for slot in plan["slots"]:
            raw = z.read("matched-plan/" + slot["file"])
            require(len(raw) == slot["bytes"] and sha(raw) == slot["sha256"], "request identity")
            require(slot["truth"] == truths[slot["n"]], "plan truth mismatch")
    return plan, truths


def grade(answer, truth):
    try:
        parsed = strict_json(answer)
    except (ValueError, TypeError):
        return False
    return (isinstance(parsed, list) and len(parsed) == len(truth) and
            all(isinstance(x, dict) and set(x) == set(FIELDS) and x == y
                for x, y in zip(parsed, truth)))


def audit(archive, run, mode):
    plan, truths = load_plan(archive)
    ledger = strict_json((run / "ledger.json").read_bytes())
    result = strict_json((run / "result.json").read_bytes())
    require(ledger["planSHA256"] == PLAN and result["planSHA256"] == PLAN, "run plan mismatch")
    require(ledger["mode"] == mode == result["mode"], "mode mismatch")
    require(result["productionActivation"] is False and result["semanticAcceptance"] is None,
            "premature acceptance")
    require(result["fixtureCountersNotProviderUsage"] == (mode == "fixture"), "fixture identity")
    rows = ledger["rows"]
    require(len(rows) == 18, "ledger size")
    preflight_stop = result.get("stopReason") == "preflight_failure"
    if mode == "live":
        require(result.get("reviewMode") == "OWNER_AUTHORIZED_LEAD_REVIEW" and
                result.get("independentReview") == "NOT_PERFORMED", "review mode mismatch")
    if preflight_stop:
        require(mode == "live" and result["attempts"] == 0 and
                all(r["status"] == "NOT_ATTEMPTED" for r in rows), "preflight dispatch violation")
        marker = strict_json((run / "preflight-stop.json").read_bytes())
        require(marker["dispatches"] == 0, "preflight receipt mismatch")
    seen_ids = set()
    expected_files = set()
    stopped = False
    attempts = 0
    completed = []
    totals = {a: {"completed": 0, "input": 0, "output": 0, "total": 0,
                  "strictPasses": 0} for a in ("native", "pack")}
    for slot, row in zip(plan["slots"], rows):
        n, arm, ident = slot["n"], slot["arm"], slot["id"]
        require((row["id"], row["n"], row["arm"], row["requestSHA256"]) ==
                (ident, n, arm, slot["sha256"]), "slot binding mismatch")
        status = row["status"]
        if stopped:
            require(status == "NOT_ATTEMPTED", "dispatch after stop")
        if status == "NOT_ATTEMPTED":
            require((stopped or preflight_stop) and row["usage"] is None and row["grade"] is None,
                    "unexpected unattempted position")
            continue
        attempts += 1
        require(status in ("COMPLETE", "STOP"), "nonterminal dispatch ledger")
        filename = ident + "-response.json"
        if (run / filename).exists():
            expected_files.add(filename)
            raw = (run / filename).read_bytes()
            require(sha(raw) == row["responseSHA256"], "raw response hash mismatch")
        else:
            require(status == "STOP" and not row.get("responseSHA256"), "missing raw receipt")
            raw = None
        if status == "STOP":
            stopped = True
            # Do not infer usage or semantic outcomes from a failed receipt.
            continue
        require(raw is not None and row["httpStatus"] == 200, "missing successful response")
        response = strict_json(raw)
        require("error" not in response and response["model"] == MODEL and
                response["provider"] == "Nvidia", "provider identity mismatch")
        rid = response["id"]
        require(isinstance(rid, str) and rid and rid not in seen_ids and rid == row["responseID"],
                "duplicate or mismatched receipt ID")
        require(rid.startswith("fixture-") == (mode == "fixture"), "fixture receipt identity")
        seen_ids.add(rid)
        usage = response["usage"]
        p, c, t = (usage[k] for k in ("prompt_tokens", "completion_tokens", "total_tokens"))
        require(all(type(x) is int and x >= 0 for x in (p, c, t)) and p+c == t,
                "invalid token accounting")
        cost = usage.get("cost")
        require(cost is None or type(cost) in (float, int) and cost == 0, "nonzero or invalid cost")
        require(row["usage"] == dict(input=p, output=c, total=t, reportedCost=cost),
                "receipt and ledger accounting mismatch")
        choices = response["choices"]
        require(len(choices) == 1 and choices[0]["finish_reason"] == "stop", "incomplete response")
        msg = choices[0]["message"]
        require(not msg.get("tool_calls") and not msg.get("refusal") and
                isinstance(msg["content"], str) and msg["content"].strip(), "invalid response message")
        passed = grade(msg["content"], truths[n])
        tot = totals[arm]
        tot["completed"] += 1
        tot["input"] += p
        tot["output"] += c
        tot["total"] += t
        tot["strictPasses"] += int(passed)
        completed.append(dict(slot=ident, stage=n, truth=truths[n], answer=msg["content"],
                              responseSHA256=sha(raw)))
    require({p.name for p in run.glob("*-response.json")} == expected_files, "extra receipt files")
    complete = len(completed) == 18
    require(result["complete"] == complete and result["attempts"] == attempts, "result mismatch")
    # Known completed-only subtotals are not totals of an interrupted campaign.
    for arm, tot in totals.items():
        require(tot["completed"] == result["totals"][arm]["completed"], "completed count mismatch")
        if complete:
            for k in ("input", "output", "total"):
                require(tot[k] == result["totals"][arm][k], "total mismatch")
    reduction = None
    if mode == "live" and complete:
        require(totals["native"]["total"] > 0, "zero comparison denominator")
        reduction = 100 * (1 - totals["pack"]["total"] / totals["native"]["total"])
        require(abs(reduction - result["completeReductionPercent"]) < 1e-9, "reduction mismatch")
    else:
        require(result["completeReductionPercent"] is None, "invalid complete savings")
    report = dict(planSHA256=PLAN, mode=mode, attempts=attempts, complete=complete,
                  verifiedCompletedSubtotals=totals, completeReductionPercent=reduction,
                  incompleteAttemptUsageUnknown=stopped, semanticAcceptance=None,
                  productionActivation=False, reviewMode="OWNER_AUTHORIZED_LEAD_REVIEW" if mode == "live" else None,
                  independentReview="NOT_PERFORMED", postExecutionLeadReviewRequired=True,
                  preflightStoppedWithoutDispatch=preflight_stop)
    return report, completed


def write_packets(output, report, completed):
    output.mkdir(exist_ok=False)
    private = []
    blind = []
    for item in completed:
        blind_id = secrets.token_hex(16)
        private.append(dict(blindID=blind_id, slot=item["slot"],
                            responseSHA256=item["responseSHA256"]))
        blind.append(dict(blindID=blind_id, expected=item["truth"], answer=item["answer"]))
    # Identical shuffled packet for both reviewers, without arm labels, token counts,
    # transport receipt IDs or original dispatch order. Do not share private-map.json.
    secrets.SystemRandom().shuffle(blind)
    packet = dict(mode=report["mode"], instructions=(
        "Independently assess each answer against expected objects: strict JSON array, "
        "exact occurrence order, exact cardinality and keys, exact SHA or null values. "
        "Record pass/fail and specific discrepancies by blindID. Do not infer arm identity."),
        items=blind)
    for name, obj in (("audit.json", report), ("review-packet.json", packet),
                      ("private-map.json", private)):
        (output / name).write_text(json.dumps(obj, indent=2) + "\n")


if __name__ == "__main__":
    require(len(sys.argv) == 5 and sys.argv[3] in ("fixture", "live"),
            "usage: audit.py FROZEN_ZIP RUN_DIR fixture|live FRESH_OUTPUT_DIR")
    report, completed = audit(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), sys.argv[3])
    write_packets(pathlib.Path(sys.argv[4]), report, completed)
