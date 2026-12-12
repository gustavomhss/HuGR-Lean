#!/usr/bin/env python3
"""Join completed independent judgments to verified accounting, offline only."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import statistics


def read(path):
    return json.loads(path.read_text())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def index(rows, key):
    result = {row[key]: row for row in rows}
    if len(result) != len(rows):
        raise ValueError("duplicate identifiers")
    return result


def percent(native, lean):
    return 100 * (native - lean) / native if native else None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("reconciled", "review-a", "review-b", "adjudication", "output"):
        parser.add_argument("--" + name, required=True, type=Path)
    args = parser.parse_args()
    if args.output.exists():
        parser.error("use a new output file; preserve previous results")
    summary_path = args.reconciled / "summary.json"
    packet_path = args.reconciled / "blind-review.json"
    key_path = args.reconciled / "blind-key.json"
    summary, packet, key = map(read, (summary_path, packet_path, key_path))
    if summary["integrity"]["status"] != "verified" or summary["collection"]["status"] != "complete":
        raise ValueError("this closeout requires verified complete collection accounting")
    if digest(packet_path) != key["blindReviewSha256"]:
        raise ValueError("blind packet binding differs")
    answers, identities = index(packet["answers"], "id"), index(key["answers"], "id")
    reviews = [read(args.review_a), read(args.review_b)]
    judgments = [index(review["answers"], "blindId") for review in reviews]
    adjudication = read(args.adjudication)
    resolved = index(adjudication["resolutions"], "blindId")
    if len(answers) != 36 or any(set(group) != set(answers) for group in [identities, *judgments]):
        raise ValueError("the 36 answer identities must match both independent reviews")
    disagreements, rows = [], []
    for opaque, answer in answers.items():
        identity = identities[opaque]
        if hashlib.sha256(answer["answer"].encode()).hexdigest() != identity["answerSha256"]:
            raise ValueError("answer binding differs")
        verdicts = [judge[opaque]["verdict"] for judge in judgments]
        if any(value not in ("PASS", "FAIL", "INCOMPLETE") for value in verdicts):
            raise ValueError("unknown review verdict")
        if verdicts[0] != verdicts[1]:
            disagreements.append(opaque)
            decision = resolved.get(opaque)
            if not decision or decision["verdict"] not in ("PASS", "FAIL", "INCOMPLETE") or not decision.get("reason"):
                raise ValueError("each review disagreement requires explicit lead adjudication")
            verdict = decision["verdict"]
        else:
            verdict = verdicts[0]
        rows.append({"blindId": opaque, **identity, "reviewerVerdicts": verdicts, "verdict": verdict})
    if set(resolved) != set(disagreements):
        raise ValueError("adjudication must address exactly the actual disagreements")
    slots = {(r["case"], r["arm"], r["repetition"]): r for r in summary["slots"]}
    quality = {(r["case"], r["arm"], r["repetition"]): r["verdict"] for r in rows}
    if set(slots) != set(quality):
        raise ValueError("quality and accounting slots differ")
    by_case = []
    for observed in summary["byCase"]:
        case = observed["case"]
        item = {"case": case, "surface": observed["surface"]}
        for arm in ("native", "lean"):
            group = [s for (c, a, _), s in slots.items() if c == case and a == arm]
            totals = observed[arm]
            item[arm] = {
                "quality": dict(Counter(quality[case, arm, rep] for rep in range(1, 4))),
                "tokens": totals["knownTokens"],
                "reasoningTokens": totals["knownReasoningTokens"],
                "cachedInputTokens": totals["knownCachedInputTokens"],
                "firstObservationInputTokens": sum(s["calls"][0]["usage"]["input"] for s in group),
                "requests": totals["attemptedRequests"], "recalls": totals["executedRecalls"],
                "reportedCost": totals["knownReportedCost"],
                "taskSeconds": totals["knownTaskSeconds"],
                "medianTaskSeconds": statistics.median(s["consumption"]["knownTaskSeconds"] for s in group),
                "providerSeconds": totals["knownProviderSeconds"],
            }
        native, lean = item["native"], item["lean"]
        item["reductionPercent"] = {k: percent(native["tokens"][k], lean["tokens"][k]) for k in ("input", "output", "total")}
        item["firstObservationInputReductionPercent"] = percent(native["firstObservationInputTokens"], lean["firstObservationInputTokens"])
        item["taskSecondsReductionPercent"] = percent(native["taskSeconds"], lean["taskSeconds"])
        item["observedPairs"] = [
            {"repetition": rep,
             "nativeVerdict": quality[case, "native", rep], "leanVerdict": quality[case, "lean", rep],
             "nativeTotalTokens": slots[case, "native", rep]["consumption"]["knownTokens"]["total"],
             "leanTotalTokens": slots[case, "lean", rep]["consumption"]["knownTokens"]["total"]}
            for rep in range(1, 4)
        ]
        by_case.append(item)
    totals = {}
    for arm in ("native", "lean"):
        totals[arm] = {"quality": dict(Counter(r["verdict"] for r in rows if r["arm"] == arm)),
                       "tokens": {k: sum(c[arm]["tokens"][k] for c in by_case) for k in ("input", "output", "total")},
                       **{k: sum(c[arm][k] for c in by_case) for k in
                          ("reasoningTokens", "cachedInputTokens", "requests", "recalls", "reportedCost", "taskSeconds")}}
    totals["reductionPercent"] = {k: percent(totals["native"]["tokens"][k], totals["lean"]["tokens"][k]) for k in ("input", "output", "total")}
    result = {
        "schema": "hugr-lean/model-utility-residual-results/v1", "productSource": summary["productSource"],
        "model": summary["model"], "provider": summary["provider"],
        "method": "Two independent label-blind semantic reviews, lead adjudication before joining labels, then receipt-based arithmetic.",
        "inputs": [{"file": p.name, "sha256": digest(p)} for p in
                   (summary_path, packet_path, key_path, args.review_a, args.review_b, args.adjudication)],
        "reviewAgreement": {"answers": len(rows), "agreements": len(rows) - len(disagreements), "disagreements": disagreements},
        "collection": summary["collection"], "totals": totals, "byCase": by_case,
        "answers": rows,
        "limits": [
            "One retained presentation per case and three paired repetitions do not establish a population success rate or significance.",
            "All generations and recalls are counted; reasoning is included in output, never added twice.",
            "Provider-reported tokens include cached input; this is not a monetary saving estimate. Reported free-model cost is separate.",
            "Correctness, token reduction and latency are separate observations, with no universal reduction gate.",
            "The frozen expanded inventory has 55 transforming contracts. New test-report/IaC presentations are excluded.",
        ],
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("x") as target:
        target.write(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + "\n")
    print(json.dumps({"reviewAgreement": result["reviewAgreement"], "totals": totals}, indent=2))


if __name__ == "__main__":
    main()
