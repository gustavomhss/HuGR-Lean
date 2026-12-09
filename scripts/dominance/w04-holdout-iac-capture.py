#!/usr/bin/env python3
"""Independent local-only indexed/nested IaC report holdout."""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("iac_original_capture", Path(__file__).with_name("w04-iac-capture.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
ENGINES = base.ENGINES
digest = base.digest
write_json = base.write_json
BINARY_PINS = {
    "terraform": "268000fca5c61021c6396893d9483007ba589ad9d0aaccbd7dfa8c78bf7dbe23",
    "tofu": "4992ae70229879884b7e68f456494b5e5fc6938719e0c1f724af1a88223f67ea",
}
SCENARIOS = {"indexed": (26, 26, 8, 5, 4, 4, 9), "nested": (30, 30, 9, 6, 6, 6, 9)}


def quoted(s):
    return json.dumps(s, ensure_ascii=False, separators=(",", ":"))


def key(i):
    return ["part", "entry space", "café", "雪"][i % 4] + "-" + str(i).zfill(2)


def entry(i, family, changed=False, replaced=False):
    payload = {
        "record": family + ":" + str(i),
        "kind": ["shipment", "return", "stock", "reservation"][i % 4],
        "location": ["porto", "São Paulo", "東京"][i % 3],
        "amount": 20 + i * 3 + (11 if changed else 0),
        "active": i % 5 != 0,
        "attributes": {"source": "local fixture", "cycle": 12, "validated": True},
        "units": [{"slot": j, "quantity": i + j, "unit": "piece"} for j in range(1 + i % 3)],
    }
    if i % 4 == 0:
        payload["note"] = "recebimento confirmado"
    if i % 6 == 0:
        payload["ratio"] = 1.125
    return {"input": payload, "triggers_replace": 2 if replaced else 1}


def keyed(family, n, updates, replacements, deletes, creates, modified):
    result = {}
    for i in range(n + (creates if modified else 0)):
        if modified and n - deletes <= i < n:
            continue
        result[key(i)] = entry(i, family, modified and i < updates,
                               modified and updates <= i < updates + replacements)
    return result


def resource_decl(expr):
    return {"for_each": expr, "input": "${each.value.input}",
            "triggers_replace": "${each.value.triggers_replace}"}


def build(scenario, modified):
    files = {}
    expected = {}
    if scenario == "indexed":
        count_entries = [entry(i, "counted", modified and i < 4, modified and 4 <= i < 6)
                         for i in range(10 if modified else 12)]
        entries = keyed("keyed", 14, 4, 3, 2, 4, modified)
        files["main.tf.json"] = {
            "locals": {"count_entries": count_entries, "key_entries": entries},
            "resource": {"terraform_data": {
                "counted": {"count": len(count_entries),
                            "input": "${local.count_entries[count.index].input}",
                            "triggers_replace": "${local.count_entries[count.index].triggers_replace}"},
                "keyed": resource_decl("${local.key_entries}"),
            }}
        }
        for i, e in enumerate(count_entries):
            expected[f"terraform_data.counted[{i}]"] = e
        for k, e in entries.items():
            expected["terraform_data.keyed[" + quoted(k) + "]"] = e
    else:
        zones = {z: keyed(z, 10, 3, 2, 2, 2, modified) for z in ("north", "south", "edge")}
        files["main.tf.json"] = {"module": {"fleet": {"source": "./modules/fleet", "zones": zones}}}
        files["modules/fleet/main.tf.json"] = {
            "variable": {"zones": {}},
            "module": {"zone": {"source": "./zone", "for_each": "${var.zones}", "entries": "${each.value}"}}
        }
        files["modules/fleet/zone/main.tf.json"] = {
            "variable": {"entries": {}},
            "resource": {"terraform_data": {"record": resource_decl("${var.entries}")}}
        }
        for zone, entries in zones.items():
            for k, e in entries.items():
                address = "module.fleet.module.zone[" + quoted(zone) + "].terraform_data.record[" + quoted(k) + "]"
                expected[address] = e
    return files, expected


def truth_for(scenario, before, after):
    actions = {}
    for address in sorted(set(before) | set(after)):
        a, b = before.get(address), after.get(address)
        actions[address] = (["create"] if a is None else ["delete"] if b is None else
                            ["delete", "create"] if a["triggers_replace"] != b["triggers_replace"] else
                            ["update"] if a["input"] != b["input"] else ["no-op"])
    n0, n1, upd, repl, remove, add, same = SCENARIOS[scenario]
    assert (len(before), len(after)) == (n0, n1)
    for action, count in [(["update"], upd), (["delete", "create"], repl), (["delete"], remove),
                          (["create"], add), (["no-op"], same)]:
        assert sum(x == action for x in actions.values()) == count, (scenario, action, actions)
    return {"before": before, "after": after, "actions": actions,
            "summary": {"add": add + repl, "change": upd, "remove": remove + repl}}


def install_files(root, files):
    for name, data in files.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        write_json(path, data)


def resources(document, field):
    result = {}
    modules = []
    def walk(node, parent=None):
        address = node.get("address")
        if parent is not None:
            assert isinstance(address, str) and address
            modules.append(address)
        for r in node.get("resources", []):
            addr = r["address"]
            assert addr not in result and r["type"] == "terraform_data" and r["mode"] == "managed"
            if address:
                assert addr.startswith(address + ".")
            result[addr] = r
        for child in node.get("child_modules", []):
            walk(child, node)
    walk(document[field]["root_module"])
    assert len(set(modules)) == len(modules)
    return result, modules


def check_values(row, expected, state=False):
    assert row["input"] == expected["input"], (row["input"], expected["input"])
    assert row["triggers_replace"] == expected["triggers_replace"]
    if state:
        assert row["output"] == expected["input"]
        assert isinstance(row["id"], str) and row["id"]


def verify_state(raw, truth, scenario):
    doc = json.loads(raw)
    observed, modules = resources(doc, "values")
    assert set(observed) == set(truth["before"]), (list(observed), list(truth["before"]))
    assert bool(modules) == (scenario == "nested")
    for a, r in observed.items():
        check_values(r["values"], truth["before"][a], state=True)
    return {"addresses": sorted(observed), "modules": modules, "formatVersion": doc["format_version"]}


def verify_plan(raw, truth, scenario):
    doc = json.loads(raw)
    observed, modules = resources(doc, "planned_values")
    assert set(observed) == set(truth["after"])
    assert bool(modules) == (scenario == "nested")
    for a, r in observed.items():
        check_values(r["values"], truth["after"][a])
    changes = {}
    for row in doc.get("resource_changes", []):
        a, c = row["address"], row["change"]
        assert a in truth["actions"] and a not in changes
        assert row["type"] == "terraform_data" and row["mode"] == "managed"
        assert c["actions"] == truth["actions"][a], (a, c["actions"], truth["actions"][a])
        if a in truth["before"]:
            check_values(c["before"], truth["before"][a])
        if a in truth["after"]:
            check_values(c["after"], truth["after"][a])
        changes[a] = c["actions"]
    assert {a: c for a, c in changes.items() if c != ["no-op"]} == {
        a: c for a, c in truth["actions"].items() if c != ["no-op"]}
    assert all(truth["actions"][a] == ["no-op"] for a in set(truth["actions"]) - set(changes))
    return {"addresses": sorted(observed), "modules": modules, "actions": changes,
            "formatVersion": doc["format_version"]}


def verify_events(raw, truth):
    report = base.verify_stream(raw, truth)
    events = [json.loads(line) for line in raw.splitlines()]
    assert events[-1]["type"] == "change_summary"
    observed = {}
    for r in events:
        if r["type"] != "planned_change":
            continue
        a = r["change"]["resource"]["addr"]
        assert a not in observed
        observed[a] = r["change"]["action"]
    expected = {a: "replace" if len(c) == 2 else c[0] for a, c in truth["actions"].items() if c != ["no-op"]}
    assert observed == expected, (observed, expected)
    return {**report, "actions": observed}


def execute(capture):
    scenario, engine, root, out = capture.scenario, capture.engine, capture.root, capture.out
    version = json.loads(capture.run(["version", "-json"]))
    assert (version.get("terraform_version") or version.get("tofu_version")) == ENGINES[engine]
    before_files, before = build(scenario, False)
    after_files, after = build(scenario, True)
    truth = truth_for(scenario, before, after)
    stem = engine + "-" + scenario
    write_json(out / (stem + "-before-files.json"), before_files)
    write_json(out / (stem + "-after-files.json"), after_files)
    write_json(out / (stem + "-expected.json"), truth)
    install_files(root, before_files)
    capture.run(["init", "-input=false", "-backend=false", "-no-color"])
    capture.run(["apply", "-input=false", "-auto-approve", "-refresh=false", "-lock=false", "-no-color"])
    state = root / "terraform.tfstate"
    state_sha = digest(state.read_bytes())
    raw, row = capture.run(["show", "-json"], "state")
    row["oracle"] = verify_state(raw, truth, scenario)
    install_files(root, after_files)
    raw, row = capture.run(["plan", "-input=false", "-refresh=false", "-lock=false", "-json", "-out=change.plan"], "events")
    row["oracle"] = verify_events(raw, truth)
    raw, row = capture.run(["show", "-json", "change.plan"], "plan")
    row["oracle"] = verify_plan(raw, truth, scenario)
    assert digest(state.read_bytes()) == state_sha
    if scenario == "indexed":
        # Actual CLI negative control in the same isolated, initialized local workspace.
        invalid = after_files["main.tf.json"]
        invalid["resource"]["terraform_data"]["invalid_control"] = {"input": "${var.nonexistent_control}"}
        write_json(root / "main.tf.json", invalid)
        argv = ["plan", "-input=false", "-refresh=false", "-lock=false", "-json"]
        r = subprocess.run([str(capture.binary), *argv], cwd=root, env=capture.env, stdin=subprocess.DEVNULL,
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180, check=False)
        ident = engine + "-indexed-diagnostic"
        (out / (ident + ".stdout")).write_bytes(r.stdout)
        (out / (ident + ".stderr")).write_bytes(r.stderr)
        control = {"id": ident, "engine": engine, "scenario": scenario, "operation": "diagnostic",
                   "eligible": False, "state": "CONTROL", "invocations": 1, "argv": [engine, *argv],
                   "exit": r.returncode, "stdout": ident + ".stdout", "stderr": ident + ".stderr",
                   "stdoutBytes": len(r.stdout), "stderrBytes": len(r.stderr), "stdoutSha": digest(r.stdout),
                   "stderrSha": digest(r.stderr)}
        capture.rows.append(control)
        assert r.returncode > 0
        events = [json.loads(line) for line in r.stdout.splitlines()]
        assert any(e.get("type") == "diagnostic" and e.get("@level") == "error" for e in events)
        assert digest(state.read_bytes()) == state_sha
    return {"engine": engine, "scenario": scenario, "version": version, "stateSha": state_sha,
            "setup": capture.setup, "binarySha": digest(capture.binary.read_bytes())}


def main():
    out, binaries = [Path(x).resolve() for x in sys.argv[1:]]
    out.mkdir(parents=True, exist_ok=True)
    cases, recipes, failures = [], [], []
    for engine in ENGINES:
        binary = binaries / engine
        assert digest(binary.read_bytes()) == BINARY_PINS[engine]
        for scenario in SCENARIOS:
            with tempfile.TemporaryDirectory(prefix="lean-iac-holdout-") as tmp:
                c = base.Capture(engine, binary, Path(tmp), out, scenario)
                try:
                    recipes.append(execute(c))
                except Exception as error:
                    failures.append({"engine": engine, "scenario": scenario, "error": str(error), "setup": c.setup})
                cases.extend(c.rows)
    write_json(out / "captures.json", {"schema": "hugr-lean/dominance/w04-iac-holdout/1",
               "candidate": os.environ.get("GITHUB_SHA"), "versions": ENGINES,
               "recipes": recipes, "cases": cases, "failures": failures,
               "scope": "local controlled indexed/nested builtin resources"})
    print(json.dumps({"captures": len(cases), "failures": failures}, ensure_ascii=False))
    return int(bool(failures) or len(cases) != 14)


if __name__ == "__main__":
    raise SystemExit(main())
