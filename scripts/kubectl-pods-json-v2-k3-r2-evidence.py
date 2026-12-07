#!/usr/bin/env python3
"""Separate r2 provenance, explicit question and thirty-request authorization.

MIT reuse: kubectl-pods-json-v2-k3-evidence.py at
8579d242094a38892a64b6530d74515472cb8b50. Reuses pure byte/oracle/latency helpers;
measurement admission and plan construction are adapted for the new namespace,
question protocol and cart/dispatch design. The strict legacy judge is untouched.
"""
import importlib.util
from pathlib import Path
import random
import subprocess
import sys

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("r2_prior_evidence", Path(__file__).with_name("kubectl-pods-json-v2-k3-evidence.py"))
baseline = importlib.util.module_from_spec(spec)
spec.loader.exec_module(baseline)
ROOT, FREEZE, FREEZE_RECORD = baseline.ROOT, baseline.FREEZE, baseline.FREEZE_RECORD
BASELINE = "8579d242094a38892a64b6530d74515472cb8b50"
CAMPAIGN = "kubectl-pods-json-v2-k3-r2-20261207"
CASES = ("cart", "dispatch")
BENCHMARK = "scripts/kubectl-pods-json-v2-k3-r2-benchmark.mjs"
QUESTION_RECORD = "docs/benchmark/kubectl-pods-json-v2-k3-r2-question.json"
CAMPAIGN_RECORD = "docs/benchmark/kubectl-pods-json-v2-k3-r2-campaign.json"
PREVIOUS_SUMMARY = "docs/benchmark/kubectl-pods-json-v2-k3-summary-2026-12-07.json"
BUDGET = {"additionalMaximumRequests": 30, "priorCampaignReservedRequests": 30,
          "namedCampaignAggregateMaximum": 60, "priorCampaignRerunAllowed": False}
CLIENTS, ARMS, TOKENIZER, HINT = baseline.CLIENTS, baseline.ARMS, baseline.TOKENIZER, baseline.HINT
legacy, scoring, module = baseline.legacy, baseline.scoring, baseline.module
require, digest, encoded = baseline.require, baseline.digest, baseline.encoded
checked, oracle_for, render_budget, public_case = baseline.checked, baseline.oracle_for, baseline.render_budget, baseline.public_case
git, committed_sources = baseline.git, baseline.committed_sources
PRESERVED = [*baseline.SOURCES, PREVIOUS_SUMMARY,
             "scripts/kubectl-pods-json-v2-k3-ci.py", "scripts/kubectl-pods-json-v2-k3-ci-test.py",
             ".github/workflows/kubectl-pods-json-v2-k3.yml", ".github/workflows/kubectl-pods-json-v2-k3-model.yml"]
SOURCES = [BENCHMARK, QUESTION_RECORD, CAMPAIGN_RECORD, PREVIOUS_SUMMARY,
           "scripts/kubectl-pods-json-v2-k3-r2-capture.py",
           "scripts/kubectl-pods-json-v2-k3-r2-benchmark-test.mjs",
           "scripts/kubectl-pods-json-v2-k3-r2.py", "scripts/kubectl-pods-json-v2-k3-r2-evidence.py",
           "scripts/kubectl-pods-json-v2-k3-r2-transport.py", "scripts/kubectl-pods-json-v2-k3-r2-test.py",
           "scripts/kubectl-pods-json-v2-k3-r2-ci.py", "scripts/kubectl-pods-json-v2-k3-r2-ci-test.py",
           "docs/benchmark/kubectl-pods-json-v2-k3-r2-protocol.md",
           "docs/benchmark/kubectl-pods-json-v2-k3-r2-holdout.json",
           "docs/benchmark/kubectl-pods-json-v2-k3-r2-holdout-proposal.json",
           ".github/workflows/kubectl-pods-json-v2-k3-r2.yml", ".github/workflows/kubectl-pods-json-v2-k3-r2-model.yml"]


def protocol_records():
    campaign_bytes, question_bytes = (ROOT / CAMPAIGN_RECORD).read_bytes(), (ROOT / QUESTION_RECORD).read_bytes()
    campaign, question = scoring.load_json(campaign_bytes), scoring.load_json(question_bytes)
    require(campaign["schema"] == "hugr-lean/kubectl-pods-json-v2-k3-r2-campaign/1"
            and campaign["campaignId"] == CAMPAIGN and campaign["baselineCommit"] == BASELINE
            and campaign["frozenCodecSha"] == FREEZE and campaign["caseIds"] == list(CASES)
            and campaign["questionSource"] == QUESTION_RECORD and campaign["budget"] == BUDGET
            and campaign["newCampaignRequestsAtRecord"] == 0 and campaign["activationAllowed"] is False
            and campaign["newCampaignLiveBranch"] == "ci/kubectl-v2-k3-live-20261207-r2",
            "New campaign identity, separate authorization or fixed scope differs")
    prior = campaign["previousCampaign"]
    prior_bytes = (ROOT / PREVIOUS_SUMMARY).read_bytes()
    previous = scoring.load_json(prior_bytes)
    require(prior["campaignId"] == "kubectl-v2-k3-20261207"
            and prior["liveBranch"] == "ci/kubectl-v2-k3-live-20261207"
            and prior["workflow"] == ".github/workflows/kubectl-pods-json-v2-k3-model.yml" and prior["summaryPath"] == PREVIOUS_SUMMARY
            and prior["summarySha256"] == digest(prior_bytes) and prior["maximumRequests"] == 30
            and prior["requestsReserved"] == prior["responsesCompleted"] == previous["attempted"] == 30
            and previous["complete"] is True and prior["K3"] == previous["K3"] == "NOT_PASSED"
            and prior["runId"] == previous["modelRunId"] == 47823492860
            and prior["runAttempt"] == previous["modelRunAttempt"] == 1
            and prior["resultsSha256"] == previous["originalResultsSha256"]
            and prior["artifact"] == previous["artifact"] and prior["candidateSha"] == previous["candidateSha"]
            and prior["admissionCommit"] == previous["admissionCommit"] and prior["planSha256"] == previous["planSha256"],
            "Previous campaign must remain explicit, immutable and counted as thirty requests")
    require(question["schema"] == "hugr-lean/kubectl-pods-json-v2-k3-r2-question/1"
            and question["campaignId"] == CAMPAIGN and question["baseQuestionCommit"] == FREEZE
            and question["baseQuestionSource"] == "scripts/kubectl-pods-json-judge.py"
            and question["baseQuestionSha256"] == digest(scoring.QUESTION.encode())
            and question["judgeSourceSha256"] == digest((ROOT / question["baseQuestionSource"]).read_bytes())
            and isinstance(question["amendment"], str) and bool(question["amendment"])
            and question["question"] == scoring.QUESTION + " " + question["amendment"],
            "Question protocol changed the original question or frozen judge")
    return {"campaign": campaign, "question": question,
            "campaignSha256": digest(campaign_bytes), "questionProtocolSha256": digest(question_bytes)}


def runtime_sources():
    inherited = baseline.runtime_sources()
    for name in PRESERVED:
        original = subprocess.check_output(["git", "-C", str(ROOT), "show", BASELINE + ":" + name])
        require((ROOT / name).read_bytes() == original, "Previous campaign source/evidence changed: " + name)
    protocol_records()
    return {**inherited, **committed_sources([*SOURCES, *PRESERVED])}


def validate_plan_campaign(plan):
    records = protocol_records()
    campaign, question = records["campaign"], records["question"]
    require(plan.get("campaignId") == CAMPAIGN and plan.get("budget") == BUDGET
            and plan.get("previousCampaign") == campaign["previousCampaign"]
            and plan.get("maximumRequests") == 30 and plan.get("activationAllowed") is False,
            "Plan changed the separate campaign budget or history")
    require(plan.get("question") == question["question"]
            and plan.get("questionSha256") == digest(question["question"].encode())
            and plan.get("questionProtocol") == {"path": QUESTION_RECORD, "sha256": records["questionProtocolSha256"]}
            and plan.get("campaignRecord") == {"path": CAMPAIGN_RECORD, "sha256": records["campaignSha256"]},
            "Plan differs from the common reviewed question/campaign record")
    require(plan.get("model") == legacy.MODEL and plan.get("settings") == legacy.SETTINGS
            and plan.get("endpoint") == legacy.ENDPOINT, "Frozen model or transport settings changed")
    for name in ("cases", "compatibilityCases"):
        require(set(plan.get(name, {})) == set(CASES)
                and all(row.get("sameDeploymentRolloutVerified") is True for row in plan[name].values()),
                "Both clients/cases require freshly verified same-Deployment rollouts")
    slots = plan.get("trials", [])
    require(len(slots) == 30 and all(isinstance(row, dict) and set(row) == {"case", "renderer", "repetition"}
            and isinstance(row["case"], str) and isinstance(row["renderer"], str)
            and type(row["repetition"]) is int for row in slots), "Thirty unique fixed slots required")
    require({(row["case"], row["renderer"], row["repetition"]) for row in slots}
            == {(case, arm, repeat) for case in CASES for arm in ARMS for repeat in range(1, 6)},
            "Thirty unique fixed slots required")


def load_measurements(path, dependencies, client, candidate_sha):
    data = path.read_bytes()
    report = scoring.load_json(data)
    require(report["schema"] == "hugr-lean/kubectl-pods-json-v2-k3-r2-metrics/1", "Unexpected v2 qualification metrics")
    require(report["artifactPathBase"] == "metrics-directory", "Expected portable immutable artifact paths")
    require(report["candidateSha"] == candidate_sha and report["workingTreeDirty"] is False,
            "Measurement runtime is not the clean current candidate")
    require(report["frozenCodecSha"] == FREEZE and report["unchangedFromFreeze"] is True,
            "View must remain unchanged from the v2 freeze")
    require(report["tokenizer"] == TOKENIZER, "Tokenizer changed")
    provenance = report["captureProvenance"]["value"]
    records = protocol_records()
    require(report.get("campaignId") == provenance.get("campaignId") == CAMPAIGN
            and provenance.get("questionProtocolSha256") == records["questionProtocolSha256"]
            and provenance.get("campaignRecordSha256") == records["campaignSha256"],
            "Capture belongs to a different question or campaign namespace")
    require(provenance["schema"] == "hugr-lean/kubectl-pods-json-v2-k3-r2-provenance/1"
            and provenance["kubectl"]["clientVersion"]["gitVersion"] == client, "Wrong client capture provenance")
    require(provenance["frozenCodecSha"] == FREEZE and provenance["unchangedFromFreeze"] is True,
            "Capture predates or differs from the declared source freeze")
    check = subprocess.run(["node", "--import", "tsx", str(ROOT / BENCHMARK), "--verify", str(path), str(dependencies)],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, timeout=180)
    receipt = scoring.load_json(check.stdout)
    require(receipt["schema"] == "hugr-lean/kubectl-pods-json-v2-k3-r2-input-verification/1"
            and receipt["candidateSha"] == candidate_sha and receipt["metricsSha256"] == digest(data),
            "Fresh independent verification differs from measured inputs")
    require(report["sourceHashes"] == committed_sources(report["sourceHashes"]), "Measurement source hashes differ")
    cases = {}
    for row in report["inputs"]:
        require(row["id"] not in cases and row["admitted"] is True, "Duplicate or unadmitted case")
        require(row.get("sameDeploymentRolloutVerified") is True, "Measurement lacks verified same-Deployment rollout")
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
            "renderLatencyMs": row["renderLatencyMs"], "sameDeploymentRolloutVerified": True}
    require(tuple(sorted(cases)) == CASES, "Expected exactly the predeclared cart control and dispatch holdout")
    require({entry["id"] for entry in receipt["inputs"]} == set(cases)
            and len(receipt["inputs"]) == 2
            and all(entry["freshReplay"] is True and entry["independentRecovery"] is True
                    and entry["sourceEvidenceVerified"] is True and entry.get("sameDeploymentRolloutVerified") is True
                    for entry in receipt["inputs"]),
            "Independent replay, original evidence, same-Deployment rollout and recovery required for both observations")
    return cases, report, {"sha256": digest(data), "client": client, "verification": receipt}


def prepare(args):
    records = protocol_records()
    campaign, question = records["campaign"], records["question"]["question"]
    sources = runtime_sources()
    candidate_sha = git("rev-parse", "HEAD")
    primary, first, primary_record = load_measurements(args.metrics, args.tokenizer_deps, CLIENTS[0], candidate_sha)
    compatible, second, second_record = load_measurements(args.compatibility_metrics, args.tokenizer_deps, CLIENTS[1], candidate_sha)
    require(set(primary) == set(compatible), "Client case inventories differ")
    p, q = first["captureProvenance"]["value"], second["captureProvenance"]["value"]
    for key in ("frozenSourceHashes", "captureDesignSha256", "cases", "campaignId", "questionProtocolSha256", "campaignRecordSha256"):
        require(p[key] == q[key], "Client capture design or freeze differs: " + key)
    require(p["freezeRecord"]["sha256"] == q["freezeRecord"]["sha256"] == digest((ROOT / FREEZE_RECORD).read_bytes()),
            "Clients used a different pre-holdout freeze record")
    require(tuple(sorted(p["cases"])) == CASES, "Capture cases differ from the reserved workload design")
    require(p["campaignId"] == CAMPAIGN and p["captureDesignSha256"] == campaign["holdoutDesign"]["sha256"]
            and p["questionProtocolSha256"] == records["questionProtocolSha256"]
            and p["campaignRecordSha256"] == records["campaignSha256"],
            "Capture design/question/campaign was not frozen before observation")
    catalog_bytes = args.model_endpoints.read_bytes()
    catalog = scoring.load_json(catalog_bytes)["data"]
    require(catalog["id"] == legacy.MODEL, "Endpoint catalog differs from fixed model")
    endpoints = [entry for entry in catalog["endpoints"] if entry.get("tag") == "nvidia"]
    require(len(endpoints) == 1 and all(float(endpoints[0]["pricing"][key]) == 0 for key in ("prompt", "completion")),
            "Expected exactly one zero-price Nvidia endpoint")
    schedule = [{"case": name, "renderer": arm, "repetition": repeat}
                for name in sorted(primary) for repeat in range(1, 6) for arm in ARMS]
    random.Random(69819).shuffle(schedule)
    plan = {"schema": "hugr-lean/kubectl-pods-json-v2-k3-r2-plan/1", "candidateSha": candidate_sha,
        "campaignId": CAMPAIGN, "budget": campaign["budget"], "previousCampaign": campaign["previousCampaign"],
        "campaignRecord": {"path": CAMPAIGN_RECORD, "sha256": records["campaignSha256"]},
        "questionProtocol": {"path": QUESTION_RECORD, "sha256": records["questionProtocolSha256"]},
        "candidateTree": git("rev-parse", "HEAD^{tree}"), "frozenCodecSha": FREEZE, "unchangedFromFreeze": True,
        "sourceHashes": sources, "question": question, "questionSha256": digest(question.encode()),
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
    validate_plan_campaign(plan)
    return primary, plan
