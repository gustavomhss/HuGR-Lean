#!/usr/bin/env python3
"""Join frozen blind semantic reviews only after collection and accounting.

MIT adaptation of model-utility-residual/finalize.py at
20f1208968cfc09f96b6bf7db2b072ff1b1cf26d. Nine slots/three arms, incomplete
attempts retained, medians, recall kinds and the exact new decision rule.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import statistics

ARMS = ("original", "published", "candidate")


def read(path):
    return json.loads(path.read_bytes())


def sha(data):
    return hashlib.sha256(data if isinstance(data, bytes) else data.encode()).hexdigest()


def indexed(rows, key):
    result = {row[key]: row for row in rows}
    if len(result) != len(rows):
        raise ValueError("duplicate identities")
    return result


def decision(original, published, candidate, complete, identical):
    classification = "inconclusive"
    if complete:
        classification = ("regression_removed_in_this_sample" if candidate < published and candidate <= original
                          else "partial_improvement" if candidate < published else "no_demonstrated_improvement")
    return {"classification": classification, "completeComparableControls": complete,
        "candidatePresentation": "avoided_transformation_exact_original" if identical else "distinct_presentation",
        "compressionSavingsClaimSupported": complete and not identical and candidate < original and candidate < published,
        "historicalRegressionReproduced": published > original if complete else None,
        "originalMinusCandidateTokens": original - candidate if complete else None,
        "publishedMinusCandidateTokens": published - candidate if complete else None,
        "interpretation": "Identical A/C inputs cannot establish compression savings from model variance." if identical
            else "Three repetitions describe this sample; they do not establish a population effect."}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("reconciled", "output"):
        parser.add_argument("--" + key, required=True, type=Path)
    for key in ("review-a", "review-b", "adjudication"):
        parser.add_argument("--" + key, type=Path)
    args = parser.parse_args()
    if args.output.exists():
        parser.error("use a new result file; preserve all earlier evidence")
    paths = [args.reconciled / name for name in ("summary.json", "blind-review.json", "blind-key.json")]
    summary, packet, key = map(read, paths)
    packet_hash = sha(paths[1].read_bytes())
    if key["blindReviewSha256"] != packet_hash:
        raise ValueError("blind packet binding differs")
    answers, identities = indexed(packet["answers"], "id"), indexed(key["answers"], "id")
    if set(answers) != set(identities):
        raise ValueError("blind/key identities differ")
    review_paths = [p for p in (args.review_a, args.review_b) if p is not None]
    if review_paths and len(review_paths) != 2:
        raise ValueError("both independent reviews are required for a semantic decision")
    reviews = [read(p) for p in review_paths]
    judgments = [indexed(review["answers"], "blindId") for review in reviews]
    for review, group in zip(reviews, judgments):
        if review.get("blindReviewSha256") != packet_hash or set(group) != set(answers):
            raise ValueError("review must bind the exact blind packet and every answer")
        if any(row.get("verdict") not in ("PASS", "FAIL", "INCOMPLETE") or not row.get("reason") for row in group.values()):
            raise ValueError("every review needs a valid verdict and reason")
    resolutions = indexed(read(args.adjudication)["resolutions"], "blindId") if args.adjudication else {}
    disagreements, quality, joined = [], {}, []
    for opaque, answer in answers.items():
        identity = identities[opaque]
        if sha(answer["answer"]) != identity["answerSha256"]:
            raise ValueError("answer binding differs")
        verdicts = [group[opaque]["verdict"] for group in judgments]
        verdict = verdicts[0] if verdicts else "NOT_REVIEWED"
        if verdicts and verdicts[0] != verdicts[1]:
            disagreements.append(opaque)
            resolution = resolutions.get(opaque)
            if not resolution or resolution.get("verdict") not in ("PASS", "FAIL", "INCOMPLETE") or not resolution.get("reason"):
                raise ValueError("disagreement requires explicit adjudication before joining")
            verdict = resolution["verdict"]
        quality[identity["arm"], identity["repetition"]] = verdict
        joined.append({"blindId": opaque, **identity, "reviewerVerdicts": verdicts, "verdict": verdict})
    if set(resolutions) != set(disagreements):
        raise ValueError("adjudication must contain exactly the real disagreements")
    slots = {(row["arm"], row["repetition"]): row for row in summary["slots"] if row.get("arm") in ARMS}
    if len(slots) != 9:
        raise ValueError("all nine planned slots must remain visible, including unexecuted slots")
    totals = {}
    for arm in ARMS:
        group = [slots[arm, rep] for rep in (1, 2, 3)]
        observed = summary["byCase"][0][arm]
        attempted = [row for row in group if row["calls"]]
        all_usage = [call["usage"] for row in group for call in row["calls"] if call["usage"] is not None]
        totals[arm] = {"quality": dict(Counter(quality.get((arm, rep), "INCOMPLETE") for rep in (1, 2, 3))),
            "allCorrect": all(quality.get((arm, rep)) == "PASS" and slots[arm, rep]["completeFinalAnswer"] for rep in (1, 2, 3)),
            "knownTokens": observed["knownTokens"], "reasoningTokensIncludedInOutput": observed["knownReasoningTokens"],
            "cachedTokensIncludedInInput": observed["knownCachedInputTokens"],
            "firstInputTokens": sum(row["calls"][0]["usage"]["input"] for row in attempted if row["calls"][0]["usage"] is not None),
            "medianTotalTokensAmongAttemptedTasks": statistics.median(row["consumption"]["knownTokens"]["total"] for row in attempted) if attempted else None,
            "requests": observed["attemptedRequests"], "unknownUsageRequests": observed["requestsWithUnknownUsage"],
            "recalls": observed["executedRecalls"], "recallsByKind": observed["recallsByKind"],
            "requestedRecalls": observed["declaredRecallCalls"], "knownCost": observed["knownReportedCost"],
            "unknownCostRequests": observed["requestsWithUnknownCost"], "taskSeconds": observed["knownTaskSeconds"],
            "providerSeconds": observed["knownProviderSeconds"], "recallSeconds": observed["knownRecallSeconds"],
            "medianTaskSecondsAmongAttemptedTasks": statistics.median(row["consumption"]["knownTaskSeconds"] for row in attempted) if attempted else None,
            "attemptedTasks": len(attempted), "completeFinalTasks": sum(row["completeFinalAnswer"] for row in group),
            "allInputAndOutputCounted": len(all_usage) == observed["attemptedRequests"]}
    complete = (summary["integrity"]["status"] == "verified" and summary["collection"]["status"] == "complete"
                and all(totals[arm]["allCorrect"] and totals[arm]["allInputAndOutputCounted"] for arm in ARMS))
    counts = [totals[arm]["knownTokens"]["total"] for arm in ARMS]
    result = {"schema": "hugr-lean/tap-token-economics-results/v1", "candidateSource": summary["candidateSource"],
        "model": summary["model"], "provider": summary["provider"], "packagePins": summary["packagePins"],
        "inputs": [{"file": path.name, "sha256": sha(path.read_bytes())} for path in paths + review_paths + ([args.adjudication] if args.adjudication else [])],
        "review": {"blindAnswers": len(answers), "reviews": len(reviews), "disagreements": disagreements},
        "collection": summary["collection"], "integrity": summary["integrity"], "totals": totals,
        "decision": decision(*counts, complete, summary["candidateOriginalIdentity"]),
        "triples": [{"repetition": rep, **{arm: {"verdict": quality.get((arm, rep), "INCOMPLETE"),
            "status": slots[arm, rep]["recordedStatus"], "consumption": slots[arm, rep]["consumption"],
            "firstInputTokens": slots[arm, rep]["calls"][0]["usage"]["input"]
                if slots[arm, rep]["calls"] and slots[arm, rep]["calls"][0]["usage"] else None}
            for arm in ARMS}} for rep in (1, 2, 3)], "answers": joined,
        "limitations": ["One retained historical TAP task with three repetitions per arm; no population/causality claim.",
            "Input includes cached input. Output already includes reasoning. Neither subcount is added twice.",
            "Every attempted generation and original recovery contributes; unknown usage is not zero.",
            "A/C identical presentations imply avoided transformation, not measured compression savings.",
            "The common optional recall offer is benchmark instrumentation; only B emits a product receipt.",
            "Free-model cost is reported separately; token counts are not a paid-price estimate.",
            "Preservation and generalization qualification are separate product evidence, required before approval."]}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"decision": result["decision"], "totals": totals}, indent=2))


if __name__ == "__main__":
    main()
