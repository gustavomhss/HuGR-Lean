"""Report independent, already verified axes; cannot qualify a combined rejection."""
import argparse
import json
import os
from pathlib import Path


def check_axis(receipt, provenance, candidate, run, attempt, axis):
    assert candidate and receipt["candidateSha"] == provenance["source"] == candidate
    assert provenance["run"] == run and provenance["runAttempt"] == attempt
    assert receipt["package"] == provenance
    assert receipt["status"] in ("failed", "passed_compact_native_harness")
    axes = receipt["qualificationAxes"]
    assert set(axes) == {"nativeDelivery", "modelAnswer"}
    if axis == "nativeDelivery":
        assert axes[axis] == "passed", "native compact delivery is not independently proved"
        assert receipt["activationCount"] == 1
        assert receipt["nativeEvidenceVerifiedBeforeHostIntegrity"] is True
        assert receipt["distributionUnchangedAfter"] is True and receipt["harnessUnchangedAfter"] is True
        assert receipt["hostInstallationAfter"] == receipt["hostInstallationBefore"]
        assert receipt["hostInstallationAfter"]["verified"] is True
        assert set(receipt["nativeControls"]) == {"pipe", "redirect"}
        assert all(value["stdoutStderrExitByteExact"] is True for value in receipt["nativeControls"].values())
        recovery, first = receipt["recovery"], receipt["firstView"]
        assert recovery["byteExact"] is True and recovery["originalSHA256"] == recovery["recoveredSHA256"]
        assert recovery["rawUploaded"] is False
        assert 0 < first["bytes"] <= 16 * 1024 and first["bytes"] < recovery["originalBytes"]
        assert receipt["independentOracle"]["renderedRows"] > 0
    elif axis == "modelAnswer":
        assert axes[axis] == "passed", "strict model answer was not accepted"
        assert "modelAnswerFailure" not in receipt
        diagnostic = receipt["modelRecoveryDiagnostic"]
        assert all(diagnostic["fields"][field]["exactMatch"] is True for field in ("receipt", "original_sha256"))
    else:
        raise AssertionError("unknown qualification axis")
    return {"axis": axis, "status": "passed", "combinedStatus": receipt["status"],
            "candidateSha": candidate, "run": run, "runAttempt": attempt}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("axis", choices=("nativeDelivery", "modelAnswer"))
    args = parser.parse_args()
    root = Path(os.environ["EVIDENCE_DIR"])
    receipt = json.loads((root / "openhands-native-receipt.json").read_bytes())
    provenance = json.loads((root / "package-provenance.json").read_bytes())
    result = check_axis(receipt, provenance, os.environ["CANDIDATE_SHA"], os.environ["GITHUB_RUN_ID"],
                        os.environ["GITHUB_RUN_ATTEMPT"], args.axis)
    print(json.dumps(result))
