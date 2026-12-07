#!/usr/bin/env python3
"""Prepare a blocked four-arm K3 plan from existing local capture artifacts.

No inference, native command, comparator, credential lookup or execution mode.
Pure grading measures supplied answers only; it never grants full K3 acceptance.
"""
import argparse
import copy
import importlib.util
import json
from pathlib import Path
import random
import re
import statistics
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("k3_four_arm_legacy", ROOT / "scripts/kubectl-pods-k3-openrouter.py")
legacy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(legacy)
baseline, evidence = legacy.baseline, legacy.baseline._evidence
require, digest = evidence.require, baseline.digest
ARMS = ("native", "candidate", "comparator", "warnings")
CASES = ("billing", "checkout")
VARIANTS = ("pods-default", "pods-events", "pods-no-events")
REPETITIONS, SEED, FAILURE_MS = 5, 69819, 60000
SOURCES = (
    "scripts/kubectl-pods-k3-four-arm.py", "scripts/kubectl-pods-k3-openrouter.py",
    "scripts/kubectl-pods-k3-run.py", "scripts/kubectl-pods-k3-evidence.py",
    "scripts/kubectl-pods-k3-input.mjs", "scripts/kubectl-pods-observations.mjs",
    "src/profiles/kubectl-pods-model.ts", "src/profiles/kubectl-pods-parser.ts",
    "src/profiles/kubectl-pods.ts", "src/core/lines.ts",
)


def schedule():
    """Return a fresh deterministic 40-trial schedule for one selected variant."""
    rows = [{"case": case, "arm": arm, "repetition": repetition}
            for case in CASES for repetition in range(1, REPETITIONS + 1) for arm in ARMS]
    random.Random(SEED).shuffle(rows)
    return rows


def grade_trial(answer, oracle, arm, elapsed_ms, status="complete"):
    require(arm in ARMS, "Unknown trial arm")
    require(evidence.numeric(elapsed_ms), "Elapsed milliseconds must be finite, nonnegative and not boolean")
    require(status in ("complete", "timeout", "error"), "Unknown trial status")
    require(isinstance(answer, str) or (answer is None and status != "complete"), "Missing supplied answer")
    grading = baseline.judge_round4(answer, oracle, arm == "warnings")
    correct = status == "complete" and elapsed_ms < FAILURE_MS and grading["correct"]
    return {"correct": correct, "elapsedMs": elapsed_ms, "status": status,
            "timeToCorrectMs": elapsed_ms if correct else FAILURE_MS,
            "scoreKind": "warning_abstention" if arm == "warnings" else "current_readiness",
            "dimensions": grading["dimensions"], "reason": grading["reason"]}


def aggregate(cases, trials):
    """Grade actual supplied answer strings with the unchanged R4 oracle/rubric.

    Supplied answers have no authenticated model/session provenance. This is a
    metric verdict, never full K3 or activation approval. No trial is executed.
    """
    require(isinstance(cases, dict) and set(cases) == set(CASES), "Expected exactly both controlled cases")
    require(isinstance(trials, list), "Trials must be a list")
    graded = []
    for row in trials:
        require(isinstance(row, dict) and set(row) == {"case", "arm", "repetition", "answer", "elapsedMs", "status"},
                "Answer trial requires exact identity, answer, elapsedMs and status fields")
        require(row["case"] in CASES and row["arm"] in ARMS, "Unknown trial case or arm")
        case = cases[row["case"]]
        require(isinstance(case, dict) and isinstance(case.get("oracle"), dict), "Missing per-case R4 oracle")
        result = grade_trial(row["answer"], case["oracle"], row["arm"], row["elapsedMs"], row["status"])
        graded.append({key: row[key] for key in ("case", "arm", "repetition")} | result)
    return _aggregate_numeric(cases, graded, "Supplied answers graded by R4; model/session provenance unverified")


def _aggregate_numeric(cases, trials, scope="Synthetic numeric unit-test fixtures only; no observed inference"):
    """Private numeric controls. Ignore claimed timeToCorrectMs; derive penalties."""
    require(isinstance(cases, dict) and set(cases) == set(CASES), "Expected exactly both controlled cases")
    require(isinstance(trials, list), "Trials must be a list")
    expected = {(row["case"], row["arm"], row["repetition"]) for row in schedule()}
    seen = {}
    for row in trials:
        require(isinstance(row, dict), "Trial must be an object")
        case, arm, repetition = (row.get(key) for key in ("case", "arm", "repetition"))
        require(case in CASES and arm in ARMS, "Unknown trial case or arm")
        require(type(repetition) is int and 1 <= repetition <= REPETITIONS, "Invalid trial repetition")
        identity = (case, arm, repetition)
        require(identity not in seen, "Duplicate case/arm/repetition")
        require(type(row.get("correct")) is bool, "Trial correctness must be boolean")
        require(evidence.numeric(row.get("elapsedMs")), "Elapsed milliseconds must be finite, nonnegative and not boolean")
        require(row.get("status") in ("complete", "timeout", "error"), "Unknown trial status")
        correct = row["correct"] and row["status"] == "complete" and row["elapsedMs"] < FAILURE_MS
        seen[identity] = {"correct": correct, "penaltyMs": row["elapsedMs"] if correct else FAILURE_MS}
    complete = set(seen) == expected
    summaries = {}
    for case in CASES:
        require(isinstance(cases[case], dict) and isinstance(cases[case].get("tokens"), dict), "Missing case token counts")
        tokens = cases[case]["tokens"]
        require(all(type(tokens.get(arm)) is int and tokens[arm] >= 0 for arm in ("native", "candidate"))
                and tokens["native"] > 0, "Token counts must be nonnegative integers, with a positive native count")
        summary = {"tokenGate": tokens["candidate"] * 5 <= tokens["native"] * 3, "arms": {}}
        for arm in ARMS:
            rows = [value for (name, renderer, _), value in seen.items() if name == case and renderer == arm]
            success = "correctAbstentions" if arm == "warnings" else "correct"
            summary["arms"][arm] = {"planned": REPETITIONS, "attempted": len(rows),
                success: sum(row["correct"] for row in rows),
                "scoreKind": "warning_abstention" if arm == "warnings" else "current_readiness",
                "medianTimeToCorrectMs": statistics.median(row["penaltyMs"] for row in rows) if rows else None}
        candidate = summary["arms"]["candidate"]
        summary["comparisons"] = {}
        for arm in ("native", "comparator"):
            comparator = summary["arms"][arm]
            summary["comparisons"][arm] = bool(candidate["attempted"] == comparator["attempted"] == REPETITIONS
                and summary["tokenGate"]
                and candidate["correct"] >= comparator["correct"]
                and candidate["medianTimeToCorrectMs"] < comparator["medianTimeToCorrectMs"])
        summary["metricPassed"] = all(summary["comparisons"].values())
        summaries[case] = summary
    passed = complete and all(case["metricPassed"] for case in summaries.values())
    return {"scope": scope, "metricVerdict": "PASS" if passed else "FAIL" if complete else "INCOMPLETE",
            "complete": complete, "planned": len(expected), "attempted": len(seen),
            "missing": [{"case": case, "arm": arm, "repetition": repetition}
                        for case, arm, repetition in sorted(expected - set(seen))],
            "cases": summaries, "K3": "BLOCKED", "activationAllowed": False}


def _record(path, data):
    return {"path": str(path), "sha256": digest(data), "bytes": len(data)}


def _describe_receipt(path, case, variant, raw):
    receipt_path, stderr_path = Path(str(path) + ".receipt.json"), Path(str(path) + ".stderr")
    receipt_bytes, stderr = receipt_path.read_bytes(), stderr_path.read_bytes()
    receipt = json.loads(receipt_bytes)
    require(isinstance(receipt, dict), "Describe receipt must be an object")
    argv = receipt.get("argv")
    flags = [] if variant == "pods-default" else ["--show-events=" + ("true" if variant == "pods-events" else "false")]
    expected = ["describe", "pods", "-n", case, "-l", "app=" + case] + flags
    require(isinstance(argv, list) and len(argv) == len(expected) + 1 and isinstance(argv[0], str)
            and bool(argv[0]) and "\0" not in argv[0] and argv[1:] == expected, "Describe receipt argv differs from case/variant")
    require(type(receipt.get("exitCode")) is int and receipt["exitCode"] == 0, "Describe command did not exit zero")
    for name, data in (("stdout", raw), ("stderr", stderr)):
        require(type(receipt.get(name + "Bytes")) is int and receipt[name + "Bytes"] == len(data)
                and receipt.get(name + "Sha256") == digest(data), "Describe receipt " + name + " differs from consumed bytes")
    return {"status": "verified", "argv": argv, "exitCode": 0,
            "receipt": _record(receipt_path, receipt_bytes), "stdout": _record(path, raw), "stderr": _record(stderr_path, stderr)}


def _runtime_identity():
    def git(*arguments):
        return subprocess.check_output(["git", "--no-optional-locks", "--no-replace-objects", "-C", str(ROOT), *arguments],
                                       stderr=subprocess.PIPE, timeout=30).decode().strip()
    commit = git("rev-parse", "--verify", "HEAD")
    require(re.fullmatch(r"[a-f0-9]{40}", commit) is not None, "Invalid runtime commit")
    require(not git("status", "--porcelain=v1", "--untracked-files=normal"), "Preparation requires a clean runtime working tree")
    return {"runtimeCommit": commit, "runtimeWorkingTreeDirty": False, "runtimeRoot": str(ROOT),
            "sourceHashes": {name: digest((ROOT / name).read_bytes()) for name in SOURCES}}


def _prepare_case(args, case, runtime):
    relative = case + "/" + args.variant + ".txt"
    paths = {"input": args.captures / relative, "view": args.views / relative.replace(".txt", ".lean.txt"),
             "truth": args.captures / case / "truth.json", "warnings": args.captures / case / "warnings.txt"}
    checked = subprocess.run(["node", "--import", "tsx", str(ROOT / "scripts/kubectl-pods-k3-input.mjs"),
        str(args.captures), str(args.views), relative, args.candidate_sha], cwd=ROOT,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, timeout=30)
    verification = evidence.verify_input_receipt(json.loads(checked.stdout), False)
    require(verification.get("schema") == "hugr-lean/kubectl-k3-input-verification/1"
            and verification.get("caseId") == relative and verification.get("candidateSha") == args.candidate_sha
            and verification.get("runtimeCommit") == runtime["runtimeCommit"], "Input preflight identity differs")
    buffers = {name: path.read_bytes() for name, path in paths.items()}
    consumed = evidence.verify_consumed_inputs(verification, buffers)
    require(all(verification[name]["path"] == str(path) for name, path in paths.items()), "Input preflight paths differ")
    describe = _describe_receipt(paths["input"], case, args.variant, buffers["input"])
    raw, view, warnings = (buffers[key].decode("utf-8") for key in ("input", "view", "warnings"))
    oracle = evidence.source_oracle_round4(raw, json.loads(buffers["truth"]))
    texts = {"native": raw, "candidate": view, "warnings": warnings}
    counts = baseline.count_tokens(args.tokenizer_deps, list(texts.values()))
    require(isinstance(counts, list) and len(counts) == len(texts)
            and all(type(count) is int and count >= 0 for count in counts) and counts[0] > 0, "Invalid tokenizer counts")
    tokens = dict(zip(texts, counts)) | {"comparator": None}
    bindings = {arm: {"status": "AVAILABLE", "input": consumed["inputs"][key], "text": texts[arm],
        "plannedRequestSha256": digest(json.dumps(legacy.request_body(texts[arm], "round4"),
            ensure_ascii=False, separators=(",", ":")).encode())}
        for arm, key in (("native", "input"), ("candidate", "view"), ("warnings", "warnings"))}
    bindings["comparator"] = {"status": "MISSING", "reason": "Required comparator text unavailable; no comparator was invoked"}
    return {"bindings": bindings, "oracle": oracle, "tokens": tokens,
            "tokenGate": tokens["candidate"] * 5 <= tokens["native"] * 3,
            "inputVerification": verification, "consumedInputVerification": consumed, "describeVerification": describe}


def prepare(args):
    """Read and validate everything before creating a fresh private output directory."""
    require(args.variant in VARIANTS, "Unknown describe variant")
    require(re.fullmatch(r"[a-f0-9]{40}", args.candidate_sha) is not None, "Candidate must be a full lowercase Git SHA")
    require(not args.output.exists() and not args.output.is_symlink(), "Output must not exist")
    args = copy.copy(args)
    for name in ("captures", "views", "tokenizer_deps"):
        path = getattr(args, name).resolve(strict=True)
        require(path.is_dir(), name + " must be a directory")
        setattr(args, name, path)
    args.output = args.output.resolve()
    roots = (args.captures, args.views, args.output)
    require(all(not a.is_relative_to(b) and not b.is_relative_to(a) for i, a in enumerate(roots) for b in roots[i + 1:]),
            "Capture, view and output directories must be distinct and disjoint")
    require(not args.output.is_relative_to(ROOT) and not ROOT.is_relative_to(args.output), "Output must be outside the runtime repository")
    files = sorted(str(path.relative_to(args.captures)) for path in args.captures.rglob(args.variant + ".txt"))
    require(files == [case + "/" + args.variant + ".txt" for case in CASES], "Expected exactly both controlled capture cases")
    runtime = _runtime_identity()
    cases = {case: _prepare_case(args, case, runtime) for case in CASES}
    require(_runtime_identity() == runtime, "Runtime identity changed during preparation")
    question = legacy.question("round4")
    report = {"schema": "hugr-lean/kubectl-k3-four-arm-readiness/1", "mode": "prepare-only", "status": "BLOCKED",
        "K3": "BLOCKED", "activationAllowed": False, "candidateSha": args.candidate_sha, **runtime,
        "captureRoot": str(args.captures), "viewRoot": str(args.views), "captureMode": "existing-native-artifacts",
        "populationScope": "Two controlled workload designs; fresh captures do not establish an unseen holdout",
        "scope": "Local consistency and prospective metrics only; no authenticated provenance, inference or integration proof",
        "variant": args.variant, "arms": list(ARMS), "seed": SEED, "repetitions": REPETITIONS,
        "planned": len(schedule()), "attempted": 0, "modelRequests": 0, "comparatorInvocations": 0,
        "trials": schedule(), "cases": cases,
        "model": legacy.MODEL, "provider": legacy.PROVIDER, "settings": copy.deepcopy(legacy.SETTINGS),
        "question": question, "questionSha256": digest(question.encode()), "rubric": "round4",
        "tokenizer": copy.deepcopy(baseline.TOKENIZER), "tokenizerDeps": str(args.tokenizer_deps),
        "warningsScope": "Correct abstention only; warnings alone do not diagnose current readiness",
        "blockers": ["Required external comparison arm is MISSING", "No trials attempted; full K3 and activation remain blocked"]
            + [case + ": candidate fails the 40% token reduction gate" for case in CASES if not cases[case]["tokenGate"]]}
    args.output.mkdir(parents=True, mode=0o700, exist_ok=False)
    path = args.output / "readiness.json"
    with path.open("x", encoding="utf-8") as output:
        path.chmod(0o600)
        output.write(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("captures", "views", "tokenizer-deps", "output"):
        parser.add_argument("--" + name, type=Path, required=True)
    parser.add_argument("--candidate-sha", required=True)
    parser.add_argument("--variant", choices=VARIANTS, required=True)
    args = parser.parse_args()
    report = prepare(args)
    print(json.dumps({key: report[key] for key in ("status", "K3", "activationAllowed", "planned", "attempted", "variant", "blockers")}))


if __name__ == "__main__":
    main()
