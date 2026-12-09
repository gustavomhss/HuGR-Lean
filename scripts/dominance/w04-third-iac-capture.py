#!/usr/bin/env python3
"""Third IaC cohort: local-only real dependencies, modules and output values."""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("previous", Path(__file__).with_name("w04-holdout-iac-capture.py"))
previous = importlib.util.module_from_spec(spec)
spec.loader.exec_module(previous)
base = previous.base
ENGINES = previous.ENGINES
PINS = previous.BINARY_PINS
digest = base.digest
write_json = base.write_json
SCENARIOS = {"dependency": (31, 31, 8, 5, 3, 3, 15),
             "fleet": (39, 39, 9, 6, 4, 4, 20)}

def quoted(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))

def key(i):
    return ["dock", "lot west", "côte", "東京", "Δ inbound"][i % 5] + "_" + str(100 + i * 7)

def row(i, zone, update=False, replace=False):
    categories = ["dispatch", "receipts", "returns", "finance", "quality"]
    payload = {
        "identity": zone + "/" + key(i), "category": categories[(i + len(zone)) % 5],
        "balance": 31 + i * 7 + (19 if update else 0),
        "currency": ["BRL", "EUR", "JPY"][i % 3],
        "policy": {"review": "required", "cycle": i % 4 + 1, "audit": True},
        "metadata": {"zone": zone, "active": i % 4 != 0, "tags": ["local", "controlled", categories[i % 5]]},
        "lines": [{"position": j, "amount": i * 11 + j, "measure": "units"} for j in range(2 + i % 4)]
    }
    if i % 3 == 0:
        payload["description"] = "verificação da conciliação 雪"
    if i % 5 == 0:
        payload["adjustment"] = None
    if i % 7 == 0:
        payload["ratio"] = 1.0625
    return {"input": payload, "triggers_replace": "revised" if replace else "original"}

def records(zone, n, updates, replacements, deletes, creates, modified):
    return {key(i): row(i, zone, modified and i < updates, modified and updates <= i < updates + replacements)
            for i in range(n + (creates if modified else 0))
            if not (modified and n - deletes <= i < n)}

def anchor(zone):
    return {"input": {"anchor": zone, "scope": "disposable local fixture", "version": 1},
            "triggers_replace": "fixed"}

def decl(expr):
    return {"for_each": expr, "input": "${each.value.input}",
            "triggers_replace": "${each.value.triggers_replace}",
            "depends_on": ["terraform_data.anchor"]}

def build(scenario, modified):
    files, expected, outputs, dependencies = {}, {}, {}, {}
    if scenario == "dependency":
        entries = records("crossdock", 30, 8, 5, 3, 3, modified)
        spec = anchor("root")
        expected["terraform_data.anchor"] = spec
        for k, e in entries.items():
            address = "terraform_data.record[" + quoted(k) + "]"
            expected[address] = e
            dependencies[address] = "terraform_data.anchor"
        outputs = {
            "total_balance": {"value": sum(e["input"]["balance"] for e in entries.values()), "sensitive": False},
            "fixture_manifest": {"value": {"label": "synthetic non-secret manifest",
                                           "revision": 2 if modified else 1, "records": sorted(entries)}, "sensitive": True},
        }
        files["main.tf.json"] = {"locals": {"records": entries},
            "resource": {"terraform_data": {"anchor": spec, "record": decl("${local.records}")}},
            "output": {name: {"value": e["value"], "sensitive": e["sensitive"]} for name, e in outputs.items()}}
    else:
        zones = ["harbor", "interior", "aero"]
        entries = [records(z, 12, 3, 2, (2 if i == 0 else 1), (2 if i == 0 else 1), modified)
                   for i, z in enumerate(zones)]
        files["main.tf.json"] = {"locals": {"zones": zones, "entries": entries},
            "module": {"warehouse": {"source": "./modules/warehouse", "count": 3,
                                    "zone": "${local.zones[count.index]}",
                                    "entries": "${local.entries[count.index]}"}}}
        files["modules/warehouse/main.tf.json"] = {"variable": {"zone": {}, "entries": {}},
            "resource": {"terraform_data": {
                "anchor": {"input": {"anchor": "${var.zone}", "scope": "disposable local fixture", "version": 1},
                           "triggers_replace": "fixed"},
                "record": decl("${var.entries}")}}}
        for i, z in enumerate(zones):
            prefix = f"module.warehouse[{i}]."
            expected[prefix + "terraform_data.anchor"] = anchor(z)
            for k, e in entries[i].items():
                address = prefix + "terraform_data.record[" + quoted(k) + "]"
                expected[address] = e
                dependencies[address] = prefix + "terraform_data.anchor"
    return files, expected, outputs, dependencies

def truth_for(scenario, before, after, before_outputs, after_outputs, dependencies):
    actions = {}
    for a in sorted(set(before) | set(after)):
        x, y = before.get(a), after.get(a)
        actions[a] = (["create"] if x is None else ["delete"] if y is None else
                      ["delete", "create"] if x["triggers_replace"] != y["triggers_replace"] else
                      ["update"] if x["input"] != y["input"] else ["no-op"])
    n0, n1, upd, repl, remove, add, same = SCENARIOS[scenario]
    assert (len(before), len(after)) == (n0, n1)
    for action, count in [(["update"],upd),(["delete","create"],repl),(["delete"],remove),(["create"],add),(["no-op"],same)]:
        assert sum(x == action for x in actions.values()) == count, (scenario,action)
    return {"before": before, "after": after, "actions": actions,
            "summary": {"add": add+repl, "change": upd, "remove": remove+repl},
            "beforeOutputs": before_outputs, "afterOutputs": after_outputs, "dependencies": dependencies}

def verify_outputs(values, expected):
    outputs = values.get("outputs", {})
    assert set(outputs) == set(expected)
    for name, e in expected.items():
        assert outputs[name]["value"] == e["value"], name
        assert outputs[name]["sensitive"] == e["sensitive"], name
    return {name: {"value": e["value"], "sensitive": e["sensitive"]} for name,e in outputs.items()}

def verify_document(raw, truth, scenario, state):
    doc = json.loads(raw)
    field = "values" if state else "planned_values"
    observed, modules = previous.resources(doc, field)
    expected = truth["before" if state else "after"]
    assert set(observed) == set(expected)
    assert bool(modules) == (scenario == "fleet")
    for a,r in observed.items():
        previous.check_values(r["values"], expected[a], state=state)
    outputs = verify_outputs(doc[field], truth["beforeOutputs" if state else "afterOutputs"])
    oracle = {"addresses": sorted(observed), "modules": modules, "formatVersion": doc["format_version"], "outputs": outputs}
    if state:
        # Native state JSON exposes dependency address lists in show output.
        observed_deps = {}
        for a,r in observed.items():
            if a not in truth["dependencies"]:
                continue
            dep = truth["dependencies"][a]
            # Terraform can represent an instance's dependency as a static module path.
            got = r.get("depends_on", [])
            normalized = dep
            if dep.startswith("module.warehouse["):
                normalized = "module.warehouse.terraform_data.anchor"
            assert dep in got or normalized in got, (a,dep,got)
            observed_deps[a] = got
        oracle["dependencies"] = observed_deps
        return oracle
    changes = {}
    for r in doc.get("resource_changes", []):
        a,c = r["address"],r["change"]
        assert a in truth["actions"] and a not in changes
        assert c["actions"] == truth["actions"][a], (a,c["actions"],truth["actions"][a])
        if a in truth["before"]:
            previous.check_values(c["before"],truth["before"][a])
        if a in truth["after"]:
            previous.check_values(c["after"],truth["after"][a])
        changes[a] = c["actions"]
    assert {a:c for a,c in changes.items() if c != ["no-op"]} == {a:c for a,c in truth["actions"].items() if c != ["no-op"]}
    for a in set(truth["actions"]) - set(changes):
        assert truth["actions"][a] == ["no-op"]
    for name, e in truth["afterOutputs"].items():
        c = doc["output_changes"][name]
        assert c["before"] == truth["beforeOutputs"][name]["value"] and c["after"] == e["value"]
        assert c["before_sensitive"] == truth["beforeOutputs"][name]["sensitive"] and c["after_sensitive"] == e["sensitive"]
        assert c["actions"] == ["update"]
    oracle["actions"] = changes
    return oracle

def verify_events(raw, truth):
    report = base.verify_stream(raw,truth)
    observed = {}
    for line in raw.splitlines():
        r = json.loads(line)
        if r["type"] == "planned_change":
            a = r["change"]["resource"]["addr"]
            assert a not in observed
            observed[a] = r["change"]["action"]
    expected = {a:"replace" if len(c)==2 else c[0] for a,c in truth["actions"].items() if c != ["no-op"]}
    assert observed == expected
    return {**report,"actions":observed}

def execute(c):
    scenario, engine, root, out = c.scenario,c.engine,c.root,c.out
    version = json.loads(c.run(["version","-json"]))
    assert (version.get("terraform_version") or version.get("tofu_version")) == ENGINES[engine]
    bfiles,b,bo,bd = build(scenario,False)
    afiles,a,ao,ad = build(scenario,True)
    truth = truth_for(scenario,b,a,bo,ao,bd)
    stem = engine+"-"+scenario
    write_json(out/(stem+"-before-files.json"),bfiles)
    write_json(out/(stem+"-after-files.json"),afiles)
    write_json(out/(stem+"-expected.json"),truth)
    previous.install_files(root,bfiles)
    c.run(["init","-input=false","-backend=false","-no-color"])
    c.run(["apply","-input=false","-auto-approve","-refresh=false","-lock=false","-no-color"])
    state = root/"terraform.tfstate"; state_sha = digest(state.read_bytes())
    raw,r = c.run(["show","-json"],"state")
    r["oracle"] = verify_document(raw,truth,scenario,True)
    previous.install_files(root,afiles)
    raw,r = c.run(["plan","-input=false","-refresh=false","-lock=false","-json","-out=change.plan"],"events")
    r["oracle"] = verify_events(raw,truth)
    raw,r = c.run(["show","-json","change.plan"],"plan")
    r["oracle"] = verify_document(raw,truth,scenario,False)
    assert digest(state.read_bytes()) == state_sha
    if scenario == "dependency":
        invalid = afiles["main.tf.json"]
        invalid["resource"]["terraform_data"]["invalid_control"] = {"input": "${var.missing_fixture_control}"}
        write_json(root/"main.tf.json",invalid)
        argv = ["plan","-input=false","-refresh=false","-lock=false","-json"]
        result = subprocess.run([str(c.binary),*argv],cwd=root,env=c.env,stdin=subprocess.DEVNULL,
                                stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=180,check=False)
        ident = stem+"-diagnostic"
        (out/(ident+".stdout")).write_bytes(result.stdout)
        (out/(ident+".stderr")).write_bytes(result.stderr)
        c.rows.append({"id":ident,"engine":engine,"scenario":scenario,"operation":"diagnostic",
            "eligible":False,"state":"CONTROL","invocations":1,"argv":[engine,*argv],"exit":result.returncode,
            "stdout":ident+".stdout","stderr":ident+".stderr","stdoutBytes":len(result.stdout),
            "stderrBytes":len(result.stderr),"stdoutSha":digest(result.stdout),"stderrSha":digest(result.stderr)})
        assert result.returncode > 0
        assert any(e.get("type")=="diagnostic" and e.get("@level")=="error" for e in map(json.loads,result.stdout.splitlines()))
        assert digest(state.read_bytes()) == state_sha
    return {"engine":engine,"scenario":scenario,"version":version,"stateSha":state_sha,
            "setup":c.setup,"binarySha":digest(c.binary.read_bytes())}

def main():
    out,binaries = [Path(x).resolve() for x in sys.argv[1:]]
    out.mkdir(parents=True,exist_ok=True)
    cases,recipes,failures = [],[],[]
    for engine in ENGINES:
        binary = binaries/engine
        assert digest(binary.read_bytes()) == PINS[engine]
        for scenario in SCENARIOS:
            with tempfile.TemporaryDirectory(prefix="lean-iac-third-") as tmp:
                c = base.Capture(engine,binary,Path(tmp),out,scenario)
                try:
                    recipes.append(execute(c))
                except Exception as error:
                    failures.append({"engine":engine,"scenario":scenario,"error":repr(error),"setup":c.setup})
                cases.extend(c.rows)
    write_json(out/"captures.json",{"schema":"hugr-lean/dominance/w04-iac-third/1",
        "candidate":os.environ.get("GITHUB_SHA"),"versions":ENGINES,"recipes":recipes,"cases":cases,
        "failures":failures,"scope":"local controlled dependency and module fleet"})
    print(json.dumps({"captures":len(cases),"failures":failures},ensure_ascii=False))
    return int(bool(failures) or len(cases)!=14)

if __name__=="__main__":
    raise SystemExit(main())
