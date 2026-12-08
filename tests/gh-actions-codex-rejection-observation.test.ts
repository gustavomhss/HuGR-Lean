import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fixture, insert, original, provider, github, write } from "./gh-actions-codex-native-fixture.js";
import type { Request } from "./gh-actions-codex-native-fixture.js";

const canary = "private-rejection-observation-canary";
const model = "nvidia/nemotron-3.5-super-vl:free";
const prompt = "Inspect the native log using one interactive terminal.";
const command = "gh run view 46908238911 --log --attempt 1 --repo jqlang/jq";
const bridge = String.raw`
import ast, base64, copy, importlib.util, json, os, shutil, sys
from pathlib import Path
from types import SimpleNamespace
sys.path.insert(0, str(Path.cwd() / "scripts"))
import gh_actions_codex_rejection_observation as observation
from gh_actions_codex_proof import ProofError, transcript_proof
file = Path("scripts/gh-actions-codex-smoke.py")
spec = importlib.util.spec_from_file_location("codex_smoke_observation_test", file)
smoke = importlib.util.module_from_spec(spec)
spec.loader.exec_module(smoke)
r = json.load(sys.stdin)
area = Path(r["prefix"]).parent
raw = area / "native-model.trace"
if not r.get("missingTrace"):
    for source in area.glob(Path(r["prefix"]).name + ".[0-9]*"):
        shutil.copyfile(source, Path(str(raw) + "." + source.name.rsplit(".", 1)[1]))
anchors = {"exec_script": r["exec_script"], "expected_shim_sha256": r["shim_sha256"],
    "baseline_stdout": {key: base64.b64decode(value) for key, value in r["baseline"].items()},
    "provider_credential": r["provider"], "github_credential": r["github"],
    "infocmp_binary": Path("/usr/bin/infocmp"), "expected_infocmp_sha256": None,
    "control_prefixes": {phase + "_" + kind: area / (phase + "-" + kind + ".trace")
        for phase in ("before", "after") for kind in ("pipe", "redirect")}}
before = copy.deepcopy(anchors)
counts = {"scope": 0, "native": 0, "manifest": 0, "model": 0}
actual_scope, actual_native = observation.complete_native_scope, observation.native_write_proof
def scope(source, target, native, node, lean):
    counts["scope"] += 1
    assert source == raw and target == area / "native-rejected-complete.trace"
    return actual_scope(source, target, native, node, lean)
def native(prefix, *args, **kwargs):
    counts["native"] += 1
    assert prefix == area / "native-rejected-complete.trace" and kwargs == anchors
    if r.get("checkerError"):
        error = ProofError(r["checkerError"])
        error.nativeDiagnostic = {"qualification": True, "private": r["canary"]}
        raise error
    if r.get("checkerCrash"):
        raise RuntimeError(r["canary"])
    result = actual_native(prefix, *args, **kwargs)
    result.update(private=r["canary"], arbitrarySHA256="a" * 64)
    if "changedCount" in r:
        result["stdout"]["bytes"] = r["changedCount"]
    return result
observation.complete_native_scope, observation.native_write_proof = scope, native
manifest = {"files": 2, "sha256": "c" * 64, "scope": r["canary"]}
def read_manifest(lean):
    counts["manifest"] += 1
    assert lean == Path(r["lean"])
    if r.get("manifestError"):
        raise ProofError(r["manifestError"])
    if r.get("manifestCrash"):
        raise RuntimeError(r["canary"])
    return {**manifest, "files": 3} if r.get("manifestChanged") else copy.deepcopy(manifest)
inference = r.get("inference", {"proofStage": "native_transcript", "exitCode": 0, "timedOut": False})
if r.get("floatExit"):
    inference["exitCode"] = 0.0
receipt = {"status": "failed", "compactHarnessSupport": "pending", "inference": inference}
inference_before = copy.deepcopy(inference)
original_error = None
def model_run(*args):
    global original_error
    counts["model"] += 1
    if r.get("transcript"):
        t = r["transcript"]
        try:
            proof = transcript_proof(t["rollout"], t["live"], t["model"], Path.cwd(), t["prompt"], allow_native_output=True)
            return proof, raw
        except ProofError as error:
            original_error = error
            raise
    if r.get("modelSuccess"):
        return {"mode": "native_write_boundary"}, raw
    original_error = RuntimeError(r["canary"]) if r.get("nonProofError") else ProofError(r["canary"])
    raise original_error
def progress(*args):
    if r.get("finallyCrash"):
        raise RuntimeError(r["canary"])
    return {"status": "fixture"}
os.environ["OPENROUTER_API_KEY"] = r["provider"]
namespace = dict(vars(smoke))
namespace.update(args=SimpleNamespace(node=r["node"], lean=Path(r["lean"])), env={"GH_TOKEN": r["github"]},
    area=area, cache=area, gh_cache=area, codex_home=area, receipt=receipt,
    native=Path(r["native"]), global_root=Path(r["global_root"]), manifest=manifest,
    native_dispatch=anchors["exec_script"], activated_shim_sha256=anchors["expected_shim_sha256"],
    infocmp_binary=anchors["infocmp_binary"], expected_infocmp_sha256=anchors["expected_infocmp_sha256"],
    baseline={key: [(0, value)] for key, value in anchors["baseline_stdout"].items()},
    distribution_manifest=read_manifest, model_run=model_run,
    scoped_trace=lambda *args: {"status": "fixture"}, execution_progress=progress, admission_diagnostics=progress)
if r.get("observerCrash"):
    def crash(*args, **kwargs):
        raise RuntimeError(r["canary"])
    namespace["native_rejection_observation"] = crash
module = ast.parse(file.read_text())
function = next(n for n in module.body if isinstance(n, ast.FunctionDef) and n.name == "prove")
index = next(i for i, n in enumerate(function.body) if isinstance(n, ast.Try) and
    any(isinstance(s, ast.Call) and isinstance(s.func, ast.Name) and s.func.id == "model_run"
        for statement in n.body for s in ast.walk(statement)))
result = {"returned": False, "sameErrorReraised": False}
try:
    # Execute the actual smoke bridge, not a second implementation of its policy.
    exec(compile(ast.Module(body=function.body[index - 1:index + 1], type_ignores=[]), str(file), "exec"), namespace)
    result["returned"] = True
except Exception as error:
    result.update(sameErrorReraised=error is original_error, originalWasProofError=isinstance(original_error, ProofError),
                  propagatedWasProofError=isinstance(error, ProofError))
result.update(receipt=receipt, counts=counts, inferenceUnchanged=inference == inference_before,
              anchorsUnchanged=anchors == before)
print(json.dumps(result))
`;

function probe(request: Request): Request {
  const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", bridge], {
    input: JSON.stringify({ ...request, canary }), encoding: "utf8", timeout: 10000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(child.error); assert.equal(child.status, 0, child.stderr); assert.equal(child.stderr, "");
  for (const secret of [canary, provider, github, original, request.prefix, request.exec_script, "/dev/pts/"]) {
    assert.ok(!child.stdout.includes(secret), "private values escaped the separate observation");
  }
  assert.ok(!/[a-f0-9]{64}/u.test(child.stdout), "private content hash escaped");
  return JSON.parse(child.stdout);
}

function rejected(result: Request): Request {
  assert.equal(result.returned, false); assert.equal(result.sameErrorReraised, true);
  assert.equal(result.inferenceUnchanged, true); assert.equal(result.anchorsUnchanged, true);
  assert.equal(result.receipt.status, "failed"); assert.equal(result.receipt.compactHarnessSupport, "pending");
  for (const key of ["nativeFallback", "conversation", "distributionUnchangedAfter", "nativeWriteTraceScope"]) {
    assert.equal(result.receipt[key], undefined, "observation contaminated the qualification result");
  }
  const value = result.receipt.nativeWriteObservation;
  if (value) {
    assert.equal(value.qualification, false); assert.equal(value.transcriptAccepted, false);
    assert.equal(value.rawValuesUploaded, false); assert.equal(value.contentHashesUploaded, false);
    assert.ok(Buffer.byteLength(JSON.stringify(value)) <= 2048);
    assert.ok(!JSON.stringify(value).includes('"qualification":true'));
  }
  return value;
}

test("rejected transcript observes the real complete native checker once with pre-model anchors, without qualifying", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const result = probe(fixture(t)), observation = rejected(result);
  assert.deepEqual(result.counts, { scope: 1, native: 1, manifest: 1, model: 1 });
  assert.equal(observation.nativeWrite.outcome, "satisfied");
  assert.equal(observation.nativeWrite.nativeExecutions, 1);
  assert.equal(observation.nativeWrite.nativeExitCodeIsZero, true);
  assert.equal(observation.nativeWrite.interactiveExitCodeIsZero, true);
  assert.equal(observation.nativeWrite.stdoutBytes, Buffer.byteLength(original));
  assert.equal(observation.nativeWrite.stdoutMatchesBothControls, true);
  assert.equal(observation.nativeWrite.providerCredentialExcludedFromObservedTools, true);
  assert.deepEqual(observation.distribution, { outcome: "unchanged" });
});

test("observation eligibility requires ProofError at transcript stage after integer zero exit and no timeout", t => {
  const cases = [{ inference: {} }, { inference: null }, { nonProofError: true }, { floatExit: true },
    ...["live_jsonl", "fresh_rollout", "native_transcript_verified"].map(proofStage => ({
      inference: { proofStage, exitCode: 0, timedOut: false } })),
    ...[null, false, true, "0", 1].map(exitCode => ({
      inference: { proofStage: "native_transcript", exitCode, timedOut: false } })),
    ...[null, true, 0].map(timedOut => ({ inference: { proofStage: "native_transcript", exitCode: 0, timedOut } })),
    { inference: { proofStage: "native_transcript", exitCode: 0 } }];
  for (const change of cases) {
    const result = probe({ ...fixture(t), ...change }); rejected(result);
    assert.equal(result.receipt.nativeWriteObservation, undefined);
    assert.deepEqual(result.counts, { scope: 0, native: 0, manifest: 0, model: 1 });
  }
});

test("observation and legacy finally failures preserve the same original error; valid-path failures still propagate", t => {
  for (const changes of [{ observerCrash: true }, { finallyCrash: true }, { checkerCrash: true },
    { observerCrash: true, finallyCrash: true }]) {
    const result = probe({ ...fixture(t), ...changes }); rejected(result);
    if (changes.checkerCrash) assert.equal(result.counts.manifest, 1);
  }
  const success = probe({ ...fixture(t), modelSuccess: true });
  assert.equal(success.returned, true); assert.equal(success.receipt.nativeWriteObservation, undefined);
  const crashed = probe({ ...fixture(t), modelSuccess: true, finallyCrash: true });
  assert.equal(crashed.returned, false); assert.equal(crashed.propagatedWasProofError, false);
  assert.equal(crashed.receipt.nativeWriteObservation, undefined);
  assert.deepEqual(crashed.counts, { scope: 0, native: 0, manifest: 0, model: 1 });
});

test("missing trace does not fabricate a native result and still checks distribution integrity", t => {
  const result = probe({ ...fixture(t), missingTrace: true, manifestChanged: true }), value = rejected(result);
  assert.notEqual(value.nativeWrite.outcome, "satisfied");
  assert.equal(value.nativeWrite.nativeExecutions, undefined);
  assert.deepEqual(value.distribution, { outcome: "changed" });
  assert.deepEqual(result.counts, { scope: 1, native: 0, manifest: 1, model: 1 });
});

test("complete raw scoping retains pre-Node-family writes and the observer cannot rescue their rejection", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const request = fixture(t); insert(request, 4003, "1.0000075 " + write(1, "extra private output\n"));
  const result = probe({ ...request, manifestChanged: true }), value = rejected(result);
  assert.equal(value.nativeWrite.outcome, "rejected");
  assert.equal(value.nativeWrite.reason, "installed_chain_emitted_bytes");
  assert.equal(value.distribution.outcome, "changed");
  assert.equal(result.counts.manifest, 1);
});

test("checker errors use only exact fixed reason classes and never copy attached diagnostics", t => {
  for (const [checkerError, expected] of [
    ["native stdout differs from the separate ordinary controls", "native_stdout_control_mismatch"],
    ["native stdout differs from the separate ordinary controls " + canary, "other_proof_rejection"],
    [canary.repeat(10000), "other_proof_rejection"]]) {
    const result = probe({ ...fixture(t), checkerError }), value = rejected(result);
    assert.equal(value.nativeWrite.outcome, "rejected"); assert.equal(value.nativeWrite.reason, expected);
    assert.equal(result.counts.manifest, 1); assert.equal(value.distribution.outcome, "unchanged");
  }
});

test("manifest comparisons and known integrity rejections remain independent of the native outcome", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const [manifestError, outcome] of [
    ["installed distribution file list differs from candidate", "changed"],
    ["distribution contains an unexpected symlink", "changed"],
    ["installed package differs from complete candidate distribution", "changed"],
    [canary, "unavailable"]]) {
    const result = probe({ ...fixture(t), checkerCrash: true, manifestError }), value = rejected(result);
    assert.equal(value.nativeWrite.outcome, "unavailable"); assert.equal(value.distribution.outcome, outcome);
    assert.equal(result.counts.manifest, 1);
  }
  const result = probe({ ...fixture(t), manifestCrash: true }), value = rejected(result);
  assert.equal(value.nativeWrite.outcome, "satisfied"); assert.equal(value.distribution.outcome, "unavailable");
});

test("malformed facts remain unavailable, counts and the serialized projection remain bounded", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const changedCount of [canary, null, true, -1, { [canary]: canary }]) {
    const value = rejected(probe({ ...fixture(t), changedCount }));
    assert.equal(value.nativeWrite.outcome, "unavailable"); assert.equal(value.distribution.outcome, "unchanged");
  }
  const value = rejected(probe({ ...fixture(t), changedCount: 10 ** 12 }));
  assert.equal(value.nativeWrite.stdoutBytes, 1_000_000_000); assert.equal(value.nativeWrite.countsCapped, true);
});

function transcript(fault: "none" | "marker" | "tool" | "frame"): Request {
  const item = (payload: Request): Request => ({ type: "response_item", payload });
  const inputs = [{ cmd: "/bin/bash -i", tty: true },
    { session_id: 37, chars: command + "\n" }, { session_id: 37, chars: "exit\n" }];
  const rollout: Request[] = [
    { type: "session_meta", payload: { id: canary, cli_version: "0.118.0", originator: "codex_exec", source: "exec", model_provider: "openrouter" } },
    { type: "turn_context", payload: { model, cwd: process.cwd() } },
    item({ type: "message", role: "user", content: [{ type: "input_text", text: prompt }] }),
  ];
  for (const [ordinal, args] of inputs.entries()) {
    const text = ordinal === 1 ? (fault === "marker" ? "GitHub Actions — compact evidence\n" : "original log rows\n") : "";
    rollout.push(item({ type: "function_call", name: ordinal ? "write_stdin" : "exec_command", call_id: "call" + ordinal,
      arguments: JSON.stringify(args) }), item({ type: "function_call_output", call_id: "call" + ordinal,
      output: "Wall time: 0.1 seconds\n" + (ordinal === 2 ? "Process exited with code 0" : "Process running with session ID 37") + "\nOutput:\n" + text }));
  }
  if (fault === "tool" || fault === "frame") rollout.push(
    item({ type: "function_call", name: canary, call_id: "call3", arguments: "{}" }),
    item({ type: "function_call_output", call_id: "call3", output: fault === "frame" ? canary :
      "Wall time: 0.1 seconds\nProcess exited with code 0\nOutput:\n" }));
  rollout.push(item({ type: "message", role: "assistant", content: [{ type: "output_text", text: "Compact evidence was unavailable." }] }));
  return { rollout, model, prompt, live: [{ type: "thread.started", thread_id: canary }, { type: "turn.started" },
    { type: "item.completed", item: { type: "agent_message", text: "Compact evidence was unavailable." } },
    { type: "turn.completed", usage: { input_tokens: 100, output_tokens: 20 } }] };
}

test("real transcript rejects partial compact markers and extra tools even when independent write checks succeed", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const fault of ["marker", "tool", "frame"] as const) {
    const result = probe({ ...fixture(t), transcript: transcript(fault) }), value = rejected(result);
    assert.equal(result.originalWasProofError, true); assert.equal(value.nativeWrite.outcome, "satisfied");
    assert.equal(value.transcriptAccepted, false); assert.equal(result.counts.model, 1);
  }
  const valid = probe({ ...fixture(t), transcript: transcript("none") });
  assert.equal(valid.returned, true); assert.equal(valid.receipt.nativeWriteObservation, undefined);
  assert.deepEqual(valid.counts, { scope: 0, native: 0, manifest: 0, model: 1 });
});
