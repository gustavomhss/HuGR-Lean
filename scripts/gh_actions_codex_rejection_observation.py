"""Observe existing private evidence after a rejected, completed conversation.

This is a separate diagnostic, never a qualification or a replacement error.
The unchanged native checker receives the original complete trace and anchors;
only fixed classes, booleans and bounded counts leave this module. A satisfied
write checker does not validate the conversation or establish model consumption.
"""
import json

from gh_actions_codex_native import complete_native_scope, native_write_proof
from gh_actions_codex_proof import ProofError

MAX_COUNT = 1_000_000_000
MAX_OBSERVATION_BYTES = 2048
NATIVE_REASONS = {
    "private native write trace could not be decoded": "trace_decode_rejected",
    "native fallback execution trace could not be decoded": "trace_decode_rejected",
    "native write scope lacks an explicit PID namespace mapping": "namespace_mapping_missing",
    "native write scope contains reused process IDs": "namespace_identity_reused",
    "native scope is missing an activated family file": "family_file_missing",
    "native write scope is missing a complete process file": "family_file_missing",
    "installed gh shim changed after trusted activation": "shim_changed",
    "native fallback changed or repeated gh execution": "native_execution_identity_rejected",
    "native fallback installed activation chain is unverified": "activation_chain_unverified",
    "native fallback exec chain has a missing or unexpected intermediary": "activation_chain_unverified",
    "native fallback unexpectedly launched a document broker": "document_broker_observed",
    "native fallback interactive shell is ambiguous": "interactive_shell_ambiguous",
    "native fallback foreground observation is incomplete or malformed": "foreground_observation_rejected",
    "native fallback lacks the supported bound foreground rejection": "foreground_rejection_unverified",
    "native fallback shell family executed an unexpected program": "unexpected_shell_family_execution",
    "native fallback spawned an unsupported process": "unsupported_process",
    "native fallback is missing a process file": "family_file_missing",
    "interactive Bash exited before native gh": "shell_lifetime_rejected",
    "foreground probe write has no supported bound descriptor": "foreground_write_descriptor_rejected",
    "installed Lean chain emitted bytes before native exec": "installed_chain_emitted_bytes",
    "native stdout/stderr sinks are missing or inconsistent": "native_sinks_rejected",
    "native terminal has an unattributed or overlapping writer": "terminal_writer_unattributed",
    "native stdout differs from the separate ordinary controls": "native_stdout_control_mismatch",
}
MANIFEST_REASONS = {
    "installed distribution file list differs from candidate": "distribution_file_set_changed",
    "distribution contains an unexpected symlink": "distribution_symlink_observed",
    "installed package differs from complete candidate distribution": "distribution_content_changed",
}


def rejection_observation_eligible(inference):
    """The smoke calls this only while handling the original ProofError."""
    return (type(inference) is dict and inference.get("proofStage") == "native_transcript" and
            type(inference.get("exitCode")) is int and inference["exitCode"] == 0 and
            inference.get("timedOut") is False)


def unavailable_observation():
    return {"schema": "codex-rejected-transcript-observation-v1", "qualification": False,
            "transcriptAccepted": False, "rawValuesUploaded": False, "contentHashesUploaded": False,
            "nativeWrite": {"outcome": "unavailable", "reason": "observer_unavailable"},
            "distribution": {"outcome": "unavailable", "reason": "observer_unavailable"}}


def _reason(error, catalog):
    # Never stringify an arbitrary exception or return its args / nativeDiagnostic.
    args = error.args
    return catalog.get(args[0]) if (type(args) is tuple and len(args) == 1 and
        type(args[0]) is str and len(args[0]) <= 256) else None


def _facts(proof):
    if (type(proof) is not dict or proof.get("qualification") is not True or
            proof.get("compact") is not False or proof.get("modelVisible") is not False or
            proof.get("reason") != "foreground_group_mismatch"):
        raise ValueError("unexpected private checker result")
    result = {"outcome": "satisfied", "reason": "foreground_group_mismatch", "countsCapped": False}
    counts = {name: proof[name] for name in ("nativeExecutions", "brokerExecutions",
        "installedChainPreNativeOutputBytes", "completeNativeFamilyFiles")}
    counts.update(stdoutBytes=proof["stdout"]["bytes"], stdoutAcceptedWriteCalls=proof["stdout"]["acceptedWriteCalls"],
                  stderrBytes=proof["stderr"]["bytes"], stderrAcceptedWriteCalls=proof["stderr"]["acceptedWriteCalls"])
    for name, value in counts.items():
        if type(value) is not int or value < 0:
            raise ValueError("unexpected private count")
        result[name] = min(value, MAX_COUNT)
        result["countsCapped"] |= value > MAX_COUNT
    flags = {name: proof[name] for name in ("sameProcessInstalledExecChain", "interactiveShellOutlivedNative",
                                          "installedShimUnchangedAfter")}
    flags.update(stdoutMatchesBothControls=proof["stdout"]["baselineByteExact"],
        providerCredentialExcludedFromObservedTools=proof["toolEnvironment"]["providerCredentialExcludedFromTools"],
        githubReadCredentialPreservedInObservedTools=proof["toolEnvironment"]["githubReadCredentialPreserved"])
    for name, value in flags.items():
        if type(value) is not bool:
            raise ValueError("unexpected private flag")
        result[name] = value
    for source, name in (("nativeExitCode", "nativeExitCodeIsZero"), ("interactiveExitCode", "interactiveExitCodeIsZero")):
        if type(proof[source]) is not int:
            raise ValueError("unexpected private exit status")
        result[name] = proof[source] == 0
    return result


def native_rejection_observation(raw, complete, native, node, lean, global_root, *,
                                 native_kwargs, manifest_before, manifest_reader):
    """Run each existing checker once; neither outcome can rescue the transcript.

The manifest is checked independently even when complete scoping or the native
checker raises. No subprocess, model call or additional gh invocation is made.
The caller must retain and re-raise its original conversation exception.
"""
    result = unavailable_observation()
    stage = "complete_trace_scope"
    try:
        complete_native_scope(raw, complete, native, node, lean)
        stage = "native_write_checker"
        proof = native_write_proof(complete, native, node, lean, global_root, **native_kwargs)
        result["nativeWrite"] = _facts(proof)
    except ProofError as error:
        result["nativeWrite"] = {"outcome": "rejected", "stage": stage,
                                 "reason": _reason(error, NATIVE_REASONS) or "other_proof_rejection"}
    except Exception:
        result["nativeWrite"] = {"outcome": "unavailable", "stage": stage, "reason": "private_observer_error"}
    try:
        after = manifest_reader(lean)
        if type(manifest_before) is not dict or not manifest_before or type(after) is not dict or not after:
            raise ValueError("private manifest unavailable")
        result["distribution"] = {"outcome": "unchanged" if after == manifest_before else "changed"}
    except ProofError as error:
        reason = _reason(error, MANIFEST_REASONS)
        result["distribution"] = {"outcome": "changed" if reason else "unavailable",
                                   "reason": reason or "other_proof_rejection"}
    except Exception:
        result["distribution"] = {"outcome": "unavailable", "reason": "private_observer_error"}
    if len(json.dumps(result, separators=(",", ":")).encode()) > MAX_OBSERVATION_BYTES:
        return unavailable_observation()
    return result
