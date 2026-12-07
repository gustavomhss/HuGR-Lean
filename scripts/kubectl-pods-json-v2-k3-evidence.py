#!/usr/bin/env python3
"""Offline provenance and frozen-judge preconditions for the v2 K3 campaign.

Reuses this repository's MIT v1 runner, judge and HTTP transport, pinned to
31ec4d88b5fcc3fda1934fd143bd13136ebda609. Adds dual-client and new-case guards;
the inherited question, grading rules and HTTP implementation are unchanged.
"""
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import random
import statistics
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
FREEZE = "31ec4d88b5fcc3fda1934fd143bd13136ebda609"
BENCHMARK = "scripts/kubectl-pods-json-v2-k3-benchmark.mjs"
CLIENTS = ("v1.37.0", "v1.32.2")
ARMS = ("native", "candidate", "warnings")
TOKENIZER = {"package": "@dqbd/tiktoken", "version": "1.0.22", "encoding": "o200k_base"}
HINT = "hugr-lean recover kubectl-pods-json-v2 < view.txt"
FREEZE_COMMIT = "504f910fae62af8df7916756a1c3d3d1682b8005"
FREEZE_RECORD = "docs/benchmark/kubectl-pods-json-v2-k3-freeze.json"
CASES = ("cart", "inventory")


def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(filename))
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


legacy = module("json_v2_k3_legacy", "kubectl-pods-json-k3.py")
require, digest, encoded = legacy.require, legacy.digest, legacy.encoded
scoring = legacy.scoring
PINNED = legacy.SOURCE_FILES
SOURCES = [*PINNED, BENCHMARK, "scripts/kubectl-pods-json-v2-k3.py",
           "scripts/kubectl-pods-json-v2-k3-evidence.py", "scripts/kubectl-pods-json-v2-k3-test.py",
           "docs/benchmark/kubectl-pods-json-v2-k3-protocol.md", FREEZE_RECORD]


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args]).strip().decode()


def committed_sources(paths):
    hashes = {}
    for name in sorted(set(paths)):
        require(not Path(name).is_absolute() and ".." not in Path(name).parts, "Unsafe source path")
        data = (ROOT / name).read_bytes()
        committed = subprocess.check_output(["git", "-C", str(ROOT), "show", "HEAD:" + name])
        require(data == committed, "Source differs from committed runtime: " + name)
        hashes[name] = digest(data)
    return hashes


def runtime_sources():
    require(not git("status", "--porcelain"), "Runtime checkout must be completely clean")
    require(not git("diff", FREEZE, "HEAD", "--", "src", "package.json", "package-lock.json", "scripts/build.mjs"),
            "Frozen product source, recovery CLI or build dependency changed")
    record_bytes = (ROOT / FREEZE_RECORD).read_bytes()
    require(record_bytes == subprocess.check_output(["git", "-C", str(ROOT), "show", FREEZE_COMMIT + ":" + FREEZE_RECORD]),
            "Original pre-holdout freeze record changed")
    record = scoring.load_json(record_bytes)
    require(record["frozenCodecSha"] == FREEZE and record["holdoutDesignedAtFreeze"] is False
            and record["modelRequestsAtFreeze"] == 0 and record["counterfactualRetuningAllowed"] is False,
            "Unexpected frozen campaign boundary")
    for name, expected in record["sourceHashes"].items():
        require(digest((ROOT / name).read_bytes()) == expected, "Frozen source hash differs: " + name)
    for name in PINNED:
        frozen = subprocess.check_output(["git", "-C", str(ROOT), "show", FREEZE + ":" + name])
        require((ROOT / name).read_bytes() == frozen, "Pinned runner, judge or transport changed: " + name)
    return committed_sources(SOURCES)


def checked(record, metrics_path):
    path = Path(record["path"])
    require(not path.is_absolute(), "Observation paths must remain portable and relative to metrics")
    resolved = (metrics_path.parent / path).resolve()
    require(resolved.is_relative_to(metrics_path.parent.parent.resolve()), "Observation escapes the artifact root")
    data = resolved.read_bytes()
    require(type(record["bytes"]) is int and len(data) == record["bytes"]
            and digest(data) == record["sha256"], "Consumed observation bytes or hash changed")
    text = data.decode("utf-8")
    require(text.encode("utf-8") == data, "UTF-8 round trip changed observation")
    require(type(record["tokens"]) is int and record["tokens"] >= 0, "Invalid token count")
    return text


def oracle_for(source):
    """Fail closed on conditions that the preserved judge cannot score safely."""
    document = scoring.load_json(source)
    for pod in document["items"]:
        ready = [item for item in pod.get("status", {}).get("conditions", []) if item.get("type") == "Ready"]
        require(len(ready) == 1 and ready[0].get("status") in ("True", "False"), "Ambiguous current pod readiness")
        for kind, status_key in (("containers", "containerStatuses"), ("initContainers", "initContainerStatuses")):
            specs, statuses = pod.get("spec", {}).get(kind, []), pod.get("status", {}).get(status_key, [])
            names, observed = [item["name"] for item in specs], [item["name"] for item in statuses]
            require(len(set(names)) == len(names) and len(set(observed)) == len(observed)
                    and set(names) == set(observed), "Every declared container requires exactly one current status")
            for status in statuses:
                state = status.get("state")
                require(type(status.get("ready")) is bool and isinstance(state, dict) and len(state) <= 1
                        and set(state) <= {"waiting", "running", "terminated"}, "Unsupported current container status")
                spec = next(item for item in specs if item["name"] == status["name"])
                completed = kind == "initContainers" and spec.get("restartPolicy") != "Always" \
                    and state.get("terminated", {}).get("exitCode") == 0
                require(not (ready[0]["status"] == "False" and status["ready"] is False and completed),
                        "Frozen judge would misclassify a completed init container; stop qualification")
    return scoring.source_oracle(source)


def render_budget(row):
    render = row["renderLatencyMs"]
    values = render["samples"]
    require(len(values) == 11 and all(type(value) in (int, float) and math.isfinite(value) and value >= 0
                                    for value in values), "Eleven finite render samples required")
    budget = max(values)
    require(render.get("worstObserved", render.get("gateBudget")) == budget
            and render.get("gateBudget", budget) == budget and render["cold"] == values[0]
            and render["warmMedian"] == statistics.median(values[1:]), "Measured worst render budget differs")
    return budget


def load_measurements(path, dependencies, client, candidate_sha):
    data = path.read_bytes()
    report = scoring.load_json(data)
    require(report["schema"] == "hugr-lean/kubectl-pods-json-v2-k3-metrics/1", "Unexpected v2 qualification metrics")
    require(report["artifactPathBase"] == "metrics-directory", "Expected portable immutable artifact paths")
    require(report["candidateSha"] == candidate_sha and report["workingTreeDirty"] is False,
            "Measurement runtime is not the clean current candidate")
    require(report["frozenCodecSha"] == FREEZE and report["unchangedFromFreeze"] is True,
            "View must remain unchanged from the v2 freeze")
    require(report["tokenizer"] == TOKENIZER, "Tokenizer changed")
    provenance = report["captureProvenance"]["value"]
    require(provenance["schema"] == "hugr-lean/kubectl-pods-json-v2-provenance/1"
            and provenance["kubectl"]["clientVersion"]["gitVersion"] == client, "Wrong client capture provenance")
    require(provenance["frozenCodecSha"] == FREEZE and provenance["unchangedFromFreeze"] is True,
            "Capture predates or differs from the declared source freeze")
    check = subprocess.run(["node", "--import", "tsx", str(ROOT / BENCHMARK), "--verify", str(path), str(dependencies)],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, timeout=180)
    receipt = scoring.load_json(check.stdout)
    require(receipt["schema"] == "hugr-lean/kubectl-pods-json-v2-input-verification/1"
            and receipt["candidateSha"] == candidate_sha and receipt["metricsSha256"] == digest(data),
            "Fresh independent verification differs from measured inputs")
    require(report["sourceHashes"] == committed_sources(report["sourceHashes"]), "Measurement source hashes differ")
    cases = {}
    for row in report["inputs"]:
        require(row["id"] not in cases and row["admitted"] is True, "Duplicate or unadmitted case")
        texts = {arm: checked(row[key], path) for arm, key in zip(ARMS, ("original", "view", "warnings"))}
        original, view = row["original"]["tokens"], row["view"]["tokens"]
        require(original > 0 and view > 0 and row["floor40Passed"] is True and view * 10 <= original * 6,
                "Both clients and both complete views must meet the 40% floor")
        require(row["reductionTokens"] == 1 - view / original
                and row["target70Passed"] == (view * 10 <= original * 3)
                and row["target90Passed"] == (view * 10 <= original), "Floor and target metrics disagree")
        require(HINT in texts["candidate"], "Actual installed v2 recovery instruction missing")
        cases[row["id"]] = {"texts": texts, "oracle": oracle_for(texts["native"]),
            "records": dict(zip(ARMS, (row["original"], row["view"], row["warnings"]))),
            "tokenGate": True, "target70Passed": row["target70Passed"], "target90Passed": row["target90Passed"],
            "reductionTokens": row["reductionTokens"], "renderBudgetMs": render_budget(row),
            "renderLatencyMs": row["renderLatencyMs"]}
    require(tuple(sorted(cases)) == CASES, "Expected exactly the predeclared cart control and inventory holdout")
    require({entry["id"] for entry in receipt["inputs"]} == set(cases)
            and len(receipt["inputs"]) == 2
            and all(entry["freshReplay"] is True and entry["independentRecovery"] is True
                    and entry["sourceEvidenceVerified"] is True for entry in receipt["inputs"]),
            "Independent replay, original evidence and recovery required for both observations")
    return cases, report, {"sha256": digest(data), "client": client, "verification": receipt}


def public_case(case, include_oracle=False):
    """Bind the full runtime oracle without publishing captured native values."""
    record = {key: value for key, value in case.items() if key not in ("texts", "oracle")}
    if include_oracle:
        oracle = case["oracle"]
        record["oracle"] = {"sha256": digest(encoded(oracle)), "pods": oracle["pods"],
                            "unreadyPods": len(oracle["unready"]),
                            "unreadyContainers": sum(len(pod["containers"]) for pod in oracle["unready"])}
    return record


def prepare(args):
    sources = runtime_sources()
    candidate_sha = git("rev-parse", "HEAD")
    primary, first, primary_record = load_measurements(args.metrics, args.tokenizer_deps, CLIENTS[0], candidate_sha)
    compatible, second, second_record = load_measurements(args.compatibility_metrics, args.tokenizer_deps, CLIENTS[1], candidate_sha)
    require(set(primary) == set(compatible), "Client case inventories differ")
    p, q = first["captureProvenance"]["value"], second["captureProvenance"]["value"]
    for key in ("frozenSourceHashes", "captureDesignSha256", "cases"):
        require(p[key] == q[key], "Client capture design or freeze differs: " + key)
    require(p["freezeRecord"]["sha256"] == q["freezeRecord"]["sha256"] == digest((ROOT / FREEZE_RECORD).read_bytes()),
            "Clients used a different pre-holdout freeze record")
    require(tuple(sorted(p["cases"])) == CASES, "Capture cases differ from the reserved workload design")
    catalog_bytes = args.model_endpoints.read_bytes()
    catalog = scoring.load_json(catalog_bytes)["data"]
    require(catalog["id"] == legacy.MODEL, "Endpoint catalog differs from fixed model")
    endpoints = [entry for entry in catalog["endpoints"] if entry.get("tag") == "nvidia"]
    require(len(endpoints) == 1 and all(float(endpoints[0]["pricing"][key]) == 0 for key in ("prompt", "completion")),
            "Expected exactly one zero-price Nvidia endpoint")
    schedule = [{"case": name, "renderer": arm, "repetition": repeat}
                for name in sorted(primary) for repeat in range(1, 6) for arm in ARMS]
    random.Random(69819).shuffle(schedule)
    plan = {"schema": "hugr-lean/kubectl-pods-json-v2-k3-plan/1", "candidateSha": candidate_sha,
        "candidateTree": git("rev-parse", "HEAD^{tree}"), "frozenCodecSha": FREEZE, "unchangedFromFreeze": True,
        "sourceHashes": sources, "question": scoring.QUESTION, "questionSha256": digest(scoring.QUESTION.encode()),
        "model": legacy.MODEL, "endpoint": legacy.ENDPOINT, "settings": legacy.SETTINGS, "seed": 69819,
        "primaryClient": CLIENTS[0], "compatibilityClient": CLIENTS[1], "tokenizer": TOKENIZER,
        "metrics": {"primary": primary_record, "compatibility": second_record},
        "modelCatalog": {"sha256": digest(catalog_bytes)},
        "captureDesignSha256": p["captureDesignSha256"], "captureCases": p["cases"], "freezeRecord": p["freezeRecord"],
        "cases": {name: public_case(case, include_oracle=True) for name, case in primary.items()},
        "compatibilityCases": {name: public_case(case) for name, case in compatible.items()},
        "trials": schedule, "maximumRequests": 30, "activationAllowed": False,
        "timeMetric": "Five planned slots per arm; wrong/error/timeout/unattempted=60000ms. Candidate median adds worst observed cold/warm render. Native command and process startup excluded.",
        "criteria": {"minimumTokenReductionPerCaseBothClients": 0.4, "productTarget": [0.7, 0.9],
            "freshSessionsPerArmCase": 5, "correctness": "candidate >= native and at least three correct candidate answers",
            "time": "candidate median HTTP time-to-correct + worst observed render < native median HTTP time-to-correct",
            "warningAlternate": "five independently graded current-readiness abstentions per case"}}
    require(runtime_sources() == sources and git("rev-parse", "HEAD") == candidate_sha, "Runtime changed during preparation")
    return primary, plan
