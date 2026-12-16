import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// Synthetic native-format records exercise the verifier, not OpenHands compatibility.
type Row = Record<string, any>;
const command = "gh run view 46908238911 --log --attempt 1 --repo jqlang/jq";
const model = "nvidia/nemotron-3.5-super-vl:free";
const prompt = "Run the exact native gh command once and report the six jobs as JSON.";
const receipt = "gh-actions:" + "a".repeat(32), digest = "b".repeat(64);
const view = "GitHub Actions — compact evidence\nWindows divergence; original step UNKNOWN STEP\n" +
  `[full output: hugr-lean recall ${receipt}]\n` +
  `[original: 123456 bytes; SHA-256 ${digest}; local retention up to 72 hours]\n`;
const timeoutMessage = "You may wait longer to see additional output by sending empty command '', " +
  'send other commands to interact with the current process, send keys ("C-c", "C-z", "C-d") ' +
  "to interrupt/kill the previous command before sending your new command, " +
  "or use the timeout parameter in terminal for future commands.";
const bridge = String.raw`
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path.cwd() / "scripts"))
import gh_actions_openhands_proof as proof
r = json.load(sys.stdin)
try:
    if r["kind"] == "decode":
        value = proof.strict_json(r["text"])
    elif r["kind"] == "answer-receipt":
        import contextlib, importlib.util, io, os, tempfile
        from types import SimpleNamespace
        from unittest.mock import patch
        spec = importlib.util.spec_from_file_location("smoke", Path.cwd() / "scripts/gh-actions-openhands-smoke.py")
        smoke = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(smoke)
        with tempfile.TemporaryDirectory(prefix="lean-answer-receipt-") as folder:
            root = Path(folder)
            home, area, evidence, source = (root / name for name in ("home", "area", "evidence", "source"))
            for path in (home, area, evidence, source / "fixtures/gh-actions"):
                path.mkdir(parents=True)
            console, lean, node = root / "openhands", root / "lean.js", root / "node"
            console.write_text("synthetic official entrypoint")
            candidate, original = "c" * 40, b"private original source must not be published\n"
            identifier = "gh-actions:" + "a" * 32
            digest = smoke.SHA(original)
            answer = r["answer"]
            answer["original_sha256"] = digest
            answer.update(r.get("recoveryAnswerOverrides", {}))
            observed = {"answer": answer, "receipt": identifier, "originalSHA256": digest,
                        "originalBytes": len(original), "modelView": r["view"]}
            oracle = {"script": r["script"], "renderedRows": 6, "renderedExcerpts": 6}
            (source / "fixtures/gh-actions/jq-mixed-script-expectation.json").write_text(json.dumps(r["expected"]))
            (evidence / "package-provenance.json").write_text(json.dumps({"source": candidate, "run": "1", "runAttempt": "1"}))
            raw = home / ".cache/hugr-lean/gh-actions"
            raw.mkdir(parents=True, mode=0o700)
            raw_file = raw / (identifier.removeprefix("gh-actions:") + ".json")
            raw_file.write_text("private recovery record"); raw_file.chmod(0o600)
            counters = {"distribution": 0, "host": 0}
            def distribution(_lean):
                counters["distribution"] += 1
                return {"sha256": ("different" if r.get("integrityFailure") and counters["distribution"] == 2 else "same")}
            def host(*args):
                counters["host"] += 1
                return {"verified": True, "manifestDigest": ("e" * 64 if r.get("hostIntegrityFailure") and counters["host"] == 3 else "d" * 64), "files": 2}
            def execute(argv, env, cwd):
                result = SimpleNamespace(returncode=0, stdout=b"", stderr=b"")
                if argv == [str(console), "--version"]: result.stdout = b"OpenHands CLI 1.16.0\n"
                elif argv == [str(node), "--version"]: result.stdout = b"v22.17.1\n"
                elif argv == [str(root / "gh"), "--version"]: result.stdout = b"gh version 2.79.0\n"
                elif argv[0] == "/usr/bin/ruby": result.stdout = b"synthetic Ruby\n"
                elif argv == [str(root / "tmux"), "-V"]: result.stdout = b"tmux 3.4\n"
                elif argv == [str(root / "tmux"), "-L", "openhands", "list-sessions"]: result.returncode = 1
                elif argv == ["git", "rev-parse", "HEAD"]: result.stdout = (candidate + "\n").encode()
                elif argv == [str(node), str(lean), "on"]: result.stdout = b"on\n"
                elif argv == [str(node), str(lean), "recall", identifier]: result.stdout = original
                elif len(argv) > 1 and argv[1] == str(source / "scripts/gh-actions-script-proof.mjs"):
                    result.stdout = json.dumps(oracle).encode()
                    if r.get("oracleFailure"): result.returncode = 1
                else: raise AssertionError("unexpected external boundary in controlled receipt test")
                return result
            real_is_file = Path.is_file
            env = {"HOME": str(home), "GITHUB_ACTIONS": "true", "CANDIDATE_SHA": candidate,
                   "GITHUB_RUN_ID": "1", "GITHUB_RUN_ATTEMPT": "1", "EVIDENCE_DIR": str(evidence),
                   "CAPTURE_DIR": str(area), "OPENROUTER_API_KEY": "synthetic-private-label-canary", "GH_TOKEN": "synthetic-github-canary"}
            with contextlib.ExitStack() as stack:
                for item in [patch.object(smoke, "ROOT", source), patch.object(Path, "home", return_value=home),
                    patch.object(Path, "is_file", lambda path: str(path) == "/usr/bin/ruby" or real_is_file(path)),
                    patch.object(smoke.platform, "system", return_value="Linux"), patch.object(smoke.platform, "machine", return_value="x86_64"),
                    patch.object(smoke.shutil, "which", side_effect=lambda name: str(root / name)),
                    patch.object(smoke, "verify_native_installation", side_effect=host),
                    patch.object(smoke.base, "execute", side_effect=execute),
                    patch.object(smoke.base, "distribution_manifest", side_effect=distribution),
                    patch.object(smoke.base, "controls", return_value={key: ((0, b"native", b""), {}) for key in ("pipe", "redirect")}),
                    patch.object(smoke, "installed_document_program", return_value="synthetic verified broker"),
                    patch.object(smoke, "installed_shell_expectation", return_value={}),
                    patch.object(smoke, "model_run", return_value=(observed, area / "trace")),
                    patch.object(smoke, "scoped_trace", return_value={}),
                    patch.object(smoke.base, "execution_progress", return_value={}),
                    patch.object(smoke, "openhands_admission_diagnostics", return_value={}),
                    patch.object(smoke, "native_trace_proof", return_value=(original, {"nativeExecutions": 1})),
                    patch.object(sys, "argv", ["smoke", "node", str(lean), "--openhands-bin", str(console)]),
                    patch.dict(os.environ, env, clear=True), contextlib.redirect_stdout(io.StringIO())]:
                    stack.enter_context(item)
                try: smoke.main()
                except SystemExit as error: exit_code = error.code
            saved = json.loads((evidence / "openhands-native-receipt.json").read_text())
            value = {"exitCode": exit_code, "receipt": saved, "checks": counters, "promptText": smoke.PROMPT,
                     "viewPublished": (evidence / "openhands-model-visible-first-screen.txt").exists()}
            assert "synthetic-private-label-canary" not in json.dumps(value)
            assert original.decode().strip() not in json.dumps(value)
    else:
        if r["kind"] == "files":
            rows, logs, metadata = proof.load_native_evidence(Path(r["conversations"]), Path(r["completions_dir"]),
                {Path(p) for p in r["before_conversations"]}, {Path(p) for p in r["before_completions"]}, r["started"], r["finished"])
        else:
            rows, logs, metadata = r["events"], r["completions"], r["metadata"]
        result = proof.transcript_proof(rows, logs, r["model"], Path(r["cwd"]), r["expected_prompt"],
            started=r["started"], finished=r["finished"], metadata=metadata)
        proof.validate_answer(result["answer"], r["script"], result["receipt"], result["originalSHA256"], r["expected"])
        value = {key: result[key] for key in ("receipt", "originalSHA256", "modelView", "tokens", "finalEventKind")}
        if r.get("includeContext"):
            value["nativeContext"] = result["nativeContext"]
    print(json.dumps({"accepted": True, "value": value}))
except Exception as error:
    print(json.dumps({"accepted": False, "errorType": type(error).__name__,
        "error": str(error) if isinstance(error, proof.ProofError) else "private native evidence rejected"}))
`;

function probe(request: Row): Row {
  const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", bridge], {
    input: JSON.stringify(request), encoding: "utf8", timeout: 10000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(child.error);
  assert.equal(child.status, 0);
  assert.equal(child.stderr, "", "private proof records must not reach stderr");
  return JSON.parse(child.stdout) as Row;
}

const text = (value: string): Row[] => [{ type: "text", text: value }];
const providerCall = (id: string, name: string, args: Row): Row => ({
  id, type: "function", function: { name, arguments: JSON.stringify(args) },
});
const nativeCall = (call: Row): Row => ({
  id: call.id, name: call.function.name, arguments: call.function.arguments, origin: "completion",
});

function answerFixture(): Row {
  const failedJobs = ["windows msvc", "windows mingw", "windows ucrt"];
  const siblingJobs = ["ubuntu gcc", "ubuntu clang", "macos clang"];
  const commands = ["./configure --enable-all-static", "make check"];
  const expected = { commands, failureBody: "##[error] exact café failure", siblingBody: "PASS: same test", failedJobs, siblingJobs, step: "UNKNOWN STEP" };
  const rows = (jobs: string[], body: string, start: number) => jobs.map((job, i) => ({ job, step: "UNKNOWN STEP", line: start + i, body }));
  const windows = rows(failedJobs, expected.failureBody, 400), siblings = rows(siblingJobs, expected.siblingBody, 700);
  return { expected, answer: { receipt, original_sha256: digest, commands, windows, siblings },
    script: { commands, locations: [...windows.map(row => ({ ...row, role: "failure", resultLines: [row.line] })),
      ...siblings.map(row => ({ ...row, role: "sibling", resultLines: [row.line] }))] } };
}

test("wrong recovery fields retain bounded diagnostics and remain failed after independent integrity gates", { skip: process.platform === "win32" ? "Requires POSIX file ownership, permissions and native process semantics" : false }, () => {
  const originalDigest = createHash("sha256").update("private original source must not be published\n").digest("hex");
  for (const field of ["receipt", "original_sha256"]) {
    const wrong = field === "receipt" ? "gh-actions:" + "d".repeat(32) : "d".repeat(64);
    const request: Row = { kind: "answer-receipt", view, ...answerFixture(), recoveryAnswerOverrides: { [field]: wrong } };
    const result = probe(request);
    assert.equal(result.accepted, true);
    const { receipt: saved, checks } = result.value;
    assert.equal(result.value.exitCode, 1);
    assert.equal(result.value.viewPublished, false);
    assert.equal(saved.status, "failed");
    assert.equal(saved.compactHarnessSupport, "pending");
    assert.equal(saved.proofStage, "model_answer");
    assert.equal(saved.error, "model did not reproduce the fresh observed receipt and digest");
    assert.equal(saved.independentOracle.renderedRows, 6);
    assert.equal(saved.recovery.byteExact, true);
    assert.equal(saved.recovery.originalSHA256, originalDigest);
    assert.equal(saved.firstView.bytes, Buffer.byteLength(view));
    assert.equal(saved.modelRecoveryDiagnostic.qualification, false);
    assert.equal(saved.modelRecoveryDiagnostic.rawAnswerUploaded, false);
    assert.equal(saved.modelRecoveryDiagnostic.status, "observed");
    for (const key of ["receipt", "original_sha256"]) {
      const shape = saved.modelRecoveryDiagnostic.fields[key];
      assert.equal(shape.present, true);
      assert.equal(shape.jsonType, "string");
      assert.equal(shape.characters, key === "receipt" ? receipt.length : 64);
      assert.equal(shape.charactersCapped, false);
      assert.equal(shape.canonicalShape, true);
      assert.equal(shape.exactMatch, key !== field);
      assert.equal(shape.asciiWhitespaceOnlyDifference, false);
      assert.equal(shape.asciiCaseOnlyDifference, false);
    }
    assert.equal(JSON.stringify(saved.modelRecoveryDiagnostic).includes(wrong), false);
    for (const key of ["conversation", "trace"]) assert.equal(saved[key], undefined, key);
    assert.deepEqual(saved.qualificationAxes, { nativeDelivery: "passed", modelAnswer: "rejected" });
    assert.equal(saved.modelAnswerFailure, saved.error);
    assert.equal(saved.distributionUnchangedAfter, true);
    assert.equal(saved.harnessUnchangedAfter, true);
    assert.deepEqual(saved.hostInstallationAfter, saved.hostInstallationBefore);
    assert.equal(saved.nativeEvidenceVerifiedBeforeHostIntegrity, true);
    assert.deepEqual(checks, { distribution: 2, host: 3 });
  }
});

test("recovery shape classification never accepts trimmed, case-changed or wrapped values", { skip: process.platform === "win32" ? "Requires POSIX file ownership, permissions and native process semantics" : false }, () => {
  const originalDigest = createHash("sha256").update("private original source must not be published\n").digest("hex");
  const variants: [string, string, string][] = [
    ["receipt", ` ${receipt}\n`, "asciiWhitespaceOnlyDifference"],
    ["original_sha256", `\t${originalDigest} `, "asciiWhitespaceOnlyDifference"],
    ["receipt", receipt.toUpperCase(), "asciiCaseOnlyDifference"],
    ["original_sha256", originalDigest.toUpperCase(), "asciiCaseOnlyDifference"],
    ["receipt", receipt.slice("gh-actions:".length), "identifierOnlyMatch"],
    ["receipt", `hugr-lean recall ${receipt}`, "recallCommandOnlyMatch"],
    ["receipt", `[full output: hugr-lean recall ${receipt}]`, "fullOutputFooterOnlyMatch"],
  ];
  for (const [field, value, classification] of variants) {
    const result = probe({ kind: "answer-receipt", view, ...answerFixture(), recoveryAnswerOverrides: { [field]: value } });
    assert.equal(result.accepted, true);
    assert.equal(result.value.exitCode, 1);
    const saved = result.value.receipt;
    assert.equal(saved.status, "failed");
    assert.equal(saved.error, "model did not reproduce the fresh observed receipt and digest");
    assert.equal(saved.modelRecoveryDiagnostic.fields[field].exactMatch, false);
    assert.equal(saved.modelRecoveryDiagnostic.fields[field][classification], true);
    assert.equal(saved.distributionUnchangedAfter, true);
    assert.equal(saved.harnessUnchangedAfter, true);
    assert.deepEqual(saved.qualificationAxes, { nativeDelivery: "passed", modelAnswer: "rejected" });
  }
});

test("recovery diagnostics expose only bounded shapes even for private text and non-string fields", { skip: process.platform === "win32" ? "Requires POSIX file ownership, permissions and native process semantics" : false }, () => {
  const canary = "synthetic-private-label-canary";
  const variants: [unknown, string, number | null, boolean][] = [
    [canary, "string", canary.length, false], [canary.repeat(700), "string", 16 * 1024, true],
    [null, "null", null, false], [true, "boolean", null, false], [123, "number", null, false],
    [[canary], "array", null, false], [{ [canary]: canary }, "object", null, false],
  ];
  for (const [value, kind, characters, capped] of variants) {
    const result = probe({ kind: "answer-receipt", view, ...answerFixture(),
      recoveryAnswerOverrides: { receipt: value, original_sha256: value } });
    assert.equal(result.accepted, true);
    assert.equal(result.value.exitCode, 1);
    assert.equal(result.value.receipt.status, "failed");
    const diagnostic = result.value.receipt.modelRecoveryDiagnostic;
    for (const field of ["receipt", "original_sha256"]) {
      assert.equal(diagnostic.fields[field].jsonType, kind);
      assert.equal(diagnostic.fields[field].characters, characters);
      assert.equal(diagnostic.fields[field].charactersCapped, capped);
      assert.equal(diagnostic.fields[field].exactMatch, false);
      assert.equal(diagnostic.fields[field].canonicalShape, false);
      assert.equal(diagnostic.fields[field].asciiWhitespaceOnlyDifference, false);
      assert.equal(diagnostic.fields[field].asciiCaseOnlyDifference, false);
    }
    assert.ok(JSON.stringify(diagnostic).length < 1500);
    assert.equal(JSON.stringify(result.value.receipt).includes(canary), false);
    assert.equal(JSON.stringify(diagnostic).includes(createHash("sha256").update(canary).digest("hex")), false);
    assert.deepEqual(result.value.checks, { distribution: 2, host: 3 });
  }
  const missing: Row = { kind: "answer-receipt", view, ...answerFixture() };
  delete missing.answer.receipt;
  const result = probe(missing);
  assert.equal(result.accepted, true);
  assert.equal(result.value.exitCode, 1);
  assert.equal(result.value.receipt.error, "model answer schema differs");
  assert.equal(result.value.receipt.modelRecoveryDiagnostic.fields.receipt.present, false);
});

test("a wrong model label retains verified source facts with bounded counts and remains failed after independent integrity gates", { skip: process.platform === "win32" ? "Requires POSIX file ownership, permissions and native process semantics" : false }, () => {
  for (const group of ["windows", "siblings"]) for (const label of ["synthetic-private-label-canary", null]) {
    const request: Row = { kind: "answer-receipt", view, ...answerFixture() };
    request.answer[group][0].job = label;
    const result = probe(request);
    assert.equal(result.accepted, true);
    const { receipt: saved, checks } = result.value;
    assert.equal(result.value.exitCode, 1);
    assert.equal(result.value.viewPublished, false);
    assert.equal(saved.status, "failed");
    assert.equal(saved.compactHarnessSupport, "pending");
    assert.equal(saved.error, "model job attribution differs");
    assert.equal(saved.proofStage, "model_answer");
    assert.equal(saved.independentOracle.renderedRows, 6);
    assert.equal(saved.recovery.byteExact, true);
    assert.equal(saved.recovery.originalSHA256, saved.recovery.recoveredSHA256);
    assert.equal(saved.firstView.bytes, Buffer.byteLength(view));
    assert.deepEqual(saved.modelAnswerDiagnostic, { qualification: false, rawAnswerUploaded: false,
      group, expectedJobs: 3, returnedRows: 3, missingExpectedJobs: 1, unexpectedUniqueLabels: label === null ? 0 : 1,
      duplicateLabelRows: 0, invalidLabelRows: label === null ? 1 : 0,
      markerOnlySourceRows: 0, caseOnlySourceRows: 0, sourceRowsMatchedWithoutLabel: 3, distinctSourceJobsMatchedWithoutLabel: 3 });
    for (const key of ["conversation", "trace"]) assert.equal(saved[key], undefined, key);
    assert.deepEqual(saved.qualificationAxes, { nativeDelivery: "passed", modelAnswer: "rejected" });
    assert.equal(saved.modelAnswerFailure, saved.error);
    assert.equal(saved.distributionUnchangedAfter, true);
    assert.equal(saved.harnessUnchangedAfter, true);
    assert.deepEqual(saved.hostInstallationAfter, saved.hostInstallationBefore);
    assert.equal(saved.nativeEvidenceVerifiedBeforeHostIntegrity, true);
    assert.deepEqual(checks, { distribution: 2, host: 3 });
  }
});

test("duplicate model labels remain rejected and diagnostics never replace later source or integrity gates", { skip: process.platform === "win32" ? "Requires POSIX file ownership, permissions and native process semantics" : false }, () => {
  const duplicate: Row = { kind: "answer-receipt", view, ...answerFixture() };
  duplicate.answer.siblings[0] = { ...duplicate.answer.siblings[1] };
  const result = probe(duplicate);
  assert.equal(result.accepted, true);
  assert.equal(result.value.exitCode, 1);
  assert.deepEqual(result.value.receipt.modelAnswerDiagnostic, { qualification: false, rawAnswerUploaded: false,
    group: "siblings", expectedJobs: 3, returnedRows: 3, missingExpectedJobs: 1, unexpectedUniqueLabels: 0,
    duplicateLabelRows: 1, invalidLabelRows: 0,
    markerOnlySourceRows: 0, caseOnlySourceRows: 0, sourceRowsMatchedWithoutLabel: 3, distinctSourceJobsMatchedWithoutLabel: 2 });
  for (const failure of ["oracleFailure", "integrityFailure"]) {
    const failed = probe({ kind: "answer-receipt", view, ...answerFixture(), [failure]: true });
    assert.equal(failed.accepted, true);
    assert.equal(failed.value.exitCode, 1);
    assert.equal(failed.value.receipt.status, "failed");
    assert.equal(failed.value.receipt.distributionUnchangedAfter, undefined);
    assert.equal(failed.value.receipt.harnessUnchangedAfter, undefined);
    assert.equal(failed.value.receipt.modelAnswerDiagnostic, undefined);
    assert.equal(Boolean(failed.value.receipt.modelRecoveryDiagnostic), failure === "integrityFailure");
    assert.equal(failed.value.receipt.proofStage, failure === "oracleFailure" ? "source_oracle" : "installed_candidate_integrity");
    assert.equal(Boolean(failed.value.receipt.independentOracle), failure === "integrityFailure");
    assert.deepEqual(failed.value.checks, { distribution: failure === "integrityFailure" ? 2 : 1, host: 2 });
  }
  const passed = probe({ kind: "answer-receipt", view, ...answerFixture() });
  assert.equal(passed.accepted, true);
  assert.equal(passed.value.exitCode, 0);
  assert.equal(passed.value.receipt.status, "passed_compact_native_harness");
  assert.equal(passed.value.receipt.proofStage, "complete");
  assert.equal(passed.value.receipt.distributionUnchangedAfter, true);
  assert.equal(passed.value.receipt.harnessUnchangedAfter, true);
  assert.equal(passed.value.receipt.modelAnswerDiagnostic, undefined);
  assert.equal(passed.value.receipt.modelRecoveryDiagnostic.fields.receipt.exactMatch, true);
  assert.equal(passed.value.receipt.modelRecoveryDiagnostic.fields.original_sha256.exactMatch, true);
  assert.deepEqual(passed.value.checks, { distribution: 2, host: 3 });
  assert.deepEqual(passed.value.receipt.qualificationAxes, { nativeDelivery: "passed", modelAnswer: "passed" });
});

test("rejected answers cannot hide independent package or host integrity failures", { skip: process.platform === "win32" ? "Requires POSIX file ownership, permissions and native process semantics" : false }, () => {
  for (const failure of ["integrityFailure", "hostIntegrityFailure"]) {
    const request: Row = {kind:"answer-receipt", view, ...answerFixture(), [failure]:true};
    request.recoveryAnswerOverrides = {receipt: "hugr-lean recall " + receipt};
    const result = probe(request), saved = result.value.receipt;
    assert.equal(result.accepted,true);
    assert.equal(result.value.exitCode,1);
    assert.equal(result.value.viewPublished,false);
    assert.equal(saved.status,"failed");
    assert.equal(saved.compactHarnessSupport,"pending");
    assert.deepEqual(saved.qualificationAxes,{nativeDelivery:"failed",modelAnswer:"rejected"});
    assert.equal(saved.modelAnswerFailure,"model did not reproduce the fresh observed receipt and digest");
    assert.equal(saved.proofStage,failure==="integrityFailure"?"installed_candidate_integrity":"native_host_integrity");
    assert.equal(saved.harnessUnchangedAfter,undefined);
    assert.equal(saved.conversation,undefined);
    assert.equal(saved.trace,undefined);
    assert.deepEqual(result.value.checks,{distribution:2,host:failure==="integrityFailure"?2:3});
  }
});

test("marker-only and case-only diagnostics classify source-bound rows without accepting changed job labels", { skip: process.platform === "win32" ? "Requires POSIX file ownership, permissions and native process semantics" : false }, () => {
  for (const group of ["windows", "siblings"]) for (const mode of ["marker", "case", "combined"]) {
    const request: Row = { kind: "answer-receipt", view, ...answerFixture() };
    for (const [index, row] of request.answer[group].entries()) {
      row.job = mode === "case" ? row.job.toUpperCase() : `#${index + 1} ${mode === "combined" ? row.job.toUpperCase() : row.job}`;
    }
    const result = probe(request);
    assert.equal(result.accepted, true);
    assert.equal(result.value.exitCode, 1);
    const saved = result.value.receipt;
    assert.equal(saved.status, "failed");
    assert.equal(saved.error, "model job attribution differs");
    assert.deepEqual(saved.modelAnswerDiagnostic, { qualification: false, rawAnswerUploaded: false,
      group, expectedJobs: 3, returnedRows: 3, missingExpectedJobs: 3, unexpectedUniqueLabels: 3,
      duplicateLabelRows: 0, invalidLabelRows: 0,
      markerOnlySourceRows: mode === "marker" ? 3 : 0, caseOnlySourceRows: mode === "case" ? 3 : 0,
      sourceRowsMatchedWithoutLabel: 3, distinctSourceJobsMatchedWithoutLabel: 3 });
    assert.equal(saved.conversation, undefined);
    assert.equal(saved.harnessUnchangedAfter, true);
    assert.deepEqual(saved.qualificationAxes, { nativeDelivery: "passed", modelAnswer: "rejected" });
  }
});

test("label diagnostics require exact source bodies, steps and physical lines and cannot swap evidence between jobs", { skip: process.platform === "win32" ? "Requires POSIX file ownership, permissions and native process semantics" : false }, () => {
  for (const change of ["body", "step", "line", "line-type", "another-job"]) {
    const request: Row = { kind: "answer-receipt", view, ...answerFixture() };
    for (const [index, row] of request.answer.windows.entries()) row.job = `#${index + 1} ${row.job}`;
    const first = request.answer.windows[0];
    if (change === "body") first.body = "synthetic-private-label-canary";
    if (change === "step") first.step = "synthetic-private-label-canary";
    if (change === "line") first.line = 99999;
    if (change === "line-type") first.line = String(first.line);
    if (change === "another-job") first.line = request.answer.windows[1].line;
    const result = probe(request);
    assert.equal(result.accepted, true);
    assert.equal(result.value.exitCode, 1);
    const diagnostic = result.value.receipt.modelAnswerDiagnostic;
    assert.equal(diagnostic.markerOnlySourceRows, 2);
    assert.equal(diagnostic.caseOnlySourceRows, 0);
    assert.equal(diagnostic.sourceRowsMatchedWithoutLabel, change === "another-job" ? 3 : 2);
    assert.equal(diagnostic.distinctSourceJobsMatchedWithoutLabel, 2);
    assert.equal(JSON.stringify(result.value.receipt).includes("synthetic-private-label-canary"), false);
  }
});

test("the receipt pins a generic heading-reading prompt without supplying the expected public job labels", { skip: process.platform === "win32" ? "Requires POSIX file ownership, permissions and native process semantics" : false }, () => {
  const result = probe({ kind: "answer-receipt", view, ...answerFixture() });
  assert.equal(result.accepted, true);
  const promptText = result.value.promptText;
  assert.equal(result.value.receipt.promptSHA256, createHash("sha256").update(promptText).digest("hex"));
  assert.ok(promptText.includes("— #N JOB | STEP | L..."));
  assert.ok(promptText.includes("is not part of JOB"));
  const exampleJob = "EXAMPLE_JOB (example_arch)", exampleStep = "EXAMPLE_STEP";
  assert.ok(promptText.includes(`Fictional grammar example: "— #7 ${exampleJob} | ${exampleStep} | L20"`));
  assert.ok(promptText.includes(`gives job: "${exampleJob}"`));
  assert.ok(promptText.includes('Discard only the one leading block\nmarker "#N " before JOB; preserve JOB itself verbatim.'));
  assert.ok(promptText.includes("placeholders, not evidence for the answer"));
  const expected = JSON.parse(readFileSync(new URL("../fixtures/gh-actions/jq-mixed-script-expectation.json", import.meta.url), "utf8"));
  const sourceValues = [...expected.failedJobs, ...expected.siblingJobs, ...expected.commands,
    expected.failureBody, expected.siblingBody];
  for (const value of sourceValues) assert.equal(promptText.includes(value), false);
  for (const placeholder of [exampleJob, exampleStep]) assert.equal(JSON.stringify(expected).includes(placeholder), false);
});

function fixture(options: { poll?: boolean; finish?: boolean; started?: number; context?: boolean; stringContext?: boolean } = {}): Row {
  const started = options.started ?? 1800000000, cwd = process.cwd();
  const result: Row = { kind: "transcript", started, finished: started + 30, cwd, model, expected_prompt: prompt,
    events: [], completions: [], ...answerFixture(), metadata: { conversationId: "c".repeat(32), configuredModel: "openrouter/" + model,
      baseUrl: "https://openrouter.ai/api/v1", nativeToolCalling: true, agentKind: "Agent", executionStatus: "finished",
      workspace: { kind: "LocalWorkspace", working_dir: cwd }, completionFiles: [], evidenceSHA256: "d".repeat(64),
      newConversation: true, filesInsideProcessWindow: true, forceStringSerializer: options.stringContext ?? null } };
  let number = 0;
  function event(kind: string, source: string, value: Row): Row {
    const id = "00000000-0000-4000-8000-" + (++number).toString(16).padStart(12, "0");
    const item = { id, timestamp: new Date((started + number) * 1000).toISOString(), kind, source, ...value };
    result.events.push(item);
    return item;
  }
  const system = "You are the ordinary OpenHands agent.";
  const dynamic = options.context ? text("Workspace: " + cwd + "\nOperating system: Linux") : [];
  const extended = options.context ? text("\n<EXTRA_INFO>\nsynthetic-private-native-skill: inspect the supplied CI output.\n</EXTRA_INFO>") : [];
  event("SystemPromptEvent", "agent", { system_prompt: text(system)[0], tools: [], dynamic_context: dynamic[0] ?? null });
  event("MessageEvent", "user", { llm_message: { role: "user", content: text(prompt) }, extended_content: extended,
    activated_skills: options.context ? ["synthetic-private-native-skill"] : [], llm_response_id: null });
  const render = (blocks: Row[]): unknown => options.stringContext ? blocks.map(block => block.text).join("\n") : blocks;
  const history: Row[] = options.context ? [{ role: "system", content: render([...text(system), ...dynamic]) },
    { role: "user", content: render([...text(prompt), ...extended]) }] :
    [{ role: "system", content: system }, { role: "user", content: prompt }];
  function completion(message: Row, reason: string): string {
    const index = result.completions.length + 1, id = "generation-" + index;
    const timestamp = started + number + 0.9;
    result.completions.push({ messages: structuredClone(history), tools: [], kwargs: {}, timestamp,
      response: { id, model, usage: { prompt_tokens: 100, completion_tokens: 20 },
        choices: [{ index: 0, finish_reason: reason, message }] } });
    result.metadata.completionFiles.push(("openrouter/" + model).replaceAll("/", "__") +
      "-" + timestamp.toFixed(3) + "-" + index.toString(16).padStart(4, "0") + ".json");
    return id;
  }
  for (let index = 0; index < (options.poll ? 2 : 1); index++) {
    const pending = Boolean(options.poll) && index === 0, code = pending ? -1 : 0;
    const args: Row = { command: index === 0 ? command : "", timeout: 180, summary: "Read native logs", security_risk: "LOW" };
    if (index > 0) args.is_input = true;
    const call = providerCall("terminal-" + index, "terminal", args);
    const reply = { role: "assistant", content: null, tool_calls: [call] };
    const response = completion(reply, "tool_calls");
    const action = { kind: "TerminalAction", command: args.command, is_input: index > 0, reset: false, timeout: 180 };
    const ae = event("ActionEvent", "agent", { llm_response_id: response, tool_name: "terminal", tool_call_id: call.id,
      tool_call: nativeCall(call), thought: [], action });
    const content = pending ? "" : view.trimEnd();
    const suffix = pending ? "\n[The command timed out after 180.0 seconds. " + timeoutMessage + "]" :
      "\n[The command completed with exit code 0.]";
    const workingDir = pending ? "" : cwd, interpreter = pending ? "" : "/usr/bin/python3";
    event("ObservationEvent", "environment", { action_id: ae.id, tool_call_id: call.id, tool_name: "terminal",
      observation: { kind: "TerminalObservation", content: text(content), command: args.command, is_error: false, exit_code: code,
        timeout: false, metadata: { prefix: "", suffix, exit_code: code, working_dir: workingDir, py_interpreter_path: interpreter } } });
    const rendered = content + suffix + (workingDir ? "\n[Current working directory: " + workingDir + "]" : "") +
      (interpreter ? "\n[Python interpreter: " + interpreter + "]" : "") + (code === 0 ? "\n[Command finished with exit code 0]" : "");
    history.push(reply, { role: "tool", tool_call_id: call.id, name: "terminal", content: rendered });
  }
  const answer = JSON.stringify(result.answer);
  if (options.finish) {
    const call = providerCall("finish-0", "finish", { message: answer, summary: "Report observed evidence" });
    const response = completion({ role: "assistant", content: null, tool_calls: [call] }, "tool_calls");
    const ae = event("ActionEvent", "agent", { llm_response_id: response, tool_name: "finish", tool_call_id: call.id,
      tool_call: nativeCall(call), thought: [], action: { kind: "FinishAction", message: answer } });
    event("ObservationEvent", "environment", { action_id: ae.id, tool_call_id: call.id, tool_name: "finish",
      observation: { kind: "FinishObservation", is_error: false, content: text(answer) } });
  } else {
    const response = completion({ role: "assistant", content: answer }, "stop");
    event("MessageEvent", "agent", { llm_response_id: response, llm_message: { role: "assistant", content: text(answer) } });
  }
  return result;
}

function reject(change: (r: Row) => void, options: Parameters<typeof fixture>[0] = {}): Row {
  const r = fixture(options); change(r);
  const result = probe(r);
  assert.equal(result.accepted, false, "counterfeit native-consumption evidence was accepted");
  assert.equal(result.errorType, "ProofError", result.error);
  return result;
}

test("OpenHands proof binds native terminal output to a later real inference and strict source answer", () => {
  for (const finish of [false, true]) for (const poll of [false, true]) {
    const result = probe(fixture({ finish, poll }));
    assert.deepEqual(result, { accepted: true, value: { receipt, originalSHA256: digest, modelView: view,
      tokens: { input_tokens: poll ? 300 : 200, output_tokens: poll ? 60 : 40 },
      finalEventKind: finish ? "FinishAction" : "MessageEvent" } });
  }
});

test("ordinary native user extensions and system context bind to every provider input without publishing their text", () => {
  for (const stringContext of [false, true]) {
    const request = fixture({ context: true, stringContext, finish: true }); request.includeContext = true;
    const result = probe(request);
    assert.equal(result.accepted, true, result.error);
    const context = result.value.nativeContext;
    assert.equal(context.extendedContentBlocks, 1); assert.equal(context.activatedSkills, 1);
    assert.equal(context.systemDynamicBlocks, 1); assert.equal(context.providerInitialMessagesVerified, true);
    assert.equal(context.skillSourcePinned, false); assert.ok(context.extendedContentBytes > 0);
    for (const name of ["extendedContentSHA256", "activatedSkillsSHA256", "systemDynamicSHA256"]) {
      assert.match(context[name], /^[0-9a-f]{64}$/);
    }
    assert.ok(!JSON.stringify(result).includes("synthetic-private-native-skill"));
  }
});

test("native context must retain its exact source-defined block order, boundaries, and serialization", () => {
  reject(r => { r.events[1].extended_content[0].text += " changed"; }, { context: true });
  reject(r => { r.completions[0].messages[1].content.reverse(); }, { context: true });
  reject(r => {
    for (const completion of r.completions) completion.messages[1].content = text(
      completion.messages[1].content.map((block: Row) => block.text).join(""));
  }, { context: true });
  reject(r => { r.completions[1].messages[1].content.pop(); }, { context: true });
  reject(r => { r.completions[0].messages[0].content.pop(); }, { context: true });
  reject(r => { r.events[0].dynamic_context.text += " changed"; }, { context: true });
  reject(r => { r.completions[0].messages[1].content[1].role = "system"; }, { context: true });
  reject(r => { r.completions[0].messages[1].content[1].cache_control = { type: "private instructions" }; }, { context: true });
  reject(r => { r.metadata.forceStringSerializer = true; }, { context: true });
  reject(r => { r.completions[0].messages[1].content = prompt + r.events[1].extended_content[0].text; },
    { context: true, stringContext: true });
});

test("native context cannot replace the literal task or replay provider-generated initial messages", () => {
  reject(r => {
    r.events[1].llm_message.content = text("another task");
    for (const completion of r.completions) completion.messages[1].content[0].text = "another task";
  }, { context: true });
  for (const id of ["generation-1", "", 0, false]) {
    reject(r => { r.events[1].llm_response_id = id; }, { context: true });
  }
  reject(r => { r.events[1].timestamp = new Date((r.started - 50) * 1000).toISOString(); }, { context: true });
});

test("fresh recovery challenges cannot be planted in native skills, extensions, or dynamic system context", () => {
  for (const value of [receipt, digest]) {
    reject(r => {
      r.events[1].extended_content[0].text += value;
      for (const completion of r.completions) completion.messages[1].content[1].text += value;
    }, { context: true });
    reject(r => {
      r.events[0].dynamic_context.text += value;
      for (const completion of r.completions) completion.messages[0].content[1].text += value;
    }, { context: true });
    reject(r => { r.events[1].activated_skills.push(value); }, { context: true });
  }
});

test("native extension and skill metadata require bounded text schemas", () => {
  for (const value of [null, {}, "text", [{ type: "image", text: "hidden" }], [{ type: "text", text: 1 }],
    [{ type: "text", text: "x", role: "system" }], [{ type: "text", text: "x", cache_prompt: 0 }],
    text("x".repeat(128 * 1024)), Array.from({ length: 65 }, () => ({ type: "text", text: "" }))]) {
    reject(r => { r.events[1].extended_content = value; }, { context: true });
  }
  for (const value of [null, {}, "name", [1], [""], ["x".repeat(513)], Array.from({ length: 129 }, () => "name")]) {
    reject(r => { r.events[1].activated_skills = value; }, { context: true });
  }
  reject(r => { r.events[0].dynamic_context = { type: "image", text: "hidden" }; }, { context: true });
  reject(r => { r.metadata.forceStringSerializer = 0; }, { context: true });
});

test("raw provider command and tool name must already be literal before native normalization", () => {
  reject(r => { r.completions[0].response.choices[0].message.tool_calls[0].function.arguments = JSON.stringify({ command: "cat old.log" }); });
  reject(r => { r.completions[0].response.choices[0].message.tool_calls[0].function.name = "bash"; });
  reject(r => { r.events[2].tool_call.arguments = JSON.stringify({ command: "another command" }); });
  reject(r => { r.events[2].action.is_input = true; });
  reject(r => { r.events[2].action.reset = true; });
  reject(r => { r.events[2].action.is_input = 0; r.events[2].action.reset = 0; });
  reject(r => { r.events[2].tool_call.origin = "adapter"; });
  reject(r => { r.completions[0].response.choices[0].message.tool_calls.push(providerCall("extra", "file_editor", {})); });
});

test("provider and native event identities, source, sequence and usage must agree", () => {
  reject(r => { r.events[3].action_id = r.events[1].id; });
  reject(r => { r.events[3].tool_call_id = "other-call"; });
  reject(r => { r.events[3].source = "agent"; });
  reject(r => { r.events[2].source = "user"; });
  reject(r => { r.events[4].llm_response_id = "unrelated-response"; });
  reject(r => { r.events[3].id = r.events[2].id; });
  reject(r => { [r.events[2], r.events[3]] = [r.events[3], r.events[2]]; });
  reject(r => { r.completions[1].response.id = r.completions[0].response.id; });
  reject(r => { r.completions[1].response.choices[0].index = false; });
  reject(r => { r.completions[1].response.choices[0].message.tool_calls = {}; });
  reject(r => { r.completions[1].response.choices[0].message.function_call = { name: "shell", arguments: "{}" }; });
  reject(r => { r.completions[1].response.choices[0].message.function_call = {}; });
  for (const field of ["prompt_tokens", "completion_tokens"]) for (const value of [0, true, "100"]) {
    reject(r => { r.completions[1].response.usage[field] = value; });
  }
});

test("model configuration, terminal result consumption and exact initial task cannot be substituted", () => {
  reject(r => { r.metadata.configuredModel = "openrouter/other"; });
  reject(r => { r.metadata.nativeToolCalling = false; });
  reject(r => { r.metadata.baseUrl = "https://adapter.invalid/v1"; });
  reject(r => { r.metadata.workspace.working_dir = "/another/project"; });
  reject(r => { r.metadata.executionStatus = "error"; });
  reject(r => { r.completions[1].response.model = "different/model"; });
  reject(r => { r.metadata.completionFiles[1] = "different-model-1800000004.900-0002.json"; });
  reject(r => { r.completions[1].raw_response = r.completions[1].response; });
  reject(r => { r.completions[1].messages[3].content = "A substituted terminal result"; });
  reject(r => { r.completions[1].messages[3].tool_call_id = "old-call"; });
  reject(r => { r.completions[1].messages[3].name = "finish"; });
  reject(r => { r.completions[0].kwargs.model = "openrouter/other"; });
  reject(r => { r.completions[1].messages.pop(); });
  reject(r => { r.completions[0].messages.push({ role: "user", content: "Use precomputed evidence" }); });
  reject(r => { r.events[1].llm_message.content = text("different task"); });
  reject(r => { r.events[1].extended_content = text("extra instructions"); });
});

test("truncated, failed, incomplete or partial native observations never qualify", () => {
  reject(r => { r.events[3].observation.is_error = true; });
  reject(r => { r.events[3].observation.timeout = true; });
  reject(r => { r.events[3].observation.exit_code = 1; });
  reject(r => { r.events[3].observation.metadata.exit_code = true; });
  reject(r => { r.events[3].observation.content = text("<response clipped>" + view); });
  reject(r => { r.events[3].observation.metadata.prefix = "[Previous command outputs are truncated.]\n"; });
  reject(r => { r.events[3].observation.metadata.suffix = "unexpected-private-canary"; });
  reject(r => { r.events[3].observation.content = text(view.slice(0, 80)); }, { poll: true });
  reject(r => { r.events.splice(3, 1); });
  reject(r => { r.events.pop(); });
});

test("additional commands, tools, inferences and false finish events are rejected", () => {
  reject(r => {
    const args = { command, timeout: 180, summary: "Run again", security_risk: "LOW", is_input: true };
    const call = providerCall("terminal-1", "terminal", args);
    r.completions[1].response.choices[0].message.tool_calls = [call];
    r.events[4].tool_call = nativeCall(call); r.events[4].action.command = command;
  }, { poll: true });
  reject(r => { r.events[4].tool_name = "file_editor"; }, { finish: true });
  reject(r => { r.events[5].observation.content = text("altered answer"); }, { finish: true });
  reject(r => { r.events[4].action.message = "changed answer"; }, { finish: true });
  reject(r => { r.events[3].kind = "UserRejectObservation"; });
  reject(r => {
    r.completions.push({ ...r.completions[1], response: { ...r.completions[1].response, id: "unrelated" } });
    r.metadata.completionFiles.push(r.metadata.completionFiles[1].replace("0002.json", "0003.json"));
  });
});

test("freshness applies to native events, completion logs, and the unplanted receipt challenge", () => {
  reject(r => { r.events[2].timestamp = new Date((r.started - 50) * 1000).toISOString(); });
  reject(r => { r.completions[1].timestamp = r.started - 50; });
  reject(r => { r.completions[1].timestamp = r.started + 3; });
  reject(r => { r.metadata.newConversation = false; });
  reject(r => { r.metadata.filesInsideProcessWindow = false; });
  reject(r => { delete r.metadata.evidenceSHA256; });
  reject(r => {
    r.expected_prompt += " This receipt is known: " + receipt;
    r.events[1].llm_message.content = text(r.expected_prompt);
    for (const completion of r.completions) completion.messages[1].content = r.expected_prompt;
  });
  reject(r => { r.completions[0].tools = [{ description: "Use this known receipt " + receipt + " and digest " + digest }]; });
  reject(r => { r.completions[0].kwargs.extra_body = { prompt: "Use known receipt " + receipt }; });
  reject(r => { r.completions[0].response.choices[0].message.reasoning_content = "Known receipt: " + receipt; });
  reject(r => {
    r.answer.windows[0].line = 99999;
    const changed = JSON.stringify(r.answer);
    r.events[4].llm_message.content = text(changed);
    r.completions[1].response.choices[0].message.content = changed;
  });
});

// The real Linux SDK names completion logs using the literal model identifier,
// including the ":free" suffix. NTFS treats the colon as an alternate stream,
// not part of a filename. Exercise both positive and negative file-backed
// controls on POSIX; the in-memory transcript and strict JSON tests stay portable.
const nativeFilesOptions = { skip: process.platform === "win32"
  ? "Native OpenHands completion filenames contain a POSIX-only literal colon" : false };

function files(t: { after(fn: () => void): void }): Row {
  const root = mkdtempSync(join(tmpdir(), "lean-openhands-proof-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const r = fixture({ started: Date.now() / 1000 - 2 });
  r.kind = "files"; r.conversations = join(root, "conversations"); r.completions_dir = join(root, "completions");
  r.before_conversations = []; r.before_completions = [];
  const conversation = join(r.conversations, r.metadata.conversationId), eventDir = join(conversation, "events");
  mkdirSync(eventDir, { recursive: true }); mkdirSync(r.completions_dir);
  writeFileSync(join(conversation, "base_state.json"), JSON.stringify({ id: r.metadata.conversationId, execution_status: "finished",
    workspace: r.metadata.workspace, agent: { kind: "Agent", llm: { model: r.metadata.configuredModel,
      base_url: r.metadata.baseUrl, native_tool_calling: true, force_string_serializer: r.metadata.forceStringSerializer,
      log_completions: true, log_completions_folder: r.completions_dir } } }));
  r.events.forEach((event: Row, i: number) => writeFileSync(join(eventDir, "event-" + i.toString().padStart(5, "0") + "-" + event.id + ".json"), JSON.stringify(event)));
  r.completions.forEach((completion: Row, i: number) => writeFileSync(join(r.completions_dir, r.metadata.completionFiles[i]), JSON.stringify(completion)));
  r.eventDir = eventDir; r.conversation = conversation;
  return r;
}

test("bounded private reader binds a new native conversation and its complete event sequence", nativeFilesOptions, t => {
  const r = files(t);
  const positive = probe(r);
  assert.equal(positive.accepted, true, positive.error);
  r.before_conversations = [r.conversation];
  assert.equal(probe(r).accepted, false);
  r.before_conversations = [];
  rmSync(join(r.eventDir, "event-00003-" + r.events[3].id + ".json"));
  assert.equal(probe(r).accepted, false);
});

test("private reader rejects reused logs, duplicate native files and oversized state", nativeFilesOptions, t => {
  const r = files(t);
  r.before_completions = [join(r.completions_dir, r.metadata.completionFiles[0])];
  assert.equal(probe(r).accepted, false);
  r.before_completions = [];
  const extra = join(r.conversations, "e".repeat(32)); mkdirSync(extra);
  assert.equal(probe(r).accepted, false);
  rmSync(extra, { recursive: true });
  writeFileSync(join(r.conversation, "base_state.json"), Buffer.alloc(32 * 1024 * 1024 + 1, 32));
  assert.equal(probe(r).accepted, false);
});

test("private native files require UTF8 and matching indexed event identities", nativeFilesOptions, t => {
  const r = files(t), path = join(r.eventDir, "event-00003-" + r.events[3].id + ".json");
  writeFileSync(path, Buffer.from(JSON.stringify(r.events[3]), "utf16le"));
  assert.equal(probe(r).errorType, "ProofError");
  writeFileSync(path, JSON.stringify({ ...r.events[3], id: r.events[1].id }));
  assert.equal(probe(r).errorType, "ProofError");
});

test("strict native JSON rejects duplicate keys and non-finite values without echoing private input", () => {
  for (const input of ['{"secret":"synthetic-private-canary",}', '{"value":1,"value":2}', '{"value":NaN}']) {
    const result = probe({ kind: "decode", text: input });
    assert.equal(result.accepted, false); assert.equal(result.errorType, "ProofError");
    assert.equal(JSON.stringify(result).includes("synthetic-private-canary"), false);
  }
  assert.deepEqual(probe({ kind: "decode", text: '{"text":"a\u2028b\u0085c"}' }),
    { accepted: true, value: { text: "a\u2028b\u0085c" } });
});
