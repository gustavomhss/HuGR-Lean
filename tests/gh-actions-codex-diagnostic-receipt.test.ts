import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

// Exercise the actual main/error/publication path; external native execution is mocked.
const bridge = String.raw`
import importlib.util, io, json, os, sys, tempfile
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path.cwd() / "scripts"))
spec = importlib.util.spec_from_file_location("codex_smoke", Path.cwd() / "scripts/gh-actions-codex-smoke.py")
smoke = importlib.util.module_from_spec(spec)
spec.loader.exec_module(smoke)
request = json.load(sys.stdin)
if request.get("helper"):
    with tempfile.TemporaryDirectory(prefix="lean-helper-trust-anchor-") as directory:
        path = Path(directory) / "infocmp"
        path.write_bytes(b"fixed-helper-image")
        path.chmod(0o755)
        if request["helper"] == "symlink":
            link = Path(directory) / "link"
            link.symlink_to(path)
            path = link
        elif request["helper"] == "nonexecutable":
            path.chmod(0o644)
        elif request["helper"] == "oversized":
            with path.open("wb") as output:
                output.truncate(8 * 1024**2 + 1)
        elif request["helper"] == "missing":
            path.unlink()
        try:
            print(json.dumps({"accepted": True, "sha256": smoke.native_helper_expectation(path)}))
        except smoke.ProofError:
            print(json.dumps({"accepted": False}))
    sys.exit(0)
failure = smoke.ProofError("native fallback shell family executed an unexpected program")
if request["diagnostic"]:
    failure.nativeDiagnostic = request["diagnostic"]
def rejected(*args):
    # A proof can have observed bytes, yet still must never become a qualified pass.
    args[1]["inference"] = {"proofStage": "native_transcript_verified"}
    raise failure
with tempfile.TemporaryDirectory(prefix="lean-codex-diagnostic-publication-") as directory:
    root = Path(directory)
    capture, evidence = root / "capture", root / "evidence"
    capture.mkdir(mode=0o700)
    env = {"CAPTURE_DIR": str(capture), "EVIDENCE_DIR": str(evidence),
           "CANDIDATE_SHA": "a" * 40, "OPENROUTER_API_KEY": "private-provider-canary", "GH_TOKEN": "private-github-canary"}
    with patch.dict(os.environ, env), patch.object(smoke, "prove", side_effect=rejected), \
         patch.object(sys, "argv", ["smoke", "node", str(root / "lean"), "--codex-bin", str(root / "codex")]), \
         redirect_stdout(io.StringIO()) as output:
        try:
            smoke.main()
            raise AssertionError("main omitted its process status")
        except SystemExit as exit:
            code = exit.code
    print(json.dumps({"exitCode": code, "console": json.loads(output.getvalue()),
        "receipt": json.loads((evidence / "codex-native-receipt.json").read_text()),
        "published": sorted(path.name for path in evidence.iterdir()),
        "privateFoldersRemaining": len(list(capture.iterdir()))}))
`;

function run(diagnostic: Record<string, unknown> | null): any {
  const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", bridge], {
    input: JSON.stringify({ diagnostic }), encoding: "utf8", timeout: 10000,
  });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, "");
  for (const secret of ["private-provider-canary", "private-github-canary"]) assert.ok(!child.stdout.includes(secret));
  return JSON.parse(child.stdout);
}

test("a rejected native proof retains its bounded diagnosis without claiming a pass or publishing a view", () => {
  const diagnostic = { qualification: false, rawUploaded: false, successfulExecs: 1,
    scope: "rejected_native_exec_diagnostic", entries: [{ executableClass: "other", argvSHA256: "b".repeat(64) }] };
  const result = run(diagnostic);
  assert.equal(result.exitCode, 1);
  assert.equal(result.console.status, "failed");
  assert.equal(result.receipt.status, "failed");
  assert.equal(result.receipt.compactHarnessSupport, "pending");
  assert.equal(result.receipt.inference.proofStage, "native_transcript_verified");
  assert.deepEqual(result.receipt.nativeWriteDiagnostic, diagnostic);
  assert.equal(result.receipt.distributionUnchangedAfter, undefined);
  assert.equal(result.receipt.nativeFallback, undefined);
  assert.deepEqual(result.published, ["codex-native-receipt.json"]);
  assert.equal(result.privateFoldersRemaining, 0);
});

test("an earlier rejection does not invent a native-exec diagnosis", () => {
  const result = run(null);
  assert.equal(result.exitCode, 1);
  assert.equal(result.receipt.status, "failed");
  assert.equal(result.receipt.nativeWriteDiagnostic, undefined);
  assert.equal(result.receipt.distributionUnchangedAfter, undefined);
});

test("the helper trust anchor is captured from a bounded regular executable before observation", { skip: process.platform === "win32" ? "Requires POSIX file ownership, permissions and native process semantics" : false }, () => {
  function snapshot(helper: string): any {
    const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", bridge], {
      input: JSON.stringify({ helper }), encoding: "utf8", timeout: 10000,
    });
    assert.ifError(child.error);
    assert.equal(child.status, 0, child.stderr);
    assert.equal(child.stderr, "");
    return JSON.parse(child.stdout);
  }
  const accepted = snapshot("regular");
  assert.equal(accepted.accepted, true);
  assert.equal(accepted.sha256, createHash("sha256").update("fixed-helper-image").digest("hex"));
  for (const helper of ["symlink", "nonexecutable", "oversized"]) assert.equal(snapshot(helper).accepted, false);
  assert.deepEqual(snapshot("missing"), { accepted: true, sha256: null });
});
