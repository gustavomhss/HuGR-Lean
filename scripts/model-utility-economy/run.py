#!/usr/bin/env python3
"""Fresh focused replay composed from the immutable #250 fanout-eight executor."""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import signal
import stat
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
BASE = "172f2deac511aae6f9ddcef0c2c01fee7ae735af"
HARNESS = "frozen-observation-economy-v1"
REUSED = {"scripts/model-utility-fixes/" + name: digest for name, digest in {
    "run.py": "9f68aa96f4b885e0169e964c9f89eba6b65191def27754712c74e95e45fb9380",
    "run-continuation.py": "ae858adca4b21893bfd476f01921a9c827a2030823ed47d19880a671b95e2999",
    "reconcile.py": "525e9dd5580853c42033ad9bce2c0635c241860bc44d48f8dd572682d9b096ab",
    "reconcile-continuation.py": "c8091f22e0a0da275512359274712e0f39039f492067b21b1d587857bbdf8e07",
}.items()}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def reused(name):
    relative = "scripts/model-utility-fixes/" + name
    path = ROOT / relative
    require(hashlib.sha256(path.read_bytes()).hexdigest() == REUSED[relative], "reused module changed: " + name)
    spec = importlib.util.spec_from_file_location("economy_reused_" + name.replace("-", "_").replace(".", "_"), path)
    module = importlib.util.module_from_spec(spec)
    previous = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = previous
    return module


legacy = reused("run.py")
sha, read, save = legacy.sha, legacy.read, legacy.save
IDS = ["summarize-read-recall", "read-prefix-visible", "read-prefix-omitted",
       "native-curl-json-no-collision", "native-curl-json-lexemes"]
SETTINGS = {**legacy.SETTINGS, "schema": "hugr-lean/model-utility-economy-plan/v1", "harness": HARNESS,
            "baseSource": BASE, "maximumRequests": 90, "maximumKnownTokens": 250000,
            "maximumSeconds": 1800, "maximumToolCallsPerGeneration": 8}


def schedule():
    slots = []
    for rep in range(1, 4):
        shift = (rep - 1) * 7 % len(IDS)
        for case in IDS[shift:] + IDS[:shift]:
            for arm in (("native", "lean") if (IDS.index(case) + rep) % 2 else ("lean", "native")):
                slots.append({"case": case, "arm": arm, "repetition": rep})
    return slots


def load_modules(audit_root):
    task = reused("run-continuation.py")
    base, provider = task.load_modules(audit_root)
    return task, base, provider


def validate_cases(cases, audit_root):
    require([case["id"] for case in cases] == IDS, "case selection changed")
    for name, digest in legacy.INPUT_HASHES.items():
        require(sha((audit_root / legacy.FIXTURES / name).read_bytes()) == digest, "audit input changed: " + name)
    original = {case["id"]: case for name in legacy.INPUT_HASHES for case in read(audit_root / legacy.FIXTURES / name)}
    for case in cases:
        require(all(isinstance(case.get(key), str) for key in ("native", "lean", "question")), "case text missing")
        if case["id"].startswith("read-prefix-"):
            continue
        source = original["native-curl-json-lexemes" if case["id"] == "native-curl-json-no-collision" else case["id"]]
        native, expected = source["native"], dict(source["expected"])
        if case["id"] == "native-curl-json-no-collision":
            native, count = re.subn(r'("literal"\s*:\s*)"@1"', r'\1"@99"', native)
            require(count == 12, "JSON holdout substitution changed")
            expected["literal"] = "@99"
        require(case["native"] == native and case["question"] == source["question"]
                and json.dumps(case["expected"], sort_keys=True) == json.dumps(expected, sort_keys=True),
                "retained native/question/oracle changed: " + case["id"])
    source = original[IDS[0]]
    derived = source["native"]
    probes = (("previewVisiblePolicy", 25, "PV-025", 2, "west-fixture-1"),
              ("previewOmittedPolicy", 65, "PO-065", 6, "east-fixture-3"))
    for case, (name, line, batch, copies, region) in zip(cases[1:3], probes):
        declaration = f'{line}: export const {name} = {{ batch: "{batch}", minimumCopies: {copies}, region: "{region}" }};'
        derived, count = re.subn(r"(?m)^" + str(line) + r": [^\n]*$", declaration, derived)
        require(count == 1, "read probe source line changed")
        expected = {"path": source["expected"]["path"], "line": line, "batch": batch, "minimumCopies": copies, "region": region}
        require(case["question"] == source["question"].replace("auditPolicy", name)
                and json.dumps(case["expected"], sort_keys=True) == json.dumps(expected, sort_keys=True),
                "read probe question/oracle changed: " + case["id"])
    require(all(case["native"] == derived for case in cases[1:3]), "read probe declarations differ from the frozen derivation")


def validate_inputs(args, plan, cases, check_package=True):
    for key, expected in SETTINGS.items():
        require(type(plan.get(key)) is type(expected) and plan[key] == expected, "frozen setting changed: " + key)
    require(not {"reasoning", "seed"}.intersection(plan) and not any(key.startswith("prior") for key in plan),
            "fresh round requires default inference and no historical counters")
    require(plan.get("caseIds") == IDS and plan.get("cases") == len(IDS) and plan.get("scheduledTasks") == schedule(),
            "frozen case order or schedule changed")
    require(plan.get("reusedModules") == REUSED, "reused module manifest differs")
    for relative, digest in REUSED.items():
        require(sha((ROOT / relative).read_bytes()) == digest, "reused module changed: " + relative)
    validate_cases(cases, args.audit_root)
    for path, field in ((args.cases, "casesSha256"), (args.cases.parent / "provenance.json", "provenanceSha256"),
                        (args.cases.parent / "recovery-manifest.json", "recoveryManifestSha256"),
                        (Path(__file__), "executorSha256"), (Path(__file__).with_name("prepare.mjs"), "preparerSha256"),
                        (Path(__file__).with_name("reconcile.py"), "reconcilerSha256"),
                        (Path(__file__).with_name("test_economy.py"), "harnessTestsSha256")):
        require(sha(path.read_bytes()) == plan.get(field), "frozen digest mismatch: " + field)
    provenance = read(args.cases.parent / "provenance.json")
    require(re.fullmatch(r"[a-f0-9]{40}", plan.get("source", "")) is not None, "candidate source commit missing")
    require(provenance.get("auditSource") == legacy.AUDIT and provenance.get("baseSource") == BASE
            and provenance.get("candidateSource") == plan["source"], "source provenance mismatch")
    compact = lambda value: json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    recorded = provenance["packages"]["candidate"]
    require(recorded.get("source") == plan["source"] and recorded.get("kind") == "unpublished-candidate",
            "candidate package attribution differs")
    require(sha(compact(recorded["files"])) == recorded.get("distributionSha256"), "distribution manifest digest differs")
    require([row["case"] for row in provenance["replay"]] == IDS, "replay provenance selection differs")
    for case, row in zip(cases, provenance["replay"]):
        checks = {"nativeSha256": sha(case["native"]), "leanSha256": sha(case["lean"]),
                  "questionSha256": sha(case["question"]), "expectedSha256": sha(compact(case["expected"])), "package": "candidate"}
        require(all(row.get(key) == value for key, value in checks.items()), "replay provenance differs: " + case["id"])
    if check_package:
        actual = [{"path": path.relative_to(args.package).as_posix(), "sha256": sha(path.read_bytes())}
                  for path in sorted((args.package / "dist").rglob("*")) if path.is_file()]
        require(sorted(actual, key=lambda row: row["path"]) == sorted(recorded["files"], key=lambda row: row["path"]),
                "installed candidate distribution changed")
        require(sha((args.package / "package.json").read_bytes()) == recorded["packageManifestSha256"], "package manifest changed")
    records = read(args.cases.parent / "recovery-manifest.json")
    recoverable = {case["id"]: case for case in cases if case.get("recovery")}
    require(len(records) == len(recoverable) and {row["case"] for row in records} == set(recoverable), "recovery selection differs")
    for row in records:
        require(re.fullmatch(r"recovery/summarize-[a-z-]+/[a-f0-9]{32}\.json", row["path"]) is not None, "invalid raw record path")
        path, case = args.cases.parent / row["path"], recoverable[row["case"]]
        raw = read(path)
        require(sha(path.read_bytes()) == row["recordSha256"] and sha(raw["text"]) == row["textSha256"], "raw record digest differs")
        require(raw["id"] == row["rawId"] == case["recovery"]["rawId"] and raw["text"] == case["native"] == case["recovery"]["original"]
                and row["path"] == case["recovery"]["directory"] + "/" + row["rawId"] + ".json", "raw record does not match case")
        if check_package:
            require(os.name != "posix" or (stat.S_IMODE(path.stat().st_mode) == 0o600 and stat.S_IMODE(path.parent.stat().st_mode) == 0o700),
                    "RawStore ownership mode changed")
            require(min(raw["expiresAt"], raw["createdAt"] + 7 * 86400000) > time.time() * 1000 + (plan["maximumSeconds"] + 120) * 1000,
                    "raw record expires before the bounded round")
    return provenance


def runtime(plan, args, task):
    return {"packageDirectory": str(args.package), "casesDirectory": str(args.cases.parent), "tool": legacy.TOOL,
            "source": plan["source"], "executorSha256": plan["executorSha256"], "casesSha256": plan["casesSha256"],
            "reusedModules": REUSED, "maximumToolCallsPerGeneration": 8, **task.task_function_proof(args.audit_root)}


def execute(args, cases, plan, task, provider):
    require(plan["source"] != "0" * 40, "local preparation sentinel cannot call provider")
    require(not args.output.exists() or not any(args.output.iterdir()), "fresh execution directory required")
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "plan.json").write_bytes(args.plan.read_bytes())
    save(args.output / "runtime.json", runtime(plan, args, task))
    signal.signal(signal.SIGTERM, provider.interrupted)
    state = {"requests": 0, "knownTotalTokens": 0, "lastRequest": 0, "started": time.monotonic(), "ids": set()}
    result = {"status": "running", "harness": HARNESS, "source": plan["source"], "model": legacy.MODEL, "provider": "Meta",
              "casesSha256": plan["casesSha256"], "run": os.environ.get("GITHUB_RUN_ID"), "clientHTTPRetries": 0}
    indexed = {case["id"]: case for case in cases}
    try:
        secret = os.environ.get("OPENROUTER_API_KEY", "")
        if not secret:
            raise RuntimeError("LEAN_OPENROUTER_NATIVE_TEST_KEY_unavailable")
        for slot in plan["scheduledTasks"]:
            row = task.run_task(indexed[slot["case"]], slot["arm"], slot["repetition"], args, secret, state, plan)
            print(json.dumps({key: row[key] for key in ("case", "arm", "repetition", "status", "knownUsage", "recalls", "answerRetries")}), flush=True)
            save(args.output / "execution.json", result)
        result["status"] = "completed"
    except KeyboardInterrupt:
        result["status"] = "stopped_by_user_signal"
    except (RuntimeError, AssertionError) as error:
        result.update(status="blocked", reason=str(error))
    finally:
        tasks = [read(path) for path in sorted(args.output.glob("tasks/*/*/task.json"))]
        receipts = [read(path) for path in args.output.glob("tasks/*/*/call-*/receipt.json")]
        result["tasks"] = [{key: row[key] for key in ("case", "arm", "repetition", "status", "correct", "completeAccounting", "knownUsage", "recalls", "answerRetries")} for row in tasks]
        attempted = {(row["case"], row["arm"], row["repetition"]) for row in tasks if row["calls"]}
        result["unexecutedTasks"] = [slot for slot in plan["scheduledTasks"] if (slot["case"], slot["arm"], slot["repetition"]) not in attempted]
        known = {key: sum(row["providerUsage"][key] for row in receipts if row.get("providerUsage")) for key in ("input", "output", "total")}
        result.update(knownUsage=known, knownTotalTokens=known["total"], requestsAttempted=state["requests"],
                      attemptsWithUnknownUsage=sum(row.get("providerUsage") is None for row in receipts), elapsedSeconds=time.monotonic() - state["started"])
        save(args.output / "execution.json", result)
        print(json.dumps({key: value for key, value in result.items() if key != "tasks"}), flush=True)
    return 0 if result["status"] == "completed" else 2


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("audit-root", "cases", "plan", "package"):
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--check-only", action="store_true")
    args = parser.parse_args()
    for key, value in vars(args).items():
        if isinstance(value, Path):
            setattr(args, key, value.resolve())
    task, _, provider = load_modules(args.audit_root)
    cases, plan = read(args.cases), read(args.plan)
    validate_inputs(args, plan, cases)
    if args.check_only:
        print(json.dumps({"status": "verified-no-inference", "tasks": len(plan["scheduledTasks"]), "planSha256": sha(args.plan.read_bytes())}))
        return 0
    require(args.output is not None, "--output is required for execution")
    return execute(args, cases, plan, task, provider)


if __name__ == "__main__":
    raise SystemExit(main())
