#!/usr/bin/env python3
"""Read-only admission of historical CI evidence for lead review, NOT acceptance.

No new source collection, inference, raw-log replay, status override or merge.
Archives are downloaded from their original GitHub artifact IDs and never published.
"""
import copy
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[4]
HERE = Path(__file__).resolve().parent
REPO = "gustavomhss/HuGR-Lean"
MAX_ZIP = 2 * 1024 * 1024
MAX_CONTENT = 8 * 1024 * 1024


class Rejected(Exception):
    pass


def need(condition, message):
    if not condition:
        raise Rejected(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def strict_json(data):
    def unique(pairs):
        result = {}
        for key, value in pairs:
            need(key not in result, "duplicate JSON field")
            result[key] = value
        return result
    return json.loads(data, object_pairs_hook=unique)


def call(args):
    result = subprocess.run(args, capture_output=True, timeout=120)
    need(result.returncode == 0, "required Git or GitHub observation failed")
    return result.stdout


def api(path):
    return strict_json(call(["gh", "api", "repos/" + REPO + "/" + path]))


def git_object(path):
    return call(["git", "rev-parse", "HEAD:" + path]).decode().strip()


def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    obj = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(obj)
    return obj


def check_archive(data, pin):
    need(0 < len(data) <= MAX_ZIP and len(data) == pin["bytes"], "artifact size changed")
    need(sha(data) == pin["sha256"], "artifact digest changed")
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        names = z.namelist()
        need(len(names) == len(set(names)) and len(names) <= 128, "ambiguous or excessive archive members")
        need(sum(x.file_size for x in z.infolist()) <= MAX_CONTENT, "archive exceeds expanded bound")
        need(all(not PurePosixPath(n).is_absolute() and ".." not in PurePosixPath(n).parts for n in names), "unsafe archive member")
        need(z.testzip() is None, "archive CRC failed")
        return {n: strict_json(z.read(n)) for n in names if n.endswith(".json")}


def check_run(pin, origin, run, jobs, listing):
    need(run["id"] == origin["run"] and run["run_attempt"] == origin["attempt"] and
         run["head_sha"] == origin["sha"] and run["path"] == origin["workflow"] and
         run["repository"]["full_name"] == REPO and run["status"] == "completed" and
         run["conclusion"] == origin["conclusion"], "historical workflow identity or status changed")
    need(jobs["total_count"] == len(jobs["jobs"]) <= 100, "incomplete historical job page")
    found = [j for j in jobs["jobs"] if j["id"] == pin["job"]]
    need(len(found) == 1, "pinned historical job missing")
    job = found[0]
    need(job["name"] == pin["lane"] and job["run_id"] == origin["run"] and
         job["run_attempt"] == origin["attempt"] and job["head_sha"] == origin["sha"] and
         job["status"] == "completed" and job["conclusion"] == pin["conclusion"], "historical job identity or status changed")
    need(listing["total_count"] == len(listing["artifacts"]) <= 100, "incomplete artifact page")
    found = [a for a in listing["artifacts"] if a["id"] == pin["id"]]
    need(len(found) == 1, "pinned artifact missing")
    item = found[0]
    need(item["expired"] is False and item["size_in_bytes"] == pin["bytes"] and
         item["digest"] == "sha256:" + pin["sha256"], "artifact expired or metadata changed")
    return job


def package_binding(receipts, origin):
    p = receipts["package-provenance.json"]
    need(p["source"] == origin["sha"] and p["tree"] == origin["tree"] and
         p["run"] == str(origin["run"]) and p["runAttempt"] == str(origin["attempt"]) and
         p["sha256"] == origin["packageSha"] and p["bytes"] == origin["packageBytes"], "package receipt provenance changed")
    return p


def exact_recovery(r):
    need(r["byteExact"] is True and re.fullmatch("[a-f0-9]{64}", r["originalSHA256"]) and
         r["originalSHA256"] == r["recoveredSHA256"], "exact recovery absent")


def public_baselines(receipts, native_count):
    r = receipts["public-measurements.json"]
    need(r["status"] == "passed" and len(r["samples"]) == 8, "public baselines incomplete")
    need({s["name"] for s in r["samples"]} == {"scipy-fresh", "lean-large", "lean-large-attempt1", "cli-pass",
         "cli-mixed", "cli-failed-only", "jq-holdout", "jq-mixed"}, "wrong baseline cases")
    for s in r["samples"]:
        need(s["byteExact"] is True and s["originalSha256"] == s["recoveredSha256"] and
             0 < s["view"]["bytes"] <= 16384 and s["view"]["bytes"] < s["original"]["bytes"], "public recovery or view failed")
    native = receipts["native-terminal-measurements.json"]
    need(native["activationCount"] == 1 and native["rawUploaded"] is False and
         len(native["cases"]) == native_count, "native coverage incomplete")
    for c in native["cases"]:
        need(c["byteExact"] is True and c["status"] == 0 and c["nativeExecutions"] == c["activeExecutions"] == 1, "native boundary failed")
        if c.get("stage") == "verified":
            exact_recovery(c)
            need(c["sameInvocationSHA256"] == c["originalSHA256"] and
                 0 < c["viewBytes"] <= 16384 and c["viewBytes"] < c["originalBytes"], "installed compact recovery absent")
    return native


def evidence_checks(m, receipts):
    current = m["origins"]["current"]
    archived = m["origins"]["answer"]
    source = m["origins"]["source"]
    for pin in m["artifacts"]:
        data = receipts[pin["role"]]
        origin = m["origins"][pin["origin"]]
        package_binding(data, origin)
        for name, record in data.items():
            if isinstance(record, dict) and "candidateSha" in record:
                need(record["candidateSha"] == origin["sha"], "foreign candidate receipt")
    d = receipts["deterministic"]
    mutations = d["mutation-preservation.json"]
    need(mutations["restored"] is True and len(mutations["checks"]) == 19 and
         all(c["mutationKilled"] is True and c["redExit"] == 1 and c["greenExit"] == 0 and
             c["originalSha256"] == c["restoredSha256"] for c in mutations["checks"]), "mutation proof incomplete")
    need(len(d["process-proof.json"]["checks"]) == 44 and d["session-boundary-proof.json"]["installedPackageUnchanged"] is True and
         d["handled-signal-proof.json"]["allPreserved"] is True, "process preservation proof incomplete")

    codex = receipts["codex"]["codex-native-receipt.json"]
    fallback = codex["nativeFallback"]
    need(codex["status"] == "passed_native_write_boundary" and codex["compact"] is False and codex["modelVisible"] is False and
         codex["distributionUnchangedAfter"] is True and fallback["qualification"] is True and
         fallback["nativeExecutions"] == 1 and fallback["brokerExecutions"] == 0 and fallback["nativeExitCode"] == 0 and
         fallback["physicalMergedPTYStreamProved"] is False and fallback["stdout"]["baselineByteExact"] is True, "Codex native preservation absent")
    oc = receipts["opencode"]["opencode-native-receipt.json"]
    need(oc["status"] == "passed_native_boundary" and oc["nativeToolByteExact"] is True and
         oc["nativeSHA256"] == oc["toolOutputSHA256"] and oc["nativeBytes"] == oc["toolOutputBytes"] and
         oc["sameProcessActivationChain"] is True and oc["nativeExecutions"] == oc["shimExecutions"] == oc["installedGhCliExecutions"] == 1, "OpenCode native preservation absent")

    now = receipts["native-delivery"]["openhands-native-receipt.json"]
    old = receipts["strict-answer"]["openhands-native-receipt.json"]
    for rec in (now, old, codex):
        need(all(rec["distributionBefore"][k] == m["distribution"][k] for k in ("files","sha256")), "executable distribution differs")
    for key in ("hostVersion", "hostSource", "sdkVersion", "sdkSource", "model", "provider", "ghVersion", "nodeVersion", "promptSHA256"):
        need(now[key] == old[key], "historical harness protocol differs")
    need(now["promptSHA256"] == m["promptSha256"], "prompt pin differs")
    need(now["status"] == "failed" and now["qualificationAxes"] == {"nativeDelivery":"passed","modelAnswer":"rejected"} and
         now["modelResultDiagnostic"]["qualification"] is False, "current rejected answer must stay rejected")
    need(old["status"] == "passed_compact_native_harness" and old["qualificationAxes"] == {"nativeDelivery":"passed","modelAnswer":"passed"}, "archived strict answer is not a pass")
    # Reuse the exact checked-in strict predicates, not a weaker replacement.
    sys.path.insert(0, str(ROOT / "scripts"))
    axis = module("review_axis", ROOT / "scripts/gh-actions-openhands-axis.py")
    grader = module("review_answer", ROOT / "scripts/gh_actions_codex_proof.py")
    for role, rec, origin in (("native-delivery", now, current), ("strict-answer", old, archived)):
        axis.check_axis(rec, receipts[role]["package-provenance.json"], origin["sha"], str(origin["run"]), str(origin["attempt"]), "nativeDelivery")
    axis.check_axis(old, receipts["strict-answer"]["package-provenance.json"], archived["sha"], str(archived["run"]), str(archived["attempt"]), "modelAnswer")
    conv = old["conversation"]
    need(conv["literalProviderCommandVerified"] and conv["distinctSubsequentModelResponse"] and conv["nativeRequestToolResultEqual"], "archived transcript binding absent")
    expected = strict_json((ROOT / "fixtures/gh-actions/jq-mixed-script-expectation.json").read_bytes())
    grader.validate_answer(conv["answer"], old["independentOracle"]["script"], conv["receipt"], conv["originalSHA256"], expected)
    need(conv["originalSHA256"] == old["recovery"]["originalSHA256"], "answer bound to another original")

    unavailable = receipts["public-unavailable"]
    selection = unavailable["named-source-selection.json"]
    need(selection["manifestSha256"] == m["activeManifestSha256"] and selection["status"] == "no-eligible-source" and
         selection["selected"] is None and selection["rendererInvoked"] is False and selection["qualification"] is False, "current named failure is not source unavailability")
    missing = public_baselines(unavailable, 18)
    need(missing["missingBaselineCases"] == ["public-named"], "unrelated current public failure")
    positive = receipts["named-source"]
    select = positive["named-source-selection.json"]
    chosen = select["selected"]
    eligible = [c for c in select["candidates"] if c["status"] == "eligible"]
    need(select["manifestSha256"] == m["activeManifestSha256"] and select["status"] == "source-selected" and
         bool(eligible) and all(eligible[0][k] == v for k,v in chosen.items()), "historical selection binding failed")
    name = chosen["filename"]
    manifest = strict_json((ROOT / "fixtures/gh-actions/public-named-source-set.json").read_bytes())
    need([c["filename"] for c in select["candidates"]] == manifest["candidates"], "source manifest order changed")
    need(name in manifest["candidates"] and sha((ROOT / "fixtures/gh-actions" / name).read_bytes()) == chosen["expectationSha256"], "named expectation changed")
    named = positive["named-holdout-measurements.json"]
    n = named["qualification"]["named"]
    need(named["status"] == named["qualification"]["status"] == "passed" and named["byteExact"] is True and
         named["originalSha256"] == chosen["originalSha256"] == named["recoveredSha256"] and
         named["sourceSetSelection"]["sourceSelectedBeforeRender"] is True and
         n["step"] != "UNKNOWN STEP" and n["nativeFailureRows"] > 0 and n["nativeSiblingRows"] > 0 and
         n["displayedFailureRows"] > 0 and n["displayedComparisonRows"] > 0 and
         0 < named["view"]["bytes"] <= 16384, "historical named pair was not proved")
    native = public_baselines(positive, 19)
    need(native["missingBaselineCases"] == [] and native["namedSourceSelection"] == chosen, "historical installed named source absent")
    cases = [c for c in native["cases"] if c["name"] == "public-named"]
    need(len(cases) == 1 and cases[0]["namedStepQualification"] == "passed" and
         cases[0]["renderedEvidence"]["named"]["step"] == n["step"], "historical installed named proof absent")
    # Prior successful source and answer used the very same archived package.
    need(source["packageSha"] == archived["packageSha"], "positive observations use different packages")
    return {"deterministic":"passed-at-delivery", "codex":"native-preservation-passed-at-delivery",
            "opencode":"native-preservation-passed-at-delivery", "openhandsDelivery":"passed-at-delivery",
            "strictModelAnswer":"historical-pass; latest-rejected",
            "externalNamedSource":"historical-pass; latest-unavailable"}


def negative_controls(m, receipts):
    changes = [
        ("changed executable digest", lambda r: r["strict-answer"]["openhands-native-receipt.json"]["distributionBefore"].update(sha256="0"*64)),
        ("changed package origin", lambda r: r["named-source"]["package-provenance.json"].update(source="0"*40)),
        ("unproved source", lambda r: r["named-source"]["named-holdout-measurements.json"].update(byteExact=False)),
        ("changed exact answer", lambda r: r["strict-answer"]["openhands-native-receipt.json"]["conversation"]["answer"].update(receipt="wrong")),
        ("false current success", lambda r: r["native-delivery"]["openhands-native-receipt.json"]["qualificationAxes"].update(modelAnswer="passed")),
        ("new unrelated missing baseline", lambda r: r["public-unavailable"]["native-terminal-measurements.json"]["missingBaselineCases"].append("jq-mixed")),
        ("recovery digest changed", lambda r: r["native-delivery"]["openhands-native-receipt.json"]["recovery"].update(recoveredSHA256="0"*64)),
        ("mutation survived", lambda r: r["deterministic"]["mutation-preservation.json"]["checks"][0].update(mutationKilled=False)),
    ]
    for label, change in changes:
        changed = copy.deepcopy(receipts)
        change(changed)
        try:
            evidence_checks(m, changed)
        except (Rejected, AssertionError, KeyError, ValueError):
            continue
        raise Rejected("negative control survived: " + label)
    return len(changes)


def main():
    m = strict_json((HERE / "manifest.json").read_bytes())
    need(m["schema"] == "hugr-lean/review-evidence-admission/1" and m["repository"] == REPO, "wrong manifest")
    need(os.environ["GITHUB_REPOSITORY"] == REPO, "wrong execution repository")
    for path, digest in m["objects"].items():
        need(git_object(path) == digest, "review checkout object changed")
    need(git_object(".github/workflows/gh-actions-logs.yml") == m["origins"]["current"]["workflowBlob"], "strict workflow changed")
    need(git_object("fixtures/gh-actions/jq-mixed-script-expectation.json") == m["answerExpectationBlob"], "answer expectation changed")
    need(sha((ROOT / "fixtures/gh-actions/public-named-source-set.json").read_bytes()) == m["activeManifestSha256"], "source manifest changed")
    checked = {}
    for key, origin in m["origins"].items():
        commit = api("git/commits/" + origin["sha"])
        need(commit["sha"] == origin["sha"] and commit["tree"]["sha"] == origin["tree"], "historical commit tree changed")
        tree = api("git/trees/" + origin["tree"])
        entries = {x["path"]: x["sha"] for x in tree["tree"]}
        need(all(entries.get(path) == digest for path,digest in m["objects"].items()), "historical product or verifier differs")
        wf = api("contents/" + origin["workflow"] + "?ref=" + origin["sha"])
        need(wf["sha"] == origin["workflowBlob"], "historical workflow changed")
        base = "actions/runs/" + str(origin["run"])
        run = api(base + "/attempts/" + str(origin["attempt"]))
        jobs = api(base + "/attempts/" + str(origin["attempt"]) + "/jobs?per_page=100")
        listing = api(base + "/artifacts?per_page=100")
        checked[key] = (run,jobs,listing)
    # Explicitly retain the failed aggregate; do not change historical statuses.
    current_jobs = checked["current"][1]["jobs"]
    need(any(j["name"] == "acceptance" and j["conclusion"] == "failure" for j in current_jobs), "historical aggregate not preserved")
    receipts = {}
    for pin in m["artifacts"]:
        origin = m["origins"][pin["origin"]]
        check_run(pin, origin, *checked[pin["origin"]])
        data = call(["gh", "api", "repos/" + REPO + "/actions/artifacts/" + str(pin["id"]) + "/zip"])
        receipts[pin["role"]] = check_archive(data, pin)
    result = evidence_checks(m, receipts)
    count = negative_controls(m, receipts)
    # Fresh installed build of the review checkout must reproduce current package and executable identity.
    provenance = strict_json((Path(os.environ["EVIDENCE_DIR"]) / "package-provenance.json").read_bytes())
    need(provenance["source"] == os.environ["GITHUB_SHA"] and provenance["run"] == os.environ["GITHUB_RUN_ID"] and
         provenance["runAttempt"] == os.environ["GITHUB_RUN_ATTEMPT"], "review build provenance differs")
    origin = m["origins"]["current"]
    need(provenance["sha256"] == origin["packageSha"] and provenance["bytes"] == origin["packageBytes"], "review package differs from delivery")
    helper = module("review_distribution", ROOT / "scripts/gh-actions-codex-smoke.py")
    dist = helper.distribution_manifest(Path(os.environ["INSTALLED_PACKAGE"]) / "dist/cli/index.js")
    need(all(dist[k] == m["distribution"][k] for k in ("files","sha256")), "review executable digest changed")
    report = {"schema":"hugr-lean/review-evidence-reconciliation/1", "reviewCandidate": os.environ["GITHUB_SHA"],
              "delivery": m["delivery"], "status":"verified-for-lead-review", "strictAggregate":"failed",
              "mergeAuthorized":False, "policyChanged":False, "modelCalls":0, "externalLogCaptures":0,
              "verifiedArchives":len(receipts), "negativeControlsPassed":count,
              "reviewPackageSha256":provenance["sha256"], "distribution":dist, "observations":result,
              "limitations":"Historical observation validation only. Original raw logs were not retained in artifacts. No new named-source or model pass is claimed."}
    (Path(os.environ["EVIDENCE_DIR"]) / "review-reconciliation.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Never publish archived raw answer, log content, URLs or credentials.
        sys.stderr.write("Review evidence rejected: " + (str(exc) if isinstance(exc, Rejected) else type(exc).__name__) + "\n")
        raise SystemExit(1)
