"""Read the frozen public source selection for installed qualification only."""
import hashlib
import json
import re


def sha(data):
    return hashlib.sha256(data).hexdigest()


def load_named_selection(capture, evidence, fixtures, candidate_sha):
    manifest_bytes = (fixtures / "public-named-source-set.json").read_bytes()
    manifest = json.loads(manifest_bytes)
    assert manifest["schema"] == "hugr-lean/named-source-set/1"
    assert manifest["selectionRule"] == "first-eligible-in-declared-order"
    names = manifest["candidates"]
    assert isinstance(names, list) and 0 < len(names) <= 6 and len(set(names)) == len(names)
    assert all(re.fullmatch(r"public-named-step-expectation(?:\.[a-z]+-[0-9]+)?\.json", name) for name in names)
    selection_file = capture / "selected-public-named-source.json"
    expectation_file = capture / "selected-public-named-expectation.json"
    source_file = capture / "public-named.log"
    report_file = evidence / "named-source-selection.json"
    if not report_file.is_file():
        assert not any(path.exists() for path in (selection_file, expectation_file, source_file)), "unbound named source files"
        return None
    report = json.loads(report_file.read_bytes())
    assert report["schema"] == "hugr-lean/named-source-selection/1"
    assert report["manifestSha256"] == sha(manifest_bytes)
    assert report["candidateSha"] == candidate_sha and candidate_sha
    assert report["selectionRule"] == manifest["selectionRule"]
    assert report["qualification"] is False and report["rendererInvoked"] is False and report["rawUploaded"] is False
    observations = report["candidates"]
    assert [item["filename"] for item in observations] == names
    assert all(item["status"] in ("eligible", "transport-unavailable", "source-size-rejected",
                                  "source-encoding-rejected", "metadata-rejected", "named-source-unavailable")
               for item in observations)
    eligible = [item for item in observations if item["status"] == "eligible"]
    if not eligible:
        assert report["status"] == "no-eligible-source" and report["selected"] is None
        assert not any(path.exists() for path in (selection_file, expectation_file, source_file)), "unexpected named source files"
        return None
    assert report["status"] == "source-selected"
    selected = report["selected"]
    for key in ("filename", "expectationSha256", "repository", "runId", "attempt", "originalBytes", "originalSha256"):
        assert selected[key] == eligible[0][key], "selection is not the first eligible native source"
    assert eligible[0]["nativeStatus"] == 0 and eligible[0]["nativeLogInvocations"] == 1
    assert eligible[0]["nativeNamedFailureRows"] > 0 and eligible[0]["nativeNamedSiblingRows"] > 0
    if not selection_file.is_file() or not expectation_file.is_file() or not source_file.is_file():
        # Source eligibility alone cannot prove the installed baseline exists.
        return None
    private = json.loads(selection_file.read_bytes())
    assert private == {"candidateSha": candidate_sha, **selected}, "private source binding differs from selection receipt"
    pinned_bytes = (fixtures / selected["filename"]).read_bytes()
    expected_bytes = expectation_file.read_bytes()
    assert expected_bytes == pinned_bytes and sha(expected_bytes) == selected["expectationSha256"]
    assert 0 < source_file.stat().st_size <= 16 * 1024 * 1024
    raw = source_file.read_bytes()
    assert len(raw) == selected["originalBytes"] and sha(raw) == selected["originalSha256"], "frozen source bytes changed"
    expected = json.loads(expected_bytes)
    assert expected["name"] == "public-named"
    for key in ("repository", "runId", "attempt"):
        assert expected[key] == selected[key]
    return expectation_file, expected, selected
