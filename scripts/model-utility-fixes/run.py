#!/usr/bin/env python3
"""Focused candidate replay; delegates request, grading and task logic to pinned #248."""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import signal
import stat
import subprocess
import sys
import time

AUDIT = "fc19ab2459ccaf0d40ac6f663a9174f25298563b"
HARNESS = "frozen-observation-fixes-v1"
MODEL = "meta/muse-ember-1.1:free"
PROFILE = "muse-meta-mandatory-reasoning-default-v1"
RUNNER = "c6abda864245a5de1dc1ca76cfd32a92a140d1fc07d50ff6ad2f6691aa1507b5"
RECONCILER = "0c7a095584add3cb93923749519497f2ee79141dc3b8f5aab2b2c9b962ddbd06"
FIXTURES = "docs/evidence/model-utility-080"
INPUT_HASHES = {"cases.json": "2b0e25a65fdb4e096a7a6a5735fcb4c7d05872870578f936f185c8f69ef67a67",
                "supplemental-cases.json": "2703bdc52a326657b9d6006c63b93f96d6f1a70545e839a37675861da79d56ff"}
IDS = ["structured-events", "native-curl-json-lexemes", "native-eslint-foreground",
       "summarize-shell-recall", "summarize-read-recall", "summarize-webfetch-recall", "profile-eslint", "structured-table",
       "native-curl-json-no-collision", "structured-events-published", "native-curl-json-lexemes-published"]
SETTINGS = {"harness": HARNESS, "auditSource": AUDIT, "model": MODEL, "provider": "Meta",
            "inferenceConfigVersion": PROFILE, "nativeActivationClaim": False, "repetitions": 3,
            "maximumCallsPerTask": 3, "maximumRequests": 198, "maximumKnownTokens": 750000, "maximumSeconds": 2700,
            "minimumRequestSpacingSeconds": 3.1, "requestTimeoutSeconds": 90, "maximumInFlight": 1, "clientHTTPRetries": 0,
            "frozenHarnessSha256": RUNNER, "frozenReconcilerSha256": RECONCILER}
REJECTION = "Recovery unavailable: receipt or line range was not supplied by this observation."
TOOL = {"type": "function", "function": {"name": "recall", "description":
        "Read original evidence using an explicit hugr-lean recall receipt printed in an observation.",
        "parameters": {"type": "object", "properties": {"id": {"type": "string"},
        "lines": {"type": "string", "description": "Optional inclusive original physical line range A-B; exclusive with find."},
        "find": {"type": "string", "description": "Optional case-sensitive literal text, 1-256 UTF-8 bytes with no newlines; exclusive with lines. Returns JSON containing matching original physical line ranges with two context lines. Results may be truncated; line numbers include original wrappers and prefixes."}},
        "required": ["id"], "additionalProperties": False}}}


def sha(data):
    return hashlib.sha256(data if isinstance(data, bytes) else data.encode()).hexdigest()


def unique(items):
    out = {}
    for key, value in items:
        if key in out:
            raise ValueError("duplicate JSON key")
        out[key] = value
    return out


def decode(text):
    return json.loads(text, object_pairs_hook=unique,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError("nonfinite JSON")))


def read(path):
    return decode(path.read_bytes())


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n")


def checked_module(path, expected):
    if sha(path.read_bytes()) != expected:
        raise ValueError("pinned module hash mismatch: " + path.name)
    spec = importlib.util.spec_from_file_location("lean_fixes_" + path.stem.replace("-", "_"), path)
    module = importlib.util.module_from_spec(spec)
    previous = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = previous
    return module


def delegate(audit_root, name="run-muse-r2.py"):
    head = subprocess.run(["git", "-C", str(audit_root), "rev-parse", "HEAD"],
                          capture_output=True, text=True, check=True).stdout.strip()
    if head != AUDIT:
        raise ValueError("audit checkout is not the pinned commit")
    return checked_module(audit_root / "scripts/model-utility-080" / name,
                          RUNNER if name == "run-muse-r2.py" else RECONCILER)


def schedule():
    slots = []
    for rep in range(1, 4):
        shift = (rep - 1) * 7 % len(IDS)
        for case in IDS[shift:] + IDS[:shift]:
            for arm in (("native", "lean") if (IDS.index(case) + rep) % 2 else ("lean", "native")):
                slots.append({"case": case, "arm": arm, "repetition": rep})
    return slots


def validate_settings(plan):
    for key, expected in SETTINGS.items():
        if type(plan.get(key)) is not type(expected) or plan[key] != expected:
            raise ValueError("frozen setting changed: " + key)
    if "reasoning" in plan or "seed" in plan:
        raise ValueError("Meta mandatory default reasoning and absent seed required")
    if plan.get("caseIds") != IDS or plan.get("cases") != len(IDS) or plan.get("scheduledTasks") != schedule():
        raise ValueError("frozen case order or schedule changed")


def validate_cases(cases, audit_root):
    for file, expected_hash in INPUT_HASHES.items():
        if sha((audit_root / FIXTURES / file).read_bytes()) != expected_hash:
            raise ValueError("pinned input changed: " + file)
    originals = read(audit_root / FIXTURES / "cases.json") + read(audit_root / FIXTURES / "supplemental-cases.json")
    indexed = {c["id"]: c for c in originals}
    if [c["id"] for c in cases] != IDS:
        raise ValueError("case selection changed")
    for case in cases:
        base_id = case["id"].removesuffix("-published")
        holdout = base_id == "native-curl-json-no-collision"
        original = indexed["native-curl-json-lexemes" if holdout else base_id]
        native, expected = original["native"], dict(original["expected"])
        if holdout:
            native, count = re.subn(r'("literal"\s*:\s*)"@1"', r'\1"@99"', native)
            if count != 12:
                raise ValueError("holdout changed beyond declared 12 item literals")
            expected["literal"] = "@99"
        if (case["native"] != native or case["question"] != original["question"] or
                json.dumps(case["expected"], sort_keys=True) != json.dumps(expected, sort_keys=True)):
            raise ValueError("retained native/question/oracle changed: " + case["id"])
        if case["id"].endswith("-published") and case["lean"] != original["lean"]:
            raise ValueError("published diagnostic changed")
        if case["id"] in ("native-curl-json-lexemes", "native-eslint-foreground") and case["lean"] != native:
            raise ValueError("containment is not identity")


def validate_inputs(args, plan, cases, check_package=True):
    validate_settings(plan)
    validate_cases(cases, args.audit_root)
    for file, field in ((args.cases, "casesSha256"), (args.cases.parent / "provenance.json", "provenanceSha256"),
                        (args.cases.parent / "recovery-manifest.json", "recoveryManifestSha256"),
                        (Path(__file__), "executorSha256"), (Path(__file__).with_name("prepare.mjs"), "preparerSha256"),
                        (Path(__file__).with_name("reconcile.py"), "reconcilerSha256"),
                        (Path(__file__).with_name("test_harness.py"), "harnessTestsSha256")):
        if sha(file.read_bytes()) != plan.get(field):
            raise ValueError("frozen digest mismatch: " + field)
    provenance = read(args.cases.parent / "provenance.json")
    if provenance.get("auditSource") != AUDIT or provenance.get("candidateSource") != plan.get("source"):
        raise ValueError("source provenance mismatch")
    if not re.fullmatch(r"[a-f0-9]{40}", plan.get("source", "")):
        raise ValueError("candidate source commit missing")
    recorded = provenance["packages"]["candidate"]
    compact_json = lambda value: json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    if recorded.get("source") != plan["source"] or recorded.get("kind") != "unpublished-candidate":
        raise ValueError("candidate incorrectly attributed to published release")
    if sha(compact_json(recorded["files"])) != recorded.get("distributionSha256"):
        raise ValueError("candidate distribution manifest digest differs")
    if [row["case"] for row in provenance["replay"]] != IDS:
        raise ValueError("replay provenance selection differs")
    for case, row in zip(cases, provenance["replay"]):
        checks = {"nativeSha256": sha(case["native"]), "leanSha256": sha(case["lean"]),
                  "questionSha256": sha(case["question"]), "expectedSha256": sha(compact_json(case["expected"])),
                  "package": "published" if case["id"].endswith("-published") else "candidate"}
        if any(row.get(key) != value for key, value in checks.items()):
            raise ValueError("case replay provenance differs: " + case["id"])
    if check_package:
        actual = [{"path": str(p.relative_to(args.package)), "sha256": sha(p.read_bytes())}
                  for p in sorted((args.package / "dist").rglob("*")) if p.is_file()]
        if sorted(actual, key=lambda f: f["path"]) != sorted(recorded["files"], key=lambda f: f["path"]):
            raise ValueError("candidate installed distribution changed")
        if sha((args.package / "package.json").read_bytes()) != recorded["packageManifestSha256"]:
            raise ValueError("candidate package manifest changed")
    records = read(args.cases.parent / "recovery-manifest.json")
    recoverable = {c["id"]: c for c in cases if c.get("recovery")}
    if len(records) != len(recoverable) or {r["case"] for r in records} != set(recoverable):
        raise ValueError("recovery manifest selection differs")
    for record in records:
        path = args.cases.parent / record["path"]
        if not re.fullmatch(r"recovery/summarize-[a-z-]+/[a-f0-9]{32}\.json", record["path"]):
            raise ValueError("invalid raw record path")
        raw = read(path)
        if sha(path.read_bytes()) != record["recordSha256"] or sha(raw["text"]) != record["textSha256"]:
            raise ValueError("raw recovery identity changed")
        case = recoverable[record["case"]]
        if (record["rawId"] != case["recovery"]["rawId"] or raw["id"] != record["rawId"] or
                raw["text"] != case["native"] or case["recovery"]["original"] != case["native"] or
                record["path"] != case["recovery"]["directory"] + "/" + record["rawId"] + ".json"):
            raise ValueError("recovery record is not the frozen case original")
        if check_package and os.name == "posix" and (stat.S_IMODE(path.stat().st_mode) != 0o600 or stat.S_IMODE(path.parent.stat().st_mode) != 0o700):
            raise ValueError("RawStore ownership mode changed")
        if check_package and min(raw["expiresAt"], raw["createdAt"] + 7 * 86400000) <= time.time() * 1000 + 2820000:
            raise ValueError("raw record expires before the bounded campaign")
    return provenance


def recall_params(case, call):
    params = decode(call["function"]["arguments"])
    if (not isinstance(params, dict) or call["function"]["name"] != "recall" or
            params.get("id") != case.get("recovery", {}).get("rawId") or not params.get("id") or
            set(params) - {"id", "lines", "find"} or "lines" in params and "find" in params):
        raise ValueError("invalid recall identity or mutually exclusive options")
    if "lines" in params:
        if not isinstance(params["lines"], str) or not re.fullmatch(r"[1-9][0-9]*-[1-9][0-9]*", params["lines"]):
            raise ValueError("invalid original line range")
        if int(params["lines"].split("-")[0]) > int(params["lines"].split("-")[1]):
            raise ValueError("reversed original line range")
    if "find" in params:
        term = params["find"]
        if not isinstance(term, str) or not 1 <= len(term.encode()) <= 256 or any(c in term for c in "\r\n\0"):
            raise ValueError("invalid literal find")
    return params


def recall_command(params, package, cases_parent, directory):
    if not re.fullmatch(r"recovery/summarize-[a-z-]+", directory):
        raise ValueError("invalid recovery directory")
    command = ["node", str(package / "dist/cli/index.js"), "recall", params["id"], "--directory", str(cases_parent / directory)]
    for option in ("lines", "find"):
        if option in params:
            command += ["--" + option, params[option]]
    return command


def recover(case, call, args, area):
    stdout, stderr, content = b"", b"", REJECTION
    receipt = {"executed": False, "error": "invalid_or_unavailable_recall"}
    try:
        params = recall_params(case, call)
        command = recall_command(params, args.package, args.cases.parent, case["recovery"]["directory"])
        env = dict(os.environ)
        for key in ("OPENROUTER_API_KEY", "LEAN_OPENROUTER_NATIVE_TEST_KEY"):
            env.pop(key, None)
        started = time.monotonic()
        receipt = {"executed": True, "command": command, "lines": params.get("lines"), "find": params.get("find")}
        try:
            done = subprocess.run(command, capture_output=True, timeout=15, env=env)
            stdout, stderr = done.stdout, done.stderr
            receipt["exitCode"] = done.returncode
            content = stdout.decode("utf-8", errors="strict") if done.returncode == 0 else "Recovery unavailable: " + stderr.decode("utf-8", errors="replace")
        except subprocess.TimeoutExpired as error:
            stdout, stderr = error.stdout or b"", error.stderr or b""
            receipt.update(exitCode=None, errorType="TimeoutExpired")
            content = "Recovery unavailable: installed CLI timed out."
        receipt["elapsedSeconds"] = time.monotonic() - started
        if params.get("find") is not None and receipt.get("exitCode") == 0:
            result = decode(content)
            receipt["findResult"] = {k: result[k] for k in ("status", "totalLines", "matchedLines", "returnedMatchedLines", "contextLines", "truncated", "limit")}
            receipt["returnedRanges"] = [{k: row[k] for k in ("startLine", "endLine")} for row in result["ranges"]]
    except (ValueError, TypeError, KeyError, OSError, UnicodeError) as error:
        receipt["errorType"] = type(error).__name__
        if receipt["executed"]:
            content = "Recovery unavailable: installed CLI output could not be validated."
    (area / "stdout.bin").write_bytes(stdout); (area / "stderr.bin").write_bytes(stderr)
    (area / "tool-result.txt").write_text(content)
    receipt.update(stdoutSha256=sha(stdout), stderrSha256=sha(stderr), bytes=len(stdout), stderrBytes=len(stderr))
    save(area / "tool-receipt.json", receipt)
    return {"role": "tool", "tool_call_id": call["id"], "content": content}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("audit-root", "cases", "plan", "package", "output"):
        parser.add_argument("--" + name, required=True, type=Path)
    args = parser.parse_args()
    for name in ("audit_root", "cases", "plan", "package", "output"):
        setattr(args, name, getattr(args, name).resolve())
    runner = delegate(args.audit_root)
    cases, plan = read(args.cases), read(args.plan)
    validate_inputs(args, plan, cases)
    if plan["source"] == "0" * 40:
        raise ValueError("local preparation sentinel cannot execute provider calls")
    if args.output.exists() and any(args.output.iterdir()):
        raise ValueError("fresh execution directory required")
    args.output.mkdir(parents=True, exist_ok=True)
    save(args.output / "plan.json", plan)
    save(args.output / "runtime.json", {"packageDirectory": str(args.package), "casesDirectory": str(args.cases.parent),
        "executorSha256": sha(Path(__file__).read_bytes()), "frozenHarnessSha256": RUNNER, "tool": TOOL})
    runner.TOOL, runner.recover = TOOL, recover
    signal.signal(signal.SIGTERM, runner.interrupted)
    state = {"requests": 0, "knownTotalTokens": 0, "lastRequest": 0, "started": time.monotonic(), "ids": set()}
    result = {"status": "running", "harness": HARNESS, "nativeActivationClaim": False, "model": MODEL, "provider": "Meta",
              "casesSha256": plan["casesSha256"], "source": plan["source"], "run": os.environ.get("GITHUB_RUN_ID"), "clientHTTPRetries": 0}
    indexed = {case["id"]: case for case in cases}
    try:
        secret = os.environ.get("OPENROUTER_API_KEY", "")
        if not secret:
            raise RuntimeError("LEAN_OPENROUTER_NATIVE_TEST_KEY_unavailable")
        for slot in schedule():
            task = runner.run_task(indexed[slot["case"]], slot["arm"], slot["repetition"], args, secret, state, plan)
            print(json.dumps({k: task[k] for k in ("case", "arm", "repetition", "status", "knownUsage", "recalls", "answerRetries")}), flush=True)
            save(args.output / "execution.json", result)
        result["status"] = "completed"
    except KeyboardInterrupt:
        result["status"] = "stopped_by_user_signal"
    except (RuntimeError, AssertionError) as error:
        result.update(status="blocked", reason=str(error))
    finally:
        tasks = [read(p) for p in sorted(args.output.glob("tasks/*/*/task.json"))]
        receipts = [read(p) for p in args.output.glob("tasks/*/*/call-*/receipt.json")]
        result["tasks"] = [{k: t[k] for k in ("case", "arm", "repetition", "status", "correct", "completeAccounting", "knownUsage", "recalls", "answerRetries")} for t in tasks]
        attempted = {(t["case"], t["arm"], t["repetition"]) for t in tasks}
        result["unexecutedTasks"] = [s for s in schedule() if (s["case"], s["arm"], s["repetition"]) not in attempted]
        result["knownUsage"] = {k: sum(r["providerUsage"][k] for r in receipts if r.get("providerUsage")) for k in ("input", "output", "total")}
        result.update(requestsAttempted=state["requests"], knownTotalTokens=result["knownUsage"]["total"],
                      attemptsWithUnknownUsage=sum(r.get("providerUsage") is None for r in receipts), elapsedSeconds=time.monotonic()-state["started"])
        save(args.output / "execution.json", result)
        print(json.dumps({k: v for k, v in result.items() if k != "tasks"}), flush=True)
    return 0 if result["status"] == "completed" else 2


if __name__ == "__main__":
    raise SystemExit(main())
