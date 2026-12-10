"""Offline refusal campaign for the *same* Python executor.

No network, no real credentials or real approval receipts. Patches inject
failures into the executor, never approve a real external dispatch.
"""
import importlib.util
import json
import pathlib
import sys
import tempfile
from unittest.mock import patch

spec = importlib.util.spec_from_file_location(
    "runner", pathlib.Path(__file__).with_name("structural-model-hybrid-runner.py"))
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)
plan_root, dist, archive, output = map(pathlib.Path, sys.argv[1:])
cli = dist.absolute() / "cli/index.js"
output.mkdir(mode=0o700)
plan, records, pairs, requests = r.load_plan(plan_root)
identity = r.provenance.measure(archive, dist)
controls = {}


def rejects(name, fn):
    try:
        fn()
    except (ValueError, OSError, KeyError, TypeError):
        controls[name] = True
    else:
        raise AssertionError("expected refusal: " + name)


def evidence(name, **kwargs):
    directory = output / name
    mode = kwargs.pop("mode", "fixture")
    admission = kwargs.pop("admission", None)
    args = (mode, plan_root, cli, directory, admission, archive)
    assert not kwargs
    assert not r.run(*args)
    result = json.loads((directory / "result.json").read_bytes())
    ledger = json.loads((directory / "ledger.json").read_bytes())
    assert result["semanticAcceptance"] is None and result["providerTotals"] is None
    assert result["failure"] is not None and not result["complete"]
    assert result["attempts"] == ledger["attempts"] and result["externalRequests"] == 0
    return result, ledger["rows"]


with tempfile.TemporaryDirectory(prefix="hybrid-executor-controls-") as tmp:
    root = pathlib.Path(tmp)
    partial = next(x for x in records.values() if x["kind"] == "roster")
    strict = next(x for x in records.values() if x["kind"] == "strict")
    detail = next(p for p in pairs.values() if p["key"] == partial["key"] and p["mode"] == "details")
    strict_detail = next(p for p in pairs.values() if p["key"] == strict["key"] and p["mode"] == "details")
    visible = {"mode": "visible"}
    home = root / "partial"; home.mkdir(mode=0o700); r.restore(partial, home)
    bound = root / "bound"; bound.mkdir(mode=0o700); r.restore(strict, bound)
    good = {"operation": "recall", "id": partial["id"], "lines": [1, 2], "view": ""}
    strict_good = {"operation": "structural", "id": "", "lines": [], "view": strict["view"].decode()}
    def retrieve(args=good, arm="compact", pair=detail, record=partial, location=home):
        return r.retrieve(record, pair, arm, args, cli, location)
    # Malformed / out-of-scope tool requests must be rejected BEFORE the CLI.
    with patch.object(r, "invoke", side_effect=AssertionError("unexpected CLI invocation")) as inv:
        rejects("nativeRecall", lambda: retrieve(arm="native"))
        rejects("visibleRecall", lambda: retrieve(pair=visible))
        rejects("foreignLocator", lambda: retrieve({**good, "id": "f" * 32}))
        rejects("invalidLine", lambda: retrieve({**good, "lines": [0]}))
        rejects("outOfRangeLine", lambda: retrieve({**good, "lines": [partial["rowCount"] + 2]}))
        rejects("booleanLine", lambda: retrieve({**good, "lines": [True]}))
        rejects("duplicateLine", lambda: retrieve({**good, "lines": [2, 2]}))
        rejects("tooManyLines", lambda: retrieve({**good, "lines": [1, 2, 3, 4, 5]}))
        rejects("extraArguments", lambda: retrieve({**good, "directory": "elsewhere"}))
        rejects("changedStructuralDocument", lambda: retrieve(
            {**strict_good, "view": strict_good["view"][:-1]},
            pair=strict_detail, record=strict, location=bound))
        inv.assert_not_called()
    assert retrieve({**good, "lines": []})["raw"].encode() == partial["raw"]
    assert [x["text"].encode() for x in retrieve()["lines"]] == partial["raw"].split(b"\n")[:2]
    assert retrieve(strict_good, pair=strict_detail, record=strict, location=bound)["raw"].encode() == strict["raw"]
    controls.update(fullRecallExact=True, lineRecallExact=True, structuralRecallExact=True)
    missing = root / "missing"; missing.mkdir(mode=0o700)
    expired = root / "expired"; expired.mkdir(mode=0o700); r.restore(partial, expired, expired=True)
    rejects("missingRecord", lambda: retrieve(location=missing))
    rejects("expiredRecord", lambda: retrieve(location=expired))

    # Actual admission parser: malformed or mismatched receipts, never a
    # genuine approval. No valid owner/reviewer receipt is constructed here.
    rejects("missingAdmission", lambda: r.validate_admission(None, identity))
    malformed = root / "malformed.json"; malformed.write_text('{"schema":1,"schema":2}')
    rejects("malformedAdmission", lambda: r.validate_admission(malformed, identity))
    wrong = root / "wrong.json"; wrong.write_bytes(r.encode({
        "schema": "hugr-lean/typed-hybrid-live-admission/2", "planSHA256": r.PLAN_SHA,
        "artifactSHA256": r.ARTIFACT_SHA, "source": r.SOURCE, "route": r.ROUTE,
        "maxExternalRequests": r.MAX_ATTEMPTS,
        "executionProvenance": {**identity, "executorCommit": "0" * 40},
        "executionProvenanceSHA256": r.sha(r.provenance.canonical(identity))}))
    rejects("wrongExecutorAdmission", lambda: r.validate_admission(wrong, identity))
    wrong_pack = root / "wrong-pack.json"
    wrong_pack.write_bytes(r.encode({**json.loads(wrong.read_bytes()), "executionProvenance": {
        **identity, "packageSHA256": "0" * 64}}))
    rejects("wrongPackageAdmission", lambda: r.validate_admission(wrong_pack, identity))
    # Package byte identity independently detects installed modification.
    changed = dist / "cli/index.js"; original = changed.read_bytes()
    try:
        changed.write_bytes(original + b"\n// fixture mutation\n")
        rejects("installedMutation", lambda: r.provenance.measure(archive, dist))
    finally:
        changed.write_bytes(original)
    assert r.provenance.measure(archive, dist) == identity

    # No provider calls from this entire test process; even the live-mode
    # refusal path is tested against transports that would fail immediately.
    with patch.object(r.legacy, "read_response", side_effect=AssertionError("unexpected transport")) as net:
        result, rows = evidence("admission-stop", mode="live")
        assert result["attempts"] == 0 and result["failure"]["stage"] == "admission"
        assert all(x["status"] == "NOT_ATTEMPTED" for x in rows)
        controls["admissionStopLedger"] = True
        result, rows = evidence("admission-mismatch-stop", mode="live", admission=wrong)
        assert result["attempts"] == 0 and result["failure"]["stage"] == "admission"
        controls["mismatchedAdmissionStopLedger"] = True
        with patch.object(r, "restore", side_effect=r.Refused("fixture setup refusal")):
            result, rows = evidence("setup-stop")
        assert result["attempts"] == 0 and result["failure"]["stage"] == "setup"
        controls["setupStopLedger"] = True
        # Stage probe only: stub the admission decision, then force the
        # catalog failure. No real admission receipt or dispatch is used.
        with patch.object(r, "validate_admission", return_value={"fixtureStageProbe": True}), \
                patch.object(r, "preflight", side_effect=r.Refused("fixture catalog refusal")):
            result, rows = evidence("preflight-stop", mode="live")
        assert result["attempts"] == 0 and result["failure"]["stage"] == "preflight"
        controls["preflightStopLedger"] = True
        real_fixture = r.fixture
        def malformed_second(slot, pair, record, continuation):
            data = r.strict_json(real_fixture(slot, pair, record, continuation))
            if slot["id"] == plan["slots"][1]["id"]:
                del data["usage"]
            return r.encode(data)
        with patch.object(r, "fixture", side_effect=malformed_second):
            # Protocol controls use the original fixture to avoid confusing
            # the intended campaign STOP with the separate parser probes.
            with patch.object(r, "controls", return_value={}):
                result, rows = evidence("unknown-usage-stop")
        assert result["attempts"] == 2 and result["verifiedRounds"] == 1 and result["unverifiedRounds"] == 1
        assert result["unknownUsage"] is True
        assert [x["status"] for x in rows] == ["COMPLETE", "STOP"] + ["NOT_ATTEMPTED"] * 14
        assert rows[1]["rounds"][0]["usageStatus"] == "UNKNOWN"
        controls["unknownUsageStopLedger"] = True
        def wrong_route(slot, pair, record, continuation):
            data = r.strict_json(real_fixture(slot, pair, record, continuation))
            if slot["id"] == plan["slots"][1]["id"]:
                data["provider"] = "Other"
            return r.encode(data)
        with patch.object(r, "fixture", side_effect=wrong_route), patch.object(r, "controls", return_value={}):
            result, rows = evidence("reported-unverified-stop")
        assert result["attempts"] == 2 and rows[1]["rounds"][0]["usageStatus"] == "REPORTED_UNVERIFIED"
        assert rows[1]["rounds"][0]["reportedUsage"]["total_tokens"] == 120
        controls["reportedUnverifiedStopLedger"] = True
        real_claim = r.claim_attempt
        rejects("hardCap", lambda: real_claim(24))
        real_claim(23)
        with patch.object(r, "claim_attempt", side_effect=lambda n: real_claim(n if n == 0 else 24)):
            result, rows = evidence("cap-stop")
        assert result["attempts"] == 1 and len(rows[1]["rounds"]) == 0
        assert rows[1]["status"] == "STOP" and rows[1]["failure"]["reason"] == "attempt cap"
        controls["capStopLedger"] = True
        net.assert_not_called()

assert all(controls.values())
(output / "controls.json").write_bytes(r.encode({"schema": "hugr-lean/hybrid-same-executor-refusals/1",
    "externalRequests": 0, "controls": controls, "count": len(controls), "provenance": identity,
    "manualApprovalIssued": False}))
print(json.dumps({"sameExecutorControls": len(controls), "externalRequests": 0}))
