#!/usr/bin/env python3
"""Capture real Terraform/OpenTofu reports using only isolated local terraform_data."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

ENGINES = {"terraform": "1.11.4", "tofu": "1.9.1"}
CASES = {
    "small": (1, 0, 0, 0, 0),
    "repeated": (32, 12, 4, 4, 4),
    "varied": (24, 8, 3, 3, 3),
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def config(scenario, modified):
    n, update, replace, delete, create = CASES[scenario]
    varied = scenario == "varied"
    values = {}
    for i in range(n + (create if modified else 0)):
        if modified and n - delete <= i < n:
            continue
        label = f"unit_{i:03d}"
        category = ["ledger", "catalog", "dispatch", "audit"][i % 4] if varied else "inventory"
        record = {
            "name": label, "category": category, "owner": "controlled-operations",
            "region": ["São Paulo", "東京", "côte", "delta"][i % 4] if varied else "central",
            "settings": {"retention_days": 30, "enabled": True, "replicas": 2,
                         "policy": "reconcile-and-report", "mode": "controlled"},
            "labels": {"managed_by": "dominance-fixture", "environment": "ci",
                       "component": category, "revision": "stable"},
            "inventory": [{"code": f"{category}-{j}", "quantity": 10 + j,
                           "unit": "records", "status": "available"} for j in range(3 + (i % 3 if varied else 0))],
            "quantity": 100 + i + (17 if modified and i < update else 0),
        }
        if varied and i % 3 == 0:
            record["optional"] = {"priority": i % 5, "note": "inventário controlado 雪"}
        if varied and i % 5 == 0:
            record["settings"]["enabled"] = False
        values[label] = {
            "input": record,
            "triggers_replace": {"revision": 2 if modified and update <= i < update + replace else 1,
                                 "component": category},
        }
    return {"resource": {"terraform_data": values}}


def expected(scenario):
    n, update, replace, delete, create = CASES[scenario]
    before = [f"terraform_data.unit_{i:03d}" for i in range(n)]
    after = [f"terraform_data.unit_{i:03d}" for i in range(n + create) if not n-delete <= i < n]
    actions = {}
    for i, address in enumerate(before):
        actions[address] = ["update"] if i < update else ["delete", "create"] if i < update + replace else ["delete"] if i >= n-delete else ["no-op"]
    for address in after:
        if address not in actions:
            actions[address] = ["create"]
    return {"before": before, "after": after, "actions": actions,
            "summary": {"add": create + replace, "change": update, "remove": delete + replace}}


def resource_map(value, field):
    root = value[field]["root_module"]
    assert not root.get("child_modules"), "unexpected nested module"
    items = root.get("resources", [])
    by_address = {}
    for r in items:
        assert r["type"] == "terraform_data" and r["mode"] == "managed"
        assert r["address"] not in by_address
        by_address[r["address"]] = r
    return by_address


def verify_state(raw, baseline, truth):
    state = json.loads(raw)
    assert isinstance(state["format_version"], str)
    items = resource_map(state, "values")
    assert set(items) == set(truth["before"]), "baseline address mismatch"
    for address, row in items.items():
        spec = baseline["resource"]["terraform_data"][address.split(".")[-1]]
        values = row["values"]
        assert values["input"] == spec["input"]
        assert values["output"] == spec["input"]
        assert values["triggers_replace"] == spec["triggers_replace"]
        assert isinstance(values["id"], str) and values["id"]
    return {"addresses": sorted(items), "formatVersion": state["format_version"]}


def verify_plan(raw, baseline, desired, truth):
    plan = json.loads(raw)
    assert isinstance(plan["format_version"], str)
    items = resource_map(plan, "planned_values")
    assert set(items) == set(truth["after"]), "planned address mismatch"
    observed = {}
    for entry in plan.get("resource_changes", []):
        address, change = entry["address"], entry["change"]
        assert entry["type"] == "terraform_data" and entry["mode"] == "managed"
        assert address not in observed and address in truth["actions"]
        action = change["actions"]
        assert action == truth["actions"][address], (address, action, truth["actions"][address])
        observed[address] = action
        label = address.split(".")[-1]
        if action != ["create"]:
            assert change["before"]["input"] == baseline["resource"]["terraform_data"][label]["input"]
        if action != ["delete"]:
            assert change["after"]["input"] == desired["resource"]["terraform_data"][label]["input"]
    assert {a: v for a, v in observed.items() if v != ["no-op"]} == {
        a: v for a, v in truth["actions"].items() if v != ["no-op"]}
    for address, row in items.items():
        assert row["values"]["input"] == desired["resource"]["terraform_data"][address.split(".")[-1]]["input"]
    return {"addresses": sorted(items), "actions": observed,
            "noOpOmitted": sorted(set(truth["actions"]) - set(observed)), "formatVersion": plan["format_version"]}


def verify_stream(raw, truth):
    lines = raw.splitlines()
    assert lines and raw.endswith(b"\n")
    events = [json.loads(line) for line in lines]
    assert events[0]["type"] == "version"
    assert all(isinstance(e.get("type"), str) for e in events)
    assert not any(e["type"] == "diagnostic" or e.get("@level") == "error" for e in events)
    summaries = [e["changes"] for e in events if e["type"] == "change_summary"]
    assert len(summaries) == 1, summaries
    assert summaries[0]["operation"] == "plan"
    for k, value in truth["summary"].items():
        assert summaries[0][k] == value, (k, summaries[0], truth["summary"])
    counts = {}
    for e in events:
        counts[e["type"]] = counts.get(e["type"], 0) + 1
    return {"eventTypes": counts, "changes": summaries[0], "records": len(events)}


class Capture:
    def __init__(self, engine, binary, root, out, scenario):
        self.engine, self.binary, self.root, self.out, self.scenario = engine, binary, root, out, scenario
        self.env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"),
                    "HOME": str(root / "home"), "TF_DATA_DIR": str(root / "tf-data"),
                    "TF_CLI_CONFIG_FILE": str(root / "empty.rc"),
                    "TF_IN_AUTOMATION": "1", "CHECKPOINT_DISABLE": "1",
                    "TF_INPUT": "0", "TOFU_INPUT": "0", "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8",
                    "TZ": "UTC"}
        (root / "home").mkdir()
        (root / "empty.rc").write_text("", encoding="utf-8")
        self.setup = []
        self.rows = []

    def run(self, args, capture=None):
        start = time.monotonic_ns()
        result = subprocess.run([str(self.binary), *args], cwd=self.root, env=self.env,
                                stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, timeout=180, check=False)
        receipt = {"argv": [self.engine, *args], "exit": result.returncode,
                   "elapsedMs": (time.monotonic_ns()-start)/1e6, "stdoutBytes": len(result.stdout),
                   "stderrBytes": len(result.stderr), "stdoutSha": digest(result.stdout),
                   "stderrSha": digest(result.stderr)}
        if capture:
            stem = f"{self.engine}-{self.scenario}-{capture}"
            stdout = stem + ".stdout"
            stderr = stem + ".stderr"
            (self.out / stdout).write_bytes(result.stdout)
            (self.out / stderr).write_bytes(result.stderr)
            row = {"id": stem, "engine": self.engine, "scenario": self.scenario, "operation": capture,
                   "eligible": self.scenario != "small", "invocations": 1,
                   "stdout": stdout, "stderr": stderr, "state": "CAPTURED", **receipt}
            self.rows.append(row)
            if result.returncode != 0 or result.stderr:
                row["state"] = "ERROR"
                raise RuntimeError(f"{stem}: native exit/stderr gate")
            return result.stdout, row
        self.setup.append(receipt)
        if result.returncode:
            stem = f"{self.engine}-{self.scenario}-setup-failure-{len(self.setup)}"
            (self.out / (stem+".stdout")).write_bytes(result.stdout)
            (self.out / (stem+".stderr")).write_bytes(result.stderr)
            raise RuntimeError(f"{stem}: exit {result.returncode}")
        return result.stdout

    def execute(self):
        version = json.loads(self.run(["version", "-json"]))
        observed = version.get("terraform_version") or version.get("tofu_version")
        assert observed == ENGINES[self.engine], (observed, ENGINES[self.engine])
        baseline, desired, truth = config(self.scenario, False), config(self.scenario, True), expected(self.scenario)
        stem = f"{self.engine}-{self.scenario}"
        write_json(self.out / (stem+"-baseline.json"), baseline)
        write_json(self.out / (stem+"-desired.json"), desired)
        write_json(self.out / (stem+"-expected.json"), truth)
        write_json(self.root / "main.tf.json", baseline)
        self.run(["init", "-input=false", "-backend=false", "-no-color"])
        self.run(["apply", "-input=false", "-auto-approve", "-refresh=false", "-lock=false", "-no-color"])
        state_file = self.root / "terraform.tfstate"
        state_sha = digest(state_file.read_bytes())
        raw, row = self.run(["show", "-json"], "state")
        row["oracle"] = verify_state(raw, baseline, truth)
        write_json(self.root / "main.tf.json", desired)
        raw, row = self.run(["plan", "-input=false", "-refresh=false", "-lock=false",
                             "-json", "-out=change.plan"], "events")
        row["oracle"] = verify_stream(raw, truth)
        raw, row = self.run(["show", "-json", "change.plan"], "plan")
        row["oracle"] = verify_plan(raw, baseline, desired, truth)
        assert digest(state_file.read_bytes()) == state_sha, "plan mutated baseline state"
        return {"engine": self.engine, "scenario": self.scenario, "version": version,
                "binarySha": digest(self.binary.read_bytes()), "stateSha": state_sha,
                "setup": self.setup, "cases": self.rows}


def main():
    output, binaries = [Path(x).resolve() for x in sys.argv[1:]]
    output.mkdir(parents=True, exist_ok=True)
    cases, recipes, failures = [], [], []
    for engine in ENGINES:
        binary = binaries / engine
        for scenario in CASES:
            with tempfile.TemporaryDirectory(prefix="lean-iac-local-") as tmp:
                c = Capture(engine, binary, Path(tmp), output, scenario)
                try:
                    receipt = c.execute()
                    recipes.append(receipt)
                except Exception as e:
                    failures.append({"engine": engine, "scenario": scenario, "error": str(e),
                                     "setup": c.setup})
                cases.extend(c.rows)
    manifest = {"schema": "hugr-lean/dominance/w04-iac-captures/1",
                "scope": "disposable local builtin terraform_data; no cloud", "candidate": os.environ.get("GITHUB_SHA"),
                "versions": ENGINES, "failures": failures, "recipes": recipes, "cases": cases}
    write_json(output / "captures.json", manifest)
    print(json.dumps({"captures": len(cases), "failures": failures}, ensure_ascii=False))
    return int(bool(failures) or len(cases) != 18)


if __name__ == "__main__":
    raise SystemExit(main())
